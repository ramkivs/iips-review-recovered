/**
 * W10 — issuer-to-engine qualification behaviour.
 *
 * One issuer, thirteen engines, and every refusal path that matters: absence, nil-as-number, staleness,
 * scope, period, unit, range, validation, weak provenance, imputation, cross-field contradiction,
 * derivation gates and the W07 capital-structure safeguards. Each test asserts the machine-readable
 * outcome and the field-level code, not prose.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { parsePeriodCsv } from '../../src/investment/ingestion/builder';
import type { DatasetContent } from '../../src/investment/fundamentals/types';
import type { LineItemId } from '../../src/investment/contracts/lineItems';
import { nilByDisclosure, type NumericObservation } from '../../src/investment/contracts/observation';
import {
  TRACKED_ENGINE_PROFILES,
  IssuerQualificationError,
  canonicalJson,
  qualifyIssuerToEngines,
  type EngineQualificationProfile,
  type IssuerEngineQualificationReport,
} from '../../src/investment/qualification';
import {
  AS_OF,
  BANK,
  BANK_METRICS,
  BANK_PERIODS,
  FILING,
  FILING_PRIOR,
  FY25,
  FY26,
  KEC_LIKE,
  bankDataset,
  dataset,
  fieldOf,
  filed,
  industrialsDataset,
  issuer,
  metricRecord,
  period,
} from './w10Fixtures';

const CLOSING = { allowClosingBalanceRatioDerivations: true } as const;

function bank(metrics = BANK_METRICS, periods = BANK_PERIODS, asOf = AS_OF): IssuerEngineQualificationReport {
  return qualifyIssuerToEngines({
    content: bankDataset({ metrics, periods }),
    issuerId: BANK,
    asOf,
    engineIds: ['sector.banking'],
    policy: CLOSING,
  });
}

const BASELINE: Record<string, number> = Object.freeze({
  BM_NIM: 3.2,
  BM_CASA: 40,
  BM_GNPA: 2.5,
  BM_NNPA: 0.8,
  BM_CET1: 12,
  BM_CAR: 16,
});

/** Rebuild the six banking metrics, replacing only the named ones from their evidence baseline. */
function bankWith(overrides: Partial<Record<string, Partial<Parameters<typeof metricRecord>[0]>>>): typeof BANK_METRICS {
  return BANK_METRICS.map((record) => {
    const override = overrides[record.metricId];
    if (override === undefined) return record;
    return metricRecord({
      issuerId: BANK,
      metricId: record.metricId,
      value: BASELINE[record.metricId] as number,
      periodEnd: FY26.periodEnd,
      ...override,
    });
  });
}

describe('W10 qualification — the qualified baseline', () => {
  test('a fully evidenced banking issuer qualifies, with every required input resolved', () => {
    const report = bank();
    const engine = report.engines[0]!;
    assert.equal(engine.engineId, 'sector.banking');
    assert.equal(engine.state, 'QUALIFIED');
    assert.equal(engine.requiredInputs, 8);
    assert.equal(engine.requiredResolved, 8);
    assert.deepEqual(engine.codes, []);
    assert.equal(fieldOf(report, 'sector.banking', 'BM-003').outcome, 'RESOLVED');
    assert.equal(fieldOf(report, 'sector.banking', 'BM-004').outcome, 'RESOLVED');
    assert.equal(fieldOf(report, 'sector.banking', 'BM-006').outcome, 'RESOLVED');
  });

  test('the qualification carries no score, verdict, rank or recommendation of any kind', () => {
    const report = bank();
    const serialised = canonicalJson(report);
    for (const forbidden of ['"score"', '"verdict"', '"recommendation"', '"rating"', '"targetPrice"', '"composite"']) {
      assert.equal(serialised.includes(forbidden), false, `qualification report must not contain ${forbidden}`);
    }
  });

  test('all thirteen certified engines are evaluated; only the issuer’s sector is applicable', () => {
    const report = qualifyIssuerToEngines({ content: bankDataset(), issuerId: BANK, asOf: AS_OF, policy: CLOSING });
    assert.equal(report.engines.length, 13);
    assert.equal(report.summary.enginesApplicable, 1);
    assert.equal(report.summary.enginesNotApplicable, 12);
    const applicable = report.engines.filter((engine) => engine.sectorApplicable);
    assert.deepEqual(applicable.map((engine) => engine.engineId), ['sector.banking']);
    for (const engine of report.engines.filter((candidate) => !candidate.sectorApplicable)) {
      assert.equal(engine.state, 'NOT_APPLICABLE');
      assert.deepEqual(engine.codes, ['ENGINE_SECTOR_MISMATCH']);
      assert.equal(engine.fields.every((field) => field.outcome === 'NOT_EVALUATED'), true);
    }
  });

  test('resolved fields publish governed evidence: period, scope, basis, source reference and code-free outcome', () => {
    const report = bank();
    const field = fieldOf(report, 'sector.banking', 'BM-003') as unknown as {
      outcome: string;
      value: number;
      codes: string[];
      evidence: { periodEnd: string; statementScope: string; basis: string; source: { ref: string }; presence: string; sourceClass: string | null };
    };
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, 3.2);
    assert.deepEqual(field.codes, []);
    assert.equal(field.evidence.periodEnd, FY26.periodEnd);
    assert.equal(field.evidence.statementScope, 'CONSOLIDATED');
    assert.equal(field.evidence.basis, 'AS_FILED');
    assert.equal(field.evidence.source.ref, `W10-TEST:BM_NIM:${FY26.periodEnd}`);
    assert.equal(field.evidence.filingRef, FILING.ref);
    assert.equal(field.evidence.presence, 'PRESENT');
    assert.equal(field.evidence.sourceClass, 'OPERATOR_ENTERED');
  });

  test('the report is deterministic across runs and independent of input ordering of the metrics array', () => {
    const one = bank();
    const two = bank([...BANK_METRICS].reverse());
    assert.equal(canonicalJson(one), canonicalJson(two));
  });
});

describe('W10 qualification — fail closed on absent, invalid or unusable evidence', () => {
  test('a missing operating metric refuses and blocks the engine', () => {
    const metrics = BANK_METRICS.filter((record) => record.metricId !== 'BM_NIM');
    const report = bank(metrics);
    const field = fieldOf(report, 'sector.banking', 'BM-003');
    assert.equal(field.outcome, 'MISSING');
    assert.equal(field.value, null);
    assert.deepEqual(field.codes, ['FIELD_METRIC_ABSENT']);
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
    assert.deepEqual(report.engines[0]!.codes, ['ENGINE_REQUIRED_INPUT_UNRESOLVED']);
    assert.equal(report.engines[0]!.requiredResolved, 7);
  });

  test('an unvalidated metric refuses rather than being treated as usable', () => {
    const report = bank(bankWith({ BM_NIM: { validation: 'UNVALIDATED' } }));
    const field = fieldOf(report, 'sector.banking', 'BM-003');
    assert.equal(field.outcome, 'INVALID');
    assert.deepEqual(field.codes, ['FIELD_METRIC_UNVALIDATED']);
  });

  test('a metric with a conflicting validation state refuses', () => {
    const report = bank(bankWith({ BM_CASA: { validation: 'CONFLICT' } }));
    assert.equal(fieldOf(report, 'sector.banking', 'BM-004').outcome, 'CONFLICT');
    assert.deepEqual(fieldOf(report, 'sector.banking', 'BM-004').codes, ['FIELD_METRIC_CONFLICT']);
  });

  test('a unit that differs from the canonical metric unit refuses', () => {
    const report = bank(bankWith({ BM_NIM: { unit: 'INR_CRORE' as never } }));
    const field = fieldOf(report, 'sector.banking', 'BM-003');
    assert.equal(field.outcome, 'INVALID');
    assert.deepEqual(field.codes, ['FIELD_UNIT_MISMATCH']);
  });

  test('a value outside the contract range refuses', () => {
    const report = bank(bankWith({ BM_CASA: { value: 140 } }));
    const field = fieldOf(report, 'sector.banking', 'BM-004');
    assert.equal(field.outcome, 'INVALID');
    assert.deepEqual(field.codes, ['FIELD_OUT_OF_RANGE']);
  });

  test('a metric filed at the wrong statement scope refuses', () => {
    const report = bank(bankWith({ BM_CASA: { scope: 'STANDALONE' } }));
    const field = fieldOf(report, 'sector.banking', 'BM-004');
    assert.equal(field.outcome, 'SCOPE_MISMATCH');
    assert.deepEqual(field.codes, ['FIELD_SCOPE_MISMATCH']);
  });

  test('a metric filed for a different period refuses', () => {
    const report = bank(bankWith({ BM_CASA: { periodEnd: FY25.periodEnd } }));
    const field = fieldOf(report, 'sector.banking', 'BM-004');
    assert.equal(field.outcome, 'PERIOD_MISMATCH');
    assert.deepEqual(field.codes, ['FIELD_PERIOD_MISMATCH']);
  });

  test('a nil-by-disclosure metric is never read as zero', () => {
    const report = bank(bankWith({ BM_CASA: { value: null, nilStatement: 'The bank has no CASA deposits.' } }));
    const field = fieldOf(report, 'sector.banking', 'BM-004');
    assert.equal(field.outcome, 'NIL_NOT_ZERO');
    assert.equal(field.value, null);
    assert.deepEqual(field.codes, ['FIELD_NIL_NOT_ZERO']);
  });

  test('an imputed observation is refused even when present', () => {
    const report = bank(bankWith({ BM_CASA: { value: 41, imputedValue: true } }));
    const field = fieldOf(report, 'sector.banking', 'BM-004');
    assert.equal(field.outcome, 'INVALID');
    assert.deepEqual(field.codes, ['FIELD_IMPUTED_NOT_PERMITTED']);
  });

  test('a statement older than the frozen freshness window is stale, and the window is published', () => {
    // Variant B: freshness runs from the filing anchor (FY26 filed 2026-05-16) under the annual
    // supersession cap — at 2026-11-12 the filing is 180 days old, inside the cap, so it resolves.
    const withinCap = bank(BANK_METRICS, BANK_PERIODS, '2026-11-12');
    const freshField = fieldOf(withinCap, 'sector.banking', 'BM-005');
    assert.equal(freshField.outcome, 'RESOLVED', freshField.note);

    // Beyond the cap (filed 502 days before the clock) the same statement is stale, cap published.
    const report = bank(BANK_METRICS, BANK_PERIODS, '2027-09-30');
    const field = fieldOf(report, 'sector.banking', 'BM-005');
    assert.equal(field.outcome, 'STALE');
    assert.deepEqual(field.codes, ['FIELD_STALE']);
    assert.match(field.note, /502 days/);
    assert.match(field.note, /460 days/);
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
    assert.deepEqual(report.engines[0]!.codes, ['ENGINE_REQUIRED_INPUT_UNRESOLVED']);
  });

  test('no consolidated annual period fails the engine explicitly', () => {
    const standaloneOnly = BANK_PERIODS.map((entry) => ({ ...entry, period: { ...entry.period, statementScope: 'STANDALONE' as const } }));
    const report = bank(BANK_METRICS, standaloneOnly);
    assert.equal(report.periodEnd, null);
    assert.equal(report.statementScope, null);
    assert.deepEqual(report.engines[0]!.codes, ['ENGINE_NO_CONSOLIDATED_PERIOD', 'ENGINE_REQUIRED_INPUT_UNRESOLVED']);
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
    assert.equal(fieldOf(report, 'sector.banking', 'BM-003').outcome, 'MISSING');
  });
});

