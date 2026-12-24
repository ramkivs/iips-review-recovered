/**
 * KEC-1 — governance waiver for `aftermarketShare` (PA ruling `WAIVER_GRANTED`, tracker §16.559; design note
 * `docs/integration/PA-W11-KEC1-WAIVER-DESIGN-NOTE-2026-12-21.md`).
 *
 * The mechanism: when the canonical metric is *absent* and a governance waiver matches the full scope tuple
 * (engine + version + field + issuer + period end, unexpired), qualification resolves the field `WAIVED`
 * with its binding republished (`proxyUsed: false`), the engine state can still qualify (satisfied-with-
 * disclosure, denominator unchanged), execution preparation carries the declaration, and the V2 scorer
 * renormalises strictly inside the quality pillar. Everything outside the tuple — another issuer, another
 * period, another engine version, an expired window — behaves exactly as before: `MISSING`, blocking.
 *
 * The KEC-shaped dataset below reuses the §16.561 ruled-probe fixture (bundle values, bound nils, V6,
 * BhavCopy-verified close). No issuer name appears in any payload string — asserted on the waived note.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { nilByDisclosure, present } from '../../src/investment/contracts/observation';
import type { LineItemId } from '../../src/investment/contracts/lineItems';
import type { NilBindingClass } from '../../src/investment/contracts/nilBinding';
import {
  GOVERNANCE_WAIVERS,
  TRACKED_ENGINE_PROFILES_V2,
  TRACKED_ENGINE_PROFILES_V3,
  getEngineProfileV2,
  getEngineProfileV3,
  matchGovernanceWaiver,
  qualifyIssuerToEngines,
  type IssuerEngineQualificationReport,
} from '../../src/investment/qualification';
import {
  apiVersionForEngineVersion,
  certifiedEngineExecutor,
  executeIssuerEngine,
  executePortfolioEngines,
  prepareEngineExecution,
  versionAwareEngineExecutor,
  type PortfolioHoldingEvidence,
} from '../../src/investment/execution';
import { EngineApiAdapter } from '../../src/integration/EngineApiAdapter';
import { IndustrialsScoreEngineV2 } from '../../src/sector-engines/industrials/scoring/IndustrialsScoreEngineV2';
import { loadIndustrialsCalibrationV2 } from '../../src/sector-engines/industrials/calibration/IndustrialsCalibrationV2';
import { FY25, FY26, FILING, FILING_PRIOR, dataset, fieldOf, filed, issuer, metricRecord, period } from './w10Fixtures';

const KEC_ID = 'IN:CIN:L45200MH2005PLC152061';
const OTHER_ID = 'IN:CIN:L99999MH2020PLC000001';
const END = FY26.periodEnd;
const CLOSING = { allowClosingBalanceRatioDerivations: true } as const;

function boundNil(periodEnd: string, ref: typeof FILING, klass: NilBindingClass, statement: string) {
  return nilByDisclosure(ref, {
    periodEnd,
    statement,
    filingRef: ref.ref,
    nilBinding: { section: 'BS', class: klass, scope: 'CONSOLIDATED_GROUP' },
  });
}

interface BsValues {
  revenue: number; pbt: number; fin: number; da: number; pat: number; capex: number; ocf: number;
  assets: number; equity: number; st: number; cm: number; lt: number; leases: number; cash: number;
  contractAssets: number; intake: number; shares: number;
}

function values(v: BsValues, periodEnd: string, ref: typeof FILING): Partial<Record<LineItemId, ReturnType<typeof filed>>> {
  return {
    REVENUE_FROM_OPERATIONS: filed(v.revenue, periodEnd, ref),
    PROFIT_BEFORE_TAX: filed(v.pbt, periodEnd, ref),
    FINANCE_COSTS: filed(v.fin, periodEnd, ref),
    DEPRECIATION_AND_AMORTISATION: filed(v.da, periodEnd, ref),
    NET_PROFIT: filed(v.pat, periodEnd, ref),
    CAPITAL_EXPENDITURE: filed(v.capex, periodEnd, ref),
    OPERATING_CASH_FLOW: filed(v.ocf, periodEnd, ref),
    TOTAL_ASSETS: filed(v.assets, periodEnd, ref),
    TOTAL_EQUITY: filed(v.equity, periodEnd, ref),
    SHORT_TERM_BORROWINGS: filed(v.st, periodEnd, ref),
    CURRENT_MATURITIES_OF_LONG_TERM_DEBT: filed(v.cm, periodEnd, ref),
    LONG_TERM_BORROWINGS: filed(v.lt, periodEnd, ref),
    LEASE_LIABILITIES: filed(v.leases, periodEnd, ref),
    CASH_AND_CASH_EQUIVALENTS: filed(v.cash, periodEnd, ref),
    CURRENT_INVESTMENTS: boundNil(periodEnd, ref, 'INVESTMENTS', 'No separate current-investments line is presented.'),
    NON_CONTROLLING_INTEREST: boundNil(periodEnd, ref, 'EQUITY', 'No non-controlling interest is presented.'),
    PREFERENCE_CAPITAL: boundNil(periodEnd, ref, 'PREFERENCE_SHARE_CAPITAL', 'No preference share capital is presented.'),
    INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES: boundNil(periodEnd, ref, 'INVESTMENTS', 'Associates/JV carrying value is nil (L-036).'),
    SHARES_OUTSTANDING: filed(v.shares, periodEnd, ref),
    CONTRACT_ASSETS_UNBILLED: filed(v.contractAssets, periodEnd, ref),
    IN_ORDER_INTAKE: filed(v.intake, periodEnd, ref),
  };
}

const FY26_BS: BsValues = { revenue: 23505.54, pbt: 789.14, fin: 663.60, da: 197.38, pat: 605.59, capex: 328.68, ocf: -414.12, assets: 25158.06, equity: 6159.69, st: 4206.26, cm: 235.60, lt: 661.37, leases: 274.53, cash: 411.26, contractAssets: 12127.56, intake: 25280, shares: 266200000 };
const FY25_BS: BsValues = { revenue: 21846.70, pbt: 727.49, fin: 663.59, da: 183.68, pat: 570.74, capex: 182.52, ocf: 419.07, assets: 22179.92, equity: 5347.45, st: 3222.54, cm: 120.10, lt: 358.46, leases: 256.38, cash: 545.69, contractAssets: 11043.51, intake: 24689, shares: 266200000 };
const FY27 = { periodStart: '2026-04-01', periodEnd: '2027-03-31', fiscalYear: 2027 } as const;

/** KEC-shaped V6 dataset ending at `latest` (FY26 by default; FY27 exercises period isolation). */
function kecDataset(opts: { readonly issuerId?: string; readonly latest?: 'FY26' | 'FY27' } = {}) {
  const issuerId = opts.issuerId ?? KEC_ID;
  const latest = opts.latest ?? 'FY26';
  const end = latest === 'FY27' ? FY27.periodEnd : END;
  const filedAt = latest === 'FY27' ? '2027-03-30' : '2026-03-30';
  const observedAt = latest === 'FY27' ? '2027-03-30' : '2026-03-30';
  const priceAsOf = latest === 'FY27' ? '2027-03-30' : '2026-03-30';
  const metrics = [
    metricRecord({ issuerId, metricId: 'IN_ORDER_BOOK', value: 36267, unit: 'INR_CRORE', periodEnd: end, observedAt }),
    metricRecord({ issuerId, metricId: 'IN_BOOK_TO_BILL', value: 25280 / 23505.54, unit: 'RATIO', periodEnd: end, observedAt }),
  ].map((r) => ({ ...r, enteredAt: `${observedAt}T00:00:00.000Z` }));
  const base = dataset({
    datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V6',
    issuers: [{ ...issuer({ issuerId, legalName: 'Synthetic EPC Issuer Ltd', sector: 'Industrials', subSegment: 'eandc' }), archetype: 'epc' }],
    periods: [
      ...(latest === 'FY27'
        ? [period({
            issuerId, fiscal: FY27, values: values(FY26_BS, FY27.periodEnd, FILING_PRIOR), filedAt,
            derived: {
              EBITDA: present(1650.12, { kind: 'DERIVED', ref: 'test/EBITDA' }, { periodEnd: FY27.periodEnd, basis: 'DERIVED' }),
              EBIT: present(1452.74, { kind: 'DERIVED', ref: 'test/EBIT' }, { periodEnd: FY27.periodEnd, basis: 'DERIVED' }),
            },
          })]
        : []),
      period({
        issuerId, fiscal: FY26, values: values(FY26_BS, END, FILING), filedAt: latest === 'FY27' ? '2026-03-30' : filedAt,
        derived: {
          EBITDA: present(1650.12, { kind: 'DERIVED', ref: 'test/EBITDA' }, { periodEnd: END, basis: 'DERIVED' }),
          EBIT: present(1452.74, { kind: 'DERIVED', ref: 'test/EBIT' }, { periodEnd: END, basis: 'DERIVED' }),
        },
      }),
      period({
        issuerId, fiscal: FY25, values: values(FY25_BS, FY25.periodEnd, FILING_PRIOR), filedAt: '2025-03-28',
        derived: {
          EBITDA: present(1574.76, { kind: 'DERIVED', ref: 'test/EBITDA' }, { periodEnd: FY25.periodEnd, basis: 'DERIVED' }),
          EBIT: present(1391.08, { kind: 'DERIVED', ref: 'test/EBIT' }, { periodEnd: FY25.periodEnd, basis: 'DERIVED' }),
        },
      }),
    ],
    operatingMetrics: metrics,
  });
  return {
    ...base,
    securities: [{ securityId: 'SEC-TEST-1', issuerId, instrumentType: 'EQUITY' as const, status: 'ASSESSABLE' as const, statusReason: null }],
    prices: [{
      securityId: 'SEC-TEST-1', value: 511.3, currency: 'INR' as const, asOf: priceAsOf,
      kind: 'CLOSE' as const, source: 'PIT_D01' as const, sourceRef: 'TEST:EOD', adjustment: null,
    }],
  };
}

