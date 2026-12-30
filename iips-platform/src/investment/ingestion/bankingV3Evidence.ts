/** Validation of the owner-declared Banking V3 evidence envelope at the dataset boundary.
 * This verifies structure and dataset binding, not the truth of issuer filings. */
import type { DatasetContent } from '../fundamentals/types';

// These ordinary-share security identifiers are recorded in the Banking intake's
// issuer/market receipts; they establish identity, not a price or valuation.
const ISSUER_SECURITY: Readonly<Record<string,string>> = Object.freeze({
  HDFC_Bank:'IN:ISIN:INE040A01034', ICICI_Bank:'IN:ISIN:INE090A01021',
  SBI:'IN:ISIN:INE062A01020', AU_SFB:'IN:ISIN:INE949L01017',
});
const FIELDS = ['roa','roe','nim','casa','gnpa','nnpa','cet1','car','growth','efficiency','bookValuePerShare','marketClose'] as const;
const isRecord = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x);
const nonblank = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;
const day = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10) === x;
// Invalid or unavailable valuation dates are retained for the V3 valuation gate to mask.
const nullableDateClaim = (x: unknown) => x === null || nonblank(x);

export function assertBankingV3Evidence(content: DatasetContent): void {
  const rows: unknown = content.bankingV3Evidence;
  if (rows === undefined) return;
  if (!Array.isArray(rows)) throw new Error('Banking V3 evidence must be an array');
  const seen = new Set<string>();
  for (const row of rows) {
    if (!isRecord(row) || !nonblank(row.issuerId) || !day(row.periodEnd) || !nonblank(row.filingRef) || !isRecord(row.input)) throw new Error('Invalid Banking V3 evidence binding');
    const key = JSON.stringify([row.issuerId, row.periodEnd]);
    if (seen.has(key)) throw new Error('Duplicate Banking V3 issuer-period evidence');
    seen.add(key);
    const issuer = content.issuers.filter(i => i.issuerId === row.issuerId && i.sector === 'Banking');
    const periods = content.periods.filter(p => p.issuerId === row.issuerId && p.period.periodEnd === row.periodEnd && p.filingRef === row.filingRef && p.period.statementScope === 'STANDALONE' && p.period.periodType === 'QUARTER' && p.period.quarterIndex !== null);
    if (issuer.length !== 1 || periods.length !== 1) throw new Error('Banking V3 evidence does not bind uniquely to a standalone issuer filing');
    const p = periods[0]!; const input = row.input;
    if (typeof p.filedAt !== 'string' || !day(p.filedAt.slice(0,10)) || !Number.isFinite(Date.parse(p.filedAt)) || p.filedAt.slice(0,10) < row.periodEnd) throw new Error('Invalid Banking V3 filing publication');
    if (!['AU_SFB','HDFC_Bank','ICICI_Bank','SBI'].includes(String(input.issuer)) || input.quarter !== `Q${p.period.quarterIndex}FY${String(p.period.fiscalYear).slice(-2)}` || !isRecord(input.values) || !isRecord(input.maskReasons) || !isRecord(input.valuationProvenance) || !Array.isArray(input.sourceCaptures) || !input.sourceCaptures.length) throw new Error('Invalid Banking V3 evidence envelope');
    const securityId = ISSUER_SECURITY[String(input.issuer)];
    const security = content.securities.filter(s => s.securityId === securityId);
    if (security.length !== 1 || security[0]!.issuerId !== row.issuerId || security[0]!.instrumentType !== 'EQUITY') throw new Error('Banking V3 issuer identity is not bound to its declared ordinary security');
    if (Object.keys(input.values).length !== FIELDS.length || FIELDS.some(f => !(f in (input.values as Record<string, unknown>)))) throw new Error('Banking V3 evidence requires twelve explicit fields');
    for (const field of FIELDS) {
      const value = input.values[field]; const reason = input.maskReasons[field];
      if (value !== null && (typeof value !== 'number' || !Number.isFinite(value))) throw new Error('Invalid Banking V3 evidence value');
      if (value === null && !['bookValuePerShare','marketClose'].includes(field) && !nonblank(reason)) throw new Error('A masked Banking V3 field requires a reason');
      if (reason !== undefined && !nonblank(reason)) throw new Error('Invalid Banking V3 mask reason');
      if (reason !== undefined && value !== null && !(field === 'bookValuePerShare' || field === 'marketClose') ) throw new Error('A present Banking V3 field cannot have a mask reason');
      if (reason !== undefined && typeof value === 'number' && value > 0) throw new Error('A positive Banking V3 value cannot have a mask reason');
    }
    if (Object.keys(input.maskReasons).some(k => !FIELDS.includes(k as typeof FIELDS[number]))) throw new Error('Unknown Banking V3 mask field');
    if (![null,'IEA','WHOLE_BANK','ISSUER_REPORTED'].includes(input.nimBasis as never)) throw new Error('Invalid Banking V3 NIM basis');
    const valuation = input.valuationProvenance;
    if (![null,'ISSUER_REPORTED_STANDALONE_ORDINARY'].includes(valuation.bvpsBasis as never) || !nullableDateClaim(valuation.financialPublicationDate) || !nullableDateClaim(valuation.closeDate)) throw new Error('Invalid Banking V3 valuation provenance');
    for (const c of input.sourceCaptures) {
      if (!isRecord(c) || !nonblank(c.sourceRef) || ![true,false].includes(c.retrievedLater as never)) throw new Error('Invalid Banking V3 source capture');
      if (c.capturePrecision === 'DATE') { if (c.captureTimestamp !== null || !day(c.captureDate)) throw new Error('Invalid date capture'); }
      else if (c.capturePrecision === 'TIMESTAMP') { if (typeof c.captureTimestamp !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(c.captureTimestamp) || !Number.isFinite(Date.parse(c.captureTimestamp)) || !day(c.captureTimestamp.slice(0,10)) || (c.captureDate !== null && c.captureDate !== c.captureTimestamp.slice(0,10))) throw new Error('Invalid timestamp capture'); }
      else throw new Error('A dated Banking V3 source capture is required');
    }
  }
}
