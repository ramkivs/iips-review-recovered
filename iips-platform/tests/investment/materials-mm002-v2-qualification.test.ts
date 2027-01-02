/**
 * Materials `MM-002` under the `v2.0.0` qualification profile (D2; PA 059, `PA-B4-CAL-059`,
 * `PA-B4-NA-10`): the governed subsegment picks its own `*_PRODUCTION_KT` metric, consolidated annual kt
 * only, and `diversified` is NOT_APPLICABLE. The frozen `v1.0.0` row stays `CONFLICT`.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import type { MetricId } from '../../src/investment/contracts/operatingMetrics';
import type { NormalizedPeriod } from '../../src/investment/fundamentals/types';
import {
  getEngineProfile,
  getEngineProfileV2,
  qualifyIssuerToEngines,
  TRACKED_ENGINE_PROFILES_V2,
  type FieldQualification,
  type IssuerEngineQualificationReport,
  type QualificationPolicy,
} from '../../src/investment/qualification';
import { prepareEngineExecution } from '../../src/investment/execution';
import { loadMaterialsCalibrationV2 } from '../../src/sector-engines/materials/calibration/MaterialsCalibrationV2';
import { AS_OF, FY25, FY26, dataset, filed, issuer, metricRecord, period, type MetricSpec } from './w10Fixtures';

const ISSUER_ID = 'IN:CIN:L27100MH2001PLC000002';
const END = FY26.periodEnd;
const Q1_END = '2026-06-30';

const METRIC_FOR: Readonly<Record<string, MetricId>> = {
  steel: 'MM_STEEL_PRODUCTION_KT',
  cement: 'MM_CEMENT_PRODUCTION_KT',
  aluminium: 'MM_ALUMINIUM_PRODUCTION_KT',
};

function annual(fiscal: typeof FY26, scope: 'CONSOLIDATED' | 'STANDALONE' = 'CONSOLIDATED'): NormalizedPeriod {
  return period({
    issuerId: ISSUER_ID,
    fiscal,
    scope,
    values: { REVENUE_FROM_OPERATIONS: filed(50_000, fiscal.periodEnd) },
  });
}

/** First quarter of FY27: filed after FY26, so it is the freshest period unless an annual end is pinned. */
function quarter(): NormalizedPeriod {
  const base = annual(FY26);
  return {
    ...base,
    period: { ...base.period, fiscalYear: 2027, periodType: 'QUARTER', periodStart: '2026-04-01', periodEnd: Q1_END },
    filedAt: '2026-08-10',
    filingRef: 'FIL-MM002-TEST-Q1FY27',
    values: { REVENUE_FROM_OPERATIONS: filed(13_000, Q1_END) },
  };
}

function kt(metricId: MetricId, value: number, overrides: Partial<MetricSpec> = {}) {
  return metricRecord({ issuerId: ISSUER_ID, metricId, value, periodEnd: END, unit: 'COUNT', ...overrides });
}

interface Case {
  readonly subSegment: string | null;
  readonly metrics?: readonly ReturnType<typeof kt>[];
  readonly periods?: readonly NormalizedPeriod[];
  readonly periodEnd?: string;
  readonly policy?: Partial<QualificationPolicy>;
}

function content(spec: Case) {
  return dataset({
    datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V5',
    issuers: [issuer({ issuerId: ISSUER_ID, legalName: 'Materials Test Ltd', sector: 'Materials', subSegment: spec.subSegment })],
    periods: spec.periods ?? [annual(FY26), annual(FY25)],
    operatingMetrics: spec.metrics ?? [],
  });
}

function qualify(spec: Case, profiles = TRACKED_ENGINE_PROFILES_V2) {
  return qualifyIssuerToEngines({
    content: content(spec),
    issuerId: ISSUER_ID,
    asOf: AS_OF,
    engineIds: ['sector.materials'],
    profiles,
    ...(spec.periodEnd === undefined ? {} : { periodEnd: spec.periodEnd }),
    ...(spec.policy === undefined ? {} : { policy: spec.policy }),
  });
}

function fieldIn(report: IssuerEngineQualificationReport, name: string): FieldQualification {
  return report.engines[0]!.fields.find((candidate) => candidate.field === name)!;
}

function mm002(spec: Case): FieldQualification {
  return fieldIn(qualify(spec), 'MM-002');
}

