/**
 * Wave 4 (order 9) — Industrials IES-014 `v2.0.0` opt-in dispatch end to end.
 *
 * Verifies the Batch-4 v2 generation for `sector.industrials` through the governed
 * adapter, against the pinned `IndustrialsScoreEngineV2` + `industrials-calibration-2.0.0`:
 *   - registry posture: registered PENDING_VERIFICATION under PA-B4-VER-01,
 *     `liveQualificationAllowed: false` (PA-B4-QUAL-01 certified exactly three of the
 *     eight v2 entries — telecom/auto/materials — on 2026-12-24; Industrials is not one);
 *   - full capital-goods execution COMPLETED deterministically;
 *   - `backlog` NOT_APPLICABLE is honoured ONLY when declared for `transportation`
 *     (in inputs or top-level), and is never auto-claimed from the subsegment alone —
 *     a transportation issuer that supplies a backlog value scores it with
 *     `notApplicableFields: []`;
 *   - `backlog` NOT_APPLICABLE on any other subsegment is refused 422 at the ingress;
 *   - `aftermarketShare` is always required in v2.0.0 (PA-B4-NA-GUARD whitelists only
 *     `backlog`): omission fails loudly, never renormalises silently;
 *   - caller-smuggled `__naGuard` keys are refused (400); '2.0' on a v1-only engine
 *     stays 422 (Choice 1a, zero cross-generation fallback).
 *
 * Registration + wiring is NOT verification: PA-B4-QUAL-01 remains NOT PASSED and no
 * entry here is CERTIFIED or routable.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { EngineApiAdapter, ApiValidationError } from '../../src/integration/EngineApiAdapter';
import { CERTIFIED_ENGINES_V2, getEngineEntryV2 } from '../../src/integration/EngineRegistry';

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

test('registry posture: Industrials v2.0.0 registered PENDING, non-live; PA-B4-QUAL-01 promoted exactly three of the eight', () => {
  assert.equal(CERTIFIED_ENGINES_V2.length, 8);
  // PA-B4-QUAL-01 (2026-12-24) promotes sector.telecom / sector.auto / sector.materials; the rest stay PENDING.
  assert.equal(CERTIFIED_ENGINES_V2.filter((e) => e.verificationStatus === 'CERTIFIED').length, 3);
  const entry = getEngineEntryV2('sector.industrials')!;
  assert.equal(entry.ies, 'IES-014');
  assert.equal(entry.engineVersion, '2.0.0');
  assert.equal(entry.calibrationProfile, 'industrials-calibration-2.0.0');
  assert.equal(entry.verificationStatus, 'PENDING_VERIFICATION');
  assert.equal(entry.liveQualificationAllowed, false);

  const listed = adapter.listEngines('2.0');
  assert.equal(listed.engines.length, 8);
  const listedInd = listed.engines.find((e) => e.engineId === 'sector.industrials')!;
  assert.equal(listedInd.engineVersion, '2.0.0');
});

test('full capital-goods execution completes on the pinned v2 scorer', () => {
  const r = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-full',
    inputs: { ...FULL },
  });
  assert.equal(r.state, 'COMPLETED');
  assert.equal(r.engineVersion, '2.0.0');
  assert.equal(r.verificationStatus, 'PENDING_VERIFICATION');
  assert.equal(r.composite, 73.8);
  assert.equal(r.verdict, 'Buy');
  assert.deepEqual(r.notApplicableFields, []);
});

test('execution is deterministic: identical request, identical answer', () => {
  const req = {
    apiVersion: '2.0' as const,
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-determinism',
    inputs: { ...FULL },
  };
  const a = adapter.execute(req);
  const b = adapter.execute(req);
  assert.equal(a.state, 'COMPLETED');
  assert.equal(b.state, 'COMPLETED');
  assert.equal(a.composite, b.composite);
  assert.deepEqual(a.pillars, b.pillars);
  assert.equal(a.verdict, b.verdict);
});

test('no auto-claim: transportation WITH a backlog value scores it and reports no NOT_APPLICABLE', () => {
  const r = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-transport-value',
    inputs: { ...FULL, subsegment: 'transportation' },
  });
  assert.equal(r.state, 'COMPLETED');
  assert.deepEqual(r.notApplicableFields, []);
  assert.equal(r.composite, 74.3);
});

test('transportation backlog NOT_APPLICABLE declared in inputs renormalises instead of NaN-poisoning', () => {
  const { backlog: _omitted, ...rest } = FULL;
  const r = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-transport-na-inputs',
    inputs: { ...rest, subsegment: 'transportation', notApplicableFields: ['backlog'] },
  });
  assert.equal(r.state, 'COMPLETED');
  assert.deepEqual(r.notApplicableFields, ['backlog']);
  assert.equal(r.composite, 74.3);
  assert.equal(r.pillars?.growth, 75);
});

test('transportation backlog NOT_APPLICABLE declared top-level only is honoured identically', () => {
  const { backlog: _omitted, ...rest } = FULL;
  const r = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-transport-na-top',
    subSegment: 'transportation',
    notApplicableFields: ['backlog'],
    inputs: { ...rest, subsegment: 'transportation' },
  });
  assert.equal(r.state, 'COMPLETED');
  assert.deepEqual(r.notApplicableFields, ['backlog']);
  assert.equal(r.composite, 74.3);
});

test('backlog NOT_APPLICABLE on capital-goods is refused at the ingress (422), never scored around', () => {
  const { backlog: _omitted, ...rest } = FULL;
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0',
      engineId: 'sector.industrials',
      requestId: 'wave4-ind-na-not-permitted',
      inputs: { ...rest, notApplicableFields: ['backlog'] },
    }),
    (e: unknown) => e instanceof ApiValidationError && /na-field-not-permitted-for-subsector/.test((e as Error).message),
  );
});

test('aftermarketShare is always required in v2.0.0: omission fails FAILED naming the field', () => {
  const { aftermarketShare: _omitted, ...rest } = FULL;
  const r = adapter.execute({
    apiVersion: '2.0',
    engineId: 'sector.industrials',
    requestId: 'wave4-ind-missing-aftermarket',
    inputs: { ...rest },
  });
  assert.equal(r.state, 'FAILED');
  assert.match(String(r.reason ?? ''), /aftermarketShare/);
});

test('caller-smuggled __naGuard is refused (400 reserved-guard-key)', () => {
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0',
      engineId: 'sector.industrials',
      requestId: 'wave4-ind-smuggled-guard',
      inputs: {
        ...FULL,
        __naGuard: { schemaVersion: 'b4-na-guard/2.0.0', subSegment: 'transportation', notApplicableFields: ['backlog'] },
      },
    }),
    (e: unknown) => e instanceof ApiValidationError && /reserved-guard-key/.test((e as Error).message),
  );
});

test("apiVersion '2.0' on a v1-only engine stays 422 (Choice 1a, zero fallback)", () => {
  assert.throws(
    () => adapter.execute({
      apiVersion: '2.0',
      engineId: 'sector.banking',
      requestId: 'wave4-ind-2on-banking',
      inputs: {},
    }),
    (e: unknown) => e instanceof ApiValidationError && /unsupported-api-version/.test((e as Error).message),
  );
});
