/**
 * `G-3.Auto` — `AutoScoreEngineV3` and `automobile-calibration-3.0.0` (`PA-W11-SCORE-09`).
 *
 * Boundaries, refusals, the independent recomputation of the composite, and the measured differences
 * from v1.0.0 that the score instrument discloses. No input here is issuer data.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { getEngineProfile } from '../../src/investment/qualification';
import { loadAutoCalibration } from '../../src/sector-engines/auto/calibration/AutoCalibration';
import { loadAutoCalibrationV2 } from '../../src/sector-engines/auto/calibration/AutoCalibrationV2';
import { AUTO_V3_FIELDS, loadAutoCalibrationV3, type AutoV3Field } from '../../src/sector-engines/auto/calibration/AutoCalibrationV3';
import { AutoScoreEngine } from '../../src/sector-engines/auto/scoring/AutoScoreEngine';
import { AutoScoreEngineV2 } from '../../src/sector-engines/auto/scoring/AutoScoreEngineV2';
import { AutoScoreEngineV3 } from '../../src/sector-engines/auto/scoring/AutoScoreEngineV3';

const calibration = loadAutoCalibrationV3();
const v1 = new AutoScoreEngine(loadAutoCalibration());
const v2 = new AutoScoreEngineV2(loadAutoCalibrationV2());
const v3 = new AutoScoreEngineV3(calibration);

type Numbers = Partial<Record<AutoV3Field | 'AU-007', number>>;

const VALUES: Record<AutoV3Field, readonly number[]> = {
  'AU-001': [30_000, 60_000, 120_000, 200_000],
  'AU-002': [50, 70, 80, 95],
  'AU-003': [5, 12, 20, 30],
  'AU-004': [5, 12, 18, 30],
  'AU-005': [10, 25, 40, 60],
  'AU-006': [2, 6, 9, 15],
  'AU-008': [1, 1.7, 3, 5],
};

const OEM = { subSegment: 'oem', 'AU-001': 120_000, 'AU-002': 90, 'AU-003': 12, 'AU-004': 12, 'AU-005': 10, 'AU-006': 6, 'AU-008': 1.7 };
const SUPPLIER = { ...OEM, subSegment: 'supplier', notApplicableFields: ['AU-001'], 'AU-001': undefined };

/** Every combination of one value per band, over the given fields. */
function* combinations(fields: readonly AutoV3Field[]): Generator<Numbers> {
  for (let i = 0; i < 4 ** fields.length; i++) {
    const row: Numbers = {};
    fields.forEach((field, position) => { row[field] = VALUES[field][Math.floor(i / 4 ** position) % 4]!; });
    yield row;
  }
}

const SUPPLIER_FIELDS = AUTO_V3_FIELDS.filter((field) => field !== 'AU-001');

describe('Auto v3.0.0 — calibration', () => {
  test('seven families, the approved AU-002 bands, and everything else carried from v2.0.0', () => {
    assert.deepEqual(Object.keys(calibration.bandScores), [...AUTO_V3_FIELDS]);
    const previous = loadAutoCalibrationV2();
    for (const field of AUTO_V3_FIELDS) assert.deepEqual(calibration.bandScores[field], previous.bandScores[field], field);
    assert.deepEqual(calibration.weights, previous.weights);
    assert.deepEqual(calibration.verdictMapping, previous.verdictMapping);
    assert.deepEqual(calibration.bandScores['AU-002'], [['lt', 60, 40], ['range', 60, 75, 60], ['range', 75, 85, 75], ['gte', 85, 90]]);
  });

  test('the profile declares itself unverified', () => {
    assert.deepEqual(
      [calibration.governance.status, calibration.governance.liveQualificationAllowed, calibration.governance.certified],
      ['PENDING_VERIFICATION', false, false],
    );
    assert.ok(Object.isFrozen(calibration.bandScores['AU-002']));
  });

  test('every threshold is lower-inclusive', () => {
    const ladders: Record<AutoV3Field, readonly (readonly [number, number])[]> = {
      'AU-001': [[49_999, 40], [50_000, 60], [99_999, 60], [100_000, 71.6], [149_999, 71.6], [150_000, 90]],
      'AU-002': [[0, 40], [59.99, 40], [60, 60], [74.99, 60], [75, 75], [84.99, 75], [85, 90], [100, 90]],
      'AU-003': [[-20, 40], [9.99, 40], [10, 60], [17.99, 60], [18, 71.6], [24.99, 71.6], [25, 90]],
      'AU-004': [[-5, 40], [9.99, 40], [10, 60], [14.99, 60], [15, 71.6], [21.99, 71.6], [22, 90]],
      'AU-005': [[19.99, 40], [20, 60], [34.99, 60], [35, 71.6], [54.99, 71.6], [55, 90]],
      'AU-006': [[0, 40], [4.99, 40], [5, 60], [7.99, 60], [8, 71.6], [11.99, 71.6], [12, 90]],
      'AU-008': [[0, 90], [1.49, 90], [1.5, 75], [1.99, 75], [2, 71.6], [3.99, 71.6], [4, 40]],
    };
    for (const field of AUTO_V3_FIELDS) {
      for (const [value, score] of ladders[field]) assert.equal(v3.band(field, value), score, `${field}=${value}`);
    }
  });
});

