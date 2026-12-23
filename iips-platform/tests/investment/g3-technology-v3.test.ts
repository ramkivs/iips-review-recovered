/**
 * Technology v3.0.0, IT services only — `TechnologyScoreEngineV3` and `technology-calibration-3.0.0`.
 * No input here is issuer data.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { loadTechnologyCalibration } from '../../src/sector-engines/technology/calibration/TechnologyCalibration';
import { loadTechnologyCalibrationV3 } from '../../src/sector-engines/technology/calibration/TechnologyCalibrationV3';
import { TechnologyDecision } from '../../src/sector-engines/technology/decision/TechnologyDecision';
import { TechnologyScoreEngine } from '../../src/sector-engines/technology/scoring/TechnologyScoreEngine';
import { TechnologyScoreEngineV3 } from '../../src/sector-engines/technology/scoring/TechnologyScoreEngineV3';

const calibration = loadTechnologyCalibrationV3();
const previous = loadTechnologyCalibration();
const v1 = new TechnologyScoreEngine(previous);
const v1Decision = new TechnologyDecision(previous);
const v3 = new TechnologyScoreEngineV3(calibration);

const BASE = {
  subsegment: 'it-services',
  notApplicableFields: ['nrr', 'recurringRevenuePct'],
  ebitdaMargin: 26,
  revenueGrowth: 4,
  debtEbitda: 0.2,
  evRevenue: 14,
  fcfYield: 3,
  grossMargin: 31,
  customerConcentration: 20,
  capexIntensity: 2,
};
/** One value per band, sitting on each lower threshold where there is one. */
const VALUES: Record<string, readonly number[]> = {
  ebitdaMargin: [-5, 10, 20, 30],
  revenueGrowth: [-5, 5, 15, 25],
  debtEbitda: [0, 1, 2, 3],
  evRevenue: [0.1, 8, 12, 16],
  fcfYield: [-5, 2, 4, 7],
  grossMargin: [10, 30, 50, 70],
  customerConcentration: [0, 10, 25, 50],
  capexIntensity: [0, 5, 15, 30],
};
const FIELDS = Object.keys(VALUES);

describe('Technology v3.0.0 — calibration', () => {
  test('bands, weights, alert and verdicts are the v1.0.0 it-services values', () => {
    for (const [metric, bands] of Object.entries(calibration.bandScores)) {
      assert.deepEqual(bands, previous.bandScores[metric], metric);
    }
    const segment = previous.segments['it-services']!;
    assert.deepEqual(Object.values(calibration.weights), segment.w);
    assert.equal(calibration.leverageAlert, segment.leverageAlert);
    assert.deepEqual(calibration.verdictMapping, previous.verdictMapping);
  });

  test('the four left-out metrics and the archetype multiplier are gone, and the profile is unverified', () => {
    for (const metric of ['TM-006', 'TM-007', 'TM-009', 'TM-012']) assert.ok(!(metric in calibration.bandScores), metric);
    assert.ok(!('archetypeRisk' in calibration));
    assert.deepEqual(
      [calibration.governance.status, calibration.governance.liveQualificationAllowed, calibration.governance.certified],
      ['PENDING_VERIFICATION', false, false],
    );
    assert.ok(Object.isFrozen(calibration.bandScores['TM-001']));
  });
});

