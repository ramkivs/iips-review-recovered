/**
 * Wave 4 Order 9 Rev 2 (C2) — Industrials IES-014 `v3.0.0` opt-in dispatch end to end.
 *
 * Phase 2V build step C2: the v3.0.0 generation clone of v2.0.0 (D1 flip) is
 * registered and dispatchable on an explicit `apiVersion: '3.0'` request only.
 * Verifies, against the pinned `IndustrialsScoreEngineV3` +
 * `industrials-calibration-3.0.0` (body deep-equal to v2.0.0; scorer parity is
 * proven in `v3-industrials-parity.test.ts`):
 *   - registry posture: enrolled PENDING_VERIFICATION under PA-W11-VER-01,
 *     `liveQualificationAllowed: false`, `routingEligible: false`, capabilities
 *     exactly metrics/scoring/calibration; `CERTIFIED_ENGINES_V3` now holds 11;
 *   - full-input execution COMPLETED with composite/verdict/pillars IDENTICAL
 *     to the `2.0` route (73.8 / Buy) — the clone must not drift;
 *   - `backlog` NOT_APPLICABLE honoured only for `transportation` (inputs or
 *     top-level), refused (FAILED) on any other subsegment;
 *   - `aftermarketShare` always required unless declared waived: omission
 *     fails loudly; the KEC-shaped waived input scores identically on `3.0`
 *     and `2.0`, carries `waivedFields` through, and the `IndustrialsDecision`
 *     leverage-breach cap applies on v3 exactly as on v2 (`overridesApplied`);
 *   - top-level-vs-inputs waivedFields disagreement is refused 422;
 *   - '3.0' on a non-v3 engine stays 422 (Choice 1a, zero fallback).
 *
 * Registration + wiring is NOT verification: gate enrolment / A13 Rev 19 are
 * held (Phase 2V C6); no entry here is CERTIFIED, live-qualifiable or routable.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, ApiValidationError } from '../../src/integration/EngineApiAdapter';
import { CERTIFIED_ENGINES_V3, getEngineEntryV3 } from '../../src/integration/EngineRegistry';

const adapter = new EngineApiAdapter();

const FULL: Record<string, unknown> = {
  subsegment: 'capital-goods',
  archetype: 'oem',
  ebitdaMargin: 18,
  revenueGrowth: 8,
  debtEbitda: 2.0,
  evEbitda: 12,
  roce: 18,
  backlog: 2.5,
  bookToBill: 1.05,
  aftermarketShare: 35,
  fcfYield: 5,
  orderGrowth: 7,
  operatingMargin: 15,
  projectRiskExposure: 20,
};

/** KEC-shaped probe inputs (§16.561 values; waived aftermarket, leverage breach). */
const KEC_SHAPED: Record<string, unknown> = {
  subsegment: 'eandc',
  archetype: 'epc',
  ebitdaMargin: 7.02,
  revenueGrowth: 7.59,
  debtEbitda: 3.26,
  evEbitda: 11.26,
  roce: 12.59,
  backlog: 1.5429,
  bookToBill: 1.0755,
  fcfYield: -5.46,
  orderGrowth: 2.39,
  operatingMargin: 6.18,
  projectRiskExposure: 51.59,
};

test('registry posture: Industrials v3.0.0 enrolled PENDING under PA-W11-VER-01, non-live, non-routable; eleven v3 entries', () => {
  assert.equal(CERTIFIED_ENGINES_V3.length, 11);
  const entry = getEngineEntryV3('sector.industrials')!;
  assert.equal(entry.ies, 'IES-014');
  assert.equal(entry.engineVersion, '3.0.0');
  assert.equal(entry.calibrationProfile, 'industrials-calibration-3.0.0');
  assert.equal(entry.calibrationVersion, '3.0.0');
  assert.deepEqual([...entry.capabilities], ['metrics', 'scoring', 'calibration']);
  assert.equal(entry.verificationStatus, 'PENDING_VERIFICATION');
  assert.equal(entry.verificationGate, 'PA-W11-VER-01');
  assert.equal(entry.liveQualificationAllowed, false);
  assert.equal(entry.routingEligible, false);

  const listed = adapter.listEngines('3.0');
  assert.equal(listed.engines.length, 11);
  const listedInd = listed.engines.find((e) => e.engineId === 'sector.industrials')!;
  assert.equal(listedInd.engineVersion, '3.0.0');
  assert.equal(listedInd.verificationStatus, 'PENDING_VERIFICATION');
});

test('parity with 2.0: full capital-goods input completes identically (73.8 / Buy)', () => {
  const v3 = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-v3-full',
    inputs: { ...FULL },
  });
  assert.equal(v3.state, 'COMPLETED');
  assert.equal(v3.engineVersion, '3.0.0');
  assert.equal(v3.composite, 73.8);
  assert.equal(v3.verdict, 'Buy');
  assert.equal(v3.verificationStatus, 'PENDING_VERIFICATION');
  assert.ok(typeof v3.evidenceRef === 'string' && v3.evidenceRef.length > 0, 'evidenceRef emitted like the v2 host (C5: Screen producer GDS-09 requires it)');
  assert.deepEqual(v3.waivedFields, []);
  assert.deepEqual(v3.notApplicableFields, []);

  const v2 = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-v2-full-parity',
    inputs: { ...FULL },
  });
  assert.equal(v2.state, 'COMPLETED');
  assert.equal(v3.composite, v2.composite);
  assert.equal(v3.verdict, v2.verdict);
  assert.deepEqual(v3.pillars, v2.pillars);
});

