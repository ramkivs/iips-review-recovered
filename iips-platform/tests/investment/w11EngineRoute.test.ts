/**
 * W-R5 — engine version route (`src/investment/execution/route.ts`) and the v3.0.0 qualification profiles.
 *
 * 1. As shipped: `1.0.0` answers by default. Nine engines still refuse `3.0.0` (never answered by `1.0.0`);
 *    hospitality, healthcare and consumer were promoted by the lean v3.0.0 certification (2026-12-24).
 * 2. Profiles: filed figures from the frozen Technology and Materials sets go through v3 qualification and
 *    dispatch and must give the frozen scores. The other nine use synthetic issuers, which prove wiring only.
 * 3. On: the registry lookup is replaced in this process only. The product has no switch that does this.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';

import * as registry from '../../src/integration/EngineRegistry';
import type { LineItemId } from '../../src/investment/contracts/lineItems';
import type { NumericObservation } from '../../src/investment/contracts/observation';
import { OPERATING_METRICS, type MetricId, type SectorName } from '../../src/investment/contracts/operatingMetrics';
import type { DatasetContent, IssuerRecord } from '../../src/investment/fundamentals/types';
import { TRACKED_ENGINE_PROFILES, TRACKED_ENGINE_PROFILES_V3, getEngineProfileV3 } from '../../src/investment/qualification';
import type { EngineExecutionOutcome, EngineVersionSelection } from '../../src/investment/execution';
import { FILING, FILING_PRIOR, filed, issuer, metricRecord, period } from './w10Fixtures';

/* The execution module reads the registry through this object, so `withV3SwitchedOn` can replace one lookup. */
let v3Lookup: (engineId: string) => unknown = registry.getEngineEntryV3;
const registryPath = require.resolve('../../src/integration/EngineRegistry');
const patched: Record<string, unknown> = {};
for (const key of Object.keys(registry)) {
  const get = key === 'getEngineEntryV3' ? () => (engineId: string) => v3Lookup(engineId) : () => (registry as Record<string, unknown>)[key];
  Object.defineProperty(patched, key, { enumerable: true, get });
}
require.cache[registryPath]!.exports = patched;
const execution = require('../../src/investment/execution') as typeof import('../../src/investment/execution');
const { versionAwareEngineExecutor, executeIssuerEngine, executePortfolioEngines, prepareEngineExecution, routeEngine } = execution;

function withV3SwitchedOn<T>(change: Record<string, unknown>, run: () => T): T {
  v3Lookup = (engineId) => {
    const entry = registry.getEngineEntryV3(engineId);
    return entry === undefined ? undefined : { ...entry, liveQualificationAllowed: true, routingEligible: true, ...change };
  };
  try {
    return run();
  } finally {
    v3Lookup = registry.getEngineEntryV3;
  }
}

const POLICY = { allowClosingBalanceRatioDerivations: true } as const;
const CRORE = 10_000_000;
const UNIT: Readonly<Record<string, number>> = { 'INR crore': CRORE, 'INR million': 1_000_000, 'million shares': 1_000_000, shares: 1 };
const ISSUER = 'IN:EQISIN:IN0000000155';
const SECURITY = 'IN:ISIN:IN0000000155';

/* ------------------------------------------------------------------------------------------- datasets */

interface Case {
  readonly content: DatasetContent;
  readonly asOf: string;
}

