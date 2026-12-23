/**
 * Telecom (IES-016) v3.0.0 — local build, 2026-12-23.
 *
 * Verifies the v3.0.0 deltas against v2.0.0:
 *  - TL-002 banded in MILLIONS of subscribers (<100:40 / 100-<200:60 / 200-<350:75 / >=350:90);
 *  - TL-006 banded on <0:40 / 0-3:60 / 3-6:75 / >=6:90;
 *  - TL-007 removed: not required, no band family, supplied values ignored;
 *  - quality = 100% TL-001 and valuation = 100% TL-008;
 *  - TL-005 carried forward verbatim from v2.0.0 (51-A descending; reject < 0 / non-finite);
 *  - top-level pillar weights, segment maps and verdict bands identical to v2.0.0;
 *  - missing / non-finite required inputs fail closed, never defaulted.
 *
 * Every input below is a test construction, not issuer data.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { loadTelecomCalibrationV3 } from '../../src/sector-engines/telecom/calibration/TelecomCalibrationV3';
import { loadTelecomCalibrationV2 } from '../../src/sector-engines/telecom/calibration/TelecomCalibrationV2';
import { TelecomScoreEngineV3 } from '../../src/sector-engines/telecom/scoring/TelecomScoreEngineV3';
import type { TelecomInput } from '../../src/sector-engines/telecom/metrics/TelecomMetrics';

const calibration = loadTelecomCalibrationV3();
const engine = new TelecomScoreEngineV3(calibration);

/** Pillars are unrounded IEEE products (only the composite is rounded); compare within 1e-9. */
const approx = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} !== ${expected}`);

/** TL-002 = 400 (million subscribers); TL-006 = 6; TL-005 = 2.0. No TL-007. */
const BASE: TelecomInput = {
  'TL-001': 72,
  'TL-002': 400,
  'TL-003': 15.2,
  'TL-004': 38,
  'TL-005': 2.0,
  'TL-006': 6,
  'TL-008': 4.2,
};

test('calibration: v3.0.0 carries v2.0.0 weights, segments and verdict bands byte-for-byte', () => {
  const v2 = loadTelecomCalibrationV2();
  assert.deepEqual(calibration.weights, v2.weights);
  assert.deepEqual(calibration.segments, v2.segments);
  assert.deepEqual(calibration.verdictMapping, v2.verdictMapping);
  assert.equal(calibration.version, '3.0.0');
  assert.equal(calibration.profileId, 'telecommunications-calibration-3.0.0');
  assert.equal(calibration.governance.status, 'PENDING_VERIFICATION');
  assert.equal(calibration.governance.liveQualificationAllowed, false);
  assert.equal(calibration.governance.certified, false);
});

test('calibration: TL-005 ladder is the v2.0.0 51-A ladder, verbatim', () => {
  assert.deepEqual(calibration.bandScores['TL-005'], [
    ['lt', 2.0, 90],
    ['range', 2.0, 3.5, 75],
    ['range', 3.5, 5.5, 55],
    ['gte', 5.5, 30],
  ]);
  for (const [value, band] of [[1.9, 90], [2.0, 75], [3.49, 75], [3.5, 55], [5.49, 55], [5.5, 30], [8.5, 30]] as const) {
    assert.equal(engine.band('TL-005', value), band, `TL-005=${value}`);
  }
});

test('calibration: TL-002 bands are in millions and TL-007 has no family', () => {
  assert.deepEqual(calibration.bandScores['TL-002'], [
    ['lt', 100, 40],
    ['range', 100, 200, 60],
    ['range', 200, 350, 75],
    ['gte', 350, 90],
  ]);
  assert.equal(calibration.bandScores['TL-007'], undefined);
  for (const [value, band] of [[99, 40], [100, 60], [199.99, 60], [200, 75], [349.99, 75], [350, 90], [4500, 90]] as const) {
    assert.equal(engine.band('TL-002', value), band, `TL-002=${value}`);
  }
  // 150 million scores 60 under the v3.0.0 unit — the v1/v2 1,000/3,000/6,000
  // thresholds would have scored it 40. The unit change is real, not a rename.
  assert.equal(engine.band('TL-002', 150), 60);
});

test('calibration: TL-006 bands are <0 / 0-3 / 3-6 / >=6 with scores 40/60/75/90', () => {
  assert.deepEqual(calibration.bandScores['TL-006'], [
    ['lt', 0, 40],
    ['range', 0, 3, 60],
    ['range', 3, 6, 75],
    ['gte', 6, 90],
  ]);
  for (const [value, band] of [[-1, 40], [-0.01, 40], [0, 60], [2.99, 60], [3, 75], [5.99, 75], [6, 90], [15, 90]] as const) {
    assert.equal(engine.band('TL-006', value), band, `TL-006=${value}`);
  }
});

test('score: base input gives quality = TL-001 band and valuation = TL-008 band', () => {
  const result = engine.score(BASE);
  approx(result.pillars.quality, 68.4);
  approx(result.pillars.valuation, 68.4);
  approx(result.pillars.growth, 80.28);
  approx(result.pillars.risk, 72.36);
  approx(result.pillars.profitability, 79.2);
  assert.equal(result.pillars.capitalEfficiency, 90);
  assert.equal(result.composite, 75.7);
  assert.deepEqual(result.notApplicableFields, []);
  assert.deepEqual(result.omittedPillars, []);
});

test('score: TL-007 is ignored — absent, zero, or any value gives the identical result', () => {
  const without = engine.score(BASE);
  for (const tl007 of [0, 28, 999, -5]) {
    assert.deepEqual(engine.score({ ...BASE, 'TL-007': tl007 }), without, `TL-007=${tl007} must not move any pillar`);
  }
  assert.throws(() => engine.band('TL-007', 28), /unknown metric band: TL-007/);
});

test('score: quality and valuation do not read TL-002 or TL-007', () => {
  const lowSubscribers = engine.score({ ...BASE, 'TL-002': 50 });
  assert.equal(lowSubscribers.pillars.quality, 68.4);
  assert.equal(lowSubscribers.pillars.valuation, 68.4);
  approx(lowSubscribers.pillars.growth, 52.78);
});

test('score: TL-005 51-A boundaries flow into the risk pillar', () => {
  assert.equal(engine.score({ ...BASE, 'TL-005': 5.5 }).pillars.risk, 45.36);
  assert.equal(engine.score({ ...BASE, 'TL-005': 5.49 }).pillars.risk, 60.36);
  assert.equal(engine.score({ ...BASE, 'TL-005': 1.9 }).pillars.risk, 81.36);
});

test('score: negative TL-005 and non-finite inputs fail closed', () => {
  assert.throws(() => engine.score({ ...BASE, 'TL-005': -1 }), /invalid-negative-debt-ebitda/);
  assert.throws(() => engine.score({ ...BASE, 'TL-001': Number.NaN }), /missing-or-invalid required field TL-001/);
  assert.throws(() => engine.score({ ...BASE, 'TL-006': Number.POSITIVE_INFINITY }), /missing-or-invalid required field TL-006/);
  const { 'TL-002': _omitted, ...missingTl002 } = BASE;
  assert.throws(() => engine.score(missingTl002), /missing-or-invalid required field TL-002/);
});

test('score: debtEbitda must agree with TL-005', () => {
  assert.equal(engine.score({ ...BASE, debtEbitda: 2.0 }).composite, 75.7);
  assert.throws(() => engine.score({ ...BASE, debtEbitda: 2.1 }), /contradictory-debt-ebitda/);
  assert.throws(() => engine.score({ ...BASE, debtEbitda: -1 }), /invalid-debt-ebitda/);
});

test('score: non-empty notApplicableFields is refused (zero NA rules)', () => {
  assert.throws(() => engine.score(BASE, { notApplicableFields: ['TL-007'] }), /unauthorized-na-field/);
  assert.throws(() => engine.score({ ...BASE, notApplicableFields: ['TL-001'] }), /unauthorized-na-field/);
  assert.equal(engine.score(BASE, { notApplicableFields: [] }).composite, 75.7);
});
