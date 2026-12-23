/**
 * `G-3.Materials` — the opt-in `apiVersion '3.0'` route for `sector.materials` (IES-020 v3.0.0).
 *
 * Verifies, through the governed adapter:
 *   - registry posture: `VERIFIED` under VR materials-2026-12-23 (with limitations), not certified, routable or
 *     live-qualifiable;
 *   - `PA-W11-SCORE-08`: quality is the `MM-001` band, risk is the `MM-005` band, a supplied `MM-007`
 *     has no effect, and `MM-002` may be `NOT_APPLICABLE` only for `diversified`;
 *   - every input but reserve life (`MM-006`) is required (`PA-W11-SCORE-08` §7); an absent `MM-006`
 *     is reported as an empty pillar, never as a zero score;
 *   - no silent fallback: the `1.0` and `2.0` routes still answer from their own generations.
 *
 * Every input below is a test construction, not issuer data.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, type EngineApiRequest } from '../../src/integration/EngineApiAdapter';
import { getEngineEntry, getEngineEntryByVersion, getEngineEntryV2, getEngineEntryV3 } from '../../src/integration/EngineRegistry';

const adapter = new EngineApiAdapter();

/** Steel / integrated. Bands: 74.9, 60, 90, 75, 90, 74.9, 75. */
const STEEL: Record<string, unknown> = {
  subsegment: 'steel',
  archetype: 'integrated',
  'MM-001': 65,
  'MM-002': 3200,
  'MM-003': 16,
  'MM-004': 16,
  'MM-005': 2.5,
  'MM-006': 20,
  'MM-008': 6,
};

const { 'MM-002': _volume, subsegment: _steel, ...COMMON } = STEEL;

type Response = ReturnType<EngineApiAdapter['execute']>;

const run = (inputs: Record<string, unknown>, top: Partial<EngineApiRequest> = {}): Response =>
  adapter.execute({ apiVersion: '3.0', engineId: 'sector.materials', requestId: 'mm-v3', inputs, ...top });

const pillarsOf = (response: Response): Record<string, number | null> => {
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  return response.pillars as Record<string, number | null>;
};

