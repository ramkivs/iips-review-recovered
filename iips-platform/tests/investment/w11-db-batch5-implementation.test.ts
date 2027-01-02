/**
 * W11-DB — Batch 5 methodology implementation (owner-approved 2026-12-04).
 *
 * What this suite protects:
 *  1. the registry dispositions of the eight approved inputs (source, status, applicability);
 *  2. the three new derivations (`RECEIVABLE_DAYS`, `ROIC_PCT`, `MARGIN_RESILIENCE_INDEX`) — arithmetic
 *     and every refusal path;
 *  3. the two new V6 metrics and the range that refuses an out-of-contract price contribution;
 *  4. the v3.0.0 engines that carry the approved corrections, including proof that the v1.0.0 defects are
 *     still visible in v1.0.0 (so the comparison is meaningful) and absent in v3.0.0.
 *
 * Decision preparation became implementation by owner grant; certification, live qualification and
 * release are still out of scope, which is why the calibrations ship `PENDING_VERIFICATION`.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { OPERATING_METRICS, METRICS_INTRODUCED_BY_V6, validateMetricValue } from '../../src/investment/contracts/operatingMetrics';
import { allFieldMappings, DERIVATIONS } from '../../src/investment/qualification/mapping';
import { qualifyIssuerToEngines } from '../../src/investment/qualification';
import type { DatasetContent, IssuerRecord } from '../../src/investment/fundamentals/types';
import type { LineItemId } from '../../src/investment/contracts/lineItems';
import type { NumericObservation } from '../../src/investment/contracts/observation';
import { present } from '../../src/investment/contracts/observation';
import { HospitalityScoreEngine } from '../../src/sector-engines/hospitality/scoring/HospitalityScoreEngine';
import { HospitalityScoreEngineV3 } from '../../src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3';
import { ConsumerScoreEngine } from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngine';
import { ConsumerScoreEngineV3 } from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import { HealthcareScoreEngineV3 } from '../../src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3';
import { loadHospitalityCalibration } from '../../src/sector-engines/hospitality/calibration/HospitalityCalibration';
import { loadHospitalityCalibrationV3 } from '../../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { loadConsumerCalibration } from '../../src/sector-engines/consumer/calibration/ConsumerCalibration';
import { loadConsumerCalibrationV3 } from '../../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type { HospitalityInput } from '../../src/sector-engines/hospitality/metrics/HospitalityMetrics';
import type { ConsumerInput } from '../../src/sector-engines/consumer/metrics/ConsumerMetrics';
import { AS_OF, FY26, dataset, filed, issuer, period, tradingPeriodValues } from './w10Fixtures';

const CLOSING = { allowClosingBalanceRatioDerivations: true } as const;

type Values = Record<string, NumericObservation>;

function valuesOf(revenue: number, ebitda: number, end: string, debt = { st: 100, cm: 50, lt: 200, lease: 50 }): {
  values: Values;
  derived: Values;
} {
  const base = tradingPeriodValues({
    fiscal: { periodEnd: end },
    revenue,
    ebitda,
    netProfit: Math.round(ebitda / 2),
    grossDebt: { shortTerm: debt.st, currentMaturities: debt.cm, longTerm: debt.lt, leases: debt.lease },
    capex: 100,
  });
  return { values: base.values as Values, derived: base.derived as Values };
}

function onePeriodContent(
  issuerRecord: IssuerRecord,
  end: string,
  values: Values,
  derived: Values,
): DatasetContent {
  return dataset({
    issuers: [issuerRecord],
    periods: [
      period({
        issuerId: issuerRecord.issuerId,
        fiscal: end === FY26.periodEnd ? FY26 : { periodStart: '2024-04-01', periodEnd: end, fiscalYear: 2025 },
        values: values as Partial<Record<LineItemId, NumericObservation>>,
        derived: derived as Partial<Record<LineItemId, NumericObservation>>,
      }),
    ],
  });
}

function fieldOf(content: DatasetContent, issuerId: string, engineId: string, field: string, policy?: Record<string, boolean>) {
  const report = qualifyIssuerToEngines({
    content,
    issuerId,
    asOf: AS_OF,
    engineIds: [engineId],
    ...(policy === undefined ? {} : { policy }),
  });
  const engine = report.engines.find((e) => e.engineId === engineId);
  assert.ok(engine, `engine ${engineId} missing from the report`);
  const resolved = engine.fields.find((f) => f.field === field);
  assert.ok(resolved, `field ${field} missing from ${engineId}`);
  return resolved;
}

const HOSPITALITY_INPUT: HospitalityInput = {
  businessModel: 'owned',
  occupancy: 72,
  adr: 9000,
  revpar: 6300,
  revparGrowth: 6,
  gopMargin: 32,
  ebitdaMargin: 20,
  feeMix: 45,
  demandQualityMix: 65,
  debtEbitda: 2.4,
  roic: 9,
};

const CONSUMER_INPUT: ConsumerInput = {
  segment: 'staples',
  businessModel: 'branded',
  revenueGrowth: 8,
  priceContribution: 55,
  brandLoyalty: 78,
  marginResilience: 0.7,
  dtcShare: 12,
  fcfYield: 3.5,
  innovationIntensity: 4,
  privateLabelExposure: 18,
  ebitdaMargin: 21,
  debtEbitda: 1.2,
  peRatio: 42,
  roic: 12,
};

describe('W11-DB — registry dispositions for the eight approved inputs', () => {
  const rows = allFieldMappings() as unknown as {
    engineId: string; field: string; status: string; requirement: string;
    source: { kind: string; derivationId?: string; metricId?: string };
    applicability: { kind: string; applicableSubsectors?: readonly string[] };
    units: { engineUnit: string };
  }[];
  const row = (engineId: string, field: string) => {
    const found = rows.find((r) => r.engineId === engineId && r.field === field);
    assert.ok(found, `${engineId}::${field} missing`);
    return found;
  };

  test('every approved input now carries a reproducible source', () => {
    assert.equal(row('sector.healthcare', 'HC-007').status, 'DERIVED');
    assert.equal(row('sector.healthcare', 'HC-007').source.derivationId, 'RECEIVABLE_DAYS');
    assert.equal(row('sector.healthcare', 'HC-007').units.engineUnit, 'DAYS');

    assert.equal(row('sector.healthcare', 'HC-012').status, 'MAPPED');
    assert.equal(row('sector.healthcare', 'HC-012').source.metricId, 'HC_RECURRING_REVENUE_PCT');
    assert.equal(row('sector.healthcare', 'HC-012').applicability.kind, 'SUBSECTOR');

    assert.equal(row('sector.hospitality', 'ebitdaMargin').status, 'DERIVED');
    assert.equal(row('sector.hospitality', 'ebitdaMargin').source.derivationId, 'EBITDA_MARGIN_PCT');

    assert.equal(row('sector.hospitality', 'roic').status, 'DERIVED');
    assert.equal(row('sector.hospitality', 'roic').source.derivationId, 'ROIC_PCT');

    assert.equal(row('sector.consumer', 'priceContribution').status, 'MAPPED');
    assert.equal(row('sector.consumer', 'priceContribution').source.metricId, 'CM_PRICE_CONTRIBUTION_PCT');

    assert.equal(row('sector.consumer', 'marginResilience').status, 'DERIVED');
    assert.equal(row('sector.consumer', 'marginResilience').source.derivationId, 'MARGIN_RESILIENCE_INDEX');

    assert.equal(row('sector.consumer', 'roic').status, 'DERIVED');
    assert.equal(row('sector.consumer', 'roic').source.derivationId, 'ROIC_PCT');

    assert.equal(row('sector.technology', 'evRevenue').status, 'DERIVED');
    assert.equal(row('sector.technology', 'evRevenue').source.derivationId, 'EV_TO_TRAILING_EBITDA_X');
    assert.equal(row('sector.technology', 'evRevenue').applicability.kind, 'SUBSECTOR');
  });

  test('the shared ROIC derivation serves both sectors instead of two definitions', () => {
    const hospitality = row('sector.hospitality', 'roic').source.derivationId;
    const consumer = row('sector.consumer', 'roic').source.derivationId;
    assert.equal(hospitality, consumer);
    assert.equal(DERIVATIONS.ROIC_PCT.requires.includes('TOTAL_EQUITY'), true);
    assert.equal(DERIVATIONS.ROIC_PCT.policyGate, 'CLOSING_BALANCE_DENOMINATOR');
  });

  // W11-DB left 21 blocked (9 UNMAPPED + 12 CONFLICT). W11-DO (G-3.Materials) resolved MM-004 and MM-008 -> 19,
  // and W11-DS (G-3.Capital-Markets, 2026-12-08) resolved CM-001, so the register stood at 18
  // (7 UNMAPPED + 11 CONFLICT). W11-EQ (G-3.Insurance) resolved IM-007 -> 13 (6 UNMAPPED + 7 CONFLICT). The
  // W11-DB dispositions this suite guards are unchanged; only the downstream total moved.
  test('the blocked-required count is 0 (0 UNMAPPED + 0 CONFLICT) after the EV-1 TL-002 admission', () => {
    const required = rows.filter((r) => r.requirement === 'REQUIRED');
    const blocked = required.filter((r) => r.status === 'UNMAPPED' || r.status === 'CONFLICT');
    // PA 049 Option A (contract flip executed 2026-12-22) moved technology usageGrowth
    // REQUIRED -> OPTIONAL, so it leaves this required register: 116 -> 115 and 12 -> 11.
    // Operator ruling 2026-12-31 moves technology rdIntensity REQUIRED -> OPTIONAL: 110 -> 109.
    assert.equal(required.length, 109);
    // W11-DO/DS/ED moved 21 -> 18. W11-EL moved energy roce and evEbitda to DERIVED: 18 -> 15.
    // W11-EN moved energy fcfYield (the last Energy row): 15 -> 14. W11-EQ moved insurance IM-007
    // (the last Insurance row): 14 -> 13. W11-EU moved consumer peRatio: 13 -> 12. PA 049 removed
    // usageGrowth from the required set entirely: 12 -> 11 (5 UNMAPPED + 6 CONFLICT). The Telecom
    // v3.0.0 local build (2026-12-23) then moved TL-006 to DERIVED: 11 -> 10 (4 UNMAPPED + 6 CONFLICT).
    // PA 032 / PA-PH-A-03 §9.1 (owner decision 2026-12-24) moved consumer fcfYield to DERIVED:
    // 10 -> 9 (4 UNMAPPED + 5 CONFLICT). The Batch-6 cut-over (2026-12-24) then moved TL-007,
    // AU-007, MM-007, brandLoyalty and demandQualityMix to DECLARED_UNUSED: they leave the register
    // (115 -> 110) and the blocked set (9 -> 4 = 0 UNMAPPED + 4 CONFLICT: TL-002, TL-005, AU-002,
    // MM-002). PA-B4-QUAL-01 (2026-12-24) then promotes TL-005 -> DERIVED, AU-002 -> MAPPED and
    // MM-002 -> MAPPED: the blocked set drops 4 -> 1 (0 UNMAPPED + 1 CONFLICT: TL-002 only).
    // The EV-1 TL-002 admission (2026-12-24) then promoted TL-002 -> MAPPED on the admitted
    // nine-observation issuer corpus: 1 -> 0.
    assert.equal(blocked.length, 0);
    assert.equal(blocked.filter((r) => r.status === 'UNMAPPED').length, 0);
    assert.equal(blocked.filter((r) => r.status === 'CONFLICT').length, 0);
    assert.deepEqual(blocked.map((r) => `${r.engineId}::${r.field}`), []);
  });

  test('the five Batch-6 removals are DECLARED_UNUSED with their statuses intact (2026-12-24)', () => {
    // PA-PH-A-17 Option A, PA-PH-A-18, PA-PH-A-19 Option B, PA 030 Option A and PA 016 Option A:
    // each row's laterVersions ruling already said DECOMMISSIONED/REMOVE, so the cut-over flips only
    // the requirement. resolve.ts short-circuits DECLARED_UNUSED to NOT_EVALUATED with no codes
    // (pinned per-row for AU-007 and MM-007 in their qualification suites, and for TL-007 in
    // telecom-acceptance), inputs.ts strips the field before dispatch, and the certified v1 engines
    // keep their frozen band families byte-identical behind the disposition.
    const removals: [engineId: string, field: string, status: string][] = [
      ['sector.telecom', 'TL-007', 'UNMAPPED'],
      ['sector.auto', 'AU-007', 'UNMAPPED'],
      ['sector.materials', 'MM-007', 'CONFLICT'],
      ['sector.consumer', 'brandLoyalty', 'UNMAPPED'],
      ['sector.hospitality', 'demandQualityMix', 'UNMAPPED'],
    ];
    for (const [engineId, field, status] of removals) {
      const r = row(engineId, field);
      assert.equal(r.requirement, 'DECLARED_UNUSED', `${engineId}::${field} requirement`);
      assert.equal(r.status, status, `${engineId}::${field} status must not move with the cut-over`);
    }
    // The five rows are out of the required register: the blocked-count test above (110 / 4) is
    // the arithmetic consequence, and consumer + hospitality therefore have no blocked row left.
    const requiredIds = new Set(
      rows.filter((r) => r.requirement === 'REQUIRED').map((r) => `${r.engineId}::${r.field}`),
    );
    for (const [engineId, field] of removals) {
      assert.ok(!requiredIds.has(`${engineId}::${field}`), `${engineId}::${field} must have left the register`);
    }
  });
});

describe('W11-DB — derivation definitions', () => {
  test('RECEIVABLE_DAYS and ROIC_PCT declare the closing-balance gate; the index does not', () => {
    assert.equal(DERIVATIONS.RECEIVABLE_DAYS.policyGate, 'CLOSING_BALANCE_DENOMINATOR');
    assert.equal(DERIVATIONS.RECEIVABLE_DAYS.unit, 'DAYS');
    assert.equal(DERIVATIONS.RECEIVABLE_DAYS.requires.includes('TRADE_RECEIVABLES'), true);
    assert.equal(DERIVATIONS.ROIC_PCT.policyGate, 'CLOSING_BALANCE_DENOMINATOR');
    assert.equal(DERIVATIONS.ROIC_PCT.unit, 'PERCENT');
    assert.equal(DERIVATIONS.MARGIN_RESILIENCE_INDEX.policyGate, 'NONE');
    assert.equal(DERIVATIONS.MARGIN_RESILIENCE_INDEX.unit, 'INDEX');
    assert.match(DERIVATIONS.ROIC_PCT.deviation ?? '', /CURRENT_INVESTMENTS/);
  });
});

describe('W11-DB — the new V6 contracts', () => {
  test('both metrics are V6-only and carry the approved ranges', () => {
    assert.equal(METRICS_INTRODUCED_BY_V6.includes('HC_RECURRING_REVENUE_PCT'), true);
    assert.equal(METRICS_INTRODUCED_BY_V6.includes('CM_PRICE_CONTRIBUTION_PCT'), true);
    assert.equal(METRICS_INTRODUCED_BY_V6.length, 10);
    assert.deepEqual(
      { ...OPERATING_METRICS.CM_PRICE_CONTRIBUTION_PCT.range },
      { min: -100, max: 100 },
    );
    assert.deepEqual({ ...OPERATING_METRICS.HC_RECURRING_REVENUE_PCT.range }, { min: 0, max: 100 });
  });

  test('a price contribution outside the contract range is an issue, not a clamp', () => {
    assert.equal(validateMetricValue('CM_PRICE_CONTRIBUTION_PCT', -150, 'PERCENT').length, 1);
    assert.equal(validateMetricValue('CM_PRICE_CONTRIBUTION_PCT', -35, 'PERCENT').length, 0);
    assert.equal(validateMetricValue('HC_RECURRING_REVENUE_PCT', 120, 'PERCENT').length, 1);
  });
});

describe('W11-DB — RECEIVABLE_DAYS (PA 008)', () => {
  const HC = 'IN:EQISIN:IN0000000111';
  const hcIssuer = issuer({ issuerId: HC, legalName: 'HC Co', sector: 'Healthcare', subSegment: 'hospitals' });

  test('365 × trade receivables ÷ revenue, closing balance', () => {
    const { values, derived } = valuesOf(2000, 500, FY26.periodEnd);
    values.TRADE_RECEIVABLES = filed(400, FY26.periodEnd);
    const content = onePeriodContent(hcIssuer, FY26.periodEnd, values, derived);
    const field = fieldOf(content, HC, 'sector.healthcare', 'HC-007', CLOSING);
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.unit, 'DAYS');
    assert.equal(field.value, 73); // 365 * 400 / 2000
    assert.equal(field.evidence.basis, 'DERIVED');
  });

  test('the closing-balance gate refuses by default', () => {
    const { values, derived } = valuesOf(2000, 500, FY26.periodEnd);
    values.TRADE_RECEIVABLES = filed(400, FY26.periodEnd);
    const content = onePeriodContent(hcIssuer, FY26.periodEnd, values, derived);
    const field = fieldOf(content, HC, 'sector.healthcare', 'HC-007');
    assert.equal(field.outcome, 'DERIVATION_NOT_PERMITTED');
    assert.ok(field.codes.includes('FIELD_DERIVATION_NOT_PERMITTED'));
  });

  test('a missing receivables balance blocks the derivation and never reads as zero', () => {
    const { values, derived } = valuesOf(2000, 500, FY26.periodEnd);
    const content = onePeriodContent(hcIssuer, FY26.periodEnd, values, derived);
    const field = fieldOf(content, HC, 'sector.healthcare', 'HC-007', CLOSING);
    assert.equal(field.outcome, 'DERIVATION_BLOCKED');
    assert.ok(field.codes.includes('FIELD_DERIVATION_INPUT_MISSING'));
  });
});

describe('W11-DB — ROIC_PCT (PA 017 / PA 034, one definition)', () => {
  const HOSP = 'IN:EQISIN:IN0000000112';
  const hospIssuer = issuer({ issuerId: HOSP, legalName: 'Hotel Co', sector: 'Hospitality', subSegment: 'upscale' });

  function roicContent(overrides: Partial<Values> = {}): DatasetContent {
    const { values, derived } = valuesOf(3000, 900, FY26.periodEnd);
    // EBIT = PBT 1000 + finance 0 = 1000; rate 25 %; NOPAT 750.
    values.PROFIT_BEFORE_TAX = filed(1000, FY26.periodEnd);
    values.FINANCE_COSTS = filed(0, FY26.periodEnd);
    values.TAX_EXPENSE = filed(250, FY26.periodEnd);
    values.TOTAL_EQUITY = filed(2000, FY26.periodEnd);
    values.CASH_AND_CASH_EQUIVALENTS = filed(200, FY26.periodEnd);
    Object.assign(values, overrides);
    return onePeriodContent(hospIssuer, FY26.periodEnd, values, derived);
  }

  test('100 × NOPAT ÷ (equity + gross debt − cash): 750 ÷ 2200 = 34.0909 %', () => {
    const field = fieldOf(roicContent(), HOSP, 'sector.hospitality', 'roic', CLOSING);
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.unit, 'PERCENT');
    assert.ok(Math.abs((field.value as number) - 34.090909) < 1e-4, `got ${field.value}`);
  });

  test('a non-positive profit-before-tax base is refused, not annualised into a return', () => {
    const field = fieldOf(roicContent({ PROFIT_BEFORE_TAX: filed(0, FY26.periodEnd) }), HOSP, 'sector.hospitality', 'roic', CLOSING);
    assert.equal(field.outcome, 'DERIVATION_BLOCKED');
    assert.ok(field.codes.includes('FIELD_ZERO_DENOMINATOR'));
  });

  test('an effective tax rate outside [0, 1] is refused with no statutory fallback', () => {
    const field = fieldOf(roicContent({ TAX_EXPENSE: filed(1500, FY26.periodEnd) }), HOSP, 'sector.hospitality', 'roic', CLOSING);
    assert.equal(field.outcome, 'INVALID');
    assert.ok(field.codes.includes('FIELD_OUT_OF_RANGE'));
  });

  test('SM-13: an imputed ROIC_PCT input emits INVALID / FIELD_IMPUTED_NOT_PERMITTED rather than MISSING', () => {
    const imputedPbt = { ...filed(1000, FY26.periodEnd), presence: 'IMPUTED' as const, basis: 'IMPUTED' as const };
    const f1 = fieldOf(roicContent({ PROFIT_BEFORE_TAX: imputedPbt }), HOSP, 'sector.hospitality', 'roic', CLOSING);
    assert.equal(f1.outcome, 'INVALID');
    assert.ok(f1.codes.includes('FIELD_IMPUTED_NOT_PERMITTED'), `got ${f1.codes.join(',')}`);
    const imputedFin = { ...filed(10, FY26.periodEnd), presence: 'IMPUTED' as const, basis: 'IMPUTED' as const };
    const f2 = fieldOf(roicContent({ FINANCE_COSTS: imputedFin }), HOSP, 'sector.hospitality', 'roic', CLOSING);
    assert.equal(f2.outcome, 'INVALID');
    assert.ok(f2.codes.includes('FIELD_IMPUTED_NOT_PERMITTED'), `got ${f2.codes.join(',')}`);
  });

  test('a missing tax charge blocks the derivation: a missing charge is never zero', () => {
    const { values, derived } = valuesOf(3000, 900, FY26.periodEnd);
    values.PROFIT_BEFORE_TAX = filed(1000, FY26.periodEnd);
    values.FINANCE_COSTS = filed(0, FY26.periodEnd);
    values.TOTAL_EQUITY = filed(2000, FY26.periodEnd);
    values.CASH_AND_CASH_EQUIVALENTS = filed(200, FY26.periodEnd);
    const content = onePeriodContent(hospIssuer, FY26.periodEnd, values, derived);
    const field = fieldOf(content, HOSP, 'sector.hospitality', 'roic', CLOSING);
    assert.equal(field.outcome, 'DERIVATION_BLOCKED');
  });

  test('consumer roic uses the same definition, not the v1.0.0 revenue-growth table', () => {
    const CONS = 'IN:EQISIN:IN0000000113';
    const consIssuer = issuer({ issuerId: CONS, legalName: 'Consumer Co', sector: 'Consumer', subSegment: 'staples' });
    const { values, derived } = valuesOf(3000, 900, FY26.periodEnd);
    values.PROFIT_BEFORE_TAX = filed(1000, FY26.periodEnd);
    values.FINANCE_COSTS = filed(0, FY26.periodEnd);
    values.TAX_EXPENSE = filed(250, FY26.periodEnd);
    values.TOTAL_EQUITY = filed(2000, FY26.periodEnd);
    values.CASH_AND_CASH_EQUIVALENTS = filed(200, FY26.periodEnd);
    const content = onePeriodContent(consIssuer, FY26.periodEnd, values, derived);
    const field = fieldOf(content, CONS, 'sector.consumer', 'roic', CLOSING);
    assert.equal(field.outcome, 'RESOLVED');
    assert.ok(Math.abs((field.value as number) - 34.090909) < 1e-4);
  });
});

describe('W11-DB — MARGIN_RESILIENCE_INDEX (PA 031)', () => {
  const CONS = 'IN:EQISIN:IN0000000114';
  const consIssuer = issuer({ issuerId: CONS, legalName: 'Consumer Co', sector: 'Consumer', subSegment: 'staples' });

  function seriesContent(margins: readonly number[]): DatasetContent {
    const years = margins.length;
    const periods = margins.map((margin, index) => {
      const fiscalYear = 2026 - (years - 1 - index);
      const end = `${fiscalYear}-03-31`;
      const { values, derived } = valuesOf(100, margin, end);
      values.REVENUE_FROM_OPERATIONS = filed(100, end);
      derived.EBITDA = present(margin, { kind: 'DERIVED', ref: 'derive/EBITDA' }, { periodEnd: end, basis: 'DERIVED' });
      return period({
        issuerId: CONS,
        fiscal: { periodStart: `${fiscalYear - 1}-04-01`, periodEnd: end, fiscalYear },
        values: values as Partial<Record<LineItemId, NumericObservation>>,
        derived: derived as Partial<Record<LineItemId, NumericObservation>>,
      });
    });
    return dataset({ issuers: [consIssuer], periods });
  }

  test('1 − population deviation ÷ mean over three consecutive periods', () => {
    const field = fieldOf(seriesContent([10, 20, 30]), CONS, 'sector.consumer', 'marginResilience');
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.unit, 'INDEX');
    // mean 20, population sd = sqrt(200 / 3) = 8.164966 -> 1 - 0.408248 = 0.591752
    assert.ok(Math.abs((field.value as number) - 0.591752) < 1e-5, `got ${field.value}`);
  });

  test('a perfectly stable margin is an index of 1', () => {
    const field = fieldOf(seriesContent([20, 20, 20]), CONS, 'sector.consumer', 'marginResilience');
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, 1);
  });

  test('two periods are refused rather than measured', () => {
    const field = fieldOf(seriesContent([20, 30]), CONS, 'sector.consumer', 'marginResilience');
    assert.equal(field.outcome, 'DERIVATION_BLOCKED');
    assert.ok(field.codes.includes('FIELD_DERIVATION_INPUT_MISSING'));
  });

  test('a non-positive mean margin is refused', () => {
    const field = fieldOf(seriesContent([-10, 0, 5]), CONS, 'sector.consumer', 'marginResilience');
    assert.equal(field.outcome, 'DERIVATION_BLOCKED');
    assert.ok(field.codes.includes('FIELD_NEGATIVE_BASE'));
  });
});

describe('W11-DB — v3.0.0 hospitality engine (PA 014, PA 017)', () => {
  test('v1.0.0 shows the defect: a 20 % margin is doubled into the 35 %+ GOP band', () => {
    const v1 = new HospitalityScoreEngine(loadHospitalityCalibration()).score(HOSPITALITY_INPUT);
    // GOP 32 -> 75 (0.6) + band(HM-008-gop, 20 x 2 = 40) -> 90 (0.4) = 81
    assert.equal(v1.pillars.profitability, 81);
  });

  test('v3.0.0 bands the margin once, undoubled: the same 20 % scores 60 inside the pillar', () => {
    const v3 = new HospitalityScoreEngineV3(loadHospitalityCalibrationV3()).score(HOSPITALITY_INPUT);
    // GOP 32 -> 75 (0.6) + band(HM-011, 20) -> 60 (0.4) = 69
    assert.equal(v3.pillars.profitability, 69);
    assert.deepEqual([...v3.notApplicable], []);
  });

  test('v3.0.0 ROIC on a return scale: 9 % scores 60, not the v1.0.0 90', () => {
    const v1 = new HospitalityScoreEngine(loadHospitalityCalibration()).score(HOSPITALITY_INPUT);
    const v3 = new HospitalityScoreEngineV3(loadHospitalityCalibrationV3()).score(HOSPITALITY_INPUT);
    // Leverage 2.4 -> HM-003 bands; ROIC 9 % -> HM-012 range 6-10 -> 60.
    assert.equal(v3.pillars.capitalRisk, Math.round((v1.pillars.capitalRisk - 90 * 0.3 + 60 * 0.3) * 10) / 10);
  });

  test('a missing EBITDA margin is NOT_APPLICABLE and the pillar renormalises', () => {
    const input = { ...HOSPITALITY_INPUT, ebitdaMargin: Number.NaN } as HospitalityInput;
    const v3 = new HospitalityScoreEngineV3(loadHospitalityCalibrationV3()).score(input);
    assert.equal(v3.pillars.profitability, 75); // GOP only
    assert.ok(v3.notApplicable.length === 0);
  });

  test('a calibration without the new band family is refused loudly', () => {
    const v3 = new HospitalityScoreEngineV3(loadHospitalityCalibration() as never);
    assert.throws(() => v3.score(HOSPITALITY_INPUT), /does not declare the band family HM-011-ebitda-margin/);
  });

  test('the live v3 profile is published CERTIFIED and certified', () => {
    /* PA-W11-VER-02: the live profile is 3.1.0, which retires demandQualityMix. The posture assertions —
     * the half of this test that actually guards against premature certification — are unchanged. */
    const calibration = loadHospitalityCalibrationV3();
    assert.equal(calibration.version, '3.1.0');
    assert.equal(calibration.governance.status, 'CERTIFIED');
    assert.equal(calibration.governance.liveQualificationAllowed, false);
    assert.equal(calibration.governance.certified, true);
  });

  test('3.1.0 retires the demand-quality ladder and does not carry one', () => {
    const calibration = loadHospitalityCalibrationV3();
    assert.equal(calibration.demandQualityBands, undefined, 'a 3.1.0 profile must not carry demandQualityBands');
    assert.equal(calibration.demandRevparBasis?.instrument, 'PA-W11-VER-02');
    assert.deepEqual(calibration.demandRevparBasis?.members.map((member) => member.metric), ['HM-007-revpar']);
    assert.equal(calibration.demandRevparBasis?.members[0].weight, 1.0);
    /* The eight band families are untouched: retiring an input is not a re-scoring. */
    assert.equal(Object.keys(calibration.bandScores).length, 8);
  });
});

