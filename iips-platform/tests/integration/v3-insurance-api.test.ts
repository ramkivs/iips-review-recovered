/**
 * `G-3.Insurance` — the opt-in `apiVersion '3.0'` route for `sector.insurance` (IES-007 v3.0.0).
 *
 * Verifies, through the governed adapter:
 *   - registry posture: `VERIFIED` under VR insurance-2026-12-22 with LIMITATIONS carried,
 *     not certified, live-qualifiable and routable (live+routing flip §16.691);
 *   - the frozen reference subject scores 73.2 Buy with the NON-STANDARD insurance pillar
 *     set (underwriting/solvency/growth/persistency/profitability — no quality/risk keys;
 *     the app's governed CSIP axis mapping reads quality <- underwriting, risk <- solvency
 *     from the same live pillars);
 *   - the v3 host emits an authoritative evidenceRef (GDS-09), mirroring the other v3
 *     hosts, so the governed Screen producer accepts a v3 member;
 *   - missing inputs fail closed (IM-001 required, no neutral default);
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

/** Frozen v1.1 Replay Baseline input for sector.insurance (IM-00x codes). */
const INSURANCE: Record<string, unknown> = {
  'IM-001': 92, 'IM-002': 1.7, 'IM-003': 1800, 'IM-004': 300,
  'IM-005': 88, 'IM-006': 5000, 'IM-007': 16, 'IM-008': 7.2,
};

type Response = ReturnType<EngineApiAdapter['execute']>;

const run = (inputs: Record<string, unknown>, top: Partial<EngineApiRequest> = {}): Response =>
  adapter.execute({ apiVersion: '3.0', engineId: 'sector.insurance', requestId: 'im-v3', inputs, ...top });

const pillarsOf = (response: Response): Record<string, number | null> => {
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  return response.pillars as Record<string, number | null>;
};

test('registry: sector.insurance v3.0.0 is VERIFIED with limitations carried, live-qualified and routable (SS16.691)', () => {
  const entry = getEngineEntryV3('sector.insurance');
  assert.ok(entry);
  assert.equal(entry.ies, 'IES-007');
  assert.equal(entry.verificationStatus, 'VERIFIED');
  assert.match(entry.frozenBaseline ?? entry.readinessCertificate ?? '', /VR insurance-2026-12-22/);
  assert.equal(entry.liveQualificationAllowed, true);
  assert.equal(entry.routingEligible, true);
  assert.deepEqual([...entry.capabilities], ['metrics', 'scoring', 'calibration']);
  assert.equal(getEngineEntryByVersion('sector.insurance', '3.0.0'), entry);
  /* The earlier generations are untouched by the enrolment. */
  assert.equal(getEngineEntry('sector.insurance')?.engineVersion, '1.0.0');
  assert.equal(getEngineEntryV2('sector.insurance')?.engineVersion, '2.0.0');
});

test("execute '3.0' scores the frozen reference subject with the non-standard insurance pillars", () => {
  const response = run(INSURANCE);
  assert.deepEqual(pillarsOf(response), {
    underwriting: 75, solvency: 75, growth: 72.5, persistency: 75, profitability: 66,
  });
  assert.equal(response.composite, 73.2);
  assert.equal(response.verdict, 'Buy');
  assert.equal(response.engineVersion, '3.0.0');
  assert.equal(response.verificationStatus, 'VERIFIED');
  assert.deepEqual(response.notApplicableFields, []);
  assert.ok(response.snapshotRef);
  assert.deepEqual(run(INSURANCE), response, 'the same request must give the same response');
});

test('the v3 host emits an authoritative evidenceRef (GDS-09, same pattern as the other v3 hosts)', () => {
  const response = run(INSURANCE);
  assert.equal(typeof response.evidenceRef, 'string');
  assert.match(String(response.evidenceRef), /^ev_sector\.insurance_/);
  assert.equal(response.provenance.evidenceId, response.evidenceRef);
});

test('missing inputs fail closed — no neutral default', () => {
  const response = run({});
  assert.equal(response.state, 'FAILED');
  assert.match(String(response.reason), /missing-or-invalid required field IM-001/);
  assert.equal(response.composite, undefined);
  assert.equal(response.engineVersion, '3.0.0', 'a refusal is attributed to v3, never answered by another generation');
});

test("the '1.0' route still answers from v1.0.0 (no silent swap)", () => {
  const response = adapter.execute({ apiVersion: '1.0', engineId: 'sector.insurance', requestId: 'im-v1', inputs: INSURANCE });
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  assert.equal(response.engineVersion, '1.0.0');
});
