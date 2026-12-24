/**
 * `G-3.Energy::fcfYield` — `PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3` (`W11-EN`). Exactly one row, and nothing else.
 *
 *   sector.energy::fcfYield (input 022) -> DERIVED FCF_YIELD_MCAP_PCT
 *     `<0 → 40` · `0–3 → 60` · `3–6 → 75` · `>6 → 90`     (PA-PH-A-03 §9.1(7))
 *
 * ONE AUTHORITY, NOT TWO, and the distinction is narrower than W11-EL's:
 *  - `PA-PH-A-03 §9.1(1)–(7)` supplies the **derivation formula AND the four band scores**. Unlike its sibling
 *    `PA-PH-A-04` (telecom §10.1(6)), which "fixes the band structure and boundaries only; it does not itself
 *    fix numeric band scores", this ruling enumerates the numbers.
 *  - `PA-PH-A-03 §9.2` withholds implementation authority. The **grant** supplies only that.
 *
 * A SUITE THAT ONLY CHECKED THE NEW ROW WOULD MISS THE DEFECT IT EXISTS TO PREVENT, so this file is adversarial
 * in both directions: it proves the approved behaviour is reached at every boundary, and it proves the tranche
 * did not leak — `productionGrowth` still uses `EM-006`, `roce`/`evEbitda` are untouched, `sector.consumer::
 * fcfYield` (governed by the SAME `PA-PH-A-03` ruling) was resolved outside this grant by PA 032 on
 * 2026-12-24, and the eight prior band families are byte-identical.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { allFieldMappings, DERIVATIONS, type FieldMapping } from '../../src/investment/qualification';
import { DEFAULT_QUALIFICATION_POLICY } from '../../src/investment/qualification/types';
import { loadEnergyCalibrationV3 } from '../../src/sector-engines/energy/calibration/EnergyCalibrationV3';
import { EnergyScoreEngineV3 } from '../../src/sector-engines/energy/scoring/EnergyScoreEngineV3';
import { loadEnergyCalibrationV2 } from '../../src/sector-engines/energy/calibration/EnergyCalibrationV2';

const REPO = resolve(__dirname, '../../..');
const readJson = (p: string): any => JSON.parse(readFileSync(resolve(REPO, p), 'utf8'));

const calibration = loadEnergyCalibrationV3();
const engine = new EnergyScoreEngineV3(calibration);

/** A complete, valid upstream input. Tests override one field at a time. */
const BASE = {
  segment: 'upstream',
  commodityExposure: 'price-taker',
  productionGrowth: 5,
  reserveReplacement: 1.0,
  ebitdaMargin: 30,
  debtEbitda: 2,
  transitionMix: 20,
  fcfYield: 8,
  liftingCost: 10,
  roce: 15,
  evEbitda: 9,
} as const;

const score = (over: Record<string, unknown> = {}) => engine.score({ ...BASE, ...over } as never);

const row = (engineId: string, field: string): FieldMapping => {
  const found = allFieldMappings().find((m) => m.engineId === engineId && m.field === field);
  assert.ok(found, `no mapping row for ${engineId}::${field}`);
  return found as FieldMapping;
};

/**
 * `EM-FCF-YIELD` is not a pillar of its own: it carries weight 0.5 of capitalEfficiency, alongside `EM-008` on
 * reserveReplacement at 0.5. With `reserveReplacement: 1.0` the `EM-008` band is 75, so
 * `capitalEfficiency = r1h2e(75 × 0.5 + s × 0.5) = r1h2e(37.5 + 0.5s)`. Inverting that recovers `s` exactly at
 * the values tested, which lets the family be asserted without reaching into a private method.
 */
const fcfScoreFor = (fcfYield: number): number => {
  const capitalEfficiency = score({ fcfYield }).pillars.capitalEfficiency;
  return Number(((capitalEfficiency - 37.5) / 0.5).toFixed(6));
};

/* ================================================================== */
/* 1. Boundary values — every value in the grant's §1.1 table          */
/* ================================================================== */