function build(spec: {
  readonly sector: SectorName;
  readonly subSegment: string;
  readonly issuerFields?: Partial<IssuerRecord>;
  readonly years: readonly { readonly fiscalYear: number; readonly values: Partial<Record<LineItemId, NumericObservation>>; readonly derived?: Partial<Record<LineItemId, NumericObservation>> }[];
  readonly metrics: Readonly<Partial<Record<MetricId, number>>>;
  readonly priorMetrics?: Readonly<Partial<Record<MetricId, number>>>;
  readonly price: number;
}): Case {
  const last = Math.max(...spec.years.map((year) => year.fiscalYear));
  const asOf = `${last}-04-01`;
  const records = (metrics: Readonly<Partial<Record<MetricId, number>>>, fiscalYear: number) =>
    (Object.entries(metrics) as [MetricId, number][]).map(([metricId, value]) =>
      metricRecord({ issuerId: ISSUER, metricId, value, unit: OPERATING_METRICS[metricId].unit, periodEnd: `${fiscalYear}-03-31`, observedAt: `${fiscalYear}-03-31` }),
    );
  return {
    asOf,
    content: {
      datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V6',
      issuers: [{ ...issuer({ issuerId: ISSUER, legalName: 'Route test issuer', sector: spec.sector, subSegment: spec.subSegment }), ...spec.issuerFields }],
      securities: [{ securityId: SECURITY, issuerId: ISSUER, instrumentType: 'EQUITY', status: 'ASSESSABLE', statusReason: null }],
      listings: [],
      periods: spec.years.map((year) =>
        period({
          issuerId: ISSUER,
          fiscal: { periodStart: `${year.fiscalYear - 1}-04-01`, periodEnd: `${year.fiscalYear}-03-31`, fiscalYear: year.fiscalYear },
          filedAt: `${year.fiscalYear}-03-31`,
          ref: year.fiscalYear === last ? FILING : FILING_PRIOR,
          values: year.values,
          ...(year.derived === undefined ? {} : { derived: year.derived }),
        }),
      ),
      prices: [{ securityId: SECURITY, value: spec.price, currency: 'INR', asOf: `${last}-03-31`, kind: 'CLOSE', source: 'DATASET_EOD', sourceRef: 'route-test', adjustment: null }],
      corporateActions: [],
      operatingMetrics: [...records(spec.metrics, last), ...records(spec.priorMetrics ?? {}, last - 1)],
      issues: [],
    } as unknown as DatasetContent,
  };
}

interface FrozenRecord {
  readonly recordId: string;
  readonly fiscalYear: string;
  readonly periodEnd: string;
  readonly subSegment: string;
  readonly archetype?: string;
  readonly figures: Readonly<Record<string, { readonly presence: string; readonly value: number | null; readonly unit?: string | null }>>;
  readonly price: { readonly close: number };
  readonly commodityPrice?: { readonly value: number; readonly basket?: readonly { readonly line: string; readonly weightPct: number }[] };
  readonly inputs: Readonly<Record<string, number>>;
  readonly notApplicableFields: readonly string[];
  readonly composite: number;
  readonly verdict: string;
}

function frozen(sector: string): readonly FrozenRecord[] {
  const path = resolvePath(__dirname, `../../../docs/integration/artifacts/w11-de-2026-12-04/${sector}-e06-frozen-dataset.json`);
  return (JSON.parse(readFileSync(path, 'utf8')) as { records: FrozenRecord[] }).records;
}

const LINES: readonly (readonly [LineItemId, string])[] = [
  ['REVENUE_FROM_OPERATIONS', 'revenueFromOperations'],
  ['PROFIT_BEFORE_TAX', 'profitBeforeTax'],
  ['FINANCE_COSTS', 'financeCosts'],
  ['DEPRECIATION_AND_AMORTISATION', 'depreciationAndAmortisation'],
  ['OPERATING_CASH_FLOW', 'operatingCashFlow'],
  ['CAPITAL_EXPENDITURE', 'capitalExpenditure'],
  ['TOTAL_EQUITY', 'totalEquity'],
  ['SHORT_TERM_BORROWINGS', 'borrowingsCurrent'],
  ['LONG_TERM_BORROWINGS', 'borrowingsNonCurrent'],
  ['CASH_AND_CASH_EQUIVALENTS', 'cashAndCashEquivalents'],
  ['CURRENT_INVESTMENTS', 'currentInvestments'],
  ['NON_CONTROLLING_INTEREST', 'nonControllingInterest'],
  ['PREFERENCE_CAPITAL', 'preferenceCapital'],
  ['INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES', 'associatesAndJointVentures'],
  ['INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES', 'investmentsInAssociatesAndJointVentures'],
];

/**
 * The company's filed figures as a dataset. A nil line is entered as zero; current maturities sit inside current
 * borrowings. The filing and the price are both dated at the year end: qualification refuses a price older than
 * the filing, and the frozen scores use the year-end close.
 */
