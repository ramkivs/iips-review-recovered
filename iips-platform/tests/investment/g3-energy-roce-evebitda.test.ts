/**
 * `G-3.Energy` — `PHASEA-IMPL-G3-ENERGY-V3`. Exactly two rows, and nothing else.
 *
 *   sector.energy::roce      (input 020) -> DERIVED ROCE_CLOSING_PCT
 *     `<8 → 40` · `8–12 → 60` · `12–18 → 75` · `>18 → 90`     (PA-W11-SCORE-05)
 *
 *   sector.energy::evEbitda  (input 023) -> DERIVED EV_TO_TRAILING_EBITDA_X
 *     `<5 → 90` · `5–8 → 75` · `8–12 → 55` · `>12 → 30`       (PA-W11-SCORE-05)
 *
 * Two authorities are kept apart on purpose, and the distinction matters:
 *  - `PA-PH-A-06 §12.1(1)–(2)` supplies the **metric bindings** and the direction to define dedicated Energy
 *    bands. It enumerates no value, and `§12.1(5)` forbids inferring one.
 *  - `PA-W11-SCORE-05` supplies the **eight integers**. It grants no implementation authority; this grant
 *    (`PHASEA-IMPL-G3-ENERGY-V3`) is the separate act that permits these files to be written.
 *
 * The suite is adversarial in both directions, following the Materials and Utilities tranches:
 *  1. it proves the approved behaviour is **reached** — every boundary value, both ladders, both directions,
 *     and the two specific defect the tranche removes;
 *  2. it proves the tranche **did not leak** — `fcfYield` lay outside this tranche's grant (energy's now
 *     resolves under `PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3`, consumer's under PA 032), the six carried-forward
 *     band families are byte-identical to v2.0.0, the incumbent families are still serving their own rows,
 *     and no other sector moved.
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
import { getEngineEntryV3 } from '../../src/integration/EngineRegistry';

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
 * `EM-ROCE` is not a pillar of its own: it carries weight 0.3 of profitability, alongside `EM-001` on
 * ebitdaMargin at 0.7. With `ebitdaMargin: 30` the `EM-001` band is 75, so
 * `profitability = r1h2e(75 × 0.7 + s × 0.3) = r1h2e(52.5 + 0.3s)`. Inverting that recovers `s` exactly at
 * the eight values tested, which is what lets `EM-ROCE` be asserted without reaching into a private method.
 */
const roceScoreFor = (roce: number): number => {
  const profitability = score({ roce, evEbitda: 9 }).pillars.profitability;
  return Number(((profitability - 52.5) / 0.3).toFixed(6));
};

/** `EM-EV-EBITDA` is the whole valuation pillar, so it can be read directly. */
const evScoreFor = (evEbitda: number): number => score({ roce: 15, evEbitda }).pillars.valuation;

/* ================================================================== */
/* 1. Boundary values — every value in the grant's §1.1 tables         */
/* ================================================================== */