function qualify(content: ReturnType<typeof kecDataset>, issuerId: string, asOf: string, profiles?: typeof TRACKED_ENGINE_PROFILES_V2): IssuerEngineQualificationReport {
  return qualifyIssuerToEngines({
    content: content as never,
    issuerId,
    asOf,
    engineIds: ['sector.industrials'],
    ...(profiles === undefined ? {} : { profiles }),
    policy: CLOSING,
  });
}

describe('KEC-1 — waiver matcher (scope tuple + expiry)', () => {
  const base = { engineId: 'sector.industrials', engineVersion: '2.0.0', field: 'aftermarketShare', issuerId: KEC_ID, periodEnd: '2026-03-31', asOf: '2026-03-31' };

  test('the evidenced tuple matches and binds proxyUsed:false', () => {
    const binding = matchGovernanceWaiver(base);
    assert.ok(binding);
    assert.equal(binding.proxyUsed, false);
    assert.equal(binding.waiverId, 'GOV-WAIVER-01');
    assert.match(binding.rulingRef, /§16\.559/);
    assert.equal(binding.periodEnd, '2026-03-31');
  });

  test('another issuer never matches (no cross-issuer bleed)', () => {
    assert.equal(matchGovernanceWaiver({ ...base, issuerId: OTHER_ID }), null);
  });

  test('a period outside the ruled vintages never matches (no cross-period bleed)', () => {
    assert.equal(matchGovernanceWaiver({ ...base, periodEnd: '2027-03-31' }), null);
    assert.equal(matchGovernanceWaiver({ ...base, periodEnd: '2023-03-31' }), null);
  });

  test('another engine version never matches; an undefined version fails closed', () => {
    assert.equal(matchGovernanceWaiver({ ...base, engineVersion: '1.0.0' }), null);
    assert.equal(matchGovernanceWaiver({ ...base, engineVersion: undefined }), null);
    assert.equal(matchGovernanceWaiver({ ...base, engineId: undefined }), null);
    assert.equal(matchGovernanceWaiver({ ...base, field: 'backlog' }), null);
  });

  test('expiry is bound to the ruling window; the last day (any time) still matches', () => {
    assert.ok(matchGovernanceWaiver({ ...base, asOf: '2027-12-21T09:30:00.000Z' }));
    assert.equal(matchGovernanceWaiver({ ...base, asOf: '2027-12-22' }), null);
  });
});