function fromFilings(record: FrozenRecord, sector: 'Technology' | 'Materials'): Case {
  const { figures } = record;
  const fiscalYear = Number(record.periodEnd.slice(0, 4));
  const end = record.periodEnd;
  const amount = (name: string) => {
    const figure = figures[name];
    if (figure === undefined || figure.value === null) return 0;
    const scale = UNIT[figure.unit ?? ''];
    if (scale === undefined) throw new Error(`${record.recordId} ${name}: unknown unit ${String(figure.unit)}`);
    return figure.value * scale;
  };
  const values: Partial<Record<LineItemId, NumericObservation>> = {};
  for (const [line, name] of LINES) if (figures[name] !== undefined) values[line] = filed(amount(name), end);
  values.LEASE_LIABILITIES = filed(amount('leaseLiabilitiesCurrent') + amount('leaseLiabilitiesNonCurrent'), end);
  values.CURRENT_MATURITIES_OF_LONG_TERM_DEBT = filed(0, end);
  values.SHARES_OUTSTANDING = filed(amount('sharesOutstanding'), end);
  const ebitda = amount('profitBeforeTax') + amount('financeCosts') + amount('depreciationAndAmortisation');
  const metrics: Partial<Record<MetricId, number>> = {};
  if (sector === 'Technology') {
    metrics.TM_TOP10_CUSTOMER_PCT = record.inputs['TM-010']!;
    metrics.TM_GROSS_MARGIN_PCT = record.inputs['TM-008']!;
  } else {
    metrics.MM_COMMODITY_PRICE_INDEX = record.commodityPrice!.value;
    const production = ({ steel: 'MM_STEEL_PRODUCTION_KT', cement: 'MM_CEMENT_PRODUCTION_KT', aluminium: 'MM_ALUMINIUM_PRODUCTION_KT' } as Record<string, MetricId>)[record.subSegment];
    if (production !== undefined) metrics[production] = record.inputs['MM-002']!;
  }
  const basket = record.commodityPrice?.basket;
  return build({
    sector,
    subSegment: record.subSegment,
    issuerFields: {
      ...(record.archetype === undefined ? {} : { archetype: record.archetype }),
      ...(basket === undefined ? {} : { commodityBasketWeights: Object.fromEntries(basket.map((entry) => [entry.line, entry.weightPct])) }),
    },
    years: [
      ...(figures.priorYearRevenueFromOperations === undefined
        ? []
        : [{ fiscalYear: fiscalYear - 1, values: { REVENUE_FROM_OPERATIONS: filed(amount('priorYearRevenueFromOperations'), `${fiscalYear - 1}-03-31`, FILING_PRIOR) } }]),
      { fiscalYear, values, derived: { EBITDA: filed(ebitda, end), EBIT: filed(amount('profitBeforeTax') + amount('financeCosts'), end) } },
    ],
    metrics,
    price: record.price.close,
  });
}

