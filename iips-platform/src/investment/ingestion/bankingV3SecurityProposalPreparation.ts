/** Read-only derivation of a four-bank security proposal; it authorizes and writes nothing. */
import type {ReadResult} from './writer';
import {BANKING_V3_Q2_IDENTITIES} from './bankingV3IdentityReadiness';
import {prepareBankingV3SecurityAdmissionCandidate,type BankingV3SecurityAdmissionProposal} from './bankingV3SecurityAdmissionCandidate';
import {loadIdentitySources,type IdentitySourceTexts} from '../identity/sources';

export type BankingV3SecurityReasons=Readonly<Record<'HDFC Bank'|'ICICI Bank'|'SBI'|'AU SFB',string>>;
/**
 * Versions are computed from the verified base and supplied identity sources. Reasons are
 * explicit operator inputs, not evidence. The original source set must itself be reviewed;
 * structural checks cannot prove listing or corporate-action coverage completeness.
 */
export function deriveBankingV3SecurityProposal(base:ReadResult,texts:IdentitySourceTexts,asOf:string,reasons:BankingV3SecurityReasons){
  const expected=BANKING_V3_Q2_IDENTITIES.map(b=>b.name);
  if(!reasons || Object.keys(reasons).length!==expected.length || Object.keys(reasons).some(k=>!(expected as readonly string[]).includes(k)))throw new Error('Exactly four explicit bank reasons are required');
  const loaded=loadIdentitySources({roster:texts.roster,listingMap:texts.listingMap,corporateActions:texts.corporateActions});
  if(!loaded.available)throw new Error('Identity source set is invalid');
  const {rosterVersion,listingMapVersion,corporateActionTableVersion}=loaded.sources.versions;
  const proposal:BankingV3SecurityAdmissionProposal={schema:'IIPS_BANKING_V3_SECURITY_ADMISSION_PROPOSAL_V1',baseDatasetVersion:base.manifest.datasetVersion,asOf,
    identityVersions:{rosterVersion,listingMapVersion,corporateActionTableVersion},
    updates:BANKING_V3_Q2_IDENTITIES.map(bank=>({issuerId:bank.issuerId,securityId:bank.securityId,statusReason:reasons[bank.name]}))};
  const candidate=prepareBankingV3SecurityAdmissionCandidate(base.content,texts,proposal);
  return {state:'PROPOSAL_NOT_AUTHORIZED_OR_PUBLISHED' as const,proposal,candidateDatasetVersion:candidate.candidateDatasetVersion,
    caveat:'Reasons and source declarations are unverified. This does not admit inputs, create a decision, install identity or write the dataset.'};
}
