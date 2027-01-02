/**
 * Auto `AU-002` under the `v2.0.0` qualification profile (`PA-W11-SCORE-09`, D3): an annual, consolidated
 * AU_CAPACITY_UTILISATION record resolves for either segment. The frozen `v1.0.0` row stays `CONFLICT`.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import type { NormalizedPeriod } from '../../src/investment/fundamentals/types';
import {
  getEngineProfile,
  getEngineProfileV2,
  qualifyIssuerToEngines,
  TRACKED_ENGINE_PROFILES_V2,
  type FieldQualification,
  type QualificationPolicy,
} from '../../src/investment/qualification';
import { AS_OF, FY25, FY26, dataset, filed, issuer, metricRecord, period, type MetricSpec } from './w10Fixtures';

const ISSUER_ID = 'IN:EQISIN:IN0000000304';
const END = FY26.periodEnd;
const Q1_END = '2026-06-30';

function annual(fiscal: typeof FY26, scope: 'CONSOLIDATED' | 'STANDALONE' = 'CONSOLIDATED'): NormalizedPeriod {
  return period({ issuerId: ISSUER_ID, fiscal, scope, values: { REVENUE_FROM_OPERATIONS: filed(50_000, fiscal.periodEnd) } });
}

/** First quarter of FY27: filed after FY26, so it is the freshest period unless an annual end is pinned. */
function quarter(): NormalizedPeriod {
  const base = annual(FY26);
  return {
    ...base,
    period: { ...base.period, fiscalYear: 2027, periodType: 'QUARTER', periodStart: '2026-04-01', periodEnd: Q1_END },
    filedAt: '2026-08-10',
    filingRef: 'FIL-AU002-TEST-Q1FY27',
    values: { REVENUE_FROM_OPERATIONS: filed(13_000, Q1_END) },
  };
}

const utilisation = (value: number, overrides: Partial<MetricSpec> = {}) =>
  metricRecord({ issuerId: ISSUER_ID, metricId: 'AU_CAPACITY_UTILISATION', value, periodEnd: END, ...overrides });

interface Case {
  readonly subSegment?: string | null;
  readonly metrics?: readonly ReturnType<typeof utilisation>[];
  readonly periods?: readonly NormalizedPeriod[];
  readonly periodEnd?: string;
  readonly policy?: Partial<QualificationPolicy>;
}

function fieldFor(spec: Case, name = 'AU-002', profiles = TRACKED_ENGINE_PROFILES_V2): FieldQualification {
  const report = qualifyIssuerToEngines({
    content: dataset({
      datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V5',
      issuers: [issuer({ issuerId: ISSUER_ID, legalName: 'Auto Test Ltd', sector: 'Auto', subSegment: spec.subSegment === undefined ? 'oem' : spec.subSegment })],
      periods: spec.periods ?? [annual(FY26), annual(FY25)],
      operatingMetrics: spec.metrics ?? [utilisation(78)],
    }),
    issuerId: ISSUER_ID,
    asOf: AS_OF,
    engineIds: ['sector.auto'],
    profiles,
    ...(spec.periodEnd === undefined ? {} : { periodEnd: spec.periodEnd }),
    ...(spec.policy === undefined ? {} : { policy: spec.policy }),
  });
  return report.engines[0]!.fields.find((candidate) => candidate.field === name)!;
}

function assertRefused(field: FieldQualification, outcome: string, code: string): void {
  assert.equal(field.outcome, outcome, field.note);
  assert.deepEqual([...field.codes], [code], field.note);
  assert.equal(field.value, null);
}

