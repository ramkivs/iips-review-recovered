/**
 * `G-3.Utilities` — the opt-in `apiVersion '3.0'` route for `sector.utilities` (IES-012 v3.0.0).
 *
 * Verifies, through the governed adapter:
 *   - registry posture: `VERIFIED` under VR utilities-2026-12-22 with LIMITATIONS carried
 *     in the frozenBaseline, not certified, live-qualifiable and routable (live+routing flip §16.692);
 *   - the frozen reference subject (regulated-electric) scores 75.4 Buy with the standard
 *     pillar keys;
 *   - the v3 host emits an authoritative evidenceRef (GDS-09), mirroring the Materials,
 *     Industrials and Energy v3 hosts, so the governed Screen producer accepts a v3 member;
 *   - missing inputs fail closed (selector-closed 5-enum, no neutral default);
 *   - no silent fallback: the `1.0` route still answers from its own generation.
 *
 * Every input below is the frozen v1.1 Replay Baseline reference construction
 * (test construction, not issuer data).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, type EngineApiRequest } from '../../src/integration/EngineApiAdapter';
import { getEngineEntry, getEngineEntryByVersion, getEngineEntryV2, getEngineEntryV3 } from '../../src/integration/EngineRegistry';

const adapter = new EngineApiAdapter();

/** Frozen v1.1 Replay Baseline input for sector.utilities (regulated-electric). */
const UTILITIES: Record<string, unknown> = {
  id: 'UT-001',
  segment: 'regulated-electric',
  regulatoryPosture: 'constructive',
  rateBaseGrowth: 7,
  allowedRoe: 10,
  ffoDebt: 18,
  omEfficiency: 18,
  demandGrowth: 2,
  saidi: 90,
  transitionCapexIntensity: 30,
  ebitdaMargin: 42,
  revenueGrowth: 4,
  debtEbitda: 3.5,
  peRatio: 18,
  roe: 11,
};

type Response = ReturnType<EngineApiAdapter['execute']>;

const run = (inputs: Record<string, unknown>, top: Partial<EngineApiRequest> = {}): Response =>
  adapter.execute({ apiVersion: '3.0', engineId: 'sector.utilities', requestId: 'ut-v3', inputs, ...top });

const pillarsOf = (response: Response): Record<string, number | null> => {
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  return response.pillars as Record<string, number | null>;
};

test('registry: sector.utilities v3.0.0 is VERIFIED with limitations carried, live-qualified and routable (SS16.692)', () => {
  const entry = getEngineEntryV3('sector.utilities');
  assert.ok(entry);
  assert.equal(entry.ies, 'IES-012');
  assert.equal(entry.calibrationProfile, 'utilities-calibration-3.0.0');
  assert.equal(entry.verificationStatus, 'VERIFIED');
  assert.match(entry.frozenBaseline, /VERIFIED WITH LIMITATIONS \(VR utilities-2026-12-22\)/);
  assert.equal(entry.verificationGate, 'PA-W11-VER-01');
  assert.equal(entry.liveQualificationAllowed, true);
  assert.equal(entry.routingEligible, true);
  assert.deepEqual([...entry.capabilities], ['metrics', 'scoring', 'calibration']);
  assert.equal(getEngineEntryByVersion('sector.utilities', '3.0.0'), entry);
  /* The earlier generations are untouched by the enrolment. */
  assert.equal(getEngineEntry('sector.utilities')?.engineVersion, '1.0.0');
  assert.equal(getEngineEntryV2('sector.utilities')?.engineVersion, '2.0.0');
});

test("execute '3.0' scores the frozen reference subject on the v3 ladders and reports its posture", () => {
  const response = run(UTILITIES);
  assert.deepEqual(pillarsOf(response), {
    quality: 79.5, growth: 75, risk: 75, profitability: 75, capitalEfficiency: 75, valuation: 55,
  });
  assert.equal(response.composite, 75.4);
  assert.equal(response.verdict, 'Buy');
  assert.equal(response.engineVersion, '3.0.0');
  assert.equal(response.verificationStatus, 'VERIFIED');
  assert.equal(response.provenance.calibrationProfile, 'utilities-calibration-3.0.0');
  assert.deepEqual(response.notApplicableFields, []);
  assert.deepEqual(response.omittedPillars, []);
  assert.ok(response.snapshotRef);
  assert.deepEqual(run(UTILITIES), response, 'the same request must give the same response');
});

test('the v3 host emits an authoritative evidenceRef (GDS-09, Materials/Industrials/Energy pattern)', () => {
  const response = run(UTILITIES);
  assert.equal(typeof response.evidenceRef, 'string');
  assert.match(String(response.evidenceRef), /^ev_sector\.utilities_/);
  assert.equal(response.provenance.evidenceId, response.evidenceRef);
});

test('missing inputs fail closed — no neutral default', () => {
  const response = run({});
  assert.equal(response.state, 'FAILED');
  assert.match(String(response.reason), /selector-missing-or-invalid: utilities segment/);
  assert.equal(response.composite, undefined);
  assert.equal(response.engineVersion, '3.0.0', 'a refusal is attributed to v3, never answered by another generation');
});

test("the '1.0' route still answers from v1.0.0 (no silent swap)", () => {
  const response = adapter.execute({ apiVersion: '1.0', engineId: 'sector.utilities', requestId: 'ut-v1', inputs: UTILITIES });
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  assert.equal(response.engineVersion, '1.0.0');
});
