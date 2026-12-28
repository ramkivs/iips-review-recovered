/**
 * Unit tests for sector-specific valuation calculators implemented in `methods.ts`:
 *   • Utilities: `REGULATED_ASSET_BASE` (`UM_RAB` × justified EV/RAB multiple → equity bridge → per share)
 *   • Capital Markets (AMCs): `P_AUM` (`CM_AUM` × `P_AUM_PCT` → per share)
 *   • Materials: `NAV_RESERVES` (finite-life post-tax EBITDA annuity × cost-curve quartile → equity bridge → per share)
 *   • Energy: `NAV_RESERVES` (15-year post-tax EBITDA annuity × clamped RRR → equity bridge → per share)
 *   • Insurance (Life): `P_EMBEDDED_VALUE` (VNB-margin-adjusted EV multiple gated on solvency floor → per share)
 *   • Energy (Upstream): `EV_EBITDAX` (lifting-cost-adjusted EBITDA proxy multiple → equity bridge → per share)
 *   • Telecom: `EV_SUBSCRIBER` (subscribers × annualised ARPU × multiple → equity bridge → per share)
 */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import type { OperatingMetricRecord } from '../../src/investment/contracts/operatingMetrics';
import { present } from '../../src/investment/contracts/observation';
import { buildCapitalStructure } from '../../src/investment/assessment/capitalStructure';
import { evaluateMethods, type MethodContext } from '../../src/investment/assessment/methods';
import { selectSeries } from '../../src/investment/assessment/periods';
import { VALUATION_POLICY } from '../../src/investment/assessment/policy';
import { annualPeriod } from './assessmentFixtures';

const SRC = { kind: 'OPERATOR_ENTERED' as const, ref: 'test-fixture' };

function metric(
  issuerId: string,
  metricId: OperatingMetricRecord['metricId'],
  value: number,
  unit: OperatingMetricRecord['unit'],
  periodEnd: string,
  statementScope: OperatingMetricRecord['statementScope'] = 'CONSOLIDATED',
): OperatingMetricRecord {
  return {
    issuerId,
    metricId,
    observation: present(value, SRC, { periodEnd }),
    unit,
    periodEnd,
    statementScope,
    sourceClass: 'OPERATOR_ENTERED',
    sourceRef: 'test-fixture',
    observedAt: '2026-12-26',
    validation: 'VALID',
    validationDetail: null,
  };
}

