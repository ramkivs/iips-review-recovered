/**
 * PA 046 Option A (operator ruling 2026-12-22, W10-62): the technology `grossMargin` input carries a
 * metric-scoped METRIC_ABSENT applicability rule. An Ind AS Schedule III by-nature filer that
 * discloses neither grossProfit nor COST_OF_REVENUE/COST_OF_SERVICES has no governed
 * TM_GROSS_MARGIN_PCT record, so the field is explicitly NOT_APPLICABLE with
 * FIELD_METRIC_NOT_REPORTED — never a zero, never an approximated COGS, never a value substitution —
 * while every disclosed value resolves through the normal single-metric path with the PERCENT unit,
 * provenance, range and point-in-time guards unchanged, and every non-absence refusal keeps its own
 * code instead of being relabelled NA.
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {qualifyIssuerToEngines} from '../../src/investment/qualification';
import {AS_OF, FY26, dataset, issuer, metricRecord, period, fieldOf} from './w10Fixtures';
import type {MetricUnit, OperatingMetricRecord} from '../../src/investment/contracts/operatingMetrics';

const ISSUER = 'IN:TEST:PA046-TECH-01';

function request(metrics: readonly OperatingMetricRecord[]) {
  return qualifyIssuerToEngines({
    content: dataset({
      issuers: [issuer({ issuerId: ISSUER, legalName: 'PA 046 test filer', sector: 'Technology', subSegment: 'it-services' })],
      periods: [period({ issuerId: ISSUER, fiscal: FY26, values: {} })],
      operatingMetrics: metrics,
      datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V5',
    }),
    issuerId: ISSUER,
    asOf: AS_OF,
    engineIds: ['sector.technology'],
    policy: { allowClosingBalanceRatioDerivations: true },
  });
}

const grossMarginOf = (r: ReturnType<typeof request>) => fieldOf(r, 'sector.technology', 'grossMargin');

test('PA 046 Option A: an absent TM_GROSS_MARGIN_PCT is explicitly NOT_APPLICABLE, never derived', () => {
  const f = grossMarginOf(request([]));
  assert.equal(f.outcome, 'NOT_APPLICABLE');
  assert.deepEqual([...f.codes], ['FIELD_METRIC_NOT_REPORTED']);
  assert.equal(f.value, null);
  assert.equal(f.unit, null);
});

test('PA 046 Option A: a disclosed gross margin resolves with its PERCENT unit and no codes', () => {
  const f = grossMarginOf(
    request([metricRecord({ issuerId: ISSUER, metricId: 'TM_GROSS_MARGIN_PCT', value: 30.18, periodEnd: FY26.periodEnd })]),
  );
  assert.equal(f.outcome, 'RESOLVED');
  assert.equal(f.value, 30.18);
  assert.equal(f.unit, 'PERCENT');
  assert.deepEqual([...f.codes], []);
});

test('PA 046 Option A: a post-dated disclosed value refuses INVALID — absence never masks a future record', () => {
  const f = grossMarginOf(
    request([
      metricRecord({
        issuerId: ISSUER,
        metricId: 'TM_GROSS_MARGIN_PCT',
        value: 30.18,
        periodEnd: FY26.periodEnd,
        observedAt: '2026-12-22',
      }),
    ]),
  );
  assert.notEqual(f.outcome, 'NOT_APPLICABLE');
  assert.notEqual(f.outcome, 'RESOLVED');
  assert.equal(f.value, null);
  assert.ok(f.codes.every((c) => !c.startsWith('FIELD_DERIV')), f.codes.join(','));
});

test('PA 046 Option A: an out-of-range disclosed value refuses — the range guard stays active when disclosed', () => {
  const f = grossMarginOf(
    request([metricRecord({ issuerId: ISSUER, metricId: 'TM_GROSS_MARGIN_PCT', value: 500, periodEnd: FY26.periodEnd })]),
  );
  assert.notEqual(f.outcome, 'NOT_APPLICABLE');
  assert.notEqual(f.outcome, 'RESOLVED');
  assert.equal(f.value, null);
  assert.ok(f.codes.every((c) => !c.startsWith('FIELD_DERIV')), f.codes.join(','));
});

test('PA 046 Option A: a wrong-unit disclosed value refuses — the unit guard stays active when disclosed', () => {
  const f = grossMarginOf(
    request([
      metricRecord({
        issuerId: ISSUER,
        metricId: 'TM_GROSS_MARGIN_PCT',
        value: 30.18,
        periodEnd: FY26.periodEnd,
        unit: 'NUMBER' as MetricUnit,
      }),
    ]),
  );
  assert.notEqual(f.outcome, 'NOT_APPLICABLE');
  assert.notEqual(f.outcome, 'RESOLVED');
  assert.equal(f.value, null);
  assert.ok(f.codes.every((c) => !c.startsWith('FIELD_DERIV')), f.codes.join(','));
});

test('PA 046 Option A: a metric present at another period only still falls through with its own period code', () => {
  const f = grossMarginOf(
    request([metricRecord({ issuerId: ISSUER, metricId: 'TM_GROSS_MARGIN_PCT', value: 30.18, periodEnd: '2025-03-31' })]),
  );
  // atPeriod misses the FY26 target, but a record exists somewhere — the probe must not relabel a
  // period mismatch as disclosed-absence NA; the normal dispatch keeps its single code.
  assert.notEqual(f.outcome, 'NOT_APPLICABLE');
  assert.equal(f.value, null);
  assert.ok(f.codes.every((c) => !c.startsWith('FIELD_DERIV')), f.codes.join(','));
});
