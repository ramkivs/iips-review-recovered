/**
 * Portfolio valuation view — Unit 4a tests (design §4.3, §5.2, §12, Appendix C, §7.2).
 *
 * WHAT THESE TESTS ESTABLISH
 *   1. The envelope shape, with `exchangeSource` on every row and `rowsByExchangeSource`
 *      summing to the row count (C5).
 *   2. The ladder as far as it is decidable today: `GOVERNED_LISTING` and `UNRESOLVED` only.
 *      Rung 2 is unrepresentable while `DUV-2` is open, and no default segment literal exists.
 *   3. `holdingKey` is revision-scoped, ordinal-free, and collides detectably across two lots
 *      of one security — the collision is resolved, not assumed away (Q4).
 *   4. The three dimensions are populated independently and obey Appendix C's cross-tabulation
 *      asserted as a TABLE, not spot-checked (§12.4 A17).
 *   5. P2-1: a stale row keeps its ORIGINAL `asOf` in a separate `staleObservation` block, is
 *      never `VALUED`, and never reaches a total.
 *   6. B9a at the envelope level: no stored price appears in any observation block, and the
 *      observed total equals the sum of the visible observed rows (DUV-13 basis).
 *
 * All engine input comes from injected readers. No vendor request, no host capture.
 *
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';

import {
  EXECUTION_STATUSES,
  EXCHANGE_SOURCES,
  PORTFOLIO_VALUATION_VIEW_SCHEMA,
  buildPortfolioValuationView,
  computeHoldingKeys,
  isAuthoritativeExchangeSource,
  resolveExchangeLadder,
  type PortfolioValuationViewRowInput,
} from './portfolioValuationView';
import {
  measurePositionValuation,
  type PositionValuationInput,
  type PositionValuationReport,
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
  revision: 5,
  provenanceDigest: '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f',
  capturedAt: '2026-11-22T10:16:40Z',
};

const SECURITY = 'ISIN:INE415A01038:EQ';
const OTHER_SECURITY = 'ISIN:INE009A01021:EQ';
const THIRD_SECURITY = 'ISIN:INE123A01016:EQ';

function quote(ltp: number, securityId = SECURITY): DhanQuoteView {
  const value: QuoteConsumptionValue = {
    companyId: 'COMP-1',
    symbol: 'AGI',
    exchange: 'NSE',
    currency: 'INR',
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
    securityId,
    provenance: { sourceClassification: 'EXCHANGE', dataVersion: 'v1', lineageHash: 'abc123', vendorTier: 'T1' },
    providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
    freshnessStatus: null,
    freshnessStatusFailure: null,
  };
}

function freshness(verdict: string, overrides: Partial<IpdFreshnessStatus> = {}): IpdFreshnessStatus {
  return {
    domain: 'D01_QUOTES',
    cacheState: 'HIT',
    asOf: '2026-11-23T09:30:00Z',
    timestampEvidence: 'PROVIDER',
    receivedAt: '2026-11-23T09:30:01Z',
    evaluatedAt: '2026-11-23T09:30:02Z',
    observationEvaluatedAt: null,
    thresholdSeconds: 900,
    ageSeconds: 5,
    verdict,
    staleConcessionActive: false,
    suppressExecution: verdict !== 'GOOD',
    eligibleForUse: verdict === 'GOOD',
    lastRefresh: { outcome: 'SUCCESS', lastFailure: null },
    ...overrides,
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

/** Per-identity behaviour so one batch can produce all three dimensions at once. */
type Behaviour = 'GOOD' | 'STALE' | 'UNAVAILABLE' | 'NO_QUOTE' | 'FAILED';

function readersFor(behaviourOf: (securityId: string) => Behaviour): RevisionCoverageReaders {
  return {
    now: () => new Date('2026-11-23T10:00:00Z'),
    readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => {
      const behaviour = behaviourOf(scope.securityId);
      if (behaviour === 'FAILED') {
        return { ok: false, code: 'TRANSPORT_ERROR', message: 'synthetic failure', identityFailure: false };
      }
      const view = quote(137.25, scope.securityId);
      return { ok: true, view: behaviour === 'NO_QUOTE' ? { ...view, quote: null } : view };
    },
    readFreshness: async (query): Promise<RevisionFreshnessReadOutcome> => {
      const behaviour = behaviourOf(query.securityId);
      if (behaviour === 'FAILED') {
        return { ok: false, code: 'TRANSPORT_ERROR', message: 'synthetic freshness failure' };
      }
      if (behaviour === 'STALE') {
        // Middle band: 1,200 s is past the 900 s D01 threshold and inside the 1,800 s window.
        return { ok: true, status: freshness('STALE', { ageSeconds: 1200, staleConcessionActive: true }) };
      }
      if (behaviour === 'UNAVAILABLE' || behaviour === 'NO_QUOTE') {
        return { ok: true, status: freshness('UNAVAILABLE', { ageSeconds: 4000 }) };
      }
      return { ok: true, status: freshness('GOOD') };
    },
  };
}

function governed(segment: 'NSE_EQ' | 'BSE_EQ' = 'NSE_EQ'): PortfolioValuationViewRowInput['exchange'] {
  return { governedSegment: segment };
}

function unresolvedExchange(): PortfolioValuationViewRowInput['exchange'] {
  return { governedSegment: null };
}

/** Rung 2: no governed listing, but the stored broker row names an exchange. */
function storedRow(segment: 'NSE_EQ' | 'BSE_EQ' = 'NSE_EQ'): PortfolioValuationViewRowInput['exchange'] {
  return { governedSegment: null, storedRowSegment: segment };
}

