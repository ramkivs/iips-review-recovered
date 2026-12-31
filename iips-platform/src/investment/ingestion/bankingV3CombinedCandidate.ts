/** Read-only pre-admission sequencing: no identity install, decision, or dataset write. */
import type {ReadResult} from './writer';
import type {IdentitySourceTexts} from '../identity/sources';
import {deriveBankingV3SecurityProposal,type BankingV3SecurityReasons} from './bankingV3SecurityProposalPreparation';
import {prepareBankingV3SecurityAdmissionCandidate} from './bankingV3SecurityAdmissionCandidate';
import {prepareBankingV3Q2Draft,inspectBankingV3Q2PartialDraft} from './bankingV3Q2DraftPreparation';

/**
 * Build both candidates in memory, in order. The second candidate is bound to the first
 * candidate's computed content identity, not to the installed dataset and not to a hand-entered
 * digest. Identity claims, financial claims and reasons remain unverified caller declarations.
 * Neither candidate has passed the closed decision registry or the real publication gate.
 */
export function prepareBankingV3CombinedCandidate(base:ReadResult,texts:IdentitySourceTexts,asOf:string,reasons:BankingV3SecurityReasons,review:unknown,allowIncomplete=false,allowMaskedSbiNpa=false) {
  if(typeof allowIncomplete!=='boolean'||typeof allowMaskedSbiNpa!=='boolean')throw new Error('Preview options must be boolean');
  if(allowIncomplete && allowMaskedSbiNpa)throw new Error('Incomplete preview and masked SBI opt-in are mutually exclusive');
  const security=deriveBankingV3SecurityProposal(base,texts,asOf,reasons);
  const intermediate=prepareBankingV3SecurityAdmissionCandidate(base.content,texts,security.proposal);
  if(intermediate.candidateDatasetVersion!==security.candidateDatasetVersion)throw new Error('Security candidate identity disagreement');
  const proposedBase={content:intermediate.content,manifest:{datasetVersion:intermediate.candidateDatasetVersion}};
  const q2=allowIncomplete?inspectBankingV3Q2PartialDraft(proposedBase,review):prepareBankingV3Q2Draft(proposedBase,review,{allowMaskedSbiNpa});
  const gaps='gaps' in q2?q2.gaps:[];
  return {state:allowIncomplete?'COMBINED_PARTIAL_REVIEW_NOT_AUTHORIZED_OR_PUBLISHED' as const:'COMBINED_PREVIEW_NOT_AUTHORIZED_OR_PUBLISHED' as const,
    gaps,maskedSbiNpaPolicy:allowMaskedSbiNpa?'EXPLICIT_OPT_IN_WITHHOLD_IF_MASKED' as const:'STRICT_REQUIRED' as const,
    baseDatasetVersion:base.manifest.datasetVersion,securityProposal:security.proposal,
    intermediateDatasetVersion:intermediate.candidateDatasetVersion,q2Delta:q2.delta,
    candidateDatasetVersion:q2.candidateDatasetVersion,
    caveat:'In-memory preview only. Identity and source claims are not verified; no decision, security admission, identity installation, pin update, backup or publication was performed. A later write requires all separate gates and an unchanged base.'};
}