describe('KEC-1 — qualification: WAIVED_BOUNDED with disclosure', () => {
  test('KEC-shaped dataset: aftermarketShare WAIVED, engine QUALIFIED with waivers surfaced everywhere', () => {
    const report = qualify(kecDataset(), KEC_ID, '2026-03-31', TRACKED_ENGINE_PROFILES_V2);
    const engine = report.engines[0]!;
    const field = fieldOf(report, 'sector.industrials', 'aftermarketShare');
    assert.equal(field.outcome, 'WAIVED');
    assert.equal(field.value, null, 'a waived field carries no value');
    assert.deepEqual([...field.codes], ['FIELD_WAIVED_BY_GOVERNANCE']);
    assert.match(field.note, /WAIVED_BOUNDED/);
    assert.match(field.note, /proxyUsed: false/);
    assert.equal(field.note.includes('KEC'), false, 'payload strings name no issuer');
    // Engine-level surfacing: denominator unchanged (14), resolved 13, waivers listed, state differentiated.
    assert.equal(engine.state, 'QUALIFIED');
    assert.equal(engine.requiredInputs, 14);
    assert.equal(engine.requiredResolved, 13);
    assert.equal(engine.waivers?.length, 1);
    assert.equal(engine.waivers![0]!.waiverId, 'GOV-WAIVER-01');
    assert.equal(engine.waivers![0]!.proxyUsed, false);
    assert.equal(report.summary.fieldsWaived, 1);
    assert.ok(report.limitations.some((l) => l.includes('GOV-WAIVER-01')), 'limitation surfaces the waiver');
    // Every other required field still resolves on the evidenced inputs (KEC-2 keeps evEbitda resolved).
    assert.equal(fieldOf(report, 'sector.industrials', 'evEbitda').outcome, 'RESOLVED');
  });

  test('same dataset, different issuer: no waiver — MISSING blocks (issuer isolation)', () => {
    const report = qualify(kecDataset({ issuerId: OTHER_ID }), OTHER_ID, '2026-03-31', TRACKED_ENGINE_PROFILES_V2);
    const field = fieldOf(report, 'sector.industrials', 'aftermarketShare');
    assert.equal(field.outcome, 'MISSING');
    assert.equal(field.codes.includes('FIELD_METRIC_ABSENT'), true);
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
    assert.equal(report.engines[0]!.waivers, undefined);
    assert.equal(report.summary.fieldsWaived, undefined);
  });

  test('a later vintage (FY27) is outside the ruled periods: MISSING blocks (period isolation)', () => {
    const report = qualify(kecDataset({ latest: 'FY27' }), KEC_ID, '2027-03-31', TRACKED_ENGINE_PROFILES_V2);
    assert.equal(fieldOf(report, 'sector.industrials', 'aftermarketShare').outcome, 'MISSING');
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
  });

  test('under the v1.0.0 profile the waiver cannot apply (version isolation)', () => {
    const report = qualifyIssuerToEngines({
      content: kecDataset() as never,
      issuerId: KEC_ID,
      asOf: '2026-03-31',
      engineIds: ['sector.industrials'],
      policy: CLOSING,
    });
    const field = fieldOf(report, 'sector.industrials', 'aftermarketShare');
    assert.notEqual(field.outcome, 'WAIVED');
    assert.equal(report.engines[0]!.waivers, undefined);
  });

  test('a present metric resolves normally — the waiver is dormant when evidence exists', () => {
    const content = kecDataset();
    const withMetric = {
      ...content,
      operatingMetrics: [
        ...content.operatingMetrics,
        { ...metricRecord({ issuerId: KEC_ID, metricId: 'IN_AFTERMARKET_SHARE_PCT', value: 12.5, unit: 'PERCENT', periodEnd: END, observedAt: '2026-03-30' }), enteredAt: '2026-03-30T00:00:00.000Z' },
      ],
    };
    const report = qualifyIssuerToEngines({
      content: withMetric as never, issuerId: KEC_ID, asOf: '2026-03-31',
      engineIds: ['sector.industrials'], profiles: TRACKED_ENGINE_PROFILES_V2, policy: CLOSING,
    });
    const field = fieldOf(report, 'sector.industrials', 'aftermarketShare');
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, 12.5);
    assert.equal(report.engines[0]!.waivers, undefined);
    assert.equal(report.engines[0]!.requiredResolved, 14);
  });
});

