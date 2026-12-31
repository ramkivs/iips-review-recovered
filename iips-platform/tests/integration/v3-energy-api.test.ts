/**
 * `G-3.Energy` — the opt-in `apiVersion '3.0'` route for `sector.energy` (IES-011 v3.0.0).
 *
 * Verifies, through the governed adapter:
 *   - registry posture: `VERIFIED` under VR energy-2026-12-22 with LIMITATIONS carried
 *     in the frozenBaseline (EN-R1 bound 5.3, LIM-V09-SINGLE-SIDED bound 1), not
 *     certified, live-qualifiable and routable (live+routing flip §16.690);
 *   - the frozen reference subject (integrated / diversified) scores 73.5 Buy with the
 *     standard quality/risk/growth pillar keys;
 *   - the v3 host emits an authoritative evidenceRef (GDS-09), mirroring the Materials
 *     and Industrials v3 hosts, so the governed Screen producer accepts a v3 member;
 *   - missing inputs fail closed (no neutral default);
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

/** Frozen v1.1 Replay Baseline input for sector.energy (integrated / diversified). */
const ENERGY: Record<string, unknown> = {
  id: 'EN-001',
  segment: 'integrated',
  commodityExposure: 'diversified',
  productionGrowth: 4,
  liftingCost: 30,
  reserveReplacement: 1.1,
  ebitdaMargin: 32,
  revenueGrowth: 6,
  debtEbitda: 2.0,
  roce: 14,
  transitionMix: 15,
  fcfYield: 7,
  evEbitda: 5,
};

type Response = ReturnType<EngineApiAdapter['execute']>;

const run = (inputs: Record<string, unknown>, top: Partial<EngineApiRequest> = {}): Response =>
  adapter.execute({ apiVersion: '3.0', engineId: 'sector.energy', requestId: 'en-v3', inputs, ...top });

const pillarsOf = (response: Response): Record<string, number | null> => {
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  return response.pillars as Record<string, number | null>;
};

test('registry: sector.energy v3.0.0 is VERIFIED with limitations carried, live-qualified and routable (SS16.690)', () => {
  const entry = getEngineEntryV3('sector.energy');
  assert.ok(entry);
  assert.equal(entry.ies, 'IES-011');
  assert.equal(entry.calibrationProfile, 'energy-calibration-3.0.0');
  assert.equal(entry.verificationStatus, 'VERIFIED');
  assert.match(entry.frozenBaseline, /VERIFIED WITH LIMITATIONS \(VR energy-2026-12-22\)/);
  assert.equal(entry.verificationGate, 'PA-W11-VER-01');
  assert.equal(entry.liveQualificationAllowed, true);
  assert.equal(entry.routingEligible, true);
  assert.deepEqual([...entry.capabilities], ['metrics', 'scoring', 'calibration']);
  assert.equal(getEngineEntryByVersion('sector.energy', '3.0.0'), entry);
  /* The earlier generations are untouched by the enrolment. */
  assert.equal(getEngineEntry('sector.energy')?.engineVersion, '1.0.0');
  assert.equal(getEngineEntryV2('sector.energy')?.engineVersion, '2.0.0');
});

test("execute '3.0' scores the frozen reference subject on the v3 ladders and reports its posture", () => {
  const response = run(ENERGY);
  assert.deepEqual(pillarsOf(response), {
    quality: 75, growth: 60, risk: 75, profitability: 75, capitalEfficiency: 82.5, valuation: 75,
  });
  assert.equal(response.composite, 73.5);
  assert.equal(response.verdict, 'Buy');
  assert.equal(response.engineVersion, '3.0.0');
  assert.equal(response.verificationStatus, 'VERIFIED');
  assert.equal(response.provenance.calibrationProfile, 'energy-calibration-3.0.0');
  assert.deepEqual(response.notApplicableFields, []);
  assert.deepEqual(response.omittedPillars, []);
  assert.ok(response.snapshotRef);
  assert.deepEqual(run(ENERGY), response, 'the same request must give the same response');
});

test('the v3 host emits an authoritative evidenceRef (GDS-09, Materials/Industrials pattern)', () => {
  const response = run(ENERGY);
  assert.equal(typeof response.evidenceRef, 'string');
  assert.match(String(response.evidenceRef), /^ev_sector\.energy_/);
  assert.equal(response.provenance.evidenceId, response.evidenceRef);
});

test('missing inputs fail closed — no neutral default', () => {
  const response = run({ segment: 'integrated' });
  assert.equal(response.state, 'FAILED');
  assert.match(String(response.reason), /missing required energy commodityExposure/);
  assert.equal(response.composite, undefined);
  assert.equal(response.engineVersion, '3.0.0', 'a refusal is attributed to v3, never answered by another generation');
});

test("the '1.0' route still answers from v1.0.0 (no silent swap)", () => {
  const response = adapter.execute({ apiVersion: '1.0', engineId: 'sector.energy', requestId: 'en-v1', inputs: ENERGY });
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  assert.equal(response.engineVersion, '1.0.0');
});