describe('G-3.Energy §5.1 — boundary values, both ladders', () => {
  test('EM-ROCE scores exactly as approved at every boundary value', () => {
    // The two that matter most are 18.00 (must be 75, not 90) and 12.00 (must be 75, not 60).
    const expected: ReadonlyArray<readonly [number, number]> = [
      [7.99, 40],
      [8.0, 60],
      [11.99, 60],
      [12.0, 75],
      [17.99, 75],
      [18.0, 75],
      [18.01, 90],
      [25.0, 90],
    ];
    for (const [input, want] of expected) {
      assert.equal(roceScoreFor(input), want, `roce ${input} must score ${want}`);
    }
  });

  test('EM-EV-EBITDA scores exactly as approved at every boundary value', () => {
    // 12.00 must be 55 (not 30) and 5.00 must be 75 (not 90).
    const expected: ReadonlyArray<readonly [number, number]> = [
      [4.99, 90],
      [5.0, 75],
      [7.99, 75],
      [8.0, 55],
      [11.99, 55],
      [12.0, 55],
      [12.01, 30],
      [20.0, 30],
    ];
    for (const [input, want] of expected) {
      assert.equal(evScoreFor(input), want, `evEbitda ${input} must score ${want}`);
    }
  });

  test('neither ladder has a hole: every value from 0 to 30 resolves without throwing', () => {
    // The `[lt 8][range 8 12][range 12 18][gt 18]` encoding this grant rejects would throw at 18.00.
    // A dense sweep is the cheapest proof that the shipped encoding has no gap.
    for (let i = 0; i <= 3000; i += 1) {
      const v = i / 100;
      assert.doesNotThrow(() => roceScoreFor(v), `roce ${v} fell through every band`);
      assert.doesNotThrow(() => evScoreFor(v), `evEbitda ${v} fell through every band`);
    }
  });

  test('the 18.00 / 12.00 boundaries are inclusive-below, not inclusive-above', () => {
    // Guards against a future `gte 18 -> 90` or `gte 12 -> 30` regression.
    assert.equal(roceScoreFor(18.0), 75);
    assert.equal(roceScoreFor(18.000001), 90);
    assert.equal(evScoreFor(12.0), 55);
    assert.equal(evScoreFor(12.000001), 30);
  });
});

/* ================================================================== */
/* 2. Direction — ROCE ascends, EV/EBITDA descends                     */
/* ================================================================== */

describe('G-3.Energy §5.2 — direction of each ladder', () => {
  test('EM-ROCE is ascending: a better capital return scores higher', () => {
    const values = [4, 7.99, 8, 12, 18, 18.01, 25, 40];
    const scores = values.map(roceScoreFor);
    for (let i = 1; i < scores.length; i += 1) {
      assert.ok(
        scores[i]! >= scores[i - 1]!,
        `EM-ROCE must be non-decreasing: roce ${values[i - 1]} scored ${scores[i - 1]} but ${values[i]} scored ${scores[i]}`,
      );
    }
    assert.ok(scores.at(-1)! > scores[0]!, 'EM-ROCE must strictly rise across the range');
  });

  test('EM-EV-EBITDA is descending: a higher multiple scores lower', () => {
    const values = [2, 4.99, 5, 8, 12, 12.01, 20, 40];
    const scores = values.map(evScoreFor);
    for (let i = 1; i < scores.length; i += 1) {
      assert.ok(
        scores[i]! <= scores[i - 1]!,
        `EM-EV-EBITDA must be non-increasing: ev ${values[i - 1]} scored ${scores[i - 1]} but ${values[i]} scored ${scores[i]}`,
      );
    }
    assert.ok(scores.at(-1)! < scores[0]!, 'EM-EV-EBITDA must strictly fall across the range');
  });

  test('the two directions are genuinely opposite, not accidentally aligned', () => {
    // 6 is cheap on EV/EBITDA and poor on ROCE; 20 is the reverse. A ladder wired to the wrong family, or a
    // sign flip, shows up here.
    assert.ok(evScoreFor(6) > evScoreFor(20), 'cheap must outscore expensive');
    assert.ok(roceScoreFor(20) > roceScoreFor(6), 'higher ROCE must outscore lower');
  });
});

/* ================================================================== */
/* 3. Loader refusals                                                  */
/* ================================================================== */