/** A statement set that supplies every line item any v3.0.0 derivation reads. Synthetic. */
function syntheticYears() {
  return [2024, 2025, 2026].map((fiscalYear, index) => {
    const end = `${fiscalYear}-03-31`;
    const revenue = (800 + index * 100) * CRORE;
    const f = (share: number) => filed(revenue * share, end, fiscalYear === 2026 ? FILING : FILING_PRIOR);
    return {
      fiscalYear,
      values: {
        REVENUE_FROM_OPERATIONS: f(1), TOTAL_INCOME: f(1), OTHER_INCOME: f(0), PROFIT_BEFORE_TAX: f(0.13), FINANCE_COSTS: f(0.02),
        DEPRECIATION_AND_AMORTISATION: f(0.05), TAX_EXPENSE: f(0.03), NET_PROFIT: f(0.1), NET_PROFIT_ATTRIBUTABLE_TO_OWNERS: f(0.1),
        CAPITAL_EXPENDITURE: f(0.04), OPERATING_CASH_FLOW: f(0.14), TOTAL_ASSETS: f(1.2), TOTAL_EQUITY: f(0.6), TRADE_RECEIVABLES: f(0.15),
        CASH_AND_CASH_EQUIVALENTS: f(0.05), CURRENT_INVESTMENTS: f(0), NON_CONTROLLING_INTEREST: f(0), PREFERENCE_CAPITAL: f(0),
        INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES: f(0), SHORT_TERM_BORROWINGS: f(0.1), CURRENT_MATURITIES_OF_LONG_TERM_DEBT: f(0.02),
        LONG_TERM_BORROWINGS: f(0.2), LEASE_LIABILITIES: f(0.03), RD_EXPENSE_RECOGNISED: f(0.02), RD_DEVELOPMENT_CAPITALISED: f(0),
        MANAGEMENT_AND_FRANCHISE_FEE_REVENUE: f(0.1), LEASE_PRINCIPAL_PAID: f(0.005), PRINCIPAL_LEASE_PAYMENTS: f(0.005), SHARES_OUTSTANDING: filed(50 * CRORE, end),
      } as Partial<Record<LineItemId, NumericObservation>>,
      derived: { EBITDA: f(0.2), EBIT: f(0.15) },
    };
  });
}

interface Synthetic {
  readonly name: string;
  readonly engineId: string;
  readonly sector: SectorName;
  readonly subSegment: string;
  readonly issuerFields?: Partial<IssuerRecord>;
  readonly metrics: Readonly<Partial<Record<MetricId, number>>>;
  readonly priorMetrics?: Readonly<Partial<Record<MetricId, number>>>;
  readonly notApplicable: readonly string[];
}

const SYNTHETIC: readonly Synthetic[] = [
  { name: 'carmaker', engineId: 'sector.auto', sector: 'Auto', subSegment: 'oem', metrics: { AU_PRODUCTION_VOLUME: 500_000, AU_CAPACITY_UTILISATION: 82, AU_MARKET_SHARE: 14 }, notApplicable: [] },
  { name: 'asset manager', engineId: 'sector.capital-markets', sector: 'Capital Markets', subSegment: 'asset-management', metrics: { CM_AUM: 500_000, CM_COST_TO_INCOME: 35, CM_RECURRING_REVENUE_PCT: 90, CM_MARKET_SHARE: 11 }, priorMetrics: { CM_AUM: 430_000 }, notApplicable: [] },
  { name: 'broker', engineId: 'sector.capital-markets', sector: 'Capital Markets', subSegment: 'brokerage', metrics: { CM_COST_TO_INCOME: 45, CM_RECURRING_REVENUE_PCT: 50, CM_MARKET_SHARE: 6 }, notApplicable: ['CM-001', 'CM-002'] },
  { name: 'staples', engineId: 'sector.consumer', sector: 'Consumer', subSegment: 'staples', metrics: { CM_PRICE_CONTRIBUTION_PCT: 3 }, notApplicable: [] },
  { name: 'hospital', engineId: 'sector.healthcare', sector: 'Healthcare', subSegment: 'hospital', issuerFields: { clinicalQuality: { status: 'PASS', reasonCode: 'CDSCO_WHO_GMP_CLEAN', asOf: '2026-03-31', sourceRef: 'synthetic' } as unknown as IssuerRecord['clinicalQuality'] }, metrics: { HC_OCCUPANCY: 68 }, notApplicable: ['HC-012'] },
  { name: 'drug maker', engineId: 'sector.healthcare', sector: 'Healthcare', subSegment: 'pharma', issuerFields: { clinicalQuality: { status: 'PASS', reasonCode: 'CDSCO_WHO_GMP_CLEAN', asOf: '2026-03-31', sourceRef: 'synthetic' } as unknown as IssuerRecord['clinicalQuality'] }, metrics: { HC_RECURRING_REVENUE_PCT: 70 }, notApplicable: ['HC-001'] },
  { name: 'hotels', engineId: 'sector.hospitality', sector: 'Hospitality', subSegment: 'hotels', issuerFields: { businessModel: 'owned' }, metrics: { HM_OCCUPANCY: 75, HM_REVPAR: 6_000, HM_LFL_REVPAR_GROWTH_PCT: 9, HM_GOP_MARGIN_PCT: 42 }, notApplicable: [] },
  { name: 'life insurer', engineId: 'sector.insurance', sector: 'Insurance', subSegment: 'life', metrics: { IM_SOLVENCY: 1.98, IM_APE: 56_970, IM_VNB: 9_583, IM_PERSISTENCY: 77, IM_EXPENSE_RATIO_PCT: 15 }, notApplicable: ['IM-001'] },
  { name: 'general insurer', engineId: 'sector.insurance', sector: 'Insurance', subSegment: 'general', metrics: { IM_SOLVENCY: 2.6, IM_COMBINED_RATIO: 103, IM_EXPENSE_RATIO_PCT: 22 }, notApplicable: ['IM-003', 'IM-004', 'IM-005'] },
  { name: 'telecom operator', engineId: 'sector.telecom', sector: 'Telecom', subSegment: 'wireless', metrics: { TL_ARPU: 178, TL_SUBSCRIBERS: 326_000_000 }, notApplicable: [] },
];