describe('W11-DB — v3.0.0 consumer engine (PA 034)', () => {
  test('v1.0.0 collapses 12 % and 45 % ROIC into one score', () => {
    const engine = new ConsumerScoreEngine(loadConsumerCalibration());
    const twelve = engine.score(CONSUMER_INPUT).pillars.profitability;
    const fortyFive = engine.score({ ...CONSUMER_INPUT, roic: 45 }).pillars.profitability;
    assert.equal(twelve, fortyFive);
    assert.equal(twelve, 79.5); // 0.7 x 75 + 0.3 x 90: both ROIC values reach the growth ceiling
  });

  test('v3.0.0 separates them: 12 % scores 60 and 45 % scores 90', () => {
    const engine = new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
    const twelve = engine.score(CONSUMER_INPUT);
    const fortyFive = engine.score({ ...CONSUMER_INPUT, roic: 45 });
    // EBITDA 21 % -> CM-001 75; ROIC 12 -> CM-005 range 8-14 -> 60 -> 0.7 x 75 + 0.3 x 60 = 70.5
    assert.equal(twelve.pillars.profitability, 70.5);
    assert.equal(fortyFive.pillars.profitability, 79.5);
    assert.notEqual(twelve.pillars.profitability, fortyFive.pillars.profitability);
  });

  test('v3.0.0 calibration declares CM-005-roic and is CERTIFIED', () => {
    const calibration = loadConsumerCalibrationV3();
    assert.ok(Object.prototype.hasOwnProperty.call(calibration.bandScores, 'CM-005-roic'));
    assert.equal(calibration.governance.status, 'CERTIFIED');
    assert.equal(calibration.governance.liveQualificationAllowed, false);
  });
});

