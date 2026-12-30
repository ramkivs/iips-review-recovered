/**
 * Four-bank staged-security candidate construction ONLY. No write, authorization, identity
 * installation or decision registration. A structurally valid identity declaration is not
 * independent proof, action completeness or permission to promote a security.
 */
import type {DatasetContent} from '../fundamentals/types';
import {computeContentDigest} from '../fundamentals/manifest';
import {loadIdentitySources,type IdentitySourceTexts} from '../identity/sources';
import {BANKING_V3_Q2_IDENTITIES} from './bankingV3IdentityReadiness';

export interface BankingV3SecurityAdmissionProposal {
  readonly schema:'IIPS_BANKING_V3_SECURITY_ADMISSION_PROPOSAL_V1';
  readonly baseDatasetVersion:string;
  readonly asOf:string;
  readonly identityVersions:{readonly rosterVersion:string;readonly listingMapVersion:string;readonly corporateActionTableVersion:string};
  readonly updates:readonly {readonly issuerId:string;readonly securityId:string;readonly statusReason:string}[];
}

const onlyKeys=(value:unknown,keys:readonly string[]):boolean=>value!==null && typeof value==='object' && !Array.isArray(value) && Object.keys(value).every(k=>keys.includes(k));
const date=(d:unknown):d is string=>typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;

/**
 * Proposed changes must be reviewed and admitted by a separate, exact-byte authorization path.
 * This function is deliberately not connected to the Q2 publisher or identity writer. The returned
 * candidate must not be installed merely because it passes these structural checks.
 */
export function prepareBankingV3SecurityAdmissionCandidate(base:DatasetContent,identityTexts:IdentitySourceTexts,proposal:BankingV3SecurityAdmissionProposal) {
  if (!onlyKeys(proposal,['schema','baseDatasetVersion','asOf','identityVersions','updates']) ||
      proposal.schema!=='IIPS_BANKING_V3_SECURITY_ADMISSION_PROPOSAL_V1' || !date(proposal.asOf) || proposal.asOf<'2026-09-30' ||
      !onlyKeys(proposal.identityVersions,['rosterVersion','listingMapVersion','corporateActionTableVersion']) || !Array.isArray(proposal.updates)) {
    throw new Error('Invalid four-bank security admission proposal');
  }
  const baseVersion=computeContentDigest(base);
  if (proposal.baseDatasetVersion!==baseVersion) throw new Error('Security proposal base dataset changed');
  // Do not allow a caller-provided dataClass override to relabel a synthetic roster.
  if (identityTexts.dataClass==='SYNTHETIC_FIXTURE') throw new Error('Synthetic identity sources cannot form an operational candidate');
  const loaded=loadIdentitySources({roster:identityTexts.roster,listingMap:identityTexts.listingMap,corporateActions:identityTexts.corporateActions});
  if (!loaded.available) throw new Error('Identity source set is invalid');
  const identity=loaded.sources;
  if (identity.rosterDataClass!=='OPERATOR_SUPPLIED') throw new Error('Synthetic identity sources cannot form an operational candidate');
  for(const key of ['rosterVersion','listingMapVersion','corporateActionTableVersion'] as const) {
    if(proposal.identityVersions[key]!==identity.versions[key]) throw new Error('Identity proposal version changed');
  }
  if(proposal.updates.length!==BANKING_V3_Q2_IDENTITIES.length) throw new Error('Proposal must contain exactly the four banking securities');
  for(const bank of BANKING_V3_Q2_IDENTITIES) {
    const updates=proposal.updates.filter(u=>u && u.issuerId===bank.issuerId && u.securityId===bank.securityId);
    if(updates.length!==1 || !onlyKeys(updates[0],['issuerId','securityId','statusReason']) || typeof updates[0]!.statusReason!=='string' ||
        !updates[0]!.statusReason.trim() || updates[0]!.statusReason.length>500 || /[\u0000-\u001f]/.test(updates[0]!.statusReason)) {
      throw new Error(`${bank.name}: exactly one bounded status reason is required`);
    }
    const issuers=base.issuers.filter(i=>i.issuerId===bank.issuerId && i.sector==='Banking');
    const securities=base.securities.filter(s=>s.issuerId===bank.issuerId && s.instrumentType==='EQUITY');
    if(issuers.length!==1 || securities.length!==1 || securities[0]!.securityId!==bank.securityId || String(securities[0]!.status)!=='STAGED_NOT_ADMITTED' ||
       base.securities.filter(s=>s.securityId===bank.securityId).length!==1) throw new Error(`${bank.name}: exact staged dataset security is required`);
    const rosterIssuer=identity.roster.issuers.filter(i=>i.issuerId===bank.issuerId);
    const rosterSecurity=identity.roster.securities.filter(s=>s.issuerId===bank.issuerId && s.securityId===bank.securityId);
    const isin=bank.securityId.slice('IN:ISIN:'.length);
    if(rosterIssuer.length!==1 || rosterIssuer[0]!.status!=='ELIGIBLE' || rosterIssuer[0]!.foreignIssuer || rosterIssuer[0]!.sector!=='Banking' ||
       rosterIssuer[0]!.equityIsin!==isin || rosterSecurity.length!==1 || rosterSecurity[0]!.status!=='ASSESSABLE' || rosterSecurity[0]!.instrumentType!=='EQUITY' ||
       identity.roster.issuers.some(i=>i.equityIsin===isin && i.issuerId!==bank.issuerId) ||
       identity.roster.securities.some(s=>(s.isin===isin || s.securityId===bank.securityId) && s.issuerId!==bank.issuerId)) throw new Error(`${bank.name}: eligible exact identity declarations are required`);
    const listings=identity.listingMap.entries.filter(l=>l.issuerId===bank.issuerId && l.securityId===bank.securityId && l.instrumentType==='EQUITY' && l.effectiveFrom<=proposal.asOf && (l.effectiveTo===null || l.effectiveTo>=proposal.asOf));
    const coverage=(identity.corporateActionTable.coverage ?? []).filter(c=>c.issuerId===bank.issuerId && c.securityId===bank.securityId && c.status==='COMPLETE' && c.coveredFrom<='2026-09-30' && c.coveredThrough>=proposal.asOf);
    if(listings.length===0 || coverage.length!==1) throw new Error(`${bank.name}: active listing and declared action coverage are required`);
  }
  const updates=new Map(proposal.updates.map(u=>[u.securityId,u]));
  const content:DatasetContent={...base,securities:base.securities.map(s=>{
    const update=updates.get(s.securityId);
    return update ? {...s,status:'ASSESSABLE' as const,statusReason:update.statusReason} : s;
  })};
  return {state:'CANDIDATE_NOT_AUTHORIZED' as const,baseDatasetVersion:baseVersion,candidateDatasetVersion:computeContentDigest(content),
    identityVersions:proposal.identityVersions,content,
    caveat:'Proposed status changes only; source authenticity, coverage, authorization, consumer compatibility, backup and publication are not established.'};
}
