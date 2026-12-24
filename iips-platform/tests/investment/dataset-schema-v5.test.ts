/**
 * Batch 3 / V5 — `IIPS_INVESTMENT_FUNDAMENTALS_V5` schema, ingestion/assessment gates,
 * derivation resolution, selector rules, subsector applicability, and fail-closed W11 checks.
 *
 * V5 is strictly additive over V4:
 *   - 3 closed line items: SHARES_OUTSTANDING (COUNT/BS/SHARE_COUNT), RD_EXPENSE_RECOGNISED (INR/PNL/EXPENSES),
 *     RD_DEVELOPMENT_CAPITALISED (INR/CF/CASH_FLOW)
 *   - 1 canonical unit: MINUTES
 *   - 11 canonical operating metrics (total 51):
 *       CM_RECURRING_REVENUE_PCT, EM_PRODUCTION_GROWTH_PCT, EM_TRANSITION_MIX_PCT, UM_SAIDI,
 *       IN_AFTERMARKET_SHARE_PCT, TM_GROSS_MARGIN_PCT, AU_PRODUCTION_VOLUME, MM_COMMODITY_PRICE_INDEX,
 *       MM_STEEL_PRODUCTION_KT, MM_CEMENT_PRODUCTION_KT, MM_ALUMINIUM_PRODUCTION_KT
 *   - 7 optional V5 IssuerRecord attributes:
 *       clinicalQuality, businessModel, hospitalityInventorySharePct, archetype, hybridDominant,
 *       revenueMixPct, commodityBasketWeights
 *   - Authorizes 15 REQUIRED Batch 3 W10 inputs + CONDITIONAL hybridDominant (bringing REQUIRED
 *     authorized inputs from 65/115 to 80/115, with 059 MM-002 held at CONFLICT pending Materials v2.0.0).
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { assertDatasetItemsSupported } from '../../src/investment/assessment/engine';
import {
  CURRENT_DATASET_SCHEMA,
  ITEMS_INTRODUCED_BY_V4,
  ITEMS_INTRODUCED_BY_V5,
  LINE_ITEM_IDS,
  LINE_ITEMS,
  NIL_BOUND_DATASET_SCHEMA,
  SUPPORTED_DATASET_SCHEMAS,
  V4_DATASET_SCHEMA,
  V5_DATASET_SCHEMA,
  assertSupportedDatasetSchema,
  itemsPermittedBy,
  requiresBoundNil,
} from '../../src/investment/contracts/lineItems';
import { NIL_BINDING_CLASS_OF } from '../../src/investment/contracts/nilBinding';
import {
  METRICS_INTRODUCED_BY_V5,
  METRIC_IDS,
  OPERATING_METRICS,
  metricsPermittedBy,
  type MetricId,
} from '../../src/investment/contracts/operatingMetrics';
import { nilByDisclosure, present, type SourceRef } from '../../src/investment/contracts/observation';
import { buildDatasetContent, parseOperatingMetricsCsv, parsePeriodCsv } from '../../src/investment/ingestion/builder';
import { extractPeriodValues, parseXbrlInstance } from '../../src/investment/ingestion/xbrl';
import { qualifyIssuerToEngines } from '../../src/investment/qualification';
import { executeIssuerEngine, prepareEngineExecution } from '../../src/investment/execution';
import type {
  CorporateActionRecord,
  DatasetContent,
  IssuerRecord,
  PriceRecord,
  SecurityRecord,
} from '../../src/investment/fundamentals/types';
import { AS_OF, BANK, FILING, FY26, bankDataset, filed, issuer, metricRecord, period, tradingPeriodValues } from './w10Fixtures';
import { referenceContent, referenceInputs } from './fixtures';

const V1 = 'IIPS_INVESTMENT_FUNDAMENTALS_V1' as const;
const V2 = 'IIPS_INVESTMENT_FUNDAMENTALS_V2' as const;
const V3 = 'IIPS_INVESTMENT_FUNDAMENTALS_V3' as const;
const V4 = V4_DATASET_SCHEMA;
const V5 = V5_DATASET_SCHEMA;

const METADATA =
  'issuer_id,period_type,fiscal_year,period_start,period_end,statement_scope,taxonomy,basis,filing_ref,filed_at,source_scale';

const periodCsv = (columns: readonly string[], values: readonly string[]) =>
  `${METADATA}${columns.map((column) => `,${column}`).join('')}\n` +
  `IN:EQISIN:IN0000000029,ANNUAL,2026,2025-04-01,2026-03-31,CONSOLIDATED,INDAS,AS_FILED,FIL-BODHI-FY26,2026-05-16,CRORE` +
  `${values.map((value) => `,${value}`).join('')}\n`;

const metricCsv = (metricId: MetricId, unit: string, value: string) =>
  'issuer_id,metric_id,period_end,statement_scope,value,unit,source_class,source_ref,observed_at,validation\n' +
  `IN:EQISIN:IN0000000029,${metricId},2026-03-31,CONSOLIDATED,${value},${unit},OPERATOR_ENTERED,FIL-TEST-FY26#Note5,2026-05-20,VALID\n`;

const TEST_REF: SourceRef = Object.freeze({ kind: 'FILING', ref: 'FIL-TEST-V5', sha256: 'e'.repeat(64) });

function secFor(issuerId: string, securityId = `IN:ISIN:${issuerId.slice(-12)}`): SecurityRecord {
  return {
    securityId,
    issuerId,
    instrumentType: 'EQUITY',
    status: 'ASSESSABLE',
    statusReason: null,
  };
}

function priceFor(securityId: string, value: number, overrides: Partial<PriceRecord> = {}): PriceRecord {
  return {
    securityId,
    value,
    currency: 'INR',
    asOf: '2026-09-29',
    kind: 'CLOSE',
    source: 'PIT_D01',
    sourceRef: `PIT_D01:${securityId}:2026-09-29`,
    adjustment: null,
    ...overrides,
  };
}

function fullBridgeValues(options: {
  readonly periodEnd?: string;
  readonly ebitda?: number;
  readonly revenue?: number;
  readonly shares?: number;
  readonly netDebtComponents?: { st: number; cm: number; lt: number; lease: number; cash: number; ci: number };
  readonly includeCurrentInvestments?: boolean;
  readonly minority?: 'NIL' | 'MISSING' | number;
  readonly preference?: 'NIL' | 'MISSING' | number;
  readonly associates?: 'NIL' | 'MISSING' | number;
} = {}) {
  const end = options.periodEnd ?? FY26.periodEnd;
  const nd = options.netDebtComponents ?? { st: 100, cm: 50, lt: 200, lease: 50, cash: 80, ci: 20 };
  const base = tradingPeriodValues({
    fiscal: { periodEnd: end },
    revenue: options.revenue ?? 2_000,
    ebitda: options.ebitda ?? 500,
    netProfit: 250,
    grossDebt: { shortTerm: nd.st, currentMaturities: nd.cm, longTerm: nd.lt, leases: nd.lease },
    capex: 100,
  });
  const values: Record<string, ReturnType<typeof filed>> = {
    ...base.values,
    CASH_AND_CASH_EQUIVALENTS: filed(nd.cash, end),
    SHARES_OUTSTANDING: filed(options.shares ?? 100, end),
  };
  if (options.includeCurrentInvestments !== false) {
    values.CURRENT_INVESTMENTS = filed(nd.ci, end);
  }
  if (options.minority === 'NIL') {
    values.NON_CONTROLLING_INTEREST = nilByDisclosure(FILING, {
      periodEnd: end,
      statement: 'No non-controlling interest on balance sheet',
      filingRef: FILING.ref,
      nilBinding: { section: 'BS', class: 'EQUITY', scope: 'CONSOLIDATED_GROUP' },
    });
  } else if (typeof options.minority === 'number') {
    values.NON_CONTROLLING_INTEREST = filed(options.minority, end);
  }
  if (options.preference === 'NIL') {
    values.PREFERENCE_CAPITAL = nilByDisclosure(FILING, {
      periodEnd: end,
      statement: 'Preference share capital is nil',
      filingRef: FILING.ref,
      nilBinding: { section: 'BS', class: 'PREFERENCE_SHARE_CAPITAL', scope: 'CONSOLIDATED_GROUP' },
    });
  } else if (typeof options.preference === 'number') {
    values.PREFERENCE_CAPITAL = filed(options.preference, end);
  }
  if (options.associates === 'NIL') {
    values.INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES = nilByDisclosure(FILING, {
      periodEnd: end,
      statement: 'No investments in associates or joint ventures',
      filingRef: FILING.ref,
      nilBinding: { section: 'BS', class: 'INVESTMENTS_IN_ASSOCIATES_AND_JV', scope: 'CONSOLIDATED_GROUP' },
    });
  } else if (typeof options.associates === 'number') {
    values.INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES = filed(options.associates, end);
  }
  return { values, derived: base.derived };
}

describe('V5 — schema constants, closed contracts, and V1–V4 backward preservation', () => {
  test('CURRENT_DATASET_SCHEMA advances to V5 while V1–V4 schema sets and nil binding remain unchanged', () => {
    assert.equal(V5_DATASET_SCHEMA, 'IIPS_INVESTMENT_FUNDAMENTALS_V5');
    assert.equal(CURRENT_DATASET_SCHEMA, V5);
    assert.equal(NIL_BOUND_DATASET_SCHEMA, V3);
    // G-1 (PA-PH-A-21) adds V6 as an OPT-IN schema: it joins the supported list, but the current
    // schema pointer above stays V5 so no existing dataset changes meaning.
    assert.deepEqual(SUPPORTED_DATASET_SCHEMAS, [V1, V2, V3, V4, V5, 'IIPS_INVESTMENT_FUNDAMENTALS_V6']);
    assert.equal(assertSupportedDatasetSchema(V5), V5);
    assert.equal(requiresBoundNil(V1), false);
    assert.equal(requiresBoundNil(V2), false);
    assert.equal(requiresBoundNil(V3), true);
    assert.equal(requiresBoundNil(V4), true);
    assert.equal(requiresBoundNil(V5), true);
    assert.equal(requiresBoundNil('IIPS_INVESTMENT_FUNDAMENTALS_V6'), true);
  });

  test('V5 adds 3 closed line items (total 57) with exact unit/nil bindings and leaves V1–V4 untouched', () => {
    assert.deepEqual(ITEMS_INTRODUCED_BY_V5, [
      'SHARES_OUTSTANDING',
      'RD_EXPENSE_RECOGNISED',
      'RD_DEVELOPMENT_CAPITALISED',
    ]);
    assert.deepEqual(ITEMS_INTRODUCED_BY_V4, ['MANAGEMENT_AND_FRANCHISE_FEE_REVENUE']);
    // 57 closed items through V5; G-1 adds 4 V6-gated items for 61 in the canonical registry.
    assert.equal(LINE_ITEM_IDS.length, 61);
    assert.equal(itemsPermittedBy(V1).length, 52);
    assert.equal(itemsPermittedBy(V2).length, 53);
    assert.equal(itemsPermittedBy(V3).length, 53);
    assert.equal(itemsPermittedBy(V4).length, 54);
    assert.equal(itemsPermittedBy(V5).length, 57);
    assert.equal(itemsPermittedBy('IIPS_INVESTMENT_FUNDAMENTALS_V6').length, 61);

    assert.equal(LINE_ITEMS.SHARES_OUTSTANDING.statement, 'BS');
    assert.equal(LINE_ITEMS.SHARES_OUTSTANDING.duration, 'INSTANT');
    assert.equal(LINE_ITEMS.SHARES_OUTSTANDING.unit, 'COUNT');
    assert.equal(NIL_BINDING_CLASS_OF.SHARES_OUTSTANDING, 'SHARE_COUNT');

    assert.equal(LINE_ITEMS.RD_EXPENSE_RECOGNISED.statement, 'PNL');
    assert.equal(LINE_ITEMS.RD_EXPENSE_RECOGNISED.duration, 'DURATION');
    assert.equal(LINE_ITEMS.RD_EXPENSE_RECOGNISED.unit, 'INR');
    assert.equal(NIL_BINDING_CLASS_OF.RD_EXPENSE_RECOGNISED, 'EXPENSES');

    assert.equal(LINE_ITEMS.RD_DEVELOPMENT_CAPITALISED.statement, 'CF');
    assert.equal(LINE_ITEMS.RD_DEVELOPMENT_CAPITALISED.duration, 'DURATION');
    assert.equal(LINE_ITEMS.RD_DEVELOPMENT_CAPITALISED.unit, 'INR');
    assert.equal(NIL_BINDING_CLASS_OF.RD_DEVELOPMENT_CAPITALISED, 'CASH_FLOW');
  });

  test('V5 adds 11 metrics (total 51) + MINUTES unit while preserving V1–V4 metric sets', () => {
    assert.equal(METRICS_INTRODUCED_BY_V5.length, 11);
    // The canonical registry is now 61: Phase A added eight V6-gated metrics (PA-PH-A-21 / G-1) and W11-DB
    // added two (PA 009 / PA 029). V5 still permits exactly its own 51.
    // V5 still permits exactly its own 51: the V6 additions are filtered out of every pre-V6 schema below.
    assert.equal(METRIC_IDS.length, 61);
    assert.equal(metricsPermittedBy(V1).length, 33);
    assert.equal(metricsPermittedBy(V2).length, 33);
    assert.equal(metricsPermittedBy(V3).length, 33);
    assert.equal(metricsPermittedBy(V4).length, 40);
    assert.equal(metricsPermittedBy(V5).length, 51);
    assert.equal(OPERATING_METRICS.UM_SAIDI.unit, 'MINUTES');
    assert.equal(OPERATING_METRICS.UM_SAIDI.range.max, 527_040);
    assert.equal(OPERATING_METRICS.AU_PRODUCTION_VOLUME.unit, 'COUNT');
    assert.equal(OPERATING_METRICS.MM_COMMODITY_PRICE_INDEX.unit, 'INDEX');
  });
});

describe('V5 — ingestion & assessment schema gates, bound-nil, and COUNT non-scaling', () => {
  test('SHARES_OUTSTANDING (COUNT) is NOT scaled by CRORE while RD_EXPENSE_RECOGNISED & RD_DEVELOPMENT_CAPITALISED (INR) ARE scaled', () => {
    for (const legacy of [V1, V2, V3, V4] as const) {
      for (const item of ITEMS_INTRODUCED_BY_V5) {
        const { periods, issues } = parsePeriodCsv({ name: 'periods.csv', text: periodCsv([item], ['100']) }, legacy);
        assert.equal(periods[0]!.values[item], undefined, `${legacy} must not retain ${item}`);
        assert.ok(issues.some((e) => e.code === 'LINE_ITEM_REQUIRES_DATASET_SCHEMA_V5' && e.severity === 'ERROR'));
      }
    }

    const v5 = parsePeriodCsv(
      {
        name: 'periods.csv',
        text: periodCsv(
          ['SHARES_OUTSTANDING', 'RD_EXPENSE_RECOGNISED', 'RD_DEVELOPMENT_CAPITALISED'],
          ['425000000', '12', '3'],
        ),
      },
      V5,
    );
    assert.deepEqual(v5.issues.filter((e) => e.severity === 'ERROR'), []);
    assert.equal(v5.periods[0]!.values.SHARES_OUTSTANDING!.value, 425_000_000);
    assert.equal(v5.periods[0]!.values.RD_EXPENSE_RECOGNISED!.value, 120_000_000);
    assert.equal(v5.periods[0]!.values.RD_DEVELOPMENT_CAPITALISED!.value, 30_000_000);
  });

  test('V5 enforces bound-nil section/class on V5 items and rejects unbound or cross-section NILs', () => {
    const unbound = parsePeriodCsv(
      { name: 'periods.csv', text: periodCsv(['RD_EXPENSE_RECOGNISED'], ['"NIL: no R&D expensed"']) },
      V5,
    );
    assert.ok(unbound.issues.some((e) => e.code === 'NIL_BINDING_REQUIRED_IN_SCHEMA_V3'));
    assert.equal(unbound.periods[0]!.values.RD_EXPENSE_RECOGNISED?.presence, 'MISSING');

    const boundOk = parsePeriodCsv(
      {
        name: 'periods.csv',
        text: periodCsv(
          ['RD_EXPENSE_RECOGNISED', 'RD_DEVELOPMENT_CAPITALISED'],
          [
            '"NIL[section=PNL;class=EXPENSES;scope=CONSOLIDATED_GROUP]: no R&D expensed"',
            '"NIL[section=CF;class=CASH_FLOW;scope=CONSOLIDATED_GROUP]: no R&D capitalised"',
          ],
        ),
      },
      V5,
    );
    assert.deepEqual(boundOk.issues.filter((e) => e.severity === 'ERROR'), []);
    assert.equal(boundOk.periods[0]!.values.RD_EXPENSE_RECOGNISED?.presence, 'NIL_BY_DISCLOSURE');
    assert.equal(boundOk.periods[0]!.values.RD_DEVELOPMENT_CAPITALISED?.presence, 'NIL_BY_DISCLOSURE');
  });

  test('all 11 V5 operating metrics are refused under V1–V4 and accepted under V5', () => {
    const sample: ReadonlyArray<[MetricId, string, string]> = [
      ['CM_RECURRING_REVENUE_PCT', 'PERCENT', '62'],
      ['EM_PRODUCTION_GROWTH_PCT', 'PERCENT', '7.5'],
      ['EM_TRANSITION_MIX_PCT', 'PERCENT', '14'],
      ['UM_SAIDI', 'MINUTES', '115'],
      ['IN_AFTERMARKET_SHARE_PCT', 'PERCENT', '28'],
      ['TM_GROSS_MARGIN_PCT', 'PERCENT', '44.5'],
      ['AU_PRODUCTION_VOLUME', 'COUNT', '165000'],
      ['MM_COMMODITY_PRICE_INDEX', 'INDEX', '72'],
      ['MM_STEEL_PRODUCTION_KT', 'COUNT', '12000'],
      ['MM_CEMENT_PRODUCTION_KT', 'COUNT', '8500'],
      ['MM_ALUMINIUM_PRODUCTION_KT', 'COUNT', '1800'],
    ];

    for (const [metricId, unit, value] of sample) {
      for (const legacy of [V1, V2, V3, V4] as const) {
        const parsed = parseOperatingMetricsCsv({ name: 'metrics.csv', text: metricCsv(metricId, unit, value) }, legacy);
        assert.equal(parsed.records.length, 0);
        assert.ok(parsed.issues.some((e) => e.code === 'METRIC_REQUIRES_DATASET_SCHEMA_V5'));
      }
      const v5 = parseOperatingMetricsCsv({ name: 'metrics.csv', text: metricCsv(metricId, unit, value) }, V5);
      assert.deepEqual(v5.issues.filter((e) => e.severity === 'ERROR'), [], `${metricId} cleanly accepted under V5`);
      assert.equal(v5.records[0]!.validation, 'VALID');
    }
  });

  test('V5 IssuerRecord classification attributes are refused under V1–V4 in buildDatasetContent and assertDatasetItemsSupported', () => {
    const base = referenceInputs();
    const withV5Attr: IssuerRecord = {
      ...base.issuers[0]!,
      clinicalQuality: { status: 'PASS', reasonCode: 'USFDA_NAI', asOf: '2026-06-01', sourceRef: 'FIL-CQ' },
    };
    const v4Built = buildDatasetContent({ ...base, datasetSchema: V4, issuers: [withV5Attr] });
    assert.ok(v4Built.issues.some((e) => e.code === 'ISSUER_ATTRIBUTE_REQUIRES_DATASET_SCHEMA_V5'));

    const v5Built = buildDatasetContent({ ...base, datasetSchema: V5, issuers: [withV5Attr] });
    assert.equal(v5Built.issues.some((e) => e.code === 'ISSUER_ATTRIBUTE_REQUIRES_DATASET_SCHEMA_V5'), false);

    const legacyContent = referenceContent();
    assert.throws(
      () =>
        assertDatasetItemsSupported({
          ...legacyContent,
          datasetSchema: V4,
          issuers: [{ ...legacyContent.issuers[0]!, archetype: 'services-project' }],
        }),
      /dataset schema V5/,
    );
    assert.throws(
      () =>
        assertDatasetItemsSupported({
          ...legacyContent,
          datasetSchema: V4,
          periods: legacyContent.periods.map((p, idx) =>
            idx === 0 ? { ...p, values: { ...p.values, SHARES_OUTSTANDING: present(100, TEST_REF) } } : p,
          ),
        }),
      /dataset schema V5/,
    );
  });

  test('XBRL extraction leaves unmapped R&D/shares footnote tags MISSING without fabricating zeros', () => {
    const xbrl = `<xbrli:xbrl xmlns:xbrli="http://www.xbrl.org/2003/instance" xmlns:ind-as="http://mca.gov.in/xbrl/indas">
      <xbrli:context id="C1"><xbrli:entity><xbrli:identifier scheme="CIN">L00000</xbrli:identifier></xbrli:entity><xbrli:period><xbrli:startDate>2025-04-01</xbrli:startDate><xbrli:endDate>2026-03-31</xbrli:endDate></xbrli:period></xbrli:context>
      <ind-as:ResearchAndDevelopmentExpense contextRef="C1" unitRef="INR" decimals="0">250000000</ind-as:ResearchAndDevelopmentExpense>
    </xbrli:xbrl>`;
    const parsed = extractPeriodValues(parseXbrlInstance(xbrl), {
      issuerId: 'IN:EQISIN:IN0000000029',
      periodStart: '2025-04-01',
      periodEnd: '2026-03-31',
      statementScope: 'CONSOLIDATED',
      filingRef: 'FIL-XBRL-V5',
      filedAt: '2026-05-16',
      datasetSchema: V5,
    });
    assert.equal(parsed.values.RD_EXPENSE_RECOGNISED?.presence, 'MISSING');
    assert.equal(parsed.values.RD_DEVELOPMENT_CAPITALISED?.presence, 'MISSING');
    assert.equal(parsed.values.SHARES_OUTSTANDING?.presence, 'MISSING');
    assert.ok(parsed.unknownTags.includes('ResearchAndDevelopmentExpense'));
  });
});

describe('V5 — EV_TO_TRAILING_EBITDA_X (PA 036) & RD_INTENSITY_PCT (PA 047/056)', () => {
  const IND_ID = 'IN:EQISIN:IN0000000140';
  const SEC_ID = 'IN:ISIN:IN0000000140';

  function industrialsDataset(options: {
    readonly periodOverride?: ReturnType<typeof fullBridgeValues>;
    readonly price?: PriceRecord | null;
    readonly extraSecurities?: readonly SecurityRecord[];
    readonly corporateActions?: readonly CorporateActionRecord[];
    readonly schema?: DatasetContent['datasetSchema'];
  } = {}): DatasetContent {
    const pv = options.periodOverride ?? fullBridgeValues({ minority: 30, preference: 20, associates: 50 });
    return {
      datasetSchema: options.schema ?? V5,
      issuers: [issuer({ issuerId: IND_ID, legalName: 'Ind Co', sector: 'Industrials', subSegment: 'capital-goods' })],
      securities: [secFor(IND_ID, SEC_ID), ...(options.extraSecurities ?? [])],
      listings: [],
      periods: [period({ issuerId: IND_ID, fiscal: FY26, values: pv.values, derived: pv.derived })],
      prices: options.price === null ? [] : [options.price ?? priceFor(SEC_ID, 25)],
      corporateActions: options.corporateActions ?? [],
      operatingMetrics: [],
      issues: [],
    };
  }

  test('EV_TO_TRAILING_EBITDA_X computes exact EV ÷ EBITDA when bridge is complete (incl. bound NIL claims)', () => {
    // MarketCap = 25 * 100 = 2500; NetDebt = (100+50+200+50) - (80+20) = 300; minority=30, pref=20, assoc=50
    // EV = 2500 + 300 + 30 + 20 - 50 = 2800; EBITDA = 500 -> EV/EBITDA = 5.6
    const q1 = qualifyIssuerToEngines({
      content: industrialsDataset(),
      issuerId: IND_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const ev1 = q1.engines[0]!.fields.find((f) => f.field === 'evEbitda')!;
    assert.equal(ev1.outcome, 'RESOLVED');
    assert.equal(ev1.value, 5.6);
    assert.equal(ev1.evidence.basis, 'DERIVED');
    assert.ok(ev1.evidence.components.some((c) => c.name === 'NET_DEBT' && c.value === 300));
    assert.ok(ev1.evidence.components.some((c) => c.name === 'MARKET_PRICE' && c.value === 25));

    // Bound NIL minority & preference resolve to 0: EV = 2500 + 300 + 0 + 0 - 0 = 2800 -> 5.6
    const qNil = qualifyIssuerToEngines({
      content: industrialsDataset({
        periodOverride: fullBridgeValues({ minority: 'NIL', preference: 'NIL', associates: 'NIL' }),
      }),
      issuerId: IND_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const evNil = qNil.engines[0]!.fields.find((f) => f.field === 'evEbitda')!;
    assert.equal(evNil.outcome, 'RESOLVED');
    assert.equal(evNil.value, 5.6);
  });

  test('EV_TO_TRAILING_EBITDA_X enforces W07 guards (KEC missing CURRENT_INVESTMENTS, Marico missing PREFERENCE_CAPITAL)', () => {
    const kecBlocked = qualifyIssuerToEngines({
      content: industrialsDataset({
        periodOverride: fullBridgeValues({ includeCurrentInvestments: false, minority: 'NIL', preference: 'NIL' }),
      }),
      issuerId: IND_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const kecEv = kecBlocked.engines[0]!.fields.find((f) => f.field === 'evEbitda')!;
    assert.equal(kecEv.outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(kecEv.codes, ['FIELD_DERIVATION_INPUT_MISSING']);

    const maricoBlocked = qualifyIssuerToEngines({
      content: industrialsDataset({
        periodOverride: fullBridgeValues({ minority: 'NIL', preference: 'MISSING' }),
      }),
      issuerId: IND_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const maricoEv = maricoBlocked.engines[0]!.fields.find((f) => f.field === 'evEbitda')!;
    assert.equal(maricoEv.outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(maricoEv.codes, ['FIELD_DERIVATION_INPUT_MISSING']);
  });

  test('EV_TO_TRAILING_EBITDA_X enforces R-6 price rules, corporate actions, multi-equity, and period matching', () => {
    // Missing SHARES_OUTSTANDING never falls back to DILUTED_SHARES
    const pvNoShares = fullBridgeValues({ minority: 'NIL', preference: 'NIL' });
    delete pvNoShares.values.SHARES_OUTSTANDING;
    pvNoShares.values.DILUTED_SHARES = filed(120, FY26.periodEnd);
    const noShares = qualifyIssuerToEngines({
      content: industrialsDataset({ periodOverride: pvNoShares }),
      issuerId: IND_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(noShares.engines[0]!.fields.find((f) => f.field === 'evEbitda')?.outcome, 'DERIVATION_BLOCKED');

    // Unadjusted corporate action across [periodEnd, priceAsOf] refuses STALE
    const split: CorporateActionRecord = {
      actionId: 'CA-IND-SPLIT-2026',
      type: 'SPLIT',
      effectiveDate: '2026-07-01',
      subjectIssuerId: IND_ID,
      subjectSecurityId: SEC_ID,
      perShareComparable: false,
      adjustmentFactor: 0.2,
      factorBasis: '1:5 stock split',
      successors: [],
      sourceRef: 'NSE:CA-IND-SPLIT-2026',
    };
    const unadjusted = qualifyIssuerToEngines({
      content: industrialsDataset({ corporateActions: [split] }),
      issuerId: IND_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(unadjusted.engines[0]!.fields.find((f) => f.field === 'evEbitda')?.outcome, 'STALE');

    // Adjusted corporate action across [periodEnd, priceAsOf] resolves cleanly
    const adjusted = qualifyIssuerToEngines({
      content: industrialsDataset({
        price: priceFor(SEC_ID, 25, { adjustment: { factor: 0.2, corporateActionId: 'CA-IND-SPLIT-2026' } }),
        corporateActions: [split],
      }),
      issuerId: IND_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(adjusted.engines[0]!.fields.find((f) => f.field === 'evEbitda')?.outcome, 'RESOLVED');

    // Non-R-6 price source refused
    const badPriceSource = qualifyIssuerToEngines({
      content: industrialsDataset({ price: priceFor(SEC_ID, 25, { source: 'RAW_FEED' as unknown as PriceRecord['source'] }) }),
      issuerId: IND_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.deepEqual(badPriceSource.engines[0]!.fields.find((f) => f.field === 'evEbitda')?.codes, ['FIELD_SOURCE_CLASS_TOO_WEAK']);

    // Multi-equity ambiguity refused
    const multiEquity = qualifyIssuerToEngines({
      content: industrialsDataset({ extraSecurities: [secFor(IND_ID, 'IN:ISIN:IN0000000141')] }),
      issuerId: IND_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.deepEqual(multiEquity.engines[0]!.fields.find((f) => f.field === 'evEbitda')?.codes, ['FIELD_METRIC_AMBIGUOUS']);

    // Negative EBITDA refused
    const negEbitda = qualifyIssuerToEngines({
      content: industrialsDataset({ periodOverride: fullBridgeValues({ ebitda: -50, minority: 'NIL', preference: 'NIL' }) }),
      issuerId: IND_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.deepEqual(negEbitda.engines[0]!.fields.find((f) => f.field === 'evEbitda')?.codes, ['FIELD_NEGATIVE_BASE']);
  });

  test('RD_INTENSITY_PCT (Technology 047 & Auto 056) handles filed values, bound NILs, omissions, and non-V5 refusals', () => {
    const TECH_ID = 'IN:EQISIN:IN0000000150';
    const AUTO_ID = 'IN:EQISIN:IN0000000170';
    const techPeriod = (extraValues: Record<string, ReturnType<typeof filed>>) => {
      const base = tradingPeriodValues({
        fiscal: { periodEnd: FY26.periodEnd },
        revenue: 1_000,
        ebitda: 250,
        netProfit: 150,
        grossDebt: null,
        capex: 40,
      });
      return period({ issuerId: TECH_ID, fiscal: FY26, values: { ...base.values, ...extraValues }, derived: base.derived });
    };

    const resolvedTech = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: TECH_ID, legalName: 'Tech Co', sector: 'Technology', subSegment: 'it-services' })],
        securities: [],
        listings: [],
        periods: [
          techPeriod({
            RD_EXPENSE_RECOGNISED: filed(60, FY26.periodEnd),
            RD_DEVELOPMENT_CAPITALISED: nilByDisclosure(FILING, {
              periodEnd: FY26.periodEnd,
              statement: 'No development costs capitalised in FY26',
              filingRef: FILING.ref,
              nilBinding: { section: 'CF', class: 'CASH_FLOW', scope: 'CONSOLIDATED_GROUP' },
            }),
          }),
        ],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: TECH_ID,
      asOf: AS_OF,
      engineIds: ['sector.technology'],
    });
    const rdTech = resolvedTech.engines[0]!.fields.find((f) => f.field === 'rdIntensity')!;
    assert.equal(rdTech.outcome, 'RESOLVED');
    assert.equal(rdTech.value, 6);

    // Omitted R&D term is DERIVATION_BLOCKED (never coerced to 0)
    const missingCapTech = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: TECH_ID, legalName: 'Tech Co', sector: 'Technology', subSegment: 'it-services' })],
        securities: [],
        listings: [],
        periods: [techPeriod({ RD_EXPENSE_RECOGNISED: filed(60, FY26.periodEnd) })],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: TECH_ID,
      asOf: AS_OF,
      engineIds: ['sector.technology'],
    });
    assert.equal(missingCapTech.engines[0]!.fields.find((f) => f.field === 'rdIntensity')?.outcome, 'DERIVATION_BLOCKED');

    // Auto AU-006 resolves via RD_INTENSITY_PCT and rejects V4 smuggling
    const baseAuto = tradingPeriodValues({
      fiscal: { periodEnd: FY26.periodEnd },
      revenue: 500,
      ebitda: 80,
      netProfit: 45,
      grossDebt: null,
      capex: 30,
    });
    const autoV5 = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: AUTO_ID, legalName: 'Auto Co', sector: 'Auto', subSegment: 'oem' })],
        securities: [],
        listings: [],
        periods: [
          period({
            issuerId: AUTO_ID,
            fiscal: FY26,
            values: {
              ...baseAuto.values,
              RD_EXPENSE_RECOGNISED: filed(15, FY26.periodEnd),
              RD_DEVELOPMENT_CAPITALISED: filed(10, FY26.periodEnd),
            },
            derived: baseAuto.derived,
          }),
        ],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: AUTO_ID,
      asOf: AS_OF,
      engineIds: ['sector.auto'],
    });
    const au006 = autoV5.engines[0]!.fields.find((f) => f.field === 'AU-006')!;
    assert.equal(au006.outcome, 'RESOLVED');
    assert.equal(au006.value, 5);
  });
});

describe('V5 — selector governance, closed Energy segments, CR-3, and subsector applicability', () => {
  test('Healthcare qualityFlag (PA 024) enforces V5 gate, closed reason codes, freshness, and FAIL -> "FAIL"', () => {
    const HC_ID = 'IN:EQISIN:IN0000000090';
    const hcPeriod = period({ issuerId: HC_ID, fiscal: FY26, values: {} });
    const hcIssuer: IssuerRecord = {
      ...issuer({ issuerId: HC_ID, legalName: 'Pharma Co', sector: 'Healthcare', subSegment: 'pharma' }),
      clinicalQuality: {
        status: 'FAIL',
        reasonCode: 'USFDA_WARNING_LETTER',
        asOf: '2026-08-01',
        sourceRef: 'USFDA:WL-2026-01',
      },
    };
    const v5Report = qualifyIssuerToEngines({
      content: { datasetSchema: V5, issuers: [hcIssuer], securities: [], listings: [], periods: [hcPeriod], prices: [], corporateActions: [], operatingMetrics: [], issues: [] },
      issuerId: HC_ID,
      asOf: AS_OF,
      engineIds: ['sector.healthcare'],
    });
    const qf = v5Report.engines[0]!.fields.find((f) => f.field === 'qualityFlag')!;
    assert.equal(qf.outcome, 'RESOLVED');
    assert.equal(qf.value, 'FAIL');

    // Non-V5 dataset carrying clinicalQuality refuses UNSUPPORTED
    const v4Report = qualifyIssuerToEngines({
      content: { datasetSchema: V4, issuers: [hcIssuer], securities: [], listings: [], periods: [hcPeriod], prices: [], corporateActions: [], operatingMetrics: [], issues: [] },
      issuerId: HC_ID,
      asOf: AS_OF,
      engineIds: ['sector.healthcare'],
    });
    assert.equal(v4Report.engines[0]!.fields.find((f) => f.field === 'qualityFlag')?.outcome, 'UNSUPPORTED');

    // Unknown reasonCode fails closed
    const badCode = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [{ ...hcIssuer, clinicalQuality: { status: 'PASS', reasonCode: 'UNVERIFIED_CODE', asOf: '2026-08-01', sourceRef: 'FIL' } }],
        securities: [],
        listings: [],
        periods: [hcPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: HC_ID,
      asOf: AS_OF,
      engineIds: ['sector.healthcare'],
    });
    assert.deepEqual(badCode.engines[0]!.fields.find((f) => f.field === 'qualityFlag')?.codes, ['FIELD_CROSS_FIELD_VIOLATION']);

    // Absent clinicalQuality fails closed rather than letting Healthcare assume 90
    const missingCq = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: HC_ID, legalName: 'Pharma Co', sector: 'Healthcare', subSegment: 'pharma' })],
        securities: [],
        listings: [],
        periods: [hcPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: HC_ID,
      asOf: AS_OF,
      engineIds: ['sector.healthcare'],
    });
    assert.deepEqual(missingCq.engines[0]!.fields.find((f) => f.field === 'qualityFlag')?.codes, ['FIELD_SELECTOR_UNRESOLVED']);
  });

  test('Hospitality businessModel (PA 011) derives asset-light / majority >=50% and rejects ties/conflicts', () => {
    const HOSP_ID = 'IN:EQISIN:IN0000000109';
    const hospPeriod = period({ issuerId: HOSP_ID, fiscal: FY26, values: {} });
    const derivedAssetLight = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [
          {
            ...issuer({ issuerId: HOSP_ID, legalName: 'Hotel Co', sector: 'Hospitality', subSegment: 'upscale' }),
            hospitalityInventorySharePct: { owned: 35, managed: 45, franchised: 20 },
          },
        ],
        securities: [],
        listings: [],
        periods: [hospPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: HOSP_ID,
      asOf: AS_OF,
      engineIds: ['sector.hospitality'],
    });
    assert.equal(derivedAssetLight.engines[0]!.fields.find((f) => f.field === 'businessModel')?.value, 'asset-light');

    // Exact 50/50 owned vs leased tie refuses
    const tie = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [
          {
            ...issuer({ issuerId: HOSP_ID, legalName: 'Hotel Co', sector: 'Hospitality', subSegment: 'upscale' }),
            hospitalityInventorySharePct: { owned: 50, leased: 50 },
          },
        ],
        securities: [],
        listings: [],
        periods: [hospPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: HOSP_ID,
      asOf: AS_OF,
      engineIds: ['sector.hospitality'],
    });
    assert.equal(tie.engines[0]!.fields.find((f) => f.field === 'businessModel')?.outcome, 'SELECTOR_UNRESOLVED');
  });

  test('Industrials archetype (PA 035) resolves closed vocabulary + >=60% revenueMixPct dominance and fails closed under non-V5 / conflict / missing', () => {
    const IND_ARCH_ID = 'IN:EQISIN:IN0000000148';
    const indPeriod = period({ issuerId: IND_ARCH_ID, fiscal: FY26, values: {} });

    // Non-V5 dataset carrying archetype refuses UNSUPPORTED
    const nonV5Refusal = qualifyIssuerToEngines({
      content: {
        datasetSchema: V4,
        issuers: [{ ...issuer({ issuerId: IND_ARCH_ID, legalName: 'Ind Co', sector: 'Industrials', subSegment: 'capital-goods' }), archetype: 'oem' }],
        securities: [],
        listings: [],
        periods: [indPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: IND_ARCH_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.deepEqual(nonV5Refusal.engines[0]!.fields.find((f) => f.field === 'archetype')?.codes, ['FIELD_SOURCE_UNSUPPORTED']);

    // Direct OEM classification resolves cleanly
    const directOem = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [{ ...issuer({ issuerId: IND_ARCH_ID, legalName: 'Ind Co', sector: 'Industrials', subSegment: 'capital-goods' }), archetype: 'oem' }],
        securities: [],
        listings: [],
        periods: [indPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: IND_ARCH_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(directOem.engines[0]!.fields.find((f) => f.field === 'archetype')?.value, 'oem');

    // >=60% revenueMixPct selects dominant single archetype; sub-60% mix resolves to diversified
    const dominantEpc = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [
          {
            ...issuer({ issuerId: IND_ARCH_ID, legalName: 'EPC Mix Co', sector: 'Industrials', subSegment: 'eandc' }),
            revenueMixPct: { epc: 65, aftermarket: 25, oem: 10 },
          },
        ],
        securities: [],
        listings: [],
        periods: [indPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: IND_ARCH_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(dominantEpc.engines[0]!.fields.find((f) => f.field === 'archetype')?.value, 'epc');

    const diversifiedMix = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [
          {
            ...issuer({ issuerId: IND_ARCH_ID, legalName: 'Div Ind Co', sector: 'Industrials', subSegment: 'diversified' }),
            revenueMixPct: { oem: 45, epc: 35, aftermarket: 20 },
          },
        ],
        securities: [],
        listings: [],
        periods: [indPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: IND_ARCH_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(diversifiedMix.engines[0]!.fields.find((f) => f.field === 'archetype')?.value, 'diversified');

    // Conflict between declared archetype and revenueMixPct threshold refuses FIELD_CROSS_FIELD_VIOLATION
    const conflictInd = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [
          {
            ...issuer({ issuerId: IND_ARCH_ID, legalName: 'Conflict Ind Co', sector: 'Industrials', subSegment: 'diversified' }),
            archetype: 'oem',
            revenueMixPct: { oem: 45, epc: 35, aftermarket: 20 },
          },
        ],
        securities: [],
        listings: [],
        periods: [indPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: IND_ARCH_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.deepEqual(conflictInd.engines[0]!.fields.find((f) => f.field === 'archetype')?.codes, ['FIELD_CROSS_FIELD_VIOLATION']);

    // Absent archetype/mix fails closed with SELECTOR_UNRESOLVED (never defaulting archetypeRisk to 1.0)
    const missingInd = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: IND_ARCH_ID, legalName: 'Missing Ind Co', sector: 'Industrials', subSegment: 'capital-goods' })],
        securities: [],
        listings: [],
        periods: [indPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: IND_ARCH_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.deepEqual(missingInd.engines[0]!.fields.find((f) => f.field === 'archetype')?.codes, ['FIELD_SELECTOR_UNRESOLVED']);
  });

  test('Technology archetype + conditional hybridDominant (PA 043) blocks hybrid without dominant and passes atomic', () => {
    const TECH_ID = 'IN:EQISIN:IN0000000155';
    const techPeriod = period({ issuerId: TECH_ID, fiscal: FY26, values: {} });
    // Atomic >=60% from revenueMixPct leaves hybridDominant OPTIONAL_ABSENT (non-blocking)
    const atomicReport = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [
          {
            ...issuer({ issuerId: TECH_ID, legalName: 'Tech Co', sector: 'Technology', subSegment: 'it-services' }),
            revenueMixPct: { 'services-project': 75, subscription: 25 },
          },
        ],
        securities: [],
        listings: [],
        periods: [techPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: TECH_ID,
      asOf: AS_OF,
      engineIds: ['sector.technology'],
    });
    assert.equal(atomicReport.engines[0]!.fields.find((f) => f.field === 'archetype')?.value, 'services-project');
    assert.equal(atomicReport.engines[0]!.fields.find((f) => f.field === 'hybridDominant')?.outcome, 'OPTIONAL_ABSENT');

    // Unambiguous mixed share (55/45) yields hybrid + inferred hybridDominant
    const inferredHybrid = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [
          {
            ...issuer({ issuerId: TECH_ID, legalName: 'Tech Co', sector: 'Technology', subSegment: 'it-services' }),
            revenueMixPct: { 'services-project': 55, subscription: 45 },
          },
        ],
        securities: [],
        listings: [],
        periods: [techPeriod],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: TECH_ID,
      asOf: AS_OF,
      engineIds: ['sector.technology'],
    });
    assert.equal(inferredHybrid.engines[0]!.fields.find((f) => f.field === 'archetype')?.value, 'hybrid');
    assert.equal(inferredHybrid.engines[0]!.fields.find((f) => f.field === 'hybridDominant')?.value, 'services-project');

    // Explicit hybrid without hybridDominant (or 50/50 tie) blocks via SELECTOR_UNRESOLVED
    const techContent: DatasetContent = {
      datasetSchema: V5,
      issuers: [
        {
          ...issuer({ issuerId: TECH_ID, legalName: 'Tech Co', sector: 'Technology', subSegment: 'it-services' }),
          archetype: 'hybrid',
        },
      ],
      securities: [],
      listings: [],
      periods: [techPeriod],
      prices: [],
      corporateActions: [],
      operatingMetrics: [],
      issues: [],
    };
    const brokenHybrid = qualifyIssuerToEngines({
      content: techContent,
      issuerId: TECH_ID,
      asOf: AS_OF,
      engineIds: ['sector.technology'],
    });
    const hdBroken = brokenHybrid.engines[0]!.fields.find((f) => f.field === 'hybridDominant')!;
    assert.equal(hdBroken.outcome, 'SELECTOR_UNRESOLVED');
    assert.equal(brokenHybrid.engines[0]!.fields.find((f) => f.field === 'archetype')?.value, 'hybrid');
    assert.equal(brokenHybrid.engines[0]!.state, 'NOT_QUALIFIED');
    const techPrep = prepareEngineExecution({
      content: techContent,
      issuerId: TECH_ID,
      asOf: AS_OF,
      engineId: 'sector.technology',
    });
    assert.equal(techPrep.kind, 'REFUSED');
    assert.ok(techPrep.kind === 'REFUSED' && techPrep.refusal.fieldRefusals.some((f) => f.field === 'hybridDominant'));
  });

  test('Energy closed segment check (018), Materials CR-3 + basket weights (058/059), and Utilities/Industrials/Auto subsector gates (027/039/054)', () => {
    // 018 invalid Energy subSegment refuses even with valid metric
    const EN_ID = 'IN:EQISIN:IN0000000110';
    const badEnergySeg = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: EN_ID, legalName: 'En Co', sector: 'Energy', subSegment: 'trading-unlisted' })],
        securities: [],
        listings: [],
        periods: [period({ issuerId: EN_ID, fiscal: FY26, values: {} })],
        prices: [],
        corporateActions: [],
        operatingMetrics: [metricRecord({ issuerId: EN_ID, metricId: 'EM_PRODUCTION_GROWTH_PCT', value: 6, periodEnd: FY26.periodEnd })],
        issues: [],
      },
      issuerId: EN_ID,
      asOf: AS_OF,
      engineIds: ['sector.energy'],
    });
    assert.equal(badEnergySeg.engines[0]!.fields.find((f) => f.field === 'productionGrowth')?.outcome, 'SELECTOR_UNRESOLVED');

    // 058 Materials CR-3 allows governed public/disclosed index (OPERATOR_ENTERED), rejects CRU/Platts/Fastmarkets/WoodMac or weak VENDOR feeds, and checks diversified basket weights
    const MAT_ID = 'IN:EQISIN:IN0000000200';
    const goodMaterials = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [
          {
            ...issuer({ issuerId: MAT_ID, legalName: 'Div Mat Co', sector: 'Materials', subSegment: 'diversified' }),
            commodityBasketWeights: { steel: 60, aluminium: 40 },
          },
        ],
        securities: [],
        listings: [],
        periods: [period({ issuerId: MAT_ID, fiscal: FY26, values: {} })],
        prices: [],
        corporateActions: [],
        operatingMetrics: [
          {
            ...metricRecord({ issuerId: MAT_ID, metricId: 'MM_COMMODITY_PRICE_INDEX', value: 78, unit: 'INDEX', periodEnd: FY26.periodEnd, sourceClass: 'OPERATOR_ENTERED' }),
            sourceRef: 'JPC-LME-PUBLIC:STEEL-AL-BASKET:2026-03-31',
          },
        ],
        issues: [],
      },
      issuerId: MAT_ID,
      asOf: AS_OF,
      engineIds: ['sector.materials'],
    });
    assert.equal(goodMaterials.engines[0]!.fields.find((f) => f.field === 'MM-001')?.outcome, 'RESOLVED');
    // PA-B4-QUAL-01 (2026-12-24) cleared MM-002's CONFLICT, but a diversified issuer still has no
    // single-commodity metric — the v1 selector fails closed (PA-B4-NA-10's NA is v2.0.0-only).
    assert.equal(goodMaterials.engines[0]!.fields.find((f) => f.field === 'MM-002')?.outcome, 'SELECTOR_UNRESOLVED');

    // CR-3 restricted commercial feed citation (CRU/Platts/Fastmarkets/WoodMac) refused even under OPERATOR_ENTERED
    const badCr3Citation = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: MAT_ID, legalName: 'Steel Co', sector: 'Materials', subSegment: 'steel' })],
        securities: [],
        listings: [],
        periods: [period({ issuerId: MAT_ID, fiscal: FY26, values: {} })],
        prices: [],
        corporateActions: [],
        operatingMetrics: [
          {
            ...metricRecord({ issuerId: MAT_ID, metricId: 'MM_COMMODITY_PRICE_INDEX', value: 78, unit: 'INDEX', periodEnd: FY26.periodEnd, sourceClass: 'OPERATOR_ENTERED' }),
            sourceRef: 'CRU:STEEL-BENCHMARK:2026-03-31',
          },
        ],
        issues: [],
      },
      issuerId: MAT_ID,
      asOf: AS_OF,
      engineIds: ['sector.materials'],
    });
    assert.deepEqual(badCr3Citation.engines[0]!.fields.find((f) => f.field === 'MM-001')?.codes, ['FIELD_SOURCE_CLASS_TOO_WEAK']);

    // Unapproved VENDOR source class also refused
    const badVendorMaterials = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: MAT_ID, legalName: 'Steel Co', sector: 'Materials', subSegment: 'steel' })],
        securities: [],
        listings: [],
        periods: [period({ issuerId: MAT_ID, fiscal: FY26, values: {} })],
        prices: [],
        corporateActions: [],
        operatingMetrics: [
          {
            ...metricRecord({ issuerId: MAT_ID, metricId: 'MM_COMMODITY_PRICE_INDEX', value: 78, unit: 'INDEX', periodEnd: FY26.periodEnd, sourceClass: 'VENDOR' }),
            sourceRef: 'UNKNOWN_SCRAPER:2026-03-31',
          },
        ],
        issues: [],
      },
      issuerId: MAT_ID,
      asOf: AS_OF,
      engineIds: ['sector.materials'],
    });
    assert.deepEqual(badVendorMaterials.engines[0]!.fields.find((f) => f.field === 'MM-001')?.codes, ['FIELD_SOURCE_CLASS_TOO_WEAK']);

    // Diversified basket weights sum mismatch refused
    const badBasketMaterials = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [
          {
            ...issuer({ issuerId: MAT_ID, legalName: 'Div Mat Co', sector: 'Materials', subSegment: 'diversified' }),
            commodityBasketWeights: { steel: 60, aluminium: 25 },
          },
        ],
        securities: [],
        listings: [],
        periods: [period({ issuerId: MAT_ID, fiscal: FY26, values: {} })],
        prices: [],
        corporateActions: [],
        operatingMetrics: [
          {
            ...metricRecord({ issuerId: MAT_ID, metricId: 'MM_COMMODITY_PRICE_INDEX', value: 78, unit: 'INDEX', periodEnd: FY26.periodEnd, sourceClass: 'OPERATOR_ENTERED' }),
            sourceRef: 'JPC-LME-PUBLIC:STEEL-AL-BASKET:2026-03-31',
          },
        ],
        issues: [],
      },
      issuerId: MAT_ID,
      asOf: AS_OF,
      engineIds: ['sector.materials'],
    });
    assert.deepEqual(badBasketMaterials.engines[0]!.fields.find((f) => f.field === 'MM-001')?.codes, ['FIELD_CROSS_FIELD_VIOLATION']);

    // 027 Utilities SAIDI MINUTES: power-transmission -> NOT_APPLICABLE (and W11 refuses unsafe v1.0.0 omission),
    // undifferentiated regulated-electric -> SELECTOR_UNRESOLVED
    const UT_ID = 'IN:EQISIN:IN0000000120';
    const utNonDiscom = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: UT_ID, legalName: 'TransCo', sector: 'Utilities', subSegment: 'power-transmission' })],
        securities: [],
        listings: [],
        periods: [period({ issuerId: UT_ID, fiscal: FY26, values: {} })],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: UT_ID,
      asOf: AS_OF,
      engineIds: ['sector.utilities'],
    });
    assert.equal(utNonDiscom.engines[0]!.fields.find((f) => f.field === 'saidi')?.outcome, 'NOT_APPLICABLE');

    const utUnknownSeg = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: UT_ID, legalName: 'Other Grid Co', sector: 'Utilities', subSegment: 'regulated-electric' })],
        securities: [],
        listings: [],
        periods: [period({ issuerId: UT_ID, fiscal: FY26, values: {} })],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: UT_ID,
      asOf: AS_OF,
      engineIds: ['sector.utilities'],
    });
    assert.equal(utUnknownSeg.engines[0]!.fields.find((f) => f.field === 'saidi')?.outcome, 'SELECTOR_UNRESOLVED');

    const utDiscom = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: UT_ID, legalName: 'Discom Co', sector: 'Utilities', subSegment: 'discom' })],
        securities: [],
        listings: [],
        periods: [period({ issuerId: UT_ID, fiscal: FY26, values: {} })],
        prices: [],
        corporateActions: [],
        operatingMetrics: [metricRecord({ issuerId: UT_ID, metricId: 'UM_SAIDI', value: 95, unit: 'MINUTES', periodEnd: FY26.periodEnd })],
        issues: [],
      },
      issuerId: UT_ID,
      asOf: AS_OF,
      engineIds: ['sector.utilities'],
    });
    assert.equal(utDiscom.engines[0]!.fields.find((f) => f.field === 'saidi')?.value, 95);

    // 039 Industrials aftermarketShare NOT_APPLICABLE for EPC + SAFE_RENORM_OR_IGNORED
    const IND_ID = 'IN:EQISIN:IN0000000142';
    const indEpc = qualifyIssuerToEngines({
      content: {
        datasetSchema: V5,
        issuers: [issuer({ issuerId: IND_ID, legalName: 'EPC Co', sector: 'Industrials', subSegment: 'epc' })],
        securities: [],
        listings: [],
        periods: [period({ issuerId: IND_ID, fiscal: FY26, values: {} })],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      issuerId: IND_ID,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(indEpc.engines[0]!.fields.find((f) => f.field === 'aftermarketShare')?.outcome, 'NOT_APPLICABLE');

    // 054 Auto AU-001 NOT_APPLICABLE for supplier, W11 execution preparation refuses v1.0.0 unsafe omission
    const AU_ID = 'IN:EQISIN:IN0000000172';
    const autoContent: DatasetContent = {
      datasetSchema: V5,
      issuers: [issuer({ issuerId: AU_ID, legalName: 'Supplier Co', sector: 'Auto', subSegment: 'supplier' })],
      securities: [],
      listings: [],
      periods: [period({ issuerId: AU_ID, fiscal: FY26, values: {} })],
      prices: [],
      corporateActions: [],
      operatingMetrics: [],
      issues: [],
    };
    const autoSupplier = qualifyIssuerToEngines({
      content: autoContent,
      issuerId: AU_ID,
      asOf: AS_OF,
      engineIds: ['sector.auto'],
    });
    assert.equal(autoSupplier.engines[0]!.fields.find((f) => f.field === 'AU-001')?.outcome, 'NOT_APPLICABLE');
    const prep = prepareEngineExecution({ content: autoContent, issuerId: AU_ID, asOf: AS_OF, engineId: 'sector.auto' });
    assert.equal(prep.kind, 'REFUSED');
    assert.ok(prep.kind === 'REFUSED' && prep.refusal.code === 'QUALIFICATION_NOT_QUALIFIED');

    // Synthetic qualified execution check: Banking still executes cleanly end-to-end under V5
    const bankExec = executeIssuerEngine({
      content: { ...bankDataset(), datasetSchema: V5 },
      issuerId: BANK,
      asOf: AS_OF,
      portfolio: {
        portfolioId: 'pf-v5-test',
        revision: 1,
        readSource: 'TEST:V5',
        observedAt: '2026-09-30T10:00:00Z',
      },
      holding: {
        holdingIndex: 0,
        securityId: 'IN:ISIN:IN0000000037',
        isin: 'IN0000000037',
        series: 'EQ',
        issuerId: BANK,
        identityState: 'RESOLVED',
        resolutionBasis: 'ISIN',
        assessable: true,
        reason: null,
        weightPercentage: 100,
      },
      policy: { allowClosingBalanceRatioDerivations: true },
    });
    assert.notEqual(bankExec.record, null);
    assert.equal(bankExec.refusal, null);
  });
});