function assertRefused(field: FieldQualification, outcome: string, code: string): void {
  assert.equal(field.outcome, outcome, field.note);
  assert.deepEqual([...field.codes], [code], field.note);
  assert.equal(field.value, null);
}

describe('Materials MM-002 — v2.0.0 subsegment-keyed mapping', () => {
  test('the v2 profile maps MM-002 by subsegment over exactly the subsegments the v2 calibration bands', () => {
    const profile = getEngineProfileV2('sector.materials')!;
    assert.equal(profile.engineVersion, '2.0.0');
    assert.equal(profile.calibrationVersion, 'materials-metals-calibration-2.0.0');
    assert.equal(profile.ies, 'IES-020');

    const row = profile.fields.find((field) => field.field === 'MM-002')!;
    assert.equal(row.status, 'MAPPED');
    assert.deepEqual(row.source, { kind: 'SUBSECTOR_OPERATING_METRIC', metricBySubsector: METRIC_FOR });
    assert.deepEqual(
      Object.keys(METRIC_FOR).sort(),
      Object.keys(loadMaterialsCalibrationV2().bandScoresBySubsegment['MM-002']!).sort(),
    );
  });

  test('PA-B4-QUAL-01 (2026-12-24): the v1.0.0 profile promotes MM-002 to MAPPED and resolves the governed kt record', () => {
    const v1 = getEngineProfile('sector.materials')!;
    const v2 = getEngineProfileV2('sector.materials')!;
    assert.equal(v1.engineVersion, '1.0.0');
    assert.equal(v1.fields.find((field) => field.field === 'MM-002')!.status, 'MAPPED');
    // Same declared inputs in the same order; MM-002's PA-B4-NA-10 applicability stays v2-only.
    assert.deepEqual(v2.fields.map((field) => field.field), v1.fields.map((field) => field.field));
    for (const field of v1.fields.filter((candidate) => candidate.field !== 'MM-002')) {
      const other = v2.fields.find((candidate) => candidate.field === field.field)!;
      assert.equal(other.status, field.status, field.field);
      assert.deepEqual(other.source, field.source, field.field);
    }

    const report = qualify({ subSegment: 'steel', metrics: [kt('MM_STEEL_PRODUCTION_KT', 6_000)] }, [v1]);
    const steel = fieldIn(report, 'MM-002');
    assert.equal(steel.outcome, 'RESOLVED', steel.note);
    assert.equal(steel.value, 6_000);

    // Fail-closed on v1.0.0: a diversified issuer has no single-commodity metric — PA-B4-NA-10's
    // NOT_APPLICABLE renormalisation is v2.0.0-only, so the v1 selector stays unresolved.
    const diversified = qualify({ subSegment: 'diversified', metrics: [kt('MM_STEEL_PRODUCTION_KT', 6_000)] }, [v1]);
    assertRefused(fieldIn(diversified, 'MM-002'), 'SELECTOR_UNRESOLVED', 'FIELD_SELECTOR_UNRESOLVED');
  });

  for (const [subSegment, value] of [['steel', 18_500], ['cement', 24_000], ['aluminium', 1_350]] as const) {
    test(`${subSegment} resolves its own metric and never another commodity's`, () => {
      const metrics = Object.entries(METRIC_FOR).map(([commodity, metricId]) =>
        kt(metricId, commodity === subSegment ? value : 999),
      );
      const field = mm002({ subSegment, metrics });
      assert.equal(field.outcome, 'RESOLVED', field.note);
      assert.equal(field.value, value);
      assert.equal(field.unit, 'COUNT');
      assert.equal(field.evidence?.source?.ref, `W10-TEST:${METRIC_FOR[subSegment]}:${END}`);

      const others = metrics.filter((record) => record.metricId !== METRIC_FOR[subSegment]);
      assertRefused(mm002({ subSegment, metrics: others }), 'MISSING', 'FIELD_METRIC_ABSENT');
    });
  }

  test('diversified is NOT_APPLICABLE, even when a commodity volume is on record', () => {
    for (const metrics of [[], [kt('MM_STEEL_PRODUCTION_KT', 6_000)]]) {
      assertRefused(mm002({ subSegment: 'diversified', metrics }), 'NOT_APPLICABLE', 'FIELD_SUBSECTOR_NOT_APPLICABLE');
    }
  });

  test('a standalone record, or a standalone qualification, is refused', () => {
    assertRefused(
      mm002({ subSegment: 'steel', metrics: [kt('MM_STEEL_PRODUCTION_KT', 6_000, { scope: 'STANDALONE' })] }),
      'SCOPE_MISMATCH',
      'FIELD_SCOPE_MISMATCH',
    );
    assertRefused(
      mm002({
        subSegment: 'steel',
        periods: [annual(FY26, 'STANDALONE')],
        metrics: [kt('MM_STEEL_PRODUCTION_KT', 6_000, { scope: 'STANDALONE' })],
        policy: { requiredStatementScope: 'STANDALONE' },
      }),
      'SCOPE_MISMATCH',
      'FIELD_SCOPE_MISMATCH',
    );
  });

  test('a quarter-end record is not substituted for the annual figure', () => {
    assertRefused(
      mm002({ subSegment: 'steel', metrics: [kt('MM_STEEL_PRODUCTION_KT', 1_600, { periodEnd: '2025-12-31' })] }),
      'PERIOD_MISMATCH',
      'FIELD_PERIOD_MISMATCH',
    );
  });

  test('a quarterly headline resolves the annual figure; pinning the quarter still refuses', () => {
    const spec: Case = {
      subSegment: 'steel',
      periods: [quarter(), annual(FY26), annual(FY25)],
      metrics: [kt('MM_STEEL_PRODUCTION_KT', 6_000), kt('MM_STEEL_PRODUCTION_KT', 1_600, { periodEnd: Q1_END, observedAt: '2026-08-10' })],
    };
    assert.equal(qualify(spec).periodEnd, Q1_END);

    // Variant B (2027-01-02): the annual-anchored subsector metric resolves on the filed annual
    // behind the quarter headline — 6,000 (annual), not the quarter's 1,600.
    const headline = mm002(spec);
    assert.equal(headline.outcome, 'RESOLVED', headline.note);
    assert.equal(headline.value, 6_000);

    const pinned = mm002({ ...spec, periodEnd: END });
    assert.equal(pinned.outcome, 'RESOLVED', pinned.note);
    assert.equal(pinned.value, 6_000);

    // An explicit quarter pin keeps legacy semantics: refused, never read as a quarter figure.
    assertRefused(mm002({ ...spec, periodEnd: Q1_END }), 'PERIOD_MISMATCH', 'FIELD_PERIOD_MISMATCH');
  });

  test('a unit other than COUNT is refused', () => {
    for (const unit of ['RATIO', 'INR_CRORE', 'INDEX'] as const) {
      assertRefused(
        mm002({ subSegment: 'cement', metrics: [kt('MM_CEMENT_PRODUCTION_KT', 24_000, { unit })] }),
        'INVALID',
        'FIELD_UNIT_MISMATCH',
      );
    }
  });

  test('an unknown or absent subsegment is refused', () => {
    for (const subSegment of ['zinc', 'iron-ore', null]) {
      assertRefused(
        mm002({ subSegment, metrics: [kt('MM_STEEL_PRODUCTION_KT', 6_000)] }),
        'SELECTOR_UNRESOLVED',
        'FIELD_SELECTOR_UNRESOLVED',
      );
    }
  });

  test('the profile still cannot qualify or execute: MM-007 is removal-dispositioned, MM-002 stays CONFLICT', () => {
    const spec: Case = { subSegment: 'steel', metrics: [kt('MM_STEEL_PRODUCTION_KT', 6_000)] };
    const report = qualify(spec);
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
    // PA-PH-A-19 Option B cut-over (2026-12-24): MM-007 is DECLARED_UNUSED — evaluated as
    // NOT_EVALUATED with no codes, so it can no longer block; MM-002 (Batch 3, frozen) still refuses.
    const mm007 = fieldIn(report, 'MM-007');
    assert.equal(mm007.outcome, 'NOT_EVALUATED', mm007.note);
    assert.deepEqual([...mm007.codes], [], mm007.note);
    assert.equal(mm007.value, null);

    const prepared = prepareEngineExecution({
      content: content(spec),
      issuerId: ISSUER_ID,
      asOf: AS_OF,
      engineId: 'sector.materials',
      profiles: TRACKED_ENGINE_PROFILES_V2,
    });
    assert.equal(prepared.kind, 'REFUSED');
  });
});