describe('W10 qualification — cross-field contradictions fail the engine', () => {
  test('NNPA above GNPA fails both fields and the engine', () => {
    const report = bank(bankWith({ BM_NNPA: { value: 4.2 } }));
    assert.deepEqual(report.engines[0]!.codes, ['ENGINE_CROSS_FIELD_VIOLATION', 'ENGINE_REQUIRED_INPUT_UNRESOLVED']);
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
    for (const fieldName of ['BM-005', 'BM-006']) {
      const field = fieldOf(report, 'sector.banking', fieldName);
      assert.equal(field.outcome, 'INVALID');
      assert.ok(field.codes.includes('FIELD_CROSS_FIELD_VIOLATION'));
      assert.match(field.note, /NNPA/);
    }
  });

  test('CET1 above the capital adequacy ratio fails both fields', () => {
    const report = bank(bankWith({ BM_CET1: { value: 19 } }));
    const field = fieldOf(report, 'sector.banking', 'BM-014');
    assert.equal(field.outcome, 'INVALID');
    assert.ok(field.codes.includes('FIELD_CROSS_FIELD_VIOLATION'));
    assert.ok(report.engines[0]!.codes.includes('ENGINE_CROSS_FIELD_VIOLATION'));
  });
});

describe('W10 qualification — statement-derived inputs and the W07 capital structure', () => {
  test('closing-balance ROA/ROE are refused by default policy and permitted only when the policy allows it', () => {
    const blockedReport = qualifyIssuerToEngines({ content: bankDataset(), issuerId: BANK, asOf: AS_OF, engineIds: ['sector.banking'] });
    for (const fieldName of ['BM-001', 'BM-002']) {
      const field = fieldOf(blockedReport, 'sector.banking', fieldName);
      assert.equal(field.outcome, 'DERIVATION_NOT_PERMITTED');
      assert.deepEqual(field.codes, ['FIELD_DERIVATION_NOT_PERMITTED']);
    }
    assert.equal(blockedReport.engines[0]!.state, 'NOT_QUALIFIED');

    const allowed = bank();
    assert.equal(fieldOf(allowed, 'sector.banking', 'BM-001').outcome, 'RESOLVED');
    assert.equal(fieldOf(allowed, 'sector.banking', 'BM-001').value, 1);
    assert.equal(fieldOf(allowed, 'sector.banking', 'BM-002').value, 12);
    assert.ok(allowed.limitations.some((line) => /Closing-balance ROA\/ROE derivations are ENABLED/.test(line)));
  });

  test('debt/EBITDA resolves from W07 gross debt and never substitutes net debt', () => {
    const report = qualifyIssuerToEngines({ content: industrialsDataset(), issuerId: KEC_LIKE, asOf: AS_OF });
    const engine = report.engines.find((candidate) => candidate.engineId === 'sector.industrials')!;
    assert.equal(engine.state, 'NOT_QUALIFIED', 'sector.industrials still has unmapped required inputs (and archetype unset on V1), so the engine cannot be qualified');
    const field = fieldOf(report, 'sector.industrials', 'debtEbitda') as unknown as {
      outcome: string;
      value: number;
      evidence: { source: { ref: string } };
      transformation: string;
    };
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, Number((450 / 170).toFixed(6)));
    assert.match(field.transformation, /GROSS_DEBT ÷ EBITDA/);
    assert.match(field.transformation, /capital-structure\/1\.0\.0/);
    assert.equal(engine.fields.some((candidate) => candidate.field === 'NET_DEBT'), false);
  });

  test('missing borrowings refuse the ratio instead of silently using the prior year’s balance sheet', () => {
    const report = qualifyIssuerToEngines({ content: industrialsDataset({ omitBorrowings: true }), issuerId: KEC_LIKE, asOf: AS_OF });
    const field = fieldOf(report, 'sector.industrials', 'debtEbitda');
    assert.equal(field.outcome, 'PERIOD_MISMATCH');
    assert.equal(field.value, null);
    assert.deepEqual(field.codes, ['FIELD_PERIOD_MISMATCH']);
    assert.match(field.note, /prior year’s debt is not substituted/);
    assert.match(field.note, /2025-03-31/);
  });

  test('a missing EBITDA blocks the leverage derivation while leaving the rest of the engine evaluated', () => {
    const content = industrialsDataset();
    const periods = content.periods.map((entry) => (entry.period.periodEnd === FY26.periodEnd ? { ...entry, derived: {} } : entry));
    const report = qualifyIssuerToEngines({ content: { ...content, periods }, issuerId: KEC_LIKE, asOf: AS_OF });
    const field = fieldOf(report, 'sector.industrials', 'ebitdaMargin');
    assert.equal(field.outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(field.codes, ['FIELD_DERIVATION_INPUT_MISSING']);
  });

  test('a zero or negative denominator refuses rather than inverting the ratio', () => {
    const zeroRevenue = qualifyIssuerToEngines({
      content: industrialsDataset({ revenue: 0 }),
      issuerId: KEC_LIKE,
      asOf: AS_OF,
    });
    const zeroField = fieldOf(zeroRevenue, 'sector.industrials', 'ebitdaMargin');
    assert.equal(zeroField.outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(zeroField.codes, ['FIELD_ZERO_DENOMINATOR']);

    const negativeEbitda = qualifyIssuerToEngines({
      content: industrialsDataset({ ebitda: -50 }),
      issuerId: KEC_LIKE,
      asOf: AS_OF,
    });
    const negativeField = fieldOf(negativeEbitda, 'sector.industrials', 'debtEbitda');
    assert.equal(negativeField.outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(negativeField.codes, ['FIELD_NEGATIVE_BASE']);
  });

  test('revenue growth needs the immediately preceding fiscal year, not any older period', () => {
    const content = industrialsDataset();
    const periods = content.periods.filter((entry) => entry.period.periodEnd !== FY25.periodEnd);
    const report = qualifyIssuerToEngines({ content: { ...content, periods }, issuerId: KEC_LIKE, asOf: AS_OF });
    const field = fieldOf(report, 'sector.industrials', 'revenueGrowth');
    assert.equal(field.outcome, 'DERIVATION_BLOCKED');
    assert.match(field.note, /no prior annual period|prior annual period ends/);
  });
});

describe('W10 qualification — selectors and engine applicability', () => {
  const technology = (subSegment: string) =>
    dataset({
      issuers: [issuer({ issuerId: BANK, legalName: 'Aarav Systems Limited (synthetic)', sector: 'Technology', subSegment })],
      periods: [
        period({ issuerId: BANK, fiscal: FY26, values: { REVENUE_FROM_OPERATIONS: filed(1_000, FY26.periodEnd), NET_PROFIT: filed(100, FY26.periodEnd), TOTAL_EQUITY: filed(800, FY26.periodEnd) } }),
        period({ issuerId: BANK, fiscal: FY25, values: { REVENUE_FROM_OPERATIONS: filed(900, FY25.periodEnd), NET_PROFIT: filed(90, FY25.periodEnd), TOTAL_EQUITY: filed(700, FY25.periodEnd), PROFIT_BEFORE_TAX: filed(120, FY25.periodEnd), FINANCE_COSTS: filed(5, FY25.periodEnd) } }),
      ],
      operatingMetrics: [
        metricRecord({ issuerId: BANK, metricId: 'TM_IT_SERVICES_REVENUE_SHARE', value: 40, periodEnd: FY26.periodEnd }),
      ],
    });

  test('an issuer subsegment that normalises into the engine vocabulary resolves the selector', () => {
    const report = qualifyIssuerToEngines({ content: technology('IT services'), issuerId: BANK, asOf: AS_OF, engineIds: ['sector.technology'] });
    const field = fieldOf(report, 'sector.technology', 'subsegment');
    assert.equal(field.outcome, 'RESOLVED');
    assert.equal(field.value, 'it-services');
  });

  test('an issuer subsegment outside the engine vocabulary refuses the selector and the engine', () => {
    const report = qualifyIssuerToEngines({ content: technology('Specialty chemicals'), issuerId: BANK, asOf: AS_OF, engineIds: ['sector.technology'] });
    const field = fieldOf(report, 'sector.technology', 'subsegment');
    assert.equal(field.outcome, 'SELECTOR_UNRESOLVED');
    assert.deepEqual(field.codes, ['FIELD_SELECTOR_UNRESOLVED']);
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
  });

  test('every other sector fails closed on the same fully-evidenced dataset', () => {
    const sectors = TRACKED_ENGINE_PROFILES.map((profile) => profile.sectorFamily).filter((sector) => sector !== 'Banking');
    for (const sector of sectors) {
      const profile = TRACKED_ENGINE_PROFILES.find((candidate) => candidate.sectorFamily === sector)!;
      const content = bankDataset();
      const report = qualifyIssuerToEngines({
        content: { ...content, issuers: [{ ...content.issuers[0]!, sector }] },
        issuerId: BANK,
        asOf: AS_OF,
        engineIds: [profile.engineId],
        policy: CLOSING,
      });
      const engine = report.engines[0]!;
      assert.equal(engine.sectorApplicable, true, sector);
      assert.equal(engine.state, 'NOT_QUALIFIED', `${sector} must not be certifiable from banking evidence`);
      assert.ok(engine.fields.some((field) => field.requirement === 'REQUIRED' && field.outcome !== 'RESOLVED'), sector);
    }
  });
});

describe('W10 qualification — request validation and public contract', () => {
  test('an unknown issuer is refused by name', () => {
    assert.throws(() => qualifyIssuerToEngines({ content: bankDataset(), issuerId: 'IN:EQISIN:IN0000000000', asOf: AS_OF }), (error: unknown) => {
      assert.ok(error instanceof IssuerQualificationError);
      assert.equal(error.code, 'ISSUER_NOT_FOUND');
      return true;
    });
  });

  test('a malformed asOf is refused', () => {
    for (const asOf of ['', '30-09-2026', '2026-13-01', 'not-a-date']) {
      assert.throws(() => qualifyIssuerToEngines({ content: bankDataset(), issuerId: BANK, asOf }), (error: unknown) => {
        assert.ok(error instanceof IssuerQualificationError);
        assert.equal(error.code, 'REQUEST_INVALID');
        return true;
      });
    }
  });

  test('an unknown engine id is refused rather than silently dropped', () => {
    assert.throws(
      () => qualifyIssuerToEngines({ content: bankDataset(), issuerId: BANK, asOf: AS_OF, engineIds: ['sector.telecom', 'sector.spaceship'] as never }),
      (error: unknown) => {
        assert.ok(error instanceof IssuerQualificationError);
        assert.equal(error.code, 'ENGINE_UNKNOWN');
        return true;
      },
    );
  });

  test('pinning an unevidenced period is refused instead of falling back to the latest period', () => {
    assert.throws(
      () => qualifyIssuerToEngines({ content: bankDataset(), issuerId: BANK, asOf: AS_OF, periodEnd: '2024-03-31' }),
      (error: unknown) => {
        assert.ok(error instanceof IssuerQualificationError);
        assert.equal(error.code, 'REQUEST_INVALID');
        return true;
      },
    );
    const pinned = qualifyIssuerToEngines({ content: bankDataset(), issuerId: BANK, asOf: AS_OF, periodEnd: FY25.periodEnd, engineIds: ['sector.banking'], policy: CLOSING });
    assert.equal(pinned.periodEnd, FY25.periodEnd);
  });

  test('the evaluator is data-driven: a caller-supplied minimal profile is honoured', () => {
    const banking = TRACKED_ENGINE_PROFILES.find((profile) => profile.engineId === 'sector.banking')!;
    const minimal: EngineQualificationProfile = {
      ...banking,
      engineId: 'sector.banking',
      fields: banking.fields.filter((field) => field.field === 'BM-005'),
    };
    const report = qualifyIssuerToEngines({ content: bankDataset(), issuerId: BANK, asOf: AS_OF, profiles: [minimal] });
    assert.equal(report.engines.length, 1);
    assert.equal(report.engines[0]!.requiredInputs, 1);
    assert.equal(report.engines[0]!.state, 'QUALIFIED');
    assert.equal(report.summary.fieldsEvaluated, 1);
  });

  test('summary counts reconcile with the engine and field records', () => {
    const report = bank();
    const fields = report.engines.flatMap((engine) => engine.fields);
    assert.equal(report.summary.enginesEvaluated, report.engines.length);
    assert.equal(report.summary.fieldsEvaluated, fields.length);
    assert.equal(
      report.summary.fieldsResolved + report.summary.fieldsUnsupported + report.summary.fieldsConflicting + report.summary.fieldsMissing +
        report.summary.fieldsStale + report.summary.fieldsInvalid + report.summary.fieldsNotApplicable +
        report.summary.fieldsNotEvaluated + report.summary.fieldsOptionalAbsent,
      fields.length,
    );
  });

  test('the report is frozen: callers cannot mutate the published qualification', () => {
    const report = bank();
    assert.equal(Object.isFrozen(report), true);
    assert.equal(Object.isFrozen(report.engines), true);
    assert.equal(Object.isFrozen(report.engines[0]!.fields), true);
    assert.equal(Object.isFrozen(report.summary), true);
  });
});

describe('W10 qualification — Batch 1A PA 005 (CM-002 / CM_AUM_GROWTH_YOY_PCT) and subsector NOT_APPLICABLE', () => {
  const CM_ISSUER = 'IN:EQISIN:IN0000000108';
  const amcContent = (options: {
    subSegment?: string | null;
    metrics?: ReturnType<typeof metricRecord>[];
    periods?: ReturnType<typeof period>[];
  } = {}): DatasetContent =>
    dataset({
      issuers: [
        issuer({
          issuerId: CM_ISSUER,
          legalName: 'Dakshin Asset Management Limited (synthetic)',
          sector: 'Capital Markets',
          subSegment: options.subSegment === undefined ? 'Asset Management' : options.subSegment,
        }),
      ],
      periods: options.periods ?? [
        period({ issuerId: CM_ISSUER, fiscal: FY26, values: { REVENUE_FROM_OPERATIONS: filed(500, FY26.periodEnd) } }),
        period({ issuerId: CM_ISSUER, fiscal: FY25, values: { REVENUE_FROM_OPERATIONS: filed(400, FY25.periodEnd) } }),
      ],
      operatingMetrics: options.metrics ?? [
        metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_250, unit: 'INR_CRORE', periodEnd: FY26.periodEnd }),
        metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_000, unit: 'INR_CRORE', periodEnd: FY25.periodEnd }),
      ],
    });

  test('AMC consecutive annual CM_AUM observations resolve CM-002 YoY growth while engine stays NOT_QUALIFIED', () => {
    const report = qualifyIssuerToEngines({
      content: amcContent(),
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    const engine = report.engines[0]!;
    assert.equal(engine.state, 'NOT_QUALIFIED', 'unresolved CM-001/CM-005/CM-006 keep Capital Markets NOT_QUALIFIED');
    const cm002 = engine.fields.find((candidate) => candidate.field === 'CM-002')!;
    assert.equal(cm002.outcome, 'RESOLVED');
    assert.equal(cm002.value, 25);
    assert.equal(cm002.unit, 'PERCENT');
    assert.deepEqual(cm002.codes, []);
    assert.equal(cm002.evidence?.basis, 'DERIVED');
    assert.equal(cm002.evidence?.components.length, 2);
  });

  test('non-AMC Capital Markets subsector resolves CM-002 to NOT_APPLICABLE without fabricating zero or neutral score', () => {
    const report = qualifyIssuerToEngines({
      content: amcContent({ subSegment: 'Brokerage', metrics: [] }),
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    const cm002 = fieldOf(report, 'sector.capital-markets', 'CM-002');
    assert.equal(cm002.outcome, 'NOT_APPLICABLE');
    assert.equal(cm002.value, null);
    assert.deepEqual(cm002.codes, ['FIELD_SUBSECTOR_NOT_APPLICABLE']);
    assert.equal(report.summary.fieldsNotApplicable, 1);
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
    assert.ok(report.limitations.some((line) => /NOT_APPLICABLE/.test(line)));
  });

  test('missing or ambiguous subSegment fails closed with FIELD_SELECTOR_UNRESOLVED on CM-002', () => {
    for (const subSegment of [null, 'AMC / Brokerage', 'Diversified Financial']) {
      const report = qualifyIssuerToEngines({
        content: amcContent({ subSegment }),
        issuerId: CM_ISSUER,
        asOf: AS_OF,
        engineIds: ['sector.capital-markets'],
      });
      const cm002 = fieldOf(report, 'sector.capital-markets', 'CM-002');
      assert.equal(cm002.outcome, 'SELECTOR_UNRESOLVED');
      assert.deepEqual(cm002.codes, ['FIELD_SELECTOR_UNRESOLVED']);
      assert.equal(cm002.value, null);
    }
  });

  test('CM-002 fails closed when CM_AUM is absent, missing prior year, non-consecutive, standalone, nil, imputed, unvalidated, zero-based or post-dated', () => {
    const absent = qualifyIssuerToEngines({
      content: amcContent({ metrics: [] }),
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    assert.equal(fieldOf(absent, 'sector.capital-markets', 'CM-002').outcome, 'MISSING');
    assert.deepEqual(fieldOf(absent, 'sector.capital-markets', 'CM-002').codes, ['FIELD_METRIC_ABSENT']);

    const missingPriorPeriod = qualifyIssuerToEngines({
      content: amcContent({
        periods: [period({ issuerId: CM_ISSUER, fiscal: FY26, values: { REVENUE_FROM_OPERATIONS: filed(500, FY26.periodEnd) } })],
        metrics: [metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_250, unit: 'INR_CRORE', periodEnd: FY26.periodEnd })],
      }),
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    assert.equal(fieldOf(missingPriorPeriod, 'sector.capital-markets', 'CM-002').outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(fieldOf(missingPriorPeriod, 'sector.capital-markets', 'CM-002').codes, ['FIELD_DERIVATION_INPUT_MISSING']);

    const nonConsecutive = qualifyIssuerToEngines({
      content: amcContent({
        periods: [
          period({ issuerId: CM_ISSUER, fiscal: FY26, values: { REVENUE_FROM_OPERATIONS: filed(500, FY26.periodEnd) } }),
          period({
            issuerId: CM_ISSUER,
            fiscal: { fiscalYear: 2024, periodStart: '2023-04-01', periodEnd: '2024-03-31' },
            values: { REVENUE_FROM_OPERATIONS: filed(350, '2024-03-31') },
          }),
        ],
        metrics: [
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_250, unit: 'INR_CRORE', periodEnd: FY26.periodEnd }),
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 900, unit: 'INR_CRORE', periodEnd: '2024-03-31' }),
        ],
      }),
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    assert.equal(fieldOf(nonConsecutive, 'sector.capital-markets', 'CM-002').outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(fieldOf(nonConsecutive, 'sector.capital-markets', 'CM-002').codes, ['FIELD_DERIVATION_INPUT_MISSING']);

    const standalone = qualifyIssuerToEngines({
      content: amcContent({
        metrics: [
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_250, unit: 'INR_CRORE', periodEnd: FY26.periodEnd, scope: 'STANDALONE' }),
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_000, unit: 'INR_CRORE', periodEnd: FY25.periodEnd }),
        ],
      }),
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    assert.equal(fieldOf(standalone, 'sector.capital-markets', 'CM-002').outcome, 'SCOPE_MISMATCH');
    assert.deepEqual(fieldOf(standalone, 'sector.capital-markets', 'CM-002').codes, ['FIELD_SCOPE_MISMATCH']);

    const zeroPrior = qualifyIssuerToEngines({
      content: amcContent({
        metrics: [
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_250, unit: 'INR_CRORE', periodEnd: FY26.periodEnd }),
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 0, unit: 'INR_CRORE', periodEnd: FY25.periodEnd }),
        ],
      }),
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    assert.equal(fieldOf(zeroPrior, 'sector.capital-markets', 'CM-002').outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(fieldOf(zeroPrior, 'sector.capital-markets', 'CM-002').codes, ['FIELD_ZERO_DENOMINATOR']);

    const nilPrior = qualifyIssuerToEngines({
      content: amcContent({
        metrics: [
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_250, unit: 'INR_CRORE', periodEnd: FY26.periodEnd }),
          metricRecord({
            issuerId: CM_ISSUER,
            metricId: 'CM_AUM',
            value: null,
            nilStatement: 'Disclosed as nil by filer.',
            unit: 'INR_CRORE',
            periodEnd: FY25.periodEnd,
          }),
        ],
      }),
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    assert.equal(fieldOf(nilPrior, 'sector.capital-markets', 'CM-002').outcome, 'NIL_NOT_ZERO');
    assert.deepEqual(fieldOf(nilPrior, 'sector.capital-markets', 'CM-002').codes, ['FIELD_NIL_NOT_ZERO']);

    const imputedCurrent = qualifyIssuerToEngines({
      content: amcContent({
        metrics: [
          metricRecord({
            issuerId: CM_ISSUER,
            metricId: 'CM_AUM',
            value: 1_250,
            imputedValue: true,
            unit: 'INR_CRORE',
            periodEnd: FY26.periodEnd,
          }),
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_000, unit: 'INR_CRORE', periodEnd: FY25.periodEnd }),
        ],
      }),
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    assert.equal(fieldOf(imputedCurrent, 'sector.capital-markets', 'CM-002').outcome, 'INVALID');
    assert.deepEqual(fieldOf(imputedCurrent, 'sector.capital-markets', 'CM-002').codes, ['FIELD_IMPUTED_NOT_PERMITTED']);

    const unvalidatedPrior = qualifyIssuerToEngines({
      content: amcContent({
        metrics: [
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_250, unit: 'INR_CRORE', periodEnd: FY26.periodEnd }),
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_000, validation: 'UNVALIDATED', unit: 'INR_CRORE', periodEnd: FY25.periodEnd }),
        ],
      }),
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    assert.equal(fieldOf(unvalidatedPrior, 'sector.capital-markets', 'CM-002').outcome, 'INVALID');
    assert.deepEqual(fieldOf(unvalidatedPrior, 'sector.capital-markets', 'CM-002').codes, ['FIELD_METRIC_UNVALIDATED']);

    const futureObserved = qualifyIssuerToEngines({
      content: amcContent({
        metrics: [
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_250, observedAt: '2026-10-05', unit: 'INR_CRORE', periodEnd: FY26.periodEnd }),
          metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_AUM', value: 1_000, unit: 'INR_CRORE', periodEnd: FY25.periodEnd }),
        ],
      }),
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    assert.equal(fieldOf(futureObserved, 'sector.capital-markets', 'CM-002').outcome, 'INVALID');
    assert.deepEqual(fieldOf(futureObserved, 'sector.capital-markets', 'CM-002').codes, ['FIELD_OBSERVED_IN_FUTURE']);
  });
});

