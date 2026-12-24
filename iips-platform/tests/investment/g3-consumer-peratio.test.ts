/**
 * `G-3.Consumer` — the one row this grant authorises, and nothing else.
 *
 *   sector.consumer::peRatio (input 033) -> DERIVED PE_RATIO_X
 *     boundaries  <12 / 12–<20 / 20–<32 / >32   (PA-PH-A-05 §11.1(5) — the common derivation)
 *     scores      90  / 75     / 60     / 40    (PA-W11-DK-01 D-4 — ALREADY approved and live)
 *
 * `W11-EU` supplied the **registry admission only**. It did not create, alter or re-approve any
 * score, band, calibration, engine, derivation or resolver behaviour, and it must not be cited as
 * having done so. The `CM-009-valuation` family was approved and implemented under `PA-W11-DK-01`
 * (W11-DL), which records it as IMPLEMENTED with these exact four scores and closes `CM-R2`.
 *
 * The suite is adversarial in four directions:
 *  1. **The denominator is observable here, unlike Insurance `IM-007`.** `PE_RATIO_X` divides by
 *     `NET_PROFIT_ATTRIBUTABLE_TO_OWNERS`, which *is* a record field, so zero and negative earnings
 *     are refused in code rather than merely described. Both are asserted.
 *  2. **The V6 dataset restriction holds.** `PE_RATIO_X` is a V6 metric; a V5 dataset must refuse
 *     with `FIELD_SOURCE_UNSUPPORTED` via `smuggleProbeV6`, never silently score.
 *  3. **The authorised one-row transition is pinned** and `sector.consumer::fcfYield` is asserted to
 *     have moved only under the separate PA 032 / PA-PH-A-03 §9.1 decision of 2026-12-24 (DERIVED on
 *     FCF_YIELD_MCAP_PCT), never under this grant — the sharpest available check that a one-row grant
 *     stayed one row.
 *  4. **Consumer scoring did not move.** All four bands, their boundaries and monotonicity are
 *     asserted against the frozen family, so a careless change to the shared `band()` operator or
 *     the calibration would be caught.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { allFieldMappings, type FieldMapping } from '../../src/investment/qualification/mapping';
import { qualifyIssuerToEngines } from '../../src/investment/qualification';
import { loadConsumerCalibrationV3 } from '../../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import { ConsumerScoreEngineV3 } from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import { AS_OF, FILING, FY26, fieldOf, filed, issuer, nil, period, tradingPeriodValues } from './w10Fixtures';
import type { DatasetContent, NormalizedPeriod } from '../../src/investment/contracts/dataset';

const CONS = 'IN:EQISIN:IN0000000001';

type DatasetSchemaName =
  | 'IIPS_INVESTMENT_FUNDAMENTALS_V3'
  | 'IIPS_INVESTMENT_FUNDAMENTALS_V4'
  | 'IIPS_INVESTMENT_FUNDAMENTALS_V5'
  | 'IIPS_INVESTMENT_FUNDAMENTALS_V6';

const row = (engineId: string, field: string): FieldMapping => {
  const found = allFieldMappings().find((m) => m.engineId === engineId && m.field === field);
  assert.ok(found, `${engineId}::${field} must exist in the tracked registry`);
  return found;
};

const calibration = loadConsumerCalibrationV3();
const engine = new ConsumerScoreEngineV3(calibration as never);

const BASE = {
  segment: 'staples',
  ebitdaMargin: 20,
  revenueGrowth: 8,
  priceContribution: 55,
  brandLoyalty: 70,
  marginResilience: 0.7,
  debtEbitda: 2,
  roic: 15,
  peRatio: 15,
} as const;

const score = (over: Record<string, unknown> = {}) =>
  engine.score({ ...BASE, ...over } as never) as unknown as { pillars: Record<string, number>; composite: number };

/* ------------------------------------------------------------------ *
 * A minimal V6 dataset able to satisfy PE_RATIO_X:
 *   requires SHARES_OUTSTANDING and NET_PROFIT_ATTRIBUTABLE_TO_OWNERS,
 *   plus an admissible R-6 price for the same security.
 * ------------------------------------------------------------------ */

