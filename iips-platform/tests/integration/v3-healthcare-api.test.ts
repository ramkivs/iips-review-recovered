/**
 * Wave 2 (Batch 5 finish) — healthcare v3.0.0 opt-in dispatch (IES-009).
 *
 * Verifies the `HealthcareEngineV3` wrap end to end through the governed adapter:
 *   - Registry posture: sector.healthcare is VERIFIED on PA-W11-VER-01 (VR
 *     healthcare-2026-12-21, VERIFIED WITH LIMITATIONS, HC-R1/HC-R2 bounds carried);
 *     the lean v3.0.0 certification (2026-12-24) promoted liveQualificationAllowed and
 *     routingEligible to true (flags only). Zero CERTIFIED.
 *   - execute apiVersion '3.0' on sector.healthcare: COMPLETED from the pinned
 *     HealthcareScoreEngineV3 + healthcare-calibration-3.0.0 pair, deterministic, five
 *     healthcare pillars, absent inputs renormalised NOT_APPLICABLE (revenue-quality from
 *     HC-012, clinical-quality from an ungoverned qualityFlag) — never a neutral default.
 *   - qualityFlag: 'FAIL' scores clinical-quality 0 (governed, NOT applicable); anything
 *     other than 'FAIL' that is present scores PASS (v1 HealthcareEngine parity).
 *   - Zero silent fallback: a non-finite metric fails FAILED with `invalid numeric field`
 *     (never a v1 answer); verdict is a pure read of the frozen v1.0.0 verdict bands with
 *     override flags NOT applied (SectorPlugin contract).
 *
 * `regulatoryFlag` / `pipelineFlag` are override inputs and are never read here.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, makeRegisteredEngineV3 } from '../../src/integration/EngineApiAdapter';
import { getEngineEntryV3, isRegisteredEngineV3 } from '../../src/integration/EngineRegistry';

const adapter = new EngineApiAdapter();

/** Inputs landing in declared bands of healthcare-calibration-3.0.0 (W11-DB batch-5 probe shape). */
const HC_FULL_INPUT: Record<string, unknown> = {
  'HC-001': 72,
  'HC-004': 18,
  'HC-007': 35,
  'HC-012': 65,
  qualityFlag: 'PASS',
};

test('W-R2 registry posture: sector.healthcare is VERIFIED under VR healthcare-2026-12-21, never routable or live-qualifiable', () => {
  const entry = getEngineEntryV3('sector.healthcare');
  assert.ok(entry, 'sector.healthcare must be registered in CERTIFIED_ENGINES_V3');
  assert.equal(entry.engineVersion, '3.0.0');
  assert.equal(entry.verificationStatus, 'VERIFIED', 'VR healthcare-2026-12-21 realises registry eligibility as VERIFIED');
  assert.equal(entry.verificationGate, 'PA-W11-VER-01');
  assert.match(entry.readinessCertificate, /VERIFIED WITH LIMITATIONS/);
  assert.match(entry.readinessCertificate, /HC-R1 bound 90/);
  assert.match(entry.readinessCertificate, /HC-R2 bound 25/);
  assert.match(entry.readinessCertificate, /verification-record-healthcare-2026-12-21\.json/);
  assert.equal(entry.liveQualificationAllowed, true, 'lean v3.0.0 certification (2026-12-24) promoted live qualification for IES-009');
  assert.equal(entry.routingEligible, true, 'lean certification promoted W-R5 routing for IES-009');
  assert.equal(isRegisteredEngineV3('sector.healthcare'), true);
  // The wrap itself: registered + factored, instantiable without factory-missing.
  assert.doesNotThrow(() => makeRegisteredEngineV3('sector.healthcare'));
});

