/**
 * Disabled quarterly/W11 portfolio-evidence boundary: consistency diagnostics only.
 *
 * The W11 evidence type is reused so future wiring has one portfolio shape. The
 * evidence is still untrusted caller data; this module does not read a portfolio,
 * authenticate an owner, select an issuer, run W10/W11, or return an engine plan.
 * It is never a gate that enables quarterly execution.
 */
import type { PortfolioRevisionEvidence } from '../execution/types';
import { diagnoseQuarterlyBankingClaim } from './diagnostics';

export interface QuarterlyPortfolioDiagnostics {
  readonly state: 'WITHHELD';
  readonly issues: readonly string[];
}
const record = (x: unknown): Record<string, unknown> | null =>
  x !== null && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : null;
const text = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;
const day = (x: unknown): string | null => {
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return null;
  const d = new Date(`${x}T00:00:00.000Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === x ? x : null;
};

/**
 * Inspect a quarterly claim beside a W11-shaped portfolio read. All metadata is
 * asserted; even a matching ownerBindingRef is not verified owner authorization.
 * Requires an explicit date-only read claim for this EOD-only design; W11 callers
 * using timestamps need a separately governed conversion, not a string slice.
 */
export function diagnoseQuarterlyPortfolioBinding(
  claim: unknown,
  portfolio: PortfolioRevisionEvidence,
): QuarterlyPortfolioDiagnostics {
  const issues = new Set<string>(diagnoseQuarterlyBankingClaim(claim).issues);
  issues.add('PORTFOLIO_READ_UNAUTHENTICATED');
  issues.add('OWNER_BINDING_UNVERIFIED');
  try {
    const q = record(claim), p = record(portfolio);
    if (q === null || p === null) issues.add('PORTFOLIO_OR_REQUEST_INVALID');
    else {
      if (!text(p.portfolioId) || p.portfolioId !== q.portfolioId) issues.add('PORTFOLIO_ID_MISMATCH');
      if (!Number.isSafeInteger(p.revision) || Number(p.revision) < 1 || p.revision !== q.portfolioRevision)
        issues.add('PORTFOLIO_REVISION_MISMATCH');
      if (!text(p.readSource)) issues.add('PORTFOLIO_READ_SOURCE_MISSING');
      if (!text(p.ownerBindingRef)) issues.add('OWNER_BINDING_CLAIM_MISSING');
      const asOf = day(q.asOfEodDate), observed = day(p.observedAt);
      if (asOf === null || observed === null) issues.add('PORTFOLIO_DATE_ONLY_REQUIRED');
      else if (observed > asOf) issues.add('PORTFOLIO_OBSERVED_AFTER_EOD');
      if (!Array.isArray(p.holdings) || p.holdings.length > 10000) issues.add('PORTFOLIO_HOLDINGS_INVALID');
      else if (!Number.isSafeInteger(q.holdingIndex) || Number(q.holdingIndex) < 0) issues.add('HOLDING_INDEX_INVALID');
      else {
        const matches = p.holdings.map(record).filter(h => h !== null && h.holdingIndex === q.holdingIndex);
        if (matches.length !== 1) issues.add('HOLDING_INDEX_MISSING_OR_AMBIGUOUS');
        else {
          const h = matches[0]!;
          if (!text(h.securityId) || h.securityId !== q.securityId) issues.add('HOLDING_SECURITY_MISMATCH');
          if (!text(h.issuerId) || h.issuerId !== q.issuerId) issues.add('HOLDING_ISSUER_MISMATCH');
          if (h.identityState !== 'RESOLVED' || h.assessable !== true ||
              (h.resolutionBasis !== 'ISIN' && h.resolutionBasis !== 'EXCHANGE_SYMBOL'))
            issues.add('HOLDING_IDENTITY_UNRESOLVED');
        }
      }
    }
  } catch { issues.add('PORTFOLIO_BINDING_UNREADABLE'); }
  return Object.freeze({state: 'WITHHELD', issues: Object.freeze([...issues].sort())});
}