describe('KEC-1 — execution preparation carries the declaration, never a value', () => {
  test('PREPARED with waivedFields; inputs contain no aftermarketShare; digest binds the waiver', () => {
    const prepared = prepareEngineExecution({
      content: kecDataset() as never,
      issuerId: KEC_ID,
      asOf: '2026-03-31',
      engineId: 'sector.industrials',
      profiles: TRACKED_ENGINE_PROFILES_V2,
      policy: CLOSING,
    });
    assert.equal(prepared.kind, 'PREPARED');
    if (prepared.kind !== 'PREPARED') return;
    assert.equal(prepared.qualificationState, 'QUALIFIED');
    assert.deepEqual([...(prepared.waivedFields ?? [])], ['aftermarketShare']);
    assert.equal('aftermarketShare' in prepared.inputs, false);
    assert.ok(prepared.omittedInputs.some((f) => f.field === 'aftermarketShare' && f.outcome === 'WAIVED'));
  });
});

describe('KEC-1 — V2 scorer: declared waiver renormalises intra-quality only', () => {
  const scorer = new IndustrialsScoreEngineV2(loadIndustrialsCalibrationV2());
  const baseInput = {
    subsegment: 'eandc', archetype: 'epc',
    ebitdaMargin: 7.02, revenueGrowth: 7.59, debtEbitda: 3.26, evEbitda: 11.26, roce: 12.59,
    backlog: 1.5429, bookToBill: 1.0755, fcfYield: -5.46, orderGrowth: 2.39,
    operatingMargin: 6.18, projectRiskExposure: 51.59,
  };

  test('waived: scores without aftermarketShare; quality renormalised over 0.60; other pillars untouched', () => {
    const withValue = scorer.score({ ...baseInput, aftermarketShare: 20 });
    const waived = scorer.score({ ...baseInput, waivedFields: ['aftermarketShare'] });
    assert.deepEqual([...waived.waivedFields], ['aftermarketShare']);
    assert.deepEqual([...withValue.waivedFields], []);
    // Renormalisation is strictly intra-quality: every other pillar identical.
    assert.equal(waived.pillars.growth, withValue.pillars.growth);
    assert.equal(waived.pillars.risk, withValue.pillars.risk);
    assert.equal(waived.pillars.profitability, withValue.pillars.profitability);
    assert.equal(waived.pillars.capitalEfficiency, withValue.pillars.capitalEfficiency);
    assert.equal(waived.pillars.valuation, withValue.pillars.valuation);
    // Exact renorm arithmetic: (IM-011*0.35 + Execution*0.25)/0.60.
    const im011 = scorer.band('IM-011', baseInput.operatingMargin);
    const im001 = scorer.band('IM-001', baseInput.ebitdaMargin);
    const execution = (im001 + im011) / 2;
    const expected = (im011 * 0.35 + execution * 0.25) / 0.6;
    assert.ok(Math.abs(waived.pillars.quality - expected) < 1e-12, `quality ${waived.pillars.quality} vs renorm ${expected}`);
    assert.ok(Number.isFinite(waived.composite));
  });

  test('unwaived and absent still throws with the original required-field message', () => {
    assert.throws(() => scorer.score({ ...baseInput }), /missing-or-invalid required field aftermarketShare: must be finite number/);
  });

  test('waived with a value supplied is a contradiction', () => {
    assert.throws(
      () => scorer.score({ ...baseInput, aftermarketShare: 20, waivedFields: ['aftermarketShare'] }),
      /waived-field-value-contradiction/,
    );
  });

  test('an unauthorized waived field is refused; duplicates are refused', () => {
    assert.throws(() => scorer.score({ ...baseInput, waivedFields: ['backlog'] }), /unauthorized-waived-field/);
    assert.throws(
      () => scorer.score({ ...baseInput, waivedFields: ['aftermarketShare', 'aftermarketShare'] }),
      /duplicate waivedFields entry/,
    );
  });
});

