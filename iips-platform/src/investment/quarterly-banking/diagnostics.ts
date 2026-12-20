/**
 * Offline structural diagnostics, not qualification or source authentication.
 * The execution boundary remains unconditionally disabled. Candidate conventions
 * here are only for controlled design tests and are not approved live policy.
 */
import {QUARTERLY_BANKING_SCHEMA} from './contracts';

const BASE_ISSUES = [
  'QUARTERLY_PATH_DISABLED',
  'IDENTITY_UNVERIFIED',
  'SOURCE_AUTHENTICITY_UNVERIFIED',
  'SOURCE_HISTORY_UNVERIFIED',
  'SOURCE_RIGHTS_UNVERIFIED',
  'METHODOLOGY_AND_POLICY_UNAPPROVED',
] as const;
const BASIS:Readonly<Record<string,string>>=Object.freeze({
  ROA:'REPORTED_ANNUALIZED_AVERAGE_ASSETS',
  ROE:'REPORTED_ANNUALIZED_AVERAGE_EQUITY',
  NIM:'REPORTED_ANNUALIZED_AVERAGE_INTEREST_EARNING_ASSETS',
  CASA:'PERIOD_END_CASA_TO_DEPOSITS',
  GNPA:'PERIOD_END_GROSS_NPA_TO_GROSS_ADVANCES',
  NNPA:'PERIOD_END_NET_NPA_TO_NET_ADVANCES',
  CET1:'PERIOD_END_CET1_TO_RWA',
  CAR:'PERIOD_END_TOTAL_CAPITAL_TO_RWA',
});
const FIELDS=Object.keys(BASIS);
const object=(x:unknown):Record<string,unknown>|null => x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:null;
const nonempty=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const digest=(x:unknown):boolean=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const decimal=(x:unknown):boolean=>typeof x==='string'&&/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(x)&&x.length<=100;
function day(x:unknown):number|null {
 if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;
 const d=new Date(x+'T00:00:00.000Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x?d.getTime()/86400000:null;
}
function validQuarter(start:unknown,end:unknown):boolean {
 if(day(start)===null||day(end)===null||typeof start!=='string'||typeof end!=='string')return false;
 const year=end.slice(0,4),suffix=end.slice(5);
 return ({'03-31':`${year}-01-01`,'06-30':`${year}-04-01`,'09-30':`${year}-07-01`,'12-31':`${year}-10-01`} as Record<string,string>)[suffix]===start;
}
export interface QuarterlyBankingDiagnostics {
 readonly state:'WITHHELD';
 readonly issues:readonly string[];
}
function result(issues:Set<string>):QuarterlyBankingDiagnostics {
 return Object.freeze({state:'WITHHELD',issues:Object.freeze([...issues].sort())});
}
/** Always WITHHELD. No values, qualification artifact or engine plan are returned. */
export function diagnoseQuarterlyBankingClaim(input:unknown):QuarterlyBankingDiagnostics {
 const issues=new Set<string>(BASE_ISSUES);
 try {
  const req=object(input);
  if(req===null){issues.add('REQUEST_INVALID');return result(issues);}
  if(req.schema!==QUARTERLY_BANKING_SCHEMA)issues.add('SCHEMA_MISMATCH');
  if(req.periodType!=='QUARTER'||req.statementScope!=='STANDALONE')issues.add('PERIOD_TYPE_OR_SCOPE_MISMATCH');
  if(!validQuarter(req.periodStart,req.periodEnd))issues.add('QUARTER_DATES_INVALID');
  if(!nonempty(req.portfolioId)||!nonempty(req.securityId)||!nonempty(req.issuerId))issues.add('IDENTITY_CLAIM_MISSING');
  if(!Number.isSafeInteger(req.portfolioRevision)||Number(req.portfolioRevision)<1||!Number.isSafeInteger(req.holdingIndex)||Number(req.holdingIndex)<0)issues.add('PORTFOLIO_POSITION_INVALID');
  if(!nonempty(req.snapshotVersion))issues.add('SNAPSHOT_VERSION_MISSING');
  if(!digest(req.snapshotSha256))issues.add('SNAPSHOT_SHA_INVALID');
  const end=day(req.periodEnd),now=day(req.asOfEodDate),snapshot=day(req.snapshotPublishedDate);
  if(end===null||now===null||snapshot===null)issues.add('SNAPSHOT_DATE_INVALID');
  else {
   if(end>now)issues.add('FUTURE_PERIOD');
   if(snapshot<end)issues.add('SNAPSHOT_PUBLICATION_BEFORE_PERIOD');
   if(snapshot>now)issues.add('SNAPSHOT_NOT_YET_PUBLIC');
   if(now-end>135)issues.add('PERIOD_OUTSIDE_135_DAY_DESIGN_WINDOW');
  }
  if(!Array.isArray(req.leaves)){issues.add('LEAVES_INVALID');return result(issues);}
  const seen=new Set<string>();
  const sources=new Map<string,string>();
  const cells=new Set<string>();
  for(const raw of req.leaves){
   const leaf=object(raw);
   if(leaf===null||!nonempty(leaf.field)||!Object.prototype.hasOwnProperty.call(BASIS,leaf.field)){issues.add('UNKNOWN_OR_INVALID_FIELD');continue;}
   const field=leaf.field;
   if(seen.has(field)){issues.add(`${field}:DUPLICATE_FIELD`);continue;}
   seen.add(field);
   if(leaf.issuerId!==req.issuerId)issues.add(`${field}:ISSUER_MISMATCH`);
   if(leaf.statementScope!==req.statementScope)issues.add(`${field}:SCOPE_MISMATCH`);
   if(leaf.periodEnd!==req.periodEnd)issues.add(`${field}:PERIOD_MISMATCH`);
   if(leaf.snapshotVersion!==req.snapshotVersion)issues.add(`${field}:VERSION_MISMATCH`);
   if(leaf.unit!=='PERCENT')issues.add(`${field}:UNIT_MISMATCH`);
   if(leaf.basis!==BASIS[field])issues.add(`${field}:DESIGN_BASIS_MISMATCH`);
   if(!decimal(leaf.valueDecimal))issues.add(`${field}:DECIMAL_INVALID`);
   if(!digest(leaf.sourceSha256))issues.add(`${field}:SOURCE_SHA_INVALID`);
   if(!nonempty(leaf.sourceRef)||!nonempty(leaf.cellLocator)||!nonempty(leaf.disclosureEvidenceRef)||!nonempty(leaf.permissionEvidenceRef))issues.add(`${field}:EVIDENCE_CLAIM_MISSING`);
   const published=day(leaf.sourcePublishedDate);
   if(published===null)issues.add(`${field}:PUBLICATION_DATE_INVALID`);
   else {if(end!==null&&published<end)issues.add(`${field}:PUBLICATION_BEFORE_PERIOD`);if(now!==null&&published>now)issues.add(`${field}:NOT_YET_PUBLIC`);}
   if(nonempty(leaf.sourceRef)){
    const metadata=JSON.stringify([leaf.sourceSha256,leaf.sourcePublishedDate,leaf.disclosureEvidenceRef,leaf.permissionEvidenceRef]);
    if(sources.has(leaf.sourceRef)&&sources.get(leaf.sourceRef)!==metadata)issues.add(`${field}:SOURCE_CLAIM_CONFLICT`);
    else sources.set(leaf.sourceRef,metadata);
    if(nonempty(leaf.cellLocator)){
     const key=JSON.stringify([leaf.sourceRef,leaf.cellLocator]);
     if(cells.has(key))issues.add(`${field}:CELL_REUSED`);else cells.add(key);
    }
   }
  }
  for(const field of FIELDS)if(!seen.has(field))issues.add(`${field}:MISSING_FIELD`);
  return result(issues);
 } catch {issues.add('REQUEST_UNREADABLE');return result(issues);}
}