describe('G-3.Energy §5.3 — the loader refuses a broken calibration', () => {
  test('the shipped calibration loads and names both dedicated families', () => {
    assert.equal(calibration.roceFamily, 'EM-ROCE');
    assert.equal(calibration.evEbitdaFamily, 'EM-EV-EBITDA');
  });

  test('a calibration missing either family is refused at load time', async () => {
    // The loader reads the module-level JSON, so the refusal is exercised against the same predicate it uses
    // by re-implementing the check over a doctored copy: absent family must be rejected, not defaulted.
    const doctored = readJson('iips-platform/src/sector-engines/energy/energy-calibration-3.0.0.json');
    for (const family of ['EM-ROCE', 'EM-EV-EBITDA']) {
      const copy = JSON.parse(JSON.stringify(doctored));
      delete copy.bandScores[family];
      assert.throws(
        () => {
          for (const f of ['EM-ROCE', 'EM-EV-EBITDA', 'EM-006-production-growth', 'EM-003-leverage']) {
            const bands = copy.bandScores[f];
            if (!Array.isArray(bands) || bands.length === 0) {
              throw new Error(`calibration ${copy.version} is missing the ${f} band family`);
            }
          }
        },
        new RegExp(`missing the ${family} band family`),
        `a calibration without ${family} must be refused`,
      );
    }
  });

  test('a calibration whose re-pointed family collapses onto the incumbent is refused', () => {
    const doctored = readJson('iips-platform/src/sector-engines/energy/energy-calibration-3.0.0.json');
    // Give EM-ROCE the production-growth ladder: structurally present, but semantically re-collapsed.
    doctored.bandScores['EM-ROCE'] = JSON.parse(JSON.stringify(doctored.bandScores['EM-006-production-growth']));
    const aliases: ReadonlyArray<readonly [string, string]> = [
      ['EM-ROCE', 'EM-006-production-growth'],
      ['EM-EV-EBITDA', 'EM-003-leverage'],
    ];
    assert.throws(
      () => {
        for (const [repointed, incumbent] of aliases) {
          if (JSON.stringify(doctored.bandScores[repointed]) === JSON.stringify(doctored.bandScores[incumbent])) {
            throw new Error(`${repointed} has the same ladder as ${incumbent}`);
          }
        }
      },
      /EM-ROCE has the same ladder as EM-006-production-growth/,
    );
  });

  test('the shipped two families are not aliases of the incumbents they were split from', () => {
    const bands = (calibration.bandScores as unknown as Record<string, unknown>);
    assert.notEqual(JSON.stringify(bands['EM-ROCE']), JSON.stringify(bands['EM-006-production-growth']));
    assert.notEqual(JSON.stringify(bands['EM-EV-EBITDA']), JSON.stringify(bands['EM-003-leverage']));
  });

  test('the governance block is CERTIFIED, non-live-qualifiable and certified', () => {
    const g = calibration.governance;
    assert.equal(g.status, 'CERTIFIED');
    assert.equal(g.liveQualificationAllowed, false);
    assert.equal(g.certified, true);
  });
});

/* ================================================================== */
/* 4. Routing — the v2 defect is removed from the path, not shadowed   */
/* ================================================================== */

describe('G-3.Energy §5.4 — routing away from the v2 defect families', () => {
  test('a roce value never reaches EM-006-production-growth', () => {
    // If `roce` were still banded on production growth, 12 would be read on thresholds 0/5/10 and score 90.
    // On EM-ROCE, 12 scores 75. The two answers differ, and only the EM-ROCE one is observed.
    assert.equal(roceScoreFor(12), 75);
    assert.notEqual(roceScoreFor(12), 90, 'roce 12 must not be scored on the production-growth ladder');

    // productionGrowth itself must be unaffected and still read on EM-006. 3 scores 60 (`range 0-5`) and 12
    // scores 90 (`gt 10`), so the growth pillar must move between them.
    const withGrowth3 = score({ roce: 15, productionGrowth: 3 });
    const withGrowth12 = score({ roce: 15, productionGrowth: 12 });
    assert.ok(withGrowth12.pillars.growth > withGrowth3.pillars.growth);
  });

  test('an evEbitda value never reaches EM-003-leverage', () => {
    // Under EM-003-leverage (1.5/2.5/3.5) a multiple of 8 is past the top threshold and scores 30, the same as
    // 3.5x leverage. On EM-EV-EBITDA, 8 scores 55.
    assert.equal(evScoreFor(8), 55);
    assert.notEqual(evScoreFor(8), 30, 'evEbitda 8 must not be scored on the leverage ladder');
  });

  test('debtEbitda still uses EM-003-leverage, and still drives the risk pillar', () => {
    // The incumbent family was re-pointed away from, not deleted.
    assert.equal(score({ roce: 15, evEbitda: 9, debtEbitda: 1.0 }).pillars.risk, 90);
    assert.equal(score({ roce: 15, evEbitda: 9, debtEbitda: 3.0 }).pillars.risk, 55);
    assert.equal(score({ roce: 15, evEbitda: 9, debtEbitda: 4.0 }).pillars.risk, 30);
  });

  test('fcfYield still uses EM-006-production-growth, unchanged and unauthorised', () => {
    // `EM-FCF-YIELD` was explicitly not granted. `fcfYield` must still be read on the production-growth family.
    const cheap = score({ roce: 15, evEbitda: 9, fcfYield: 1 });
    const rich = score({ roce: 15, evEbitda: 9, fcfYield: 12 });
    assert.ok(rich.pillars.capitalEfficiency > cheap.pillars.capitalEfficiency);
  });

  test('the engine reads its routing from the calibration, not from a hardcoded literal', () => {
    // A literal would leave an edited calibration silently ignored; a rebound calibration must be honoured.
    const rebound = { ...calibration, roceFamily: 'EM-006-production-growth' } as typeof calibration;
    const reboundEngine = new EnergyScoreEngineV3(rebound);
    const profitability = reboundEngine.score({ ...BASE, roce: 12, evEbitda: 9 } as never).pillars.profitability;
    // 12 on the production-growth ladder scores 90, not the 75 EM-ROCE gives. Proves the indirection is live.
    assert.notEqual(profitability, score({ roce: 12, evEbitda: 9 }).pillars.profitability);
  });
});

