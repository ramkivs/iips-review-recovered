/**
 * Wave 4 (order 9) — Industrials IES-014 `v2.0.0` W10 qualification profile.
 *
 * Proves the additive `TRACKED_ENGINE_PROFILES_V2` contract end to end on a fully
 * evidenced synthetic V6 dataset (the schema carrying IN_ORDER_INTAKE +
 * CONTRACT_ASSETS_UNBILLED):
 *   - the four tracker-amber fields (`archetype`, `evEbitda`, `roce`,
 *     `aftermarketShare`) all RESOLVE on real-shaped derivations/metrics;
 *   - `backlog` is NOT_APPLICABLE only for `transportation` (closed 6-segment enum),
 *     and omission is safe because the v2 scorer renormalises;
 *   - `aftermarketShare` / `projectRiskExposure` have NO NOT_APPLICABLE path in v2.0.0
 *     (PA-B4-NA-GUARD authorises only `backlog`) — absence is MISSING and blocks,
 *     unlike the certified v1.0.0 profile where E&C aftermarketShare is NOT_APPLICABLE;
 *   - off-enum subsegments (`distributor`) fail closed SELECTOR_UNRESOLVED;
 *   - W11 input preparation under the v2 profile PREPARES a transportation issuer
 *     (backlog omitted + recorded), where the certified v1.0.0 profile still refuses
 *     the same dataset (unsafe omission → NaN poisoning on the frozen v1 scorer).
 *
 * This is readiness evidence only: the registry entry stays PENDING_VERIFICATION with
 * `liveQualificationAllowed: false`, and `PA-B4-QUAL-01` remains NOT PASSED. Nothing
 * here promotes, certifies or routes Industrials v2.0.0.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { present } from '../../src/investment/contracts/observation';
import {
  TRACKED_ENGINE_PROFILES,
  TRACKED_ENGINE_PROFILES_V2,
  canonicalJson,
  getEngineProfile,
  getEngineProfileV2,
  qualifyIssuerToEngines,
  type IssuerEngineQualificationReport,
} from '../../src/investment/qualification';
import { prepareEngineExecution } from '../../src/investment/execution';
import {
  AS_OF,
  FY25,
  FY26,
  dataset,
  fieldOf,
  filed,
  issuer,
  metricRecord,
  period,
} from './w10Fixtures';

const ISSUER_ID = 'IN:CIN:L99999MH2020PLC000001';
const END = FY26.periodEnd;
const CLOSING = { allowClosingBalanceRatioDerivations: true } as const;

function industrialsValues(orderIntake: number) {
  return {
    REVENUE_FROM_OPERATIONS: filed(10_000, END),
    PROFIT_BEFORE_TAX: filed(1_200, END),
    FINANCE_COSTS: filed(200, END),
    DEPRECIATION_AND_AMORTISATION: filed(300, END),
    NET_PROFIT: filed(900, END),
    CAPITAL_EXPENDITURE: filed(800, END),
    OPERATING_CASH_FLOW: filed(2_000, END),
    TOTAL_ASSETS: filed(20_000, END),
    TOTAL_EQUITY: filed(8_000, END),
    SHORT_TERM_BORROWINGS: filed(500, END),
    CURRENT_MATURITIES_OF_LONG_TERM_DEBT: filed(100, END),
    LONG_TERM_BORROWINGS: filed(1_900, END),
    LEASE_LIABILITIES: filed(250, END),
    CASH_AND_CASH_EQUIVALENTS: filed(900, END),
    CURRENT_INVESTMENTS: filed(600, END),
    NON_CONTROLLING_INTEREST: filed(150, END),
    PREFERENCE_CAPITAL: filed(0, END),
    INVESTMENTS_IN_ASSOCIATES_AND_JOINT_VENTURES: filed(100, END),
    SHARES_OUTSTANDING: filed(2_000_000, END),
    IN_ORDER_INTAKE: filed(orderIntake, END),
    CONTRACT_ASSETS_UNBILLED: filed(2_000, END),
  };
}

/** Fully evidenced V6 Industrials dataset; knobs remove exactly one evidence stream. */
function industrialsDataset(opts: {
  readonly subSegment?: string;
  readonly withOrderBook?: boolean;
  readonly withAftermarket?: boolean;
} = {}) {
  const subSegment = opts.subSegment ?? 'capital-goods';
  const base = dataset({
    datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V6',
    issuers: [{
      ...issuer({ issuerId: ISSUER_ID, legalName: 'Synthetic Industrials Ltd', sector: 'Industrials', subSegment }),
      archetype: 'oem',
      revenueMixPct: { oem: 70, aftermarket: 30 },
    }],
    periods: [
      period({
        issuerId: ISSUER_ID,
        fiscal: FY26,
        values: industrialsValues(11_000),
        derived: {
          EBITDA: present(1_700, { kind: 'DERIVED', ref: 'derive/EBITDA' }, { periodEnd: END, basis: 'DERIVED' }),
          EBIT: present(1_400, { kind: 'DERIVED', ref: 'derive/EBIT' }, { periodEnd: END, basis: 'DERIVED' }),
        },
      }),
      period({
        issuerId: ISSUER_ID,
        fiscal: FY25,
        values: {
          REVENUE_FROM_OPERATIONS: filed(9_000, FY25.periodEnd),
          IN_ORDER_INTAKE: filed(10_000, FY25.periodEnd),
        },
      }),
    ],
    operatingMetrics: [
      ...(opts.withOrderBook === false
        ? []
        : [metricRecord({ issuerId: ISSUER_ID, metricId: 'IN_ORDER_BOOK', value: 25_000, unit: 'INR_CRORE', periodEnd: END })]),
      metricRecord({ issuerId: ISSUER_ID, metricId: 'IN_BOOK_TO_BILL', value: 1.05, unit: 'RATIO', periodEnd: END }),
      ...(opts.withAftermarket === false
        ? []
        : [metricRecord({ issuerId: ISSUER_ID, metricId: 'IN_AFTERMARKET_SHARE_PCT', value: 35, unit: 'PERCENT', periodEnd: END })]),
    ],
  });
  return {
    ...base,
    securities: [{
      securityId: 'SEC-IND-1',
      issuerId: ISSUER_ID,
      instrumentType: 'EQUITY' as const,
      status: 'ASSESSABLE' as const,
      statusReason: null,
    }],
    prices: [{
      securityId: 'SEC-IND-1',
      value: 42,
      currency: 'INR' as const,
      asOf: '2026-09-28',
      kind: 'CLOSE' as const,
      source: 'PIT_D01' as const,
      sourceRef: 'W10-TEST:EOD',
      adjustment: null,
    }],
  };
}