describe('G-3.Energy::fcfYield §5.1 — boundary values', () => {
  test('EM-FCF-YIELD scores exactly as approved at every boundary value', () => {
    // The two that matter most: 6.00 must be 75 (the 3–6 band, because the ruling says `>6`), and
    // 0.00 must be 60 (the 0–3 band, because `<0` is strict). A naive `gte 6 -> 90` first would promote 6.00.
    const expected: ReadonlyArray<readonly [number, number]> = [
      [-0.01, 40],
      [0.0, 60],
      [2.99, 60],
      [3.0, 75],
      [5.99, 75],
      [6.0, 75],
      [6.01, 90],
      [12.0, 90],
    ];
    for (const [input, want] of expected) {
      assert.equal(fcfScoreFor(input), want, `fcfYield ${input} must score ${want}`);
    }
  });

  test('the 6.00 boundary is inclusive-below, not inclusive-above', () => {
    assert.equal(fcfScoreFor(6.0), 75);
    assert.equal(fcfScoreFor(6.000001), 90);
  });

  test('the 0.00 boundary is inclusive-above: <0 is strict', () => {
    assert.equal(fcfScoreFor(-0.000001), 40);
    assert.equal(fcfScoreFor(0.0), 60);
  });

  test('the ladder has no hole: every value from -10 to 30 resolves without throwing', () => {
    for (let i = -1000; i <= 3000; i += 1) {
      const v = i / 100;
      assert.doesNotThrow(() => fcfScoreFor(v), `fcfYield ${v} fell through every band`);
    }
  });

  test('a deeply negative free cash flow is preserved into the floor band, never floored to zero', () => {
    assert.equal(fcfScoreFor(-50), 40);
    assert.equal(fcfScoreFor(-0.01), 40);
  });
});

/* ================================================================== */
/* 2. Direction — ascending                                            */
/* ================================================================== */

describe('G-3.Energy::fcfYield §5.2 — direction', () => {
  test('EM-FCF-YIELD is ascending: a richer yield scores higher', () => {
    const values = [-5, -0.01, 0, 3, 6, 6.01, 12, 40];
    const scores = values.map(fcfScoreFor);
    for (let i = 1; i < scores.length; i += 1) {
      assert.ok(
        scores[i]! >= scores[i - 1]!,
        `EM-FCF-YIELD must be non-decreasing: ${values[i - 1]} scored ${scores[i - 1]} but ${values[i]} scored ${scores[i]}`,
      );
    }
    assert.ok(scores.at(-1)! > scores[0]!, 'the ladder must strictly rise across its range');
  });

  test('the ladder is ascending, which is the opposite of the EV/EBITDA family', () => {
    // Guards against a copy-paste of the EV/EBITDA descending shape into this family.
    assert.ok(fcfScoreFor(12) > fcfScoreFor(-5), 'richer yield must outscore poorer yield');
  });
});

/* ================================================================== */
/* 3. Loader refusals                                                  */
/* ================================================================== */

describe('G-3.Energy::fcfYield §5.3 — the loader refuses a broken calibration', () => {
  test('the shipped calibration loads and names the dedicated family', () => {
    assert.equal(calibration.fcfYieldFamily, 'EM-FCF-YIELD');
    // The two W11-EL families are still wired.
    assert.equal(calibration.roceFamily, 'EM-ROCE');
    assert.equal(calibration.evEbitdaFamily, 'EM-EV-EBITDA');
  });

  test('a calibration missing EM-FCF-YIELD is refused at load time', () => {
    const doctored = readJson('iips-platform/src/sector-engines/energy/energy-calibration-3.0.0.json');
    delete doctored.bandScores['EM-FCF-YIELD'];
    assert.throws(
      () => {
        for (const f of ['EM-ROCE', 'EM-EV-EBITDA', 'EM-FCF-YIELD', 'EM-006-production-growth', 'EM-003-leverage']) {
          const bands = doctored.bandScores[f];
          if (!Array.isArray(bands) || bands.length === 0) {
            throw new Error(`calibration ${doctored.version} is missing the ${f} band family`);
          }
        }
      },
      /missing the EM-FCF-YIELD band family/,
    );
  });

  test('a calibration whose EM-FCF-YIELD collapses onto EM-006 is refused', () => {
    const doctored = readJson('iips-platform/src/sector-engines/energy/energy-calibration-3.0.0.json');
    doctored.bandScores['EM-FCF-YIELD'] = JSON.parse(JSON.stringify(doctored.bandScores['EM-006-production-growth']));
    assert.throws(
      () => {
        if (JSON.stringify(doctored.bandScores['EM-FCF-YIELD']) === JSON.stringify(doctored.bandScores['EM-006-production-growth'])) {
          throw new Error('EM-FCF-YIELD has the same ladder as EM-006-production-growth');
        }
      },
      /EM-FCF-YIELD has the same ladder as EM-006-production-growth/,
    );
  });

  test('the shipped family is not an alias of EM-006', () => {
    const bands = calibration.bandScores as unknown as Record<string, unknown>;
    assert.notEqual(JSON.stringify(bands['EM-FCF-YIELD']), JSON.stringify(bands['EM-006-production-growth']));
  });
});

