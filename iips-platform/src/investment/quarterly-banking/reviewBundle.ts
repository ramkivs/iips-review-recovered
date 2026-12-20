/**
 * In-memory quarantined quarterly review bundle. NOT a W10 qualification artifact.
 * It binds caller-supplied claims and source bytes for offline review only.
 */
import {createHash} from 'node:crypto';
import {canonicalJson} from '../qualification';
import type {PortfolioRevisionEvidence, PortfolioHoldingEvidence} from '../execution/types';
import {diagnoseQuarterlyPortfolioBinding} from './portfolioDiagnostics';
import {inspectQuarterlyEvidenceBytes} from './evidenceDiagnostics';
import {captureQuarterlySourceClaims, type QuarterlySourceCapture} from './sourceCapture';
import {selectQuarterlyCandidate, type QuarterlySelectionContext} from './quarterSelection';
import {QUARTERLY_BANKING_SCHEMA, type QuarterlyBankingLeafClaim, type QuarterlyBankingRequestClaim} from './contracts';

const MAX_TEXT=1024,MAX_VERSIONS=128,MAX_HOLDINGS=10000;
const record=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
const txt=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=MAX_TEXT;
const optionalText=(v:unknown):v is string|null=>v===null||txt(v);
const int=(v:unknown):v is number=>Number.isSafeInteger(v);
const ALWAYS_UNVERIFIED=new Set([
 'QUARTERLY_PATH_DISABLED','IDENTITY_UNVERIFIED','SOURCE_AUTHENTICITY_UNVERIFIED','SOURCE_HISTORY_UNVERIFIED',
 'SOURCE_RIGHTS_UNVERIFIED','METHODOLOGY_AND_POLICY_UNAPPROVED','SELECTION_AMONG_CALLER_SUPPLIED_CLAIMS_ONLY',
 'PORTFOLIO_READ_UNAUTHENTICATED','OWNER_BINDING_UNVERIFIED',
]);
export interface QuarterlyQuarantinedReview {
 readonly kind:'UNTRUSTED_QUARANTINED_REVIEW_ONLY';
 readonly digest:string;
 readonly selection:Readonly<{snapshotVersion:string;periodEnd:string}>;
 readonly claim:QuarterlyBankingRequestClaim;
 readonly portfolio:PortfolioRevisionEvidence;
 readonly sourceCapture:QuarterlySourceCapture;
 readonly limitations:readonly string[];
}
export type QuarterlyReviewResult = Readonly<{state:'WITHHELD';issues:readonly string[];review:QuarterlyQuarantinedReview|null}>;
const finish=(issues:Iterable<string>,review:QuarterlyQuarantinedReview|null=null):QuarterlyReviewResult=>
 Object.freeze({state:'WITHHELD',issues:Object.freeze([...new Set(issues)].sort()),review});
const refuse=(reason:string):QuarterlyReviewResult=>finish([...ALWAYS_UNVERIFIED,reason]);

/** Copy only the closed schema, so caller mutations and extra properties cannot alter a bundle. */
function copyClaim(value:unknown):QuarterlyBankingRequestClaim|null {
 const q=record(value);if(!q)return null;
 const schema=q.schema,asOfEodDate=q.asOfEodDate,portfolioId=q.portfolioId,portfolioRevision=q.portfolioRevision,
  holdingIndex=q.holdingIndex,securityId=q.securityId,issuerId=q.issuerId,periodType=q.periodType,
  statementScope=q.statementScope,periodStart=q.periodStart,periodEnd=q.periodEnd,snapshotVersion=q.snapshotVersion,
  snapshotSha256=q.snapshotSha256,snapshotPublishedDate=q.snapshotPublishedDate,rawLeaves=q.leaves;
 if(schema!==QUARTERLY_BANKING_SCHEMA||!txt(asOfEodDate)||!txt(portfolioId)||!int(portfolioRevision)||!int(holdingIndex)||
  !txt(securityId)||!txt(issuerId)||periodType!=='QUARTER'||statementScope!=='STANDALONE'||!txt(periodStart)||!txt(periodEnd)||
  !txt(snapshotVersion)||!txt(snapshotSha256)||!txt(snapshotPublishedDate)||!Array.isArray(rawLeaves)||rawLeaves.length!==8)return null;
 const leaves:QuarterlyBankingLeafClaim[]=[];
 for(let i=0;i<8;i++){
  const l=record(rawLeaves[i]);if(!l)return null;
  const field=l.field,valueDecimal=l.valueDecimal,unit=l.unit,basis=l.basis,leafIssuer=l.issuerId,scope=l.statementScope,
   leafPeriod=l.periodEnd,version=l.snapshotVersion,sourceRef=l.sourceRef,sourceSha256=l.sourceSha256,
   sourcePublishedDate=l.sourcePublishedDate,cellLocator=l.cellLocator,disclosureEvidenceRef=l.disclosureEvidenceRef,
   permissionEvidenceRef=l.permissionEvidenceRef;
  if(!txt(field)||!txt(valueDecimal)||!txt(unit)||!txt(basis)||!txt(leafIssuer)||scope!=='STANDALONE'||!txt(leafPeriod)||
   !txt(version)||!txt(sourceRef)||!txt(sourceSha256)||!txt(sourcePublishedDate)||!txt(cellLocator)||
   !txt(disclosureEvidenceRef)||!txt(permissionEvidenceRef))return null;
  leaves.push(Object.freeze({field,valueDecimal,unit,basis,issuerId:leafIssuer,statementScope:scope,periodEnd:leafPeriod,
   snapshotVersion:version,sourceRef,sourceSha256,sourcePublishedDate,cellLocator,disclosureEvidenceRef,permissionEvidenceRef}));
 }
 return Object.freeze({schema,asOfEodDate,portfolioId,portfolioRevision,holdingIndex,securityId,issuerId,periodType,statementScope,
  periodStart,periodEnd,snapshotVersion,snapshotSha256,snapshotPublishedDate,leaves:Object.freeze(leaves)});
}

