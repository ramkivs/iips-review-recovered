/**
 * Telecom (IES-016) acceptance — the five gap-note AMBER rows (moved GREEN when this suite
 * landed, 2026-12-24) and the three RED dispositions (TL-007 left the register in the same
 * act's Batch-6 cut-over).
 *
 * Blueprint: docs/integration/W10-TELECOM-ACCEPTANCE-SUITE-GAP-NOTE-2026-12-24.md §3
 * ("Exact assertions a telecom acceptance suite must add"). Every AMBER row gets its
 * registry contract, its derivation guards and its engine-level read pinned here, so a
 * future W11 change to any of them fails this suite immediately. TL-006 comes first:
 * it is the newest AMBER row (moved 2026-12-23) and the highest W11 flip risk.
 *
 * TL-002 was the last RED row and moved GREEN under the EV-1 admission (2026-12-24); its MAPPED
 * status and the v3.0.0 millions ladder are pinned below. TL-005 was promoted
 * to GREEN under PA-B4-QUAL-01 (2026-12-24) and its DERIVED status + frozen 51-A ladder are
 * pinned in the same shape, and TL-007 is pinned as the Batch-6 `DECLARED_UNUSED` removal,
 * and the certified v1.0.0 engine contract is executed byte-for-byte against the
 * program-v1.1 replay baseline (composite 68.4 / Accumulate).
 *
 * Every input below is a test construction, not issuer data.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import type { NormalizedPeriod } from '../../src/investment/fundamentals/types';
import {
  allFieldMappings,
  qualifyIssuerToEngines,
  type FieldQualification,
} from '../../src/investment/qualification';
import { DERIVATIONS } from '../../src/investment/qualification/mapping';
import { AS_OF, FY25, FY26, dataset, filed, issuer, metricRecord, period, type MetricSpec } from '../investment/w10Fixtures';

import { loadTelecomCalibration } from '../../src/sector-engines/telecom/calibration/TelecomCalibration';
import { loadTelecomCalibrationV2 } from '../../src/sector-engines/telecom/calibration/TelecomCalibrationV2';
import { loadTelecomCalibrationV3 } from '../../src/sector-engines/telecom/calibration/TelecomCalibrationV3';
import { TelecomScoreEngineV3 } from '../../src/sector-engines/telecom/scoring/TelecomScoreEngineV3';
import type { TelecomInput } from '../../src/sector-engines/telecom/metrics/TelecomMetrics';
import { TelecomEngine, TELECOM_ENGINE_ID } from '../../src/sector-engines/telecom/TelecomEngine';
import { Container } from '../../src/di/Container';
import { createClock } from '../../src/infrastructure/Clock';
import { createIdProvider } from '../../src/infrastructure/IdProvider';
import { PluginLoader } from '../../src/plugin-loader/PluginLoader';
import { SnapshotService } from '../../src/snapshot/SnapshotService';
import { SnapshotStore } from '../../src/snapshot/SnapshotStore';
import { ReplayService } from '../../src/replay/ReplayService';
import { RuntimeCoordinator } from '../../src/runtime/RuntimeCoordinator';
import { EvidencePipeline } from '../../src/framework/evidence/EvidencePipeline';

const ISSUER_ID = 'IN:EQISIN:IN0000000916';
const END = FY26.periodEnd;
const V5 = 'IIPS_INVESTMENT_FUNDAMENTALS_V5';
const V6 = 'IIPS_INVESTMENT_FUNDAMENTALS_V6';

const v1Calibration = loadTelecomCalibration();
const v2Calibration = loadTelecomCalibrationV2();
const v3Calibration = loadTelecomCalibrationV3();
const v3 = new TelecomScoreEngineV3(v3Calibration);

/** The v3.0.0 test construction from g3-telecom-v3: no TL-007. */
const BASE: TelecomInput = {
  'TL-001': 72,
  'TL-002': 400,
  'TL-003': 15.2,
  'TL-004': 38,
  'TL-005': 2.0,
  'TL-006': 6,
  'TL-008': 4.2,
};