function qualifyV2(content: ReturnType<typeof industrialsDataset>): IssuerEngineQualificationReport {
  return qualifyIssuerToEngines({
    content: content as never,
    issuerId: ISSUER_ID,
    asOf: AS_OF,
    engineIds: ['sector.industrials'],
    profiles: TRACKED_ENGINE_PROFILES_V2,
    policy: CLOSING,
  });
}

function qualifyV1(content: ReturnType<typeof industrialsDataset>): IssuerEngineQualificationReport {
  return qualifyIssuerToEngines({
    content: content as never,
    issuerId: ISSUER_ID,
    asOf: AS_OF,
    engineIds: ['sector.industrials'],
    policy: CLOSING,
  });
}

describe('Wave 4 — Industrials v2.0.0 qualification profile (order 9)', () => {
  test('the additive v2 profile set holds the Industrials and Materials v2.0.0 contracts; v1 defaults are untouched', () => {
    assert.deepEqual(TRACKED_ENGINE_PROFILES_V2.map((entry) => entry.engineId), ['sector.industrials', 'sector.materials', 'sector.auto']);
    const profile = getEngineProfileV2('sector.industrials')!;
    assert.equal(profile.engineVersion, '2.0.0');
    assert.equal(profile.calibrationVersion, 'industrials-calibration-2.0.0');
    assert.equal(profile.ies, 'IES-014');
    assert.equal(getEngineProfileV2('sector.banking'), undefined);

    assert.equal(TRACKED_ENGINE_PROFILES.length, 13);
    const v1 = getEngineProfile('sector.industrials')!;
    assert.equal(v1.engineVersion, '1.0.0');
  });

  test('a fully evidenced capital-goods issuer QUALIFIES at v2.0.0 with every amber field resolved', () => {
    const report = qualifyV2(industrialsDataset());
    const engine = report.engines[0]!;
    assert.equal(engine.state, 'QUALIFIED');
    assert.equal(engine.requiredResolved, 14);
    assert.equal(engine.requiredInputs, 14);
    assert.deepEqual(engine.codes, []);

    // The four tracker-amber fields, resolved on governed sources — never defaulted.
    const archetype = fieldOf(report, 'sector.industrials', 'archetype');
    assert.equal(archetype.outcome, 'RESOLVED');
    assert.equal(archetype.value, 'oem');

    const evEbitda = fieldOf(report, 'sector.industrials', 'evEbitda');
    assert.equal(evEbitda.outcome, 'RESOLVED');
    assert.equal(typeof evEbitda.value, 'number');
    assert.ok((evEbitda.value as number) > 0);

    const roce = fieldOf(report, 'sector.industrials', 'roce');
    assert.equal(roce.outcome, 'RESOLVED');
    assert.equal(typeof roce.value, 'number');

    assert.equal(fieldOf(report, 'sector.industrials', 'aftermarketShare').outcome, 'RESOLVED');

    // V6 derivations resolve too — the dataset schema that carries them.
    assert.equal(fieldOf(report, 'sector.industrials', 'orderGrowth').value, 10);
    assert.equal(fieldOf(report, 'sector.industrials', 'projectRiskExposure').value, 20);
    assert.equal(fieldOf(report, 'sector.industrials', 'backlog').value, 25_000_000);
  });

  test('qualification carries no score or verdict, exactly like the certified profiles', () => {
    const serialised = canonicalJson(qualifyV2(industrialsDataset()));
    for (const forbidden of ['"score"', '"verdict"', '"recommendation"', '"composite"']) {
      assert.equal(serialised.includes(forbidden), false, `qualification report must not contain ${forbidden}`);
    }
  });

  test('transportation resolves backlog NOT_APPLICABLE under v2.0.0 and still QUALIFIES', () => {
    const report = qualifyV2(industrialsDataset({ subSegment: 'transportation', withOrderBook: false }));
    const engine = report.engines[0]!;
    assert.equal(engine.state, 'QUALIFIED');
    assert.equal(engine.requiredResolved, 13);
    const backlog = fieldOf(report, 'sector.industrials', 'backlog');
    assert.equal(backlog.outcome, 'NOT_APPLICABLE');
    assert.deepEqual(backlog.codes, ['FIELD_SUBSECTOR_NOT_APPLICABLE']);
  });

  test('aftermarketShare has no NOT_APPLICABLE path in v2.0.0: absence is MISSING and blocks', () => {
    const report = qualifyV2(industrialsDataset({ withAftermarket: false }));
    const engine = report.engines[0]!;
    assert.equal(engine.state, 'NOT_QUALIFIED');
    const aftermarket = fieldOf(report, 'sector.industrials', 'aftermarketShare');
    assert.equal(aftermarket.outcome, 'MISSING');
    assert.deepEqual(aftermarket.codes, ['FIELD_METRIC_ABSENT']);
  });

  test('contrast: the identical E&C dataset QUALIFIES under certified v1.0.0 (SAFE NA) but not under v2.0.0', () => {
    const content = industrialsDataset({ subSegment: 'eandc', withAftermarket: false });

    const v1Report = qualifyV1(content);
    assert.equal(v1Report.engines[0]!.state, 'QUALIFIED');
    const v1Aftermarket = fieldOf(v1Report, 'sector.industrials', 'aftermarketShare');
    assert.equal(v1Aftermarket.outcome, 'NOT_APPLICABLE');
    assert.deepEqual(v1Aftermarket.codes, ['FIELD_SUBSECTOR_NOT_APPLICABLE']);

    const v2Report = qualifyV2(content);
    assert.equal(v2Report.engines[0]!.state, 'NOT_QUALIFIED');
    assert.equal(fieldOf(v2Report, 'sector.industrials', 'aftermarketShare').outcome, 'MISSING');
  });

  test('off-enum subsegments fail closed: distributor is SELECTOR_UNRESOLVED, never NOT_APPLICABLE', () => {
    const report = qualifyV2(industrialsDataset({ subSegment: 'distributor' }));
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
    assert.deepEqual(fieldOf(report, 'sector.industrials', 'subsegment').codes, ['FIELD_SELECTOR_UNRESOLVED']);
    assert.deepEqual(fieldOf(report, 'sector.industrials', 'backlog').codes, ['FIELD_SELECTOR_UNRESOLVED']);
  });

  test('W11 input preparation: v2 profile PREPARES transportation (backlog omitted + recorded); v1 profile still refuses it', () => {
    const content = industrialsDataset({ subSegment: 'transportation', withOrderBook: false }) as never;

    const prepared = prepareEngineExecution({
      content,
      issuerId: ISSUER_ID,
      asOf: AS_OF,
      engineId: 'sector.industrials',
      profiles: TRACKED_ENGINE_PROFILES_V2,
      policy: CLOSING,
    });
    assert.equal(prepared.kind, 'PREPARED');
    if (prepared.kind === 'PREPARED') {
      assert.equal('backlog' in prepared.inputs, false, 'NOT_APPLICABLE backlog is omitted, not zeroed');
      const omittedBacklog = prepared.omittedInputs.find((candidate) => candidate.field === 'backlog');
      assert.ok(omittedBacklog !== undefined);
      assert.equal(omittedBacklog.outcome, 'NOT_APPLICABLE');
      assert.deepEqual(omittedBacklog.codes, ['FIELD_SUBSECTOR_NOT_APPLICABLE']);
    }

    const refused = prepareEngineExecution({
      content,
      issuerId: ISSUER_ID,
      asOf: AS_OF,
      engineId: 'sector.industrials',
      policy: CLOSING,
    });
    assert.equal(refused.kind, 'REFUSED');
    if (refused.kind === 'REFUSED') {
      assert.equal(refused.refusal.code, 'ENGINE_INPUT_UNAUTHORIZED');
      assert.match(refused.refusal.detail, /backlog/);
    }
  });
});
