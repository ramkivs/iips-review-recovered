/** Owner-specified Banking P/B valuation; eligibility claims are supplied, not verified here. */
export interface BankingValuationInput {
  readonly bookValuePerShare: number | null;
  readonly marketClose: number | null;
  readonly bvpsBasis: 'ISSUER_REPORTED_STANDALONE_ORDINARY' | null;
  readonly financialPublicationDate: string | null;
  readonly closeDate: string | null;
}
export type BankingValuationResult =
  | { readonly state: 'SCORED'; readonly priceToBook: number; readonly score: number; readonly weight: 15; readonly provenance: 'CALLER_DECLARED_NOT_INDEPENDENTLY_VERIFIED' }
  | { readonly state: 'MASKED'; readonly reason: string; readonly weight: 0; readonly provenance: 'CALLER_DECLARED_NOT_INDEPENDENTLY_VERIFIED' };
function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}
/** Linear segments share slope -25; evaluation is clamped at the owner-specified endpoints. */
export function scoreBankingValuation(input: BankingValuationInput): BankingValuationResult {
  const masked = (reason: string): BankingValuationResult => ({state:'MASKED', reason, weight:0, provenance:'CALLER_DECLARED_NOT_INDEPENDENTLY_VERIFIED'});
  if (!input || typeof input.bookValuePerShare !== 'number' || !Number.isFinite(input.bookValuePerShare) || input.bookValuePerShare <= 0) return masked('BVPS_MISSING_OR_NON_POSITIVE');
  if (typeof input.marketClose !== 'number' || !Number.isFinite(input.marketClose) || input.marketClose <= 0) return masked('CLOSE_MISSING_OR_NON_POSITIVE');
  if (input.bvpsBasis !== 'ISSUER_REPORTED_STANDALONE_ORDINARY') return masked('BVPS_BASIS_NOT_DECLARED');
  if (!validDate(input.financialPublicationDate) || !validDate(input.closeDate) || input.closeDate <= input.financialPublicationDate) return masked('PRICE_NOT_DEMONSTRABLY_AFTER_PUBLICATION');
  const priceToBook = input.marketClose / input.bookValuePerShare;
  if (!Number.isFinite(priceToBook)) return masked('PRICE_TO_BOOK_NOT_FINITE');
  return {state:'SCORED', priceToBook, score: Math.max(0, Math.min(100, 100 - 25 * (priceToBook - 1))), weight:15, provenance:'CALLER_DECLARED_NOT_INDEPENDENTLY_VERIFIED'};
}
