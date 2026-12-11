/**
 * Batch 2 / V4 — `IIPS_INVESTMENT_FUNDAMENTALS_V4` schema & ingestion/assessment gates.
 *
 * V4 is additive over V3 (and retains V3's bound-nil rule):
 *   - Adds 1 closed line item: `MANAGEMENT_AND_FRANCHISE_FEE_REVENUE` (PNL, DURATION, INR, POSITIVE_MAGNITUDE, NIL class INCOME)
 *   - Adds 1 canonical unit: `USD_PER_BOE`
 *   - Adds 7 Batch 2 canonical operating metrics:
 *       IM_APE, IM_VNB, CM_MARKET_SHARE, HM_LFL_REVPAR_GROWTH_PCT, HM_GOP_MARGIN_PCT, EM_LIFTING_COST_USD_BOE, TM_TOP10_CUSTOMER_PCT
 *   - V1, V2, and V3 refuse V4 line items and V4 operating metrics at ingestion, qualification, and assessment
 *     rather than silently accepting or dropping them.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { assertDatasetItemsSupported } from '../../src/investment/assessment/engine';
import {
  CURRENT_DATASET_SCHEMA,
  ITEMS_INTRODUCED_BY_V4,
  LINE_ITEM_IDS,
  LINE_ITEMS,
  NIL_BOUND_DATASET_SCHEMA,
  V4_DATASET_SCHEMA,
  assertSupportedDatasetSchema,
  itemsPermittedBy,
  requiresBoundNil,
} from '../../src/investment/contracts/lineItems';
import { NIL_BINDING_CLASS_OF } from '../../src/investment/contracts/nilBinding';
import {
  METRICS_INTRODUCED_BY_V4,
  METRIC_IDS,
  OPERATING_METRICS,
  metricsPermittedBy,
  type MetricId,
} from '../../src/investment/contracts/operatingMetrics';
import { present, type SourceRef } from '../../src/investment/contracts/observation';
import { buildDatasetContent, parseOperatingMetricsCsv, parsePeriodCsv } from '../../src/investment/ingestion/builder';
import { extractPeriodValues, parseXbrlInstance } from '../../src/investment/ingestion/xbrl';
import { referenceContent, referenceInputs } from './fixtures';

const V1 = 'IIPS_INVESTMENT_FUNDAMENTALS_V1' as const;
const V2 = 'IIPS_INVESTMENT_FUNDAMENTALS_V2' as const;
const V3 = 'IIPS_INVESTMENT_FUNDAMENTALS_V3' as const;
const V4 = 'IIPS_INVESTMENT_FUNDAMENTALS_V4' as const;
const FEE_ITEM = 'MANAGEMENT_AND_FRANCHISE_FEE_REVENUE' as const;

const METADATA =
  'issuer_id,period_type,fiscal_year,period_start,period_end,statement_scope,taxonomy,basis,filing_ref,filed_at,source_scale';

const periodCsv = (columns: readonly string[], values: readonly string[]) =>
  `${METADATA}${columns.map((column) => `,${column}`).join('')}\n` +
  `IN:EQISIN:IN0000000029,ANNUAL,2026,2025-04-01,2026-03-31,CONSOLIDATED,INDAS,AS_FILED,FIL-BODHI-FY26,2026-05-16,CRORE` +
  `${values.map((value) => `,${value}`).join('')}\n`;

const metricCsv = (metricId: MetricId, unit: string, value: string) =>
  'issuer_id,metric_id,period_end,statement_scope,value,unit,source_class,source_ref,observed_at,validation\n' +
  `IN:EQISIN:IN0000000029,${metricId},2026-03-31,CONSOLIDATED,${value},${unit},OPERATOR_ENTERED,FIL-TEST-FY26#Note5,2026-05-20,VALID\n`;

const TEST_REF: SourceRef = Object.freeze({ kind: 'FILING', ref: 'FIL-TEST-V4', sha256: 'c'.repeat(64) });

describe('V4 — schema constants, closed vocabularies, and V3 bound-nil preservation', () => {
  test('V4_DATASET_SCHEMA stays V4 while CURRENT_DATASET_SCHEMA advances to V5 and NIL_BOUND remains V3', () => {
    assert.equal(V4_DATASET_SCHEMA, V4);
    assert.equal(CURRENT_DATASET_SCHEMA, 'IIPS_INVESTMENT_FUNDAMENTALS_V5');
    assert.equal(NIL_BOUND_DATASET_SCHEMA, V3);
    assert.equal(assertSupportedDatasetSchema(V4), V4);
    assert.equal(requiresBoundNil(V1), false);
    assert.equal(requiresBoundNil(V2), false);
    assert.equal(requiresBoundNil(V3), true);
    assert.equal(requiresBoundNil(V4), true);
  });

  test('V4 adds MANAGEMENT_AND_FRANCHISE_FEE_REVENUE cleanly without changing V1/V2/V3 sets', () => {
    assert.deepEqual(ITEMS_INTRODUCED_BY_V4, [FEE_ITEM]);
    // The canonical registry now has 61 closed items: G-1 added four V6-gated items (PA-PH-A-21).
    assert.equal(LINE_ITEM_IDS.length, 61);
    assert.equal(itemsPermittedBy(V1).length, 52);
    assert.equal(itemsPermittedBy(V2).length, 53);
    assert.equal(itemsPermittedBy(V3).length, 53);
    assert.equal(itemsPermittedBy(V4).length, 54);
    assert.equal(itemsPermittedBy(V3).includes(FEE_ITEM), false);
    assert.equal(itemsPermittedBy(V4).includes(FEE_ITEM), true);

    assert.equal(LINE_ITEMS[FEE_ITEM].statement, 'PNL');
    assert.equal(LINE_ITEMS[FEE_ITEM].duration, 'DURATION');
    assert.equal(LINE_ITEMS[FEE_ITEM].unit, 'INR');
    assert.equal(LINE_ITEMS[FEE_ITEM].sign, 'POSITIVE_MAGNITUDE');
    assert.equal(NIL_BINDING_CLASS_OF[FEE_ITEM], 'INCOME');
  });

  test('V4 adds 7 Batch 2 metrics + USD_PER_BOE unit without mutating V1/V2/V3 metric set (33)', () => {
    assert.deepEqual(METRICS_INTRODUCED_BY_V4, [
      'IM_APE',
      'IM_VNB',
      'CM_MARKET_SHARE',
      'HM_LFL_REVPAR_GROWTH_PCT',
      'HM_GOP_MARGIN_PCT',
      'EM_LIFTING_COST_USD_BOE',
      'TM_TOP10_CUSTOMER_PCT',
    ]);
    // 61 canonical metrics: G-1 added eight V6-gated metrics and W11-DB added two more; V4 still permits
    // exactly its own 40, so the historical permit count is unchanged.
    assert.equal(METRIC_IDS.length, 61);
    assert.equal(metricsPermittedBy(V1).length, 33);
    assert.equal(metricsPermittedBy(V2).length, 33);
    assert.equal(metricsPermittedBy(V3).length, 33);
    assert.equal(metricsPermittedBy(V4).length, 40);
    assert.equal(OPERATING_METRICS.EM_LIFTING_COST_USD_BOE.unit, 'USD_PER_BOE');
    assert.equal(OPERATING_METRICS.EM_LIFTING_COST.unit, 'INR');
  });
});

describe('V4 — ingestion schema gates and bound-nil rules', () => {
  test('MANAGEMENT_AND_FRANCHISE_FEE_REVENUE is refused under V1, V2, V3 and accepted under V4', () => {
    for (const legacy of [V1, V2, V3] as const) {
      const { periods, issues } = parsePeriodCsv({ name: 'periods.csv', text: periodCsv([FEE_ITEM], ['120']) }, legacy);
      assert.equal(periods[0]!.values[FEE_ITEM], undefined, `${legacy} must not populate V4 item`);
      const error = issues.find((entry) => entry.code === 'LINE_ITEM_REQUIRES_DATASET_SCHEMA_V4');
      assert.ok(error, `${legacy} must refuse V4 line item by name`);
      assert.equal(error?.severity, 'ERROR');
    }

    const v4 = parsePeriodCsv({ name: 'periods.csv', text: periodCsv([FEE_ITEM], ['120']) }, V4);
    assert.deepEqual(v4.issues.filter((entry) => entry.severity === 'ERROR'), []);
    const obs = v4.periods[0]!.values[FEE_ITEM]!;
    assert.equal(obs.presence, 'PRESENT');
    assert.equal(obs.value, 1_200_000_000);
  });

  test('V4 enforces V3 bound-nil rules on MANAGEMENT_AND_FRANCHISE_FEE_REVENUE', () => {
    const unbound = parsePeriodCsv(
      { name: 'periods.csv', text: periodCsv([FEE_ITEM], ['"NIL: no management fee revenue"']) },
      V4,
    );
    assert.ok(
      unbound.issues.some((entry) => entry.code === 'NIL_BINDING_REQUIRED_IN_SCHEMA_V3' && entry.severity === 'ERROR'),
      'unbound NIL must be refused under V4',
    );
    assert.equal(unbound.periods[0]!.values[FEE_ITEM]!.presence, 'MISSING');

    const mismatched = parsePeriodCsv(
      { name: 'periods.csv', text: periodCsv([FEE_ITEM], ['"NIL[section=BS;class=INCOME;scope=CONSOLIDATED_GROUP]: no management fee revenue"']) },
      V4,
    );
    assert.ok(
      mismatched.issues.some((entry) => entry.code === 'NIL_BINDING_SECTION_MISMATCH' && entry.severity === 'ERROR'),
      'BS section binding must be refused on PNL fee revenue',
    );
    assert.equal(mismatched.periods[0]!.values[FEE_ITEM]!.presence, 'MISSING');

    const bound = parsePeriodCsv(
      { name: 'periods.csv', text: periodCsv([FEE_ITEM], ['"NIL[section=PNL;class=INCOME;scope=CONSOLIDATED_GROUP]: Hotel owns all properties directly with zero management fees"']) },
      V4,
    );
    assert.deepEqual(bound.issues.filter((entry) => entry.severity === 'ERROR'), []);
    const obs = bound.periods[0]!.values[FEE_ITEM]!;
    assert.equal(obs.presence, 'NIL_BY_DISCLOSURE');
    assert.deepEqual(obs.nilBinding, { section: 'PNL', class: 'INCOME', scope: 'CONSOLIDATED_GROUP' });
  });

  test('all 7 V4 operating metrics are refused under V1/V2/V3 and accepted under V4', () => {
    const cases: ReadonlyArray<readonly [MetricId, string, string]> = [
      ['IM_APE', 'INR_CRORE', '1850'],
      ['IM_VNB', 'INR_CRORE', '420'],
      ['CM_MARKET_SHARE', 'PERCENT', '12.4'],
      ['HM_LFL_REVPAR_GROWTH_PCT', 'PERCENT', '9.8'],
      ['HM_GOP_MARGIN_PCT', 'PERCENT', '31.2'],
      ['EM_LIFTING_COST_USD_BOE', 'USD_PER_BOE', '18.5'],
      ['TM_TOP10_CUSTOMER_PCT', 'PERCENT', '34.1'],
    ];

    for (const [metricId, unit, value] of cases) {
      for (const legacy of [V1, V2, V3] as const) {
        const parsed = parseOperatingMetricsCsv({ name: 'metrics.csv', text: metricCsv(metricId, unit, value) }, legacy);
        assert.equal(parsed.records.length, 0, `${legacy} must not read V4 metric ${metricId}`);
        assert.ok(
          parsed.issues.some((entry) => entry.code === 'METRIC_REQUIRES_DATASET_SCHEMA_V4' && entry.severity === 'ERROR'),
          `${legacy} must emit METRIC_REQUIRES_DATASET_SCHEMA_V4 for ${metricId}`,
        );
      }
      const v4 = parseOperatingMetricsCsv({ name: 'metrics.csv', text: metricCsv(metricId, unit, value) }, V4);
      assert.deepEqual(v4.issues.filter((entry) => entry.severity === 'ERROR'), []);
      assert.equal(v4.records.length, 1);
      assert.equal(v4.records[0]!.metricId, metricId);
      assert.equal(v4.records[0]!.unit, unit);
    }
  });

  test('XBRL extraction leaves unmapped footnote fee tags as MISSING without fabricating zeros under V3 or V4', () => {
    const xbrlXml = `<?xml version="1.0" encoding="UTF-8"?>
<xbrl>
  <context id="C1"><entity><identifier>TEST</identifier></entity><period><startDate>2025-04-01</startDate><endDate>2026-03-31</endDate></period></context>
  <unit id="INR"><measure>iso4217:INR</measure></unit>
  <ManagementAndFranchiseFeeRevenue contextRef="C1" unitRef="INR" decimals="0">500000000</ManagementAndFranchiseFeeRevenue>
</xbrl>`;
    const instance = parseXbrlInstance(xbrlXml);
    const extracted = extractPeriodValues(instance, {
      fileName: 'TEST.xml',
      issuerId: 'IN:EQISIN:IN0000000029',
      periodEnd: '2026-03-31',
      filingRef: 'FIL-TEST-XBRL',
      filedAt: '2026-05-16',
      datasetSchema: V4,
    });
    assert.equal(extracted.values[FEE_ITEM]?.presence, 'MISSING');
    assert.equal(extracted.values[FEE_ITEM]?.reason, 'NOT_TAGGED_IN_FILING');
    assert.equal(extracted.values[FEE_ITEM]?.value, null);
    assert.deepEqual(extracted.unknownTags, ['ManagementAndFranchiseFeeRevenue']);
  });

  test('buildDatasetContent records V4 when requested', () => {
    const content = buildDatasetContent({ ...referenceInputs(), datasetSchema: V4 });
    assert.equal(content.datasetSchema, V4);
    assert.equal(assertDatasetItemsSupported(content), undefined);
  });
});

describe('V4 — assessment assertDatasetItemsSupported refuses V4 items/metrics under legacy schemas', () => {
  test('refuses V4 line item carried in V1, V2, or V3 dataset', () => {
    const base = referenceContent();
    const period = base.periods[0]!;
    for (const legacy of [V1, V2, V3] as const) {
      const carrier = {
        ...base,
        datasetSchema: legacy,
        periods: base.periods.map((entry) =>
          entry === period
            ? { ...entry, values: { ...entry.values, [FEE_ITEM]: present(100, TEST_REF, { periodEnd: entry.period.periodEnd }) } }
            : entry,
        ),
      };
      assert.throws(() => assertDatasetItemsSupported(carrier), /introduced by dataset schema V4/);
    }
  });

  test('refuses V4 operating metric carried in V1, V2, or V3 dataset', () => {
    const base = referenceContent();
    for (const legacy of [V1, V2, V3] as const) {
      const carrier = {
        ...base,
        datasetSchema: legacy,
        operatingMetrics: [
          ...base.operatingMetrics,
          {
            issuerId: base.issuers[0]!.issuerId,
            metricId: 'EM_LIFTING_COST_USD_BOE' as const,
            observation: present(19, TEST_REF, { periodEnd: '2026-03-31' }),
            periodEnd: '2026-03-31',
            statementScope: 'CONSOLIDATED' as const,
            sourceClass: 'OPERATOR_ENTERED' as const,
            unit: 'USD_PER_BOE' as const,
            sourceRef: 'FIL-TEST-V4',
            observedAt: '2026-05-20',
            enteredAt: '2026-05-21T00:00:00.000Z',
            validation: 'VALID' as const,
            issues: [],
          },
        ],
      };
      assert.throws(() => assertDatasetItemsSupported(carrier), /EM_LIFTING_COST_USD_BOE.*introduced by dataset schema V4/);
    }
  });

  test('accepts V4 dataset carrying both MANAGEMENT_AND_FRANCHISE_FEE_REVENUE and V4 metrics', () => {
    const base = referenceContent();
    const period = base.periods[0]!;
    const v4Dataset = {
      ...base,
      datasetSchema: V4,
      periods: base.periods.map((entry) =>
        entry === period
          ? { ...entry, values: { ...entry.values, [FEE_ITEM]: present(100, TEST_REF, { periodEnd: entry.period.periodEnd }) } }
          : entry,
      ),
      operatingMetrics: [
        ...base.operatingMetrics,
        {
          issuerId: base.issuers[0]!.issuerId,
          metricId: 'TM_TOP10_CUSTOMER_PCT' as const,
          observation: present(25, TEST_REF, { periodEnd: '2026-03-31' }),
          periodEnd: '2026-03-31',
          statementScope: 'CONSOLIDATED' as const,
          sourceClass: 'OPERATOR_ENTERED' as const,
          unit: 'PERCENT' as const,
          sourceRef: 'FIL-TEST-V4',
          observedAt: '2026-05-20',
          enteredAt: '2026-05-21T00:00:00.000Z',
          validation: 'VALID' as const,
          issues: [],
        },
      ],
    };
    assert.equal(assertDatasetItemsSupported(v4Dataset), undefined);
  });
});