async function buildView(
  positions: readonly PositionValuationInput[],
  readers: RevisionCoverageReaders,
  decorate: (entry: PositionValuationReport['positions'][number], index: number) => Partial<PortfolioValuationViewRowInput> = () => ({}),
): Promise<{ report: PositionValuationReport; view: ReturnType<typeof buildPortfolioValuationView> }> {
  const outcome = await measurePositionValuation(CAPTURE, [...positions], readers);
  if (!outcome.ok) throw new Error(`engine refused: ${outcome.code}`);
  const report = outcome.report;
  const inputs: PortfolioValuationViewRowInput[] = report.positions.map((entry, index) => ({
    valuation: entry,
    exchange: governed(),
    symbol: `SYM-${index}`,
    companyId: entry.status === 'IDENTITY_UNRESOLVED' ? null : `COMP-${index}`,
    securityId: entry.securityId,
    ...decorate(entry, index),
  }));
  return { report, view: buildPortfolioValuationView(report, inputs) };
}

describe('portfolio valuation view — envelope shape and the exchange vocabulary (C5)', () => {
  it('labels every row and counts rowsByExchangeSource so it sums to the row count', async () => {
    const positions = [
      position({ rowId: 'a' }),
      position({ rowId: 'b', securityId: OTHER_SECURITY }),
      // Unresolved identity: the engine makes zero data calls, and the ladder must say why.
      position({ rowId: 'c', securityId: null }),
    ];
    const { view } = await buildView(positions, readersFor(() => 'GOOD'), (entry, index) =>
      entry.status === 'IDENTITY_UNRESOLVED' ? { exchange: unresolvedExchange() } : index === 0 ? { exchange: governed('BSE_EQ') } : {},
    );

    expect(view.ok).toBe(true);
    if (!view.ok) return;

    expect(view.view.schema).toBe(PORTFOLIO_VALUATION_VIEW_SCHEMA);
    expect(view.view.rows).toHaveLength(3);

    // Every row carries a recognised source — a missing one would be a contract error.
    for (const row of view.view.rows) {
      expect(EXCHANGE_SOURCES).toContain(row.identity.exchangeSource);
    }

    expect(view.view.rows.map((row) => row.identity.exchangeSource)).toEqual([
      'GOVERNED_LISTING',
      'GOVERNED_LISTING',
      'UNRESOLVED',
    ]);

    // The aggregate must reconcile with the rows, exactly once each.
    const total = view.view.rowsByExchangeSource.reduce((sum, entry) => sum + entry.rows, 0);
    expect(total).toBe(view.view.rows.length);
    expect(view.view.rowsByExchangeSource).toEqual([
      { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 2, valued: 2 },
      // Present with zero rows: the aggregate reports every vocabulary member, so a reader
      // can see that rung 2 was available and NOT used.
      { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 0, valued: 0 },
      { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 1, valued: 0 },
    ]);
    expect(isAuthoritativeExchangeSource('GOVERNED_LISTING')).toBe(true);
    expect(isAuthoritativeExchangeSource('STORED_HOLDING_ROW')).toBe(false);
    expect(isAuthoritativeExchangeSource('UNRESOLVED')).toBe(false);
  });

  it('declares the three-rung ladder and publishes weights on the decided basis (DUV-12)', async () => {
    const { view } = await buildView([position()], readersFor(() => 'GOOD'));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.view.exchangeLadder).toBe('GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED');
    expect(EXCHANGE_SOURCES).toEqual(['GOVERNED_LISTING', 'STORED_HOLDING_ROW', 'UNRESOLVED']);
    // DUV-12 decided 2026-12-12: the basis is named on the envelope and on every row.
    expect(view.view.weights.basis).toBe('OF_VALUED_SUBTOTAL');
    expect(view.view.rows[0]!.weights.basis).toBe('OF_VALUED_SUBTOTAL');
    expect(view.view.rows[0]!.weights.observedShareOfValuedPct).toBe(100);
    // See portfolioValuationWeights.test.ts for the denominator, zero-total, mixed-currency and
    // rounding cases; this suite only pins that the field is present and labelled.
  });

  it('refuses an incoherent governed segment instead of defaulting one', async () => {
    const outcome = await measurePositionValuation(CAPTURE, [position()], readersFor(() => 'GOOD'));
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const entry = outcome.report.positions[0]!;

    // A governed segment must be one of the two valid values, or null. Anything else fails
    // closed rather than being quoted.
    const bogus = buildPortfolioValuationView(outcome.report, [
      { valuation: entry, exchange: { governedSegment: 'NSE_FO' as never } },
    ]);
    expect(bogus.ok).toBe(false);
    if (bogus.ok) return;
    expect(bogus.code).toBe('INCOHERENT_EXCHANGE_RESOLUTION');

    // Row count must match the engine's, in order.
    const shortRows = buildPortfolioValuationView(outcome.report, []);
    expect(shortRows.ok).toBe(false);
    if (shortRows.ok) return;
    expect(shortRows.code).toBe('ROW_COUNT_MISMATCH');
  });
});