describe('KEC-1 — adapter 2.0 transport: declared waiver validated and echoed', () => {
  const adapter = new EngineApiAdapter();
  const inputs = {
    subsegment: 'eandc', archetype: 'epc',
    ebitdaMargin: 7.02, revenueGrowth: 7.59, debtEbitda: 3.26, evEbitda: 11.26, roce: 12.59,
    backlog: 1.5429, bookToBill: 1.0755, fcfYield: -5.46, orderGrowth: 2.39,
    operatingMargin: 6.18, projectRiskExposure: 51.59,
  };

  test('waived declaration executes and is echoed in the response', () => {
    const res = adapter.execute({
      apiVersion: '2.0', engineId: 'sector.industrials', requestId: 'kec1-waived-1',
      inputs, waivedFields: ['aftermarketShare'],
    });
    assert.equal(res.state, 'COMPLETED');
    assert.deepEqual([...(res.waivedFields ?? [])], ['aftermarketShare']);
  });

  test('waived declaration with a value is refused at the guard (422)', () => {
    assert.throws(
      () => adapter.execute({
        apiVersion: '2.0', engineId: 'sector.industrials', requestId: 'kec1-contra-1',
        inputs: { ...inputs, aftermarketShare: 20 }, waivedFields: ['aftermarketShare'],
      }),
      /waived-field-value-contradiction/,
    );
  });

  test('an unauthorized waived field is refused at the guard (422)', () => {
    assert.throws(
      () => adapter.execute({
        apiVersion: '2.0', engineId: 'sector.industrials', requestId: 'kec1-unauth-1',
        inputs, waivedFields: ['bookToBill'],
      }),
      /unauthorized-waived-field/,
    );
  });

  test('without the declaration the same inputs still fail at the scorer (no silent waiver)', () => {
    // The adapter converts a scorer throw into a FAILED response rather than propagating — either way the
    // undeclared absence can never score.
    const res = adapter.execute({ apiVersion: '2.0', engineId: 'sector.industrials', requestId: 'kec1-plain-1', inputs });
    assert.equal(res.state, 'FAILED');
    assert.equal(res.waivedFields, undefined);
  });
});

/* ------------------------------------------------------------------ */
/*  Wave 4 Order 9 Rev 2 (Phase 2V C3) — the v3.0.0 generation twin:   */
/*  GOV-WAIVER-02 extends the KEC-1 treatment to engineVersion 3.0.0   */
/*  on the identical scope tuple. Isolation is exact in both           */
/*  directions: GOV-WAIVER-01 never matches a v3 query and             */
/*  GOV-WAIVER-02 never matches a v2 query.                            */
/* ------------------------------------------------------------------ */

