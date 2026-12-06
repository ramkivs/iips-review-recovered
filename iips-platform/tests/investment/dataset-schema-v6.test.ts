/**
 * Phase A / `G-1` + `G-2b` + `G-2a` — dataset schema V6, its anti-smuggling guards, and the three
 * derivations the PA's `D-1`…`D-9` rulings authorized (`PA-PH-A-09`, `-11`, `-16`).
 *
 * V6 is strictly additive over V5 and **opt-in**: `CURRENT_DATASET_SCHEMA` stays V5, so no existing
 * dataset changes meaning. What V6 adds is exactly four closed line items, none of which may be read
 * from a V1–V5 dataset:
 *   - IN_ORDER_INTAKE (PNL / DURATION / INR)                 — PA-PH-A-11 order intake
 *   - CONTRACT_ASSETS_UNBILLED (BS / INSTANT / INR)          — PA-PH-A-16 project risk exposure
 *   - OCF_BEFORE_WORKING_CAPITAL (CF / DURATION / INR)       — PA-PH-A-09 funds from operations
 *   - LEASE_PRINCIPAL_PAID (CF / DURATION / INR)             — PA-PH-A-04 telecom FCF lease principal
 *
 * Eight V6-gated metrics are registered alongside them. No scoring band is asserted anywhere in this
 * file: `D-9` allows evidence-first field mapping only, and every unapproved band set stays `null`.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  CURRENT_DATASET_SCHEMA,
  ITEMS_INTRODUCED_BY_V6,
  LINE_ITEM_IDS,
  LINE_ITEMS,
  NIL_BOUND_DATASET_SCHEMA,
  SUPPORTED_DATASET_SCHEMAS,
  V5_DATASET_SCHEMA,
  V6_DATASET_SCHEMA,
  assertSupportedDatasetSchema,
  itemsPermittedBy,
  requiresBoundNil,
  smuggleProbeV6,
} from '../../src/investment/contracts/lineItems';
import { NIL_BINDING_CLASS_OF } from '../../src/investment/contracts/nilBinding';
import {
  METRICS_INTRODUCED_BY_V6,
  METRIC_IDS,
  metricsPermittedBy,
} from '../../src/investment/contracts/operatingMetrics';
import { parseOperatingMetricsCsv, parsePeriodCsv } from '../../src/investment/ingestion/builder';
import { qualifyIssuerToEngines } from '../../src/investment/qualification';
import { AS_OF, FILING, FY25, FY26, fieldOf, filed, issuer, period, tradingPeriodValues } from './w10Fixtures';
import type { DatasetContent, NormalizedPeriod } from '../../src/investment/fundamentals/types';

const V1 = 'IIPS_INVESTMENT_FUNDAMENTALS_V1' as const;
const V2 = 'IIPS_INVESTMENT_FUNDAMENTALS_V2' as const;
const V3 = 'IIPS_INVESTMENT_FUNDAMENTALS_V3' as const;
const V4 = 'IIPS_INVESTMENT_FUNDAMENTALS_V4' as const;
const V5 = V5_DATASET_SCHEMA;
const V6 = V6_DATASET_SCHEMA;

const INDUSTRIALS = 'IN:EQISIN:IN0000000161';
const UTILITIES = 'IN:EQISIN:IN0000000162';

const PERIOD_METADATA =
  'issuer_id,period_type,fiscal_year,period_start,period_end,statement_scope,taxonomy,basis,filing_ref,filed_at,source_scale';
const PERIOD_ROW = `${INDUSTRIALS},ANNUAL,2026,${FY26.periodStart},${FY26.periodEnd},CONSOLIDATED,INDAS,AS_FILED,FIL-V6-FY26,2026-05-16,CRORE`;

function periodCsv(columns: readonly string[], values: readonly string[]): string {
  return (
    `${PERIOD_METADATA}${columns.map((column) => `,${column}`).join('')}\n` +
    `${PERIOD_ROW}${values.map((value) => `,${value}`).join('')}\n`
  );
}

/** Two consecutive annual periods: the extra V6 values are declared for the current year only. */
function v6Periods(extra: Record<string, number>, priorExtra: Record<string, number> = {}): readonly NormalizedPeriod[] {
  const current = tradingPeriodValues({
    fiscal: FY26,
    revenue: 1_000,
    ebitda: 170,
    netProfit: 90,
    grossDebt: { shortTerm: 100, currentMaturities: 20, longTerm: 300, leases: 30 },
    capex: 60,
  });
  const prior = tradingPeriodValues({
    fiscal: FY25,
    revenue: 900,
    ebitda: 150,
    netProfit: 80,
    grossDebt: { shortTerm: 90, currentMaturities: 18, longTerm: 280, leases: 28 },
    capex: 55,
  });
  const withExtras = (base: Record<string, unknown>, extras: Record<string, number>, end: string): Record<string, unknown> => ({
    ...base,
    ...Object.fromEntries(Object.entries(extras).map(([item, value]) => [item, filed(value, end)])),
  });
  return [
    period({ issuerId: INDUSTRIALS, fiscal: FY26, values: withExtras(current.values, extra, FY26.periodEnd) as never, derived: current.derived }),
    period({ issuerId: INDUSTRIALS, fiscal: FY25, values: withExtras(prior.values, priorExtra, FY25.periodEnd) as never, derived: prior.derived }),
  ];
}