describe('portfolio valuation view — holdingKey (Q4, §4.3.2)', () => {
  it('is revision-scoped: the same row yields a different key at a different revision', () => {
    const input: PortfolioValuationViewRowInput = {
      valuation: {
        rowId: 'a', securityId: SECURITY, quantity: 10, status: 'IDENTITY_UNRESOLVED',
        observedMarketValue: null, currency: null, observation: null,
        storedCurrentPrice: 240, storedMarketValue: 2400, storedWeightPercentage: 50, readError: null,
      },
      exchange: governed(),
      symbol: 'AGI',
      companyId: 'COMP-1',
    };
    const atFive = computeHoldingKeys([input], 5);
    const atSix = computeHoldingKeys([input], 6);
    expect(atFive[0]).toMatch(/^r5:sha256:[0-9a-f]{64}$/);
    expect(atSix[0]).toMatch(/^r6:sha256:[0-9a-f]{64}$/);
    expect(atFive[0]).not.toBe(atSix[0]);
  });

  it('is ordinal-free: reordering rows does not change any non-colliding key', async () => {
    const positions = [
      position({ rowId: 'a' }),
      position({ rowId: 'b', securityId: OTHER_SECURITY }),
    ];
    const forward = await buildView(positions, readersFor(() => 'GOOD'));
    const reversed = await buildView([...positions].reverse(), readersFor(() => 'GOOD'), (entry, index) => ({
      symbol: index === 0 ? 'SYM-1' : 'SYM-0',
      companyId: index === 0 ? 'COMP-1' : 'COMP-0',
    }));

    expect(forward.view.ok && reversed.view.ok).toBe(true);
    if (!forward.view.ok || !reversed.view.ok) return;

    // Key by a stable label rather than by position, then compare the sets.
    const keyOf = (view: { rows: readonly { symbol: string | null; holdingKey: string }[] }): Map<string, string> =>
      new Map(view.rows.map((row) => [row.symbol ?? '', row.holdingKey]));
    expect(keyOf(reversed.view.view)).toEqual(keyOf(forward.view.view));
  });

  it('detects and resolves a two-lot collision instead of assuming uniqueness', async () => {
    // Two lots of ONE security, identical quantity and identical labels: the fingerprint is
    // genuinely the same, which is exactly the Q4 case.
    const positions = [
      position({ rowId: 'lot-1', quantity: 10 }),
      position({ rowId: 'lot-2', quantity: 10 }),
    ];
    const { view } = await buildView(positions, readersFor(() => 'GOOD'), () => ({
      symbol: 'AGI',
      companyId: 'COMP-1',
      isin: 'INE415A01038',
      sourceBroker: 'DHAN',
      lineageDigest: 'digest-1',
    }));

    expect(view.ok).toBe(true);
    if (!view.ok) return;

    const keys = view.view.rows.map((row) => row.holdingKey);
    expect(keys).toHaveLength(2);
    // Both entries survive — two lots are two positions, not one.
    expect(view.view.totals.valued).toBe(2);
    // And the keys are distinct, with the collision made visible in the key itself.
    expect(new Set(keys).size).toBe(2);
    // BOTH colliding rows carry the disambiguator — no lot is silently the "primary" one.
    expect(keys[0]!).toMatch(/:lot0$/);
    expect(keys[1]!).toMatch(/:lot1$/);
    // And the suffix IS the row's ordinal, so it is stable for this revision only.
    expect(keys.map((key) => key.split(':').pop())).toEqual(view.view.rows.map((row) => `lot${row.ordinal}`));
    // The disambiguator is ordinal-derived and revision-scoped, so it can never link revisions.
    expect(keys[0]!.startsWith('r5:sha256:')).toBe(true);
    // Ordinals are exposed separately, labelled positional, and are not identities.
    expect(view.view.rows.map((row) => row.ordinal)).toEqual([0, 1]);
  });
});