describe('W10 qualification — Batch 1A PA 038 (backlog / BACKLOG_TO_REVENUE_X) and real-issuer KEC refusal', () => {
  const IND_ISSUER = 'IN:EQISIN:IN0000000140';
  const orderBookDataset = (options: {
    subSegment?: string | null;
    orderBook?: number | null;
    orderBookOverrides?: Partial<Parameters<typeof metricRecord>[0]>;
    revenueInr?: number;
  } = {}): DatasetContent => {
    const base = industrialsDataset({ revenue: options.revenueInr ?? 10_000_000_000 });
    return {
      ...base,
      issuers: [
        issuer({
          issuerId: IND_ISSUER,
          legalName: 'Pragati Engineering Limited (synthetic)',
          sector: 'Industrials',
          subSegment: options.subSegment === undefined ? 'eandc' : options.subSegment,
        }),
      ],
      periods: base.periods.map((entry) => ({ ...entry, issuerId: IND_ISSUER })),
      operatingMetrics:
        options.orderBook === null
          ? []
          : [
              metricRecord({
                issuerId: IND_ISSUER,
                metricId: 'IN_ORDER_BOOK',
                value: options.orderBook ?? 2_500,
                unit: 'INR_CRORE',
                periodEnd: FY26.periodEnd,
                ...options.orderBookOverrides,
              }),
            ],
    };
  };

  test('order-book industrial resolves backlog via (IN_ORDER_BOOK * 1e7) / REVENUE_FROM_OPERATIONS while engine stays NOT_QUALIFIED', () => {
    const report = qualifyIssuerToEngines({
      content: orderBookDataset({ subSegment: 'eandc', orderBook: 2_500, revenueInr: 10_000_000_000 }),
      issuerId: IND_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const engine = report.engines[0]!;
    assert.equal(engine.state, 'NOT_QUALIFIED', 'remaining unresolved Industrials blockers keep engine NOT_QUALIFIED');
    const backlog = engine.fields.find((candidate) => candidate.field === 'backlog')!;
    assert.equal(backlog.outcome, 'RESOLVED');
    assert.equal(backlog.value, 2.5);
    assert.equal(backlog.unit, 'TIMES');
    assert.deepEqual(backlog.codes, []);
    assert.equal(backlog.evidence?.basis, 'DERIVED');
    assert.equal(backlog.evidence?.components.length, 2);
  });

  test('non-order-book Industrials subsector (transportation) resolves backlog to NOT_APPLICABLE without fabricating zero', () => {
    const report = qualifyIssuerToEngines({
      content: orderBookDataset({ subSegment: 'transportation', orderBook: null }),
      issuerId: IND_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    const backlog = fieldOf(report, 'sector.industrials', 'backlog');
    assert.equal(backlog.outcome, 'NOT_APPLICABLE');
    assert.equal(backlog.value, null);
    assert.deepEqual(backlog.codes, ['FIELD_SUBSECTOR_NOT_APPLICABLE']);
    assert.equal(fieldOf(report, 'sector.industrials', 'subsegment').outcome, 'RESOLVED');
    assert.equal(report.engines[0]!.state, 'NOT_QUALIFIED');
  });

  test('missing or ambiguous Industrials subSegment fails closed on backlog with FIELD_SELECTOR_UNRESOLVED', () => {
    for (const subSegment of [null, 'EPC Logistics', 'Unknown Industrial']) {
      const report = qualifyIssuerToEngines({
        content: orderBookDataset({ subSegment }),
        issuerId: IND_ISSUER,
        asOf: AS_OF,
        engineIds: ['sector.industrials'],
      });
      const backlog = fieldOf(report, 'sector.industrials', 'backlog');
      assert.equal(backlog.outcome, 'SELECTOR_UNRESOLVED');
      assert.deepEqual(backlog.codes, ['FIELD_SELECTOR_UNRESOLVED']);
    }
  });

  test('backlog enforces INR_CRORE unit, same period, CONSOLIDATED scope, supersession-cap freshness and positive revenue', () => {
    const wrongUnit = qualifyIssuerToEngines({
      content: orderBookDataset({ orderBookOverrides: { unit: 'INR' as never } }),
      issuerId: IND_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(fieldOf(wrongUnit, 'sector.industrials', 'backlog').outcome, 'INVALID');
    assert.deepEqual(fieldOf(wrongUnit, 'sector.industrials', 'backlog').codes, ['FIELD_UNIT_MISMATCH']);

    const crossPeriod = qualifyIssuerToEngines({
      content: orderBookDataset({ orderBookOverrides: { periodEnd: FY25.periodEnd } }),
      issuerId: IND_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(fieldOf(crossPeriod, 'sector.industrials', 'backlog').outcome, 'PERIOD_MISMATCH');
    assert.deepEqual(fieldOf(crossPeriod, 'sector.industrials', 'backlog').codes, ['FIELD_PERIOD_MISMATCH']);

    const standalone = qualifyIssuerToEngines({
      content: orderBookDataset({ orderBookOverrides: { scope: 'STANDALONE' } }),
      issuerId: IND_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(fieldOf(standalone, 'sector.industrials', 'backlog').outcome, 'SCOPE_MISMATCH');
    assert.deepEqual(fieldOf(standalone, 'sector.industrials', 'backlog').codes, ['FIELD_SCOPE_MISMATCH']);

    const zeroRevenue = qualifyIssuerToEngines({
      content: orderBookDataset({ revenueInr: 0 }),
      issuerId: IND_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(fieldOf(zeroRevenue, 'sector.industrials', 'backlog').outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(fieldOf(zeroRevenue, 'sector.industrials', 'backlog').codes, ['FIELD_ZERO_DENOMINATOR']);

    const bsFreshnessExceeded = qualifyIssuerToEngines({
      content: orderBookDataset(),
      issuerId: IND_ISSUER,
      asOf: AS_OF, // 183 days after 2026-03-31 by period end; 137 days on the filing anchor
      engineIds: ['sector.industrials'],
      // Variant B: for the annual target the supersession cap governs in place of the day
      // windows, so the cap is the knob tightened here — 137 days is beyond a 100-day cap
      // while sitting inside the 180-day balance-sheet window.
      policy: { pnlFreshnessDays: 250, balanceSheetFreshnessDays: 180, annualFreshnessCapDays: 100 },
    });
    assert.equal(fieldOf(bsFreshnessExceeded, 'sector.industrials', 'backlog').outcome, 'STALE');
    assert.deepEqual(fieldOf(bsFreshnessExceeded, 'sector.industrials', 'backlog').codes, ['FIELD_STALE']);

    const pnlFreshnessExceeded = qualifyIssuerToEngines({
      content: orderBookDataset(),
      issuerId: IND_ISSUER,
      asOf: '2027-09-30', // filing-anchor age 502 days: beyond the 460-day supersession cap
      engineIds: ['sector.industrials'],
    });
    assert.equal(fieldOf(pnlFreshnessExceeded, 'sector.industrials', 'backlog').outcome, 'STALE');
    assert.deepEqual(fieldOf(pnlFreshnessExceeded, 'sector.industrials', 'backlog').codes, ['FIELD_STALE']);
  });

  test('real-issuer KEC bundle refuses backlog cleanly when IN_ORDER_BOOK is absent', () => {
    const ROOT = resolve(__dirname, '..', '..', '..');
    const KEC_DIR = join(ROOT, 'evidence', 'real-issuer', 'WI8-INDUSTRIALS-KEC-2026-11-07', 'ingest-input');
    const kecRoster = JSON.parse(readFileSync(join(KEC_DIR, 'roster.json'), 'utf8')) as {
      issuers: DatasetContent['issuers'];
      securities: DatasetContent['securities'];
      listings: DatasetContent['listings'];
    };
    const kecCsv = readFileSync(join(KEC_DIR, 'periods.csv'), 'utf8');
    const parsed = parsePeriodCsv({ name: 'periods.csv', text: kecCsv }, 'IIPS_INVESTMENT_FUNDAMENTALS_V1');
    const kecIssuerId = kecRoster.issuers[0]!.issuerId;

    const kecContent: DatasetContent = {
      datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V1',
      issuers: kecRoster.issuers,
      securities: kecRoster.securities,
      listings: kecRoster.listings,
      periods: parsed.periods,
      prices: [],
      corporateActions: [],
      operatingMetrics: [],
      issues: parsed.issues,
    };

    // As-committed KEC has subSegment: null and no IN_ORDER_BOOK: must refuse fail-closed.
    const rawReport = qualifyIssuerToEngines({
      content: kecContent,
      issuerId: kecIssuerId,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(rawReport.engines[0]!.state, 'NOT_QUALIFIED');
    const rawBacklog = fieldOf(rawReport, 'sector.industrials', 'backlog');
    assert.equal(rawBacklog.outcome, 'SELECTOR_UNRESOLVED');
    assert.deepEqual(rawBacklog.codes, ['FIELD_SELECTOR_UNRESOLVED']);

    // When KEC is governedly classified as E&C with absent IN_ORDER_BOOK, backlog refuses FIELD_METRIC_ABSENT.
    const classifiedReport = qualifyIssuerToEngines({
      content: {
        ...kecContent,
        issuers: [{ ...kecContent.issuers[0]!, subSegment: 'eandc' }],
      },
      issuerId: kecIssuerId,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(classifiedReport.engines[0]!.state, 'NOT_QUALIFIED');
    const classifiedBacklog = fieldOf(classifiedReport, 'sector.industrials', 'backlog');
    assert.equal(classifiedBacklog.outcome, 'MISSING');
    assert.deepEqual(classifiedBacklog.codes, ['FIELD_METRIC_ABSENT']);
    assert.equal(classifiedBacklog.value, null);
  });
});

describe('W10 qualification — Batch 1B PA 037 (sector.industrials::roce / ROCE_CLOSING_PCT) and real-issuer KEC', () => {
  const loadKecContent = (): { issuerId: string; content: DatasetContent } => {
    const ROOT = resolve(__dirname, '..', '..', '..');
    const KEC_DIR = join(ROOT, 'evidence', 'real-issuer', 'WI8-INDUSTRIALS-KEC-2026-11-07', 'ingest-input');
    const kecRoster = JSON.parse(readFileSync(join(KEC_DIR, 'roster.json'), 'utf8')) as {
      issuers: DatasetContent['issuers'];
      securities: DatasetContent['securities'];
      listings: DatasetContent['listings'];
    };
    const kecCsv = readFileSync(join(KEC_DIR, 'periods.csv'), 'utf8');
    const parsed = parsePeriodCsv({ name: 'periods.csv', text: kecCsv }, 'IIPS_INVESTMENT_FUNDAMENTALS_V1');
    return {
      issuerId: kecRoster.issuers[0]!.issuerId,
      content: {
        datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V1',
        issuers: kecRoster.issuers,
        securities: kecRoster.securities,
        listings: kecRoster.listings,
        periods: parsed.periods,
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: parsed.issues,
      },
    };
  };

  test('roce refuses under default policy and computes 100 * EBIT / (TOTAL_EQUITY + W07 GROSS_DEBT) when closing policy is enabled', () => {
    const content = industrialsDataset({ ebitda: 170, totalEquity: 2_000 });
    // Synthetically derived: EBIT = 140, TOTAL_EQUITY = 2000, W07 GROSS_DEBT = 100 + 20 + 300 + 30 = 450 => CE = 2450
    const defaultReport = qualifyIssuerToEngines({
      content,
      issuerId: KEC_LIKE,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(defaultReport.engines[0]!.state, 'NOT_QUALIFIED');
    const refused = fieldOf(defaultReport, 'sector.industrials', 'roce');
    assert.equal(refused.outcome, 'DERIVATION_NOT_PERMITTED');
    assert.equal(refused.value, null);
    assert.deepEqual(refused.codes, ['FIELD_DERIVATION_NOT_PERMITTED']);

    const closingReport = qualifyIssuerToEngines({
      content,
      issuerId: KEC_LIKE,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
      policy: CLOSING,
    });
    assert.equal(closingReport.engines[0]!.state, 'NOT_QUALIFIED', '6 remaining Industrials blockers keep engine NOT_QUALIFIED');
    const resolved = fieldOf(closingReport, 'sector.industrials', 'roce');
    assert.equal(resolved.outcome, 'RESOLVED');
    assert.equal(resolved.unit, 'PERCENT');
    assert.deepEqual(resolved.codes, []);
    assert.equal(resolved.value, Number(((100 * 140) / 2_450).toFixed(6)));
    assert.equal(resolved.evidence?.basis, 'DERIVED');
    assert.notEqual(resolved.deviation, null);
  });

  test('roce refuses zero or negative closing capital employed without fabricating infinity or sign flips', () => {
    // TOTAL_EQUITY = -450 plus W07 GROSS_DEBT = 450 => CapitalEmployed === 0
    const zeroCe = qualifyIssuerToEngines({
      content: industrialsDataset({ ebitda: 170, totalEquity: -450 }),
      issuerId: KEC_LIKE,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
      policy: CLOSING,
    });
    assert.equal(fieldOf(zeroCe, 'sector.industrials', 'roce').outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(fieldOf(zeroCe, 'sector.industrials', 'roce').codes, ['FIELD_ZERO_DENOMINATOR']);

    // TOTAL_EQUITY = -600 plus W07 GROSS_DEBT = 450 => CapitalEmployed === -150
    const negativeCe = qualifyIssuerToEngines({
      content: industrialsDataset({ ebitda: 170, totalEquity: -600 }),
      issuerId: KEC_LIKE,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
      policy: CLOSING,
    });
    assert.equal(fieldOf(negativeCe, 'sector.industrials', 'roce').outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(fieldOf(negativeCe, 'sector.industrials', 'roce').codes, ['FIELD_NEGATIVE_BASE']);
  });

  test('roce enforces W07 one-instant discipline and refuses missing, NIL_BY_DISCLOSURE, or IMPUTED debt/equity/EBIT inputs', () => {
    const base = industrialsDataset();

    // Case A: all four borrowings absent from FY26 so W07 falls back to FY25 (2025-03-31) while EBIT & TOTAL_EQUITY are FY26
    const allDebtFromPrior = base.periods.map((entry) => {
      if (entry.period.periodEnd !== FY26.periodEnd) return entry;
      const values = { ...entry.values };
      delete values.SHORT_TERM_BORROWINGS;
      delete values.CURRENT_MATURITIES_OF_LONG_TERM_DEBT;
      delete values.LONG_TERM_BORROWINGS;
      delete values.LEASE_LIABILITIES;
      return { ...entry, values };
    });
    const staleDebtReport = qualifyIssuerToEngines({
      content: { ...base, periods: allDebtFromPrior },
      issuerId: KEC_LIKE,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
      policy: CLOSING,
    });
    assert.equal(fieldOf(staleDebtReport, 'sector.industrials', 'roce').outcome, 'PERIOD_MISMATCH');
    assert.deepEqual(fieldOf(staleDebtReport, 'sector.industrials', 'roce').codes, ['FIELD_PERIOD_MISMATCH']);

    // Case B: single debt component absent from FY26 while FY25 carries it (mixed-instant W07 grossDebt)
    const oneDebtFromPrior = base.periods.map((entry) => {
      if (entry.period.periodEnd !== FY26.periodEnd) return entry;
      const values = { ...entry.values };
      delete values.SHORT_TERM_BORROWINGS;
      return { ...entry, values };
    });
    const mixedDebtReport = qualifyIssuerToEngines({
      content: { ...base, periods: oneDebtFromPrior },
      issuerId: KEC_LIKE,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
      policy: CLOSING,
    });
    assert.equal(fieldOf(mixedDebtReport, 'sector.industrials', 'roce').outcome, 'PERIOD_MISMATCH');
    assert.deepEqual(fieldOf(mixedDebtReport, 'sector.industrials', 'roce').codes, ['FIELD_PERIOD_MISMATCH']);

    // Case C: borrowings missing across all periods -> FIELD_DERIVATION_INPUT_MISSING (absence is never zero)
    const noBorrowings = base.periods.map((entry) => {
      const values = { ...entry.values };
      delete values.LONG_TERM_BORROWINGS;
      return { ...entry, values };
    });
    const missingDebtReport = qualifyIssuerToEngines({
      content: { ...base, periods: noBorrowings },
      issuerId: KEC_LIKE,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
      policy: CLOSING,
    });
    assert.equal(fieldOf(missingDebtReport, 'sector.industrials', 'roce').outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(fieldOf(missingDebtReport, 'sector.industrials', 'roce').codes, ['FIELD_DERIVATION_INPUT_MISSING']);

    // Case D: NIL_BY_DISCLOSURE on EBIT refuses with FIELD_NIL_NOT_ZERO
    const nilEbit = base.periods.map((entry) =>
      entry.period.periodEnd !== FY26.periodEnd
        ? entry
        : {
            ...entry,
            derived: {
              ...entry.derived,
              EBIT: {
                presence: 'NIL_BY_DISCLOSURE' as const,
                value: null,
                source: { kind: 'FILING' as const, ref: 'test-filing', filedAt: '2026-05-15' },
                note: 'Declared nil in filing',
                periodEnd: FY26.periodEnd,
              },
            },
          },
    );
    const nilEbitReport = qualifyIssuerToEngines({
      content: { ...base, periods: nilEbit },
      issuerId: KEC_LIKE,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
      policy: CLOSING,
    });
    assert.equal(fieldOf(nilEbitReport, 'sector.industrials', 'roce').outcome, 'NIL_NOT_ZERO');
    assert.deepEqual(fieldOf(nilEbitReport, 'sector.industrials', 'roce').codes, ['FIELD_NIL_NOT_ZERO']);

    // Case E: IMPUTED TOTAL_EQUITY refuses with FIELD_IMPUTED_NOT_PERMITTED
    const imputedEquity = base.periods.map((entry) =>
      entry.period.periodEnd !== FY26.periodEnd
        ? entry
        : {
            ...entry,
            values: {
              ...entry.values,
              TOTAL_EQUITY: {
                presence: 'PRESENT' as const,
                value: 2_000,
                source: { kind: 'DERIVED' as const, ref: 'imputed/TOTAL_EQUITY' },
                basis: 'IMPUTED' as const,
                periodEnd: FY26.periodEnd,
              },
            },
          },
    );
    const imputedEquityReport = qualifyIssuerToEngines({
      content: { ...base, periods: imputedEquity },
      issuerId: KEC_LIKE,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
      policy: CLOSING,
    });
    assert.equal(fieldOf(imputedEquityReport, 'sector.industrials', 'roce').outcome, 'INVALID');
    assert.deepEqual(fieldOf(imputedEquityReport, 'sector.industrials', 'roce').codes, ['FIELD_IMPUTED_NOT_PERMITTED']);
  });

  test('real-issuer KEC bundle refuses ROCE under default policy and computes audited FY26 12.591517% under closing policy', () => {
    const { issuerId, content } = loadKecContent();

    const defaultReport = qualifyIssuerToEngines({
      content,
      issuerId,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
    });
    assert.equal(defaultReport.engines[0]!.state, 'NOT_QUALIFIED');
    const defaultRoce = fieldOf(defaultReport, 'sector.industrials', 'roce');
    assert.equal(defaultRoce.outcome, 'DERIVATION_NOT_PERMITTED');
    assert.deepEqual(defaultRoce.codes, ['FIELD_DERIVATION_NOT_PERMITTED']);
    assert.equal(defaultRoce.value, null);

    // KEC FY26 audited consolidated figures (CRORE -> UNIT INR):
    // PBT = 789.14 cr, FINANCE_COSTS = 663.60 cr => EBIT = 1452.74 cr (14,527,400,000 INR)
    // TOTAL_EQUITY = 6159.69 cr (61,596,900,000 INR)
    // W07 GROSS_DEBT = 4206.26 + 235.60 + 661.37 + 274.53 = 5377.76 cr (53,777,600,000 INR)
    // CapitalEmployed = 11537.45 cr (115,374,500,000 INR) => ROCE = 100 * 1452.74 / 11537.45 = 12.591517%
    const closingReport = qualifyIssuerToEngines({
      content,
      issuerId,
      asOf: AS_OF,
      engineIds: ['sector.industrials'],
      policy: CLOSING,
    });
    assert.equal(closingReport.engines[0]!.state, 'NOT_QUALIFIED', 'remaining Industrials blockers keep KEC NOT_QUALIFIED');
    const closingRoce = fieldOf(closingReport, 'sector.industrials', 'roce');
    assert.equal(closingRoce.outcome, 'RESOLVED');
    assert.equal(closingRoce.unit, 'PERCENT');
    assert.deepEqual(closingRoce.codes, []);
    assert.equal(closingRoce.evidence?.basis, 'DERIVED');
    assert.equal(closingRoce.value, 12.591517);
  });
});

describe('W10 Batch 2 — PA reconciliation (001, 002, 007, 012, 013, 015, 019, 024, 048)', () => {
  const V4 = 'IIPS_INVESTMENT_FUNDAMENTALS_V4' as const;
  const V3 = 'IIPS_INVESTMENT_FUNDAMENTALS_V3' as const;
  const INS_ISSUER = 'IN:EQISIN:IN0000000201';
  const CM_ISSUER = 'IN:EQISIN:IN0000000207';
  const HOSP_ISSUER = 'IN:EQISIN:IN0000000212';
  const EN_ISSUER = 'IN:EQISIN:IN0000000219';
  const UT_ISSUER = 'IN:EQISIN:IN0000000224';
  const TECH_ISSUER = 'IN:EQISIN:IN0000000248';

  test('001 & 002 (Insurance): Life resolves IM_APE & IM_VNB (incl. negative VNB); non-life is NOT_APPLICABLE; V3 smuggling refuses', () => {
    const lifeContent = dataset({
      datasetSchema: V4,
      issuers: [issuer({ issuerId: INS_ISSUER, legalName: 'Bharat Life Insurance (synthetic)', sector: 'Insurance', subSegment: 'Life' })],
      periods: [period({ issuerId: INS_ISSUER, fiscal: FY26 })],
      operatingMetrics: [
        metricRecord({ issuerId: INS_ISSUER, metricId: 'IM_APE', value: 1_850, unit: 'INR_CRORE', periodEnd: FY26.periodEnd }),
        metricRecord({ issuerId: INS_ISSUER, metricId: 'IM_VNB', value: -25, unit: 'INR_CRORE', periodEnd: FY26.periodEnd }),
        metricRecord({ issuerId: INS_ISSUER, metricId: 'IM_VNB_MARGIN', value: 26, unit: 'PERCENT', periodEnd: FY26.periodEnd }),
      ],
    });
    const lifeReport = qualifyIssuerToEngines({ content: lifeContent, issuerId: INS_ISSUER, asOf: AS_OF, engineIds: ['sector.insurance'] });
    const ape = fieldOf(lifeReport, 'sector.insurance', 'IM-003');
    const vnb = fieldOf(lifeReport, 'sector.insurance', 'IM-004');
    assert.equal(ape.outcome, 'RESOLVED');
    assert.equal(ape.value, 1_850);
    assert.equal(ape.unit, 'INR_CRORE');
    assert.equal(vnb.outcome, 'RESOLVED');
    assert.equal(vnb.value, -25);
    assert.equal(vnb.unit, 'INR_CRORE');

    // IM_VNB_MARGIN alone must never satisfy IM-004 when IM_VNB is absent.
    const marginOnly = dataset({
      datasetSchema: V4,
      issuers: lifeContent.issuers,
      periods: lifeContent.periods,
      operatingMetrics: [metricRecord({ issuerId: INS_ISSUER, metricId: 'IM_VNB_MARGIN', value: 26, unit: 'PERCENT', periodEnd: FY26.periodEnd })],
    });
    const marginOnlyReport = qualifyIssuerToEngines({ content: marginOnly, issuerId: INS_ISSUER, asOf: AS_OF, engineIds: ['sector.insurance'] });
    assert.equal(fieldOf(marginOnlyReport, 'sector.insurance', 'IM-004').outcome, 'MISSING');
    assert.deepEqual(fieldOf(marginOnlyReport, 'sector.insurance', 'IM-004').codes, ['FIELD_METRIC_ABSENT']);

    // Non-life subsegment resolves IM-003 and IM-004 to NOT_APPLICABLE without fabricating zeros.
    const generalReport = qualifyIssuerToEngines({
      content: { ...lifeContent, issuers: [issuer({ issuerId: INS_ISSUER, legalName: 'General Co', sector: 'Insurance', subSegment: 'general-insurance' })], operatingMetrics: [] },
      issuerId: INS_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.insurance'],
    });
    assert.equal(fieldOf(generalReport, 'sector.insurance', 'IM-003').outcome, 'NOT_APPLICABLE');
    assert.deepEqual(fieldOf(generalReport, 'sector.insurance', 'IM-003').codes, ['FIELD_SUBSECTOR_NOT_APPLICABLE']);
    assert.equal(fieldOf(generalReport, 'sector.insurance', 'IM-004').outcome, 'NOT_APPLICABLE');

    // Unlisted/missing subSegment fails closed with SELECTOR_UNRESOLVED.
    const unknownReport = qualifyIssuerToEngines({
      content: { ...lifeContent, issuers: [issuer({ issuerId: INS_ISSUER, legalName: 'Unknown Insurer', sector: 'Insurance', subSegment: null })] },
      issuerId: INS_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.insurance'],
    });
    assert.equal(fieldOf(unknownReport, 'sector.insurance', 'IM-003').outcome, 'SELECTOR_UNRESOLVED');

    // V3 dataset carrying V4 metrics must refuse with FIELD_SOURCE_UNSUPPORTED.
    const smuggledV3 = qualifyIssuerToEngines({ content: { ...lifeContent, datasetSchema: V3 }, issuerId: INS_ISSUER, asOf: AS_OF, engineIds: ['sector.insurance'] });
    assert.equal(fieldOf(smuggledV3, 'sector.insurance', 'IM-003').outcome, 'UNSUPPORTED');
    assert.deepEqual(fieldOf(smuggledV3, 'sector.insurance', 'IM-003').codes, ['FIELD_SOURCE_UNSUPPORTED']);
  });

  test('007 (Capital Markets): CM_MARKET_SHARE resolves on V4 and refuses AU_MARKET_SHARE / >100', () => {
    const cmContent = dataset({
      datasetSchema: V4,
      issuers: [issuer({ issuerId: CM_ISSUER, legalName: 'Horizon AMC (synthetic)', sector: 'Capital Markets', subSegment: 'amc' })],
      periods: [period({ issuerId: CM_ISSUER, fiscal: FY26 })],
      operatingMetrics: [
        metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_MARKET_SHARE', value: 12.5, unit: 'PERCENT', periodEnd: FY26.periodEnd }),
        metricRecord({ issuerId: CM_ISSUER, metricId: 'AU_MARKET_SHARE', value: 44, unit: 'PERCENT', periodEnd: FY26.periodEnd }),
      ],
    });
    const ok = qualifyIssuerToEngines({ content: cmContent, issuerId: CM_ISSUER, asOf: AS_OF, engineIds: ['sector.capital-markets'] });
    assert.equal(fieldOf(ok, 'sector.capital-markets', 'CM-006').outcome, 'RESOLVED');
    assert.equal(fieldOf(ok, 'sector.capital-markets', 'CM-006').value, 12.5);

    // Only AU_MARKET_SHARE present -> CM-006 remains MISSING.
    const autoOnly = qualifyIssuerToEngines({
      content: { ...cmContent, operatingMetrics: [metricRecord({ issuerId: CM_ISSUER, metricId: 'AU_MARKET_SHARE', value: 44, unit: 'PERCENT', periodEnd: FY26.periodEnd })] },
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    assert.equal(fieldOf(autoOnly, 'sector.capital-markets', 'CM-006').outcome, 'MISSING');

    // Out-of-range (>100) refuses.
    const oor = qualifyIssuerToEngines({
      content: { ...cmContent, operatingMetrics: [metricRecord({ issuerId: CM_ISSUER, metricId: 'CM_MARKET_SHARE', value: 110, unit: 'PERCENT', periodEnd: FY26.periodEnd })] },
      issuerId: CM_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.capital-markets'],
    });
    assert.equal(fieldOf(oor, 'sector.capital-markets', 'CM-006').outcome, 'INVALID');
    assert.deepEqual(fieldOf(oor, 'sector.capital-markets', 'CM-006').codes, ['FIELD_OUT_OF_RANGE']);
  });

  test('012, 013, 015 (Hospitality): LFL RevPAR growth, GOP margin, and FEE_MIX_PCT nil/zero/missing/overflow semantics', () => {
    const makeHotel = (feeObs?: NumericObservation, extraOverrides?: Partial<{ asOf: string; datasetSchema: 'IIPS_INVESTMENT_FUNDAMENTALS_V3' | 'IIPS_INVESTMENT_FUNDAMENTALS_V4' }>) => {
      const values: Partial<Record<LineItemId, NumericObservation>> = {
        REVENUE_FROM_OPERATIONS: filed(1_000, FY26.periodEnd),
        ...(feeObs === undefined ? {} : { MANAGEMENT_AND_FRANCHISE_FEE_REVENUE: feeObs }),
      };
      return dataset({
        datasetSchema: extraOverrides?.datasetSchema ?? V4,
        issuers: [issuer({ issuerId: HOSP_ISSUER, legalName: 'Deccan Hotels (synthetic)', sector: 'Hospitality', subSegment: 'owned' })],
        periods: [period({ issuerId: HOSP_ISSUER, fiscal: FY26, values })],
        operatingMetrics: [
          metricRecord({ issuerId: HOSP_ISSUER, metricId: 'HM_LFL_REVPAR_GROWTH_PCT', value: 14.2, unit: 'PERCENT', periodEnd: FY26.periodEnd }),
          metricRecord({ issuerId: HOSP_ISSUER, metricId: 'HM_GOP_MARGIN_PCT', value: 32.5, unit: 'PERCENT', periodEnd: FY26.periodEnd }),
        ],
      });
    };

    const resolved = qualifyIssuerToEngines({
      content: makeHotel(filed(240, FY26.periodEnd)),
      issuerId: HOSP_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.hospitality'],
    });
    assert.equal(fieldOf(resolved, 'sector.hospitality', 'revparGrowth').outcome, 'RESOLVED');
    assert.equal(fieldOf(resolved, 'sector.hospitality', 'revparGrowth').value, 14.2);
    assert.equal(fieldOf(resolved, 'sector.hospitality', 'gopMargin').outcome, 'RESOLVED');
    assert.equal(fieldOf(resolved, 'sector.hospitality', 'gopMargin').value, 32.5);
    // W11-DB (PA 014) replaced the CONFLICT with the EBITDA_MARGIN_PCT derivation: the row now resolves,
    // and the doubling defect is fixed in the v3.0.0 score engine rather than by withholding the input.
    assert.equal(fieldOf(resolved, 'sector.hospitality', 'ebitdaMargin').outcome, 'DERIVATION_BLOCKED', 'ebitdaMargin now resolves through the shared EBITDA derivation');
    const feeMix = fieldOf(resolved, 'sector.hospitality', 'feeMix');
    assert.equal(feeMix.outcome, 'RESOLVED');
    assert.equal(feeMix.value, 24);
    assert.equal(feeMix.evidence?.basis, 'DERIVED');

    // Explicit filed 0 -> 0%.
    const zeroFiled = qualifyIssuerToEngines({ content: makeHotel(filed(0, FY26.periodEnd)), issuerId: HOSP_ISSUER, asOf: AS_OF, engineIds: ['sector.hospitality'] });
    assert.equal(fieldOf(zeroFiled, 'sector.hospitality', 'feeMix').outcome, 'RESOLVED');
    assert.equal(fieldOf(zeroFiled, 'sector.hospitality', 'feeMix').value, 0);

    // Bound V4 NIL_BY_DISCLOSURE (PNL/INCOME) -> 0%.
    const boundNil = nilByDisclosure(FILING, {
      periodEnd: FY26.periodEnd,
      statement: 'All hotels are company-owned; zero management fee income.',
      filingRef: FILING.ref,
      nilBinding: { section: 'PNL', class: 'INCOME', scope: 'CONSOLIDATED_GROUP' },
    });
    const boundNilReport = qualifyIssuerToEngines({ content: makeHotel(boundNil), issuerId: HOSP_ISSUER, asOf: AS_OF, engineIds: ['sector.hospitality'] });
    assert.equal(fieldOf(boundNilReport, 'sector.hospitality', 'feeMix').outcome, 'RESOLVED');
    assert.equal(fieldOf(boundNilReport, 'sector.hospitality', 'feeMix').value, 0);

    // Unbound NIL -> NIL_NOT_ZERO (FIELD_NIL_NOT_ZERO).
    const unboundNil = nilByDisclosure(FILING, { periodEnd: FY26.periodEnd, statement: 'Nil', filingRef: FILING.ref });
    const unboundReport = qualifyIssuerToEngines({ content: makeHotel(unboundNil), issuerId: HOSP_ISSUER, asOf: AS_OF, engineIds: ['sector.hospitality'] });
    assert.equal(fieldOf(unboundReport, 'sector.hospitality', 'feeMix').outcome, 'NIL_NOT_ZERO');
    assert.deepEqual(fieldOf(unboundReport, 'sector.hospitality', 'feeMix').codes, ['FIELD_NIL_NOT_ZERO']);

    // Mismatched nilBinding (BS instead of PNL) -> NIL_NOT_ZERO.
    const wrongSectionNil = nilByDisclosure(FILING, {
      periodEnd: FY26.periodEnd,
      statement: 'Nil borrowings',
      filingRef: FILING.ref,
      nilBinding: { section: 'BS', class: 'INCOME', scope: 'CONSOLIDATED_GROUP' },
    });
    const wrongSectionReport = qualifyIssuerToEngines({ content: makeHotel(wrongSectionNil), issuerId: HOSP_ISSUER, asOf: AS_OF, engineIds: ['sector.hospitality'] });
    assert.equal(fieldOf(wrongSectionReport, 'sector.hospitality', 'feeMix').outcome, 'NIL_NOT_ZERO');

    // MISSING fee -> DERIVATION_BLOCKED (FIELD_DERIVATION_INPUT_MISSING), never 0%.
    const missingFee = qualifyIssuerToEngines({ content: makeHotel(undefined), issuerId: HOSP_ISSUER, asOf: AS_OF, engineIds: ['sector.hospitality'] });
    assert.equal(fieldOf(missingFee, 'sector.hospitality', 'feeMix').outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(fieldOf(missingFee, 'sector.hospitality', 'feeMix').codes, ['FIELD_DERIVATION_INPUT_MISSING']);

    // fee > revenue -> INVALID (FIELD_CROSS_FIELD_VIOLATION).
    const overflowFee = qualifyIssuerToEngines({ content: makeHotel(filed(1_200, FY26.periodEnd)), issuerId: HOSP_ISSUER, asOf: AS_OF, engineIds: ['sector.hospitality'] });
    assert.equal(fieldOf(overflowFee, 'sector.hospitality', 'feeMix').outcome, 'INVALID');
    assert.deepEqual(fieldOf(overflowFee, 'sector.hospitality', 'feeMix').codes, ['FIELD_CROSS_FIELD_VIOLATION']);

    // Beyond the supersession cap on the filing anchor (FY26 filed 2026-05-16; 502 days at
    // 2027-09-30, past the 460-day cap) -> STALE.
    const staleFee = qualifyIssuerToEngines({ content: makeHotel(filed(240, FY26.periodEnd)), issuerId: HOSP_ISSUER, asOf: '2027-09-30', engineIds: ['sector.hospitality'] });
    assert.equal(fieldOf(staleFee, 'sector.hospitality', 'feeMix').outcome, 'STALE');

    // Smuggled V4 line item under V3 -> UNSUPPORTED (FIELD_SOURCE_UNSUPPORTED).
    const v3Smuggled = qualifyIssuerToEngines({
      content: makeHotel(filed(240, FY26.periodEnd), { datasetSchema: V3 }),
      issuerId: HOSP_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.hospitality'],
    });
    assert.equal(fieldOf(v3Smuggled, 'sector.hospitality', 'feeMix').outcome, 'UNSUPPORTED');
    assert.deepEqual(fieldOf(v3Smuggled, 'sector.hospitality', 'feeMix').codes, ['FIELD_SOURCE_UNSUPPORTED']);
  });

  test('015 (Hospitality): FEE_MIX_PCT strictly enforces CONSOLIDATED scope and refuses STANDALONE with SCOPE_MISMATCH', () => {
    // Regression anchored to PA-W11-VER-01 Rev 6 / LTHL FY2020-21 (SA Note 20: 2,042.47 / 7,991.57 = 25.56%
    // parent-only vs Cons Note 24: 311.80 / 25,172.04 = 1.24% after 84.73% intercompany elimination).
    const makeScoped = (statementScope: 'CONSOLIDATED' | 'STANDALONE', fee: number, revenue: number) => {
      const base = period({
        issuerId: HOSP_ISSUER,
        fiscal: FY26,
        values: {
          REVENUE_FROM_OPERATIONS: filed(revenue, FY26.periodEnd),
          MANAGEMENT_AND_FRANCHISE_FEE_REVENUE: filed(fee, FY26.periodEnd),
        },
      });
      return dataset({
        datasetSchema: V4,
        issuers: [issuer({ issuerId: HOSP_ISSUER, legalName: 'Deccan Hotels (synthetic)', sector: 'Hospitality', subSegment: 'managed' })],
        periods: [{ ...base, period: { ...base.period, statementScope } }],
      });
    };

    const standaloneContent = makeScoped('STANDALONE', 2_042.47, 7_991.57);

    // 1. Default policy rejects a STANDALONE-only period before derivation (no consolidated period).
    const defaultPolicy = qualifyIssuerToEngines({
      content: standaloneContent,
      issuerId: HOSP_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.hospitality'],
    });
    assert.equal(defaultPolicy.periodEnd, null);
    assert.equal(fieldOf(defaultPolicy, 'sector.hospitality', 'feeMix').value, null);

    // 2. Even if policy selects STANDALONE, FEE_MIX_PCT itself refuses with SCOPE_MISMATCH / FIELD_SCOPE_MISMATCH.
    const standalonePolicy = qualifyIssuerToEngines({
      content: standaloneContent,
      issuerId: HOSP_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.hospitality'],
      policy: { requiredStatementScope: 'STANDALONE' },
    });
    const standaloneFee = fieldOf(standalonePolicy, 'sector.hospitality', 'feeMix');
    assert.equal(standaloneFee.outcome, 'SCOPE_MISMATCH');
    assert.deepEqual(standaloneFee.codes, ['FIELD_SCOPE_MISMATCH']);
    assert.equal(standaloneFee.value, null);

    // 3. Audited CONSOLIDATED inputs resolve cleanly to the post-elimination ratio.
    const consolidated = qualifyIssuerToEngines({
      content: makeScoped('CONSOLIDATED', 311.80, 25_172.04),
      issuerId: HOSP_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.hospitality'],
    });
    const consFee = fieldOf(consolidated, 'sector.hospitality', 'feeMix');
    assert.equal(consFee.outcome, 'RESOLVED');
    assert.equal(consFee.value, Number(((311.80 / 25_172.04) * 100).toFixed(6)));
  });

  test('019 (Energy): upstream resolves EM_LIFTING_COST_USD_BOE; INR legacy ignored; non-upstream NOT_APPLICABLE', () => {
    const upstream = dataset({
      datasetSchema: V4,
      issuers: [issuer({ issuerId: EN_ISSUER, legalName: 'Krishna Basin Oil (synthetic)', sector: 'Energy', subSegment: 'upstream' })],
      periods: [period({ issuerId: EN_ISSUER, fiscal: FY26 })],
      operatingMetrics: [
        metricRecord({ issuerId: EN_ISSUER, metricId: 'EM_LIFTING_COST_USD_BOE', value: 18.5, unit: 'USD_PER_BOE', periodEnd: FY26.periodEnd }),
        metricRecord({ issuerId: EN_ISSUER, metricId: 'EM_LIFTING_COST', value: 1_540, unit: 'INR', periodEnd: FY26.periodEnd }),
      ],
    });
    const ok = qualifyIssuerToEngines({ content: upstream, issuerId: EN_ISSUER, asOf: AS_OF, engineIds: ['sector.energy'] });
    assert.equal(fieldOf(ok, 'sector.energy', 'liftingCost').outcome, 'RESOLVED');
    assert.equal(fieldOf(ok, 'sector.energy', 'liftingCost').value, 18.5);
    assert.equal(fieldOf(ok, 'sector.energy', 'liftingCost').unit, 'USD_PER_BOE');

    // Legacy INR EM_LIFTING_COST alone never converts FX -> remains MISSING.
    const inrOnly = qualifyIssuerToEngines({
      content: { ...upstream, operatingMetrics: [metricRecord({ issuerId: EN_ISSUER, metricId: 'EM_LIFTING_COST', value: 1_540, unit: 'INR', periodEnd: FY26.periodEnd })] },
      issuerId: EN_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.energy'],
    });
    assert.equal(fieldOf(inrOnly, 'sector.energy', 'liftingCost').outcome, 'MISSING');

    // Downstream segment resolves NOT_APPLICABLE cleanly.
    const downstream = qualifyIssuerToEngines({
      content: { ...upstream, issuers: [issuer({ issuerId: EN_ISSUER, legalName: 'Refinery Co', sector: 'Energy', subSegment: 'downstream' })], operatingMetrics: [] },
      issuerId: EN_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.energy'],
    });
    assert.equal(fieldOf(downstream, 'sector.energy', 'liftingCost').outcome, 'NOT_APPLICABLE');
    assert.deepEqual(fieldOf(downstream, 'sector.energy', 'liftingCost').codes, ['FIELD_SUBSECTOR_NOT_APPLICABLE']);
  });

  test('024 (Utilities): RAB_GROWTH_YOY_PCT derives YoY growth for regulated utilities, enforces 250d freshness & consecutive periods, and skips ipp-merchant', () => {
    const regulated = dataset({
      datasetSchema: V4,
      issuers: [issuer({ issuerId: UT_ISSUER, legalName: 'Narmada Grid Co (synthetic)', sector: 'Utilities', subSegment: 'regulated-electric' })],
      periods: [
        period({ issuerId: UT_ISSUER, fiscal: FY26 }),
        period({ issuerId: UT_ISSUER, fiscal: FY25, ref: FILING_PRIOR }),
      ],
      operatingMetrics: [
        metricRecord({ issuerId: UT_ISSUER, metricId: 'UM_RAB', value: 4_400, unit: 'INR_CRORE', periodEnd: FY26.periodEnd }),
        metricRecord({ issuerId: UT_ISSUER, metricId: 'UM_RAB', value: 4_000, unit: 'INR_CRORE', periodEnd: FY25.periodEnd, observedAt: '2025-05-20' }),
      ],
    });
    const ok = qualifyIssuerToEngines({ content: regulated, issuerId: UT_ISSUER, asOf: AS_OF, engineIds: ['sector.utilities'] });
    const rbg = fieldOf(ok, 'sector.utilities', 'rateBaseGrowth');
    assert.equal(rbg.outcome, 'RESOLVED');
    assert.equal(rbg.value, 10);
    assert.equal(rbg.unit, 'PERCENT');
    assert.equal(rbg.evidence?.basis, 'DERIVED');

    // Stale (> 250d BS freshness, e.g. 2026-12-31 -> 275d): STALE.
    const stale = qualifyIssuerToEngines({ content: regulated, issuerId: UT_ISSUER, asOf: '2026-12-31', engineIds: ['sector.utilities'] });
    assert.equal(fieldOf(stale, 'sector.utilities', 'rateBaseGrowth').outcome, 'STALE');

    // Only current period UM_RAB -> DERIVATION_BLOCKED (FIELD_DERIVATION_INPUT_MISSING).
    const single = qualifyIssuerToEngines({
      content: { ...regulated, operatingMetrics: [regulated.operatingMetrics[0]!] },
      issuerId: UT_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.utilities'],
    });
    assert.equal(fieldOf(single, 'sector.utilities', 'rateBaseGrowth').outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(fieldOf(single, 'sector.utilities', 'rateBaseGrowth').codes, ['FIELD_DERIVATION_INPUT_MISSING']);

    // Prior UM_RAB = 0 -> FIELD_ZERO_DENOMINATOR.
    const zeroBase = qualifyIssuerToEngines({
      content: {
        ...regulated,
        operatingMetrics: [
          regulated.operatingMetrics[0]!,
          metricRecord({ issuerId: UT_ISSUER, metricId: 'UM_RAB', value: 0, unit: 'INR_CRORE', periodEnd: FY25.periodEnd, observedAt: '2025-05-20' }),
        ],
      },
      issuerId: UT_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.utilities'],
    });
    assert.equal(fieldOf(zeroBase, 'sector.utilities', 'rateBaseGrowth').outcome, 'DERIVATION_BLOCKED');
    assert.deepEqual(fieldOf(zeroBase, 'sector.utilities', 'rateBaseGrowth').codes, ['FIELD_ZERO_DENOMINATOR']);

    // ipp-merchant -> NOT_APPLICABLE.
    const merchant = qualifyIssuerToEngines({
      content: { ...regulated, issuers: [issuer({ issuerId: UT_ISSUER, legalName: 'Merchant Power', sector: 'Utilities', subSegment: 'ipp-merchant' })], operatingMetrics: [] },
      issuerId: UT_ISSUER,
      asOf: AS_OF,
      engineIds: ['sector.utilities'],
    });
    assert.equal(fieldOf(merchant, 'sector.utilities', 'rateBaseGrowth').outcome, 'NOT_APPLICABLE');
    assert.deepEqual(fieldOf(merchant, 'sector.utilities', 'rateBaseGrowth').codes, ['FIELD_SUBSECTOR_NOT_APPLICABLE']);
  });

  test('048 (Technology): TM_TOP10_CUSTOMER_PCT resolves on V4; absent stays MISSING; V3 smuggling refuses', () => {
    const techV4 = dataset({
      datasetSchema: V4,
      issuers: [issuer({ issuerId: TECH_ISSUER, legalName: 'Cauvery Systems (synthetic)', sector: 'Technology', subSegment: 'it-services' })],
      periods: [period({ issuerId: TECH_ISSUER, fiscal: FY26 })],
      operatingMetrics: [metricRecord({ issuerId: TECH_ISSUER, metricId: 'TM_TOP10_CUSTOMER_PCT', value: 28.5, unit: 'PERCENT', periodEnd: FY26.periodEnd })],
    });
    const ok = qualifyIssuerToEngines({ content: techV4, issuerId: TECH_ISSUER, asOf: AS_OF, engineIds: ['sector.technology'] });
    assert.equal(fieldOf(ok, 'sector.technology', 'customerConcentration').outcome, 'RESOLVED');
    assert.equal(fieldOf(ok, 'sector.technology', 'customerConcentration').value, 28.5);

    const absent = qualifyIssuerToEngines({ content: { ...techV4, operatingMetrics: [] }, issuerId: TECH_ISSUER, asOf: AS_OF, engineIds: ['sector.technology'] });
    assert.equal(fieldOf(absent, 'sector.technology', 'customerConcentration').outcome, 'MISSING');
    assert.deepEqual(fieldOf(absent, 'sector.technology', 'customerConcentration').codes, ['FIELD_METRIC_ABSENT']);

    const smuggledV3 = qualifyIssuerToEngines({ content: { ...techV4, datasetSchema: V3 }, issuerId: TECH_ISSUER, asOf: AS_OF, engineIds: ['sector.technology'] });
    assert.equal(fieldOf(smuggledV3, 'sector.technology', 'customerConcentration').outcome, 'UNSUPPORTED');
    assert.deepEqual(fieldOf(smuggledV3, 'sector.technology', 'customerConcentration').codes, ['FIELD_SOURCE_UNSUPPORTED']);
  });
});