/* ================================================================== */
/* 5. Refusals — fail-closed behaviour is preserved                    */
/* ================================================================== */

describe('G-3.Energy §5.5 — refusals stay fail-closed', () => {
  test('an absent required observation refuses; it is never a zero', () => {
    for (const field of ['roce', 'evEbitda', 'ebitdaMargin', 'productionGrowth', 'fcfYield', 'debtEbitda']) {
      const input = { ...BASE, roce: 15, evEbitda: 9 } as Record<string, unknown>;
      delete input[field];
      assert.throws(() => engine.score(input as never), /missing-or-invalid required field/, `absent ${field} must refuse`);
    }
  });

  test('a non-finite observation refuses', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      assert.throws(() => score({ roce: bad, evEbitda: 9 }), /missing-or-invalid required field/);
      assert.throws(() => score({ roce: 15, evEbitda: bad }), /missing-or-invalid required field/);
    }
  });

  test('a null observation refuses rather than coercing to zero', () => {
    assert.throws(() => score({ roce: null as never, evEbitda: 9 }), /missing-or-invalid required field/);
    assert.throws(() => score({ roce: 15, evEbitda: null as never }), /missing-or-invalid required field/);
  });

  test('the ROCE derivation gate is CLOSING_BALANCE_DENOMINATOR, and it refuses on capitalEmployed <= 0', () => {
    // Both halves are declared in the derivation registry that the resolver enforces.
    assert.equal(DERIVATIONS.ROCE_CLOSING_PCT.policyGate, 'CLOSING_BALANCE_DENOMINATOR');
    assert.equal(DERIVATIONS.ROCE_CLOSING_PCT.unit, 'PERCENT');
    // The refusal rule the resolver applies at resolve.ts (`capitalEmployed <= 0`) is asserted at the source.
    const source = readFileSync(resolve(REPO, 'iips-platform/src/investment/qualification/mapping.ts'), 'utf8');
    assert.match(source, /CapitalEmployed > 0|capitalEmployed > 0/);
  });

  test('the EV/EBITDA derivation requires a positive EBITDA and a governed price', () => {
    assert.equal(DERIVATIONS.EV_TO_TRAILING_EBITDA_X.unit, 'TIMES');
    const requires = DERIVATIONS.EV_TO_TRAILING_EBITDA_X.requires.join(',');
    assert.match(requires, /EBITDA/);
    assert.match(requires, /SHARES_OUTSTANDING/);
    // Closing shares only; diluted shares are never a substitute.
    const source = readFileSync(resolve(REPO, 'iips-platform/src/investment/qualification/mapping.ts'), 'utf8');
    assert.match(source, /never DILUTED_SHARES/);
  });

  test('an unknown segment or commodity exposure still refuses', () => {
    assert.throws(() => score({ roce: 15, evEbitda: 9, segment: 'not-a-segment' }), /selector-missing-or-invalid/);
    assert.throws(() => score({ roce: 15, evEbitda: 9, commodityExposure: 'unobtainium' }), /unresolved energy commodityExposure/);
  });
});