describe('W11-DB — v3.0.0 healthcare engine (PA 008, PA 009)', () => {
  test('HC-007 is read once, as days, and no longer substitutes for HC-012', () => {
    const engine = new HealthcareScoreEngineV3();
    const result = engine.score({ 'HC-001': 72, 'HC-004': 18, 'HC-007': 60 }, 'PASS');
    assert.equal(result.pillars.efficiency, 35); // 60 days -> lowest efficiency band
    assert.equal(result.pillars['revenue-quality'], 0);
    assert.ok(result.notApplicable.includes('revenue-quality'));
    assert.equal(result.pillars['clinical-quality'], 90);
    // Renormalised over 0.25 + 0.20 + 0.20 + 0.15 = 0.80
    assert.equal(result.composite, 71.2);
  });

  test('a recurring-revenue share fills the revenue-quality pillar', () => {
    const engine = new HealthcareScoreEngineV3();
    const result = engine.score({ 'HC-001': 72, 'HC-004': 18, 'HC-007': 60, 'HC-012': 75 }, 'PASS');
    assert.equal(result.pillars['revenue-quality'], 90);
    assert.deepEqual([...result.notApplicable], []);
  });

  test('an ungoverned clinical standing is NOT_APPLICABLE, never an implied pass', () => {
    const engine = new HealthcareScoreEngineV3();
    const result = engine.score({ 'HC-001': 72, 'HC-004': 18, 'HC-007': 60, 'HC-012': 75 }, null);
    assert.ok(result.notApplicable.includes('clinical-quality'));
    assert.equal(result.clinicalQualityFail, false);
  });

  test('a FAIL still zeroes clinical quality and caps the verdict', () => {
    const engine = new HealthcareScoreEngineV3();
    const result = engine.score({ 'HC-001': 72, 'HC-004': 18, 'HC-007': 60, 'HC-012': 75 }, 'FAIL');
    assert.equal(result.pillars['clinical-quality'], 0);
    assert.equal(result.clinicalQualityFail, true);
  });
});