describe('Auto AU-002 — v2.0.0 mapping', () => {
  test('AU-002 is the only row that differs from the v1.0.0 profile', () => {
    const v1 = getEngineProfile('sector.auto')!;
    const v2 = getEngineProfileV2('sector.auto')!;
    assert.equal(v2.engineVersion, '2.0.0');
    assert.equal(v2.calibrationVersion, 'automobile-calibration-2.0.0');
    assert.deepEqual(v2.fields.map((field) => field.field), v1.fields.map((field) => field.field));
    const changed = v2.fields.filter((field, i) => field.status !== v1.fields[i]!.status || JSON.stringify(field.source) !== JSON.stringify(v1.fields[i]!.source));
    assert.deepEqual(changed.map((field) => [field.field, field.status]), [['AU-002', 'MAPPED']]);
  });

  test('PA-B4-QUAL-01 (2026-12-24): the v1.0.0 profile promotes AU-002 to MAPPED and resolves the canonical metric', () => {
    const v1 = getEngineProfile('sector.auto')!;
    const row = v1.fields.find((field) => field.field === 'AU-002')!;
    assert.equal(row.status, 'MAPPED');
    assert.equal(row.source.kind, 'OPERATING_METRIC');
    // The certified v1.0.0 bands stay frozen engine-side; only the registry-layer source is authorised.
    const field = fieldFor({}, 'AU-002', [v1]);
    assert.equal(field.outcome, 'RESOLVED', field.note);
    assert.equal(field.unit, 'PERCENT');
  });

  test('a consolidated annual figure resolves for either segment', () => {
    for (const subSegment of ['oem', 'supplier', 'auto-component']) {
      const field = fieldFor({ subSegment });
      assert.deepEqual([field.outcome, field.value, field.unit], ['RESOLVED', 78, 'PERCENT'], field.note);
    }
  });

  test('absent, out-of-range, standalone, wrong-period and wrong-unit figures are refused', () => {
    assertRefused(fieldFor({ metrics: [] }), 'MISSING', 'FIELD_METRIC_ABSENT');
    assertRefused(fieldFor({ metrics: [utilisation(103.07)] }), 'INVALID', 'FIELD_OUT_OF_RANGE');
    assertRefused(fieldFor({ metrics: [utilisation(78, { scope: 'STANDALONE' })] }), 'SCOPE_MISMATCH', 'FIELD_SCOPE_MISMATCH');
    assertRefused(fieldFor({ metrics: [utilisation(78, { periodEnd: FY25.periodEnd })] }), 'PERIOD_MISMATCH', 'FIELD_PERIOD_MISMATCH');
    assertRefused(fieldFor({ metrics: [utilisation(0.78, { unit: 'RATIO' })] }), 'INVALID', 'FIELD_UNIT_MISMATCH');
  });

  test('a standalone qualification and an unknown segment are refused', () => {
    assertRefused(
      fieldFor({
        periods: [annual(FY26, 'STANDALONE')],
        metrics: [utilisation(78, { scope: 'STANDALONE' })],
        policy: { requiredStatementScope: 'STANDALONE' },
      }),
      'SCOPE_MISMATCH',
      'FIELD_SCOPE_MISMATCH',
    );
    for (const subSegment of ['tyres', null]) {
      assertRefused(fieldFor({ subSegment }), 'SELECTOR_UNRESOLVED', 'FIELD_SELECTOR_UNRESOLVED');
    }
  });

  test('a quarterly headline resolves the annual figure; pinning the quarter still refuses', () => {
    const spec: Case = {
      periods: [quarter(), annual(FY26), annual(FY25)],
      metrics: [utilisation(78), utilisation(91, { periodEnd: Q1_END, observedAt: '2026-08-10' })],
    };
    // Variant B (2027-01-02): the subsector metric is an annual figure, so it resolves against
    // the latest filed annual behind the quarter headline — the annual value, never the quarter's.
    const headline = fieldFor(spec);
    assert.equal(headline.outcome, 'RESOLVED', headline.note);
    assert.equal(headline.value, 78);
    assert.equal(fieldFor({ ...spec, periodEnd: END }).value, 78);
    // An explicit quarter pin keeps legacy semantics: the annual figure is never read as a quarter's.
    assertRefused(fieldFor({ ...spec, periodEnd: Q1_END }), 'PERIOD_MISMATCH', 'FIELD_PERIOD_MISMATCH');
  });

  test('the profile no longer qualifies on AU-007: the Batch-6 removal leaves it NOT_EVALUATED', () => {
    // PA-PH-A-18 cut-over (2026-12-24): AU-007 is DECLARED_UNUSED, so the resolver short-circuits to
    // NOT_EVALUATED with no codes — non-blocking, no source is demanded, and the v2.0.0 profile's
    // remaining rows decide qualification.
    const field = fieldFor({}, 'AU-007');
    assert.equal(field.outcome, 'NOT_EVALUATED', field.note);
    assert.deepEqual([...field.codes], [], field.note);
    assert.equal(field.value, null);
  });
});
