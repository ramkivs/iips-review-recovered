/**
 * PA-W11-VER-01 Gate Revision 13 — the `sector.materials` form of `V-12` (plan decision D4).
 *
 * The observations here are hypothetical input shapes, not the `E-06` corpus. Each value was chosen to sit on
 * a band where `v1.0.0` and `v3.0.0` differ, so that every ratified change moves at least one composite.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MATERIALS_V12_RATIFIED_CHANGES,
  evaluateMaterialsV12,
  formatMaterialsV12Table,
  type MaterialsV12Observation,
} from '../../scripts/lib/w11deMaterialsV12';
import { loadMaterialsCalibrationV3 } from '../../src/sector-engines/materials/calibration/MaterialsCalibrationV3';

const base = { 'MM-001': 65, 'MM-003': 16, 'MM-004': 16, 'MM-005': 2.5, 'MM-006': 20 } as const;

const STEEL: MaterialsV12Observation = {
  observationId: 'steel',
  inputs: { ...base, subsegment: 'steel', archetype: 'integrated', 'MM-002': 6000, 'MM-008': 7 },
};

const OBSERVATIONS: readonly MaterialsV12Observation[] = [
  STEEL,
  /* A supplied MM-007 is read by v1.0.0 and ignored by v3.0.0. */
  { observationId: 'steel-with-mm007', inputs: { ...STEEL.inputs, 'MM-007': 1 } },
  {
    observationId: 'cement',
    inputs: { ...base, subsegment: 'cement', archetype: 'integrated', 'MM-002': 6000, 'MM-008': 11 },
  },
  {
    observationId: 'aluminium',
    inputs: { ...base, subsegment: 'aluminium', archetype: 'producer', 'MM-002': 1200, 'MM-008': 6 },
  },
  {
    observationId: 'diversified',
    inputs: {
      ...base,
      subsegment: 'diversified',
      archetype: 'hybrid',
      notApplicableFields: ['MM-002'],
      'MM-005': 6,
      'MM-008': 6,
    },
  },
];

/* In the order of MATERIALS_V12_RATIFIED_CHANGES: 007, 002, 004, 005, 008, valuation, renormalisation. */
const EXPECTED: Record<string, { v1: number; v3: number; steps: number[] }> = {
  steel: { v1: 79.7, v3: 80.6, steps: [0, -1.7, 3.5, 0, -0.9, 0, 0] },
  'steel-with-mm007': { v1: 73.9, v3: 80.6, steps: [5.8, -1.7, 3.5, 0, -0.9, 0, 0] },
  cement: { v1: 77.6, v3: 79.8, steps: [0, -2.7, 4.3, 0, 0, 0.6, 0] },
  aluminium: { v1: 79.3, v3: 81.6, steps: [0, 1.7, 3.5, 0, -0.9, 0, -2] },
  diversified: { v1: 76.7, v3: 75.7, steps: [0, 0, 3.5, -3, -1.5, 0, 0] },
};

const tenths = (x: number): number => Math.round(x * 10);

test('W11-DE — materials V-12 reconstructs every composite difference from the ratified changes', () => {
  const result = evaluateMaterialsV12(OBSERVATIONS);
  assert.deepEqual(
    result.ratifiedChanges.map((rule) => rule.id),
    ['MM-007-REMOVAL', 'MM-002-LADDER', 'MM-004-LADDER', 'MM-005-LADDER', 'MM-008-LADDER', 'VALUATION-MM-008-ONLY', 'RENORMALISATION'],
  );
  assert.deepEqual(result.ladderViolations, []);
  assert.equal(result.status, 'PASS', formatMaterialsV12Table(result));

  for (const row of result.rows) {
    const expected = EXPECTED[row.observationId]!;
    const steps = MATERIALS_V12_RATIFIED_CHANGES.map((rule) => row.attribution![rule.id]);
    assert.deepEqual({ v1: row.v1, v3: row.v3, steps }, expected, row.observationId);
    assert.equal(tenths(row.delta!), steps.reduce((sum, step) => sum + tenths(step), 0), `${row.observationId} sum`);
    assert.equal(row.residual, 0, row.observationId);
    assert.equal(row.status, 'PASS', row.observationId);
  }
  /* Real increases are present, and every ratified change moves at least one composite. */
  assert.ok(result.rows.filter((row) => row.delta! > 0).length >= 3);
  for (const rule of MATERIALS_V12_RATIFIED_CHANGES) {
    assert.ok(result.rows.some((row) => row.attribution![rule.id] !== 0), `${rule.id} is not exercised`);
  }
});