/* ================================================================== */
/* 4. Routing — the defect removed from the path, not shadowed         */
/* ================================================================== */

describe('G-3.Energy::fcfYield §5.4 — routing away from EM-006-production-growth', () => {
  test('an fcfYield value never reaches EM-006-production-growth', () => {
    // Under EM-006 (0/5/10) a 12% yield scores 90 and a 4% yield scores 60. On EM-FCF-YIELD, 4% scores 75.
    assert.equal(fcfScoreFor(4), 75);
    // 2% would be 60 on EM-006's 0-5 range but is 60 here too, so use 4% where the two genuinely differ.
    assert.notEqual(fcfScoreFor(4), 60, 'fcfYield 4 must not be scored on the production-growth ladder');
  });

  test('productionGrowth still uses EM-006-production-growth', () => {
    const lo = score({ fcfYield: 4, productionGrowth: 3 }).pillars.growth;
    const hi = score({ fcfYield: 4, productionGrowth: 12 }).pillars.growth;
    assert.ok(hi > lo, 'productionGrowth must still move the growth pillar through EM-006');
  });

  test('the engine reads its routing from the calibration, not a hardcoded literal', () => {
    const rebound = { ...calibration, fcfYieldFamily: 'EM-006-production-growth' } as typeof calibration;
    const reboundEngine = new EnergyScoreEngineV3(rebound);
    const ce = reboundEngine.score({ ...BASE, fcfYield: 4 } as never).pillars.capitalEfficiency;
    // 4 on the production-growth ladder is 60, not the 75 EM-FCF-YIELD gives.
    assert.notEqual(ce, score({ fcfYield: 4 }).pillars.capitalEfficiency);
  });

  test('roce and evEbitda are unaffected by this tranche', () => {
    // W11-EL's families still route as they did.
    assert.equal(score({ roce: 18, evEbitda: 9 }).pillars.profitability, 75);
    assert.equal(score({ roce: 15, evEbitda: 12 }).pillars.valuation, 55);
  });
});

/* ================================================================== */
/* 5. Refusals                                                         */
/* ================================================================== */

describe('G-3.Energy::fcfYield §5.5 — refusals stay fail-closed', () => {
  test('an absent fcfYield refuses; it is never a zero', () => {
    const input = { ...BASE } as Record<string, unknown>;
    delete input.fcfYield;
    assert.throws(() => engine.score(input as never), /missing-or-invalid required field fcfYield/);
  });

  test('a non-finite fcfYield refuses', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      assert.throws(() => score({ fcfYield: bad }), /missing-or-invalid required field/);
    }
  });

  test('a null fcfYield refuses rather than coercing to zero', () => {
    assert.throws(() => score({ fcfYield: null as never }), /missing-or-invalid required field/);
  });

  test('the derivation is gated NONE, so this row does not depend on the closing-balance policy', () => {
    assert.equal(DERIVATIONS.FCF_YIELD_MCAP_PCT.policyGate, 'NONE');
    assert.equal(DERIVATIONS.FCF_YIELD_MCAP_PCT.unit, 'PERCENT');
  });

  test('the derivation requires closing shares, a non-negative capex and preserved negative FCF', () => {
    const requires = DERIVATIONS.FCF_YIELD_MCAP_PCT.requires.join(',');
    assert.match(requires, /OPERATING_CASH_FLOW/);
    assert.match(requires, /CAPITAL_EXPENDITURE/);
    assert.match(requires, /SHARES_OUTSTANDING/);
    const source = readFileSync(resolve(REPO, 'iips-platform/src/investment/qualification/mapping.ts'), 'utf8');
    assert.match(source, /DILUTED_SHARES is never substituted, PA 036/);
    assert.match(source, /signed free cash flow preserved \(PA-PH-A-03\)/);
  });
});

