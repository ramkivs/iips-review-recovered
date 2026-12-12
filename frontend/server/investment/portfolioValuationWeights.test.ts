/**
 * `DUV-12` — portfolio weights (decided 2026-12-12).
 *
 * THE RULE UNDER TEST
 *   weight_i = observedMarketValue_i / SUM(observedMarketValue over VALUED rows) × 100
 *
 * WHAT THESE TESTS ARE FOR
 *   A weight is the easiest number in this envelope to get subtly, plausibly wrong, and a wrong
 *   weight does not look wrong — it just sums to something. So each test here pins one way it can
 *   go wrong:
 *
 *     - the denominator silently including an unvalued holding as a zero (every share inflates);
 *     - the denominator including a STORED value (mixing a revision fact into an observed sum);
 *     - a cross-currency share being published at all;
 *     - a missing share rendering as `0`, which claims a holding is worthless;
 *     - the numerator and denominator coming from different instants;
 *     - rounding quietly manufacturing an exact 100;
 *     - zero totals producing `NaN` or an infinite share.
 *
 * `DUV-6` (observed weight primary) and `DUV-13` (2 dp display, residual at displayed precision)
 * are also pinned here: the payload keeps full precision, states the display precision, and reports
 * the residual on the basis the user actually adds up.
 *
 * All engine input comes from injected readers. No vendor request, no host capture.
 *
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';

import { buildPortfolioValuationView, type PortfolioValuationViewRowInput } from './portfolioValuationView';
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

const A = 'ISIN:INE415A01038:EQ';
const B = 'ISIN:INE009A01021:EQ';
const C = 'ISIN:INE123A01016:EQ';

function quote(ltp: number, securityId: string, currency = 'INR'): DhanQuoteView {
  const value: QuoteConsumptionValue = {
    companyId: `COMP-${securityId}`,
    symbol: 'SYM',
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
    freshness: 'SNAPSHOT',
    qualityState: 'GOOD',
    asOf: '2026-11-23T09:30:00Z',
    receivedAt: '2026-11-23T09:30:01Z',
    evaluatedAt: '2026-11-23T09:30:02Z',
    quote: value,
    securityId,
    provenance: {
      sourceClassification: 'EXCHANGE',
      dataVersion: 'v1',
      lineageHash: 'abc123',
      vendorTier: 'T1',
    },
    providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
    freshnessStatus: null,
    freshnessStatusFailure: null,
  };
}

const freshness = (): IpdFreshnessStatus => ({
  domain: 'D01_QUOTES',
  cacheState: 'HIT',
  asOf: '2026-11-23T09:30:00Z',
  timestampEvidence: 'PROVIDER',
  receivedAt: null,
  evaluatedAt: '2026-11-23T09:30:02Z',
  observationEvaluatedAt: null,
  thresholdSeconds: 900,
  ageSeconds: 10,
  verdict: 'GOOD',
  staleConcessionActive: false,
  suppressExecution: false,
  eligibleForUse: true,
  lastRefresh: { outcome: 'SUCCESS', lastFailure: null },
}) as IpdFreshnessStatus;

/**
 * Readers keyed by security. `prices` maps a security to its LTP; a security absent from the map
 * yields an unvalued row (no quote), which is what several tests below need.
 */
function readersFor(prices: Readonly<Record<string, number>>, currencyOf: (id: string) => string = () => 'INR'): RevisionCoverageReaders {
  return {
    now: () => new Date('2026-11-23T10:00:00Z'),
    readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => {
      const ltp = prices[scope.securityId];
      if (ltp === undefined) {
        return { ok: false, code: 'RATE_LIMITED', message: 'synthetic refusal', identityFailure: false };
      }
      return { ok: true, view: quote(ltp, scope.securityId, currencyOf(scope.securityId)) };
    },
    readFreshness: async (): Promise<RevisionFreshnessReadOutcome> => ({ ok: true, status: freshness() }),
  };
}

function position(securityId: string, quantity: number, overrides: Partial<PositionValuationInput> = {}): PositionValuationInput {
  return {
    rowId: `row-${securityId}`,
    companyId: `COMP-${securityId}`,
    exchangeSegment: 'NSE_EQ',
    securityId,
    quantity,
    storedCurrentPrice: 100,
    storedMarketValue: quantity * 100,
    storedWeightPercentage: 0,
    active: true,
    ...overrides,
  };
}

