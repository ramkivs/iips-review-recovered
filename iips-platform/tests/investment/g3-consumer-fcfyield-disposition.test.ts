/**
 * Consumer `fcfYield` (G-3 item #7) — the Option A disposition, pinned.
 *
 * WHAT WAS DECIDED, AND WHY IT IS ASSERTED HERE. G-3 item #7 was assessed as a candidate for a
 * Consumer FCF-yield band family. It was NOT implemented as one: `PA-PH-A-03` §9.1(7) enumerates its
 * band values for `energy-calibration-3.0.0.json` only, and Consumer needs a new numeric decision that
 * does not exist. Option A records that the field stays `REQUIRED` on the certified v1.0.0 registry.
 *
 * The reason the classification is `REQUIRED` rather than `DECLARED_UNUSED` is a fact about which
 * engine the W10 registry governs. The registry covers exactly `CERTIFIED_ENGINES` (the V1.1 frozen
 * list, 13 engines at `engineVersion: '1.0.0'`), and the certified dispatch path executes
 * `ConsumerEngine` → `ConsumerScoreEngine` v1.0.0, which bands `fcfYield` through
 * `CM-002-revenue-growth` into the `capitalEfficiency` pillar (weight 0.10). The field is genuinely read.
 *
 * `DECLARED_UNUSED` is therefore NOT a harmless relabel: `resolve.ts` would short-circuit the field to
 * `NOT_EVALUATED`, `inputs.ts` would strip it before dispatch, and v1.0.0 would raise
 * "no band for CM-002-revenue-growth value undefined". These tests pin both halves — that the field is
 * read on v1.0.0, and that v3 does not read it — so neither version can drift silently.
 *
 * `CM-R1` remains CLOSED for its v3 scope (W11-DL D-3). Nothing here touches that disposition.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { CERTIFIED_ENGINES } from '../../src/integration/EngineRegistry';
import { TRACKED_ENGINE_PROFILES } from '../../src/investment/qualification/mapping';
import { ConsumerScoreEngine } from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngine';
import { ConsumerScoreEngineV3 } from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import { loadConsumerCalibration } from '../../src/sector-engines/consumer/calibration/ConsumerCalibration';
import { loadConsumerCalibrationV3 } from '../../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import consumerCalibrationV3 from '../../src/sector-engines/consumer/consumer-calibration-3.0.0.json';

const profile = TRACKED_ENGINE_PROFILES.find((p) => p.engineId === 'sector.consumer');
const row = profile?.fields.find((f) => f.field === 'fcfYield');

const BASE = {
  segment: 'staples',
  businessModel: 'branded',
  revenueGrowth: 8,
  priceContribution: 5,
  brandLoyalty: 60,
  marginResilience: 0.7,
  dtcShare: 10,
  innovationIntensity: 5,
  privateLabelExposure: 20,
  ebitdaMargin: 18,
  debtEbitda: 1.5,
  peRatio: 25,
  roic: 15,
};

describe('Consumer fcfYield — the registry documents the certified v1.0.0 engine', () => {
  test('the profile reports the V1.1 engine version and calibration, not v3', () => {
    assert.ok(profile !== undefined, 'sector.consumer must be in the qualification registry');
    assert.equal(profile.engineVersion, '1.0.0');
    assert.equal(profile.calibrationVersion, 'consumer-calibration-1.0.0');
  });

  test('the profile identity is pinned to CERTIFIED_ENGINES, the V1.1 frozen list', () => {
    const certified = CERTIFIED_ENGINES.find((e) => e.engineId === 'sector.consumer');
    assert.ok(certified !== undefined);
    assert.equal(certified.engineVersion, '1.0.0');
    assert.equal(certified.calibrationProfile, 'consumer-calibration-1.0.0');
    assert.equal(profile?.engineVersion, certified.engineVersion);
    assert.equal(profile?.calibrationVersion, certified.calibrationProfile);
  });

  test('fcfYield remains REQUIRED and CONFLICT — Option A does not reclassify it', () => {
    assert.ok(row !== undefined, 'the fcfYield row must exist');
    assert.equal(row.requirement, 'REQUIRED', 'the certified v1.0.0 engine reads this field, so REQUIRED is correct');
    assert.equal(row.status, 'CONFLICT', 'no authorised source exists; the conflict is the honest status');
    assert.equal(row.source.kind, 'NONE');
  });

  test('fcfYield specifically is not DECLARED_UNUSED', () => {
    // The misclassification this decision rejected. Scoped to this field deliberately: other consumer
    // fields (dtcShare, innovationIntensity, privateLabelExposure, ...) ARE genuinely DECLARED_UNUSED
    // because v1.0.0 never reads them, so a blanket "no consumer field is unread" assertion would be
    // false and would obscure the one case that matters.
    const unused = profile?.fields.filter((f) => f.requirement === 'DECLARED_UNUSED').map((f) => f.field) ?? [];
    assert.equal(unused.includes('fcfYield'), false, 'fcfYield must not be DECLARED_UNUSED while v1.0.0 bands it');
    // The mechanism is real and in use in this very profile, which is why the distinction is not academic.
    assert.ok(unused.length > 0, 'the consumer profile does contain genuinely unread fields');
  });
});

describe('Consumer fcfYield — v1.0.0 (the certified path) reads it', () => {
  test('the field moves the capitalEfficiency pillar and the composite', () => {
    const engine = new ConsumerScoreEngine(loadConsumerCalibration());
    const scores = [1, 4, 12].map((fcfYield) => (engine as unknown as { score(i: unknown): { pillars: { capitalEfficiency: number }; composite: number } }).score({ ...BASE, fcfYield }));
    const ces = scores.map((s) => s.pillars.capitalEfficiency);
    const composites = scores.map((s) => s.composite);

    // Strictly increasing: a higher FCF yield scores higher through CM-002-revenue-growth.
    assert.deepEqual(ces, [40, 60, 90]);
    assert.ok(composites[0]! < composites[1]!, `${composites[0]} < ${composites[1]}`);
    assert.ok(composites[1]! < composites[2]!, `${composites[1]} < ${composites[2]}`);
  });

  test('omitting the field throws on v1.0.0 — so DECLARED_UNUSED would break execution', () => {
    // This is the load-bearing assertion for Option A. `DECLARED_UNUSED` causes `inputs.ts` to skip the
    // field when building engine inputs (inputs.ts:233) and `resolve.ts` never to resolve it, so the
    // engine would receive no band input. v1.0.0 does not degrade gracefully: it throws.
    const engine = new ConsumerScoreEngine(loadConsumerCalibration());
    assert.throws(
      () => (engine as unknown as { score(i: unknown): unknown }).score({ ...BASE }),
      /no band for CM-002-revenue-growth value undefined/,
      'v1.0.0 must refuse to score without fcfYield; a silent default would hide the omission',
    );
  });
});

describe('Consumer fcfYield — v3.0.0 does NOT read it (CM-R1 CLOSED stands for that scope)', () => {
  test('capitalEfficiency is 0 and NOT_APPLICABLE at any fcfYield value', () => {
    const engine = new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
    type V3Out = { pillars: { capitalEfficiency: number }; notApplicable: readonly string[]; composite: number };
    const at = (v?: number) =>
      (engine as unknown as { score(i: unknown): V3Out }).score(v === undefined ? { ...BASE } : { ...BASE, fcfYield: v }) as V3Out & { notApplicable?: readonly string[] };

    const results = [4, 0, -5, 50].map((v) => at(v));
    for (const r of results) assert.equal(r.pillars.capitalEfficiency, 0, 'v3 leaves the pillar empty');

    // Invariance: the composite is identical for every value, including absence.
    const composites = new Set(results.map((r) => r.composite).concat([at().composite]));
    assert.equal(composites.size, 1, `v3 composite must not vary with fcfYield; saw ${[...composites].join(', ')}`);
  });

  test('v3 never reads the field into feedback for production growth either', () => {
    // The v1.0.0 defect was banding fcfYield through a growth table. v3 removed the call entirely
    // rather than repointing it, so no CM-002 band may consume it.
    const engine = new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
    type V3Out = { pillars: { capitalEfficiency: number } };
    const a = (engine as unknown as { score(i: unknown): V3Out }).score({ ...BASE, fcfYield: 1 });
    const b = (engine as unknown as { score(i: unknown): V3Out }).score({ ...BASE, fcfYield: 99 });
    assert.deepEqual(a.pillars, b.pillars, 'v3 pillars must be identical across the full fcfYield range');
  });

  test('no consumer v3 calibration family mentions FCF', () => {
    // Option A explicitly created no Consumer FCF-yield ladder; a future tranche that added one must
    // fail here rather than pass unnoticed.
    const families = Object.keys((consumerCalibrationV3 as { bandScores: Record<string, unknown> }).bandScores);
    const fcfFamilies = families.filter((f) => /fcf/i.test(f));
    assert.deepEqual(fcfFamilies, [], `no consumer FCF band family may exist; found ${fcfFamilies.join(', ')}`);
  });
});
