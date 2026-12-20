/**
 * Quarterly EOD version selection groundwork, separate from frozen annual W10.
 * It selects only among caller-supplied claims. A candidate is untrusted and cannot
 * qualify inputs or run an engine. No source history or publication is authenticated.
 */
import {diagnoseQuarterlyBankingClaim} from './diagnostics';
import type {QuarterlyBankingRequestClaim} from './contracts';

const UNVERIFIED = [
  'QUARTERLY_PATH_DISABLED','IDENTITY_UNVERIFIED','SOURCE_AUTHENTICITY_UNVERIFIED',
  'SOURCE_HISTORY_UNVERIFIED','SOURCE_RIGHTS_UNVERIFIED','METHODOLOGY_AND_POLICY_UNAPPROVED',
  'SELECTION_AMONG_CALLER_SUPPLIED_CLAIMS_ONLY',
] as const;
const BASE=new Set<string>(UNVERIFIED);
const present=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
function day(x:unknown):number|null {
 if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;
 const d=new Date(x+'T00:00:00.000Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x?d.getTime()/86400000:null;
}
function validQuarter(start:unknown,end:unknown):boolean {
 if(typeof start!=='string'||typeof end!=='string'||day(start)===null||day(end)===null)return false;
 const y=end.slice(0,4),e=end.slice(5);
 return ({'03-31':`${y}-01-01`,'06-30':`${y}-04-01`,'09-30':`${y}-07-01`,'12-31':`${y}-10-01`} as Record<string,string>)[e]===start;
}

export interface QuarterlySelectionContext {
 readonly asOfEodDate:string;
 readonly portfolioId:string;
 readonly portfolioRevision:number;
 readonly holdingIndex:number;
 readonly securityId:string;
 readonly issuerId:string;
}
export interface QuarterlySelectionResult {
 readonly state:'WITHHELD';
 readonly issues:readonly string[];
 /** Informational only, never an approved or historically complete selection. */
 readonly candidate:Readonly<{snapshotVersion:string;periodEnd:string}>|null;
}
function result(issues:Iterable<string>,candidate:QuarterlySelectionResult['candidate']=null):QuarterlySelectionResult {
 return Object.freeze({state:'WITHHELD',issues:Object.freeze([...new Set(issues)].sort()),candidate:candidate===null?null:Object.freeze(candidate)});
}

/**
 * Select the latest eligible standalone quarter, while withholding competing
 * public versions instead of inventing revision order or falling back. All
 * values, dates and identities are assertions. Candidate freshness is the 135-day
 * *test/design* convention and is not approved for live use.
 */
export function selectQuarterlyCandidate(
 versions:readonly QuarterlyBankingRequestClaim[], context:QuarterlySelectionContext,
):QuarterlySelectionResult {
 const issues=new Set<string>(UNVERIFIED);
 const fail=(code:string)=>{issues.add(code);return result(issues);};
 try {
  const now=day(context?.asOfEodDate);
  if(now===null || !present(context.portfolioId)||!present(context.securityId)||!present(context.issuerId)||
     !Number.isSafeInteger(context.portfolioRevision)||context.portfolioRevision<1||!Number.isSafeInteger(context.holdingIndex)||context.holdingIndex<0)
   return fail('SELECTION_CONTEXT_INVALID');
  if(!Array.isArray(versions)||versions.length>1000)return fail('VERSION_LIST_INVALID');
  const seen=new Set<string>();const publicVersions:QuarterlyBankingRequestClaim[]=[];
  for(const v of versions){
   if(!v||typeof v!=='object'||!present(v.snapshotVersion))return fail('VERSION_INVALID');
   if(seen.has(v.snapshotVersion))return fail('VERSION_ID_DUPLICATE');
   seen.add(v.snapshotVersion);
   if(v.asOfEodDate!==context.asOfEodDate||v.portfolioId!==context.portfolioId||v.portfolioRevision!==context.portfolioRevision||
      v.holdingIndex!==context.holdingIndex||v.securityId!==context.securityId||v.issuerId!==context.issuerId)
    return fail('VERSION_CONTEXT_MISMATCH');
   if(v.periodType!=='QUARTER'||v.statementScope!=='STANDALONE'||!validQuarter(v.periodStart,v.periodEnd))return fail('VERSION_SCOPE_OR_PERIOD_INVALID');
   const end=day(v.periodEnd),published=day(v.snapshotPublishedDate);
   if(end===null||published===null)return fail('VERSION_PUBLICATION_UNKNOWN_OR_INVALID');
   if(published<end)return fail('VERSION_PUBLICATION_BEFORE_PERIOD');
   if(end<=now&&published<=now)publicVersions.push(v);
  }
  if(publicVersions.length===0)return fail('NO_PUBLIC_QUARTER_CANDIDATE');
  const latest=Math.max(...publicVersions.map(v=>day(v.periodEnd)!));
  const matches=publicVersions.filter(v=>day(v.periodEnd)===latest);
  if(matches.length!==1)return fail('PUBLIC_VERSIONS_AMBIGUOUS');
  if(now-latest>135)return fail('PERIOD_OUTSIDE_135_DAY_DESIGN_WINDOW');
  const chosen=matches[0];
  for(const issue of diagnoseQuarterlyBankingClaim(chosen).issues) if(!BASE.has(issue)) issues.add(issue);
  if([...issues].some(issue=>!BASE.has(issue)))return result(issues);
  return result(issues,{snapshotVersion:chosen.snapshotVersion,periodEnd:chosen.periodEnd});
 } catch {return fail('SELECTION_UNREADABLE');}
}