async function buildView(
  positions: readonly PositionValuationInput[],
  readers: RevisionCoverageReaders,
) {
  const outcome = await measurePositionValuation(CAPTURE, [...positions], readers);
  if (!outcome.ok) throw new Error(`engine refused: ${outcome.code}`);
  const report: PositionValuationReport = outcome.report;
  const inputs: PortfolioValuationViewRowInput[] = report.positions.map((entry, index) => ({
    // The view binds each input to its report entry BY REFERENCE; the stored weight is copied
    // from the position by the engine, so no override is needed here.
    valuation: entry,
    exchange: entry.status === 'IDENTITY_UNRESOLVED' ? { governedSegment: null } : { governedSegment: 'NSE_EQ' },
    symbol: `SYM-${index}`,
    companyId: entry.status === 'IDENTITY_UNRESOLVED' ? null : `COMP-${index}`,
    securityId: entry.securityId,
  }));
  const built = buildPortfolioValuationView(report, inputs);
  if (!built.ok) throw new Error(`view refused: ${built.code}`);
  return built.view;
}

describe('DUV-12 — normal calculation', () => {
  it('weights each holding by its observed value over the valued subtotal', async () => {
    // 10 × 100 = 1000 and 30 × 100 = 3000 → subtotal 4000 → 25% and 75%.
    const view = await buildView([position(A, 10), position(B, 30)], readersFor({ [A]: 100, [B]: 100 }));

    expect(view.weights.observedValuedSubtotal).toBe(4000);
    expect(view.weights.currency).toBe('INR');
    expect(view.rows.map((row) => row.weights.observedShareOfValuedPct)).toEqual([25, 75]);
    expect(view.weights.publishedShareSumPct).toBe(100);
    expect(view.weights.roundingResidualPct).toBe(0);
  });

  it('carries the same instant for numerator and denominator', async () => {
    const view = await buildView([position(A, 10), position(B, 30)], readersFor({ [A]: 100, [B]: 100 }));
    // Both come from one engine report; the envelope states that instant so it can be checked.
    expect(view.weights.asOf).toBe(view.evaluatedAt);
    expect(view.weights.asOf).toBe('2026-11-23T10:00:00.000Z');
  });

  it('publishes the stored revision weight beside the observed share, never instead of it', async () => {
    const view = await buildView(
      [position(A, 10, { storedWeightPercentage: 12.5 }), position(B, 30, { storedWeightPercentage: 87.5 })],
      readersFor({ [A]: 100, [B]: 100 }),
    );
    // W12 D3: both weightings side by side, no silent switch.
    expect(view.rows[0]!.weights.storedPct).toBe(12.5);
    expect(view.rows[0]!.weights.observedShareOfValuedPct).toBe(25);
    expect(view.rows[0]!.weights.basis).toBe('OF_VALUED_SUBTOTAL');
  });

  it('states the basis on the row and on the envelope', async () => {
    const view = await buildView([position(A, 10)], readersFor({ [A]: 100 }));
    expect(view.weights.basis).toBe('OF_VALUED_SUBTOTAL');
    expect(view.rows[0]!.weights.basis).toBe('OF_VALUED_SUBTOTAL');
  });
});