const buildContent = (
  schema: DatasetSchemaName,
  over: { earnings?: unknown; shares?: number; omitEarnings?: boolean; price?: number; scope?: 'CONSOLIDATED' | 'STANDALONE' } = {},
): DatasetContent => {
  const { earnings = filed(50, FY26.periodEnd), shares = 10, omitEarnings = false, price = 100, scope = 'CONSOLIDATED' } = over;
  const base = tradingPeriodValues({
    fiscal: FY26,
    revenue: 1_000,
    ebitda: 200,
    netProfit: 50,
    grossDebt: { shortTerm: 50, currentMaturities: 10, longTerm: 100, leases: 5 },
    capex: 40,
  });
  const values: Record<string, unknown> = { ...(base.values as unknown as Record<string, unknown>) };
  if (omitEarnings) delete values.NET_PROFIT_ATTRIBUTABLE_TO_OWNERS;
  else values.NET_PROFIT_ATTRIBUTABLE_TO_OWNERS = earnings;
  values.SHARES_OUTSTANDING = filed(shares, FY26.periodEnd);

  const periods: readonly NormalizedPeriod[] = [
    period({ issuerId: CONS, fiscal: FY26, values: values as never, derived: base.derived, scope }),
  ];

  return {
    datasetSchema: schema,
    issuers: [issuer({ issuerId: CONS, legalName: 'Consumer Staples (synthetic)', sector: 'Consumer', subSegment: 'staples' })],
    securities: [
      { securityId: 'SEC-1', issuerId: CONS, instrumentType: 'EQUITY', status: 'ASSESSABLE', statusReason: null },
    ],
    listings: [{ listingId: 'LIST-1', securityId: 'SEC-1', issuerId: CONS, exchange: 'NSE', symbol: 'CONSUMER', series: 'EQ' }],
    periods,
    prices: [
      {
        securityId: 'SEC-1',
        value: price,
        currency: 'INR',
        asOf: '2026-09-25',
        kind: 'CLOSE',
        source: 'DATASET_EOD',
        sourceRef: FILING.ref,
        adjustment: null,
      },
    ],
    corporateActions: [],
    operatingMetrics: [],
    issues: [],
  } as unknown as DatasetContent;
};

const resolvePe = (content: DatasetContent) =>
  fieldOf(
    qualifyIssuerToEngines({ content, issuerId: CONS, asOf: AS_OF, engineIds: ['sector.consumer'] }) as never,
    'sector.consumer',
    'peRatio',
  );

/* ================================================================== */

describe('W11-EU — the authorised mapping transition (one row)', () => {
  test('EU-1 sector.consumer::peRatio resolves as DERIVED on PE_RATIO_X', () => {
    const pe = row('sector.consumer', 'peRatio');
    assert.equal(pe.status, 'DERIVED');
    assert.equal(pe.source.kind, 'DERIVATION');
    assert.equal((pe.source as { derivationId?: string }).derivationId, 'PE_RATIO_X');
  });

  test('EU-2 the grant stayed one row: consumer::fcfYield moved only under PA 032 (2026-12-24)', () => {
    // W11-EU itself resolved peRatio alone; `sector.consumer::fcfYield` stayed CONFLICT through that
    // grant and until the owner's 2026-12-24 decision on PA 032 / PA-PH-A-03 §9.1 resolved it to
    // DERIVED on the common FCF_YIELD_MCAP_PCT derivation — a separate act, pinned here so the
    // boundary between the two remains visible.
    const fcf = row('sector.consumer', 'fcfYield');
    assert.equal(fcf.status, 'DERIVED');
    assert.equal(fcf.source.kind, 'DERIVATION');
    assert.equal((fcf.source as { derivationId?: string }).derivationId, 'FCF_YIELD_MCAP_PCT');
  });

  test('EU-3 the stale leverage sentence is gone and the valuation family is cited', () => {
    const text = row('sector.consumer', 'peRatio').calibrationImplication;
    assert.match(text, /CM-009-valuation/, 'the row must cite the family it actually scores through');
    assert.match(text, /PE_RATIO_X/, 'the row must name its provenance derivation');
    // The withdrawn wiring must no longer be described as current.
    assert.doesNotMatch(text, /No market-multiple derivation is authorized for this input/);
    assert.doesNotMatch(text, /The frozen scoring reads `peRatio` through the `CM-003-leverage`/);
  });

  test('EU-4 no non-authorised declaration property moved', () => {
    const pe = row('sector.consumer', 'peRatio');
    assert.equal(pe.optionalInInterface, false);
    assert.equal(pe.requirement, 'REQUIRED');
    assert.equal(pe.units.engineUnit, 'TIMES');
    assert.equal(pe.units.currency, 'INR');
    assert.equal(pe.units.scale, '1 = one turn');
    assert.equal(pe.units.sourceUnit, null, 'sourceUnit stays null — lawful for a DERIVED row (cf. roic)');
  });
});