test('registry: sector.materials v3.0.0 is VERIFIED with limitations and nothing more', () => {
  const entry = getEngineEntryV3('sector.materials');
  assert.ok(entry);
  assert.equal(entry.ies, 'IES-020');
  assert.equal(entry.calibrationProfile, 'materials-metals-calibration-3.0.0');
  assert.equal(entry.verificationStatus, 'VERIFIED');
  assert.match(entry.readinessCertificate, /VERIFIED WITH LIMITATIONS \(VR materials-2026-12-23/);
  assert.equal(entry.verificationGate, 'PA-W11-VER-01');
  assert.equal(entry.liveQualificationAllowed, false);
  assert.equal(entry.routingEligible, false);
  assert.deepEqual([...entry.capabilities], ['metrics', 'scoring', 'calibration']);
  assert.equal(getEngineEntryByVersion('sector.materials', '3.0.0'), entry);
  /* The earlier generations are untouched by the enrolment. */
  assert.equal(getEngineEntry('sector.materials')?.engineVersion, '1.0.0');
  assert.equal(getEngineEntryV2('sector.materials')?.engineVersion, '2.0.0');
});

test("execute '3.0' scores a steel issuer on the v3.0.0 ladders and reports its posture", () => {
  const response = run(STEEL);
  assert.deepEqual(pillarsOf(response), {
    quality: 74.9, growth: 75, risk: 90, profitability: 82.5, capitalEfficiency: 74.9, valuation: 75,
  });
  assert.equal(response.composite, 79.5);
  assert.equal(response.verdict, 'Buy');
  assert.equal(response.engineVersion, '3.0.0');
  assert.equal(response.verificationStatus, 'VERIFIED');
  assert.equal(response.provenance.calibrationProfile, 'materials-metals-calibration-3.0.0');
  assert.deepEqual(response.notApplicableFields, []);
  assert.deepEqual(response.omittedPillars, []);
  assert.ok(response.snapshotRef);
  assert.deepEqual(run(STEEL), response, 'the same request must give the same response');
});

test('PA-W11-SCORE-08: quality is exactly the MM-001 band and risk exactly the MM-005 band', () => {
  for (const [value, band] of [[10, 40], [40, 60], [60, 74.9], [75, 90]] as const) {
    assert.equal(pillarsOf(run({ ...STEEL, 'MM-001': value })).quality, band, `MM-001=${value}`);
  }
  for (const [value, band] of [[1, 90], [3, 74.9], [5, 60], [9, 40]] as const) {
    assert.equal(pillarsOf(run({ ...STEEL, 'MM-005': value })).risk, band, `MM-005=${value}`);
  }
});

test('PA-W11-SCORE-08: a supplied MM-007 has no effect, whatever it is', () => {
  const without = run(STEEL);
  for (const supplied of [1, 4, 90, -3, 'lowest-quartile', null]) {
    assert.deepEqual(run({ ...STEEL, 'MM-007': supplied }), without, `MM-007=${String(supplied)}`);
  }
});

test('the archetype scales the risk weight, not the risk score', () => {
  /* A weak MM-005, so that extra weight on risk has to pull the composite down. */
  const leveraged = { ...STEEL, 'MM-005': 10 };
  const integrated = run(leveraged);
  const producer = run({ ...leveraged, archetype: 'producer' });
  assert.equal(pillarsOf(producer).risk, pillarsOf(integrated).risk);
  assert.ok((producer.composite as number) < (integrated.composite as number));
});

test('MM-002 NOT_APPLICABLE is refused for every single-commodity subsegment', () => {
  for (const subsegment of ['steel', 'cement', 'aluminium']) {
    const inputs = { ...COMMON, subsegment };
    for (const response of [
      run({ ...inputs, notApplicableFields: ['MM-002'] }),
      run(inputs, { notApplicableFields: ['MM-002'] }),
    ]) {
      assert.equal(response.state, 'FAILED', subsegment);
      assert.match(String(response.reason), /na-field-not-permitted-for-subsector: MM-002/);
      assert.equal(response.composite, undefined);
      assert.equal(response.engineVersion, '3.0.0', 'a refusal is attributed to v3, never answered by another generation');
    }
  }
});

test('a diversified issuer declares MM-002 NOT_APPLICABLE, and growth is the MM-003 band alone', () => {
  const response = run(COMMON, { subSegment: 'diversified', notApplicableFields: ['MM-002'] });
  assert.equal(pillarsOf(response).growth, 90);
  assert.deepEqual(response.notApplicableFields, ['MM-002'], 'the declaration must be visible in the response');
  assert.deepEqual(response.omittedPillars, []);

  const undeclared = run(COMMON, { subSegment: 'diversified' });
  assert.equal(undeclared.state, 'FAILED');
  assert.match(String(undeclared.reason), /na-guard-required/);

  const valued = run({ ...COMMON, 'MM-002': 3200 }, { subSegment: 'diversified', notApplicableFields: ['MM-002'] });
  assert.equal(valued.state, 'FAILED');
  assert.match(String(valued.reason), /na-field-value-contradiction/);
});

test('no field other than MM-002 may be declared NOT_APPLICABLE, MM-007 included', () => {
  for (const field of ['MM-001', 'MM-007', 'MM-008']) {
    const response = run(STEEL, { notApplicableFields: [field] });
    assert.equal(response.state, 'FAILED', field);
    assert.match(String(response.reason), /may only contain MM-002/);
  }
});

test('reserve life is the one optional input: left out, its pillar is empty (null), not zero', () => {
  const { 'MM-006': _life, ...noReserveLife } = STEEL;
  const response = run(noReserveLife);
  assert.equal(pillarsOf(response).capitalEfficiency, null);
  assert.deepEqual(response.omittedPillars, ['capitalEfficiency']);
  assert.deepEqual(response.notApplicableFields, ['MM-006']);
});

test('PA-W11-SCORE-08 §7: every other input is required, and the refusal names it', () => {
  const refusedFor = (field: string, inputs: Record<string, unknown>, top: Partial<EngineApiRequest> = {}) => {
    const response = run(inputs, top);
    assert.equal(response.state, 'FAILED', `${field} ${String(inputs.subsegment)}`);
    assert.match(String(response.reason), new RegExp(`missing-or-invalid required field ${field}:`));
    assert.equal(response.composite, undefined);
    assert.equal(response.engineVersion, '3.0.0');
  };
  const without = (inputs: Record<string, unknown>, field: string) => {
    const rest = { ...inputs };
    delete rest[field];
    return rest;
  };
  for (const subsegment of ['steel', 'cement', 'aluminium']) {
    for (const field of ['MM-001', 'MM-002', 'MM-003', 'MM-004', 'MM-005', 'MM-008']) {
      refusedFor(field, without({ ...STEEL, subsegment }, field));
      refusedFor(field, { ...STEEL, subsegment, [field]: null });
    }
  }
  for (const field of ['MM-001', 'MM-003', 'MM-004', 'MM-005', 'MM-008']) {
    refusedFor(field, without({ ...COMMON, subsegment: 'diversified' }, field), { notApplicableFields: ['MM-002'] });
  }
  /* A lone input used to score; now nothing does. */
  refusedFor('MM-002', { subsegment: 'steel', archetype: 'integrated', 'MM-001': 65 });
  refusedFor('MM-001', { subsegment: 'steel', archetype: 'integrated' });
});

test('a missing or unknown selector fails closed', () => {
  for (const patch of [{ subsegment: undefined }, { subsegment: 'copper' }, { archetype: undefined }, { archetype: 'trader' }]) {
    const response = run({ ...STEEL, ...patch });
    assert.equal(response.state, 'FAILED', JSON.stringify(patch));
    assert.equal(response.engineVersion, '3.0.0');
  }
});

test("the '1.0' and '2.0' routes still answer from their own generations", () => {
  const v1 = adapter.execute({ apiVersion: '1.0', engineId: 'sector.materials', requestId: 'mm-v1', inputs: { ...STEEL, 'MM-007': 2 } });
  assert.equal(v1.state, 'COMPLETED', String(v1.reason));
  assert.equal(v1.engineVersion, '1.0.0');
  const v2 = adapter.execute({
    apiVersion: '2.0', engineId: 'sector.materials', requestId: 'mm-v2',
    inputs: { ...STEEL, 'MM-007': 2 }, subSegment: 'steel', archetype: 'integrated',
  });
  assert.equal(v2.state, 'COMPLETED', String(v2.reason));
  assert.equal(v2.engineVersion, '2.0.0');
});
