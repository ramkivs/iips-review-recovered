/**
 * W13 — per-position valuation and coverage: targeted tests.
 *
 * All readers are injected fakes — synthetic fixtures only, no live vendor request, no
 * host capture. These tests prove the mechanism's semantics (qualified-observation
 * enforcement, independent arithmetic, no fabricated zero, revision binding, refusal
 * behaviour, determinism), NOT live valuation coverage — that remains blocked on W06/B02.
 *
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';

import {
  measurePositionValuation,
  OPEN_W13_METHODOLOGY_DECISIONS,
  POSITION_VALUATION_SCHEMA,
  type PositionValuationInput,
} from './positionValuation';
import type {
  CapturedRevisionRef,
  RevisionCoverageReaders,
  RevisionFreshnessReadOutcome,
  RevisionQuoteReadOutcome,
} from '../market-data/dhanRevisionCoverage';
import type { DhanQuoteView, QuoteConsumptionValue } from '../market-data/quoteConsumptionBoundary';
import type { IpdFreshnessStatus } from '../market-data/dhanMarketDataTransport';

const CAPTURE: CapturedRevisionRef = {
  portfolioId: 'DHAN_PORTFOLIO',
  revision: 1,
  provenanceDigest: '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f',
  capturedAt: '2026-11-22T10:16:40Z',
};

const SECURITY = 'ISIN:INE415A01038:EQ';
const OTHER_SECURITY = 'ISIN:INE009A01021:EQ';

function quote(ltp: number, currency = 'INR'): DhanQuoteView {
  const value: QuoteConsumptionValue = {
    companyId: 'COMP-1',
    symbol: 'AGI',
    exchange: 'NSE',
    currency,
    ltp,
    open: ltp,
    high: ltp,
    low: ltp,
    previousClose: ltp,
    volume: 0,
    change: 0,
    pctChange: 0,
    bid: null,
    ask: null,
  };
  return {
    freshness: 'LIVE',
    qualityState: 'OK',
    asOf: '2026-11-23T09:30:00Z',
    receivedAt: '2026-11-23T09:30:01Z',
    evaluatedAt: '2026-11-23T09:30:02Z',
    quote: value,
    securityId: SECURITY,
    provenance: { sourceClassification: 'EXCHANGE', dataVersion: 'v1', lineageHash: 'abc123', vendorTier: 'T1' },
    providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
    freshnessStatus: null,
    freshnessStatusFailure: null,
  };
}

function freshness(verdict: string, eligibleForUse = verdict === 'GOOD'): IpdFreshnessStatus {
  return {
    domain: 'D01_QUOTES',
    cacheState: 'HIT',
    asOf: '2026-11-23T09:30:00Z',
    timestampEvidence: 'PROVIDER',
    receivedAt: '2026-11-23T09:30:01Z',
    evaluatedAt: '2026-11-23T09:30:02Z',
    observationEvaluatedAt: null,
    thresholdSeconds: 300,
    ageSeconds: 5,
    verdict,
    staleConcessionActive: false,
    suppressExecution: verdict !== 'GOOD',
    eligibleForUse,
    lastRefresh: { outcome: 'SUCCESS', lastFailure: null },
  } as IpdFreshnessStatus;
}

function position(overrides: Partial<PositionValuationInput> = {}): PositionValuationInput {
  return {
    rowId: 'row-1',
    companyId: 'COMP-1',
    exchangeSegment: 'NSE_EQ',
    securityId: SECURITY,
    quantity: 10,
    storedCurrentPrice: 240,
    storedMarketValue: 2400,
    storedWeightPercentage: 50,
    active: true,
    ...overrides,
  };
}

function readers(overrides: Partial<RevisionCoverageReaders> = {}): RevisionCoverageReaders & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    now: () => new Date('2026-11-23T10:00:00Z'),
    readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => {
      calls.push(`quote:${scope.securityId}`);
      return { ok: true, view: quote(250.5) };
    },
    readFreshness: async (query): Promise<RevisionFreshnessReadOutcome> => {
      calls.push(`fresh:${query.securityId}`);
      return { ok: true, status: freshness('GOOD') };
    },
    ...overrides,
  };
}

describe('W13 — revision binding is fail-closed before any read', () => {
  it('refuses a capture reference without a provenanceDigest and makes no read', async () => {
    const r = readers();
    const outcome = await measurePositionValuation({ ...CAPTURE, provenanceDigest: '' }, [position()], r);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe('CAPTURE_REF_INCOMPLETE');
    expect(r.calls).toEqual([]);
  });

  it('refuses a non-integer revision', async () => {
    const outcome = await measurePositionValuation({ ...CAPTURE, revision: 1.5 }, [position()], readers());
    expect(outcome.ok).toBe(false);
  });

  it('binds the report to the exact captured revision', async () => {
    const outcome = await measurePositionValuation(CAPTURE, [position()], readers());
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.report.schema).toBe(POSITION_VALUATION_SCHEMA);
      expect(outcome.report.capture).toEqual(CAPTURE);
      expect(outcome.report.evaluatedAt).toBe('2026-11-23T10:00:00.000Z');
    }
  });
});

describe('W13 — qualified-observation enforcement', () => {
  it('values a position from a GOOD quote: market value = quantity × ltp, independently recomputed', async () => {
    const outcome = await measurePositionValuation(CAPTURE, [position()], readers());
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const entry = outcome.report.positions[0];
    expect(entry.status).toBe('VALUED');
    expect(entry.observedMarketValue).toBe(2505); // 10 × 250.5, not the stored 2400
    expect(entry.currency).toBe('INR');
    if (entry.status === 'VALUED') {
      expect(entry.observation.ltp).toBe(250.5);
      expect(entry.observation.freshnessVerdict).toBe('GOOD');
      expect(entry.observation.asOf).toBe('2026-11-23T09:30:00Z');
      expect(entry.observation.providerQualification).toBe('SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED');
      expect(entry.storedDivergence).toBe(105); // |2505 − 2400|, reported not hidden
    }
  });

  it('makes exactly one quote and one freshness call per resolved identity, shared across positions', async () => {
    const r = readers();
    const outcome = await measurePositionValuation(
      CAPTURE,
      [position({ rowId: 'a' }), position({ rowId: 'b' }), position({ rowId: 'c', securityId: OTHER_SECURITY })],
      r,
    );
    expect(outcome.ok).toBe(true);
    expect(r.calls.filter((c) => c.startsWith('quote:'))).toEqual([`quote:${SECURITY}`, `quote:${OTHER_SECURITY}`]);
    expect(r.calls.filter((c) => c.startsWith('fresh:'))).toEqual([`fresh:${SECURITY}`, `fresh:${OTHER_SECURITY}`]);
  });

  it('never calls market data for an unresolved identity or a missing exchange segment', async () => {
    const r = readers();
    const outcome = await measurePositionValuation(CAPTURE, [position({ securityId: null })], r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.report.positions[0].status).toBe('IDENTITY_UNRESOLVED');
    expect(outcome.report.positions[0].observedMarketValue).toBeNull();
    expect(r.calls).toEqual([]);

    const missingSegmentReaders = readers();
    const missingSegment = await measurePositionValuation(
      CAPTURE,
      [position({ exchangeSegment: undefined })],
      missingSegmentReaders,
    );
    expect(missingSegment.ok).toBe(true);
    if (!missingSegment.ok) return;
    expect(missingSegment.report.positions[0]).toMatchObject({
      status: 'IDENTITY_UNRESOLVED',
      securityId: SECURITY,
      observedMarketValue: null,
    });
    expect(missingSegmentReaders.calls).toEqual([]);
  });

  it('does not share an observation across different company/exchange scopes with the same securityId', async () => {
    const r = readers();
    const outcome = await measurePositionValuation(
      CAPTURE,
      [
        position({ rowId: 'nse' }),
        position({ rowId: 'bse', companyId: 'COMP-2', exchangeSegment: 'BSE_EQ' }),
      ],
      r,
    );
    expect(outcome.ok).toBe(true);
    expect(r.calls.filter((call) => call.startsWith('quote:'))).toEqual([`quote:${SECURITY}`, `quote:${SECURITY}`]);
    expect(r.calls.filter((call) => call.startsWith('fresh:'))).toEqual([`fresh:${SECURITY}`, `fresh:${SECURITY}`]);
  });

  it('does not use the stored price when the quote is missing', async () => {
    const r = readers({
      readQuote: async (): Promise<RevisionQuoteReadOutcome> => {
        const view = quote(250.5);
        return { ok: true, view: { ...view, quote: null } };
      },
    });
    const outcome = await measurePositionValuation(CAPTURE, [position()], r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const entry = outcome.report.positions[0];
    expect(entry.status).toBe('OBSERVATION_MISSING');
    expect(entry.observedMarketValue).toBeNull();
    expect(entry.storedMarketValue).toBe(2400); // carried as a revision fact, not a valuation
  });

  it('keeps a missing quote-data diagnostic while classifying the value as missing', async () => {
    const r = readers({
      readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({
        ok: false,
        code: 'MISSING_QUOTE_DATA',
        message: 'captured quote view has no quote field',
        identityFailure: false,
      }),
    });
    const outcome = await measurePositionValuation(CAPTURE, [position()], r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.report.positions[0]).toMatchObject({
      status: 'OBSERVATION_MISSING',
      readError: { code: 'MISSING_QUOTE_DATA' },
      observedMarketValue: null,
    });
  });

  it('refuses to value on a STALE verdict — no concession is invented', async () => {
    const r = readers({ readFreshness: async () => ({ ok: true, status: freshness('STALE', false) }) });
    const outcome = await measurePositionValuation(CAPTURE, [position()], r);
    expect(outcome.ok && outcome.report.positions[0].status).toBe('NOT_VALUED_STALE');
  });

  it('keeps UNKNOWN (no observation) distinct from STALE and UNAVAILABLE', async () => {
    const r = readers({ readFreshness: async () => ({ ok: true, status: freshness('UNKNOWN', false) }) });
    const outcome = await measurePositionValuation(CAPTURE, [position()], r);
    expect(outcome.ok && outcome.report.positions[0].status).toBe('NOT_VALUED_UNKNOWN');
  });

  it('treats an unreadable freshness status as NOT_VALUED_STATUS_UNREADABLE and preserves its diagnostic', async () => {
    const r = readers({ readFreshness: async (): Promise<RevisionFreshnessReadOutcome> => ({ ok: false, code: 'MISSING_FRESHNESS_FILE', message: 'x' }) });
    const outcome = await measurePositionValuation(CAPTURE, [position()], r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.report.positions[0]).toMatchObject({
      status: 'NOT_VALUED_STATUS_UNREADABLE',
      readError: { code: 'MISSING_FRESHNESS_FILE', message: 'x' },
      observedMarketValue: null,
    });
  });

  it('reports a non-identity read failure as OBSERVATION_UNREADABLE with the code', async () => {
    const r = readers({
      readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({ ok: false, code: 'TRANSPORT_FAULT', message: 'reset', identityFailure: false }),
    });
    const outcome = await measurePositionValuation(CAPTURE, [position()], r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const entry = outcome.report.positions[0];
    expect(entry.status).toBe('OBSERVATION_UNREADABLE');
    if (entry.status !== 'VALUED') {
      expect(entry.readError?.code).toBe('TRANSPORT_FAULT');
    }
  });

  it('excludes inactive positions from totals but counts them', async () => {
    const outcome = await measurePositionValuation(CAPTURE, [position(), position({ rowId: 'i', active: false })], readers());
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.report.totals.positions).toBe(2);
    expect(outcome.report.totals.active).toBe(1);
    expect(outcome.report.totals.inactive).toBe(1);
    expect(outcome.report.positions[1].status).toBe('POSITION_INACTIVE');
  });
});

describe('W13 — aggregation never fabricates a zero or a mixed-currency total', () => {
  it('aggregates valued positions, reports coverage against the stored active total, marks the total partial when anything is unvalued', async () => {
    const r = readers({
      readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => ({
        ok: true,
        view: { ...quote(scope.securityId === SECURITY ? 250.5 : 100), securityId: scope.securityId },
      }),
    });
    const positions = [
      position({ rowId: 'a' }), // valued 2505, stored 2400
      position({ rowId: 'b', securityId: OTHER_SECURITY, storedMarketValue: 1600, storedWeightPercentage: 50 }), // valued 1000
      position({ rowId: 'c', securityId: null, storedMarketValue: 800, storedWeightPercentage: 20 }), // unresolved
    ];
    const outcome = await measurePositionValuation(CAPTURE, positions, r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const totals = outcome.report.totals;
    expect(totals.valued).toBe(2);
    expect(totals.unvaluedActive).toBe(1);
    expect(totals.identityUnresolved).toBe(1);
    expect(totals.observedMarketValueTotal).toBe(3505); // 2505 + 1000
    expect(totals.storedActiveMarketValue).toBe(4800); // 2400 + 1600 + 800
    expect(totals.observedCoverageOfStored).toBeCloseTo((3505 / 4800) * 100, 2);
    expect(totals.observedTotalIsPartial).toBe(true);
  });

  it('D3/DUV-6: publishes the observed share BESIDE the stored percentage on every row', async () => {
    // The pair W12/D3 requires. Before this, the report carried only the stored weighting, so
    // "both weightings published side by side" could not be confirmed from the report at all.
    const r = readers({
      readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => ({
        ok: true,
        view: { ...quote(scope.securityId === SECURITY ? 250.5 : 100), securityId: scope.securityId },
      }),
    });
    const positions = [
      position({ rowId: 'a', storedWeightPercentage: 30 }), // observed 2505
      position({ rowId: 'b', securityId: OTHER_SECURITY, storedMarketValue: 1600, storedWeightPercentage: 50 }), // observed 1000
      position({ rowId: 'c', securityId: null, storedMarketValue: 800, storedWeightPercentage: 20 }),
    ];
    const outcome = await measurePositionValuation(CAPTURE, positions, r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    const byId = new Map(outcome.report.positions.map((p) => [p.rowId, p]));
    // Subtotal is the sum over VALUED rows only: 2505 + 1000 = 3505.
    expect(outcome.report.totals.observedValuedSubtotal).toBe(3505);
    expect(byId.get('a')!.observedShareOfValuedPct).toBeCloseTo((2505 / 3505) * 100, 2);
    expect(byId.get('b')!.observedShareOfValuedPct).toBeCloseTo((1000 / 3505) * 100, 2);

    // Both weightings readable on the same row, neither replacing the other (DUV-6).
    expect(byId.get('a')!.storedWeightPercentage).toBe(30);
    expect(byId.get('a')!.observedShareOfValuedPct).not.toBeNull();

    // An unvalued row has no observed share, and says why - never zero, never absent.
    expect(byId.get('c')!.observedShareOfValuedPct).toBeNull();
    expect(byId.get('c')!.observedShareSuppressionReason).toBe('NOT_VALUED');
  });

  it('D3/DUV-6: suppresses the observed share for EVERY row when currencies are mixed', async () => {
    const r = readers({
      readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => ({
        ok: true,
        // Currency is a parameter of the quote helper, not a field to patch on afterwards -
        // patching a non-existent key silently left both rows in INR and the mixed-currency
        // case never occurred.
        view: {
          ...quote(100, scope.securityId === SECURITY ? 'INR' : 'USD'),
          securityId: scope.securityId,
        },
      }),
    });
    const positions = [
      position({ rowId: 'a' }),
      position({ rowId: 'b', securityId: OTHER_SECURITY }),
    ];
    const outcome = await measurePositionValuation(CAPTURE, positions, r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.report.totals.mixedCurrencies).toBe(true);
    expect(outcome.report.totals.observedValuedSubtotal).toBeNull();
    for (const p of outcome.report.positions) {
      expect(p.observedShareOfValuedPct).toBeNull();
      if (p.status === 'VALUED') {
        expect(p.observedShareSuppressionReason).toBe('MIXED_CURRENCIES');
      }
    }
  });

  it('D2/DUV-13: published shares are 2 dp and are NOT adjusted to force 100%', async () => {
    // Three equal holdings give 33.33 each: 99.99, not 100. The residual stays visible at
    // displayed precision rather than being absorbed into a row.
    const r = readers({
      readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => ({
        ok: true,
        view: { ...quote(100), securityId: scope.securityId },
      }),
    });
    const positions = [
      position({ rowId: 'a', quantity: 1 }),
      position({ rowId: 'b', securityId: OTHER_SECURITY, quantity: 1 }),
      position({ rowId: 'c', securityId: 'ISIN:INE999Z01010:EQ', quantity: 1 }),
    ];
    const outcome = await measurePositionValuation(CAPTURE, positions, r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const shares = outcome.report.positions.map((p) => p.observedShareOfValuedPct);
    for (const share of shares) expect(share).toBe(33.33);
    const sum = shares.reduce<number>((acc, v) => acc + (v ?? 0), 0);
    expect(sum).toBeCloseTo(99.99, 2);
    // Explicitly NOT 100: no artificial adjustment.
    expect(Math.abs(sum - 100)).toBeGreaterThan(0);
  });

  it('reports null (unknown) totals — never zero — when nothing is valued', async () => {
    const r = readers({ readFreshness: async () => ({ ok: true, status: freshness('UNKNOWN', false) }) });
    const outcome = await measurePositionValuation(CAPTURE, [position()], r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.report.totals.observedMarketValueTotal).toBeNull();
    expect(outcome.report.totals.observedCoverageOfStored).toBeNull();
    expect(outcome.report.totals.observedTotalIsPartial).toBe(true);
  });

  it('never sums mixed currencies: per-currency totals, null single total, mixed flag set', async () => {
    const r = readers({
      readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => ({
        ok: true,
        view: { ...quote(scope.securityId === SECURITY ? 250.5 : 100, scope.securityId === SECURITY ? 'INR' : 'USD'), securityId: scope.securityId },
      }),
    });
    const positions = [position({ rowId: 'a' }), position({ rowId: 'b', securityId: OTHER_SECURITY })];
    const outcome = await measurePositionValuation(CAPTURE, positions, r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const totals = outcome.report.totals;
    expect(totals.mixedCurrencies).toBe(true);
    expect(totals.observedMarketValueTotal).toBeNull();
    expect(totals.perCurrency).toEqual([
      { currency: 'INR', valuedPositions: 1, observedMarketValue: 2505 },
      { currency: 'USD', valuedPositions: 1, observedMarketValue: 1000 },
    ]);
  });
});

/**
 * B9a — no fabricated valuation success (design §8.4.4, §8.4.5).
 *
 * THE FAILURE THIS GUARDS
 *   A position carries a broker-stored `currentPrice`. When the market-data read fails, the
 *   tempting bug is to fall back to that number and call it a valuation. It would make the
 *   screen look populated while reporting a stale broker figure as a market observation.
 *   `stored.currentPrice` is a REVISION FACT; it is never an observation.
 *
 * WHAT IS ASSERTED
 *   1. A failing read yields `null` observed value on every row — never the stored price.
 *   2. A batch-level failure yields NO row `VALUED`, even when every row has a stored price.
 *   3. A stale-but-real observation is `NOT_VALUED_STALE`, is excluded from every total, and
 *      is never dressed as a current value.
 *   4. STRUCTURALLY, across a whole envelope under many failure modes, no observation object
 *      ever carries a number equal to a stored price that was not independently observed.
 *
 * The engine is NOT modified by these tests; they pin behaviour that already exists and add
 * the envelope-wide assertion the earlier tests did not make.
 */