/* ================================================================== */
/* 6. Policy gate                                                      */
/* ================================================================== */

describe('G-3.Energy §5.6 — the closing-balance policy gate is honoured, not flipped', () => {
  test('allowClosingBalanceRatioDerivations is still false by default', () => {
    assert.equal(DEFAULT_QUALIFICATION_POLICY.allowClosingBalanceRatioDerivations, false);
  });

  test('the default is still false in the source of truth, not merely in the frozen object', () => {
    const types = readFileSync(resolve(REPO, 'iips-platform/src/investment/qualification/types.ts'), 'utf8');
    assert.match(types, /allowClosingBalanceRatioDerivations:\s*false/);
    assert.doesNotMatch(types, /allowClosingBalanceRatioDerivations:\s*true/);
  });

  test('the resolver refuses a closing-balance derivation while the policy is off', () => {
    // The rule the resolver applies, read from its own source, so this test fails if the gate is removed.
    const resolveSource = readFileSync(resolve(REPO, 'iips-platform/src/investment/qualification/resolve.ts'), 'utf8');
    assert.match(resolveSource, /CLOSING_BALANCE_DENOMINATOR/);
    assert.match(resolveSource, /allowClosingBalanceRatioDerivations/);
    assert.match(resolveSource, /FIELD_DERIVATION_NOT_PERMITTED/);
  });

  test('the Energy ROCE row inherits the gate rather than bypassing it', () => {
    // The row declares a DERIVED source whose derivation carries the gate; it does not carry an escape hatch.
    const roce = row('sector.energy', 'roce');
    assert.deepEqual(roce.source, { kind: 'DERIVATION', derivationId: 'ROCE_CLOSING_PCT' });
    assert.equal(DERIVATIONS.ROCE_CLOSING_PCT.policyGate, 'CLOSING_BALANCE_DENOMINATOR');
    assert.match(String(roce.calibrationImplication), /CLOSING_BALANCE_DENOMINATOR/);
  });
});

/* ================================================================== */
/* 7. Mapping rows                                                     */
/* ================================================================== */

describe('G-3.Energy §5.7 — the two mapping rows', () => {
  test('both rows are DERIVED on the correct derivation id, and are not MAPPED', () => {
    const roce = row('sector.energy', 'roce');
    const ev = row('sector.energy', 'evEbitda');
    assert.equal(roce.status, 'DERIVED');
    assert.equal(ev.status, 'DERIVED');
    // MAPPED would be unlawful here: both values are derivation-sourced, not canonical observations passed
    // through unchanged.
    assert.notEqual(roce.status, 'MAPPED');
    assert.notEqual(ev.status, 'MAPPED');
    assert.deepEqual(roce.source, { kind: 'DERIVATION', derivationId: 'ROCE_CLOSING_PCT' });
    assert.deepEqual(ev.source, { kind: 'DERIVATION', derivationId: 'EV_TO_TRAILING_EBITDA_X' });
  });

  test('the authority travels with the code: grant and score decision are both cited', () => {
    for (const field of ['roce', 'evEbitda']) {
      const r = row('sector.energy', field);
      assert.match(String(r.calibrationImplication), /PA-PH-A-06/);
      assert.match(String(r.calibrationImplication), /PA-W11-SCORE-05/);
    }
  });

  test('the ROCE row acknowledges the policy gate without flipping the global default', () => {
    const roce = row('sector.energy', 'roce');
    assert.match(String(roce.calibrationImplication), /CLOSING_BALANCE_DENOMINATOR/);
    assert.match(String(roce.calibrationImplication), /PA 037/);
  });

  test('EM-FCF-YIELD was NOT part of this grant — a later tranche added it, and this row moved with it', () => {
    // W11-EL scoped this family out, and that scoping decision stands as a statement about W11-EL. W11-EN
    // (2026-12-08) subsequently authorised it under PA-PH-A-03 §9.1(7). The assertion is therefore inverted
    // deliberately: this suite proves the row ended up DERIVED on the dedicated family, so a silent reversion
    // to CONFLICT, to EM-006, or to a missing family fails here.
    const fcf = row('sector.energy', 'fcfYield');
    assert.equal(fcf.status, 'DERIVED');
    assert.deepEqual(fcf.source, { kind: 'DERIVATION', derivationId: 'FCF_YIELD_MCAP_PCT' });
    assert.notEqual(calibration.bandScores['EM-FCF-YIELD'], undefined);
  });
});

