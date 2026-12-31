/**
 * `G-3.Auto` — the opt-in `apiVersion '3.0'` route for `sector.auto` (IES-017 v3.0.0).
 *
 * Verifies, through the governed adapter:
 *   - registry posture: VERIFIED (VR auto-2026-12-23), live-qualifiable and routable (live+routing flip §16.687);
 *   - `PA-W11-SCORE-09`: profitability is the `AU-004` band, a supplied `AU-007` has no effect, the
 *     segment is required, and a supplier omits valuation;
 *   - a missing field is refused, never renormalised, and never answered by another generation.
 *
 * Every input below is a test construction, not issuer data.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, type EngineApiRequest } from '../../src/integration/EngineApiAdapter';
import { getEngineEntry, getEngineEntryByVersion, getEngineEntryV2, getEngineEntryV3 } from '../../src/integration/EngineRegistry';

const adapter = new EngineApiAdapter();

/** Bands: 71.6, 90, 60, 60, 40, 60, 75. */
const OEM: Record<string, unknown> = {
  subSegment: 'oem',
  'AU-001': 120_000, 'AU-002': 90, 'AU-003': 12, 'AU-004': 12, 'AU-005': 10, 'AU-006': 6, 'AU-008': 1.7,
};
const { 'AU-001': _volume, subSegment: _oem, ...COMMON } = OEM;
const SUPPLIER = { ...COMMON, subSegment: 'supplier', notApplicableFields: ['AU-001'] };

type Response = ReturnType<EngineApiAdapter['execute']>;

const run = (inputs: Record<string, unknown>, top: Partial<EngineApiRequest> = {}): Response =>
  adapter.execute({ apiVersion: '3.0', engineId: 'sector.auto', requestId: 'au-v3', inputs, ...top });

function assertRefused(response: Response, reason: RegExp, label = ''): void {
  assert.equal(response.state, 'FAILED', label);
  assert.match(String(response.reason), reason, label);
  assert.equal(response.composite, undefined, label);
  assert.equal(response.engineVersion, '3.0.0', 'a refusal is attributed to v3, never answered by another generation');
}

test('registry: sector.auto v3.0.0 is VERIFIED, live-qualified and routable (SS16.687)', () => {
  const entry = getEngineEntryV3('sector.auto');
  assert.ok(entry);
  assert.equal(entry.ies, 'IES-017');
  assert.equal(entry.calibrationProfile, 'automobile-calibration-3.0.0');
  assert.equal(entry.verificationStatus, 'VERIFIED');
  assert.match(entry.readinessCertificate, /carmakers only/);
  assert.equal(entry.verificationGate, 'PA-W11-VER-01');
  assert.equal(entry.liveQualificationAllowed, true);
  assert.equal(entry.routingEligible, true);
  assert.equal(getEngineEntryByVersion('sector.auto', '3.0.0'), entry);
  assert.equal(getEngineEntry('sector.auto')?.engineVersion, '1.0.0');
  assert.equal(getEngineEntryV2('sector.auto')?.engineVersion, '2.0.0');
});

test('the v3 host emits an authoritative evidenceRef (GDS-09, same pattern as the other v3 hosts)', () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.auto',
    requestId: 'au-v3-evidence',
    inputs: OEM,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(typeof res.evidenceRef, 'string');
  assert.match(String(res.evidenceRef), /^ev_sector\.auto_/);
  assert.equal(res.provenance.evidenceId, res.evidenceRef);
});

test("execute '3.0' scores an OEM and reports its posture", () => {
  const response = run(OEM);
  assert.equal(response.state, 'COMPLETED', String(response.reason));
  assert.deepEqual(response.pillars, {
    quality: 55.8, growth: 75, risk: 69, profitability: 60, capitalEfficiency: 60, valuation: 73.3,
  });
  assert.equal(response.composite, 64.9);
  assert.equal(response.verdict, 'Accumulate');
  assert.equal(response.engineVersion, '3.0.0');
  assert.equal(response.verificationStatus, 'VERIFIED');
  assert.equal(response.provenance.verificationStatus, 'VERIFIED');
  assert.equal(response.provenance.calibrationProfile, 'automobile-calibration-3.0.0');
  assert.deepEqual(response.notApplicableFields, []);
  assert.deepEqual(response.omittedPillars, []);
  assert.ok(response.snapshotRef);
  assert.deepEqual(run(OEM), response, 'the same request must give the same response');
});

test('a supplier omits valuation, and the declaration is visible in the response', () => {
  for (const response of [run(SUPPLIER), run(COMMON, { subSegment: 'supplier', notApplicableFields: ['AU-001'] })]) {
    assert.equal(response.state, 'COMPLETED', String(response.reason));
    assert.deepEqual(response.pillars, {
      quality: 40, growth: 75, risk: 69, profitability: 60, capitalEfficiency: 60, valuation: null,
    });
    assert.equal(response.composite, 60.1);
    assert.equal(response.verificationStatus, 'PENDING_VERIFICATION', 'the record covers carmakers only');
    assert.equal(response.provenance.verificationStatus, 'PENDING_VERIFICATION');
    assert.deepEqual(response.notApplicableFields, ['AU-001']);
    assert.deepEqual(response.omittedPillars, ['valuation']);
  }
});

test('PA-PH-A-18: a supplied AU-007 has no effect, whatever it is', () => {
  const without = run(OEM);
  for (const supplied of [1, 20, 3000, -3, 'many', null]) {
    assert.deepEqual(run({ ...OEM, 'AU-007': supplied }), without, `AU-007=${String(supplied)}`);
  }
});

test('every missing field is refused, AU-002 included', () => {
  for (const field of ['AU-001', 'AU-002', 'AU-003', 'AU-004', 'AU-005', 'AU-006', 'AU-008']) {
    const { [field]: _gone, ...rest } = OEM;
    assertRefused(run(rest), new RegExp(`missing-or-invalid required field ${field}`), field);
  }
});

test('a missing, unknown or contradictory segment is refused', () => {
  const { subSegment: _s, ...none } = OEM;
  assertRefused(run(none), /selector-missing/);
  assertRefused(run({ ...OEM, subSegment: 'tier-1' }), /unresolved auto subSegment/);
  assertRefused(run({ ...OEM, segment: 'supplier' }), /classification-contradiction/);
});

test("the '1.0' and '2.0' routes still answer from their own generations", () => {
  const { subSegment: _s, ...v1Inputs } = OEM;
  const v1 = adapter.execute({ apiVersion: '1.0', engineId: 'sector.auto', requestId: 'au-v1', inputs: { ...v1Inputs, 'AU-007': 2 } });
  assert.equal(v1.state, 'COMPLETED', String(v1.reason));
  assert.equal(v1.engineVersion, '1.0.0');
  const v2 = adapter.execute({ apiVersion: '2.0', engineId: 'sector.auto', requestId: 'au-v2', inputs: { ...OEM, 'AU-007': 2 }, subSegment: 'oem' });
  assert.equal(v2.state, 'COMPLETED', String(v2.reason));
  assert.equal(v2.engineVersion, '2.0.0');
});
