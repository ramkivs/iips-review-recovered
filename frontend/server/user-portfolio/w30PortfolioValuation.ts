/**
 * W-30 — owner-scoped personal-portfolio sourced valuation adapter.
 *
 * The portfolio read is a single exact IPD revision. Stored prices remain revision facts;
 * only W13's GOOD + eligibleForUse observation rule can populate observed value. The W29
 * boundary is consumed once for the unique, fully resolved D114 identities, and its request
 * echoes are checked before W13 receives any observations.
 */
import { createHash } from 'node:crypto';
import type { G2PortfolioView } from './userPortfolioContract.js';
import {
  consumeQuotes,
  type QuoteConsumptionDeps,
  type QuoteConsumptionEntry,
} from '../market-data/quoteConsumptionBoundary';
import { validateCanonicalDhanIdentity } from '../market-data/dhanCanonicalIdentity';
import type { DhanQuoteView } from '../market-data/dhanMarketDataRoutes';
import type { IpdFreshnessStatus } from '../market-data/dhanMarketDataTransport';
import {
  MAX_COVERAGE_ROWS,
  validateCapturedRevisionRef,
  type RevisionCoverageReaders,
  type RevisionFreshnessReadOutcome,
  type RevisionQuoteReadOutcome,
} from '../market-data/dhanRevisionCoverage';
import {
  measurePositionValuation,
  type PositionValuationInput,
} from '../investment/positionValuation';
import { formatCanonicalDhanIdentityKey } from '../market-data/dhanCanonicalIdentity';

export interface W30PortfolioValuationDeps {
  readonly quoteDeps?: QuoteConsumptionDeps;
  readonly now?: () => Date;
}

/** Read-cycle accounting; local-IPD dispatch is not proof of a Dhan/provider request. */
export interface W30RequestAccounting {
  readonly positionsConsidered: number;
  readonly activePositionsConsidered: number;
  readonly uniqueResolvedIdentitiesConsidered: number;
  readonly duplicateActivePositions: number;
  readonly requestsSubmittedToW29Boundary: number;
  readonly ipdQuoteRequestAttempts: number;
  readonly rateLimitedResponses: number;
  readonly notAttemptedAfterRateLimit: number;
  readonly otherUnavailableOutcomes: number;
  readonly quoteObservationsReturned: number;
  readonly w13EligibleUniqueObservations: number;
  readonly valuedPositions: number;
  readonly unvaluedActivePositions: number;
  readonly transportConfigured: boolean;
  readonly transportFailureCode: string | null;
  readonly vendorRequestCount: 'UNKNOWN';
  readonly rateLimitDisclosure: string | null;
}