describe('portfolio valuation view — three dimensions, cross-tabulated (Appendix C, A17)', () => {
  it('populates valuation status, quote outcome and execution status independently', async () => {
    const positions = [
      position({ rowId: 'valued', securityId: SECURITY }),
      position({ rowId: 'stale', securityId: OTHER_SECURITY }),
      position({ rowId: 'unavailable', securityId: THIRD_SECURITY }),
      position({ rowId: 'unresolved', securityId: null }),
    ];
    const behaviours: Record<string, Behaviour> = {
      [SECURITY]: 'GOOD',
      [OTHER_SECURITY]: 'STALE',
      [THIRD_SECURITY]: 'UNAVAILABLE',
    };
    const { view } = await buildView(
      positions,
      readersFor((securityId) => behaviours[securityId] ?? 'GOOD'),
      (entry) => (entry.status === 'IDENTITY_UNRESOLVED' ? { exchange: unresolvedExchange() } : {}),
    );
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    const crossTab = view.view.rows.map((row) => ({
      status: row.valuation.status,
      outcome: row.quote.outcome,
      execution: row.execution.status,
    }));

    // Asserted as a TABLE, not spot-checked: every row appears once, with all three
    // dimensions, and the combination is one Appendix C permits.
    expect(crossTab).toEqual([
      { status: 'VALUED', outcome: 'CURRENT', execution: 'ATTEMPTED_AND_SERVED' },
      { status: 'NOT_VALUED_STALE', outcome: 'STALE', execution: 'ATTEMPTED_AND_SERVED' },
      { status: 'NOT_VALUED_UNAVAILABLE', outcome: 'UNAVAILABLE', execution: 'ATTEMPTED_AND_ERROR' },
      { status: 'IDENTITY_UNRESOLVED', outcome: null, execution: 'NOT_REQUIRED' },
    ]);

    // INVARIANT 2: NOT_REQUIRED iff unresolved or inactive.
    for (const row of view.view.rows) {
      const notRequired = row.execution.status === 'NOT_REQUIRED';
      const unresolvedOrInactive = row.valuation.status === 'IDENTITY_UNRESOLVED' || row.valuation.status === 'POSITION_INACTIVE';
      expect(notRequired).toBe(unresolvedOrInactive);
    }
    // INVARIANT 3: NOT_ATTEMPTED implies NOT_VALUED_UNKNOWN.
    for (const row of view.view.rows) {
      if (row.execution.status === 'NOT_ATTEMPTED') expect(row.valuation.status).toBe('NOT_VALUED_UNKNOWN');
    }
    // INVARIANT 4: CURRENT implies VALUED.
    for (const row of view.view.rows) {
      if (row.quote.outcome === 'CURRENT') expect(row.valuation.status).toBe('VALUED');
    }
    // INVARIANT 5: no status word from outside the three vocabularies.
    for (const row of view.view.rows) {
      expect(EXECUTION_STATUSES).toContain(row.execution.status);
      expect(EXCHANGE_SOURCES).toContain(row.identity.exchangeSource);
    }
  });

  it('maps a rate-limited read to ATTEMPTED_AND_REFUSED — a refusal, not a zero', async () => {
    const rateLimited: RevisionCoverageReaders = {
      now: () => new Date('2026-11-23T10:00:00Z'),
      readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({
        ok: false, code: 'RATE_LIMITED', message: 'synthetic budget exhausted', identityFailure: false,
      }),
      readFreshness: async (): Promise<RevisionFreshnessReadOutcome> => ({ ok: true, status: freshness('GOOD') }),
    };
    const { view } = await buildView([position()], rateLimited);
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    const row = view.view.rows[0]!;
    expect(row.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(row.quote.failureCode).toBe('RATE_LIMITED');
    expect(row.execution.status).toBe('ATTEMPTED_AND_REFUSED');
    // The refusal is reported as a refusal; nothing becomes zero.
    expect(row.valuation.observedMarketValue).toBeNull();
    expect(view.view.totals.observedMarketValue).toBeNull();
    expect(view.view.totals.partialMarker).toBe('PARTIAL');
  });

  it('refuses to value an unresolved identity and makes zero data calls', async () => {
    let calls = 0;
    const counting = readersFor(() => 'GOOD');
    const wrapped: RevisionCoverageReaders = {
      now: counting.now,
      readQuote: async (scope) => {
        calls += 1;
        return counting.readQuote(scope);
      },
      readFreshness: async (query) => {
        calls += 1;
        return counting.readFreshness(query);
      },
    };
    const { view } = await buildView([position({ securityId: null })], wrapped, () => ({
      exchange: unresolvedExchange(),
    }));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(calls).toBe(0);
    expect(view.view.rows[0]!.valuation.status).toBe('IDENTITY_UNRESOLVED');
    expect(view.view.rows[0]!.execution.status).toBe('NOT_REQUIRED');
    expect(view.view.rows[0]!.quote.outcome).toBeNull();
  });
});

describe('portfolio valuation view — P2-1: a stale row keeps its own instant (design §7.2)', () => {
  const STALE_AS_OF = '2026-11-23T09:10:00Z';
  const STALE_LTP = 118.75;

  async function staleView(staleObservation: PortfolioValuationViewRowInput['staleObservation']) {
    return buildView(
      [position({ rowId: 'stale', securityId: SECURITY })],
      readersFor(() => 'STALE'),
      () => ({ staleObservation }),
    );
  }

  it('preserves the ORIGINAL asOf verbatim while the row stays NOT_VALUED_STALE', async () => {
    const { view } = await staleView({
      asOf: STALE_AS_OF,
      ltp: STALE_LTP,
      currency: 'INR',
      freshnessVerdict: 'STALE',
      sourceClassification: 'EXCHANGE',
      lineageHash: 'abc123',
    });
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    const row = view.view.rows[0]!;
    // The valuation status is unchanged and the row is NOT promoted.
    expect(row.valuation.status).toBe('NOT_VALUED_STALE');
    expect(row.valuation.observedMarketValue).toBeNull();
    expect(row.valuation.ltp).toBeNull();
    // The engine's own `observation` slot stays empty: the stale value does not live there.
    expect(row.valuation.observation).toBeNull();

    // P2 lives in its own block, carrying the provider's original instant.
    expect(row.valuation.staleObservation).not.toBeNull();
    const stale = row.valuation.staleObservation!;
    expect(stale.asOf).toBe(STALE_AS_OF);
    expect(stale.asOf).not.toBe('2026-11-23T10:00:00Z'); // never the read instant
    expect(stale.ltp).toBe(STALE_LTP);
    expect(stale.freshnessVerdict).toBe('STALE');
    expect(stale.eligibleForCurrentValuation).toBe(false);
    expect(stale.includedInObservedTotals).toBe(false);
  });

  it('excludes the stale observation from every total and counts it only as a population', async () => {
    const { view } = await staleView({
      asOf: STALE_AS_OF,
      ltp: STALE_LTP,
      currency: 'INR',
      freshnessVerdict: 'STALE',
      sourceClassification: null,
      lineageHash: null,
    });
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    expect(view.view.totals.valued).toBe(0);
    expect(view.view.totals.observedMarketValue).toBeNull();
    expect(view.view.totals.perCurrency).toEqual([]);
    expect(view.view.totals.observedCoverageOfStoredPct).toBeNull();
    // Only a COUNT of the P2 population is exposed — never a monetary total.
    expect(view.view.totals.staleObservationCount).toBe(1);
    // The stale LTP appears nowhere in the totals block.
    expect(JSON.stringify(view.view.totals)).not.toContain(String(STALE_LTP));
  });

  it('degrades to no P2 block when the instant is missing — a value without a time is not a fact', async () => {
    const { view } = await staleView({
      asOf: null,
      ltp: STALE_LTP,
      currency: 'INR',
      freshnessVerdict: 'STALE',
      sourceClassification: null,
      lineageHash: null,
    });
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.view.rows[0]!.valuation.status).toBe('NOT_VALUED_STALE');
    expect(view.view.rows[0]!.valuation.staleObservation).toBeNull();
    expect(view.view.totals.staleObservationCount).toBe(0);
  });

  it('never attaches a stale observation to a VALUED row', async () => {
    const { view } = await buildView([position()], readersFor(() => 'GOOD'), () => ({
      staleObservation: {
        asOf: STALE_AS_OF, ltp: STALE_LTP, currency: 'INR',
        freshnessVerdict: 'STALE', sourceClassification: null, lineageHash: null,
      },
    }));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    // A valued row's prior observation is noise; it must not be surfaced as P2.
    expect(view.view.rows[0]!.valuation.status).toBe('VALUED');
    expect(view.view.rows[0]!.valuation.staleObservation).toBeNull();
    expect(view.view.totals.staleObservationCount).toBe(0);
  });
});