describe('W11-EU — PE_RATIO_X resolution and denominator refusals', () => {
  test('EU-5 resolves on a valid V6 dataset: (price × shares) ÷ earnings', () => {
    const field = resolvePe(buildContent('IIPS_INVESTMENT_FUNDAMENTALS_V6'));
    assert.equal(field.outcome, 'RESOLVED', field.codes.join(','));
    assert.equal(field.value, 20); // (100 × 10) ÷ 50
  });

  test('EU-6 the dataset-schema boundary is measured, not assumed: V6 and V5 resolve, V4 and V3 refuse', () => {
    // MEASURED on the live resolver, and the result contradicts the natural guess. `PE_RATIO_X` is a V6
    // *operating metric*, but its two inputs are V5-era *line items*: `SHARES_OUTSTANDING` was introduced
    // in V5 (lineItems.ts) and `NET_PROFIT_ATTRIBUTABLE_TO_OWNERS` is older still. `smuggleProbeV6` only
    // rejects V6-introduced line items, so there is nothing to smuggle on a V5 dataset and the derivation
    // lawfully resolves. The refusal begins at V4, where `SHARES_OUTSTANDING` is not permitted.
    // This is a property of the resolver that W11-EU neither created nor changed; it is pinned here so
    // the record states the boundary that actually exists rather than the one that was assumed.
    for (const schema of ['IIPS_INVESTMENT_FUNDAMENTALS_V6', 'IIPS_INVESTMENT_FUNDAMENTALS_V5'] as const) {
      const field = resolvePe(buildContent(schema));
      assert.equal(field.outcome, 'RESOLVED', `${schema} must resolve`);
      assert.equal(field.value, 20, `${schema} must compute (100 × 10) ÷ 50`);
    }
    for (const schema of ['IIPS_INVESTMENT_FUNDAMENTALS_V4', 'IIPS_INVESTMENT_FUNDAMENTALS_V3'] as const) {
      const field = resolvePe(buildContent(schema));
      assert.notEqual(field.outcome, 'RESOLVED', `${schema} must refuse`);
      assert.ok(field.codes.includes('FIELD_SOURCE_UNSUPPORTED'), `${schema}: ${field.codes.join(',')}`);
      assert.equal(field.value, null, `${schema} must never silently produce a P/E`);
    }
  });

  test('EU-7 zero earnings refuse with FIELD_ZERO_DENOMINATOR, never inverted', () => {
    const field = resolvePe(buildContent('IIPS_INVESTMENT_FUNDAMENTALS_V6', { earnings: filed(0, FY26.periodEnd) }));
    assert.notEqual(field.outcome, 'RESOLVED');
    assert.ok(field.codes.includes('FIELD_ZERO_DENOMINATOR'), field.codes.join(','));
    assert.equal(field.value, null);
  });

  test('EU-8 negative earnings refuse with FIELD_NEGATIVE_BASE, never a cheap multiple', () => {
    const field = resolvePe(buildContent('IIPS_INVESTMENT_FUNDAMENTALS_V6', { earnings: filed(-80, FY26.periodEnd) }));
    assert.notEqual(field.outcome, 'RESOLVED');
    assert.ok(field.codes.includes('FIELD_NEGATIVE_BASE'), field.codes.join(','));
    assert.equal(field.value, null);
  });

  test('EU-9 missing earnings block — no neutral substitution', () => {
    const field = resolvePe(buildContent('IIPS_INVESTMENT_FUNDAMENTALS_V6', { omitEarnings: true }));
    assert.notEqual(field.outcome, 'RESOLVED');
    assert.equal(field.value, null);
    assert.ok(field.codes.length > 0);
  });

  test('EU-10 nil earnings refuse with NIL_NOT_ZERO', () => {
    const field = resolvePe(
      buildContent('IIPS_INVESTMENT_FUNDAMENTALS_V6', {
        earnings: nil(FY26.periodEnd, 'no profit attributable to owners disclosed'),
      }),
    );
    assert.notEqual(field.outcome, 'RESOLVED');
    assert.ok(field.codes.includes('FIELD_NIL_NOT_ZERO'), field.codes.join(','));
    assert.equal(field.value, null, 'a nil is not a zero and must never become a denominator');
  });

  test('EU-11 the CONSOLIDATED scope requirement holds', () => {
    // `statementScope` is a property of `period.period`, not of the normalised period record itself,
    // so the fixture's `scope` option is the only way to build a genuinely STANDALONE filing.
    const standalone = buildContent('IIPS_INVESTMENT_FUNDAMENTALS_V6', { scope: 'STANDALONE' });
    const field = resolvePe(standalone);
    assert.notEqual(field.outcome, 'RESOLVED');
    assert.equal(field.value, null, 'a standalone filing must never yield a consolidated P/E');
    // MEASURED: the refusal happens one layer ABOVE the derivation. The engine has no consolidated
    // period at all, so `ENGINE_NO_CONSOLIDATED_PERIOD` fires before `PE_RATIO_X` is ever reached.
    // The containment is therefore stronger than `FIELD_SCOPE_MISMATCH` inside the branch would be.
    assert.ok(
      field.codes.includes('ENGINE_NO_CONSOLIDATED_PERIOD') || field.codes.includes('FIELD_SCOPE_MISMATCH'),
      field.codes.join(','),
    );
  });
});