function makeContext(
  sector: MethodContext['sector'],
  metrics: readonly OperatingMetricRecord[],
  longTermDebt = 10_000_000_000,
  ebitda = 20_000_000_000,
): MethodContext {
  const issuerId = metrics[0]?.issuerId ?? 'IN:CIN:L00000MH2000PLC000001';
  const period = annualPeriod(issuerId, {
    periodStart: '2025-04-01',
    periodEnd: '2026-03-31',
    values: {
      REVENUE_FROM_OPERATIONS: 100_000_000_000,
      OPERATING_PROFIT: ebitda * 0.8,
      PROFIT_BEFORE_TAX: ebitda * 0.6,
      FINANCE_COSTS: ebitda * 0.2,
      DEPRECIATION_AND_AMORTISATION: ebitda * 0.2,
      NET_PROFIT: ebitda * 0.45,
      NET_PROFIT_ATTRIBUTABLE_TO_OWNERS: ebitda * 0.45,
      TOTAL_EQUITY: 50_000_000_000,
      EQUITY_ATTRIBUTABLE_TO_OWNERS: 50_000_000_000,
      TOTAL_ASSETS: 150_000_000_000,
      LONG_TERM_BORROWINGS: longTermDebt,
      SHORT_TERM_BORROWINGS: 0,
      CURRENT_MATURITIES_OF_LONG_TERM_DEBT: 0,
      LEASE_LIABILITIES: 0,
      CASH_AND_CASH_EQUIVALENTS: 0,
      CURRENT_INVESTMENTS: 0,
      NON_CONTROLLING_INTEREST: 0,
      PREFERENCE_CAPITAL: 0,
      EPS_DILUTED: (ebitda * 0.45) / 100_000_000,
    },
  });
  const series = selectSeries([period], issuerId);
  const structure = buildCapitalStructure(series, { asOf: '2026-12-26', datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V5' });
  return {
    series,
    structure,
    sector,
    policy: VALUATION_POLICY,
    wacc: VALUATION_POLICY.discountRate.value,
    growth: VALUATION_POLICY.terminalGrowthDefault,
    metrics,
    dividendDeclarations: [],
    generatedAt: '2026-12-26T00:00:00Z',
  };
}

describe('sector-specific valuation calculators', () => {
  test('Utilities REGULATED_ASSET_BASE computes EV/RAB justified multiple and discloses STANDALONE metric fallback', () => {
    const ctx = makeContext(
      'Utilities',
      [
        metric('IN:CIN:L31200GJ2004PLC044068', 'UM_RAB', 9316.32, 'INR_CRORE', '2026-03-31', 'STANDALONE'),
        metric('IN:CIN:L31200GJ2004PLC044068', 'UM_ALLOWED_ROE', 13, 'PERCENT', '2026-03-31', 'STANDALONE'),
      ],
      10_000_000_000,
    );
    const res = evaluateMethods(ctx).find((m) => m.methodId === 'REGULATED_ASSET_BASE')!;
    assert.equal(res.applicable, true);
    assert.ok(res.output !== null);
    assert.equal(res.output.perShareMid.presence, 'PRESENT');
    const coe = VALUATION_POLICY.discountRate.costOfEquity;
    const g = VALUATION_POLICY.terminalGrowthDefault;
    const expectedMult = (0.13 - g) / (coe - g);
    const expectedMid = (9316.32 * 1e7 * expectedMult - 10_000_000_000) / 100_000_000;
    assert.ok(Math.abs((res.output.perShareMid.value as number) - expectedMid) < 1e-2);
    assert.equal(res.assumptions.metricScope, 'STANDALONE');
    assert.equal(res.assumptions.multipleBasis, 'POLICY_DEFAULT');
    assert.ok(res.output.basis.includes('STANDALONE metric scope'));
  });

  test('Utilities REGULATED_ASSET_BASE refuses cleanly when UM_RAB or UM_ALLOWED_ROE is missing', () => {
    const res = evaluateMethods(makeContext('Utilities', [])).find((m) => m.methodId === 'REGULATED_ASSET_BASE')!;
    assert.equal(res.applicable, false);
    assert.equal(res.output, null);
    assert.ok(res.notApplicableReason?.includes('MANDATORY_METRIC_MISSING'));
  });

  test('Capital Markets P_AUM computes direct equity value at 4.5% of closing AUM', () => {
    const ctx = makeContext('Capital Markets', [
      metric('IN:CIN:L65991MH1999PLC123027', 'CM_AUM', 500_000, 'INR_CRORE', '2026-03-31'),
    ]);
    const res = evaluateMethods(ctx).find((m) => m.methodId === 'P_AUM')!;
    assert.equal(res.applicable, true);
    assert.ok(res.output !== null);
    const expectedMid = (500_000 * 1e7 * VALUATION_POLICY.multiples.P_AUM_PCT) / 100_000_000;
    assert.ok(Math.abs((res.output.perShareMid.value as number) - expectedMid) < 1e-2);
    assert.ok(Math.abs((res.output.perShareLow.value as number) - expectedMid * 0.8) < 1e-2);
    assert.ok(Math.abs((res.output.perShareHigh.value as number) - expectedMid * 1.2) < 1e-2);
    assert.equal(res.assumptions.multipleBasis, 'POLICY_DEFAULT');
  });

  test('Materials NAV_RESERVES values finite-life post-tax EBITDA annuity scaled by cost-curve quartile', () => {
    const ctx = makeContext(
      'Materials',
      [
        metric('IN:CIN:L13209MH1965PLC291394', 'MM_RESERVE_LIFE', 11.58, 'YEARS', '2025-03-31'),
        metric('IN:CIN:L13209MH1965PLC291394', 'MM_COST_POSITION', 1, 'INDEX', '2025-03-31'),
      ],
      10_000_000_000,
      20_000_000_000,
    );
    const res = evaluateMethods(ctx).find((m) => m.methodId === 'NAV_RESERVES')!;
    assert.equal(res.applicable, true);
    assert.ok(res.output !== null);
    const wacc = VALUATION_POLICY.discountRate.value;
    const tax = VALUATION_POLICY.discountRate.taxRate;
    const annuity = (1 - (1 + wacc) ** -11.58) / wacc;
    const expectedEv = 20_000_000_000 * (1 - tax) * annuity * 1.1;
    const expectedMid = (expectedEv - 10_000_000_000) / 100_000_000;
    assert.ok(Math.abs((res.output.perShareMid.value as number) - expectedMid) < 1e-2);
    assert.equal(res.assumptions.costQuartile, 1);
    assert.equal(res.assumptions.costCurveMultiplier, 1.1);
  });

  test('Energy NAV_RESERVES values 15-year post-tax EBITDA annuity scaled by reserve replacement ratio', () => {
    const ctx = makeContext(
      'Energy',
      [metric('IN:CIN:L74899DL1993GOI054155', 'EM_RESERVE_REPLACEMENT', 1.17, 'RATIO', '2026-03-31')],
      10_000_000_000,
      20_000_000_000,
    );
    const res = evaluateMethods(ctx).find((m) => m.methodId === 'NAV_RESERVES')!;
    assert.equal(res.applicable, true);
    assert.ok(res.output !== null);
    const wacc = VALUATION_POLICY.discountRate.value;
    const tax = VALUATION_POLICY.discountRate.taxRate;
    const annuity = (1 - (1 + wacc) ** -15) / wacc;
    const expectedEv = 20_000_000_000 * (1 - tax) * annuity * 1.17;
    const expectedMid = (expectedEv - 10_000_000_000) / 100_000_000;
    assert.ok(Math.abs((res.output.perShareMid.value as number) - expectedMid) < 1e-2);
    assert.equal(res.assumptions.rrrFactor, 1.17);
    assert.equal(res.assumptions.multipleBasis, 'POLICY_DEFAULT');
  });

  test('Insurance P_EMBEDDED_VALUE scales embedded value by VNB-margin-adjusted multiple and enforces solvency floor', () => {
    const okCtx = makeContext('Insurance', [
      metric('IN:EQISIN:INE0J1Y01017', 'IM_EMBEDDED_VALUE', 789185, 'INR_CRORE', '2026-03-31'),
      metric('IN:EQISIN:INE0J1Y01017', 'IM_VNB_MARGIN', 21.2, 'PERCENT', '2026-03-31'),
      metric('IN:EQISIN:INE0J1Y01017', 'IM_SOLVENCY', 2.35, 'RATIO', '2026-03-31'),
    ]);
    const okRes = evaluateMethods(okCtx).find((m) => m.methodId === 'P_EMBEDDED_VALUE')!;
    assert.equal(okRes.applicable, true);
    assert.ok(okRes.output !== null);
    const vnbAdj = 1 + ((21.2 - 18.0) / 100) * 5;
    const mult = 1.5 * vnbAdj;
    const expectedMid = (789185 * 1e7 * mult) / 100_000_000;
    assert.ok(Math.abs((okRes.output.perShareMid.value as number) - expectedMid) < 1e-1);
    assert.equal(okRes.assumptions.multipleBasis, 'POLICY_DEFAULT');

    const lowSolvCtx = makeContext('Insurance', [
      metric('IN:EQISIN:INE0J1Y01017', 'IM_EMBEDDED_VALUE', 789185, 'INR_CRORE', '2026-03-31'),
      metric('IN:EQISIN:INE0J1Y01017', 'IM_VNB_MARGIN', 21.2, 'PERCENT', '2026-03-31'),
      metric('IN:EQISIN:INE0J1Y01017', 'IM_SOLVENCY', 1.2, 'RATIO', '2026-03-31'),
    ]);
    const lowRes = evaluateMethods(lowSolvCtx).find((m) => m.methodId === 'P_EMBEDDED_VALUE')!;
    assert.equal(lowRes.output, null);
    assert.ok(lowRes.notApplicableReason?.startsWith('SOLVENCY_BELOW_REGULATORY_FLOOR'));
  });

  test('Insurance P_EMBEDDED_VALUE reports NON_LIFE_INSURER_NOT_APPLICABLE for general insurers', () => {
    const base = makeContext('Insurance', [
      metric('IN:CIN:L67200MH2000PLC129408', 'IM_SOLVENCY', 2.67, 'RATIO', '2026-03-31'),
    ]);
    const genRes = evaluateMethods({ ...base, sectorSubsegment: 'general' }).find((m) => m.methodId === 'P_EMBEDDED_VALUE')!;
    assert.equal(genRes.applicable, false);
    assert.ok(genRes.notApplicableReason?.startsWith('NON_LIFE_INSURER_NOT_APPLICABLE:'));
    assert.equal(genRes.inputs[0]?.name, 'solvencyRatio');
    assert.equal(genRes.inputs[0]?.observation.value, 2.67);
  });

  test('Energy EV_EBITDAX modulates multiple by lifting cost and discloses EBITDA proxy', () => {
    const ctx = makeContext(
      'Energy',
      [metric('IN:CIN:L11101AS1959GOI001148', 'EM_LIFTING_COST_USD_BOE', 40, 'USD_PER_BOE', '2024-03-31')],
      5_000_000_000,
      20_000_000_000,
    );
    const res = evaluateMethods(ctx).find((m) => m.methodId === 'EV_EBITDAX')!;
    assert.equal(res.applicable, true);
    assert.ok(res.output !== null);
    const costAdj = 1 - (40 - 25) / 100;
    const mult = 6.0 * costAdj;
    const expectedMid = (20_000_000_000 * mult - 5_000_000_000) / 100_000_000;
    assert.ok(Math.abs((res.output.perShareMid.value as number) - expectedMid) < 1e-2);
    assert.equal(res.assumptions.ebitdaxProxy, 'EBITDA_AS_FILED_NO_EXPLORATION_ADD_BACK');
  });

  test('Telecom EV_SUBSCRIBER values subscribers by annualised ARPU multiple through equity bridge', () => {
    const ctx = makeContext(
      'Telecom',
      [
        metric('IN:CIN:L74899HR1995PLC095967', 'TL_SUBSCRIBERS', 373_200_000, 'COUNT', '2026-03-31'),
        metric('IN:CIN:L74899HR1995PLC095967', 'TL_ARPU', 257, 'INR', '2026-03-31'),
      ],
      100_000_000_000,
      20_000_000_000,
    );
    const res = evaluateMethods(ctx).find((m) => m.methodId === 'EV_SUBSCRIBER')!;
    assert.equal(res.applicable, true);
    assert.ok(res.output !== null);
    const ev = 373_200_000 * 257 * 12 * 5.0;
    const expectedMid = (ev - 100_000_000_000) / 100_000_000;
    assert.ok(Math.abs((res.output.perShareMid.value as number) - expectedMid) < 1e-1);
    assert.equal(res.assumptions.multipleBasis, 'POLICY_DEFAULT');
  });
});