describe('portfolio valuation view — P2-2 precedence: boundary governs execution, engine governs valuation', () => {
  it('reports the boundary\'s own outcome instead of re-deriving it from the status', async () => {
    // A rate-limited read: the engine surfaces a read error, and the engine alone cannot say
    // whether that was a refusal or an ordinary failure. The boundary can.
    const rateLimited: RevisionCoverageReaders = {
      now: () => new Date('2026-11-23T10:00:00Z'),
      readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({
        ok: false, code: 'RATE_LIMITED', message: 'synthetic budget exhausted', identityFailure: false,
      }),
      readFreshness: async (): Promise<RevisionFreshnessReadOutcome> => ({ ok: true, status: freshness('GOOD') }),
    };

    // No boundary entry: the view falls back to the Appendix C cross-tabulation.
    const derived = await buildView([position()], rateLimited);
    expect(derived.view.ok).toBe(true);
    if (!derived.view.ok) return;
    expect(derived.view.view.rows[0]!.execution.status).toBe('ATTEMPTED_AND_REFUSED');
    // A coherent read reports no disagreement.
    expect(derived.view.view.consistencyErrors).toEqual([]);

    // With the boundary's entry supplied, the boundary's EXECUTION account wins.
    const withEntry = await buildView([position()], rateLimited, () => ({
      boundaryEntry: { outcome: 'UNAVAILABLE', failureCode: 'RATE_LIMITED', notAttempted: false },
    }));
    expect(withEntry.view.ok).toBe(true);
    if (!withEntry.view.ok) return;
    const row = withEntry.view.view.rows[0]!;
    expect(row.quote.outcome).toBe('UNAVAILABLE');
    expect(row.quote.failureCode).toBe('RATE_LIMITED');
    expect(row.quote.notAttempted).toBe(false);
    expect(row.execution.status).toBe('ATTEMPTED_AND_REFUSED');
  });

  it('ENFORCES NOT_ATTEMPTED => NOT_VALUED_UNKNOWN by surfacing a disagreement, not by overwriting', async () => {
    /**
     * The P2-2 case, stated exactly.
     *
     * The engine classified this row (it has a read error, so it is OBSERVATION_UNREADABLE).
     * The boundary says the identity was never attempted. Under P2-2:
     *
     *   - execution status follows the BOUNDARY  -> NOT_ATTEMPTED
     *   - valuation outcome follows the ENGINE    -> OBSERVATION_UNREADABLE, untouched
     *   - Appendix C is then violated, and that is REPORTED rather than smoothed
     *
     * The envelope is still served. A consistency error is not an error status: the read is
     * valid, the two sources disagree, and the disagreement is visible to the caller.
     */
    const unreadable: RevisionCoverageReaders = {
      now: () => new Date('2026-11-23T10:00:00Z'),
      readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({
        ok: false, code: 'TRANSPORT_ERROR', message: 'synthetic', identityFailure: false,
      }),
      readFreshness: async (): Promise<RevisionFreshnessReadOutcome> => ({ ok: true, status: freshness('GOOD') }),
    };

    const { view } = await buildView([position()], unreadable, () => ({
      boundaryEntry: { outcome: 'UNAVAILABLE', failureCode: 'RATE_LIMITED', notAttempted: true },
    }));
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    const row = view.view.rows[0]!;
    // The boundary governs execution.
    expect(row.execution.status).toBe('NOT_ATTEMPTED');
    // The engine governs valuation, and its status is NOT overwritten.
    expect(row.valuation.status).toBe('OBSERVATION_UNREADABLE');
    // Appendix C is therefore violated, and that is stated explicitly.
    expect(view.view.consistencyErrors).toHaveLength(1);
    const error = view.view.consistencyErrors[0]!;
    expect(error.code).toBe('NOT_ATTEMPTED_WITH_KNOWLEDGE');
    expect(error.engineValuationStatus).toBe('OBSERVATION_UNREADABLE');
    expect(error.executionStatus).toBe('NOT_ATTEMPTED');
    expect(error.holdingKey).toBe(row.holdingKey);
    expect(error.ordinal).toBe(0);
    expect(error.detail).toContain('never attempted');
  });

  it('accepts NOT_ATTEMPTED with NOT_VALUED_UNKNOWN — the coherent combination', async () => {
    // The engine genuinely knows nothing, and the boundary confirms nothing was sent.
    const unknown: RevisionCoverageReaders = {
      now: () => new Date('2026-11-23T10:00:00Z'),
      readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({ ok: true, view: quote(10) }),
      readFreshness: async (): Promise<RevisionFreshnessReadOutcome> => ({ ok: true, status: freshness('UNKNOWN', { ageSeconds: null }) }),
    };
    const { view } = await buildView([position()], unknown, () => ({
      boundaryEntry: { outcome: 'UNAVAILABLE', failureCode: 'RATE_LIMITED', notAttempted: true },
    }));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    const row = view.view.rows[0]!;
    expect(row.valuation.status).toBe('NOT_VALUED_UNKNOWN');
    expect(row.execution.status).toBe('NOT_ATTEMPTED');
    // Coherent: no disagreement to report.
    expect(view.view.consistencyErrors).toEqual([]);
  });

  it('publishes the precedence it applied, so the rule is readable in the envelope', async () => {
    const { view } = await buildView([position()], readersFor(() => 'GOOD'));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    const exported = await import('./portfolioValuationView');
    expect(exported.P2_2_PRECEDENCE).toEqual({
      executionStatus: 'BOUNDARY_NOT_ATTEMPTED',
      valuationOutcome: 'ENGINE_CLASSIFICATION',
      invariant: 'NOT_ATTEMPTED_IMPLIES_NOT_VALUED_UNKNOWN',
      onDisagreement: 'SURFACE_AS_CONSISTENCY_ERROR',
    });
  });

  it('maps a malformed identity to NOT_REQUIRED, matching zero dispatch', async () => {
    const { view } = await buildView([position({ securityId: null })], readersFor(() => 'GOOD'), () => ({
      exchange: unresolvedExchange(),
      boundaryEntry: { outcome: 'MALFORMED_IDENTITY', failureCode: 'MISSING_REQUIRED_FIELD', notAttempted: false },
    }));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    const row = view.view.rows[0]!;
    expect(row.valuation.status).toBe('IDENTITY_UNRESOLVED');
    expect(row.quote.outcome).toBe('MALFORMED_IDENTITY');
    // Nothing was required of the vendor, so no dispatch happened.
    expect(row.execution.status).toBe('NOT_REQUIRED');
    expect(view.view.consistencyErrors).toEqual([]);
  });

  it('ignores an unrecognised boundary outcome rather than passing it through', async () => {
    const { view } = await buildView([position()], readersFor(() => 'GOOD'), () => ({
      boundaryEntry: { outcome: 'SOMETHING_ELSE', failureCode: null, notAttempted: false },
    }));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    // An unknown word never becomes a vocabulary member; the dimension falls back to null.
    expect(view.view.rows[0]!.quote.outcome).toBeNull();
  });
});