function synthetic(entry: Synthetic): Case {
  return build({ ...entry, years: syntheticYears(), price: 60 });
}

function prepareV3({ content, asOf }: Case) {
  return prepareEngineExecution({ content, issuerId: ISSUER, asOf, policy: POLICY, profiles: TRACKED_ENGINE_PROFILES_V3 });
}

function dispatchV3(target: Case) {
  const plan = prepareV3(target);
  assert.equal(plan.kind, 'PREPARED', JSON.stringify(plan));
  if (plan.kind !== 'PREPARED') throw new Error('unreachable');
  const outcome = versionAwareEngineExecutor().execute({
    engineId: plan.engineId,
    requestId: plan.requestId,
    inputs: plan.inputs,
    engineVersion: '3.0.0',
    ...(plan.notApplicableFields === undefined ? {} : { notApplicableFields: plan.notApplicableFields }),
  });
  return { plan, outcome };
}

const HOLDING = { holdingIndex: 0, securityId: SECURITY, isin: 'IN0000000155', series: 'EQ', issuerId: ISSUER, identityState: 'RESOLVED', resolutionBasis: 'ISIN', assessable: true, reason: null, weightPercentage: 100 } as const;
const PORTFOLIO = { portfolioId: 'pf-route', revision: 1, readSource: 'synthetic', observedAt: '2026-04-01T00:00:00Z', holdings: [HOLDING] } as const;

function run({ content, asOf }: Case, engineVersions?: EngineVersionSelection, executor?: ReturnType<typeof versionAwareEngineExecutor>) {
  return executePortfolioEngines({
    content, asOf, policy: POLICY, portfolio: PORTFOLIO,
    ...(engineVersions === undefined ? {} : { engineVersions }),
    ...(executor === undefined ? {} : { executor }),
  });
}

const TECH = fromFilings(frozen('technology')[0]!, 'Technology');
/** Scores on both versions, so a silent switch between them would show. */
const MANAGER = synthetic(SYNTHETIC.find((entry) => entry.name === 'asset manager')!);
const V3_IDS = registry.CERTIFIED_ENGINES_V3.map((entry) => entry.engineId);

/* ------------------------------------------------------------------------------------------------ off */