/** Copy the target row after checking unique position; no claim of a governed portfolio read. */
function copyPortfolio(value:unknown, index:number):PortfolioRevisionEvidence|null {
 const p=record(value);if(!p)return null;
 const portfolioId=p.portfolioId,revision=p.revision,readSource=p.readSource,observedAt=p.observedAt,ownerBindingRef=p.ownerBindingRef,holdings=p.holdings;
 if(!txt(portfolioId)||!int(revision)||!txt(readSource)||!txt(observedAt)||!optionalText(ownerBindingRef)||!Array.isArray(holdings))return null;
 const count=holdings.length;if(count>MAX_HOLDINGS)return null;
 let match:Record<string,unknown>|null=null;
 for(let i=0;i<count;i++){
  const h=record(holdings[i]);if(!h||!int(h.holdingIndex))return null;
  if(h.holdingIndex===index){if(match)return null;match=h;}
 }
 if(!match)return null;
 const holdingIndex=match.holdingIndex,securityId=match.securityId,isin=match.isin,series=match.series,issuerId=match.issuerId,
  identityState=match.identityState,resolutionBasis=match.resolutionBasis,assessable=match.assessable,reason=match.reason;
 if(!int(holdingIndex)||!optionalText(securityId)||!optionalText(isin)||!optionalText(series)||!optionalText(issuerId)||
  !txt(identityState)||(resolutionBasis!==null&&resolutionBasis!=='ISIN'&&resolutionBasis!=='EXCHANGE_SYMBOL')||
  typeof assessable!=='boolean'||!optionalText(reason))return null;
 const holding:PortfolioHoldingEvidence=Object.freeze({holdingIndex,securityId,isin,series,issuerId,identityState,resolutionBasis,assessable,reason});
 return Object.freeze({portfolioId,revision,readSource,observedAt,ownerBindingRef,holdings:Object.freeze([holding])});
}

/**
 * Makes an immutable, bounded in-memory bundle from source copies, selected claim,
 * and one portfolio row. It NEVER certifies, scores or dispatches. All source and
 * identity fields remain untrusted assertions, and later/omitted versions remain
 * undetectable. No file, network, persistent archive, or live route is created.
 */
export function buildQuarterlyQuarantinedReview(versions:unknown,context:QuarterlySelectionContext,portfolio:unknown,evidence:unknown):QuarterlyReviewResult {
 try {
  if(!Array.isArray(versions))return refuse('REVIEW_VERSIONS_INVALID');
  const count=versions.length;if(count<1||count>MAX_VERSIONS)return refuse('REVIEW_VERSIONS_INVALID');
  // Snapshot context before touching claims; avoid retaining caller objects.
  const c=record(context);if(!c)return refuse('REVIEW_CONTEXT_INVALID');
  const asOfEodDate=c.asOfEodDate,portfolioId=c.portfolioId,portfolioRevision=c.portfolioRevision,holdingIndex=c.holdingIndex,securityId=c.securityId,issuerId=c.issuerId;
  if(!txt(asOfEodDate)||!txt(portfolioId)||!int(portfolioRevision)||!int(holdingIndex)||!txt(securityId)||!txt(issuerId))return refuse('REVIEW_CONTEXT_INVALID');
  const ctx:QuarterlySelectionContext=Object.freeze({asOfEodDate,portfolioId,portfolioRevision,holdingIndex,securityId,issuerId});
  const claims:QuarterlyBankingRequestClaim[]=[];
  for(let i=0;i<count;i++){const claim=copyClaim(versions[i]);if(!claim)return refuse('REVIEW_CLAIM_INVALID');claims.push(claim);}
  const selection=selectQuarterlyCandidate(claims,ctx);
  if(selection.candidate===null)return finish(selection.issues);
  const selected=claims.find(q=>q.snapshotVersion===selection.candidate!.snapshotVersion)!;
  const p=copyPortfolio(portfolio,holdingIndex);if(!p)return refuse('REVIEW_PORTFOLIO_INVALID_OR_AMBIGUOUS');
  const sourceCapture=captureQuarterlySourceClaims(evidence);
  if(sourceCapture.state==='WITHHELD')return finish([...selection.issues,...sourceCapture.issues]);
  const portfolioCheck=diagnoseQuarterlyPortfolioBinding(selected,p);
  const bytesCheck=inspectQuarterlyEvidenceBytes(selected,sourceCapture.evidenceCopy());
  const issues=[...new Set([...selection.issues,...portfolioCheck.issues,...bytesCheck.issues])];
  if(issues.some(issue=>!ALWAYS_UNVERIFIED.has(issue)))return finish(issues);
  // Bind exactly the copied selected claim, selected holding and source capture.
  // This deliberately does not attest the completeness of the supplied versions.
  const payload={schema:'quarterly-quarantined-review/0.1.0',claim:selected,portfolio:p,sourceCaptureDigest:sourceCapture.digest};
  const digest='sha256:'+createHash('sha256').update(canonicalJson(payload)).digest('hex');
  const review:QuarterlyQuarantinedReview=Object.freeze({kind:'UNTRUSTED_QUARANTINED_REVIEW_ONLY',digest,selection:selection.candidate,
   claim:selected,portfolio:p,sourceCapture,limitations:Object.freeze([...ALWAYS_UNVERIFIED])});
  return finish(issues,review);
 } catch {return refuse('REVIEW_UNREADABLE');}
}