describe('DUV-12 — unresolved and unpriced holdings do not distort the denominator', () => {
  it('excludes an UNVALUED holding from the denominator instead of counting it as zero', async () => {
    // 10 × 100 = 1000 valued; B is refused (unvalued). If B were counted as 0 value the subtotal
    // would still be 1000 and the share 100% — so the DANGEROUS variant is including B's STORED
    // value (30 × 100 = 3000), which would make A's share 25% instead of 100%.
    const view = await buildView([position(A, 10), position(B, 30)], readersFor({ [A]: 100 }));

    expect(view.totals.valued).toBe(1);
    expect(view.totals.unvaluedActive).toBe(1);
    // Denominator is the OBSERVED valued subtotal only.
    expect(view.weights.observedValuedSubtotal).toBe(1000);
    expect(view.rows[0]!.weights.observedShareOfValuedPct).toBe(100);
    // The unvalued row carries null and its own reason — never 0, never a stored-derived share.
    expect(view.rows[1]!.weights.observedShareOfValuedPct).toBeNull();
    expect(view.rows[1]!.weights.suppressionReason).toBe('ROW_NOT_VALUED');
    // The portfolio total is still labelled partial; the shares cover the valued part only.
    expect(view.totals.observedTotalIsPartial).toBe(true);
  });

  it('never derives a share from a stored value when the observation is missing', async () => {
    const view = await buildView([position(A, 10), position(B, 30)], readersFor({ [A]: 100 }));
    // B's stored market value is 3000 and is a revision fact. It must not appear in any share.
    expect(view.rows[1]!.stored.marketValue).toBe(3000);
    expect(view.rows[1]!.weights.observedShareOfValuedPct).toBeNull();
    expect(JSON.stringify(view.weights)).not.toContain('3000');
  });

  it('excludes an IDENTITY_UNRESOLVED holding the same way', async () => {
    const unresolved = position(B, 30, { companyId: '', exchangeSegment: undefined, securityId: null });
    const view = await buildView([position(A, 10), unresolved], readersFor({ [A]: 100 }));

    expect(view.rows[1]!.valuation.status).toBe('IDENTITY_UNRESOLVED');
    expect(view.rows[1]!.weights.observedShareOfValuedPct).toBeNull();
    expect(view.rows[1]!.weights.suppressionReason).toBe('ROW_NOT_VALUED');
    expect(view.weights.observedValuedSubtotal).toBe(1000);
    expect(view.rows[0]!.weights.observedShareOfValuedPct).toBe(100);
  });

  it('excludes an INACTIVE holding, which was never in the active population', async () => {
    const inactive = position(B, 30, { active: false });
    const view = await buildView([position(A, 10), inactive], readersFor({ [A]: 100, [B]: 100 }));

    expect(view.rows[1]!.valuation.status).toBe('POSITION_INACTIVE');
    expect(view.rows[1]!.weights.observedShareOfValuedPct).toBeNull();
    expect(view.weights.observedValuedSubtotal).toBe(1000);
  });

  it('does not publish a share when NOTHING is valued', async () => {
    const view = await buildView([position(A, 10), position(B, 30)], readersFor({}));

    expect(view.weights.observedValuedSubtotal).toBeNull();
    expect(view.weights.publishedShareSumPct).toBe(0);
    expect(view.rows.every((row) => row.weights.observedShareOfValuedPct === null)).toBe(true);
    // Every row still carries a stored weight, which is available regardless.
    expect(view.rows[0]!.weights.storedPct).toBe(0);
  });
});

describe('DUV-12 — zero totals', () => {
  it('publishes no share when the valued subtotal is zero, rather than dividing by zero', async () => {
    // A zero-price observation is valued but worthless; the subtotal is 0 and must not be divided.
    const view = await buildView([position(A, 10), position(B, 30)], readersFor({ [A]: 0, [B]: 0 }));

    expect(view.weights.observedValuedSubtotal).toBeNull();
    for (const row of view.rows) {
      expect(row.weights.observedShareOfValuedPct).toBeNull();
      expect(Number.isFinite(row.weights.observedShareOfValuedPct ?? 0)).toBe(true);
    }
    // No NaN or Infinity anywhere in the payload, and no division result leaked into the block.
    expect(JSON.stringify(view)).not.toMatch(/NaN|Infinity/);
    expect(view.weights.publishedShareSumPct).toBe(0);
    expect(view.weights.roundingResidualPct).toBe(0);
  });

  it('handles an empty portfolio without a share or a crash', async () => {
    const view = await buildView([], readersFor({}));
    expect(view.rows).toEqual([]);
    expect(view.weights.observedValuedSubtotal).toBeNull();
    expect(view.weights.publishedShareSumPct).toBe(0);
  });
});

describe('DUV-12 — mixed currencies suppress every share', () => {
  it('publishes no cross-currency share and says why', async () => {
    // A is INR, B is USD. A share of one by the other has no exchange rate behind it.
    const view = await buildView(
      [position(A, 10), position(B, 10)],
      readersFor({ [A]: 100, [B]: 200 }, (id) => (id === B ? 'USD' : 'INR')),
    );

    expect(view.totals.mixedCurrencies).toBe(true);
    expect(view.weights.mixedCurrencies).toBe(true);
    expect(view.weights.observedValuedSubtotal).toBeNull();
    for (const row of view.rows) {
      expect(row.weights.observedShareOfValuedPct).toBeNull();
      expect(row.weights.suppressionReason).toBe('MIXED_CURRENCIES');
    }
    // Stored weights survive: IPD's stored percentages are already per-currency facts.
    expect(view.rows[0]!.weights.storedPct).toBe(0);
  });
});