test("execute '3.0' on sector.healthcare runs the v3 plugin end to end (agentV3 wrap)", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.healthcare',
    requestId: 'wave2-hc-v3-001',
    inputs: HC_FULL_INPUT,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(res.engineVersion, '3.0.0', 'the answer comes from v3.0.0, never a v1 substitute');
  assert.equal(
    res.verificationStatus,
    'VERIFIED',
    'the registry posture travels on the response — VR healthcare-2026-12-21 (VERIFIED is not CERTIFIED)',
  );
  assert.equal(res.provenance.engineVersion, '3.0.0');
  assert.equal(res.provenance.calibrationVersion, '3.0.0');
  assert.equal(res.provenance.calibrationProfile, 'healthcare-calibration-3.0.0');
  // Bands: HC-001 72 -> 75, HC-004 18 -> 75, HC-007 35 -> 75, HC-012 65 -> 70, PASS -> 90.
  // Weights .25/.20/.20/.20/.15 -> 18.75 + 14 + 15 + 18 + 11.25 = 77.0 exactly.
  assert.equal(res.composite, 77, 'composite is the weighted renormalisation over the five pillars');
  assert.equal(res.verdict, 'Buy', 'pure read of the frozen v1.0.0 verdict bands (70-80), no overrides');
  assert.ok(res.snapshotRef, 'a governed snapshot was recorded');
  const pillars = res.pillars as Record<string, number> | undefined;
  assert.ok(pillars, 'pillars travel on the v3 response');
  assert.deepEqual(pillars, {
    utilization: 75,
    'revenue-quality': 70,
    profitability: 75,
    'clinical-quality': 90,
    efficiency: 75,
  });
  assert.deepEqual(res.notApplicableFields, [], 'every banded input was supplied and qualityFlag is governed');
});

test("execute '3.0' on sector.healthcare is deterministic: identical request, identical governed output", () => {
  const request = {
    apiVersion: '3.0' as const,
    engineId: 'sector.healthcare',
    requestId: 'wave2-hc-v3-determinism',
    inputs: HC_FULL_INPUT,
  };
  const first = adapter.execute(request);
  const second = adapter.execute(request);
  assert.equal(first.state, 'COMPLETED');
  assert.equal(second.state, 'COMPLETED');
  assert.equal(first.composite, second.composite, 'same inputs must reproduce the same composite');
  assert.equal(first.verdict, second.verdict, 'same inputs must reproduce the same verdict');
  assert.deepEqual(first.pillars, second.pillars, 'same inputs must reproduce the same pillars');
});

test("execute '3.0' with absent HC-012 and qualityFlag scores NOT_APPLICABLE, never a neutral default", () => {
  const { 'HC-012': _hc012, qualityFlag: _qf, ...withoutRq } = HC_FULL_INPUT;
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.healthcare',
    requestId: 'wave2-hc-v3-na',
    inputs: withoutRq,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.deepEqual(
    res.notApplicableFields,
    ['revenue-quality', 'clinical-quality'],
    'absent HC-012 drops revenue-quality; absent qualityFlag means not-governed, so clinical-quality drops too',
  );
  const pillars = res.pillars as Record<string, number>;
  assert.equal(pillars['revenue-quality'], 0, 'an inapplicable pillar contributes zero, not a fabricated score');
  assert.equal(pillars['clinical-quality'], 0, 'an ungoverned quality flag is dropped, never scored as a pass');
  // Composite renormalises over the three applicable pillars: (75*.25 + 75*.20 + 75*.15) / .60 = 75.
  assert.equal(res.composite, 75, 'composite renormalises over applicable weights only');
});

test("execute '3.0' with qualityFlag 'FAIL' scores clinical-quality 0 — governed, not applicable", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.healthcare',
    requestId: 'wave2-hc-v3-qf-fail',
    inputs: { ...HC_FULL_INPUT, qualityFlag: 'FAIL' },
  });
  assert.equal(res.state, 'COMPLETED');
  const pillars = res.pillars as Record<string, number>;
  assert.equal(pillars['clinical-quality'], 0, "FAIL is a governed standing, not an absent input");
  assert.deepEqual(res.notApplicableFields, [], 'qualityFlag is present, so nothing is NA on this assessment');
  // 18.75 + 14 + 15 + 0 + 11.25 = 59 -> Hold (60 boundary is Accumulate; 59 is Hold).
  assert.equal(res.composite, 59);
  assert.equal(res.verdict, 'Hold', 'no override flags are applied on the v3 route (SectorPlugin contract)');
});

test('the v3 host emits an authoritative evidenceRef (GDS-09, same pattern as the other v3 hosts)', () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.healthcare',
    requestId: 'wave2-hc-v3-evidence',
    inputs: HC_FULL_INPUT,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(typeof res.evidenceRef, 'string');
  assert.match(String(res.evidenceRef), /^ev_sector\.healthcare_/);
  assert.equal(res.provenance.evidenceId, res.evidenceRef);
});

test("execute '3.0' rejects a non-finite metric with FAILED, not a v1 answer", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.healthcare',
    requestId: 'wave2-hc-v3-badmetric',
    inputs: { ...HC_FULL_INPUT, 'HC-004': 'high' },
  });
  assert.equal(res.state, 'FAILED');
  assert.match(String(res.reason), /invalid numeric field HC-004/);
  assert.equal(res.engineVersion, '3.0.0', 'even the failure is attributed to v3, never downgraded');
});
