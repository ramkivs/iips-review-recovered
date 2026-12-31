/**
 * Wave 1B / W-R5 — v3.0.0 opt-in dispatch (sector.hospitality) test suite
 *
 * Verifies the first ENGINE_FACTORY_V3 route end to end through the governed adapter:
 *   - W-R2 registry posture: sector.hospitality VERIFIED (VR v4, LIM-RD02-HM010 carried),
 *     sector.consumer VERIFIED (VR v2), sector.healthcare VERIFIED (VR healthcare-2026-12-21);
 *     the lean v3.0.0 certification (2026-12-24) promoted those three to live-qualifiable and
 *     routable (flags only). Zero CERTIFIED; no v3 entry stays non-routable.
 *   - listEngines('3.0') lists the twelve registered v3 entries with registry posture.
 *   - execute apiVersion '3.0' on sector.hospitality: COMPLETED, engineVersion '3.0.0',
 *     verificationStatus VERIFIED, composite/pillars/verdict from HospitalityScoreEngineV3
 *     + hospitality-calibration-3.1.0, deterministic across runs.
 *   - Zero silent fallback: '3.0' never answers from v1 (422/DENIED/factory-missing/FAILED,
 *     never a quieter v1 result); '1.0' and '2.0' behaviour is unchanged.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, ApiValidationError, makeRegisteredEngineV3 } from '../../src/integration/EngineApiAdapter';
import {
  CERTIFIED_ENGINES_V3,
  getEngineEntryV3,
  isRegisteredEngineV3,
} from '../../src/integration/EngineRegistry';

const adapter = new EngineApiAdapter();

/** Mid-band inputs for hospitality-calibration-3.1.0 (every banded metric lands in a declared range). */
const FULL_INPUT: Record<string, unknown> = {
  businessModel: 'owned',
  occupancy: 75,
  adr: 6500,
  revpar: 6500,
  revparGrowth: 6,
  gopMargin: 30,
  ebitdaMargin: 20,
  feeMix: 8,
  debtEbitda: 2.5,
  roic: 12,
};

test('W-R2 posture: hospitality, consumer and healthcare VERIFIED and lean-certified; nothing CERTIFIED, zero entries non-routable', () => {
  const hospitality = getEngineEntryV3('sector.hospitality');
  assert.ok(hospitality, 'sector.hospitality must be registered in CERTIFIED_ENGINES_V3');
  assert.equal(hospitality.verificationStatus, 'VERIFIED', 'VR v4 registry eligibility is realised as VERIFIED');
  assert.match(hospitality.readinessCertificate, /VERIFIED WITH LIMITATIONS/, 'the bounded-RD-02 posture travels with the entry');
  assert.match(hospitality.readinessCertificate, /LIM-RD02-HM010/, 'the unexercised fee-mix band stays visible');
  assert.equal(hospitality.liveQualificationAllowed, true, 'lean v3.0.0 certification (2026-12-24) promoted live qualification for IES-010');
  assert.equal(hospitality.routingEligible, true, 'lean certification promoted W-R5 routing for IES-010');

  const consumer = getEngineEntryV3('sector.consumer');
  assert.ok(consumer, 'sector.consumer must be registered in CERTIFIED_ENGINES_V3');
  assert.equal(consumer.verificationStatus, 'VERIFIED', 'VR v2 registry eligibility is realised as VERIFIED');
  assert.match(consumer.readinessCertificate, /VERIFIED WITH LIMITATIONS/, 'the bounded-waiver posture travels with the entry');
  assert.match(consumer.readinessCertificate, /LIM-V08-COHORT/, 'the carried cohort limitation stays visible');
  assert.equal(consumer.liveQualificationAllowed, true, 'lean v3.0.0 certification (2026-12-24) promoted live qualification for IES-013');
  assert.equal(consumer.routingEligible, true, 'lean certification promoted W-R5 routing for IES-013');

  const healthcare = getEngineEntryV3('sector.healthcare');
  assert.ok(healthcare, 'sector.healthcare must remain registered');
  assert.equal(healthcare.verificationStatus, 'VERIFIED', 'VR healthcare-2026-12-21 registry eligibility is realised as VERIFIED');
  assert.match(healthcare.readinessCertificate, /VERIFIED WITH LIMITATIONS/, 'the HC-R1/HC-R2 bounded posture travels with the entry');
  assert.match(healthcare.readinessCertificate, /HC-R1 bound 90/, 'the clinical-standing bound stays visible');
  assert.match(healthcare.readinessCertificate, /HC-R2 bound 25/, 'the dataset-dependence bound stays visible');
  assert.equal(healthcare.liveQualificationAllowed, true, 'lean v3.0.0 certification (2026-12-24) promoted live qualification for IES-009');
  assert.equal(healthcare.routingEligible, true, 'lean certification promoted W-R5 routing for IES-009');

  assert.equal(CERTIFIED_ENGINES_V3.length, 13, 'three original v3 entries + four Wave-3 entries (order 5–8) + materials + auto + telecom + industrials (Wave 4 Order 9) + technology');
  assert.equal(CERTIFIED_ENGINES_V3.some((e) => e.verificationStatus === 'CERTIFIED'), false, 'CERTIFIED needs a PA act — out of scope');
  assert.equal(CERTIFIED_ENGINES_V3.filter((e) => e.routingEligible).length, 13, 'the thirteen routable entries (hospitality/healthcare/consumer lean-certified 2026-12-24; Technology live-flipped SS16.685; Materials live+routing flipped SS16.686; Auto live+routing flipped SS16.687; Capital Markets live+routing flipped SS16.689; Energy live+routing flipped SS16.690; Insurance live+routing flipped SS16.691; Utilities live+routing flipped SS16.692; Telecom live+routing flipped SS16.693; Industrials live+routing flipped SS16.694; Banking OWNER_LOCKED_V3); every entry routable');
});

