/**
 * An IT-services issuer that reports expenses by nature has no NRR, recurring-revenue or gross-margin record.
 * The v1.0.0 scorer would score the emptied quality pillar as 0, so the issuer path must refuse instead.
 * That refusal (`execution/inputs.ts`, METRIC_ABSENT is not a safe omission on v1.0.0) must stay in place.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter } from '../../src/integration/EngineApiAdapter';
import { executePortfolioEngines } from '../../src/investment/execution';
import type { DatasetContent } from '../../src/investment/fundamentals/types';
import type { MetricId } from '../../src/investment/contracts/operatingMetrics';
import { AS_OF, FY25, FY26, filed, issuer, metricRecord, period, tradingPeriodValues } from './w10Fixtures';

const ISSUER = 'IN:EQISIN:IN0000000155';
const SECURITY = 'IN:ISIN:IN0000000155';

/** Synthetic issuer; only the disclosed gross margin varies. */
function run(grossMargin: number | null) {
  const year = (fiscal: typeof FY26, revenue: number) => {
    const base = tradingPeriodValues({
      fiscal, revenue, ebitda: revenue * 0.18, netProfit: revenue * 0.11, capex: revenue * 0.03,
      grossDebt: { shortTerm: 0, currentMaturities: 0, longTerm: 20, leases: 0 },
    });
    const f = (value: number) => filed(value, fiscal.periodEnd);
    return period({
      issuerId: ISSUER, fiscal, derived: base.derived,
      values: {
        ...base.values, OPERATING_CASH_FLOW: f(revenue * 0.14), RD_EXPENSE_RECOGNISED: f(revenue * 0.01),
        RD_DEVELOPMENT_CAPITALISED: f(0), SHARES_OUTSTANDING: f(100), NON_CONTROLLING_INTEREST: f(0),
        CURRENT_INVESTMENTS: f(0), PREFERENCE_CAPITAL: f(0), TOTAL_INCOME: f(revenue), OTHER_INCOME: f(0),
      },
    });
  };
  const metric = (metricId: MetricId, value: number) => metricRecord({ issuerId: ISSUER, metricId, value, periodEnd: FY26.periodEnd });
  const content: DatasetContent = {
    datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V6',
    issuers: [{ ...issuer({ issuerId: ISSUER, legalName: 'Synthetic IT Co', sector: 'Technology', subSegment: 'it-services' }), archetype: 'services-project' }],
    securities: [{ securityId: SECURITY, issuerId: ISSUER, instrumentType: 'EQUITY', status: 'ASSESSABLE', statusReason: null }],
    listings: [{
      listingId: 'IN:NSE:SYN:EQ:EQUITY', securityId: SECURITY, issuerId: ISSUER, exchange: 'NSE', symbol: 'SYN', series: 'EQ',
      instrumentType: 'EQUITY', effectiveFrom: '2000-01-01', effectiveTo: null,
    }],
    periods: [year(FY25, 900), year(FY26, 1000)],
    prices: [{ securityId: SECURITY, value: 25, currency: 'INR', asOf: '2026-09-29', kind: 'CLOSE', source: 'DATASET_EOD', sourceRef: 'synthetic', adjustment: null }],
    corporateActions: [],
    operatingMetrics: [
      metric('TM_TOP10_CUSTOMER_PCT', 30),
      ...(grossMargin === null ? [] : [metric('TM_GROSS_MARGIN_PCT', grossMargin)]),
    ],
    issues: [],
  };
  return executePortfolioEngines({
    content, asOf: AS_OF, policy: { allowClosingBalanceRatioDerivations: true },
    portfolio: {
      portfolioId: 'P', revision: 1, readSource: 'synthetic', observedAt: '2026-09-30T00:00:00Z',
      holdings: [{
        holdingIndex: 0, securityId: SECURITY, isin: 'IN0000000155', series: 'EQ', issuerId: ISSUER, identityState: 'RESOLVED',
        resolutionBasis: 'ISIN', assessable: true, reason: null, weightPercentage: 100,
      }],
    },
  });
}

test('a by-nature IT-services issuer is refused on v1.0.0, never scored', () => {
  const report = run(null);
  assert.equal(report.executions.length, 0);
  assert.equal(report.refusals.length, 1);
  assert.equal(report.refusals[0]!.code, 'ENGINE_INPUT_UNAUTHORIZED');
  assert.deepEqual(report.refusals[0]!.fieldRefusals.map((f) => [f.field, f.outcome]), [['grossMargin', 'NOT_APPLICABLE']]);
});

test('the same issuer with a disclosed gross margin executes as v1.0.0 with no verification status', () => {
  const report = run(30.18);
  assert.equal(report.refusals.length, 0);
  assert.equal(report.executions.length, 1);
  assert.equal(report.executions[0]!.engineVersion, '1.0.0');
  assert.ok(!JSON.stringify(report.executions[0]!.output).includes('erificationStatus'));
});

test('why the refusal matters: v1.0.0 scores an emptied quality pillar as 0', () => {
  const composite = (extra: Record<string, number>) =>
    new EngineApiAdapter().execute({
      apiVersion: '1.0', engineId: 'sector.technology', requestId: 'by-nature',
      inputs: {
        subsegment: 'it-services', archetype: 'services-project', ebitdaMargin: 18, revenueGrowth: 11, debtEbitda: 0.1,
        evRevenue: 13, fcfYield: 4.4, rdIntensity: 1, customerConcentration: 30, capexIntensity: 3, ...extra,
      },
    }).composite!;
  assert.ok(composite({}) < composite({ grossMargin: 29 }) - 5, 'withholding the metric scores far below its worst band');
});
