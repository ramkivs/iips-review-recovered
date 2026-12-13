/**
 * W20 monetary-coverage — the structural property, pinned.
 *
 * WHY THIS FILE EXISTS
 *   `w20MonetaryCoverageGate.test.ts` proves the gate's MECHANICS on synthetic vectors (V19–V24).
 *   It does not state the property that has actually been blocking this workstream for a week, and
 *   that property is worth its own test because it changes what "completing W20" can mean.
 *
 * THE PROPERTY
 *   The gate computes:
 *
 *     denominatorExact = !malformedValued && unknownInE === 0 && eligible.length > 0
 *     numerator        = sum of gross exposure over VALUED eligible rows
 *     denominator      = sum of gross exposure over ALL eligible rows   (only when exact)
 *
 *   If `unknownInE === 0`, then every eligible row is valued, so `valued` and `eligible` are the
 *   same set and the numerator and denominator are the same sum. The ratio is therefore exactly
 *   1.0 — not as a measurement result, but by construction.
 *
 *   Consequence: W20 cannot report a *partial* coverage ratio. It reports either BLOCKED (not
 *   enough coverage to divide) or 1.0 (complete coverage). There is no intermediate value, and
 *   there is no `N/U` bound path in the implementation.
 *
 * WHAT THIS TEST DOES *NOT* DO
 *   It does not judge whether that design is correct. That is an owner methodology question
 *   recorded in `W12-CURRENT-STATE-2026-12-11.md` §3 and left open. It only refuses to let the
 *   property stay implicit, because an operator who does not know it will spend days trying to
 *   "raise the ratio" with a script.
 *
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';

import { evaluateMonetaryCoverageGate } from './w20MonetaryCoverageGate';
import {
  POSITION_VALUATION_SCHEMA,
  type PositionValuationEntry,
  type PositionValuationReport,
  type PortfolioValuationTotals,
  type QualifiedObservation,
  type UnvaluedPosition,
  type ValuedPosition,
} from './positionValuation';
import type { CapturedRevisionRef } from '../market-data/dhanRevisionCoverage';

const CAPTURE: CapturedRevisionRef = {
  portfolioId: 'DHAN_PORTFOLIO',
  revision: 5,
  provenanceDigest: '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f',
  capturedAt: '2026-11-22T10:16:40Z',
};

const OBSERVATION: QualifiedObservation = {
  asOf: '2026-11-23T09:30:00Z',
  receivedAt: '2026-11-23T09:30:01Z',
  evaluatedAt: '2026-11-23T10:00:00.000Z',
  freshnessVerdict: 'GOOD' as QualifiedObservation['freshnessVerdict'],
  sourceClassification: 'EXCHANGE',
  lineageHash: 'a'.repeat(64),
  quoteCurrency: 'INR',
  ltp: 100,
} as QualifiedObservation;

function valued(rowId: string, quantity: number, ltp: number): ValuedPosition {
  return {
    rowId,
    companyId: `COMP-${rowId}`,
    securityId: `ISIN:${rowId}:EQ`,
    quantity,
    storedCurrentPrice: 100,
    storedMarketValue: quantity * 100,
    storedWeightPercentage: 0,
    active: true,
    status: 'VALUED',
    observedMarketValue: Math.round(quantity * ltp * 100) / 100,
    currency: 'INR',
    observation: { ...OBSERVATION, ltp },
    storedDivergence: 0,
    readError: null,
  } as ValuedPosition;
}

function unvalued(rowId: string): UnvaluedPosition {
  return {
    rowId,
    companyId: `COMP-${rowId}`,
    securityId: `ISIN:${rowId}:EQ`,
    quantity: 10,
    storedCurrentPrice: 100,
    storedMarketValue: 1000,
    storedWeightPercentage: 0,
    active: true,
    status: 'NOT_VALUED_UNAVAILABLE',
    observedMarketValue: null,
    currency: null,
    observation: null,
    readError: null,
  } as UnvaluedPosition;
}

/** Totals consistent with `positions`, because the gate fails closed on disagreement. */
function totalsFor(positions: readonly PositionValuationEntry[]): PortfolioValuationTotals {
  const active = positions.filter((p) => p.status !== 'POSITION_INACTIVE');
  const valuedPositions = positions.filter((p): p is ValuedPosition => p.status === 'VALUED');
  const observedTotal = valuedPositions.length === 0
    ? null
    : Math.round(valuedPositions.reduce((s, p) => s + p.observedMarketValue, 0) * 100) / 100;
  return {
    positions: positions.length,
    active: active.length,
    inactive: positions.length - active.length,
    valued: valuedPositions.length,
    unvaluedActive: active.length - valuedPositions.length,
    identityUnresolved: positions.filter((p) => p.status === 'IDENTITY_UNRESOLVED').length,
    observedMarketValueTotal: observedTotal,
    observedTotalIsPartial: valuedPositions.length !== active.length,
    perCurrency: [],
    mixedCurrencies: false,
    storedActiveMarketValue: Math.round(active.reduce((s, p) => s + p.storedMarketValue, 0) * 100) / 100,
    storedActiveWeightPct: 0,
    observedCoverageOfStored: null,
  } as PortfolioValuationTotals;
}