describe('W13 — B9a: a stored broker price is never promoted to a market observation', () => {
  /** Every stored price in the fixture set, distinct so a leak is identifiable. */
  const STORED_PRICES = [2400, 1600, 800];
  const STORED_UNIT_PRICES = [240, 160, 80];
  /** Values deliberately distinct from every stored price, so a leak is unmistakable. */
  const OBSERVED_LTP = 137.25;

  function threePositions(): PositionValuationInput[] {
    return [
      position({ rowId: 'a', storedCurrentPrice: 240, storedMarketValue: 2400, storedWeightPercentage: 50 }),
      position({ rowId: 'b', securityId: OTHER_SECURITY, storedCurrentPrice: 160, storedMarketValue: 1600, storedWeightPercentage: 30 }),
      position({ rowId: 'c', companyId: 'COMP-2', securityId: 'ISIN:INE123A01016:EQ', storedCurrentPrice: 80, storedMarketValue: 800, storedWeightPercentage: 20 }),
    ];
  }

  it('a failed quote read leaves the observed value null and the stored price untouched as a revision fact', async () => {
    const r = readers({
      readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({
        ok: false,
        code: 'TRANSPORT_ERROR',
        message: 'synthetic transport failure',
        identityFailure: false,
        dispatched: true,
        notAttempted: false,
      }),
    });
    const outcome = await measurePositionValuation(CAPTURE, [position()], r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const entry = outcome.report.positions[0];
    expect(entry.status).toBe('OBSERVATION_UNREADABLE');
    expect(entry.readError).toMatchObject({ code: 'TRANSPORT_ERROR', dispatched: true, notAttempted: false });
    expect(entry.observedMarketValue).toBeNull();
    expect(entry.observation).toBeNull();
    // The stored figure survives ONLY as the labelled revision fact.
    expect(entry.storedCurrentPrice).toBe(240);
    expect(entry.storedMarketValue).toBe(2400);
    expect(outcome.report.totals.observedMarketValueTotal).toBeNull();
  });

  it('a batch-level failure values nothing, even though every row carries a usable stored price', async () => {
    const r = readers({
      readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({
        ok: false,
        code: 'RATE_LIMITED',
        message: 'synthetic provider budget exhausted',
        identityFailure: false,
      }),
    });
    const outcome = await measurePositionValuation(CAPTURE, threePositions(), r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    // No row is valued, and no row invents a number from its stored price.
    expect(outcome.report.positions.map((entry) => entry.status)).toEqual([
      'OBSERVATION_UNREADABLE',
      'OBSERVATION_UNREADABLE',
      'OBSERVATION_UNREADABLE',
    ]);
    expect(outcome.report.positions.every((entry) => entry.status !== 'VALUED')).toBe(true);
    expect(outcome.report.positions.every((entry) => entry.observedMarketValue === null)).toBe(true);
    expect(outcome.report.totals.valued).toBe(0);
    expect(outcome.report.totals.observedMarketValueTotal).toBeNull();
    expect(outcome.report.totals.observedTotalIsPartial).toBe(true);
    // The stored total is still reported, but as a labelled denominator only.
    expect(outcome.report.totals.storedActiveMarketValue).toBe(4800);
  });

  it('a stale-but-real observation is NOT_VALUED_STALE, excluded from every total, and never current', async () => {
    /**
     * EXACT AGE SEMANTICS (§2.1.1 of the increment plan, from freshness_evaluator.js:9-60):
     *   age <= 900 s          -> GOOD         eligibleForUse true   -> VALUED
     *   900 s < age <= 1800 s -> STALE        eligibleForUse false  -> NOT_VALUED_STALE
     *   age > 1800 s          -> UNAVAILABLE  eligibleForUse false  -> NOT_VALUED_UNAVAILABLE
     *
     * This fixture is in the MIDDLE band: 1,200 s old. Constructing it at <= 900 s would
     * produce GOOD and would silently test the VALUED path while claiming to test staleness.
     */
    const ageSeconds = 1200;
    const observedAsOf = '2026-11-23T09:10:00Z';
    const r = readers({
      readQuote: async (): Promise<RevisionQuoteReadOutcome> => {
        const view = quote(OBSERVED_LTP);
        return { ok: true, view: { ...view, asOf: observedAsOf } };
      },
      readFreshness: async (): Promise<RevisionFreshnessReadOutcome> => ({
        ok: true,
        status: {
          ...freshness('STALE', false),
          ageSeconds,
          thresholdSeconds: 900,
          staleConcessionActive: true,
          suppressExecution: true,
        },
      }),
    });

    const outcome = await measurePositionValuation(CAPTURE, threePositions(), r);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    for (const entry of outcome.report.positions) {
      expect(entry.status).toBe('NOT_VALUED_STALE');
      expect(entry.observedMarketValue).toBeNull();
      // The stale price is NOT promoted into the valued column.
      expect(entry.status).not.toBe('VALUED');
    }

    // Excluded from every total: nothing is valued, so no total exists at all.
    expect(outcome.report.totals.valued).toBe(0);
    expect(outcome.report.totals.observedMarketValueTotal).toBeNull();
    expect(outcome.report.totals.perCurrency).toEqual([]);
    expect(outcome.report.totals.observedCoverageOfStored).toBeNull();
    expect(outcome.report.totals.observedTotalIsPartial).toBe(true);
    // No per-currency subtotal smuggles the stale value in as a zero either.
    expect(outcome.report.totals.perCurrency.some((entry) => entry.observedMarketValue === 0)).toBe(false);
  });

  it('structurally: no observation object in any envelope carries a stored price', async () => {
    /**
     * The envelope-wide assertion. Each scenario is a distinct failure mode, and in every
     * one the serialised report must not contain any stored unit price inside an
     * `observation` object. Checking the JSON, not the typed shape, catches a leak that a
     * type-level assertion would miss if a field were added later.
     */
    const scenarios: { readonly name: string; readonly readers: RevisionCoverageReaders }[] = [
      {
        name: 'transport failure',
        readers: readers({
          readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({
            ok: false, code: 'TRANSPORT_ERROR', message: 'synthetic', identityFailure: false,
          }),
        }),
      },
      {
        name: 'rate limited',
        readers: readers({
          readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({
            ok: false, code: 'RATE_LIMITED', message: 'synthetic', identityFailure: false,
          }),
        }),
      },
      {
        name: 'missing quote data',
        readers: readers({
          readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({
            ok: false, code: 'MISSING_QUOTE_DATA', message: 'synthetic', identityFailure: false,
          }),
        }),
      },
      {
        name: 'null quote in a served envelope',
        readers: readers({
          readQuote: async (): Promise<RevisionQuoteReadOutcome> => {
            const view = quote(OBSERVED_LTP);
            return { ok: true, view: { ...view, quote: null } };
          },
        }),
      },
      {
        name: 'stale observation',
        readers: readers({ readFreshness: async () => ({ ok: true, status: freshness('STALE', false) }) }),
      },
      {
        name: 'unavailable observation',
        readers: readers({ readFreshness: async () => ({ ok: true, status: freshness('UNAVAILABLE', false) }) }),
      },
      {
        name: 'unreadable freshness status',
        readers: readers({
          readFreshness: async (): Promise<RevisionFreshnessReadOutcome> => ({
            ok: false, code: 'TRANSPORT_ERROR', message: 'synthetic freshness failure',
          }),
        }),
      },
    ];

    for (const scenario of scenarios) {
      const outcome = await measurePositionValuation(CAPTURE, threePositions(), scenario.readers);
      expect(outcome.ok, scenario.name).toBe(true);
      if (!outcome.ok) continue;

      for (const entry of outcome.report.positions) {
        if (entry.observation !== null) {
          // Any observation that DOES exist must be genuinely observed, never a stored value.
          expect(STORED_UNIT_PRICES, `${scenario.name}: observation.ltp`).not.toContain(entry.observation.ltp);
          expect(STORED_PRICES, `${scenario.name}: observedMarketValue`).not.toContain(entry.observedMarketValue);
        }
      }

      // And the serialised envelope: no observation object may quote a stored unit price.
      const serialized = JSON.stringify(outcome.report.positions.map((entry) => entry.observation));
      for (const stored of STORED_UNIT_PRICES) {
        expect(serialized, `${scenario.name}: stored unit price ${stored} leaked into an observation`).not.toContain(String(stored));
      }
    }
  });
});

describe('W13 — reproducibility and disclosed open decisions', () => {
  it('is byte-identical across repeated runs with the same pinned inputs and clock', async () => {
    const positions = [position({ rowId: 'a' }), position({ rowId: 'b', securityId: OTHER_SECURITY })];
    const first = await measurePositionValuation(CAPTURE, positions, readers());
    const second = await measurePositionValuation(CAPTURE, positions, readers());
    expect(first).toEqual(second);
  });

  it('carries the open W12 methodology decisions on every report instead of inventing rules', async () => {
    const outcome = await measurePositionValuation(CAPTURE, [position()], readers());
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.report.openMethodologyDecisions).toEqual(OPEN_W13_METHODOLOGY_DECISIONS);
    expect(outcome.report.openMethodologyDecisions.length).toBeGreaterThanOrEqual(3);
    // The published text must not assert that D1/D2/D3 are undecided: they were decided at policy
    // level on 2026-12-08. Checked as a property of the strings rather than by pinning the wording,
    // so a future edit cannot silently reintroduce the drift.
    const text = OPEN_W13_METHODOLOGY_DECISIONS.join(' ');
    expect(text).not.toMatch(/\bUNDECIDED\b/);
    expect(text).not.toMatch(/is a W12 decision\./);
    expect(text).toMatch(/D1\)[^.]*DECIDED 2026-12-08/);
    expect(text).toMatch(/D2\)[^.]*DECIDED 2026-12-08/);
    expect(text).toMatch(/D3[^.]*DECIDED 2026-12-08/);
    // what genuinely remains open must still be stated, or the array would be misleading the other way
    expect(text).toMatch(/remains open|remains UNSET|UNSET/);
  });

  it('rejects malformed positions fail-closed', async () => {
    const outcome = await measurePositionValuation(CAPTURE, [{ rowId: '' } as PositionValuationInput], readers());
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.code).toBe('MALFORMED_POSITIONS');
  });
});