describe('V6 — opt-in schema, closed additions, and V1–V5 backward preservation', () => {
  test('V6 is supported but NOT current; V5 remains the schema every existing dataset keeps', () => {
    assert.equal(V6, 'IIPS_INVESTMENT_FUNDAMENTALS_V6');
    assert.equal(V5, 'IIPS_INVESTMENT_FUNDAMENTALS_V5');
    assert.equal(CURRENT_DATASET_SCHEMA, V5);
    assert.equal(NIL_BOUND_DATASET_SCHEMA, V3);
    assert.deepEqual(SUPPORTED_DATASET_SCHEMAS, [V1, V2, V3, V4, V5, V6]);
    assert.equal(assertSupportedDatasetSchema(V6), V6);
    assert.equal(requiresBoundNil(V6), true);
  });

  test('V6 adds exactly the four ruled line items with their unit/duration/nil bindings', () => {
    assert.deepEqual(ITEMS_INTRODUCED_BY_V6, [
      'LEASE_PRINCIPAL_PAID',
      'OCF_BEFORE_WORKING_CAPITAL',
      'IN_ORDER_INTAKE',
      'CONTRACT_ASSETS_UNBILLED',
    ]);
    assert.equal(LINE_ITEM_IDS.length, 61);
    assert.equal(itemsPermittedBy(V1).length, 52);
    assert.equal(itemsPermittedBy(V2).length, 53);
    assert.equal(itemsPermittedBy(V3).length, 53);
    assert.equal(itemsPermittedBy(V4).length, 54);
    assert.equal(itemsPermittedBy(V5).length, 57);
    assert.equal(itemsPermittedBy(V6).length, 61);

    const expected = {
      IN_ORDER_INTAKE: { statement: 'PNL', duration: 'DURATION', unit: 'INR', nil: 'INCOME' },
      CONTRACT_ASSETS_UNBILLED: { statement: 'BS', duration: 'INSTANT', unit: 'INR', nil: 'TRADE_BALANCES' },
      OCF_BEFORE_WORKING_CAPITAL: { statement: 'CF', duration: 'DURATION', unit: 'INR', nil: 'CASH_FLOW' },
      LEASE_PRINCIPAL_PAID: { statement: 'CF', duration: 'DURATION', unit: 'INR', nil: 'CASH_FLOW' },
    } as const;
    for (const [item, meta] of Object.entries(expected)) {
      const id = item as keyof typeof expected;
      assert.equal(LINE_ITEMS[id].statement, meta.statement, id);
      assert.equal(LINE_ITEMS[id].duration, meta.duration, id);
      assert.equal(LINE_ITEMS[id].unit, meta.unit, id);
      assert.equal(NIL_BINDING_CLASS_OF[id], meta.nil, id);
    }
    // Every declared item still has a nil-binding class: the map stays total over the registry.
    for (const id of LINE_ITEM_IDS) assert.ok(NIL_BINDING_CLASS_OF[id] !== undefined, id);
  });

  test('anti-smuggling: a V6 item is detected on every pre-V6 dataset and permitted only on V6', () => {
    for (const item of ITEMS_INTRODUCED_BY_V6) {
      for (const schema of [V1, V2, V3, V4, V5] as const) {
        assert.deepEqual(smuggleProbeV6(schema, { [item]: 1 }), [item], `${schema} must reject ${item}`);
      }
      assert.deepEqual(smuggleProbeV6(V6, { [item]: 1 }), [], `V6 must accept ${item}`);
      assert.deepEqual(smuggleProbeV6(V5, {}), [], 'absent values are not smuggling');
    }
    // The pre-V6 item set is a strict subset of V6: additive, never reinterpreting an older figure.
    for (const item of itemsPermittedBy(V5)) assert.ok(itemsPermittedBy(V6).includes(item), item);
  });

  test('ingestion fails closed with the V6-specific escalation code rather than reading the column', () => {
    for (const item of ITEMS_INTRODUCED_BY_V6) {
      const { periods, issues } = parsePeriodCsv({ name: 'periods.csv', text: periodCsv([item], ['100']) }, V5);
      assert.equal(periods[0]?.values[item], undefined, `${V5} must not retain ${item}`);
      assert.ok(
        issues.some((issue) => issue.code === 'LINE_ITEM_REQUIRES_DATASET_SCHEMA_V6' && issue.severity === 'ERROR'),
        `${item} must raise LINE_ITEM_REQUIRES_DATASET_SCHEMA_V6 on V5`,
      );
    }
    const metric = 'FFO_TO_GROSS_DEBT_PCT';
    const gated = parseOperatingMetricsCsv(
      {
        name: 'operatingMetrics.csv',
        text: [
          'issuer_id,metric_id,value,unit,period_end,statement_scope,source_class,source_ref,observed_at',
          `${INDUSTRIALS},${metric},80,PERCENT,${FY26.periodEnd},CONSOLIDATED,OPERATOR_ENTERED,FIL-V6-FY26,2026-05-16`,
        ].join('\n'),
      },
      V5,
    );
    assert.ok(gated.issues.some((issue) => issue.code === 'METRIC_REQUIRES_DATASET_SCHEMA_V6'));
  });

  test('the eight V6 metrics are registered but gated: V5 still permits exactly its own 51', () => {
    assert.equal(METRICS_INTRODUCED_BY_V6.length, 10);
    assert.equal(METRIC_IDS.length, 61);
    assert.equal(metricsPermittedBy(V1).length, 33);
    assert.equal(metricsPermittedBy(V2).length, 33);
    assert.equal(metricsPermittedBy(V3).length, 33);
    assert.equal(metricsPermittedBy(V4).length, 40);
    assert.equal(metricsPermittedBy(V5).length, 51);
    assert.equal(metricsPermittedBy(V6).length, 61);
    for (const metric of METRICS_INTRODUCED_BY_V6) {
      assert.equal(metricsPermittedBy(V5).includes(metric), false, `${metric} must not be permitted on V5`);
      assert.equal(metricsPermittedBy(V6).includes(metric), true, `${metric} must be permitted on V6`);
    }
  });
});