describe('W-R5 route — as shipped, 1.0.0 answers by default; eight 3.0.0 engines off, one routing-eligible-but-live-disabled, three lean-certified', () => {
  test('every engine runs 1.0.0 unless asked, with no change to what it is given', () => {
    for (const { engineId } of TRACKED_ENGINE_PROFILES) assert.deepEqual(routeEngine(engineId), { ok: true, engineVersion: '1.0.0' });
    const report = JSON.stringify(run(MANAGER));
    assert.equal(run(MANAGER).executions[0]?.engineVersion, '1.0.0');
    assert.equal(JSON.stringify(run(MANAGER, {})), report);
    assert.equal(JSON.stringify(run(MANAGER, { 'sector.capital-markets': '1.0.0' })), report);
  });

  test('the eight fully-off 3.0.0 engines and the one routing-eligible-but-live-disabled engine are refused by name; the three lean-certified answer', () => {
    assert.equal(V3_IDS.length, 12);
    const PROMOTED = new Set(['sector.hospitality', 'sector.healthcare', 'sector.consumer']);
    const ROUTING_ELIGIBLE_LIVE_DISABLED = new Set(['sector.technology']);
    for (const engineId of V3_IDS) {
      const route = routeEngine(engineId, { [engineId]: '3.0.0' });
      if (PROMOTED.has(engineId)) {
        assert.equal(route.ok, true, `${engineId} was promoted by the lean v3.0.0 certification (2026-12-24)`);
        continue;
      }
      assert.equal(route.ok, false, engineId);
      if (route.ok) continue;
      assert.equal(route.code, 'ENGINE_VERSION_NOT_ROUTABLE');
      if (ROUTING_ELIGIBLE_LIVE_DISABLED.has(engineId)) {
        // Technology was switched on for routing (routingEligible: true) but live qualification
        // is still off: refused on the liveQualificationAllowed flag alone, never on routingEligible.
        assert.match(route.detail, /liveQualificationAllowed is false/);
        assert.doesNotMatch(route.detail, /routingEligible is false/);
        continue;
      }
      assert.match(route.detail, /liveQualificationAllowed is false; routingEligible is false/);
    }
  });

  test('a refused 3.0.0 request runs no engine at all', () => {
    let calls = 0;
    const report = run(TECH, { 'sector.technology': '3.0.0' }, { execute: () => { calls += 1; throw new Error('must not run'); } });
    assert.equal(calls, 0);
    assert.equal(report.executions.length, 0);
    assert.deepEqual(report.refusals.map((refusal) => [refusal.code, refusal.engineId]), [['ENGINE_VERSION_NOT_ROUTABLE', 'sector.technology']]);
  });

  test('a version or engine that does not exist is refused, not run on 1.0.0', () => {
    for (const engineId of ['sector.banking', 'sector.unknown']) {
      const route = routeEngine(engineId, { [engineId]: '3.0.0' });
      assert.equal(route.ok ? null : route.code, 'ENGINE_VERSION_UNKNOWN');
    }
    for (const version of ['2.0.0', '3.0', '', null, undefined]) {
      const route = routeEngine('sector.technology', { 'sector.technology': version } as never);
      assert.equal(route.ok ? null : route.code, 'ENGINE_VERSION_UNKNOWN', String(version));
    }
    const typo = run(TECH, { 'sector.tecnology': '3.0.0' });
    assert.equal(typo.executions.length, 0);
    assert.equal(typo.refusals[0]?.code, 'ENGINE_VERSION_UNKNOWN');
  });

  test('a caller-supplied v3 profile set is scored by the v3 engine, never by 1.0.0 under a 3.0.0 label', () => {
    const request = { content: MANAGER.content, issuerId: ISSUER, asOf: MANAGER.asOf, portfolio: PORTFOLIO, holding: HOLDING, policy: POLICY, profiles: TRACKED_ENGINE_PROFILES_V3 };
    const { record, refusal } = executeIssuerEngine(request as never);
    assert.equal(refusal, null);
    assert.equal(record?.engineVersion, '3.0.0');
    assert.equal((record?.output.provenance as { engineVersion?: string } | null)?.engineVersion, '3.0.0');
    assert.equal(executeIssuerEngine({ ...request, engineVersions: {} } as never).refusal?.code, 'ENGINE_VERSION_UNKNOWN');
  });

  test('selecting a version for another sector leaves this holding alone', () => {
    assert.equal(JSON.stringify(run(MANAGER, { 'sector.auto': '3.0.0' })), JSON.stringify(run(MANAGER)));
  });
});

/* ------------------------------------------------------------------------------------------- profiles */

