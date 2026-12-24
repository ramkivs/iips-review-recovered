/**
 * Consumer `fcfYield` (G-3 item #7) — the PA 032 / PA-PH-A-03 §9.1(7) contract, pinned.
 *
 * WHAT WAS DECIDED, AND WHY IT IS ASSERTED HERE. G-3 item #7 was first assessed under Option A:
 * the field stayed `REQUIRED` on the certified v1.0.0 registry and was kept out of the v3.0.0
 * scored path by the W11-DL D-3 removal, because the only family it could read was
 * `CM-002-revenue-growth` — a yield banded with a growth table. The owner's decision of
 * 2026-12-24 on PA 032 / PA-PH-A-03 §9.1 supersedes both halves: the field is now `DERIVED` on
 * the governed `FCF_YIELD_MCAP_PCT` derivation, and v3.0.0 scores it through its own family
 * `CM-010-fcf-yield` with the §9.1(7) bands (`<0:40`, `0-3:60`, `3-6:75`, `>6:90`) — pointwise
 * identical to the `EM-FCF-YIELD` family energy adopted under the same §9.1(7).
 *
 * The reason the requirement stays `REQUIRED` rather than `DECLARED_UNUSED` is a fact about which
 * engine the W10 registry governs. The registry covers exactly `CERTIFIED_ENGINES` (the V1.1 frozen
 * list, 13 engines at `engineVersion: '1.0.0'`), and the certified dispatch path executes
 * `ConsumerEngine` → `ConsumerScoreEngine` v1.0.0, which bands `fcfYield` through
 * `CM-002-revenue-growth` into the `capitalEfficiency` pillar (weight 0.10). The field is genuinely
 * read on v1.0.0, which keeps its mis-anchored read until certification.
 *
 * `DECLARED_UNUSED` is therefore NOT a harmless relabel: `resolve.ts` would short-circuit the field to
 * `NOT_EVALUATED`, `inputs.ts` would strip it before dispatch, and v1.0.0 would raise
 * "no band for CM-002-revenue-growth value undefined". These tests pin all three halves — that the
 * field is read on v1.0.0, that v3.0.0 reads it through its own family (and never through CM-002),
 * and that the registry status is DERIVED — so neither version can drift silently.
 *
 * `CM-R1` remains CLOSED for its v3 scope (W11-DL D-3): the mis-anchoring D-3 retired is still
 * retired; what changed is that the metric is re-admitted on a corrected family.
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

  test('fcfYield remains REQUIRED and is DERIVED on FCF_YIELD_MCAP_PCT (PA 032, 2026-12-24)', () => {
    assert.ok(row !== undefined, 'the fcfYield row must exist');
    assert.equal(row.requirement, 'REQUIRED', 'the certified v1.0.0 engine reads this field, so REQUIRED is correct');
    assert.equal(row.status, 'DERIVED', 'the governed FCF_YIELD_MCAP_PCT derivation is authorized (PA-PH-A-03 §9.1)');
    assert.equal(row.source.kind, 'DERIVATION');
    assert.equal(row.source.kind === 'DERIVATION' ? row.source.derivationId : null, 'FCF_YIELD_MCAP_PCT');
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
    // This is the frozen v1.0.0 mis-anchor: it stays byte-identical until certification.
    assert.deepEqual(ces, [40, 60, 90]);
    assert.ok(composites[0]! < composites[1]!, `${composites[0]} < ${composites[1]}`);
    assert.ok(composites[1]! < composites[2]!, `${composites[1]} < ${composites[2]}`);
  });

  test('omitting the field throws on v1.0.0 — so DECLARED_UNUSED would break execution', () => {
    // The load-bearing assertion for keeping the requirement REQUIRED. `DECLARED_UNUSED` causes
    // `inputs.ts` to skip the field when building engine inputs (inputs.ts:233) and `resolve.ts`
    // never to resolve it, so the engine would receive no band input. v1.0.0 does not degrade
    // gracefully: it throws.
    const engine = new ConsumerScoreEngine(loadConsumerCalibration());
    assert.throws(
      () => (engine as unknown as { score(i: unknown): unknown }).score({ ...BASE }),
      /no band for CM-002-revenue-growth value undefined/,
      'v1.0.0 must refuse to score without fcfYield; a silent default would hide the omission',
    );
  });
});

describe('Consumer fcfYield — v3.0.0 scores it through CM-010-fcf-yield (PA 032, 2026-12-24)', () => {
  type V3Out = { pillars: { capitalEfficiency: number; growth: number }; notApplicable: readonly string[]; composite: number };

  const engineV3 = () => new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
  const at = (v?: number) => {
    const engine = engineV3();
    return (engine as unknown as { score(i: unknown): V3Out }).score(v === undefined ? { ...BASE } : { ...BASE, fcfYield: v }) as V3Out;
  };

  test('the family is exactly the PA-PH-A-03 §9.1(7) descending ladder', () => {
    const families = (consumerCalibrationV3 as { bandScores: Record<string, unknown> }).bandScores;
    const fcfFamilies = Object.keys(families).filter((f) => /fcf/i.test(f));
    assert.deepEqual(fcfFamilies, ['CM-010-fcf-yield'], 'exactly one FCF family, the sanctioned one');
    assert.deepEqual(families['CM-010-fcf-yield'], [
      ['gt', 6, 90],
      ['range', 3, 6, 75],
      ['range', 0, 3, 60],
      ['lt', 0, 40],
    ]);
  });

  test('capitalEfficiency follows the §9.1(7) bands at every boundary', () => {
    const cases: readonly (readonly [number, number])[] = [
      [-5, 40],   // <0 → 40 (signed negative FCF lands lowest, per FCF_YIELD_MCAP_PCT deviation)
      [-0.1, 40],
      [0, 60],    // 0 → 60
      [2.999, 60],
      [3, 75],    // 3 → 75 (energy's gte3 semantics)
      [5.9, 75],
      [6, 75],    // 6 → 75 (energy's gte3 catches 6 before gt6)
      [6.01, 90], // >6 → 90
      [50, 90],
    ];
    for (const [value, expected] of cases) {
      assert.equal(at(value).pillars.capitalEfficiency, expected, `fcfYield ${value}`);
    }
  });

  test('the field moves capitalEfficiency and the composite; absence is NOT_APPLICABLE', () => {
    const present = at(8);
    const absent = at();
    assert.equal(present.pillars.capitalEfficiency, 90);
    assert.deepEqual(present.notApplicable, [], 'a supplied fcfYield leaves nothing NA');
    assert.equal(absent.pillars.capitalEfficiency, 0);
    assert.deepEqual(absent.notApplicable, ['capital-efficiency'], 'omitting the field keeps the pillar visible as NA');
    // With weight 0.10 present, the composite differs; absent, it renormalises over the rest.
    assert.notEqual(present.composite, absent.composite, 'capitalEfficiency weight participates when the field is supplied');
  });

  test('CM-002 never consumes fcfYield — growth stays fixed across the full range', () => {
    // The v1.0.0 defect was banding fcfYield through a growth table. v3.0.0 reads it only through
    // CM-010-fcf-yield, so with revenueGrowth pinned the growth pillar must not move.
    const a = at(1);
    const b = at(99);
    assert.equal(a.pillars.growth, b.pillars.growth, 'growth pillar is independent of fcfYield');
    assert.notEqual(a.pillars.capitalEfficiency, b.pillars.capitalEfficiency, 'capitalEfficiency alone tracks fcfYield');
  });
});