test("listEngines('3.0') returns the twelve registered v3 entries with registry posture", () => {
  const list = adapter.listEngines('3.0');
  assert.equal(list.apiVersion, '3.0');
  assert.equal(list.engines.length, 13);
  const hospitality = list.engines.find((e) => e.engineId === 'sector.hospitality');
  assert.ok(hospitality);
  assert.equal(hospitality.engineVersion, '3.0.0');
  assert.equal(hospitality.calibrationVersion, '3.1.0');
  assert.equal(hospitality.verificationStatus, 'VERIFIED');
  const consumer = list.engines.find((e) => e.engineId === 'sector.consumer');
  assert.equal(consumer?.verificationStatus, 'VERIFIED');
  assert.equal(list.provenance.certifiedCount, 13);
  assert.equal(list.provenance.freshness, 'PENDING_VERIFICATION', 'nothing is CERTIFIED, so the list is not FROZEN');
});

test("execute apiVersion '3.0' on sector.hospitality runs the v3 plugin end to end", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.hospitality',
    requestId: 'w1b-hospitality-v3-001',
    inputs: FULL_INPUT,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(res.engineVersion, '3.0.0', 'the answer comes from v3.0.0, never a v1 substitute');
  assert.equal(res.verificationStatus, 'VERIFIED');
  assert.equal(res.provenance.engineVersion, '3.0.0');
  assert.equal(res.provenance.calibrationVersion, '3.1.0');
  assert.equal(res.provenance.calibrationProfile, 'hospitality-calibration-3.1.0');
  assert.equal(typeof res.composite, 'number');
  assert.ok(Number.isFinite(res.composite as number), 'composite must be a finite number');
  assert.ok((res.composite as number) >= 0 && (res.composite as number) <= 100, 'composite is a 0–100 band score');
  assert.equal(typeof res.verdict, 'string');
  assert.ok(res.snapshotRef, 'a governed snapshot was recorded');
  const pillars = res.pillars as Record<string, number> | undefined;
  assert.ok(pillars, 'pillars travel on the v3 response');
  assert.deepEqual(
    Object.keys(pillars).sort(),
    ['capitalRisk', 'demandRevpar', 'earningsQuality', 'growth', 'occupancy', 'profitability'],
    'the six v3 hospitality pillars are present',
  );
  for (const value of Object.values(pillars)) assert.equal(typeof value, 'number');
  assert.deepEqual(res.notApplicableFields, [], 'every banded input was supplied');
});

test('the v3 host emits an authoritative evidenceRef (GDS-09, same pattern as the other v3 hosts)', () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.hospitality',
    requestId: 'wave1b-hosp-v3-evidence',
    inputs: FULL_INPUT,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(typeof res.evidenceRef, 'string');
  assert.match(String(res.evidenceRef), /^ev_sector\.hospitality_/);
  assert.equal(res.provenance.evidenceId, res.evidenceRef);
});