test('W11-DE — materials V-12 fails a higher cell on a ladder the ratified changes leave unraised', () => {
  const doctored = structuredClone(loadMaterialsCalibrationV3()) as any;
  doctored.bandScores['MM-001'][2] = ['range', 60, 75, 90];
  /* MM-006 >= 25 is not used by the observation: the ladder itself is checked, not only the corpus. */
  doctored.bandScores['MM-006'][3] = ['gte', 25, 95];

  const result = evaluateMaterialsV12([STEEL], doctored);
  assert.equal(result.status, 'FAIL');
  assert.deepEqual(
    result.ladderViolations.map((violation) => violation.match(/MM-00\d/)![0]),
    ['MM-001', 'MM-006'],
  );
  const row = result.rows[0]!;
  assert.equal(row.status, 'FAIL');
  assert.ok(row.failures.some((failure) => /^higher-cell-on-unchanged-ladder: MM-001=65/.test(failure)), row.failures.join('; '));
});

test('W11-DE — materials V-12 fails an increase the ratified changes do not explain', () => {
  /* Every cell is ratified. 0.1 of this increase comes from v3.0.0 rounding each pillar, which is not on the list. */
  const rounding = evaluateMaterialsV12([
    {
      observationId: 'rounding',
      inputs: { subsegment: 'steel', archetype: 'integrated', 'MM-001': 30, 'MM-002': 6000, 'MM-003': 12, 'MM-004': 16, 'MM-005': 2, 'MM-006': 5, 'MM-008': 6 },
    },
  ]);
  const row = rounding.rows[0]!;
  assert.deepEqual(
    { v1: row.v1, v3: row.v3, pillarRounding: row.pillarRounding, residual: row.residual },
    { v1: 64.9, v3: 65.8, pillarRounding: 0.1, residual: 0.1 },
  );
  assert.equal(row.failures.length, 1, row.failures.join('; '));
  assert.match(row.failures[0]!, /^unexplained-increase: \+0\.1 of \+0\.9/);
  assert.equal(rounding.status, 'FAIL');

  /* A v3.0.0 value that differs from the ratified ladder is not absorbed into a ratified line item. */
  const doctored = structuredClone(loadMaterialsCalibrationV3()) as any;
  doctored.bandScoresBySubsegment['MM-008'].steel[1] = ['range', 5, 7.5, 80];
  const drifted = evaluateMaterialsV12([STEEL], doctored);
  assert.equal(drifted.status, 'FAIL');
  assert.ok(drifted.rows[0]!.failures.some((failure) => failure === 'MM-008=7: v3.0.0 cell 80 is not the ratified cell 75'));
  assert.ok(drifted.rows[0]!.failures.some((failure) => failure.startsWith('unexplained-increase')));

  /* The same residual on a score that fell is reported and does not fail: D4 concerns increases. */
  const fell = evaluateMaterialsV12([
    {
      observationId: 'fell',
      inputs: { subsegment: 'steel', archetype: 'integrated', 'MM-001': 30, 'MM-002': 6000, 'MM-003': 12, 'MM-004': 16, 'MM-005': 10, 'MM-006': 5, 'MM-008': 12 },
    },
  ]).rows[0]!;
  assert.deepEqual({ delta: fell.delta, residual: fell.residual, status: fell.status }, { delta: -2.2, residual: 0.1, status: 'PASS' });

  /* A v3.0.0 refusal has no score to compare: it is listed, and alone it cannot pass V-12. */
  const refused = evaluateMaterialsV12([
    { observationId: 'refused', inputs: { ...base, subsegment: 'diversified', archetype: 'integrated', 'MM-002': 900, 'MM-008': 6 } },
  ]);
  assert.deepEqual(
    { v3: refused.rows[0]!.v3, status: refused.rows[0]!.status, gate: refused.status },
    { v3: null, status: 'REFUSED', gate: 'FAIL' },
  );
  assert.match(refused.rows[0]!.refusal!, /na-guard-required/);
});