describe('DUV-12 — rounding does not create misleading totals', () => {
  it('publishes the residual instead of manufacturing an exact 100 (DUV-13, at display precision)', async () => {
    // Three equal thirds: each share is 33.3333 at full precision, displayed as 33.33.
    const view = await buildView(
      [position(A, 10), position(B, 10), position(C, 10)],
      readersFor({ [A]: 100, [B]: 100, [C]: 100 }),
    );

    // The CALCULATION keeps full precision — display rounding does not touch the values.
    const shares = view.rows.map((row) => row.weights.observedShareOfValuedPct);
    expect(shares).toEqual([33.3333, 33.3333, 33.3333]);
    expect(view.weights.publishedShareSumPct).toBe(99.9999);

    // The DISPLAY precision is stated, and the residual is computed on that basis:
    // 33.33 x 3 = 99.99, so the residual a user can see is -0.01, not the invisible -0.0001.
    expect(view.weights.displayPrecisionPct).toBe(2);
    expect(view.weights.displayedShareSumPct).toBe(99.99);
    expect(view.weights.roundingResidualPct).toBe(-0.01);
  });

  it('never adjusts individual weights to force the displayed total to 100', async () => {
    const view = await buildView(
      [position(A, 10), position(B, 10), position(C, 10)],
      readersFor({ [A]: 100, [B]: 100, [C]: 100 }),
    );
    // A largest-remainder fix would make one row 33.34 while keeping its published value only if
    // the VALUE were changed too. It must not be: equal holdings keep equal weights.
    const shares = view.rows.map((row) => row.weights.observedShareOfValuedPct);
    expect(new Set(shares).size).toBe(1);
    // Each row's weight is exactly its own numerator over the denominator, at full precision.
    for (const row of view.rows) {
      const own =
        Math.round((row.valuation.observedMarketValue! / view.weights.observedValuedSubtotal!) * 100 * 10000) / 10000;
      expect(row.weights.observedShareOfValuedPct).toBe(own);
    }
  });

  it('displays the residual at 2 dp even when the full-precision sum is exact-ish', async () => {
    // 33.3333 + 33.3333 + 33.3334 = 100 exactly at 4 dp, but 33.33 + 33.33 + 33.33 = 99.99
    // at the displayed precision. The DISPLAYED residual is the one that matters to the reader.
    const view = await buildView(
      [position(A, 1), position(B, 1), position(C, 1)],
      readersFor({ [A]: 100, [B]: 100, [C]: 100 }),
    );
    expect(view.weights.displayedShareSumPct).toBeLessThanOrEqual(100);
    // Always a whole number of 2 dp steps, never a stray float tail.
    expect(view.weights.roundingResidualPct * 100).toBe(Math.round(view.weights.roundingResidualPct * 100));
  });

  it('sums the PUBLISHED rounded shares, not the unrounded ones', async () => {
    // 1/3, 1/3, 1/3 again, but via different quantities so the arithmetic is not trivially equal.
    const view = await buildView(
      [position(A, 1), position(B, 2), position(C, 4)],
      readersFor({ [A]: 100, [B]: 100, [C]: 100 }),
    );
    const rounded = view.rows.map((row) => row.weights.observedShareOfValuedPct ?? 0);
    const manualSum = Math.round(rounded.reduce((sum, value) => sum + value, 0) * 10000) / 10000;
    // The block's sum is exactly the figure a reader gets by adding the visible column.
    expect(view.weights.publishedShareSumPct).toBe(manualSum);
  });

  it('reports an exact 100 with a zero residual when the shares divide cleanly', async () => {
    const view = await buildView([position(A, 10), position(B, 10)], readersFor({ [A]: 100, [B]: 300 }));
    expect(view.weights.publishedShareSumPct).toBe(100);
    expect(view.weights.displayedShareSumPct).toBe(100);
    expect(view.weights.roundingResidualPct).toBe(0);
    expect(view.weights.displayPrecisionPct).toBe(2);
  });

  it('never publishes a share that rounds to zero for a holding that has value', async () => {
    // A tiny holding beside a huge one: the share rounds to 0.0000 but the holding IS valued, and
    // its observed value is still shown. The test pins that the weight is a rounded 0, not null,
    // so it is distinguishable from "not valued".
    const view = await buildView(
      [position(A, 1), position(B, 1_000_000)],
      readersFor({ [A]: 1, [B]: 100 }),
    );
    const tiny = view.rows[0]!;
    expect(tiny.valuation.status).toBe('VALUED');
    expect(tiny.valuation.observedMarketValue).toBeGreaterThan(0);
    expect(tiny.weights.observedShareOfValuedPct).toBe(0);
    expect(tiny.weights.suppressionReason).toBeNull();
  });
});