function buildReport(positions: readonly PositionValuationEntry[]): PositionValuationReport {
  return {
    schema: POSITION_VALUATION_SCHEMA,
    capture: CAPTURE,
    evaluatedAt: '2026-11-23T10:00:00.000Z',
    positions: [...positions],
    totals: totalsFor(positions),
    openMethodologyDecisions: ['structural-property-fixture'],
  } as PositionValuationReport;
}

describe('W20 — the coverage ratio is 1.0 by construction, never a partial measurement', () => {
  it('numbers the ratio as exactly 1.0 when every eligible row is valued', () => {
    const report = buildReport([valued('A', 10, 100), valued('B', 5, 200), valued('C', 1, 50)]);
    const out = evaluateMonetaryCoverageGate(report, { thetaM: 1 });

    expect(out.population.unknownExposure).toBe(0);
    expect(out.aggregates.denominatorExact).toBe(true);
    // Numerator and denominator are the SAME sum, because the same set is on both sides.
    expect(out.aggregates.numeratorUnrounded).toBe(out.aggregates.denominatorUnrounded);
    expect(out.aggregates.coverageRatioUnrounded).toBe(1);
    expect(out.aggregates.coverageRatioPresentationPct).toBe(100);
    expect(out.result).toBe('PASS');
  });

  it('passes for ANY theta-M <= 1 when coverage is complete, so the threshold is not discriminating', () => {
    const report = buildReport([valued('A', 10, 100), valued('B', 5, 200)]);
    // Every threshold at or below 1 passes, because the ratio can only ever be 1.
    for (const thetaM of [0, 0.5, 0.95, 0.999999, 1]) {
      const out = evaluateMonetaryCoverageGate(report, { thetaM });
      expect(out.result).toBe('PASS');
      expect(out.aggregates.coverageRatioUnrounded).toBe(1);
    }
  });

  it('fails only when theta-M EXCEEDS 1, which no real coverage figure can satisfy', () => {
    const report = buildReport([valued('A', 10, 100)]);
    const out = evaluateMonetaryCoverageGate(report, { thetaM: 1.01 });
    expect(out.aggregates.coverageRatioUnrounded).toBe(1);
    expect(out.result).toBe('FAIL');
  });

  it('has NO intermediate ratio: one unvalued row blocks the denominator instead of lowering it', () => {
    // This is the property that matters operationally. A partial portfolio does not produce
    // "coverage = 0.5"; it produces no ratio at all.
    const report = buildReport([valued('A', 10, 100), unvalued('B')]);
    const out = evaluateMonetaryCoverageGate(report, { thetaM: 1 });

    expect(out.population.unknownExposure).toBe(1);
    expect(out.aggregates.denominatorExact).toBe(false);
    expect(out.aggregates.denominatorUnrounded).toBeNull();
    expect(out.aggregates.coverageRatioUnrounded).toBeNull();
    // Indeterminate is never presented as a percentage.
    expect(out.aggregates.coverageRatioPresentationPct).toBeNull();
    expect(out.result).toBe('BLOCKED');
    expect(out.reasonCodes).toContain('DENOMINATOR_INDETERMINATE');
  });

  it('distinguishes theta-M-blocked from coverage-blocked, because the remedies differ', () => {
    const complete = buildReport([valued('A', 10, 100)]);
    const partial = buildReport([valued('A', 10, 100), unvalued('B')]);

    // Complete coverage, no theta-M: blocked ONLY on the decision. Free to resolve by replay.
    const noTheta = evaluateMonetaryCoverageGate(complete, {});
    expect(noTheta.result).toBe('BLOCKED');
    expect(noTheta.reasonCodes).toEqual(['THETA_M_UNESTABLISHED']);

    // Partial coverage with theta-M: blocked ONLY on coverage. Needs another read.
    const withTheta = evaluateMonetaryCoverageGate(partial, { thetaM: 1 });
    expect(withTheta.result).toBe('BLOCKED');
    expect(withTheta.reasonCodes).toEqual(['DENOMINATOR_INDETERMINATE']);
  });

  it('is exactly the same ratio whether it is computed once or replayed from a persisted report', () => {
    // The replay path is only useful if it is byte-equivalent to the live path. Round-trip a
    // report through JSON, which is how `w20-gate.ts replay` reads it, and require identical output.
    const report = buildReport([valued('A', 10, 100), valued('B', 3, 250)]);
    const live = evaluateMonetaryCoverageGate(report, { thetaM: 1 });
    const replayed = evaluateMonetaryCoverageGate(
      JSON.parse(JSON.stringify(report)) as PositionValuationReport,
      { thetaM: 1 },
    );
    expect(replayed.aggregates).toEqual(live.aggregates);
    expect(replayed.result).toBe(live.result);
    expect(replayed.reasonCodes).toEqual(live.reasonCodes);

    // And the theta-M decision is free to change on replay without re-measuring.
    const replayedAtHalf = evaluateMonetaryCoverageGate(
      JSON.parse(JSON.stringify(report)) as PositionValuationReport,
      { thetaM: 0.5 },
    );
    expect(replayedAtHalf.aggregates.coverageRatioUnrounded).toBe(1);
    expect(replayedAtHalf.result).toBe('PASS');
  });
});