describe('Auto v3.0.0 — refusals', () => {
  test('every absent, null or non-finite field is refused in both segments', () => {
    for (const [base, fields] of [[OEM, AUTO_V3_FIELDS], [SUPPLIER, SUPPLIER_FIELDS]] as const) {
      for (const field of fields) {
        for (const bad of [undefined, null, Number.NaN, Number.POSITIVE_INFINITY, '90']) {
          assert.throws(() => v3.score({ ...base, [field]: bad } as never), new RegExp(`required field ${field}`), `${field}=${String(bad)}`);
        }
      }
    }
  });

  test('impossible values are refused; zero is valid', () => {
    assert.throws(() => v3.score({ ...OEM, 'AU-001': -1 }), /invalid-negative AU-001/);
    assert.throws(() => v3.score({ ...OEM, 'AU-002': -0.1 }), /out-of-range AU-002/);
    assert.throws(() => v3.score({ ...OEM, 'AU-002': 103.07 }), /out-of-range AU-002/);
    assert.throws(() => v3.score({ ...OEM, 'AU-008': -0.1 }), /invalid-negative AU-008/);
    // v2.0.0 scored that last input at the best leverage band; v3.0.0 is the version that stops doing so.
    assert.equal(v2.score({ ...OEM, 'AU-007': 15, 'AU-008': -0.1 }).pillars.risk, 90 * 0.6 + 60 * 0.4);
    assert.equal(v3.score({ ...OEM, 'AU-008': 0 }).pillars.risk, 90 * 0.6 + 60 * 0.4);
    assert.equal(v3.score({ ...OEM, 'AU-002': 0 }).pillars.growth, 50);
  });

  test('the segment is required, exact and consistent', () => {
    assert.throws(() => v3.score({ ...OEM, subSegment: undefined }), /selector-missing/);
    for (const segment of ['tier-1', 'auto-components', '']) {
      assert.throws(() => v3.score({ ...OEM, subSegment: segment }), /unresolved auto subSegment/, segment);
    }
    assert.throws(() => v3.score({ ...OEM, segment: 'supplier' }), /classification-contradiction/);
    assert.throws(() => v3.score(OEM, { subSegment: 'supplier' }), /classification-contradiction/);
    assert.throws(() => v3.score({ ...OEM, subSegment: 3 } as never), /invalid subSegment selector type/);
    assert.equal(v3.score({ ...OEM, subSegment: ' OEM ' }).segment, 'oem');
  });

  test('AU-001 may be NOT_APPLICABLE only for a supplier, and then only without a value', () => {
    assert.throws(() => v3.score({ ...SUPPLIER, 'AU-001': 120_000 }), /na-field-value-contradiction/);
    assert.throws(() => v3.score({ ...SUPPLIER, 'AU-001': 120_000, notApplicableFields: undefined }), /na-field-value-contradiction/);
    assert.throws(() => v3.score({ ...SUPPLIER, notApplicableFields: undefined }), /na-guard-required/);
    assert.throws(() => v3.score({ ...OEM, notApplicableFields: ['AU-001'] }), /na-field-not-permitted-for-subsector/);
    for (const field of ['AU-002', 'AU-007']) {
      assert.throws(() => v3.score({ ...SUPPLIER, notApplicableFields: ['AU-001', field] }), /unauthorized-na-field/, field);
    }
    assert.throws(() => v3.score({ ...SUPPLIER, notApplicableFields: 'AU-001' } as never), /must be an array/);
    assert.throws(() => v3.score({ ...OEM, __naGuard: {} } as never), /unsupported __naGuard/);
  });
});