describe('V6 — the three ruled derivations resolve exactly, and refuse on a pre-V6 dataset', () => {
  function industrialsContent(
    schema: DatasetContent['datasetSchema'],
    extra: Record<string, number>,
    subSegment = 'eandc',
    priorExtra: Record<string, number> = {},
  ): DatasetContent {
    return {
      datasetSchema: schema,
      issuers: [issuer({ issuerId: INDUSTRIALS, legalName: 'Order-book Industrials Limited (synthetic)', sector: 'Industrials', subSegment })],
      securities: [],
      listings: [],
      periods: v6Periods(extra, priorExtra),
      prices: [],
      corporateActions: [],
      operatingMetrics: [],
      issues: [],
    };
  }

  test('IN_ORDER_GROWTH_YOY_PCT = 100 × (1200 − 1000) ÷ 1000 = 20% on V6 (PA-PH-A-11)', () => {
    const report = qualifyIssuerToEngines({
      content: industrialsContent(V6, { IN_ORDER_INTAKE: 1_200 }, 'eandc', { IN_ORDER_INTAKE: 1_000 }),
      issuerId: INDUSTRIALS,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const field = fieldOf(report as never, 'sector.industrials', 'orderGrowth');
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, 20);
  });

  test('the prior-period intake comes from the immediately preceding fiscal year, never a substitute', () => {
    const content = industrialsContent(V6, { IN_ORDER_INTAKE: 1_200 });
    const onlyCurrent = {
      ...content,
      periods: content.periods.filter((entry) => entry.fiscalYear === 2026 || entry.fiscalYear === undefined),
    } as DatasetContent;
    const report = qualifyIssuerToEngines({ content: onlyCurrent, issuerId: INDUSTRIALS, asOf: AS_OF, engineIds: ['sector.industrials'] });
    const field = fieldOf(report as never, 'sector.industrials', 'orderGrowth');
    assert.equal(field.outcome, 'DERIVATION_BLOCKED');
    assert.ok(field.codes.includes('FIELD_DERIVATION_INPUT_MISSING'), field.codes.join(','));
  });

  test('PROJECT_RISK_EXPOSURE_PCT = 100 × 250 ÷ 1000 = 25% for E&C on V6 (PA-PH-A-16)', () => {
    const report = qualifyIssuerToEngines({
      content: industrialsContent(V6, { CONTRACT_ASSETS_UNBILLED: 250 }),
      issuerId: INDUSTRIALS,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const field = fieldOf(report as never, 'sector.industrials', 'projectRiskExposure');
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, 25);
  });

  test('project risk exposure is NOT_APPLICABLE outside E&C/EPC, per PA-PH-A-16', () => {
    const report = qualifyIssuerToEngines({
      content: industrialsContent(V6, { CONTRACT_ASSETS_UNBILLED: 250 }, 'capital goods'),
      issuerId: INDUSTRIALS,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const field = fieldOf(report as never, 'sector.industrials', 'projectRiskExposure');
    assert.equal(field.outcome, 'NOT_APPLICABLE');
  });

  test('a V6 item smuggled into a V5 dataset is refused, not read: FIELD_SOURCE_UNSUPPORTED', () => {
    const report = qualifyIssuerToEngines({
      content: industrialsContent(V5, { CONTRACT_ASSETS_UNBILLED: 250 }),
      issuerId: INDUSTRIALS,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const field = fieldOf(report as never, 'sector.industrials', 'projectRiskExposure');
    assert.equal(field.outcome, 'UNSUPPORTED');
    assert.ok(field.codes.includes('FIELD_SOURCE_UNSUPPORTED'), field.codes.join(','));
  });

  test('FFO_TO_GROSS_DEBT_PCT = 100 × (500 − 100 − 40) ÷ 450 = 80% on V6 (PA-PH-A-09)', () => {
    const current = tradingPeriodValues({
      fiscal: FY26,
      revenue: 1_000,
      ebitda: 170,
      netProfit: 90,
      grossDebt: { shortTerm: 100, currentMaturities: 20, longTerm: 300, leases: 30 },
      capex: 60,
    });
    const values = {
      ...current.values,
      OCF_BEFORE_WORKING_CAPITAL: filed(500, FY26.periodEnd),
      INCOME_TAX_PAID: filed(100, FY26.periodEnd),
      INTEREST_PAID: filed(40, FY26.periodEnd),
    };
    assert.equal(values.INCOME_TAX_PAID.value, 100);
    assert.equal(FILING.kind, 'FILING');
    const content: DatasetContent = {
      datasetSchema: V6,
      issuers: [issuer({ issuerId: UTILITIES, legalName: 'Regulated Utility Limited (synthetic)', sector: 'Utilities', subSegment: 'regulated-electric' })],
      securities: [],
      listings: [],
      periods: [period({ issuerId: UTILITIES, fiscal: FY26, values: values as never, derived: current.derived })],
      prices: [],
      corporateActions: [],
      operatingMetrics: [],
      issues: [],
    };
    const report = qualifyIssuerToEngines({ content, issuerId: UTILITIES, asOf: AS_OF, engineIds: ['sector.utilities'] });
    const field = fieldOf(report as never, 'sector.utilities', 'ffoDebt');
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, 80);
  });
});