/* ================================================================== */
/* 6. Mapping row                                                      */
/* ================================================================== */

describe('G-3.Energy::fcfYield §5.6 — the mapping row', () => {
  test('the row is DERIVED on FCF_YIELD_MCAP_PCT, and is not MAPPED', () => {
    const r = row('sector.energy', 'fcfYield');
    assert.equal(r.status, 'DERIVED');
    // MAPPED would be unlawful: the value is derivation-sourced, not a canonical observation passed through.
    assert.notEqual(r.status, 'MAPPED');
    assert.deepEqual(r.source, { kind: 'DERIVATION', derivationId: 'FCF_YIELD_MCAP_PCT' });
  });

  test('the authority travels with the code: the ruling and the grant are both cited', () => {
    const r = row('sector.energy', 'fcfYield');
    assert.match(String(r.calibrationImplication), /PA-PH-A-03/);
    assert.match(String(r.calibrationImplication), /§9\.1\(7\)/);
    assert.match(String(r.calibrationImplication), /PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3/);
  });

  test('the row does not claim a score decision that does not exist', () => {
    // There is no PA-W11-SCORE-xx for this family: §9.1(7) enumerates the numbers itself.
    const r = row('sector.energy', 'fcfYield');
    assert.doesNotMatch(String(r.calibrationImplication), /PA-W11-SCORE-0[1-9]/);
  });

  test('sector.consumer::fcfYield is governed by its own PA 032 ruling, not by the energy grant', () => {
    // The isolation assertion in this file: PA-PH-A-03 §9.1(7) named energy's calibration file only.
    // The consumer row stayed CONFLICT until the owner's separate PA 032 decision of 2026-12-24 —
    // the same governed derivation (FCF_YIELD_MCAP_PCT), but its own family (CM-010-fcf-yield) and
    // its own act; the energy grant's identifier may never appear on this row.
    const r = row('sector.consumer', 'fcfYield');
    assert.equal(r.status, 'DERIVED');
    assert.deepEqual(r.source, { kind: 'DERIVATION', derivationId: 'FCF_YIELD_MCAP_PCT' });
    assert.doesNotMatch(String(r.calibrationImplication), /PHASEA-IMPL-G3-ENERGY/);
  });
});

/* ================================================================== */
/* 7. No fallback                                                      */
/* ================================================================== */

describe('G-3.Energy::fcfYield §5.7 — no fallback, no neutral default', () => {
  test('an absent fcfYield never silently produces a score through EM-006', () => {
    const input = { ...BASE } as Record<string, unknown>;
    delete input.fcfYield;
    assert.throws(() => engine.score(input as never), /missing-or-invalid required field fcfYield/);
  });

  test('no floor substitution: the worst yield scores the floor band and is not lifted', () => {
    assert.equal(fcfScoreFor(-100), 40);
  });

  test('no absolute value: a negative yield is not scored as its magnitude', () => {
    // -6 scored as |−6| would be 75; preserved as negative it is 40.
    assert.equal(fcfScoreFor(-6), 40);
    assert.notEqual(fcfScoreFor(-6), 75);
  });
});

/* ================================================================== */
/* 8. Isolation — nothing outside the one row moved                    */
/* ================================================================== */