describe('portfolio valuation view — B9a at the envelope level and DUV-13 reconciliation', () => {
  it('never lets a stored price into any observation block, under any failure mode', async () => {
    const scenarios: { readonly name: string; readonly behaviour: Behaviour }[] = [
      { name: 'transport failure', behaviour: 'FAILED' },
      { name: 'unavailable', behaviour: 'UNAVAILABLE' },
      { name: 'served without a quote', behaviour: 'NO_QUOTE' },
      { name: 'stale', behaviour: 'STALE' },
    ];

    for (const scenario of scenarios) {
      const { view } = await buildView(
        [position({ storedCurrentPrice: 240, storedMarketValue: 2400 })],
        readersFor(() => scenario.behaviour),
        () => ({ staleObservation: null }),
      );
      expect(view.ok, scenario.name).toBe(true);
      if (!view.ok) continue;

      const row = view.view.rows[0]!;
      expect(row.valuation.status, scenario.name).not.toBe('VALUED');
      // The stored figures survive as revision facts only.
      expect(row.stored.currentPrice).toBe(240);
      expect(row.stored.marketValue).toBe(2400);
      // And no observed number is derived from them.
      const observedBlocks = JSON.stringify([row.valuation.observation, row.valuation.staleObservation]);
      expect(observedBlocks, `${scenario.name}: stored unit price leaked`).not.toContain('240');
      expect(row.valuation.observedMarketValue, scenario.name).toBeNull();
    }
  });

  it('reconciles the observed total with the rows the user can add up (DUV-13 basis)', async () => {
    // Three valued rows with values that exercise 2-dp rounding individually.
    const ltpOf: Record<string, number> = {
      [SECURITY]: 137.27,
      [OTHER_SECURITY]: 88.13,
      [THIRD_SECURITY]: 45.55,
    };
    const custom: RevisionCoverageReaders = {
      now: () => new Date('2026-11-23T10:00:00Z'),
      readQuote: async (scope) => ({ ok: true, view: quote(ltpOf[scope.securityId] ?? 10, scope.securityId) }),
      readFreshness: async () => ({ ok: true, status: freshness('GOOD') }),
    };
    const positions = [
      position({ rowId: 'a', securityId: SECURITY, quantity: 3 }),
      position({ rowId: 'b', securityId: OTHER_SECURITY, quantity: 7 }),
      position({ rowId: 'c', securityId: THIRD_SECURITY, quantity: 11 }),
    ];
    const { view } = await buildView(positions, custom);
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    const visibleSum = view.view.rows.reduce((sum, row) => sum + (row.valuation.observedMarketValue ?? 0), 0);
    expect(view.view.totals.observedMarketValue).not.toBeNull();
    // The total equals the sum of the rounded per-row values: the view does not re-round and
    // does not aggregate unrounded figures.
    expect(view.view.totals.observedMarketValue).toBeCloseTo(visibleSum, 10);
    // 3×137.27 = 411.81, 7×88.13 = 616.91, 11×45.55 = 501.05 → 1529.77
    expect(view.view.totals.observedTotalIsPartial).toBe(false);
    expect(view.view.totals.partialMarker).toBeNull();
  });

  it('marks the total partial and states the unvalued count numerically', async () => {
    const behaviours: Record<string, Behaviour> = { [SECURITY]: 'GOOD', [OTHER_SECURITY]: 'UNAVAILABLE' };
    const { view } = await buildView(
      [position({ rowId: 'a' }), position({ rowId: 'b', securityId: OTHER_SECURITY })],
      readersFor((securityId) => behaviours[securityId] ?? 'GOOD'),
    );
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.view.totals.observedTotalIsPartial).toBe(true);
    expect(view.view.totals.partialMarker).toBe('PARTIAL');
    expect(view.view.totals.unvaluedActive).toBe(1);
    expect(view.view.totals.valued).toBe(1);
  });
});