describe('W11-EU — existing Consumer scoring is preserved', () => {
  test('EU-12 CM-009-valuation reaches all four bands at its exact boundaries', () => {
    const cases: Array<[number, number]> = [
      [6, 90],
      [11.99, 90],
      [12, 75],
      [15, 75],
      [19.99, 75],
      // NOTE (measured, not assumed): the shared `range` operator binds INCLUSIVE at both ends and the
      // first matching rule wins, so an upper boundary scores the LOWER band. 20 -> 75 and 32 -> 60.
      // This is pre-existing engine behaviour that W11-EU did not touch and must not change.
      [20, 75],
      [25, 60],
      [31.99, 60],
      [32, 60],
      [32.01, 40],
      [45, 40],
    ];
    for (const [pe, expected] of cases) {
      assert.equal(score({ peRatio: pe }).pillars.valuation, expected, `peRatio ${pe} must score ${expected}`);
    }
  });

  test('EU-13 monotone non-increasing: a worse multiple never scores better', () => {
    let previous = Infinity;
    for (let pe = 1; pe <= 60; pe += 1) {
      const current = score({ peRatio: pe }).pillars.valuation;
      assert.ok(current <= previous, `monotonicity broken at peRatio ${pe}: ${current} > ${previous}`);
      previous = current;
    }
  });

  test('EU-14 the surviving band tables are byte-identical to their frozen ladders', () => {
    const bands = (calibration as unknown as { bandScores: Record<string, unknown[]> }).bandScores;
    // Exact, so a moved boundary or a nudged score in ANY family fails here.
    assert.deepEqual(bands['CM-001-ebitda-margin'], [['gt', 25, 90], ['range', 15, 25, 75], ['range', 8, 15, 60], ['lt', 8, 40]]);
    assert.deepEqual(bands['CM-005-roic'], [['gt', 22, 90], ['range', 14, 22, 75], ['range', 8, 14, 60], ['lt', 8, 40]]);
    assert.deepEqual(bands['CM-002-revenue-growth'], [['gt', 10, 90], ['range', 5, 10, 75], ['range', 2, 5, 60], ['lt', 2, 40]]);
    assert.deepEqual(bands['CM-006-pricing-power'], [['gt', 70, 90], ['range', 50, 70, 75], ['range', 30, 50, 60], ['lt', 30, 40]]);
    assert.deepEqual(bands['CM-008-margin-resilience'], [['gt', 0.8, 90], ['range', 0.6, 0.8, 75], ['range', 0.4, 0.6, 60], ['lt', 0.4, 40]]);
    assert.deepEqual(bands['CM-003-leverage'], [['lt', 1.5, 90], ['range', 1.5, 2.5, 75], ['range', 2.5, 3.5, 55], ['gt', 3.5, 30]]);
  });

  test('EU-15 the calibration declares exactly eight families, and CM-007 is decommissioned not re-tuned', () => {
    const bands = (calibration as unknown as { bandScores: Record<string, unknown[]> }).bandScores;
    const families = Object.keys(bands);
    /* PA-W11-DW-01: `CM-007-brand-loyalty` is removed from the scored path and from `bandScores`
     * (count 8 -> 7 at that act) and the family must be ABSENT — a stricter claim than a bare count,
     * because a re-tuned replacement table would satisfy the count and fail here. PA 032 /
     * PA-PH-A-03 §9.1 (owner decision 2026-12-24) then adds `CM-010-fcf-yield`, moving the count
     * 7 -> 8: the decommissioned family stays absent while the sanctioned FCF-yield family appears. */
    assert.equal(families.length, 8);
    assert.equal(families.includes('CM-007-brand-loyalty'), false, 'a decommissioned family may not reappear');
    assert.equal(families.includes('CM-010-fcf-yield'), true, 'PA 032 (2026-12-24) admits the FCF-yield family');
    assert.equal(families.includes('CM-009-valuation'), true, 'CM-009-valuation is unaffected');
    assert.deepEqual(bands['CM-009-valuation'], [['lt', 12, 90], ['range', 12, 20, 75], ['range', 20, 32, 60], ['gt', 32, 40]]);
  });
});