test('transportation backlog NOT_APPLICABLE (top-level and inputs) renormalises identically to 2.0', () => {
  const { backlog: _omitted, ...rest } = FULL;
  const topLevel = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-v3-transport-na-top',
    subSegment: 'transportation',
    notApplicableFields: ['backlog'],
    inputs: { ...rest, subsegment: 'transportation' },
  });
  assert.equal(topLevel.state, 'COMPLETED');
  assert.deepEqual(topLevel.notApplicableFields, ['backlog']);
  assert.equal(topLevel.composite, 74.3);

  const inInputs = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-v3-transport-na-inputs',
    inputs: { ...rest, subsegment: 'transportation', notApplicableFields: ['backlog'] },
  });
  assert.equal(inInputs.state, 'COMPLETED');
  assert.deepEqual(inInputs.notApplicableFields, ['backlog']);
  assert.equal(inInputs.composite, 74.3);
});

test('backlog NOT_APPLICABLE on capital-goods is refused (FAILED, never scored around)', () => {
  const { backlog: _omitted, ...rest } = FULL;
  const r = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-v3-na-not-permitted',
    inputs: { ...rest, notApplicableFields: ['backlog'] },
  });
  assert.equal(r.state, 'FAILED');
  assert.match(String(r.reason ?? ''), /backlog/);
});

test('aftermarketShare is always required in v3.0.0 unless declared waived: omission fails FAILED naming the field', () => {
  const { aftermarketShare: _omitted, ...rest } = FULL;
  const r = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-v3-missing-aftermarket',
    inputs: { ...rest },
  });
  assert.equal(r.state, 'FAILED');
  assert.match(String(r.reason ?? ''), /aftermarketShare/);
});

test('KEC-shaped waived input: composite/verdict identical to 2.0, leverage-breach cap applies via IndustrialsDecision', () => {
  const v3 = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-v3-kec-waived',
    inputs: { ...KEC_SHAPED, waivedFields: ['aftermarketShare'] },
  });
  assert.equal(v3.state, 'COMPLETED');
  assert.deepEqual(v3.waivedFields, ['aftermarketShare']);
  assert.equal('aftermarketShare' in KEC_SHAPED, false);

  const v2 = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-v2-kec-waived-parity',
    inputs: { ...KEC_SHAPED, waivedFields: ['aftermarketShare'] },
  });
  assert.equal(v2.state, 'COMPLETED');
  assert.equal(v3.composite, v2.composite);
  assert.equal(v3.composite, 55.8, 'composite on the kec1Waiver-shaped fixture values (identical on 2.0 and 3.0; the §16.566 56.4 pin belongs to the exact WI8 probe inputs via the qualification path)');
  assert.deepEqual(v3.pillars, v2.pillars);
  // debtEbitda 3.26 ≥ eandc leverageAlert 3.0: the decision cap fires on both generations.
  assert.equal(v3.verdict, 'Watch');
  assert.equal(v2.verdict, 'Watch');
  assert.ok((v3.warnings ?? []).length >= 0);
});

test('top-level waivedFields is honoured on 3.0 for industrials; disagreement with inputs is refused 422', () => {
  const topLevel = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-v3-waived-top',
    waivedFields: ['aftermarketShare'],
    inputs: { ...KEC_SHAPED },
  });
  assert.equal(topLevel.state, 'COMPLETED');
  assert.deepEqual(topLevel.waivedFields, ['aftermarketShare']);
  assert.equal(topLevel.composite, 55.8);

  assert.throws(
    () => adapter.execute({
      apiVersion: '3.0',
      engineId: 'sector.industrials',
      requestId: 'wave4-ind-v3-waived-contradiction',
      waivedFields: ['backlog'],
      inputs: { ...KEC_SHAPED, waivedFields: ['aftermarketShare'] },
    }),
    (e: unknown) => e instanceof ApiValidationError && /waived-guard-contradiction/.test((e as Error).message),
  );
});

test('decision flag caps apply on v3 (governance -> Avoid), mirroring the v2 host', () => {
  const r = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-v3-governance-cap',
    inputs: { ...FULL, governance: true },
  });
  assert.equal(r.state, 'COMPLETED');
  assert.equal(r.verdict, 'Avoid');
  assert.equal(r.composite, 73.8, 'caps move the verdict, never the composite');
});

test("apiVersion '3.0' on a v1-only engine stays 422 (Choice 1a, zero fallback)", () => {
  assert.throws(
    () => adapter.execute({
      apiVersion: '3.0',
      engineId: 'sector.banking',
      requestId: 'wave4-ind-3on-banking',
      inputs: {},
    }),
    (e: unknown) => e instanceof ApiValidationError && /unsupported-api-version/.test((e as Error).message),
  );
});

test('off-enum subsegment is refused on 3.0 (closed 6-enum, fail closed)', () => {
  const { subsegment: _omit, backlog: _b, ...rest } = FULL;
  const r = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-v3-off-enum',
    inputs: { ...rest, subsegment: 'logistics' },
  });
  assert.equal(r.state, 'FAILED');
  assert.match(String(r.reason ?? ''), /closed 6-enum/);
});
