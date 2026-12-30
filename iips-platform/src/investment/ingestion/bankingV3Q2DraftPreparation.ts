/** Read-only assembly of a four-bank Q2 delta draft from explicit operator-reviewed claims. */
import type {DatasetContent} from '../fundamentals/types';
import {BANKING_V3_Q2_IDENTITIES} from './bankingV3IdentityReadiness';
import {prepareBankingV3Delta,type BankingV3Delta} from './bankingV3Delta';
import {bankingV3Q2PublicationGaps} from './bankingV3DeltaPublication';
const keys=(x:unknown,allowed:readonly string[])=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===allowed.length&&Object.keys(x).every(k=>allowed.includes(k));
/** Input contains period/evidence/definition claims, not a claimed base digest or decision. */
function assembleQ2Draft(base:{readonly content:DatasetContent;readonly manifest:{readonly datasetVersion:string}},review:unknown,options:{readonly allowMaskedSbiNpa?:boolean}={}){
 if(!keys(review,['schema','periods','evidence','definitions']))throw new Error('Invalid Q2 review envelope');
 const r=review as {schema:unknown;periods:BankingV3Delta['periods'];evidence:BankingV3Delta['evidence'];definitions:BankingV3Delta['definitions']};
 if(r.schema!=='IIPS_BANKING_V3_Q2_SOURCE_REVIEW_V1'||!Array.isArray(r.periods)||!Array.isArray(r.evidence)||!Array.isArray(r.definitions))throw new Error('Invalid Q2 review envelope');
 const definitionKeys=['issuerId','gnpaGrossAdvancesSourceRef','nnpaNetAdvancesSourceRef','nimBasisSourceRef','coverageSourceRef','coveragePercent','coverageBasis'];
 if(r.definitions.some(d=>!keys(d,definitionKeys)))throw new Error('Invalid Q2 source-basis definition');
 // Do not carry unreviewed nested attributes into an artifact that might later be admitted.
 // This is a draft-only structural guard, not an assessment of source authenticity.
 for(const period of r.periods) {
  if(!period || !keys(period.scaleApplied,['from','to','factor']))throw new Error('Invalid Q2 scale metadata envelope');
 }
 for(const row of r.evidence) {
  if(!row || !row.input || !Array.isArray(row.input.sourceCaptures) ||
     !keys(row.input.valuationProvenance,['bvpsBasis','financialPublicationDate','closeDate']) ||
     row.input.sourceCaptures.some((c:unknown)=>!keys(c,['sourceRef','retrievedLater','capturePrecision','captureTimestamp','captureDate'])))
   throw new Error('Invalid Q2 source or valuation envelope');
 }
 const delta:BankingV3Delta={schema:'IIPS_BANKING_V3_Q2FY27_DELTA_V1',baseDatasetVersion:base.manifest.datasetVersion,periods:r.periods,evidence:r.evidence,definitions:r.definitions};
 const candidate=prepareBankingV3Delta(base.content,delta);
 const expected=BANKING_V3_Q2_IDENTITIES.map(b=>b.issuerId),found=delta.evidence.map(row=>row.issuerId);
 if(found.length!==expected.length||expected.some(id=>found.filter(value=>value===id).length!==1)||found.some(id=>!expected.includes(id as typeof expected[number])))throw new Error('Q2 review must contain exactly the four banking issuers');
 const gaps=bankingV3Q2PublicationGaps(delta,options);
 return {delta,candidateDatasetVersion:candidate.candidateDatasetVersion,gaps};
}
/** Strict path retained for a fully populated, but still unauthorized, draft. */
export function prepareBankingV3Q2Draft(base:{readonly content:DatasetContent;readonly manifest:{readonly datasetVersion:string}},review:unknown,options:{readonly allowMaskedSbiNpa?:boolean}={}){
 const {delta,candidateDatasetVersion,gaps}=assembleQ2Draft(base,review,options);
 if(gaps.length)throw new Error(`Q2 source review gaps:\n${gaps.join('\n')}`);
 return {state:'DRAFT_NOT_AUTHORIZED_OR_PUBLISHED' as const,delta,candidateDatasetVersion,maskedSbiNpaPolicy:options.allowMaskedSbiNpa===true?'EXPLICIT_OPT_IN_WITHHOLD_IF_MASKED' as const:'STRICT_REQUIRED' as const,
  caveat:'Input values, scope, source captures and definitions are caller claims, not independently verified. This does not create an admission decision, change security statuses or publish a dataset.'};
}
/** Inspection only: keep unresolved cells masked and list publication gaps; never admit or score. */
export function inspectBankingV3Q2PartialDraft(base:{readonly content:DatasetContent;readonly manifest:{readonly datasetVersion:string}},review:unknown){
 const {delta,candidateDatasetVersion,gaps}=assembleQ2Draft(base,review);
 return {state:'PARTIAL_REVIEW_NOT_AUTHORIZED_OR_PUBLISHED' as const,delta,candidateDatasetVersion,gaps,
  caveat:'Review claims are unverified and may be incomplete. Null fields remain masked. No decision, security admission, score, identity installation, pin change, backup or publication is performed. Publication preflight remains strict and real execution remains disabled.'};
}