describe('W-R5 — v3.0.0 qualification profiles', () => {
  test('one profile per v3 registry entry, at its version and calibration', () => {
    assert.deepEqual(
      TRACKED_ENGINE_PROFILES_V3.map((p) => [p.engineId, p.engineVersion, p.calibrationVersion]),
      registry.CERTIFIED_ENGINES_V3.map((e) => [e.engineId, e.engineVersion, e.calibrationProfile]),
    );
  });

  /*
   * SAIL FY25 is left out: it prints a non-controlling interest of -0.01 crore, and the enterprise-value derivation
   * shared with v1.0.0 refuses any negative one. The next test pins that.
   */
  for (const [sector, count] of [['Technology', 12], ['Materials', 16]] as const) {
    test(`${sector}: ${count} frozen company-years come out of the filed figures at their frozen score`, () => {
      const records = frozen(sector.toLowerCase()).filter((record) => record.recordId !== 'SAIL-FY25');
      assert.equal(records.length, count);
      for (const record of records) {
        const { plan, outcome } = dispatchV3(fromFilings(record, sector));
        assert.equal(outcome.state, 'COMPLETED', `${record.recordId}: ${outcome.reason}`);
        assert.equal(outcome.composite, record.composite, record.recordId);
        assert.equal(outcome.verdict, record.verdict, record.recordId);
        assert.deepEqual([...(plan.notApplicableFields ?? [])], [...record.notApplicableFields].sort(), record.recordId);
      }
    });
  }

  test('Materials: SAIL FY25 is refused on its negative non-controlling interest, and on nothing else', () => {
    const plan = prepareV3(fromFilings(frozen('materials').find((record) => record.recordId === 'SAIL-FY25')!, 'Materials'));
    assert.equal(plan.kind, 'REFUSED');
    if (plan.kind !== 'REFUSED') return;
    assert.deepEqual(plan.refusal.fieldRefusals.map((row) => [row.field, ...row.codes]), [['MM-008', 'FIELD_NEGATIVE_BASE']]);
  });

  for (const entry of SYNTHETIC) {
    test(`${entry.engineId} (${entry.name}): qualifies, dispatches on 3.0.0, and blocks when any metric is missing`, () => {
      const { plan, outcome } = dispatchV3(synthetic(entry));
      assert.equal(outcome.state, 'COMPLETED', outcome.reason);
      assert.equal(outcome.provenance.engineVersion, '3.0.0');
      assert.equal(typeof outcome.composite, 'number');
      assert.deepEqual([...(plan.notApplicableFields ?? [])], [...entry.notApplicable]);
      for (const metricId of Object.keys(entry.metrics) as MetricId[]) {
        const metrics = { ...entry.metrics };
        delete metrics[metricId];
        assert.equal(prepareV3(synthetic({ ...entry, metrics })).kind, 'REFUSED', `${metricId} missing must block`);
      }
    });
  }

  test('telecom receives subscribers in millions', () => {
    const { plan } = dispatchV3(synthetic(SYNTHETIC.find((entry) => entry.engineId === 'sector.telecom')!));
    assert.equal(plan.inputs['TL-002'], 326);
  });

  test('energy and utilities block on the one input no dataset field holds', () => {
    for (const [engineId, field] of [['sector.energy', 'commodityExposure'], ['sector.utilities', 'regulatoryPosture']] as const) {
      const row = getEngineProfileV3(engineId)!.fields.find((candidate) => candidate.field === field)!;
      assert.deepEqual([row.requirement, row.source.kind], ['REQUIRED', 'NONE']);
    }
  });

  test('technology leaves out NRR and recurring revenue even when published, and refuses other subsegments', () => {
    const record = frozen('technology')[0]!;
    const base = fromFilings(record, 'Technology');
    const published = { ...base, content: { ...base.content, operatingMetrics: [...base.content.operatingMetrics, metricRecord({ issuerId: ISSUER, metricId: 'TM_NRR', value: 110, periodEnd: record.periodEnd, observedAt: record.periodEnd, unit: OPERATING_METRICS.TM_NRR.unit })] } };
    const { plan, outcome } = dispatchV3(published);
    assert.equal(outcome.composite, record.composite);
    assert.equal('nrr' in plan.inputs, false);
    const saas = { ...base, content: { ...base.content, issuers: [{ ...base.content.issuers[0]!, subSegment: 'saas' }] } };
    assert.equal(prepareV3(saas).kind, 'REFUSED');
  });
});