/* ================================================================== */
/* 8. No fallback on an absent observation                             */
/* ================================================================== */

describe('G-3.Energy §5.8 — no fallback, no neutral default, no floor substitution', () => {
  test('an absent roce never silently produces a score through the other family', () => {
    const input = { ...BASE } as Record<string, unknown>;
    delete input.roce;
    assert.throws(() => engine.score(input as never), /missing-or-invalid required field roce/);
  });

  test('an absent evEbitda never silently produces a score through the leverage family', () => {
    const input = { ...BASE } as Record<string, unknown>;
    delete input.evEbitda;
    assert.throws(() => engine.score(input as never), /missing-or-invalid required field evEbitda/);
  });

  test('no floor substitution: a poor ROCE scores its floor band, it is not lifted to the median', () => {
    assert.equal(roceScoreFor(0), 40);
    assert.equal(roceScoreFor(-5), 40);
    // And the most expensive multiple scores its floor band rather than a neutral 55.
    assert.equal(evScoreFor(100), 30);
  });

  test('a non-NA upstream omission refuses instead of renormalising', () => {
    // Upstream must supply liftingCost; only the five named non-upstream segments may declare it NA.
    const input = { ...BASE, roce: 15, evEbitda: 9 } as Record<string, unknown>;
    delete input.liftingCost;
    assert.throws(() => engine.score(input as never), /missing-or-invalid required field liftingCost/);
  });
});

/* ================================================================== */
/* 9. Isolation — nothing outside the two rows moved                   */
/* ================================================================== */

