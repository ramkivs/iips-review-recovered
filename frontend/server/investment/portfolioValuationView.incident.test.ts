/**
 * W-30 incident — server projection regression tests (design §4.3, §12, Appendix C, P2-2).
 *
 * These tests pin the fixes for the blank-page incident directly against the merge-baseline
 * projection (`buildPortfolioValuationView`), then through a JSON serialisation round-trip so
 * the on-the-wire shape — not just the in-memory object — is what is asserted:
 *
 *   - A VALUED row carries an EXPLICIT `readError: null` (never `undefined`). The undefined
 *     form is exactly what crashed the panel (`reading 'code'`).
 *   - Consistency diagnostics use the server wire contract (`detail`, `holdingKey`, `ordinal`),
 *     not a `message` field that the server never sends (the `:undefined` duplicate-key crash).
 *   - Rate-limit refusal (attempted + RATE_LIMITED) and skipped identities (not attempted after
 *     the read-wide stop) stay DISTINCT dimensions.
 *   - Duplicate lots collide detectably and both survive.
 *   - Partial and all-unvalued totals never fabricate a zero.
 *   - An incoherent case (P2-2 disagreement) is surfaced and remains VISIBLE, never dropped or
 *     silently reclassified, and the envelope is still served.
 *
 * All engine input comes from injected readers. No vendor request, no host capture.
 *
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';

import {
  buildPortfolioValuationView,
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

function governed(): PortfolioValuationViewRowInput['exchange'] {
  return { governedSegment: 'NSE_EQ' };
}

function readersFor(behaviourOf: (securityId: string) => 'GOOD' | 'NO_QUOTE'): RevisionCoverageReaders {
  return {
    now: () => new Date('2026-11-23T10:00:00Z'),
    readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => {
      const view = quote(137.25, scope.securityId);
      return { ok: true, view: behaviourOf(scope.securityId) === 'NO_QUOTE' ? { ...view, quote: null } : view };
    },
    readFreshness: async (query): Promise<RevisionFreshnessReadOutcome> => {
      // UNAVAILABLE verdict makes NO_QUOTE rows land as NOT_VALUED_UNAVAILABLE (unvalued).
      const verdict = behaviourOf(query.securityId) === 'NO_QUOTE' ? 'UNAVAILABLE' : 'GOOD';
      return { ok: true, status: freshness(verdict) };
    },
  };
}

async function buildView(
  positions: readonly PositionValuationInput[],
  readers: RevisionCoverageReaders,
  decorate: (entry: PositionValuationReport['positions'][number], index: number) => Partial<PortfolioValuationViewRowInput> = () => ({}),
): Promise<{ view: ReturnType<typeof buildPortfolioValuationView> }> {
  const outcome = await measurePositionValuation(CAPTURE, [...positions], readers);
  if (!outcome.ok) throw new Error(`engine refused: ${outcome.code}`);
  const report = outcome.report;
  const inputs: PortfolioValuationViewRowInput[] = report.positions.map((entry, index) => ({
    valuation: entry,
    exchange: governed(),
    symbol: `SYM-${index}`,
    companyId: `COMP-${index}`,
    securityId: entry.securityId,
    ...decorate(entry, index),
  }));
  return { view: buildPortfolioValuationView(report, inputs) };
}

describe('W-30 incident — absent valued-row readError is explicit null', () => {
  it('emits readError: null for a valued row (the incident crash fix)', async () => {
    const { view } = await buildView([position()], readersFor(() => 'GOOD'));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    const row = view.view.rows[0]!;
    expect(row.valuation.status).toBe('VALUED');
    // The exact assertion that would have crashed the panel: the field must be the literal null,
    // NOT `undefined` (which is what a bare `entry.readError` yields for a VALUED entry).
    expect(row.valuation.readError).toBeNull();
    expect(row.valuation.readError).not.toBeUndefined();
  });

  it('survives JSON serialisation with readError still null (not dropped to undefined)', async () => {
    const { view } = await buildView([position()], readersFor(() => 'GOOD'));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    const wire = JSON.parse(JSON.stringify(view.view)) as { rows: { valuation: { readError: unknown } }[] };
    expect(wire.rows[0]!.valuation.readError).toBeNull();
  });

  it('keeps an explicit, non-null readError for an unvalued row', async () => {
    // The boundary reported WHY the observation is absent (`MISSING_QUOTE_DATA`), so the row must
    // carry that readError through to the wire — not swallow it into null. (A plain cache miss
    // with no boundary reason legitimately stays `readError: null`; this is the other branch.)
    const base = readersFor(() => 'GOOD');
    const readers: RevisionCoverageReaders = {
      ...base,
      readQuote: async () => ({
        ok: false,
        code: 'MISSING_QUOTE_DATA',
        message: 'the envelope carried no quote',
        identityFailure: false,
        dispatched: true,
      }),
    };
    const { view } = await buildView(
      [position({ rowId: 'u', securityId: OTHER_SECURITY })],
      readers,
    );
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    const row = view.view.rows[0]!;
    expect(row.valuation.status).toBe('OBSERVATION_MISSING');
    expect(row.valuation.readError).not.toBeNull();
    expect(typeof row.valuation.readError?.code).toBe('string');
  });
});

describe('W-30 incident — rate-limit refusal vs skipped identities stay distinct', () => {
  it('marks an attempted refusal ATTEMPTED_AND_REFUSED and a skipped identity NOT_ATTEMPTED', async () => {
    // One valued + one attempted refusal + one skip after the read-wide stop. The readers model
    // the REAL boundary behaviour for each identity (not a quote-absent read): the refused
    // identity was dispatched and refused, the skipped identity was never dispatched and its
    // engine entry itself records `notAttempted` — exactly what the route sees.
    const boundaryReaders: RevisionCoverageReaders = {
      now: () => new Date('2026-11-23T10:00:00Z'),
      readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => {
        if (scope.securityId === SECURITY) {
          return { ok: true, view: quote(137.25, scope.securityId) };
        }
        if (scope.securityId === OTHER_SECURITY) {
          return {
            ok: false,
            code: 'RATE_LIMITED',
            message: 'synthetic budget exhausted',
            identityFailure: false,
            dispatched: true,
          };
        }
        return {
          ok: false,
          code: 'RATE_LIMITED',
          message: 'synthetic budget exhausted',
          identityFailure: false,
          dispatched: false,
          notAttempted: true,
        };
      },
      readFreshness: async (): Promise<RevisionFreshnessReadOutcome> => ({ ok: true, status: freshness('GOOD') }),
    };
    const { view } = await buildView(
      [
        position({ rowId: 'valued', securityId: SECURITY }),
        position({ rowId: 'refused', securityId: OTHER_SECURITY }),
        position({ rowId: 'skipped', securityId: THIRD_SECURITY }),
      ],
      boundaryReaders,
      (_entry, index) => {
        if (index === 1) {
          return {
            boundaryEntry: { outcome: 'UNAVAILABLE', failureCode: 'RATE_LIMITED', dispatched: true, notAttempted: false },
          };
        }
        if (index === 2) {
          return {
            boundaryEntry: { outcome: 'UNAVAILABLE', failureCode: 'RATE_LIMITED', dispatched: false, notAttempted: true },
          };
        }
        return {};
      },
    );
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    const refused = view.view.rows[1]!;
    const skipped = view.view.rows[2]!;

    // Attempted + rate-limited: a refusal, never a zero, never reclassified as not-attempted.
    expect(refused.execution.status).toBe('ATTEMPTED_AND_REFUSED');
    expect(refused.quote.failureCode).toBe('RATE_LIMITED');
    expect(refused.quote.notAttempted).toBe(false);
    expect(refused.valuation.observedMarketValue).toBeNull();

    // Skipped after the stop: distinct from a refusal, and never dispatched.
    expect(skipped.execution.status).toBe('NOT_ATTEMPTED');
    expect(skipped.quote.failureCode).toBe('RATE_LIMITED');
    expect(skipped.quote.notAttempted).toBe(true);

    // The two remain different executions — collapsing them would lose the budget fact.
    expect(refused.execution.status).not.toBe(skipped.execution.status);

    // An EXPECTED skip is not a fault: neither the attempted refusal nor the deliberate skip
    // may surface as a consistency disagreement (a normal rate-limit stop must not look like
    // an incoherent envelope).
    expect(view.view.consistencyErrors).toEqual([]);
  });

  it('does NOT report an expected rate-limit skip as a disagreement (engine-driven skip path)', async () => {
    // The real skip path: the boundary refused to dispatch after the read-wide stop, so the
    // readers return `notAttempted: true` and the engine labels the row OBSERVATION_UNREADABLE
    // with a readError that itself records the non-attempt. No boundaryEntry decoration — the
    // dimensions are derived from the engine entry exactly as the view does for a raw engine row.
    const skipReaders: RevisionCoverageReaders = {
      now: () => new Date('2026-11-23T10:00:00Z'),
      readQuote: async (): Promise<RevisionQuoteReadOutcome> => ({
        ok: false,
        code: 'RATE_LIMITED',
        message: 'synthetic budget exhausted',
        identityFailure: false,
        dispatched: false,
        notAttempted: true,
      }),
      readFreshness: async (): Promise<RevisionFreshnessReadOutcome> => ({ ok: true, status: freshness('GOOD') }),
    };
    const { view } = await buildView([position({ rowId: 'skipped', securityId: OTHER_SECURITY })], skipReaders);
    expect(view.ok).toBe(true);
    if (!view.ok) return;

    const row = view.view.rows[0]!;
    // The engine's own account records the non-attempt, and both dimensions stay honest…
    expect(row.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(row.valuation.readError?.code).toBe('RATE_LIMITED');
    expect(row.valuation.readError?.notAttempted).toBe(true);
    expect(row.execution.status).toBe('NOT_ATTEMPTED');
    expect(row.quote.failureCode).toBe('RATE_LIMITED');
    expect(row.valuation.observedMarketValue).toBeNull();
    // …and the envelope carries NO disagreement: both sources say nothing was asked.
    expect(view.view.consistencyErrors).toEqual([]);
  });
});

describe('W-30 incident — duplicate rows collide detectably and both survive', () => {
  it('keeps two lots of one security as distinct, collision-suffixed keys', async () => {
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
    expect(new Set(keys).size).toBe(2);
    expect(keys[0]!).toMatch(/:lot0$/);
    expect(keys[1]!).toMatch(/:lot1$/);
    expect(view.view.totals.valued).toBe(2);
  });
});

describe('W-30 incident — partial and all-unvalued totals never fabricate a zero', () => {
  it('reports a non-zero partial total for one valued of two', async () => {
    const { view } = await buildView(
      [
        position({ rowId: 'valued', securityId: SECURITY }),
        position({ rowId: 'u', securityId: OTHER_SECURITY }),
      ],
      readersFor((id) => (id === SECURITY ? 'GOOD' : 'NO_QUOTE')),
    );
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.view.totals.valued).toBe(1);
    expect(view.view.totals.unvaluedActive).toBe(1);
    expect(view.view.totals.observedMarketValue).toBeGreaterThan(0);
    expect(view.view.totals.observedTotalIsPartial).toBe(true);
    expect(view.view.totals.partialMarker).toBe('PARTIAL');
  });

  it('reports null (never 0) when nothing is valued', async () => {
    const { view } = await buildView(
      [
        position({ rowId: 'u1', securityId: SECURITY }),
        position({ rowId: 'u2', securityId: OTHER_SECURITY }),
      ],
      readersFor(() => 'NO_QUOTE'),
    );
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.view.totals.valued).toBe(0);
    expect(view.view.totals.observedMarketValue).toBeNull();
    expect(view.view.totals.observedTotalIsPartial).toBe(true);
    expect(view.view.weights.observedValuedSubtotal).toBeNull();
  });
});

describe('W-30 incident — consistency diagnostics use the server wire contract', () => {
  function disagreementView(extra: Partial<PortfolioValuationViewRowInput> = {}) {
    return buildView(
      [position({ rowId: 'a', securityId: SECURITY }), position({ rowId: 'b', securityId: OTHER_SECURITY })],
      readersFor(() => 'GOOD'),
      (entry, index) =>
        index === 0
          ? {
              // P2-2: boundary says NOT_ATTEMPTED but the engine valued the row — a real
              // disagreement that must be surfaced, not smoothed or dropped.
              boundaryEntry: { outcome: 'CURRENT', failureCode: null, dispatched: false, notAttempted: true },
              ...extra,
            }
          : {},
    );
  }

  it('surfaces a P2-2 disagreement with detail (not message) and remains visible', async () => {
    const { view } = await disagreementView();
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    // The envelope is STILL served — a disagreement is not an error state.
    expect(view.view.rows[0]!.execution.status).toBe('NOT_ATTEMPTED');
    expect(view.view.consistencyErrors).toHaveLength(1);
    const error = view.view.consistencyErrors[0]!;
    expect(error.code).toBe('NOT_ATTEMPTED_WITH_KNOWLEDGE');
    // The server contract field is `detail`, never `message`.
    expect(typeof error.detail).toBe('string');
    // `message` must not be the field the consumer reads.
    expect((error as unknown as { message?: unknown }).message).toBeUndefined();
    // Row-scoped identity fields are present so the surface can build a stable, unique key.
    expect(typeof error.holdingKey).toBe('string');
    expect(typeof error.ordinal).toBe('number');
    expect(error.ordinal).toBe(0);
    // The explanation actually describes the conflict.
    expect(error.detail).toContain('never attempted');
    expect(error.detail).toContain('VALUED');
  });

  it('surfaces MULTIPLE distinct consistency errors, each row-scoped and unique', async () => {
    const { view } = await buildView(
      [
        position({ rowId: 'a', securityId: SECURITY }),
        position({ rowId: 'b', securityId: OTHER_SECURITY }),
      ],
      readersFor(() => 'GOOD'),
      (entry, index) => ({
        // Both rows: engine VALUED but boundary NOT_ATTEMPTED → two distinct disagreements.
        boundaryEntry: { outcome: 'CURRENT', failureCode: null, dispatched: false, notAttempted: true },
      }),
    );
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.view.consistencyErrors).toHaveLength(2);
    const keys = view.view.consistencyErrors.map((e) => `${e.holdingKey}:${e.code}`);
    expect(new Set(keys).size).toBe(2);
    // Through the wire, the keys stay unique (no `:undefined` collapse).
    const wire = JSON.parse(JSON.stringify(view.view)) as {
      consistencyErrors: { code: string; detail: string; holdingKey: string }[];
    };
    expect(wire.consistencyErrors).toHaveLength(2);
    expect(wire.consistencyErrors[0]!.detail).toBeTruthy();
    expect(wire.consistencyErrors[1]!.detail).toBeTruthy();
  });

  it('exposes a genuine incoherent case (P2-2) visibly rather than crashing', async () => {
    const { view } = await disagreementView();
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    // Visible: the disagreement travels to the browser as data, and the row is still present.
    expect(view.view.rows).toHaveLength(2);
    expect(view.view.consistencyErrors.length).toBeGreaterThan(0);
    // And the JSON body proves the browser receives a renderable, non-crashing envelope.
    const wire = JSON.parse(JSON.stringify(view.view)) as { rows: unknown[]; consistencyErrors: unknown[] };
    expect(wire.rows).toHaveLength(2);
    expect(wire.consistencyErrors.length).toBe(1);
  });
});