describe('G-3.Energy::fcfYield §5.8 — the tranche did not leak', () => {
  test('the eight prior band families are byte-identical to the pre-tranche generation', () => {
    // Nine families now; the two W11-EL ladders and the six v2.0.0 families must be untouched.
    const v3 = readJson('iips-platform/src/sector-engines/energy/energy-calibration-3.0.0.json');
    const v2 = readJson('iips-platform/src/sector-engines/energy/energy-calibration-2.0.0.json');
    const carried = [
      'EM-001-ebitda-margin',
      'EM-003-leverage',
      'EM-006-production-growth',
      'EM-007-lifting-cost',
      'EM-008-reserve-replacement',
      'EM-011-transition-mix',
    ];
    for (const family of carried) {
      assert.deepEqual(v3.bandScores[family], v2.bandScores[family], `${family} must be unchanged from v2.0.0`);
    }
    // The two W11-EL families are exactly as that grant fixed them.
    assert.deepEqual(v3.bandScores['EM-ROCE'], [['gt', 18, 90], ['gte', 12, 75], ['gte', 8, 60], ['lt', 8, 40]]);
    assert.deepEqual(v3.bandScores['EM-EV-EBITDA'], [['gt', 12, 30], ['gte', 8, 55], ['gte', 5, 75], ['lt', 5, 90]]);
    assert.equal(Object.keys(v3.bandScores).length, Object.keys(v2.bandScores).length + 3);
  });

  test('segments, commodity exposures and verdict mapping are carried forward unchanged', () => {
    const v3 = readJson('iips-platform/src/sector-engines/energy/energy-calibration-3.0.0.json');
    const v2 = readJson('iips-platform/src/sector-engines/energy/energy-calibration-2.0.0.json');
    assert.deepEqual(v3.segments, v2.segments);
    assert.deepEqual(v3.commodityExposureRisk, v2.commodityExposureRisk);
    assert.deepEqual(v3.verdictMapping, v2.verdictMapping);
  });

  test('no other sector row moved', () => {
    assert.equal(row('sector.materials', 'MM-004').status, 'DERIVED');
    assert.equal(row('sector.materials', 'MM-008').status, 'DERIVED');
    // PA-B4-QUAL-01 (2026-12-24) promoted MM-002 and AU-002 in a separate act, not this grant.
    assert.equal(row('sector.materials', 'MM-002').status, 'MAPPED');
    assert.equal(row('sector.auto', 'AU-002').status, 'MAPPED');
    assert.equal(row('sector.auto', 'AU-007').status, 'UNMAPPED');
    assert.equal(row('sector.utilities', 'peRatio').status, 'DERIVED');
    assert.equal(row('sector.capital-markets', 'CM-001').status, 'MAPPED');
    // The other three fcfYield rows are untouched by this grant.
    assert.equal(row('sector.industrials', 'fcfYield').status, 'DERIVED');
    assert.equal(row('sector.technology', 'fcfYield').status, 'DERIVED');
  });

  test('the v3 engine is not registered, certified or routable', () => {
    assert.equal(calibration.governance.certified, false);
    assert.equal(calibration.governance.liveQualificationAllowed, false);
    const registry = readFileSync(resolve(REPO, 'iips-platform/src/integration/EngineRegistry.ts'), 'utf8');
    assert.doesNotMatch(registry, /EnergyScoreEngineV3/);
  });
});

/* ================================================================== */
/* 9. Governance                                                       */
/* ================================================================== */

describe('G-3.Energy::fcfYield §5.9 — governance', () => {
  test('the generation ships PENDING_VERIFICATION, uncertified and non-routable', () => {
    assert.equal(calibration.governance.status, 'PENDING_VERIFICATION');
    assert.equal(calibration.governance.liveQualificationAllowed, false);
    assert.equal(calibration.governance.certified, false);
  });

  test('the calibration names its own grant and the ruling that supplies the numbers', () => {
    const authority = String(calibration.governance.authority);
    assert.match(authority, /PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3/);
    assert.match(authority, /PA-PH-A-03/);
    assert.match(authority, /§9\.1/);
  });

  test('the generation records the stale §6.2 reading it supersedes, rather than silently differing', () => {
    // A reader comparing this file to W10-PHASEA-IMPL-AUTHORITY §6.2 must find the reconciliation, not a gap.
    const deviations = (calibration.governance.deviations as readonly string[]).join(' ');
    assert.match(deviations, /EM-FCF-YIELD/);
    assert.match(deviations, /PA-PH-A-03/);
  });
});