test("execute '3.0' is deterministic: identical request, identical governed output", () => {
  const request = {
    apiVersion: '3.0' as const,
    engineId: 'sector.hospitality',
    requestId: 'w1b-hospitality-v3-determinism',
    inputs: FULL_INPUT,
  };
  const first = adapter.execute(request);
  const second = adapter.execute(request);
  assert.equal(first.state, 'COMPLETED');
  assert.equal(second.state, 'COMPLETED');
  assert.equal(first.composite, second.composite, 'same inputs must reproduce the same composite');
  assert.equal(first.verdict, second.verdict, 'same inputs must reproduce the same verdict');
  assert.deepEqual(first.pillars, second.pillars, 'same inputs must reproduce the same pillars');
});

test("execute '3.0' with missing metrics scores NOT_APPLICABLE, never a neutral default", () => {
  const { roic: _roic, debtEbitda: _debt, ...withoutCapitalRisk } = FULL_INPUT;
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.hospitality',
    requestId: 'w1b-hospitality-v3-na',
    inputs: withoutCapitalRisk,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.deepEqual(res.notApplicableFields, ['capital-risk'], 'absent leverage + ROIC make the pillar inapplicable');
  const pillars = res.pillars as Record<string, number>;
  assert.equal(pillars.capitalRisk, 0, 'an inapplicable pillar contributes zero, not a fabricated score');
});

test("execute '3.0' rejects a businessModel outside the calibration with FAILED, not a v1 answer", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.hospitality',
    requestId: 'w1b-hospitality-v3-badmodel',
    inputs: { ...FULL_INPUT, businessModel: 'timeshare' },
  });
  assert.equal(res.state, 'FAILED');
  assert.match(String(res.reason), /invalid businessModel/);
  assert.equal(res.engineVersion, '3.0.0', 'even the failure is attributed to v3, never downgraded');
});

test('Banking V3 without evidence fails rather than falling back to V1', () => {
  const r = adapter.execute({ apiVersion:'3.0', engineId:'sector.banking', requestId:'x', inputs:{} });
  assert.equal(r.state,'FAILED'); assert.equal(r.engineVersion,'3.0.0');
});

test("execute '3.0' on an unknown engine is DENIED with reason uncertified-capability", () => {
  const res = adapter.execute({ apiVersion: '3.0', engineId: 'sector.unknown', requestId: 'x', inputs: {} });
  assert.equal(res.state, 'DENIED');
  assert.equal(res.reason, 'uncertified-capability');
});

test('every registered v3 engine is factored — factory-missing is unreachable on the v3 route (zero fallback)', () => {
  /* Wave 2 finished the Batch 5 cohort: sector.healthcare is factored too
   * (v3-healthcare-api.test.ts); no registered engine may be factory-missing. */
  for (const { engineId } of CERTIFIED_ENGINES_V3) {
    assert.equal(isRegisteredEngineV3(engineId), true, `${engineId} is registered`);
    assert.doesNotThrow(
      () => makeRegisteredEngineV3(engineId),
      `${engineId} must have a v3 plugin — a registered engine failing factory-missing would be a governance defect`,
    );
  }
});

test("unsupported apiVersion values are 422 — the version gate closed around '3.0'", () => {
  for (const apiVersion of ['4.0', '3', '2.1']) {
    assert.throws(
      () => adapter.execute({ apiVersion, engineId: 'sector.hospitality', requestId: 'x', inputs: {} }),
      (e: unknown) => e instanceof ApiValidationError && e.status === 422 && /unsupported-api-version/.test(e.message),
      `apiVersion ${apiVersion} must be rejected`,
    );
  }
});

test("regression: apiVersion '1.0' on sector.hospitality is untouched by the v3 route", () => {
  const res = adapter.execute({
    apiVersion: '1.0',
    engineId: 'sector.hospitality',
    requestId: 'w1b-hospitality-v1-regression',
    inputs: FULL_INPUT,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(res.engineVersion, '1.0.0');
  assert.equal(res.provenance.engineVersion, '1.0.0');
  assert.equal('verificationStatus' in res, false, 'v1 responses do not carry v2/v3 posture fields');
});