/* ------------------------------------------------------------------------------------- *
 * U4b — rung 2 and the five containment requirements (DUV-2 decided)
 * ------------------------------------------------------------------------------------- */

describe('U4b — rung 2 is available, labelled, and contained (C1-C5)', () => {
  it('C1/C5: a stored-row segment is used ONLY through the ladder, and is labelled on the row', async () => {
    // No governed listing; the stored broker row names NSE.
    const { view } = await buildView([position()], readersFor(() => 'GOOD'), () => ({
      exchange: storedRow('NSE_EQ'),
    }));
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    const row = view.view.rows[0]!;
    // The row is still valued — rung 2 is what makes the screen useful today.
    expect(row.valuation.status).toBe('VALUED');
    // And the source is explicit, non-authoritative, and counted.
    expect(row.identity.exchangeSource).toBe('STORED_HOLDING_ROW');
    expect(row.identity.exchangeSourceAuthoritative).toBe(false);
    expect(row.identity.exchangeSegment).toBe('NSE_EQ');
    expect(view.view.rowsByExchangeSource).toContainEqual({
      exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 1, valued: 1,
    });
  });

  it('rung 1 wins over rung 2 — rung 2 is never even consulted', () => {
    // Both supplied, and they DISAGREE. The governed answer must win unconditionally.
    const resolution = resolveExchangeLadder({ governedSegment: 'BSE_EQ', storedRowSegment: 'NSE_EQ' });
    expect(resolution.exchangeSource).toBe('GOVERNED_LISTING');
    expect(resolution.exchangeSegment).toBe('BSE_EQ');
  });

  it('C3: a stored-row segment carries no authoritative marker anywhere in the envelope', async () => {
    /**
     * C3 forbids consuming a rung-2 segment as governed identity evidence. The envelope is the
     * boundary at which that must already be visible: a consumer reading the JSON must be able
     * to tell, without domain knowledge, that this row's segment is not authoritative.
     */
    const { view } = await buildView([position()], readersFor(() => 'GOOD'), () => ({
      exchange: storedRow('BSE_EQ'),
    }));
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    const serialized = JSON.stringify(view.view.rows);
    // The label travels with the row; it cannot be lost in serialisation.
    expect(serialized).toContain('"exchangeSource":"STORED_HOLDING_ROW"');
    expect(serialized).toContain('"exchangeSourceAuthoritative":false');
    // And no authoritative flag is true for this row.
    for (const row of view.view.rows) {
      if (row.identity.exchangeSource !== 'GOVERNED_LISTING') {
        expect(row.identity.exchangeSourceAuthoritative).toBe(false);
      }
    }
  });

  it('C4: a rung-2 valuation is not evidence for any acceptance gate', async () => {
    /**
     * C4 says a valuation produced from a stored-row exchange is not evidence for W06, W12,
     * W13 or W20. The enforceable part is that the envelope says so: the ladder marker and the
     * aggregate make the population separable, so no gate can consume a mixed population
     * without noticing.
     */
    const { view } = await buildView([position()], readersFor(() => 'GOOD'), () => ({
      exchange: storedRow(),
    }));
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    const storedRowPopulation = view.view.rowsByExchangeSource.find(
      (entry) => entry.exchangeSource === 'STORED_HOLDING_ROW',
    )!;
    // The population is countable and separable from the authoritative one.
    expect(storedRowPopulation.rows).toBe(1);
    expect(storedRowPopulation.authoritative).toBe(false);
    // The authoritative population is empty, so this read produced zero governed evidence.
    const governedPopulation = view.view.rowsByExchangeSource.find(
      (entry) => entry.exchangeSource === 'GOVERNED_LISTING',
    )!;
    expect(governedPopulation.rows).toBe(0);
  });

  it('C2: the ladder lives in the view and does not alter W13 identity resolution', async () => {
    /**
     * C2 forbids rung 2 from modifying W13 identity resolution. The enforceable assertion is
     * that the ENGINE's outcome is identical whether or not a stored-row segment is available:
     * the ladder changes the label and the segment used for the quote, never the engine's
     * classification of the identity.
     */
    const withStored = await buildView([position()], readersFor(() => 'GOOD'), () => ({ exchange: storedRow() }));
    const unresolved = await buildView([position()], readersFor(() => 'GOOD'), () => ({ exchange: unresolvedExchange() }));
    expect(withStored.view.ok && unresolved.view.ok).toBe(true);
    if (!withStored.view.ok || !unresolved.view.ok) return;

    // Same engine status, same observed value: the ladder did not reclassify anything.
    expect(withStored.view.view.rows[0]!.valuation.status).toBe('VALUED');
    expect(unresolved.view.view.rows[0]!.valuation.status).toBe('VALUED');
    expect(withStored.view.view.rows[0]!.valuation.observedMarketValue)
      .toBe(unresolved.view.view.rows[0]!.valuation.observedMarketValue);
    // Only the source differs.
    expect(withStored.view.view.rows[0]!.identity.exchangeSource).toBe('STORED_HOLDING_ROW');
    expect(unresolved.view.view.rows[0]!.identity.exchangeSource).toBe('UNRESOLVED');
  });

  it('falls through to UNRESOLVED when neither rung supplies a segment', async () => {
    const resolution = resolveExchangeLadder({ governedSegment: null, storedRowSegment: null });
    expect(resolution.exchangeSource).toBe('UNRESOLVED');
    expect(resolution.exchangeSegment).toBeNull();
  });

  it('reports all three rungs in the aggregate, summing to the row count', async () => {
    const positions = [
      position({ rowId: 'governed' }),
      position({ rowId: 'stored', securityId: OTHER_SECURITY }),
      position({ rowId: 'unresolved', securityId: THIRD_SECURITY }),
    ];
    const { view } = await buildView(positions, readersFor(() => 'GOOD'), (_entry, index) => ({
      exchange: index === 0 ? governed() : index === 1 ? storedRow() : unresolvedExchange(),
    }));
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    expect(view.view.rows.map((row) => row.identity.exchangeSource)).toEqual([
      'GOVERNED_LISTING',
      'STORED_HOLDING_ROW',
      'UNRESOLVED',
    ]);
    const total = view.view.rowsByExchangeSource.reduce((sum, entry) => sum + entry.rows, 0);
    expect(total).toBe(view.view.rows.length);
    // Exactly one authoritative bucket, and it holds exactly the governed rows.
    expect(view.view.rowsByExchangeSource.filter((entry) => entry.authoritative)).toEqual([
      { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 1, valued: 1 },
    ]);
  });
});

