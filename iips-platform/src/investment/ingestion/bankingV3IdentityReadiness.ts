/**
 * Read-only factual observations, not an eligibility/admission/authorization decision.
 * A valid roster, matching status or declared coverage does not authenticate its source.
 */
import type {DatasetContent} from '../fundamentals/types';
import type {IdentitySources} from '../identity/types';

export const BANKING_V3_Q2_IDENTITIES = [
  {name:'HDFC Bank',issuerId:'IN:CIN:L65920MH1994PLC080618',securityId:'IN:ISIN:INE040A01034'},
  {name:'ICICI Bank',issuerId:'IN:CIN:L65190GJ1994PLC021012',securityId:'IN:ISIN:INE090A01021'},
  {name:'SBI',issuerId:'IN:EQISIN:INE062A01020',securityId:'IN:ISIN:INE062A01020'},
  {name:'AU SFB',issuerId:'IN:CIN:L36911RJ1996PLC011381',securityId:'IN:ISIN:INE949L01017'},
] as const;

/** Report declarations for a specified date; do not infer corporate-action completeness. */
export function observeBankingV3IdentityReadiness(content:DatasetContent, identity:IdentitySources, asOf:string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || !Number.isFinite(Date.parse(asOf)) || new Date(asOf).toISOString().slice(0,10) !== asOf) {
    throw new Error('asOf must be a real YYYY-MM-DD date');
  }
  const banks=BANKING_V3_Q2_IDENTITIES.map(bank=>{
    const issuers=content.issuers.filter(i=>i.issuerId===bank.issuerId);
    const datasetSecurities=content.securities.filter(s=>s.issuerId===bank.issuerId && s.securityId===bank.securityId);
    const rosterIssuers=identity.roster.issuers.filter(i=>i.issuerId===bank.issuerId);
    const rosterSecurities=identity.roster.securities.filter(s=>s.issuerId===bank.issuerId && s.securityId===bank.securityId);
    const listings=identity.listingMap.entries.filter(l=>l.issuerId===bank.issuerId && l.securityId===bank.securityId && l.effectiveFrom<=asOf && (l.effectiveTo===null || l.effectiveTo>=asOf));
    const coverage=(identity.corporateActionTable.coverage ?? []).filter(c=>c.issuerId===bank.issuerId && c.securityId===bank.securityId && c.coveredFrom<=asOf && c.coveredThrough>=asOf);
    const isin=bank.securityId.slice('IN:ISIN:'.length);
    return {name:bank.name,datasetIssuerCount:issuers.length,datasetIssuerSectors:issuers.map(i=>i.sector),
      datasetSecurityStatuses:datasetSecurities.map(s=>s.status),datasetInstrumentTypes:datasetSecurities.map(s=>s.instrumentType),
      rosterIssuerStatuses:rosterIssuers.map(i=>i.status),rosterIssuerForeign:rosterIssuers.map(i=>i.foreignIssuer),
      rosterSecurityStatuses:rosterSecurities.map(s=>s.status),rosterInstrumentTypes:rosterSecurities.map(s=>s.instrumentType),
      sameIsinOtherIssuerCount:identity.roster.issuers.filter(i=>i.equityIsin===isin && i.issuerId!==bank.issuerId).length,
      sameSecurityOtherIssuerCount:identity.roster.securities.filter(s=>(s.isin===isin || s.securityId===bank.securityId) && s.issuerId!==bank.issuerId).length,
      activeListingCount:listings.length,declaredCoverageCount:coverage.length,
      declaredCoverageCheckedUtcDateAfterAsOf:coverage.filter(c=>new Date(c.checkedAt).toISOString().slice(0,10)>asOf).length};
  });
  return {state:'OBSERVATIONS_NOT_AUTHORIZATION' as const,asOf,identityDataClass:identity.rosterDataClass,banks,
    caveat:'Declared status, listing and action coverage are not independent proof, completeness, authorization or permission to publish.'};
}
