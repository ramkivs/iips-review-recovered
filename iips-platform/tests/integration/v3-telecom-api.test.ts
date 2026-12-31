/**
 * Telecom (IES-016) v3.0.0 — opt-in `apiVersion '3.0'` route (local build, 2026-12-23).
 *
 * Verifies, through the governed adapter:
 *  - registry posture: VERIFIED (VR telecom-2026-12-23), not certified, live-qualifiable and routable (live+routing flip §16.693);
 *  - `apiVersion '3.0'` dispatch scores on the v3.0.0 ladders (TL-002 in millions,
 *    TL-006 <0/0-3/3-6/>=6, TL-007 removed, TL-005 51-A) and the `>= 5.5` Watch cap;
 *  - no silent fallback: the `1.0` and `2.0` routes still answer from their own generations.
 *
 * Every input below is a test construction, not issuer data.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, type EngineApiRequest } from '../../src/integration/EngineApiAdapter';
import { getEngineEntry, getEngineEntryByVersion, getEngineEntryV2, getEngineEntryV3 } from '../../src/integration/EngineRegistry';

const adapter = new EngineApiAdapter();

/** TL-002 = 400 (million subscribers); TL-006 = 6; TL-005 = 2.0. No TL-007. */
const BASE: Record<string, unknown> = {
  'TL-001': 72,
  'TL-002': 400,
  'TL-003': 15.2,
  'TL-004': 38,
  'TL-005': 2.0,
  'TL-006': 6,
  'TL-008': 4.2,
};

type Response = ReturnType<EngineApiAdapter['execute']>;

const run = (inputs: Record<string, unknown>, top: Partial<EngineApiRequest> = {}): Response =>
  adapter.execute({ apiVersion: '3.0', engineId: 'sector.telecom', requestId: 'tl-v3', inputs, ...top });

test('registry: sector.telecom v3.0.0 is VERIFIED under PA-W11-VER-01 VR telecom-2026-12-23, live-qualified and routable (SS16.693)', () => {
  const entry = getEngineEntryV3('sector.telecom');
  assert.ok(entry);
  assert.equal(entry.ies, 'IES-016');
  assert.equal(entry.calibrationProfile, 'telecommunications-calibration-3.0.0');
  assert.equal(entry.calibrationVersion, '3.0.0');
  assert.equal(entry.verificationStatus, 'VERIFIED');
  assert.match(entry.readinessCertificate, /VERIFIED WITH LIMITATIONS/);
  assert.equal(entry.liveQualificationAllowed, true);
  assert.equal(entry.routingEligible, true);
  assert.deepEqual([...entry.capabilities], ['metrics', 'scoring', 'calibration']);
  assert.equal(getEngineEntryByVersion('sector.telecom', '3.0.0'), entry);
  /* The earlier generations are untouched by the v3.0.0 entry. */
  assert.equal(getEngineEntry('sector.telecom')?.engineVersion, '1.0.0');
  assert.equal(getEngineEntryV2('sector.telecom')?.engineVersion, '2.0.0');
});

test("execute '3.0' scores on the v3.0.0 ladders and reports its posture", () => {
  const response = run(BASE);
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  for (const [pillar, expected] of Object.entries({
    quality: 68.4, growth: 80.28, risk: 72.36, profitability: 79.2, capitalEfficiency: 90, valuation: 68.4,
  }) as const) {
    assert.ok(Math.abs((response.pillars?.[pillar] as number) - expected) < 1e-9, `${pillar}: ${response.pillars?.[pillar]} !== ${expected}`);
  }
  assert.equal(response.composite, 75.7);
  assert.equal(response.verdict, 'Buy');
  assert.equal(response.engineVersion, '3.0.0');
  assert.equal(response.verificationStatus, 'VERIFIED');
  assert.equal(response.provenance.calibrationProfile, 'telecommunications-calibration-3.0.0');
  assert.deepEqual(response.notApplicableFields, []);
  assert.deepEqual(response.omittedPillars, []);
  assert.ok(response.snapshotRef);
  assert.deepEqual(run(BASE), response, 'the same request must give the same response');
});

test("execute '3.0': TL-005 >= 5.5 caps the verdict at Watch (51-A), 5.49 does not", () => {
  const atThreshold = run({ ...BASE, 'TL-005': 5.5 });
  assert.equal(atThreshold.composite, 70.3);
  assert.equal(atThreshold.verdict, 'Watch');

  const justBelow = run({ ...BASE, 'TL-005': 5.49 });
  assert.equal(justBelow.composite, 73.3);
  assert.equal(justBelow.verdict, 'Buy');
});

test("execute '3.0': the leverage cap never raises a worse verdict", () => {
  // Band verdict would be Hold (51.8); the 51-A cap pulls it down to Watch.
  const response = run({
    'TL-001': 45, 'TL-002': 50, 'TL-003': 2, 'TL-004': 12, 'TL-005': 8.5, 'TL-006': 1, 'TL-008': 12,
  });
  assert.equal(response.composite, 51.8);
  assert.equal(response.verdict, 'Watch');
});

test('the v3 host emits an authoritative evidenceRef (GDS-09, Materials/Industrials/Energy/Utilities pattern)', () => {
  /* App-switch addition (2026-12-24): the governed Screen producer rejects members
   * without an evidenceRef (GDS-09), so the host now emits one inline. Scores,
   * pillars, caps and posture are unchanged — this test pins only the emission. */
  const response = run(BASE);
  assert.equal(typeof response.evidenceRef, 'string');
  assert.match(String(response.evidenceRef), /^ev_sector\.telecom_/);
  assert.equal(response.provenance.evidenceId, response.evidenceRef);
});

test("execute '3.0': a supplied TL-007 cannot move any pillar or the composite", () => {
  const without = run(BASE);
  assert.deepEqual(run({ ...BASE, 'TL-007': 999 }), without);
  assert.deepEqual(run({ ...BASE, 'TL-007': 0 }), without);
});

test("execute '3.0': missing required input fails closed", () => {
  const { 'TL-002': _omitted, ...missingTl002 } = BASE;
  const response = run(missingTl002);
  assert.equal(response.state, 'FAILED');
  assert.match(String(response.reason), /missing-or-invalid required field TL-002/);
});

test("listEngines '3.0' includes sector.telecom among the 12 v3.0.0 entries", () => {
  const list = adapter.listEngines('3.0');
  assert.equal(list.engines.length, 13);
  const telecom = list.engines.find((engine) => engine.engineId === 'sector.telecom');
  assert.ok(telecom);
  assert.equal(telecom.calibrationProfile, 'telecommunications-calibration-3.0.0');
});

test('no silent fallback: 1.0 and 2.0 routes still answer from their own generations', () => {
  const legacy = {
    'TL-001': 72, 'TL-002': 4500, 'TL-003': 15.2, 'TL-004': 38, 'TL-005': 2, 'TL-006': 12, 'TL-007': 28, 'TL-008': 4.2,
  };
  const v1 = adapter.execute({ apiVersion: '1.0', engineId: 'sector.telecom', requestId: 'tl-v1', inputs: legacy });
  assert.equal(v1.state, 'COMPLETED', String(v1.reason));
  assert.equal(v1.engineVersion, '1.0.0');
  const v2 = adapter.execute({ apiVersion: '2.0', engineId: 'sector.telecom', requestId: 'tl-v2', inputs: legacy });
  assert.equal(v2.state, 'COMPLETED', String(v2.reason));
  assert.equal(v2.engineVersion, '2.0.0');
});