interface W30ReaderBundle {
  readonly readers: RevisionCoverageReaders;
  readonly requestAccounting: Omit<W30RequestAccounting, 'w13EligibleUniqueObservations' | 'valuedPositions' | 'unvaluedActivePositions'>;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function segmentForHolding(exchange: unknown): 'NSE_EQ' | 'BSE_EQ' | undefined {
  if (exchange === 'NSE') return 'NSE_EQ';
  if (exchange === 'BSE') return 'BSE_EQ';
  return undefined;
}

function storedIdentityIsCoherent(holding: G2PortfolioView['holdings'][number]): boolean {
  const identity = holding.securityIdentity;
  const exchangeSegment = segmentForHolding(holding.exchange);
  if (holding.identityStatus !== 'RESOLVED' || holding.resolutionDisposition === 'MANUAL_PERSONAL_ENTRY' || identity == null || exchangeSegment === undefined ||
      typeof holding.companyId !== 'string' || holding.companyId.trim() === '' ||
      typeof identity.isin !== 'string' || typeof identity.series !== 'string' ||
      identity.series.trim() === '' || identity.isinAuthority !== 'NON_AUTHORITATIVE' ||
      identity.securityId !== `ISIN:${identity.isin}:${identity.series}` ||
      (holding.isin !== undefined && holding.isin !== identity.isin)) return false;
  return validateCanonicalDhanIdentity({
    companyId: holding.companyId,
    securityId: identity.securityId,
    exchangeSegment,
  }, 'quote').ok;
}

function stableRowIds(holdings: G2PortfolioView['holdings']): string[] {
  const occurrence = new Map<string, number>();
  return holdings.map((holding) => {
    const securityId = holding.securityIdentity?.securityId ?? 'UNRESOLVED';
    const segment = segmentForHolding(holding.exchange) ?? 'NO_VENUE';
    const identityKey = JSON.stringify([holding.companyId, securityId, segment, holding.lineageDigest]);
    const n = occurrence.get(identityKey) ?? 0;
    occurrence.set(identityKey, n + 1);
    // Stable opaque row reference derived from full identity + persisted lineage; repeated rows get a deterministic occurrence suffix.
    const digest = createHash('sha256').update(identityKey).digest('hex');
    return `w30:${digest}:${n}`;
  });
}

function asQuoteView(entry: QuoteConsumptionEntry): DhanQuoteView {
  return {
    freshness: entry.freshness,
    qualityState: entry.qualityState ?? 'UNAVAILABLE',
    asOf: entry.asOf,
    receivedAt: entry.receivedAt,
    evaluatedAt: entry.evaluatedAt,
    quote: entry.value,
    securityId: entry.securityId,
    provenance: entry.provenance === null ? null : {
      sourceClassification: entry.provenance.sourceClassification,
      dataVersion: entry.provenance.dataVersion,
      lineageHash: entry.provenance.lineageHash,
      vendorTier: entry.provenance.vendorTier,
    },
    providerQualification: entry.providerQualification,
    freshnessStatus: entry.freshnessStatus,
    freshnessStatusFailure: entry.freshnessStatusFailure,
  };
}

/** Build a W13 reader over one W29 batch; no direct provider client or browser credential. */
export async function createW30W13Readers(
  holdings: G2PortfolioView['holdings'],
  deps: W30PortfolioValuationDeps = {},
): Promise<W30ReaderBundle> {
  const requestScopes = new Map<string, { companyId: string; securityId: string; exchangeSegment: 'NSE_EQ' | 'BSE_EQ' }>();
  for (const holding of holdings) {
    if (!holding.active || !storedIdentityIsCoherent(holding)) continue;
    const exchangeSegment = segmentForHolding(holding.exchange)!;
    const identity = {
      companyId: holding.companyId,
      securityId: holding.securityIdentity!.securityId,
      exchangeSegment,
    };
    requestScopes.set(formatCanonicalDhanIdentityKey(identity), identity);
  }
  const scopes = [...requestScopes.values()];
  const batch = scopes.length === 0 ? null : await consumeQuotes(scopes, deps.quoteDeps);
  const entryByIdentity = new Map<string, QuoteConsumptionEntry>();
  const ambiguousIdentityKeys = new Set<string>();
  if (batch !== null) {
    for (const entry of batch.entries) {
      const request = entry.request;
      if (request.companyId === null || request.securityId === null || request.exchangeSegment === null) continue;
      const key = formatCanonicalDhanIdentityKey({
        companyId: request.companyId,
        securityId: request.securityId,
        exchangeSegment: request.exchangeSegment,
      });
      // A repeated echo is ambiguous. Once ambiguous, never re-admit it after another duplicate.
      if (entryByIdentity.has(key)) {
        entryByIdentity.delete(key);
        ambiguousIdentityKeys.add(key);
      } else if (!ambiguousIdentityKeys.has(key)) {
        entryByIdentity.set(key, entry);
      }
    }
  }

  const lookup = (scope: { companyId: string; securityId: string; exchangeSegment?: string }) => {
    if (scope.exchangeSegment !== 'NSE_EQ' && scope.exchangeSegment !== 'BSE_EQ') return null;
    return entryByIdentity.get(formatCanonicalDhanIdentityKey({
      companyId: scope.companyId,
      securityId: scope.securityId,
      exchangeSegment: scope.exchangeSegment,
    })) ?? null;
  };

  const readQuote: RevisionCoverageReaders['readQuote'] = async (scope): Promise<RevisionQuoteReadOutcome> => {
    const entry = lookup(scope);
    if (entry === null || entry.request.companyId !== scope.companyId || entry.request.securityId !== scope.securityId || entry.request.exchangeSegment !== scope.exchangeSegment) {
      return { ok: false, code: 'QUOTE_IDENTITY_ECHO_MISMATCH', message: 'No unambiguous quote result matched the full requested identity.', identityFailure: false, dispatched: false };
    }
    if (entry.value === null || (entry.outcome !== 'CURRENT' && entry.outcome !== 'STALE')) {
      const identityFailure = entry.outcome === 'UNMAPPED' || entry.outcome === 'MALFORMED_IDENTITY';
      const unavailable = entry.unavailable;
      const dispatched = unavailable === null
        ? entry.malformedIdentity === null
        : unavailable.connectionAttempted;
      return {
        ok: false,
        code: entry.unmapped?.code ?? unavailable?.code ?? entry.malformedIdentity?.code ?? entry.outcome,
        message: entry.unmapped?.message ?? unavailable?.message ?? entry.malformedIdentity?.reason ?? 'No quote observation was returned.',
        identityFailure,
        dispatched,
        ...(unavailable?.notAttempted ? { notAttempted: true } : {}),
      };
    }
    return { ok: true, view: asQuoteView(entry) };
  };

  const readFreshness: RevisionCoverageReaders['readFreshness'] = async (query): Promise<RevisionFreshnessReadOutcome> => {
    const entry = lookup(query);
    const status = entry?.freshnessStatus;
    if (entry === null || status === null || status === undefined) {
      return { ok: false, code: entry?.freshnessStatusFailure?.code ?? 'FRESHNESS_STATUS_UNAVAILABLE', message: entry?.freshnessStatusFailure?.message ?? 'No freshness status was available for the exact identity.' };
    }
    // A GOOD/eligible status cannot qualify an observation with absent or conflicting as-of evidence.
    if (entry.asOf === null || status.asOf === null || !Number.isFinite(Date.parse(entry.asOf)) || !Number.isFinite(Date.parse(status.asOf)) || Date.parse(entry.asOf) !== Date.parse(status.asOf)) {
      return { ok: false, code: 'INCOHERENT_AS_OF_EVIDENCE', message: 'Quote and freshness observations do not carry the same valid as-of instant.' };
    }
    if (entry.outcome === 'STALE' && status.verdict === 'GOOD' && status.eligibleForUse === true) {
      return { ok: false, code: 'INCOHERENT_FRESHNESS_EVIDENCE', message: 'A stale quote outcome conflicts with a GOOD eligible freshness status.' };
    }
    return { ok: true, status: status as unknown as IpdFreshnessStatus };
  };

  const batchEntries = batch?.entries ?? [];
  const rateLimitedResponses = batchEntries.filter((entry) =>
    entry.unavailable?.code === 'RATE_LIMITED' && entry.unavailable.connectionAttempted,
  ).length;
  const notAttemptedAfterRateLimit = batchEntries.filter((entry) =>
    entry.unavailable?.code === 'RATE_LIMITED' && entry.unavailable.notAttempted,
  ).length;
  const requestsAttempted = batchEntries.filter((entry) => entry.unavailable === null
    ? entry.malformedIdentity === null
    : entry.unavailable.connectionAttempted).length;
  const otherUnavailableOutcomes = batchEntries.filter((entry) =>
    entry.outcome !== 'CURRENT' && entry.outcome !== 'STALE' &&
    entry.unavailable?.code !== 'RATE_LIMITED' && !entry.unavailable?.notAttempted,
  ).length;
  const eligibleActivePositions = holdings.filter((holding) => holding.active && storedIdentityIsCoherent(holding)).length;
  const readers: RevisionCoverageReaders = { readQuote, readFreshness, ...(deps.now ? { now: deps.now } : {}) };
  return {
    readers,
    requestAccounting: {
      positionsConsidered: holdings.length,
      activePositionsConsidered: holdings.filter((holding) => holding.active).length,
      uniqueResolvedIdentitiesConsidered: scopes.length,
      duplicateActivePositions: Math.max(0, eligibleActivePositions - scopes.length),
      requestsSubmittedToW29Boundary: scopes.length,
      ipdQuoteRequestAttempts: requestsAttempted,
      rateLimitedResponses,
      notAttemptedAfterRateLimit,
      otherUnavailableOutcomes,
      quoteObservationsReturned: batchEntries.filter((entry) => entry.value !== null).length,
      transportConfigured: batch?.transportConfigured ?? false,
      transportFailureCode: batch?.transportFailureCode ?? null,
      vendorRequestCount: 'UNKNOWN' as const,
      rateLimitDisclosure: rateLimitedResponses > 0
        ? 'The local IPD boundary returned RATE_LIMITED; IRR cannot infer whether Dhan was contacted or identify which component enforced the limit.'
        : null,
    },
  };
}

/** Read-only W30 composition over the exact G2 revision; never edits stored values. */
export async function measureW30PortfolioValuation(
  portfolio: G2PortfolioView,
  deps: W30PortfolioValuationDeps = {},
) {
  if (!portfolio || typeof portfolio !== 'object' || !Array.isArray(portfolio.holdings) ||
      !Number.isInteger(portfolio.revision) || portfolio.revision < 0 ||
      typeof portfolio.provenanceDigest !== 'string' || typeof portfolio.lastUpdated !== 'string') {
    return { ok: false as const, code: 'INVALID_PORTFOLIO_REVISION', message: 'The persisted portfolio revision is incomplete.' };
  }
  const capture = {
    portfolioId: portfolio.portfolioId,
    revision: portfolio.revision,
    provenanceDigest: portfolio.provenanceDigest,
    capturedAt: portfolio.lastUpdated,
  };
  const refCheck = validateCapturedRevisionRef(capture);
  if (!refCheck.ok) return refCheck;
  if (portfolio.holdings.length > MAX_COVERAGE_ROWS) {
    return { ok: false as const, code: 'TOO_MANY_ROWS', message: `position count exceeds the W13 bound of ${MAX_COVERAGE_ROWS}.` };
  }
  const rowIds = stableRowIds(portfolio.holdings);
  const positions: PositionValuationInput[] = portfolio.holdings.map((holding, index) => {
    const coherent = storedIdentityIsCoherent(holding);
    return {
      rowId: rowIds[index]!,
      companyId: holding.companyId,
      ...(coherent ? { exchangeSegment: segmentForHolding(holding.exchange) } : {}),
      securityId: coherent ? holding.securityIdentity!.securityId : null,
      quantity: holding.quantity,
      storedCurrentPrice: holding.currentPrice,
      storedMarketValue: holding.marketValue,
      storedWeightPercentage: holding.weightPercentage,
      active: holding.active,
    };
  });
  if (positions.some((position) => typeof position.rowId !== 'string' || position.rowId === '' || typeof position.active !== 'boolean' || !isFiniteNumber(position.quantity) || !isFiniteNumber(position.storedCurrentPrice) || !isFiniteNumber(position.storedMarketValue) || !isFiniteNumber(position.storedWeightPercentage))) {
    return { ok: false as const, code: 'INVALID_STORED_POSITION', message: 'A persisted holding contains non-finite revision facts.' };
  }
  const bundle = await createW30W13Readers(portfolio.holdings, deps);
  const measured = await measurePositionValuation(capture, positions, bundle.readers);
  if (!measured.ok) return measured;

  const eligibleUniqueIdentities = new Set<string>();
  measured.report.positions.forEach((entry, index) => {
    const holding = portfolio.holdings[index];
    if (entry.status !== 'VALUED' || holding === undefined || !storedIdentityIsCoherent(holding)) return;
    eligibleUniqueIdentities.add(formatCanonicalDhanIdentityKey({
      companyId: holding.companyId,
      securityId: holding.securityIdentity!.securityId,
      exchangeSegment: segmentForHolding(holding.exchange)!,
    }));
  });
  const requestAccounting: W30RequestAccounting = {
    ...bundle.requestAccounting,
    w13EligibleUniqueObservations: eligibleUniqueIdentities.size,
    valuedPositions: measured.report.totals.valued,
    unvaluedActivePositions: measured.report.totals.unvaluedActive,
  };
  return { ...measured, report: { ...measured.report, requestAccounting } };
}