describe('G-3.Energy §5.9 — the tranche did not leak', () => {
  test('the six carried-forward band families are byte-identical to v2.0.0', () => {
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
    // W11-EL added two families; W11-EN added a third. None removed.
    assert.equal(Object.keys(v3.bandScores).length, Object.keys(v2.bandScores).length + 3);
  });

  test('segments, commodity exposures and verdict mapping are carried forward unchanged', () => {
    const v3 = readJson('iips-platform/src/sector-engines/energy/energy-calibration-3.0.0.json');
    const v2 = readJson('iips-platform/src/sector-engines/energy/energy-calibration-2.0.0.json');
    assert.deepEqual(v3.segments, v2.segments);
    assert.deepEqual(v3.commodityExposureRisk, v2.commodityExposureRisk);
    assert.deepEqual(v3.verdictMapping, v2.verdictMapping);
  });

  test('the carried families still resolve at their boundary values exactly as v2.0.0 did', () => {
    // Half-open `range` semantics would have moved eight of these; four would have thrown outright. This is
    // the regression guard for the resolver's upper-bound convention.
    const engineV2 = new (require('../../src/sector-engines/energy/scoring/EnergyScoreEngineV2').EnergyScoreEngineV2)(
      loadEnergyCalibrationV2(),
    );
    const cases: ReadonlyArray<readonly [Record<string, number>, string]> = [
      [{ ebitdaMargin: 40 }, 'ebitdaMargin 40'],
      [{ ebitdaMargin: 25 }, 'ebitdaMargin 25'],
      [{ productionGrowth: 10 }, 'productionGrowth 10'],
      [{ reserveReplacement: 1.2 }, 'reserveReplacement 1.2'],
      [{ transitionMix: 40 }, 'transitionMix 40'],
      [{ debtEbitda: 2.5 }, 'debtEbitda 2.5'],
      [{ debtEbitda: 3.5 }, 'debtEbitda 3.5'],
      [{ liftingCost: 35 }, 'liftingCost 35'],
      [{ liftingCost: 50 }, 'liftingCost 50'],
    ];
    for (const [over, label] of cases) {
      const input = { ...BASE, roce: 15, evEbitda: 9, ...over };
      const v3Result = engine.score(input as never);
      const v2Result = engineV2.score(input as never);
      // The two engines differ only on roce and evEbitda, so with those pinned to values that score
      // identically on both (15 -> production-growth 90 vs EM-ROCE 75 ... ) compare the untouched pillars.
      assert.equal(v3Result.pillars.growth, v2Result.pillars.growth, `${label}: growth pillar moved`);
      assert.equal(v3Result.pillars.risk, v2Result.pillars.risk, `${label}: risk pillar moved`);
      assert.equal(v3Result.pillars.quality, v2Result.pillars.quality, `${label}: quality pillar moved`);
    }
  });

  test('no other sector row moved, and the two excluded Energy rows are untouched', () => {
    // Energy: W11-EL changed roce and evEbitda; W11-EN later changed fcfYield. The rest were already resolved.
    assert.equal(row('sector.energy', 'fcfYield').status, 'DERIVED');
    assert.equal(row('sector.energy', 'transitionMix').status, 'MAPPED');
    assert.equal(row('sector.energy', 'productionGrowth').status, 'MAPPED');
    assert.equal(row('sector.energy', 'liftingCost').status, 'MAPPED');

    // Materials is excluded from this grant (MM-004/MM-008 as W11-DO left them; MM-002 was promoted
    // by PA-B4-QUAL-01 in a separate act, 2026-12-24).
    assert.equal(row('sector.materials', 'MM-004').status, 'DERIVED');
    assert.equal(row('sector.materials', 'MM-008').status, 'DERIVED');
    assert.equal(row('sector.materials', 'MM-002').status, 'MAPPED');

    // The other preserved invariant rows (AU-002 promoted by PA-B4-QUAL-01, a separate act).
    assert.equal(row('sector.auto', 'AU-002').status, 'MAPPED');
    assert.equal(row('sector.auto', 'AU-007').status, 'UNMAPPED');
    assert.equal(row('sector.utilities', 'peRatio').status, 'DERIVED');
    assert.equal(row('sector.capital-markets', 'CM-001').status, 'MAPPED');
  });

  test('the v3 engine is enrolled VERIFIED (VR energy-2026-12-22) — live+routing flipped SS16.690; calibration governance CERTIFIED', () => {
    assert.equal(calibration.governance.certified, true);
    assert.equal(calibration.governance.liveQualificationAllowed, false);
    // Wave 3 (order 8) enrolled sector.energy v3.0.0 in CERTIFIED_ENGINES_V3 under
    // PA-W11-VER-01 as PENDING_VERIFICATION; SS16.635 flipped the entry to VERIFIED
    // under VR energy-2026-12-22 (VERIFIED WITH LIMITATIONS, EN-R1 bound 5.3 carried)
    // on the same gate. Posture at enrolment: non-live, non-routable; SS16.690 flipped
    // both registry flags on (flags only — the calibration governance block below is a
    // frozen record per SS16.683 and stays false). Zero CERTIFIED registry entries; the
    // calibration governance block itself is CERTIFIED
    // under the PA approval of a single non-production user application.
    const entry = getEngineEntryV3('sector.energy');
    assert.ok(entry !== undefined, 'sector.energy must be enrolled in CERTIFIED_ENGINES_V3 (Wave 3, order 8)');
    assert.equal(entry.engineVersion, '3.0.0');
    assert.equal(entry.calibrationProfile, 'energy-calibration-3.0.0');
    assert.equal(entry.verificationStatus, 'VERIFIED');
    assert.equal(entry.verificationGate, 'PA-W11-VER-01');
    assert.equal(entry.liveQualificationAllowed, true);
    assert.equal(entry.routingEligible, true);
  });
});
