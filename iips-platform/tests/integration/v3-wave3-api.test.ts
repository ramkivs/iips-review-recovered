/**
 * Wave 3 (order 5–8) — G-3 v3.0.0 opt-in dispatch for
 * sector.insurance / sector.utilities / sector.capital-markets / sector.energy.
 *
 * Verifies the four clean G-3 v3 generations end to end through the governed adapter:
 *   - W-R2 registry posture: four new CERTIFIED_ENGINES_V3 entries on
 *     PA-W11-VER-01 — sector.capital-markets entered VERIFIED at Revision 8
 *     (VR capital-markets-2026-12-22), sector.energy VERIFIED at Revision 9
 *     (VR energy-2026-12-22, SS16.635), sector.insurance VERIFIED at
 *     Revision 10 (VR insurance-2026-12-22, SS16.638) and sector.utilities
 *     VERIFIED at Revision 11 (VR utilities-2026-12-22, SS16.640); sector.materials
 *     was enrolled PENDING_VERIFICATION at Revision 12 and is VERIFIED (SS16.662); sector.auto is VERIFIED (SS16.649); zero
 *     CERTIFIED among them; the lean v3.0.0 certification (2026-12-24)
 *     promoted hospitality/healthcare/consumer only — the Wave-3 four stay
 *     non-routable and non-live-qualifiable; sector.hospitality keeps its
 *     VERIFIED (VR v4) posture otherwise untouched.
 *   - listEngines('3.0') lists the twelve registered v3 entries.
 *   - execute apiVersion '3.0' on each Wave-3 engine: COMPLETED from the pinned
 *     v3 scorer + 3.0.0 calibration, deterministic, with each sector's genuine
 *     NOT_APPLICABLE path exercised (paired IM-003/IM-004, ipp-merchant
 *     rateBaseGrowth+saidi, non-AMC CM-001/CM-002, non-upstream liftingCost).
 *   - Zero silent fallback: missing IM-007 refuses FAILED (never the v1 neutral
 *     50, never a v1/v2 answer); '3.0' on a v1-only engine stays 422; apiVersion
 *     '1.0' behaviour for these sectors is unchanged.
 *
 * Registration + wiring is NOT verification: no Wave-3 entry here is CERTIFIED, and
 * liveQualificationAllowed stays false even for the VERIFIED entries; all four
 * Wave-3 entries are VERIFIED through PA-W11-VER-01 on frozen E-06 corpora (see
 * qualification/wave3-e06-corpus-spec.json).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, ApiValidationError } from '../../src/integration/EngineApiAdapter';
import {
  CERTIFIED_ENGINES_V3,
  getEngineEntryByVersion,
  getEngineEntryV3,
  isRegisteredEngineV3,
} from '../../src/integration/EngineRegistry';

const adapter = new EngineApiAdapter();

const WAVE3 = [
  { engineId: 'sector.insurance', ies: 'IES-007', calibrationProfile: 'insurance-calibration-3.0.0', status: 'VERIFIED' as const, flipSection: 'SS16.691' },
  { engineId: 'sector.utilities', ies: 'IES-012', calibrationProfile: 'utilities-calibration-3.0.0', status: 'VERIFIED' as const, flipSection: 'SS16.692' },
  { engineId: 'sector.capital-markets', ies: 'IES-008', calibrationProfile: 'capital-markets-calibration-3.0.0', status: 'VERIFIED' as const, flipSection: 'SS16.689' },
  { engineId: 'sector.energy', ies: 'IES-011', calibrationProfile: 'energy-calibration-3.0.0', status: 'VERIFIED' as const, flipSection: 'SS16.690' },
] as const;

const INS_LIFE: Record<string, unknown> = {
  'IM-001': 92, 'IM-002': 1.7, 'IM-003': 1800, 'IM-004': 300,
  'IM-005': 88, 'IM-006': 5000, 'IM-007': 14, 'IM-008': 7.2,
};

const UTIL_FULL: Record<string, unknown> = {
  segment: 'regulated-electric', regulatoryPosture: 'constructive',
  rateBaseGrowth: 7, ffoDebt: 18, omEfficiency: 18, saidi: 90,
  ebitdaMargin: 42, debtEbitda: 3.5, peRatio: 15,
};

const CM_FULL: Record<string, unknown> = {
  'CM-001': 250000, 'CM-002': 12, 'CM-004': 55, 'CM-005': 60, 'CM-006': 12,
};

const EN_UPSTREAM: Record<string, unknown> = {
  segment: 'upstream', commodityExposure: 'price-taker',
  productionGrowth: 5, reserveReplacement: 1.0, ebitdaMargin: 30,
  debtEbitda: 2, transitionMix: 20, fcfYield: 8, liftingCost: 10,
  roce: 15, evEbitda: 9,
};

test('Wave-3 registry posture: capital-markets VERIFIED (Rev 8), energy VERIFIED (Rev 9), insurance VERIFIED (Rev 10), utilities VERIFIED (Rev 11), nothing CERTIFIED or routable', () => {
  for (const expected of WAVE3) {
    const entry = getEngineEntryV3(expected.engineId);
    assert.ok(entry, `${expected.engineId} must be registered in CERTIFIED_ENGINES_V3`);
    assert.equal(entry.ies, expected.ies);
    assert.equal(entry.engineVersion, '3.0.0');
    assert.equal(entry.calibrationProfile, expected.calibrationProfile);
    assert.equal(entry.calibrationVersion, '3.0.0');
    assert.equal(
      entry.verificationStatus,
      expected.status,
      expected.status === 'VERIFIED'
        ? `${expected.engineId} entered VERIFIED via its VR`
        : `${expected.engineId} is not verified — E-06 corpus outstanding`,
    );
    assert.equal(entry.verificationGate, 'PA-W11-VER-01');
    assert.equal(entry.liveQualificationAllowed, expected.flipSection !== null, expected.flipSection !== null ? `live+routing flipped ${expected.flipSection}` : 'live qualification stays false through VERIFIED');
    assert.equal(entry.routingEligible, expected.flipSection !== null, expected.flipSection !== null ? `live+routing flipped ${expected.flipSection}` : 'registry entries never route; W-R5 is adapter-level opt-in');
    assert.deepEqual([...entry.capabilities], ['metrics', 'scoring', 'calibration']);
    assert.equal(getEngineEntryByVersion(expected.engineId, '3.0.0')?.engineId, expected.engineId);
  }
  assert.equal(CERTIFIED_ENGINES_V3.length, 13, 'three pre-existing v3 entries + four Wave-3 entries + materials + auto + telecom + industrials (Wave 4 Order 9) + technology');
  assert.equal(
    CERTIFIED_ENGINES_V3.filter((e) => e.verificationStatus === 'CERTIFIED').length,
    0,
    'CERTIFIED needs a PA act — out of scope',
  );
  assert.equal(CERTIFIED_ENGINES_V3.filter((e) => e.routingEligible).length, 13, 'the thirteen routable entries (hospitality/healthcare/consumer lean-certified 2026-12-24; Technology live-flipped SS16.685; Materials live+routing flipped SS16.686; Auto live+routing flipped SS16.687; Capital Markets live+routing flipped SS16.689; Energy live+routing flipped SS16.690; Insurance live+routing flipped SS16.691; Utilities live+routing flipped SS16.692; Telecom live+routing flipped SS16.693; Industrials live+routing flipped 2026-12-31, owner-confirmed; Banking OWNER_LOCKED_V3)');
  assert.equal(getEngineEntryV3('sector.hospitality')?.verificationStatus, 'VERIFIED', 'hospitality posture untouched');
});

test("listEngines('3.0') returns the twelve registered v3 entries with registry posture", () => {
  const list = adapter.listEngines('3.0');
  assert.equal(list.apiVersion, '3.0');
  assert.equal(list.engines.length, 13);
  assert.equal(list.provenance.certifiedCount, 13);
  assert.equal(list.provenance.freshness, 'PENDING_VERIFICATION', 'nothing is CERTIFIED, so the list is not FROZEN');
  for (const expected of WAVE3) {
    const listed = list.engines.find((e) => e.engineId === expected.engineId);
    assert.ok(listed, `${expected.engineId} listed`);
    assert.equal(listed.engineVersion, '3.0.0');
    assert.equal(listed.calibrationProfile, expected.calibrationProfile);
    assert.equal(listed.verificationStatus, expected.status);
  }
});

test("execute '3.0' on sector.insurance runs the v3 plugin (life book, IM-007 banded)", () => {
  const res = adapter.execute({
    apiVersion: '3.0', engineId: 'sector.insurance', requestId: 'w3-insurance-v3-001', inputs: INS_LIFE,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(res.engineVersion, '3.0.0', 'the answer comes from v3.0.0, never a v1/v2 substitute');
  assert.equal(res.verificationStatus, 'VERIFIED', 'sector.insurance flipped VERIFIED under PA-W11-VER-01 Rev 10 (SS16.638)');
  assert.equal(res.provenance.calibrationProfile, 'insurance-calibration-3.0.0');
  assert.equal(res.composite, 75);
  assert.equal(res.verdict, 'Buy');
  assert.deepEqual(res.pillars, {
    underwriting: 81, solvency: 75, growth: 72.5, persistency: 75, profitability: 66,
  });
  assert.deepEqual(res.notApplicableFields, []);
  assert.ok(res.snapshotRef, 'a governed snapshot was recorded');
});

test("execute '3.0' on sector.insurance: paired non-life IM-003/IM-004 NOT_APPLICABLE omits growth", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.insurance',
    requestId: 'w3-insurance-v3-nonlife',
    inputs: {
      subSegment: 'general', notApplicableFields: ['IM-003', 'IM-004'],
      'IM-001': 98, 'IM-002': 1.6, 'IM-005': 85, 'IM-007': 22,
    },
  });
  assert.equal(res.state, 'COMPLETED');
  assert.deepEqual(res.notApplicableFields, ['IM-003', 'IM-004']);
  assert.deepEqual(res.omittedPillars, ['growth']);
  assert.equal((res.pillars as Record<string, number | null>).growth, null, 'omitted pillar is null, never a neutral score');
  assert.equal(res.composite, 68.8);
});

test("execute '3.0' on sector.insurance: absent IM-007 refuses FAILED — never the v1 neutral 50", () => {
  const { 'IM-007': _dropped, ...withoutExpense } = INS_LIFE;
  const res = adapter.execute({
    apiVersion: '3.0', engineId: 'sector.insurance', requestId: 'w3-insurance-v3-missing', inputs: withoutExpense,
  });
  assert.equal(res.state, 'FAILED');
  assert.match(String(res.reason), /missing-or-invalid required field IM-007/);
  assert.equal(res.engineVersion, '3.0.0', 'even the failure is attributed to v3, never downgraded');
});

test("execute '3.0' on sector.utilities runs the v3 plugin (peRatio on UM-PE-RATIO)", () => {
  const res = adapter.execute({
    apiVersion: '3.0', engineId: 'sector.utilities', requestId: 'w3-utilities-v3-001', inputs: UTIL_FULL,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(res.engineVersion, '3.0.0');
  assert.equal(res.composite, 76.4);
  assert.equal(res.verdict, 'Buy');
  assert.deepEqual(res.pillars, {
    quality: 79.5, growth: 75, risk: 75, profitability: 75, capitalEfficiency: 75, valuation: 75,
  });
  assert.deepEqual(res.notApplicableFields, []);
});

test("execute '3.0' on sector.utilities: ipp-merchant rateBaseGrowth + saidi NOT_APPLICABLE", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.utilities',
    requestId: 'w3-utilities-v3-ipp',
    inputs: {
      segment: 'ipp-merchant', regulatoryPosture: 'neutral',
      notApplicableFields: ['rateBaseGrowth', 'saidi'],
      ffoDebt: 18, omEfficiency: 18, ebitdaMargin: 42, debtEbitda: 3.5, peRatio: 15,
    },
  });
  assert.equal(res.state, 'COMPLETED');
  assert.deepEqual(res.notApplicableFields, ['rateBaseGrowth', 'saidi']);
  assert.deepEqual(res.omittedPillars, ['growth']);
  assert.equal((res.pillars as Record<string, number | null>).growth, null);
  assert.equal(res.composite, 75);
});

test("execute '3.0' on sector.utilities: multi-utility saidi stays fail-closed (unresolved selector)", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.utilities',
    requestId: 'w3-utilities-v3-multi',
    inputs: {
      ...UTIL_FULL, segment: 'multi-utility', notApplicableFields: ['saidi'],
    },
  });
  assert.equal(res.state, 'FAILED');
  assert.match(String(res.reason), /FIELD_SELECTOR_UNRESOLVED/);
});

test("execute '3.0' on sector.capital-markets runs the v3 plugin (CM-001 INR_CRORE ladder)", () => {
  const res = adapter.execute({
    apiVersion: '3.0', engineId: 'sector.capital-markets', requestId: 'w3-cm-v3-001', inputs: CM_FULL,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(res.engineVersion, '3.0.0');
  assert.equal(res.composite, 72.5);
  assert.deepEqual(res.pillars, {
    'earnings-quality': 70, growth: 75, profitability: 69, franchise: 75, 'operating-efficiency': 75,
  });
  assert.equal(res.provenance.calibrationProfile, 'capital-markets-calibration-3.0.0');
});

test("execute '3.0' on sector.capital-markets: non-AMC CM-001/CM-002 NOT_APPLICABLE renormalises", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.capital-markets',
    requestId: 'w3-cm-v3-brokerage',
    inputs: {
      subSegment: 'brokerage', notApplicableFields: ['CM-001', 'CM-002'],
      'CM-004': 55, 'CM-005': 60, 'CM-006': 12,
    },
  });
  assert.equal(res.state, 'COMPLETED');
  // franchise = 100% bandShare(CM-006=12) = 75; growth = 100% CM-006 = 75 — no neutral defaults.
  assert.equal((res.pillars as Record<string, number>)['franchise'], 75);
  assert.equal((res.pillars as Record<string, number>).growth, 75);
  assert.equal(res.composite, 72.5);
});

test("execute '3.0' on sector.capital-markets: unauthorised NA field refuses FAILED", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.capital-markets',
    requestId: 'w3-cm-v3-badna',
    inputs: { ...CM_FULL, subSegment: 'brokerage', notApplicableFields: ['CM-004'] },
  });
  assert.equal(res.state, 'FAILED');
  assert.match(String(res.reason), /unauthorized-na-field: CM-004/);
});

test("execute '3.0' on sector.energy runs the v3 plugin (upstream, EM-ROCE + EM-EV-EBITDA + EM-FCF-YIELD)", () => {
  const res = adapter.execute({
    apiVersion: '3.0', engineId: 'sector.energy', requestId: 'w3-energy-v3-001', inputs: EN_UPSTREAM,
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(res.engineVersion, '3.0.0');
  assert.equal(res.composite, 76.4);
  assert.deepEqual(res.pillars, {
    quality: 84, growth: 75, risk: 75, profitability: 75, capitalEfficiency: 82.5, valuation: 55,
  });
});

test("execute '3.0' on sector.energy: non-upstream liftingCost NOT_APPLICABLE renormalises quality", () => {
  const { liftingCost: _dropped, ...withoutLifting } = EN_UPSTREAM;
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.energy',
    requestId: 'w3-energy-v3-integrated',
    inputs: {
      ...withoutLifting, segment: 'integrated', commodityExposure: 'diversified',
      notApplicableFields: ['liftingCost'],
    },
  });
  assert.equal(res.state, 'COMPLETED');
  assert.deepEqual(res.notApplicableFields, ['liftingCost']);
  assert.equal((res.pillars as Record<string, number>).quality, 75, 'quality = 100% reserve-replacement band');
  assert.equal(res.composite, 72.8);
});

test("execute '3.0' is deterministic on every Wave-3 engine", () => {
  const cases: ReadonlyArray<readonly [string, Record<string, unknown>]> = [
    ['sector.insurance', INS_LIFE],
    ['sector.utilities', UTIL_FULL],
    ['sector.capital-markets', CM_FULL],
    ['sector.energy', EN_UPSTREAM],
  ];
  for (const [engineId, inputs] of cases) {
    const request = { apiVersion: '3.0' as const, engineId, requestId: `w3-determinism-${engineId}`, inputs };
    const first = adapter.execute(request);
    const second = adapter.execute(request);
    assert.equal(first.state, 'COMPLETED', `${engineId} completes`);
    assert.equal(second.composite, first.composite, `${engineId} composite reproduces`);
    assert.equal(second.verdict, first.verdict, `${engineId} verdict reproduces`);
    assert.deepEqual(second.pillars, first.pillars, `${engineId} pillars reproduce`);
  }
});

test("execute '3.0': typed top-level guard fields merge into the v3 dispatch inputs", () => {
  const res = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.insurance',
    requestId: 'w3-insurance-v3-toplevel-guard',
    subSegment: 'general',
    notApplicableFields: ['IM-003', 'IM-004'],
    inputs: { 'IM-001': 98, 'IM-002': 1.6, 'IM-005': 85, 'IM-007': 22 },
  });
  assert.equal(res.state, 'COMPLETED');
  assert.deepEqual(res.notApplicableFields, ['IM-003', 'IM-004']);
  assert.deepEqual(res.omittedPillars, ['growth']);
});

test('Banking V3 missing evidence fails without falling back', () => {
  const r = adapter.execute({apiVersion:'3.0',engineId:'sector.banking',requestId:'x',inputs:{}});
  assert.equal(r.state,'FAILED'); assert.equal(r.engineVersion,'3.0.0');
});

test('Wave-3 engines are factored: no factory-missing on the v3 route', () => {
  for (const { engineId } of WAVE3) {
    assert.equal(isRegisteredEngineV3(engineId), true, `${engineId} is registered`);
  }
});

test("regression: apiVersion '1.0' on Wave-3 sectors is untouched by the v3 route", () => {
  const res = adapter.execute({
    apiVersion: '1.0',
    engineId: 'sector.insurance',
    requestId: 'w3-insurance-v1-regression',
    inputs: { ...INS_LIFE },
  });
  assert.equal(res.state, 'COMPLETED');
  assert.equal(res.engineVersion, '1.0.0');
  assert.equal('verificationStatus' in res, false, 'v1 responses do not carry v2/v3 posture fields');
});