describe('portfolio valuation view — W13 status coverage breakdown', () => {
  it('partitions every active PositionValuationStatus, excludes inactive rows, and counts stale without P2 staleObservation', async () => {
    const ids = {
      valued: 'ISIN:INE000A00001:EQ',
      stale: 'ISIN:INE000A00002:EQ',
      unavailable: 'ISIN:INE000A00003:EQ',
      unknown: 'ISIN:INE000A00004:EQ',
      unreadableStatus: 'ISIN:INE000A00005:EQ',
      missing: 'ISIN:INE000A00006:EQ',
      unreadable: 'ISIN:INE000A00007:EQ',
      notAttempted: 'ISIN:INE000A00008:EQ',
    };
    const readers: RevisionCoverageReaders = {
      now: () => new Date('2026-11-23T10:00:00Z'),
      readQuote: async (scope) => {
        if (scope.securityId === ids.missing) {
          return { ok: true, view: { ...quote(0, scope.securityId), quote: null } };
        }
        if (scope.securityId === ids.unreadable) {
          return { ok: false, code: 'RATE_LIMITED', message: 'rate limit', identityFailure: false, dispatched: true, notAttempted: false };
        }
        if (scope.securityId === ids.notAttempted) {
          return { ok: false, code: 'RATE_LIMITED', message: 'skipped', identityFailure: false, dispatched: false, notAttempted: true };
        }
        return { ok: true, view: quote(100, scope.securityId) };
      },
      readFreshness: async (query) => {
        if (query.securityId === ids.stale) return { ok: true, status: freshness('STALE', { ageSeconds: 1200, staleConcessionActive: true }) };
        if (query.securityId === ids.unavailable) return { ok: true, status: freshness('UNAVAILABLE') };
        if (query.securityId === ids.unknown) return { ok: true, status: freshness('UNKNOWN') };
        if (query.securityId === ids.unreadableStatus) return { ok: false, code: 'TRANSPORT_ERROR', message: 'freshness failed' };
        return { ok: true, status: freshness('GOOD') };
      },
    };
    const positions: PositionValuationInput[] = [
      position({ rowId: 'r-valued', securityId: ids.valued }),
      position({ rowId: 'r-inactive', securityId: null, active: false }),
      position({ rowId: 'r-unresolved', securityId: null }),
      position({ rowId: 'r-stale', securityId: ids.stale }),
      position({ rowId: 'r-unavail', securityId: ids.unavailable }),
      position({ rowId: 'r-unknown', securityId: ids.unknown }),
      position({ rowId: 'r-unread-status', securityId: ids.unreadableStatus }),
      position({ rowId: 'r-missing', securityId: ids.missing }),
      position({ rowId: 'r-unread', securityId: ids.unreadable }),
      position({ rowId: 'r-not-attempted', securityId: ids.notAttempted }),
    ];
    const { view } = await buildView(positions, readers);
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    // P2 staleObservation was NOT supplied, yet coverage.staleObservations counts the NOT_VALUED_STALE row.
    expect(view.view.totals.staleObservationCount).toBe(0);
    expect(view.view.coverage).toEqual({
      activePositions: 9,
      valuedPositions: 1,
      unresolvedIdentity: 1,
      staleObservations: 1,
      unavailableObservations: 1,
      unknownObservations: 1,
      unreadableStatus: 1,
      missingObservations: 1,
      unreadableObservations: 1,
      notAttemptedObservations: 1,
    });
  });

  it('keeps an OBSERVATION_UNREADABLE row in unreadableObservations when the engine did not record notAttempted (P2-2 disagreement)', async () => {
    const { view } = await buildView(
      [position({ rowId: 'r1', securityId: SECURITY })],
      readersFor(() => 'FAILED'),
      () => ({
        boundaryEntry: {
          outcome: 'UNAVAILABLE',
          failureCode: 'RATE_LIMITED',
          dispatched: false,
          notAttempted: true,
        },
      }),
    );
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    expect(view.view.consistencyErrors.length).toBeGreaterThan(0);
    expect(view.view.coverage.notAttemptedObservations).toBe(0);
    expect(view.view.coverage.unreadableObservations).toBe(1);
  });
});