describe('Technology v3.0.0 — scoring', () => {
  test('hand-worked composite', () => {
    // quality 60, growth 40, risk .4*90+.35*75+.25*90 = 84.75, profitability (75+60)/2 = 67.5, cash 60, value 60
    // 15 + 6 + 16.95 + 16.875 + 6 + 3 = 63.825
    const result = v3.score(BASE);
    assert.deepEqual(result.pillars, { quality: 60, growth: 40, risk: 84.75, profitability: 67.5, capitalEfficiency: 60, valuation: 60 });
    assert.equal(result.composite, 63.8);
    assert.equal(result.verdict, 'Accumulate');
  });

  test('over all 65,536 band combinations, score and verdict equal v1.0.0 with a neutral multiplier', () => {
    for (let i = 0; i < 4 ** FIELDS.length; i++) {
      const input: Record<string, unknown> = { ...BASE };
      FIELDS.forEach((field, position) => { input[field] = VALUES[field]![Math.floor(i / 4 ** position) % 4]!; });
      const now = v3.score(input);
      const before = v1.score(input as never, 'it-services', 'hybrid').composite;
      if (now.composite !== before) assert.fail(`${JSON.stringify(input)}: v3 ${now.composite}, v1 ${before}`);
      const verdict = v1Decision.decide({ composite: before, subsegment: 'it-services', debtEbitda: input.debtEbitda as number }).verdict;
      if (now.verdict !== verdict) assert.fail(`${JSON.stringify(input)}: v3 ${now.verdict}, v1 ${verdict}`);
    }
  });

  test('the archetype, R&D and usage growth are not read', () => {
    const expected = v3.score(BASE);
    for (const archetype of ['subscription', 'foundry-manufacturing', 'anything']) {
      assert.deepEqual(v3.score({ ...BASE, archetype, rdIntensity: 50, usageGrowth: 50 }), expected);
    }
  });

  test('debt/EBITDA at the alert caps the verdict at Watch and leaves the composite alone', () => {
    const below = v3.score({ ...BASE, debtEbitda: 2.49 });
    const at = v3.score({ ...BASE, debtEbitda: 2.5 });
    assert.equal(at.composite, below.composite);
    assert.deepEqual([below.verdict, below.overridesApplied], ['Accumulate', []]);
    assert.deepEqual([at.verdict, at.overridesApplied], ['Watch', ['leverage-breach']]);
  });
});

describe('Technology v3.0.0 — refusals', () => {
  const refuses = (change: Record<string, unknown>, reason: RegExp) => assert.throws(() => v3.score({ ...BASE, ...change }), reason);

  test('every scored input is required', () => {
    for (const field of FIELDS) {
      for (const value of [undefined, null, NaN, Infinity, '20']) refuses({ [field]: value }, new RegExp(`missing-or-invalid required field ${field}`));
    }
  });

  test('impossible values', () => {
    for (const [field, value] of [
      ['ebitdaMargin', 101], ['grossMargin', 101], ['debtEbitda', -0.1], ['evRevenue', 0], ['evRevenue', -3],
      ['customerConcentration', -1], ['customerConcentration', 101], ['capexIntensity', -1],
    ] as const) refuses({ [field]: value }, new RegExp(`out-of-range ${field}`));
  });

  test('any subsegment but it-services, and none at all', () => {
    refuses({ subsegment: undefined }, /selector-missing/);
    for (const subsegment of ['software-saas', 'semiconductors', 'internet-platform', 'hardware', '', null]) refuses({ subsegment }, /subsegment-not-supported/);
    refuses({ subSegment: 'software-saas' }, /subsegment-not-supported/);
    refuses({ subsegments: [{ name: 'it-services', weight: 1 }] }, /multi-subsegment/);
  });

  test('NRR and recurring revenue must be declared not applicable, with no value, and nothing else may be', () => {
    for (const notApplicableFields of [undefined, [], ['nrr'], ['recurringRevenuePct'], 'nrr']) refuses({ notApplicableFields }, /na-guard-required/);
    refuses({ notApplicableFields: ['nrr', 'recurringRevenuePct', 'grossMargin'], grossMargin: undefined }, /unauthorized-na-field: grossMargin/);
    refuses({ nrr: 110 }, /na-field-value-contradiction: nrr/);
    refuses({ recurringRevenuePct: 40 }, /na-field-value-contradiction: recurringRevenuePct/);
    refuses({ __naGuard: {} }, /unsupported __naGuard/);
  });
});