describe('Auto v3.0.0 — scoring', () => {
  test('the composite is the ruled formula for every band combination', () => {
    /* Written from PA-W11-SCORE-09 §4 with integer weights, not from the scorer. Half-way sums may round
     * either way under binary arithmetic, so agreement is to half a unit in the last place. */
    const formula = (n: Numbers, supplier: boolean): number => {
      const s = (field: AutoV3Field): number => v3.band(field, n[field]!);
      const shared = 9 * (s('AU-002') + s('AU-003')) + 12 * s('AU-008') + 8 * s('AU-006') + 20 * s('AU-004') + 10 * s('AU-006');
      return supplier
        ? (22 * s('AU-005') + shared) / 90
        : (11 * (s('AU-001') + s('AU-005')) + shared + 5 * (s('AU-008') + s('AU-001'))) / 100;
    };
    for (const n of combinations(AUTO_V3_FIELDS)) {
      assert.ok(Math.abs(v3.score({ ...n, subSegment: 'oem' }).composite - formula(n, false)) <= 0.05 + 1e-9, JSON.stringify(n));
    }
    for (const n of combinations(SUPPLIER_FIELDS)) {
      const got = v3.score({ ...n, subSegment: 'supplier', notApplicableFields: ['AU-001'] });
      assert.ok(Math.abs(got.composite - formula(n, true)) <= 0.05 + 1e-9, JSON.stringify(n));
    }
  });

  test('AU-007 is not read', () => {
    const without = v3.score(OEM);
    for (const supplied of [-1, 1, 20, 3_000, 'many']) assert.deepEqual(v3.score({ ...OEM, 'AU-007': supplied } as never), without);
    assert.equal(without.pillars.profitability, v3.band('AU-004', 12));
  });
});

describe('Auto v3.0.0 — measured against v1.0.0 (D5, D6)', () => {
  test('no field scores higher than under v1.0.0', () => {
    for (const field of AUTO_V3_FIELDS) {
      const ceiling = field === 'AU-001' ? 200_000 : 100;
      for (let step = 0; step <= 4_000; step++) {
        const value = (ceiling * step) / 4_000;
        assert.ok(v3.band(field, value) <= v1.band(field, value), `${field}=${value}`);
      }
    }
  });

  test('an OEM composite does not rise when v1.0.0 is not given AU-007', () => {
    for (const n of combinations(AUTO_V3_FIELDS)) {
      assert.ok(v3.score({ ...n, subSegment: 'oem' }).composite <= v1.score(n).composite, JSON.stringify(n));
    }
  });

  test('a supplier composite can rise, by at most 4.3 as published, because valuation is omitted', () => {
    let rises = 0;
    let largest = 0;
    for (const n of combinations(SUPPLIER_FIELDS)) {
      const rise = v3.score({ ...n, subSegment: 'supplier', notApplicableFields: ['AU-001'] }).composite - v1.score(n).composite;
      if (rise > 1e-9) rises += 1;
      largest = Math.max(largest, rise);
    }
    assert.equal(rises, 670);
    assert.equal(Number(largest.toFixed(1)), 4.3);
  });
});

test('the v1.0.0 registry rows record the v3.0.0 dispositions (AU-002 promoted by PA-B4-QUAL-01)', () => {
  const rows = getEngineProfile('sector.auto')!.fields;
  // AU-002 left CONFLICT when PA-B4-QUAL-01 (2026-12-24) authorised its source; AU-007 keeps its
  // Batch-6 removal status.
  for (const [field, status, disposition] of [['AU-002', 'MAPPED', 'SCORED'], ['AU-007', 'UNMAPPED', 'DECOMMISSIONED']] as const) {
    const row = rows.find((candidate) => candidate.field === field)!;
    assert.equal(row.status, status);
    assert.deepEqual(row.laterVersions?.map((entry) => [entry.engineVersion, entry.disposition, entry.authority]), [['3.0.0', disposition, 'PA-W11-SCORE-09']]);
    for (const file of row.laterVersions![0]!.evidence) assert.ok(existsSync(resolve(__dirname, '../../..', file)), file);
  }
  assert.doesNotMatch(rows.find((row) => row.field === 'AU-001')!.meaning, /or wholesale/);
});