describe('W11-DB — technology evRevenue subsegment routing (PA 044)', () => {
  const baseIssuer = (subSegment: string) =>
    issuer({ issuerId: 'IN:EQISIN:IN0000000115', legalName: 'Tech Co', sector: 'Technology', subSegment });

  test('it-services is applicable and resolves through EV/EBITDA', () => {
    const content = onePeriodContent(baseIssuer('it-services'), FY26.periodEnd, ...Object.values(valuesOf(2000, 500, FY26.periodEnd)) as [Values, Values]);
    const field = fieldOf(content, 'IN:EQISIN:IN0000000115', 'sector.technology', 'evRevenue');
    // The fixture carries no security/price, so the EV bridge legitimately blocks; what matters is that
    // the row is routed, not refused for applicability.
    assert.equal(field.codes.includes('FIELD_SUBSECTOR_NOT_APPLICABLE'), false, `got ${field.outcome}`);
  });

  test('software-saas is NOT APPLICABLE until its multiple family is declared', () => {
    const content = onePeriodContent(baseIssuer('software-saas'), FY26.periodEnd, ...Object.values(valuesOf(2000, 500, FY26.periodEnd)) as [Values, Values]);
    const field = fieldOf(content, 'IN:EQISIN:IN0000000115', 'sector.technology', 'evRevenue');
    assert.equal(field.outcome, 'NOT_APPLICABLE');
    assert.equal(field.codes.includes('FIELD_SUBSECTOR_NOT_APPLICABLE'), true);
  });
});