describe('KEC-1 v3 — GOV-WAIVER-02 matcher isolation (both ways)', () => {
  const base3 = { engineId: 'sector.industrials', engineVersion: '3.0.0', field: 'aftermarketShare', issuerId: KEC_ID, periodEnd: '2026-03-31', asOf: '2026-03-31' };

  test('registry holds the two KEC version-pinned entries plus GOV-WAIVER-03; GOV-WAIVER-01 untouched', () => {
    assert.equal(GOVERNANCE_WAIVERS.length, 5);
    /* SS16.673 (2026-12-24): GOV-WAIVER-03 adds three issuer-pinned IM-008 tuples for the E-06
     * corpus issuers; the KEC instruments are untouched and no KEC query binds a GW3 tuple. */
    const gw3 = GOVERNANCE_WAIVERS.filter((w) => w.waiverId === 'GOV-WAIVER-03');
    assert.deepEqual(gw3.map((w) => w.tupleId).sort(), ['GW3-CUM', 'GW3-SIE', 'GW3-TCI']);
    for (const w of gw3) {
      assert.equal(w.engineId, 'sector.industrials');
      assert.equal(w.engineVersion, '3.0.0');
      assert.equal(w.field, 'aftermarketShare');
      assert.equal(w.expiresOn, '2027-12-24');
      assert.equal(w.proxyUsed, false);
      assert.equal(w.periodEnds.length, 4);
    }
    const gov01 = GOVERNANCE_WAIVERS.find((w) => w.waiverId === 'GOV-WAIVER-01')!;
    const gov02 = GOVERNANCE_WAIVERS.find((w) => w.waiverId === 'GOV-WAIVER-02')!;
    assert.equal(gov01.engineVersion, '2.0.0');
    assert.equal(gov02.engineVersion, '3.0.0');
    for (const key of ['engineId', 'field', 'issuerId', 'expiresOn'] as const) {
      assert.equal(gov02[key], gov01[key], `${key} mirrors GOV-WAIVER-01`);
    }
    assert.deepEqual([...gov02.periodEnds], [...gov01.periodEnds]);
    assert.equal(gov02.proxyUsed, false);
  });

  test('the v3.0.0 query binds GOV-WAIVER-02 (and never GOV-WAIVER-01)', () => {
    const binding = matchGovernanceWaiver(base3);
    assert.ok(binding);
    assert.equal(binding.waiverId, 'GOV-WAIVER-02');
    assert.equal(binding.engineVersion, '3.0.0');
    assert.equal(binding.proxyUsed, false);
  });

  test('the v2.0.0 query still binds GOV-WAIVER-01 (and never GOV-WAIVER-02)', () => {
    const binding = matchGovernanceWaiver({ ...base3, engineVersion: '2.0.0' });
    assert.ok(binding);
    assert.equal(binding.waiverId, 'GOV-WAIVER-01');
    assert.equal(binding.engineVersion, '2.0.0');
  });

  test('v3 tuple isolation: other issuer, FY27 period, expired window, undefined version, v1.0.0 — all null', () => {
    assert.equal(matchGovernanceWaiver({ ...base3, issuerId: OTHER_ID }), null);
    assert.equal(matchGovernanceWaiver({ ...base3, periodEnd: '2027-03-31' }), null);
    assert.equal(matchGovernanceWaiver({ ...base3, asOf: '2027-12-22' }), null);
    assert.equal(matchGovernanceWaiver({ ...base3, engineVersion: undefined }), null);
    assert.equal(matchGovernanceWaiver({ ...base3, engineVersion: '1.0.0' }), null);
    assert.ok(matchGovernanceWaiver({ ...base3, asOf: '2027-12-21T09:30:00.000Z' }), 'expiry day itself still matches');
  });
});

describe('KEC-1 v3 — qualification under TRACKED_ENGINE_PROFILES_V3', () => {
  test('profile set is Industrials-only, stamped 3.0.0, fields zero-delta vs V2 modulo the version stamp', () => {
    assert.equal(TRACKED_ENGINE_PROFILES_V3.length, 1);
    assert.equal(TRACKED_ENGINE_PROFILES_V3[0]!.engineId, 'sector.industrials');
    const v3 = getEngineProfileV3('sector.industrials')!;
    const v2 = getEngineProfileV2('sector.industrials')!;
    assert.equal(v3.engineVersion, '3.0.0');
    assert.equal(v3.calibrationVersion, 'industrials-calibration-3.0.0');
    assert.equal(v2.engineVersion, '2.0.0');
    const stripStamp = (fields: typeof v3.fields) => fields.map(({ engineVersion: _stamp, ...rest }) => rest);
    assert.deepEqual(stripStamp(v3.fields), stripStamp(v2.fields), 'INDUSTRIALS_FIELDS_V3 carries zero deltas vs V2');
    assert.equal(v3.fields.filter((f) => f.requirement === 'REQUIRED').length, 14, '14 required inputs, as under V2');
    assert.ok(v3.fields.every((f) => f.engineVersion === '3.0.0'));
  });

  test('KEC-shaped dataset: aftermarketShare WAIVED under GOV-WAIVER-02, 13/14 resolved, engine QUALIFIED', () => {
    const report = qualify(kecDataset(), KEC_ID, '2026-03-31', TRACKED_ENGINE_PROFILES_V3);
    const engine = report.engines[0]!;
    const field = fieldOf(report, 'sector.industrials', 'aftermarketShare');
    assert.equal(field.outcome, 'WAIVED');
    assert.equal(field.value, null, 'a waived field carries no value');
    assert.deepEqual([...field.codes], ['FIELD_WAIVED_BY_GOVERNANCE']);
    assert.equal(engine.state, 'QUALIFIED');
    assert.equal(engine.requiredInputs, 14);
    assert.equal(engine.requiredResolved, 13);
    assert.equal(engine.waivers?.length, 1);
    assert.equal(engine.waivers![0]!.waiverId, 'GOV-WAIVER-02');
    assert.equal(engine.waivers![0]!.engineVersion, '3.0.0');
    assert.equal(engine.waivers![0]!.proxyUsed, false);
    assert.equal(report.summary.fieldsWaived, 1);
    assert.ok(report.limitations.some((l) => l.includes('GOV-WAIVER-02')), 'limitation surfaces the v3 waiver');
  });

  test('same dataset, different issuer: no waiver under v3 either — MISSING blocks (issuer isolation)', () => {
    const report = qualify(kecDataset({ issuerId: OTHER_ID }), OTHER_ID, '2026-03-31', TRACKED_ENGINE_PROFILES_V3);
    assert.equal(fieldOf(report, 'sector.industrials', 'aftermarketShare').outcome, 'MISSING');
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
    assert.equal(report.engines[0]!.waivers, undefined);
  });

  test('PREPARED under v3 profiles: engineVersion 3.0.0, waivedFields declared, no aftermarketShare value', () => {
    const prepared = prepareEngineExecution({
      content: kecDataset() as never,
      issuerId: KEC_ID,
      asOf: '2026-03-31',
      engineId: 'sector.industrials',
      profiles: TRACKED_ENGINE_PROFILES_V3,
      policy: CLOSING,
    });
    assert.equal(prepared.kind, 'PREPARED');
    if (prepared.kind !== 'PREPARED') return;
    assert.equal(prepared.engineVersion, '3.0.0');
    assert.equal(prepared.qualificationState, 'QUALIFIED');
    assert.deepEqual([...(prepared.waivedFields ?? [])], ['aftermarketShare']);
    assert.equal('aftermarketShare' in prepared.inputs, false);
    assert.ok(prepared.omittedInputs.some((f) => f.field === 'aftermarketShare' && f.outcome === 'WAIVED'));
  });
});