const approx = (actual: number, expected: number, label: string): void =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${label}: ${actual} !== ${expected}`);

/* ------------------------------------------------------------ qualification harness */

const arpu = (value: number, overrides: Partial<MetricSpec> = {}): ReturnType<typeof metricRecord> =>
  metricRecord({ issuerId: ISSUER_ID, metricId: 'TL_ARPU', value, periodEnd: END, unit: 'INR', ...overrides });

function annual(fiscal: typeof FY26, values: Partial<Record<string, ReturnType<typeof filed>>> = {}): NormalizedPeriod {
  return period({ issuerId: ISSUER_ID, fiscal, values: values as never });
}

interface Spec {
  readonly periods?: readonly NormalizedPeriod[];
  readonly metrics?: readonly ReturnType<typeof metricRecord>[];
  readonly schema?: string;
  readonly noSecurity?: boolean;
  readonly price?: number;
}

function report(spec: Spec = {}) {
  const base = dataset({
    datasetSchema: (spec.schema ?? V5) as never,
    issuers: [issuer({ issuerId: ISSUER_ID, legalName: 'Telecom Acceptance Ltd', sector: 'Telecom' })],
    periods: spec.periods ?? [annual(FY26), annual(FY25)],
    operatingMetrics: spec.metrics ?? [arpu(72)],
  });
  const content =
    spec.noSecurity === true || spec.price === undefined
      ? base
      : {
          ...base,
          securities: [
            {
              securityId: 'SEC-TL-ACC-1',
              issuerId: ISSUER_ID,
              instrumentType: 'EQUITY' as const,
              status: 'ASSESSABLE' as const,
              statusReason: null,
            },
          ],
          prices: [
            {
              securityId: 'SEC-TL-ACC-1',
              value: spec.price,
              currency: 'INR' as const,
              asOf: '2026-09-29',
              kind: 'CLOSE' as const,
              source: 'PIT_D01' as const,
              sourceRef: 'W10-TEST:TL-PRICE:2026-09-29',
              adjustment: null,
            },
          ],
        };
  return qualifyIssuerToEngines({
    content,
    issuerId: ISSUER_ID,
    asOf: AS_OF,
    engineIds: ['sector.telecom'],
  });
}

function fieldIn(r: ReturnType<typeof report>, name: string): FieldQualification {
  return r.engines[0]!.fields.find((candidate) => candidate.field === name)!;
}

function assertRefused(field: FieldQualification, outcome: string, code: string): void {
  assert.equal(field.outcome, outcome, field.note);
  assert.deepEqual([...field.codes], [code], field.note);
  assert.equal(field.value, null);
}

function row(name: string) {
  const found = allFieldMappings().find((candidate) => candidate.engineId === 'sector.telecom' && candidate.field === name);
  assert.ok(found, `telecom registry row ${name} must exist`);
  return found;
}

/* ================================================================ TL-006 (first) === */

describe('IES-016 acceptance — TL-006 FCF yield (highest W11 flip risk)', () => {
  test('registry: REQUIRED/DERIVED on TELECOM_FCF_YIELD_MCAP_PCT with the PA-PH-A-04 formula', () => {
    const r = row('TL-006');
    assert.equal(r.requirement, 'REQUIRED');
    assert.equal(r.status, 'DERIVED');
    assert.deepEqual(r.source, { kind: 'DERIVATION', derivationId: 'TELECOM_FCF_YIELD_MCAP_PCT' });

    const d = DERIVATIONS.TELECOM_FCF_YIELD_MCAP_PCT;
    assert.equal(d.unit, 'PERCENT');
    assert.deepEqual([...d.requires], ['OPERATING_CASH_FLOW', 'CAPITAL_EXPENDITURE', 'LEASE_PRINCIPAL_PAID', 'SHARES_OUTSTANDING']);
    // Lease principal deducted once; spectrum/licence capex stays inside capex (PA-PH-A-04).
    assert.match(d.formula, /− LEASE_PRINCIPAL_PAID/);
    assert.match(d.formula, /spectrum\/licence payments stay inside CAPITAL_EXPENDITURE/);
    assert.match(d.evidence, /deducted once and is never netted into operating cash flow/);
  });

  test('v3.0.0 band family <0 / 0-3 / 3-6 / >=6 → 40 / 60 / 75 / 90 at every boundary', () => {
    assert.deepEqual(v3Calibration.bandScores['TL-006'], [
      ['lt', 0, 40],
      ['range', 0, 3, 60],
      ['range', 3, 6, 75],
      ['gte', 6, 90],
    ]);
    for (const [value, band] of [
      [-1, 40],
      [-0.01, 40],
      [0, 60],
      [2.99, 60],
      [3, 75],
      [5.99, 75],
      [6, 90],
      [15, 90],
    ] as const) {
      assert.equal(v3.band('TL-006', value), band, `TL-006=${value}`);
    }
  });

  test('v3.0.0 reads TL-006 only in capitalEfficiency (100%) and profitability (50%)', () => {
    const base = v3.score(BASE);
    approx(base.pillars.capitalEfficiency, 90, 'TL-006=6 lands in the ≥6 band');
    approx(base.pillars.profitability, 0.5 * 68.4 + 0.5 * 90, 'profitability = 0.5×TL-004 band + 0.5×TL-006 band');

    // Signed negative FCF reaches the lowest band through both reads.
    const low = v3.score({ ...BASE, 'TL-006': -5 });
    approx(low.pillars.capitalEfficiency, 40, 'TL-006=-5 → band 40');
    approx(low.pillars.profitability, 0.5 * 68.4 + 0.5 * 40, 'profitability follows the −5 band');
    for (const pillar of ['quality', 'growth', 'risk', 'valuation'] as const) {
      approx(low.pillars[pillar], base.pillars[pillar], `${pillar} untouched by TL-006`);
    }

    // A same-band move (≥6) must not disturb a single pillar.
    assert.deepEqual(v3.score({ ...BASE, 'TL-006': 100 }), base, 'TL-006=100 stays in the ≥6 band');
  });

  test('derivation: lease principal is deducted once and signed negative FCF is carried, never floored', () => {
    // price 100 × 1,000,000 shares = 100,000,000 market cap; FCF = 50,000 − 20,000 − 10,000.
    const r = report({
      schema: V6,
      price: 100,
      periods: [
        annual(FY26, {
          OPERATING_CASH_FLOW: filed(50_000, END),
          CAPITAL_EXPENDITURE: filed(20_000, END),
          LEASE_PRINCIPAL_PAID: filed(10_000, END),
          SHARES_OUTSTANDING: filed(1_000_000, END),
        }),
        annual(FY25, { REVENUE_FROM_OPERATIONS: filed(40_000, FY25.periodEnd) }),
      ],
      metrics: [],
    });
    const fcf = fieldIn(r, 'TL-006');
    assert.equal(fcf.outcome, 'RESOLVED', fcf.note);
    approx(fcf.value as number, (100 * (50_000 - 20_000 - 10_000)) / (100 * 1_000_000), 'TL-006 happy path');
    assert.equal(fcf.unit, 'PERCENT');
    assert.match(String(fcf.note), /− LEASE_PRINCIPAL_PAID 10000/);

    // Signed negative free cash flow: −5,000 lands below zero at the exact formula value.
    const negative = report({
      schema: V6,
      price: 100,
      periods: [
        annual(FY26, {
          OPERATING_CASH_FLOW: filed(1_000, END),
          CAPITAL_EXPENDITURE: filed(5_000, END),
          LEASE_PRINCIPAL_PAID: filed(1_000, END),
          SHARES_OUTSTANDING: filed(1_000_000, END),
        }),
      ],
      metrics: [],
    });
    const neg = fieldIn(negative, 'TL-006');
    assert.equal(neg.outcome, 'RESOLVED', neg.note);
    approx(neg.value as number, (100 * (1_000 - 5_000 - 1_000)) / (100 * 1_000_000), 'signed negative FCF');
    assert.ok((neg.value as number) < 0, 'a negative numerator is preserved, never floored');
  });

  test('derivation: a missing lease principal blocks — absence is never assumed to be zero', () => {
    const r = report({
      schema: V6,
      price: 100,
      periods: [
        annual(FY26, {
          OPERATING_CASH_FLOW: filed(50_000, END),
          CAPITAL_EXPENDITURE: filed(20_000, END),
          SHARES_OUTSTANDING: filed(1_000_000, END),
        }),
      ],
      metrics: [],
    });
    const fcf = fieldIn(r, 'TL-006');
    assertRefused(fcf, 'DERIVATION_BLOCKED', 'FIELD_DERIVATION_INPUT_MISSING');
    assert.match(String(fcf.note), /LEASE_PRINCIPAL_PAID is not present/);
    assert.match(String(fcf.note), /deducted, never assumed to be zero/);
  });

  test('derivation: no assessable equity security blocks before any market-cap arithmetic', () => {
    const r = report({
      schema: V6,
      noSecurity: true,
      periods: [
        annual(FY26, {
          OPERATING_CASH_FLOW: filed(50_000, END),
          CAPITAL_EXPENDITURE: filed(20_000, END),
          LEASE_PRINCIPAL_PAID: filed(10_000, END),
          SHARES_OUTSTANDING: filed(1_000_000, END),
        }),
      ],
      metrics: [],
    });
    const fcf = fieldIn(r, 'TL-006');
    assertRefused(fcf, 'DERIVATION_BLOCKED', 'FIELD_DERIVATION_INPUT_MISSING');
    assert.match(String(fcf.note), /no ASSESSABLE EQUITY security/);
  });
});

/* ==================================================================== TL-001 ARPU === */

describe('IES-016 acceptance — TL-001 ARPU (quality pillar)', () => {
  test('registry: REQUIRED/MAPPED on the canonical TL_ARPU metric', () => {
    const r = row('TL-001');
    assert.equal(r.requirement, 'REQUIRED');
    assert.equal(r.status, 'MAPPED');
    assert.deepEqual(r.source, { kind: 'OPERATING_METRIC', metricId: 'TL_ARPU' });
  });

  test('qualification: absent, out-of-range and wrong-unit ARPU fail closed with named codes', () => {
    assertRefused(fieldIn(report({ metrics: [] }), 'TL-001'), 'MISSING', 'FIELD_METRIC_ABSENT');
    assertRefused(fieldIn(report({ metrics: [arpu(-5)] }), 'TL-001'), 'INVALID', 'FIELD_OUT_OF_RANGE');
    assertRefused(
      fieldIn(report({ metrics: [arpu(72, { unit: 'PERCENT' })] }), 'TL-001'),
      'INVALID',
      'FIELD_UNIT_MISMATCH',
    );
    const ok = fieldIn(report({ metrics: [arpu(72)] }), 'TL-001');
    assert.deepEqual([ok.outcome, ok.value, ok.unit], ['RESOLVED', 72, 'INR'], ok.note);
  });

  test('v1.0.0 frozen TL-001 family: <50 / 50-65 / 65-80 / >=80 → 40 / 60 / 68.4 / 90', () => {
    assert.deepEqual(v1Calibration.bandScores['TL-001'], [
      ['lt', 50, 40],
      ['range', 50, 65, 60],
      ['range', 65, 80, 68.4],
      ['gte', 80, 90],
    ]);
    assert.deepEqual(v3Calibration.bandScores['TL-001'], v1Calibration.bandScores['TL-001']);
  });

  test('v3.0.0 quality = 100% TL-001 at every boundary; a missing TL-001 fails closed', () => {
    approx(v3.score({ ...BASE, 'TL-001': 45 }).pillars.quality, 40, 'TL-001=45');
    approx(v3.score({ ...BASE, 'TL-001': 72 }).pillars.quality, 68.4, 'TL-001=72');
    approx(v3.score({ ...BASE, 'TL-001': 90 }).pillars.quality, 90, 'TL-001=90');
    const { 'TL-001': _gone, ...missing } = BASE;
    assert.throws(() => v3.score(missing), /missing-or-invalid required field TL-001/);
  });
});

/* ============================================================ TL-003 revenue growth === */

describe('IES-016 acceptance — TL-003 revenue growth', () => {
  test('registry: REQUIRED/DERIVED on REVENUE_GROWTH_YOY_PCT', () => {
    const r = row('TL-003');
    assert.equal(r.requirement, 'REQUIRED');
    assert.equal(r.status, 'DERIVED');
    assert.deepEqual(r.source, { kind: 'DERIVATION', derivationId: 'REVENUE_GROWTH_YOY_PCT' });
  });

  test('derivation: consecutive annual growth resolves; zero and negative prior bases refuse', () => {
    const growth = (priorRevenue: number, currentRevenue = 55_000): FieldQualification =>
      fieldIn(
        report({
          periods: [
            annual(FY26, { REVENUE_FROM_OPERATIONS: filed(currentRevenue, END) }),
            annual(FY25, { REVENUE_FROM_OPERATIONS: filed(priorRevenue, FY25.periodEnd) }),
          ],
          metrics: [],
        }),
        'TL-003',
      );

    const ok = growth(50_000);
    assert.equal(ok.outcome, 'RESOLVED', ok.note);
    approx(ok.value as number, 10, '50,000 → 55,000 = +10%');
    assertRefused(growth(0), 'DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR');
    assertRefused(growth(-1_000), 'DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE');
  });

  test('derivation: a missing prior year blocks; a fresher quarter derives against the filed annual pair (Variant B)', () => {
    const onlyCurrent = fieldIn(report({ periods: [annual(FY26, { REVENUE_FROM_OPERATIONS: filed(55_000, END) })], metrics: [] }), 'TL-003');
    assertRefused(onlyCurrent, 'DERIVATION_BLOCKED', 'FIELD_DERIVATION_INPUT_MISSING');
    assert.match(String(onlyCurrent.note), /no prior annual period/);

    const fy26 = annual(FY26, { REVENUE_FROM_OPERATIONS: filed(55_000, END) });
    const quarter: NormalizedPeriod = {
      ...fy26,
      period: { ...fy26.period, fiscalYear: 2027, periodType: 'QUARTER', periodStart: '2026-04-01', periodEnd: '2026-06-30' },
      filedAt: '2026-08-10',
      filingRef: 'FIL-TL-Q1FY27',
      values: { REVENUE_FROM_OPERATIONS: filed(13_000, '2026-06-30') },
    };
    // Mixed-period ruling (2027-01-02): the headline target is the Q1 FY27 quarter, but the
    // annual-anchored derivation resolves against the latest filed annual pair behind it.
    const mixed = fieldIn(report({ periods: [quarter, fy26, annual(FY25, { REVENUE_FROM_OPERATIONS: filed(50_000, FY25.periodEnd) })], metrics: [] }), 'TL-003');
    assert.equal(mixed.outcome, 'RESOLVED', mixed.note);
    approx(mixed.value as number, 10, 'annual pair 50,000 → 55,000 = +10% (not the quarter)');

    // With no annual period in the series at all there is no annual pair to derive against —
    // and no valuation basis either: every field refuses MISSING before derivation is reached.
    const quarterOnly = fieldIn(report({ periods: [quarter], metrics: [] }), 'TL-003');
    assertRefused(quarterOnly, 'MISSING', 'ENGINE_NO_CONSOLIDATED_PERIOD');
    assert.match(String(quarterOnly.note), /no annual period/);
  });

  test('v3.0.0 growth pillar reads TL-003 — a band move changes growth and nothing else', () => {
    const low = v3.score({ ...BASE, 'TL-003': 4 });
    const high = v3.score({ ...BASE, 'TL-003': 25 });
    assert.ok(high.pillars.growth > low.pillars.growth, `${high.pillars.growth} should exceed ${low.pillars.growth}`);
    approx(low.pillars.quality, high.pillars.quality, 'quality untouched by TL-003');
    approx(low.pillars.valuation, high.pillars.valuation, 'valuation untouched by TL-003');
  });
});

/* ============================================================= TL-004 EBITDA margin === */

describe('IES-016 acceptance — TL-004 EBITDA margin', () => {
  test('registry: REQUIRED/DERIVED on EBITDA_MARGIN_PCT', () => {
    const r = row('TL-004');
    assert.equal(r.requirement, 'REQUIRED');
    assert.equal(r.status, 'DERIVED');
    assert.deepEqual(r.source, { kind: 'DERIVATION', derivationId: 'EBITDA_MARGIN_PCT' });
  });

  test('derivation: margin resolves; zero/negative revenue and missing EBITDA refuse', () => {
    const margin = (ebitda: number | null, revenue: number): FieldQualification =>
      fieldIn(
        report({
          periods: [
            period({
              issuerId: ISSUER_ID,
              fiscal: FY26,
              values: { REVENUE_FROM_OPERATIONS: filed(revenue, END) },
              ...(ebitda === null ? {} : { derived: { EBITDA: filed(ebitda, END) } }),
            }),
          ],
          metrics: [],
        }),
        'TL-004',
      );

    const ok = margin(8_000, 50_000);
    assert.equal(ok.outcome, 'RESOLVED', ok.note);
    approx(ok.value as number, 16, '8,000 / 50,000 = 16%');
    assertRefused(margin(8_000, 0), 'DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR');
    assertRefused(margin(8_000, -50_000), 'DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE');
    const missingEbitda = margin(null, 50_000);
    assertRefused(missingEbitda, 'DERIVATION_BLOCKED', 'FIELD_DERIVATION_INPUT_MISSING');
    assert.match(String(missingEbitda.note), /EBITDA.*not present/);
  });

  test('v3.0.0 profitability reads TL-004 — a band move changes profitability and nothing else', () => {
    const low = v3.score({ ...BASE, 'TL-004': 10 });
    const high = v3.score({ ...BASE, 'TL-004': 45 });
    assert.ok(high.pillars.profitability > low.pillars.profitability, `${high.pillars.profitability} should exceed ${low.pillars.profitability}`);
    approx(low.pillars.quality, high.pillars.quality, 'quality untouched by TL-004');
  });
});

/* ============================================================ TL-008 capex intensity === */

describe('IES-016 acceptance — TL-008 capex intensity', () => {
  test('registry: REQUIRED/DERIVED on CAPEX_TO_REVENUE_PCT', () => {
    const r = row('TL-008');
    assert.equal(r.requirement, 'REQUIRED');
    assert.equal(r.status, 'DERIVED');
    assert.deepEqual(r.source, { kind: 'DERIVATION', derivationId: 'CAPEX_TO_REVENUE_PCT' });
  });

  test('derivation: ratio resolves; zero/negative revenue, negative capex and missing capex refuse', () => {
    const capexRatio = (capex: number | null, revenue: number): FieldQualification =>
      fieldIn(
        report({
          periods: [
            period({
              issuerId: ISSUER_ID,
              fiscal: FY26,
              values: {
                REVENUE_FROM_OPERATIONS: filed(revenue, END),
                ...(capex === null ? {} : { CAPITAL_EXPENDITURE: filed(capex, END) }),
              },
            }),
          ],
          metrics: [],
        }),
        'TL-008',
      );

    const ok = capexRatio(5_000, 50_000);
    assert.equal(ok.outcome, 'RESOLVED', ok.note);
    approx(ok.value as number, 10, '5,000 / 50,000 = 10%');
    assertRefused(capexRatio(5_000, 0), 'DERIVATION_BLOCKED', 'FIELD_ZERO_DENOMINATOR');
    assertRefused(capexRatio(5_000, -50_000), 'DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE');
    assertRefused(capexRatio(-5_000, 50_000), 'DERIVATION_BLOCKED', 'FIELD_NEGATIVE_BASE');
    const missingCapex = capexRatio(null, 50_000);
    assertRefused(missingCapex, 'DERIVATION_BLOCKED', 'FIELD_DERIVATION_INPUT_MISSING');
    assert.match(String(missingCapex.note), /missing capex is not nil capex/);
  });

  test('v3.0.0 valuation = 100% TL-008 at every boundary', () => {
    approx(v3.score({ ...BASE, 'TL-008': 1.5 }).pillars.valuation, 40, 'TL-008=1.5');
    approx(v3.score({ ...BASE, 'TL-008': 4.2 }).pillars.valuation, 68.4, 'TL-008=4.2');
    approx(v3.score({ ...BASE, 'TL-008': 12 }).pillars.valuation, 90, 'TL-008=12');
    assert.deepEqual(v1Calibration.bandScores['TL-008'], [
      ['lt', 2, 40],
      ['range', 2, 4, 60],
      ['range', 4, 10, 68.4],
      ['gte', 10, 90],
    ]);
  });
});

/* ================================================================== RED dispositions === */

describe('IES-016 acceptance — the former RED rows are pinned at their disposition', () => {
  test('EV-1: TL-002 is MAPPED; v3.0.0 records SCORED on the millions unit', () => {
    const r = row('TL-002');
    assert.equal(r.requirement, 'REQUIRED');
    assert.equal(r.status, 'MAPPED');
    assert.deepEqual(
      r.laterVersions?.map((entry) => [entry.engineVersion, entry.disposition]),
      [['3.0.0', 'SCORED']],
    );
    // The v3.0.0 unit is millions of subscribers; the certified v1 contract stays frozen.
    assert.deepEqual(v3Calibration.bandScores['TL-002'], [
      ['lt', 100, 40],
      ['range', 100, 200, 60],
      ['range', 200, 350, 75],
      ['gte', 350, 90],
    ]);
    assert.equal(v3.band('TL-002', 150), 60, '150 million scores 60 under the v3 unit');
  });

  test('PA-B4-QUAL-01: TL-005 is DERIVED; the 51-A ladder under PA-B4-CAL-051 is pinned at every boundary', () => {
    const r = row('TL-005');
    assert.equal(r.requirement, 'REQUIRED');
    assert.equal(r.status, 'DERIVED');
    assert.equal(r.source.kind, 'DERIVATION');
    assert.deepEqual(
      r.laterVersions?.map((entry) => [entry.engineVersion, entry.disposition, entry.authority]),
      [['2.0.0', 'SCORED', 'PA-B4-CAL-051 (PA-B4-QUAL-01)']],
    );
    assert.deepEqual(v2Calibration.bandScores['TL-005'], [
      ['lt', 2.0, 90],
      ['range', 2.0, 3.5, 75],
      ['range', 3.5, 5.5, 55],
      ['gte', 5.5, 30],
    ]);
    for (const [value, band] of [
      [1.9, 90],
      [2.0, 75],
      [3.5, 55],
      [5.49, 55],
      [5.5, 30],
    ] as const) {
      assert.equal(v3.band('TL-005', value), band, `TL-005=${value}`);
    }
    assert.throws(() => v3.score({ ...BASE, 'TL-005': -1 }), /invalid-negative-debt-ebitda/);
  });

  test('TL-007 is DECLARED_UNUSED after the Batch-6 cut-over, with the v3.0.0 DECOMMISSIONED ruling on file', () => {
    const r = row('TL-007');
    // The cut-over (2026-12-24) flipped the requirement; the status field and the frozen v1
    // contract stay byte-identical for historical reproducibility.
    assert.equal(r.requirement, 'DECLARED_UNUSED');
    assert.equal(r.status, 'UNMAPPED');
    assert.deepEqual(
      r.laterVersions?.map((entry) => [entry.engineVersion, entry.disposition]),
      [['3.0.0', 'DECOMMISSIONED']],
    );
    for (const file of r.laterVersions![0]!.evidence) {
      assert.ok(file.length > 0, 'the ruling must cite evidence files');
    }
    // v3.0.0 removed the field: no band family, no score read, no authorised NA.
    assert.equal(v3Calibration.bandScores['TL-007'], undefined);
    const without = v3.score(BASE);
    for (const tl007 of [0, 28, 999]) {
      assert.deepEqual(v3.score({ ...BASE, 'TL-007': tl007 }), without, `TL-007=${tl007}`);
    }
    assert.throws(() => v3.band('TL-007', 28), /unknown metric band: TL-007/);
    assert.throws(() => v3.score(BASE, { notApplicableFields: ['TL-007'] }), /unauthorized-na-field/);
    // The certified v1.0.0 contract still declares and scores the family — historical reproducibility.
    assert.ok(v1Calibration.bandScores['TL-007'], 'the frozen v1 ladder keeps its TL-007 family');
  });
});

/* ======================================================= certified v1.0.0 execution === */

describe('IES-016 acceptance — certified v1.0.0 engine replay', () => {
  const V1_INPUT: Record<string, unknown> = {
    'TL-001': 72,
    'TL-002': 4500,
    'TL-003': 15.2,
    'TL-004': 38,
    'TL-005': 8.5,
    'TL-006': 12,
    'TL-007': 28,
    'TL-008': 4.2,
  };

  function executeV1(inputs: Record<string, unknown>) {
    const clock = createClock('fixed');
    const id = createIdProvider('deterministic');
    const evidence = new EvidencePipeline(clock);
    const container = new Container({ clock, idProvider: id, evidenceService: evidence });
    const plugins = new PluginLoader(container);
    const snap = new SnapshotService(clock, id);
    const store = new SnapshotStore();
    const replay = new ReplayService(store);
    const runtime = new RuntimeCoordinator(container, plugins, snap, store, replay);
    container.register('runtimeCoordinator', runtime);
    plugins.load(new TelecomEngine());
    plugins.initialize(TELECOM_ENGINE_ID);
    return runtime.execute(TELECOM_ENGINE_ID, { requestId: 'tl-acc', inputs: inputs as never });
  }

  test('the program-v1.1 replay baseline reproduces byte-for-byte: composite 68.4 / Accumulate', () => {
    const { result } = executeV1(V1_INPUT);
    assert.equal(result.state, 'COMPLETED', String((result as { reason?: string }).reason ?? ''));
    approx((result.metadata as { composite: number }).composite, 68.4, 'v1 replay composite');
    assert.equal((result.metadata as { verdict: string }).verdict, 'Accumulate');
  });

  test('v1.0.0 still reads TL-007 — moving it moves the composite (the legacy contract is live)', () => {
    // 28 and 30 sit in the same frozen band (25–35 → 68.4); 40 crosses into ≥35 → 90.
    const sameBand = executeV1({ ...V1_INPUT, 'TL-007': 30 });
    assert.equal(sameBand.result.state, 'COMPLETED');
    approx((sameBand.result.metadata as { composite: number }).composite, 68.4, 'TL-007=30 stays in the 25–35 band');

    const moved = executeV1({ ...V1_INPUT, 'TL-007': 40 });
    assert.equal(moved.result.state, 'COMPLETED');
    assert.notEqual((moved.result.metadata as { composite: number }).composite, 68.4, 'a TL-007 band change must move the v1 composite while the row stays live');
  });
});

/* ========================================================== AMBER-row regression guard === */

test('IES-016 AMBER guard — the five AMBER rows keep their exact registry contract', () => {
  // TL-001 / TL-003 / TL-004 / TL-006 / TL-008 (gap note §3). Any W11 change to a
  // requirement, status or source on these rows must fail here first.
  const contract = Object.fromEntries(
    ['TL-001', 'TL-003', 'TL-004', 'TL-006', 'TL-008'].map((name) => {
      const r = row(name);
      return [name, `${r.requirement}/${r.status}/${JSON.stringify(r.source)}`];
    }),
  );
  assert.deepEqual(contract, {
    'TL-001': 'REQUIRED/MAPPED/{"kind":"OPERATING_METRIC","metricId":"TL_ARPU"}',
    'TL-003': 'REQUIRED/DERIVED/{"kind":"DERIVATION","derivationId":"REVENUE_GROWTH_YOY_PCT"}',
    'TL-004': 'REQUIRED/DERIVED/{"kind":"DERIVATION","derivationId":"EBITDA_MARGIN_PCT"}',
    'TL-006': 'REQUIRED/DERIVED/{"kind":"DERIVATION","derivationId":"TELECOM_FCF_YIELD_MCAP_PCT"}',
    'TL-008': 'REQUIRED/DERIVED/{"kind":"DERIVATION","derivationId":"CAPEX_TO_REVENUE_PCT"}',
  });
});
