/**
 * Wave 1C — the deferred agentV3 wrap: sector.consumer v3.0.0 opt-in dispatch.
 *
 * Verifies the consumer wrap end to end through the governed adapter:
 *   - W-R2 registry posture: sector.consumer is VERIFIED under PA-W11-VER-01
 *     VR v2 (VERIFIED WITH LIMITATIONS, five LIM-* carried in the entry); the lean
 *     v3.0.0 certification (2026-12-24) promoted liveQualificationAllowed and
 *     routingEligible to true (flags only; zero CERTIFIED). The wrap itself moves nothing.
 *   - execute apiVersion '3.0' on sector.consumer: COMPLETED from the pinned
 *     ConsumerScoreEngineV3 + consumer-calibration-3.0.0 pair, deterministic,
 *     six consumer pillars, capital-efficiency NOT_APPLICABLE while fcfYield
 *     is absent (and scored through CM-010-fcf-yield when supplied, PA 032 /
 *     PA-PH-A-03 §9.1, 2026-12-24), absent inputs renormalised — never a
 *     neutral default.
 *   - Zero silent fallback: an unknown segment fails FAILED with
 *     `invalid segment` (never a v1 answer); sector.healthcare stays
 *     registered-but-unfactored (factory-missing) until its own wave.
 *
 * The registry entry was promoted by Wave 1C (VR v2); this file only proves
 * the wrap makes it dispatchable. `brandLoyalty` (PA 030 REJECT) is out of
 * the scored path and never read; `fcfYield` (PA 032, decided 2026-12-24)
 * scores through its own family when supplied.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, makeRegisteredEngineV3 } from '../../src/integration/EngineApiAdapter';
import { getEngineEntryV3, isRegisteredEngineV3 } from '../../src/integration/EngineRegistry';

const adapter = new EngineApiAdapter();

const CONSUMER_FULL_INPUT: Record<string, unknown> = {
  segment: 'staples',
  revenueGrowth: 12,
  priceContribution: 3.5,
  marginResilience: 60,
  ebitdaMargin: 18,
  debtEbitda: 1.5,
  peRatio: 42,
  roic: 14,
};

test('Wave 1C registry posture: sector.consumer VERIFIED (VR v2) with the carried limitations visible, never routable', () => {
  const entry = getEngineEntryV3('sector.consumer');
  assert.ok(entry, 'sector.consumer must be registered in CERTIFIED_ENGINES_V3');
  assert.equal(entry.engineVersion, '3.0.0');
  assert.equal(entry.verificationStatus, 'VERIFIED');
  assert.equal(entry.verificationGate, 'PA-W11-VER-01');
  assert.match(entry.freezeManifest, /VERIFIED \(VR v2\)/);
  assert.match(entry.readinessCertificate, /VERIFIED WITH LIMITATIONS/);
  assert.match(entry.readinessCertificate, /LIM-V08-COHORT/);
  assert.equal(entry.liveQualificationAllowed, true, 'lean v3.0.0 certification (2026-12-24) promoted live qualification for IES-013');
  assert.equal(entry.routingEligible, true, 'lean certification promoted W-R5 routing for IES-013');
  assert.equal(isRegisteredEngineV3('sector.consumer'), true);
  // The wrap itself: registered + factored, instantiable without factory-missing.
  assert.doesNotThrow(() => makeRegisteredEngineV3('sector.consumer'));
});

test("execute '3.0' on sector.consumer runs the v3 plugin end to end (agentV3 wrap)", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.consumer',
    requestId: 'w1c-consumer-v3-001',
    inputs: CONSUMER_FULL_INPUT,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(res.engineVersion, '3.0.0', 'the answer comes from v3.0.0, never a v1 substitute');
  assert.equal(res.verificationStatus, 'VERIFIED', 'the registry flip (VR v2) travels on the response');
  assert.equal(res.provenance.engineVersion, '3.0.0');
  assert.equal(res.provenance.calibrationVersion, '3.0.0');
  assert.equal(res.provenance.calibrationProfile, 'consumer-calibration-3.0.0');
  assert.ok(Number.isFinite(res.composite as number), 'composite must be a finite number');
  assert.ok((res.composite as number) >= 0 && (res.composite as number) <= 100, 'composite is a 0–100 band score');
  assert.equal(typeof res.verdict, 'string');
  assert.ok(res.snapshotRef, 'a governed snapshot was recorded');
  const pillars = res.pillars as Record<string, number> | undefined;
  assert.ok(pillars, 'pillars travel on the v3 response');
  assert.deepEqual(
    Object.keys(pillars).sort(),
    ['capitalEfficiency', 'growth', 'profitability', 'quality', 'risk', 'valuation'],
    'the six v3 consumer pillars are present',
  );
  for (const value of Object.values(pillars)) assert.equal(typeof value, 'number');
  assert.deepEqual(
    res.notApplicableFields,
    ['capital-efficiency'],
    'fcfYield is absent from this input, so capital-efficiency is NA; every other banded input was supplied',
  );
});

test("execute '3.0' scores a supplied fcfYield through CM-010-fcf-yield (PA 032, 2026-12-24)", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.consumer',
    requestId: 'w1c-consumer-v3-fcf',
    inputs: { ...CONSUMER_FULL_INPUT, fcfYield: 8 },
  });
  assert.equal(res.state, 'COMPLETED');
  assert.deepEqual(res.notApplicableFields, [], 'a supplied fcfYield leaves nothing NA');
  const pillars = res.pillars as Record<string, number>;
  assert.equal(pillars.capitalEfficiency, 90, '8% yield is >6 → 90 on CM-010-fcf-yield');
  const without = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.consumer',
    requestId: 'w1c-consumer-v3-fcf-absent',
    inputs: CONSUMER_FULL_INPUT,
  });
  assert.equal(without.state, 'COMPLETED');
  assert.notEqual(res.composite, without.composite, 'the 0.10 capitalEfficiency weight participates when supplied');
  const low = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.consumer',
    requestId: 'w1c-consumer-v3-fcf-low',
    inputs: { ...CONSUMER_FULL_INPUT, fcfYield: -2 },
  });
  assert.equal((low.pillars as Record<string, number>).capitalEfficiency, 40, 'a signed negative yield lands lowest');
});

test("execute '3.0' on sector.consumer is deterministic: identical request, identical governed output", () => {
  const request = {
    apiVersion: '3.0' as const,
    engineId: 'sector.consumer',
    requestId: 'w1c-consumer-v3-determinism',
    inputs: CONSUMER_FULL_INPUT,
  };
  const first = adapter.execute(request);
  const second = adapter.execute(request);
  assert.equal(first.state, 'COMPLETED');
  assert.equal(second.state, 'COMPLETED');
  assert.equal(first.composite, second.composite, 'same inputs must reproduce the same composite');
  assert.equal(first.verdict, second.verdict, 'same inputs must reproduce the same verdict');
  assert.deepEqual(first.pillars, second.pillars, 'same inputs must reproduce the same pillars');
});

test("execute '3.0' with a missing consumer metric scores NOT_APPLICABLE, never a neutral default", () => {
  const { peRatio: _pe, ...withoutValuation } = CONSUMER_FULL_INPUT;
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.consumer',
    requestId: 'w1c-consumer-v3-na',
    inputs: withoutValuation,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.deepEqual(
    res.notApplicableFields,
    ['capital-efficiency', 'valuation'],
    'absent peRatio makes valuation inapplicable; capital-efficiency is while fcfYield is absent',
  );
  const pillars = res.pillars as Record<string, number>;
  assert.equal(pillars.valuation, 0, 'an inapplicable pillar contributes zero, not a fabricated score');
});

test("execute '3.0' rejects a segment outside the calibration with FAILED, not a v1 answer", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.consumer',
    requestId: 'w1c-consumer-v3-badsegment',
    inputs: { ...CONSUMER_FULL_INPUT, segment: 'conglomerate' },
  });
  assert.equal(res.state, 'FAILED');
  assert.match(String(res.reason), /invalid segment/);
  assert.equal(res.engineVersion, '3.0.0', 'even the failure is attributed to v3, never downgraded');
});

test('the v3 host emits an authoritative evidenceRef (GDS-09, same pattern as the other v3 hosts)', () => {
  /* App-switch addition (2026-12-24): the governed Screen producer rejects members
   * without an evidenceRef (GDS-09), so the host now emits one inline. Scores,
   * NA renormalisation and posture are unchanged — this test pins only the emission. */
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.consumer',
    requestId: 'w1c-consumer-v3-evidence',
    inputs: CONSUMER_FULL_INPUT,
  });
  assert.equal(res.state, 'COMPLETED', String(res.reason));
  assert.equal(typeof res.evidenceRef, 'string');
  assert.match(String(res.evidenceRef), /^ev_sector\.consumer_/);
  assert.equal(res.provenance.evidenceId, res.evidenceRef);
});