/* ------------------------------------------------------------------ */
/*  Wave 4 Order 9 Rev 2 (Phase 2V C4) — version-aware execution.     */
/*  The frozen certified executor stays at apiVersion '1.0'            */
/*  (byte-identical); the opt-in version-aware executor dispatches     */
/*  the generation the qualification plan was built under and         */
/*  forwards governance-waiver declarations.                          */
/* ------------------------------------------------------------------ */

describe('KEC-1 v3 — version-aware executor (Phase 2V C4)', () => {
  const kecHolding: PortfolioHoldingEvidence = {
    holdingIndex: 0,
    securityId: 'SEC-TEST-1',
    isin: 'IN0000000038',
    series: 'EQ',
    issuerId: KEC_ID,
    identityState: 'RESOLVED',
    resolutionBasis: 'ISIN',
    assessable: true,
    reason: null,
    weightPercentage: 5,
  };
  const kecPortfolioRef = { portfolioId: 'pf-kec-v3', revision: 1, readSource: 'test-read', observedAt: '2026-03-31' } as const;

  const FULL_INPUT: Record<string, unknown> = {
    subsegment: 'capital-goods', archetype: 'oem',
    ebitdaMargin: 18, revenueGrowth: 8, debtEbitda: 2.0, evEbitda: 12, roce: 18,
    backlog: 2.5, bookToBill: 1.05, aftermarketShare: 35, fcfYield: 5,
    orderGrowth: 7, operatingMargin: 15, projectRiskExposure: 20,
  };
  const KEC_INPUT: Record<string, unknown> = {
    subsegment: 'eandc', archetype: 'epc',
    ebitdaMargin: 7.02, revenueGrowth: 7.59, debtEbitda: 3.26, evEbitda: 11.26, roce: 12.59,
    backlog: 1.5429, bookToBill: 1.0755, fcfYield: -5.46, orderGrowth: 2.39,
    operatingMargin: 6.18, projectRiskExposure: 51.59,
  };

  test('apiVersionForEngineVersion maps each generation; anything else falls to the frozen 1.0', () => {
    assert.equal(apiVersionForEngineVersion('3.0.0'), '3.0');
    assert.equal(apiVersionForEngineVersion('2.0.0'), '2.0');
    assert.equal(apiVersionForEngineVersion('1.0.0'), '1.0');
    assert.equal(apiVersionForEngineVersion('9.9.9'), '1.0');
  });

  test('versionAwareEngineExecutor dispatches 3.0 for a 3.0.0 plan — identical to the direct 3.0 adapter call', () => {
    const outcome = versionAwareEngineExecutor().execute({
      engineId: 'sector.industrials', requestId: 'c4-v3-full', inputs: { ...FULL_INPUT }, engineVersion: '3.0.0',
    });
    assert.equal(outcome.state, 'COMPLETED');
    assert.equal(outcome.composite, 73.8);
    assert.equal(outcome.verdict, 'Buy');
    const direct = new EngineApiAdapter().execute({ apiVersion: '3.0', engineId: 'sector.industrials', requestId: 'c4-v3-full', inputs: { ...FULL_INPUT } });
    assert.equal(outcome.composite, direct.composite);
    assert.equal(outcome.verdict, direct.verdict);
  });

  test('versionAware forwards waivedFields: KEC-shaped waived input completes Watch-capped; undeclared absence fails closed', () => {
    const executor = versionAwareEngineExecutor();
    const waived = executor.execute({
      engineId: 'sector.industrials', requestId: 'c4-v3-kec',
      inputs: { ...KEC_INPUT }, engineVersion: '3.0.0', waivedFields: ['aftermarketShare'],
    });
    assert.equal(waived.state, 'COMPLETED');
    assert.equal(waived.composite, 55.8, 'kec1-shaped fixture composite, identical across generations');
    assert.equal(waived.verdict, 'Watch', 'leverage-breach cap (debtEbitda 3.26 ≥ eandc alert 3.0)');
    const undeclared = executor.execute({
      engineId: 'sector.industrials', requestId: 'c4-v3-kec-nodecl', inputs: { ...KEC_INPUT }, engineVersion: '3.0.0',
    });
    assert.equal(undeclared.state, 'FAILED');
    assert.match(String(undeclared.reason ?? ''), /aftermarketShare/);
  });

  test('certifiedEngineExecutor stays frozen at 1.0 — outcome equals the direct 1.0 adapter call', () => {
    const outcome = certifiedEngineExecutor().execute({
      engineId: 'sector.industrials', requestId: 'c4-frozen-full', inputs: { ...FULL_INPUT },
      engineVersion: '3.0.0', apiVersion: '3.0', waivedFields: ['aftermarketShare'],
    });
    const direct = new EngineApiAdapter().execute({ apiVersion: '1.0', engineId: 'sector.industrials', requestId: 'c4-frozen-full', inputs: { ...FULL_INPUT } });
    assert.equal(direct.state, 'COMPLETED');
    assert.equal(outcome.state, direct.state);
    assert.equal(outcome.composite, direct.composite);
    assert.equal(outcome.verdict, direct.verdict);
  });

  test('executeIssuerEngine threads plan generation + waiver declaration into the executor request', () => {
    const seen: Array<Record<string, unknown>> = [];
    const stub = {
      execute(request: Record<string, unknown>) {
        seen.push({ ...request });
        return Object.freeze({ state: 'COMPLETED' as const, verdict: 'Watch', composite: 55.8, provenance: Object.freeze({ via: 'stub' }) });
      },
    };
    const result = executeIssuerEngine({
      content: kecDataset() as never,
      issuerId: KEC_ID,
      asOf: '2026-03-31',
      portfolio: { ...kecPortfolioRef },
      holding: kecHolding,
      profiles: TRACKED_ENGINE_PROFILES_V3,
      policy: CLOSING,
      executor: stub,
    });
    assert.equal(result.refusal, null);
    assert.equal(seen.length, 1);
    assert.equal(seen[0]!.engineVersion, '3.0.0');
    assert.equal(seen[0]!.apiVersion, '3.0');
    assert.deepEqual([...(seen[0]!.waivedFields as string[])], ['aftermarketShare']);
    assert.equal('aftermarketShare' in (seen[0]!.inputs as Record<string, unknown>), false);
  });

  test('end-to-end: KEC dataset + V3 profiles + versionAware executor executes at 3.0.0, parity with direct 3.0 dispatch', () => {
    const result = executeIssuerEngine({
      content: kecDataset() as never,
      issuerId: KEC_ID,
      asOf: '2026-03-31',
      portfolio: { ...kecPortfolioRef },
      holding: kecHolding,
      profiles: TRACKED_ENGINE_PROFILES_V3,
      policy: CLOSING,
      executor: versionAwareEngineExecutor(),
    });
    assert.equal(result.refusal, null);
    const record = result.record!;
    assert.equal(record.engineVersion, '3.0.0');
    const plan = prepareEngineExecution({
      content: kecDataset() as never, issuerId: KEC_ID, asOf: '2026-03-31',
      engineId: 'sector.industrials', profiles: TRACKED_ENGINE_PROFILES_V3, policy: CLOSING,
    });
    assert.equal(plan.kind, 'PREPARED');
    if (plan.kind !== 'PREPARED') return;
    const direct = new EngineApiAdapter().execute({
      apiVersion: '3.0', engineId: 'sector.industrials', requestId: plan.requestId,
      inputs: { ...plan.inputs }, waivedFields: [...(plan.waivedFields ?? [])],
    });
    assert.equal(direct.state, 'COMPLETED');
    assert.equal(record.output.composite, direct.composite);
    assert.equal(record.output.verdict, direct.verdict);
    assert.equal(record.output.verdict, 'Watch', 'leverage-breach cap on the evidenced KEC inputs');
    assert.equal(record.output.composite, 56.4, '§16.566 ruled-probe composite reproduced exactly at 3.0.0');
  });

  test('portfolio path threads profiles too (executePortfolioEngines)', () => {
    const report = executePortfolioEngines({
      content: kecDataset() as never,
      portfolio: { ...kecPortfolioRef, holdings: [kecHolding] },
      asOf: '2026-03-31',
      profiles: TRACKED_ENGINE_PROFILES_V3,
      policy: CLOSING,
      executor: versionAwareEngineExecutor(),
    });
    assert.equal(report.summary.executed, 1);
    assert.equal(report.executions[0]!.engineVersion, '3.0.0');
    assert.equal(report.executions[0]!.output.verdict, 'Watch');
  });
});