/* ------------------------------------------------------------------------------------------------- on */

describe('W-R5 route — behaviour once an engine is switched on (registry lookup replaced in this test only)', () => {
  const ask = { 'sector.technology': '3.0.0' } as const;

  test('3.0.0 answers, says so, and records what it was told is not applicable', () => {
    const report = withV3SwitchedOn({}, () => run(TECH, ask));
    const record = report.executions[0]!;
    assert.equal(record.engineVersion, '3.0.0');
    assert.equal(record.output.composite, 63.8);
    assert.deepEqual(record.notApplicableFields, ['nrr', 'recurringRevenuePct']);
  });

  test('switched on is still opt-in, and switching off or not asking gives the same 1.0.0 answer as before', () => {
    const askManager = { 'sector.capital-markets': '3.0.0' } as const;
    const before = JSON.stringify(run(MANAGER));
    assert.equal(run(MANAGER).executions[0]?.engineVersion, '1.0.0');
    assert.equal(JSON.stringify(withV3SwitchedOn({}, () => run(MANAGER))), before);
    assert.equal(withV3SwitchedOn({}, () => run(MANAGER, askManager)).executions[0]?.engineVersion, '3.0.0');
    assert.equal(JSON.stringify(run(MANAGER)), before);
    assert.deepEqual(run(MANAGER, askManager).refusals.map((refusal) => refusal.code), ['ENGINE_VERSION_NOT_ROUTABLE']);
    assert.equal(run(MANAGER, askManager).executions.length, 0);
  });

  test('each of the three conditions is enough to keep it off', () => {
    for (const change of [{ verificationStatus: 'PENDING_VERIFICATION' }, { liveQualificationAllowed: false }, { routingEligible: false }]) {
      const report = withV3SwitchedOn(change, () => run(TECH, ask));
      assert.equal(report.executions.length, 0);
      assert.equal(report.refusals[0]?.code, 'ENGINE_VERSION_NOT_ROUTABLE', JSON.stringify(change));
    }
  });

  test('an issuer 3.0.0 cannot score is refused, not scored by 1.0.0', () => {
    const noMargin = { ...TECH, content: { ...TECH.content, operatingMetrics: TECH.content.operatingMetrics.filter((record) => record.metricId !== 'TM_GROSS_MARGIN_PCT') } };
    const seen: (string | undefined)[] = [];
    const real = versionAwareEngineExecutor();
    const report = withV3SwitchedOn({}, () => run(noMargin, ask, { execute: (request) => { seen.push(request.engineVersion); return real.execute(request); } }));
    assert.equal(report.executions.length, 0);
    assert.equal(report.refusals[0]?.code, 'QUALIFICATION_NOT_QUALIFIED');
    assert.deepEqual(seen, []);
  });

  test('an auto supplier result is refused because only carmakers are verified', () => {
    const supplier = synthetic({ ...SYNTHETIC[0]!, subSegment: 'supplier', metrics: { AU_CAPACITY_UTILISATION: 82, AU_MARKET_SHARE: 14 } });
    const auto = { 'sector.auto': '3.0.0' } as const;
    assert.equal(withV3SwitchedOn({}, () => run(supplier, auto)).refusals[0]?.code, 'ENGINE_RESULT_NOT_VERIFIED');
    assert.equal(withV3SwitchedOn({}, () => run(synthetic(SYNTHETIC[0]!), auto)).executions[0]?.engineVersion, '3.0.0');
  });

  test('a result that came from another version is refused', () => {
    const wrong = { execute: (): EngineExecutionOutcome => ({ state: 'COMPLETED', verdict: 'Hold', composite: 50, provenance: { engineVersion: '1.0.0' } }) };
    const result = withV3SwitchedOn({}, () => executeIssuerEngine({ content: TECH.content, issuerId: ISSUER, asOf: TECH.asOf, portfolio: PORTFOLIO, holding: HOLDING, policy: POLICY, executor: wrong, engineVersions: ask } as never));
    assert.equal(result.record, null);
    assert.equal(result.refusal?.code, 'ENGINE_RESULT_NOT_VERIFIED');
  });
});
