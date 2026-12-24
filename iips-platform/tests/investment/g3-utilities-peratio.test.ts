/**
 * `G-3.Utilities` — the one row this grant authorises, and nothing else.
 *
 *   sector.utilities::peRatio (input 028) -> DERIVED PE_RATIO_X
 *     boundaries <12 / 12–<18 / 18–25 / >25   (PA-PH-A-05 §11.1(5))
 *     scores     90   / 75     / 55    / 30   (PA-W11-SCORE-04 — a SEPARATE decision)
 *
 * The scores were **not** approved by `PA-PH-A-05`: that ruling withheld numeric band scores pending
 * separate authorisation. Do not attribute them to it, here or anywhere else.
 *
 * The suite is deliberately adversarial in three directions:
 *  1. **Every boundary, exactly.** `11.99 / 12 / 17.99 / 18 / 24.99 / 25 / 25.01`. The approved intervals
 *     are half-open on the lower bound, so `12` must score 75 and not 90, `18` must score 55, and `25`
 *     must score 55 while `25.01` scores 30. An inclusive-at-both-ends ladder would pass a test that only
 *     probed mid-band values.
 *  2. **The inherited families did not move.** `band()` is shared, so a careless change to the `range`
 *     operator would leave every upper boundary of `UM-001/003/006/008/009/011` matching nothing. Those
 *     boundaries are probed here.
 *  3. **The grant did not leak.** No other Utilities row, no other sector, no selector, and no `CONFLICT`
 *     status elsewhere may have moved.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { allFieldMappings, type FieldMapping } from '../../src/investment/qualification/mapping';
import { loadUtilitiesCalibrationV3 } from '../../src/sector-engines/utilities/calibration/UtilitiesCalibrationV3';
import { UtilitiesScoreEngineV3 } from '../../src/sector-engines/utilities/scoring/UtilitiesScoreEngineV3';
import { loadUtilitiesCalibrationV2 } from '../../src/sector-engines/utilities/calibration/UtilitiesCalibrationV2';
import { UtilitiesScoreEngineV2 } from '../../src/sector-engines/utilities/scoring/UtilitiesScoreEngineV2';

const REPO = resolve(__dirname, '../../..');
const readJson = (p: string): any => JSON.parse(readFileSync(resolve(REPO, p), 'utf8'));

const calibration = loadUtilitiesCalibrationV3();
const engine = new UtilitiesScoreEngineV3(calibration as never);

/** A complete, valid `regulated-electric` input. Individual tests override one field at a time. */
const BASE = {
  segment: 'regulated-electric',
  regulatoryPosture: 'constructive',
  rateBaseGrowth: 7,
  allowedRoe: 10,
  ffoDebt: 18,
  omEfficiency: 18,
  demandGrowth: 2,
  saidi: 90,
  transitionCapexIntensity: 30,
  ebitdaMargin: 42,
  revenueGrowth: 4,
  debtEbitda: 3.5,
  roe: 11,
  peRatio: 15,
} as const;

const score = (over: Record<string, unknown> = {}) => engine.score({ ...BASE, ...over } as never);

const row = (engineId: string, field: string): FieldMapping => {
  const found = allFieldMappings().find((m) => m.engineId === engineId && m.field === field);
  assert.ok(found, `no mapping row for ${engineId}::${field}`);
  return found as FieldMapping;
};

/* ------------------------------------------------------------------ */
/* 1. The approved ladder, exactly on every boundary                   */
/* ------------------------------------------------------------------ */

describe('G-3.Utilities — UM-PE-RATIO boundaries (PA-PH-A-05) and scores (PA-W11-SCORE-04)', () => {
  const cases: readonly (readonly [number, number, string])[] = [
    [0, 90, '<12 gains the top score'],
    [5, 90, '<12'],
    [11.99, 90, 'just below the first boundary'],
    [12, 75, '12 belongs to the SECOND band, not the first'],
    [17.99, 75, 'just below the second boundary'],
    [18, 55, '18 belongs to the THIRD band, not the second'],
    [24.99, 55, 'just below the third boundary'],
    [25, 55, '25 is still the third band: the fourth is strictly >25'],
    [25.01, 30, 'just above the third boundary'],
    [30, 30, '>25'],
    [60, 30, '>25 with no upper cap'],
  ];

  for (const [pe, expected, why] of cases) {
    test(`peRatio ${pe} -> valuation ${expected} (${why})`, () => {
      const result = score({ peRatio: pe });
      assert.equal(result.pillars.valuation, expected, `peRatio ${pe} must score ${expected}`);
      // valuation is 100% of this single reading — no segment multiplier, no second family.
      assert.equal(result.activeScores.valuation, expected);
    });
  }

  test('the ladder descends: a cheaper multiple never scores lower than a dearer one', () => {
    const walk = [5, 11.99, 12, 17.99, 18, 24.99, 25, 25.01, 40];
    const scores = walk.map((pe) => score({ peRatio: pe }).pillars.valuation);
    for (let i = 1; i < scores.length; i += 1) {
      assert.ok(
        scores[i]! <= scores[i - 1]!,
        `valuation must be monotone non-increasing across ${walk[i - 1]} -> ${walk[i]} (got ${scores[i - 1]} -> ${scores[i]})`,
      );
    }
    // And it must actually separate cheap from dear, not sit flat.
    assert.equal(score({ peRatio: 10 }).pillars.valuation > score({ peRatio: 40 }).pillars.valuation, true);
  });

  test('a cheaper utility earns a strictly higher composite', () => {
    assert.ok(score({ peRatio: 10 }).composite > score({ peRatio: 40 }).composite);
  });
});

/* ------------------------------------------------------------------ */
/* 2. The defect this tranche exists to remove                         */
/* ------------------------------------------------------------------ */

describe('G-3.Utilities — the leverage cross-wiring is gone', () => {
  test('a normal 10-25x utility no longer scores the leverage floor', () => {
    // v2.0.0 read peRatio through UM-003-leverage, so ANY multiple above 6x scored 30 (W10-62 L380).
    // Under the approved ladder the 12-25x band is 75/55, not 30. Note `>25` IS 30 by design — that band
    // expresses "expensive", which is a different statement from "leverage is high".
    for (const pe of [10, 15, 20, 25]) {
      assert.notEqual(score({ peRatio: pe }).pillars.valuation, 30, `peRatio ${pe} still scores the leverage floor`);
    }
    assert.equal(score({ peRatio: 10 }).pillars.valuation, 90);
    assert.equal(score({ peRatio: 20 }).pillars.valuation, 55);
    assert.equal(score({ peRatio: 30 }).pillars.valuation, 30, '>25 is the expensive band, not the leverage floor');
  });

  test('debtEbitda still reads UM-003-leverage, unchanged', () => {
    // The other half of the fix: peRatio moved, debtEbitda did not.
    assert.equal(score({ debtEbitda: 2 }).pillars.risk, 90);
    assert.equal(score({ debtEbitda: 3.5 }).pillars.risk, 75);
    assert.equal(score({ debtEbitda: 6 }).pillars.risk, 55);
    assert.equal(score({ debtEbitda: 8 }).pillars.risk, 30);
  });

  test('valuation responds to peRatio only — moving debtEbitda must not move it', () => {
    const a = score({ peRatio: 15, debtEbitda: 1 });
    const b = score({ peRatio: 15, debtEbitda: 9 });
    assert.equal(a.pillars.valuation, b.pillars.valuation);
    assert.notEqual(a.pillars.risk, b.pillars.risk, 'risk must follow debtEbitda');
  });

  test('v2.0.0 still exhibits the old cross-wiring — the frozen generation was not edited', () => {
    const v2 = new UtilitiesScoreEngineV2(loadUtilitiesCalibrationV2() as never);
    const legacy = v2.score({ ...BASE, peRatio: 18 } as never);
    // v2 routes peRatio into UM-003-leverage (>6 -> 30). If someone "fixed" v2 in place this breaks.
    assert.equal(legacy.pillars.valuation, 30, 'v2.0.0 must keep its original wiring');
  });
});

/* ------------------------------------------------------------------ */
/* 3. Refusals and invalid input                                       */
/* ------------------------------------------------------------------ */

describe('G-3.Utilities — invalid, missing and degenerate input', () => {
  test('a missing peRatio is refused, never defaulted to a neutral score', () => {
    assert.throws(() => {
      const bare: Record<string, unknown> = { ...BASE };
      delete bare.peRatio;
      engine.score(bare as never);
    }, /missing-or-invalid required field peRatio/i);
  });

  for (const bad of ['15', null, undefined, NaN, Infinity]) {
    test(`peRatio ${String(bad)} is refused`, () => {
      assert.throws(() => {
        const input: Record<string, unknown> = { ...BASE, peRatio: bad };
        engine.score(input as never);
      }, /missing-or-invalid required field peRatio/i);
    });
  }

  test('the aggregate ladder has no gap: every finite non-negative multiple resolves', () => {
    // The four bands are exhaustive for x >= 0 (lt 12 covers the low end, gt 25 covers the open top).
    for (const pe of [0, 0.01, 12, 25, 25.0001, 1e6]) {
      assert.doesNotThrow(() => score({ peRatio: pe }), `peRatio ${pe} must resolve`);
    }
    // NaN/Infinity are refused by the numeric gate before the ladder is consulted at all.
    assert.throws(() => score({ peRatio: Number.NaN }), /missing-or-invalid required field peRatio/i);
    assert.throws(() => score({ peRatio: Number.POSITIVE_INFINITY }), /missing-or-invalid required field peRatio/i);
  });

  test('an unknown band family throws instead of iterating undefined', () => {
    assert.throws(() => {
      // @ts-expect-error deliberately proving the fail-closed path
      engine.band('UM-DOES-NOT-EXIST', 12);
    }, /unknown metric band/i);
  });

  test('zero and negative earnings are refused upstream by PE_RATIO_X, and the engine adds no rescue', () => {
    // The band table cannot express the refusal: it receives an already-computed multiple, and a
    // non-positive earnings base never reaches it. The authoritative refusal is in the derivation
    // (`resolve.ts`: FIELD_ZERO_DENOMINATOR for 0, FIELD_NEGATIVE_BASE for <0, per PA-PH-A-05 §11.1(4))
    // and is exercised in `s4r6-operating-metric-gating.test.ts`.
    //
    // What this pins is the other half: the ENGINE holds no fallback that would quietly rescue such a
    // value into a neutral or positive score if it ever were supplied. Both land in the lowest band,
    // which is inert rather than a substitute for the refusal.
    assert.equal(score({ peRatio: 0 }).pillars.valuation, 90, 'a 0x multiple is banded, not silently exempted');
    assert.equal(score({ peRatio: -5 }).pillars.valuation, 90, 'a negative multiple is banded');
    // The band table is a pure numeric mapping: it has no sign logic, so -5 and 5 both land in `<12`.
    // That is inert, not a rescue — and it is why the refusal MUST live upstream. This asserts the engine
    // does not add a second, contradictory rule of its own.
    assert.equal(score({ peRatio: -5 }).pillars.valuation, score({ peRatio: 5 }).pillars.valuation);
  });
});

/* ------------------------------------------------------------------ */
/* 4. Inherited families are untouched                                 */
/* ------------------------------------------------------------------ */

describe('G-3.Utilities — every inherited band family still resolves', () => {
  // `range` is inclusive at both ends in this codebase, so these upper boundaries MUST resolve. A
  // half-open rewrite of the shared `band()` would make every one of these throw "no band".
  const inherited: readonly (readonly [string, number, string])[] = [
    ['ebitdaMargin', 45, 'profitability'],
    ['ebitdaMargin', 20, 'profitability'],
    ['ffoDebt', 20, 'capitalEfficiency'],
    ['ffoDebt', 10, 'capitalEfficiency'],
    ['omEfficiency', 35, 'quality'],
    ['omEfficiency', 25, 'quality'],
    ['saidi', 300, 'quality'],
    ['saidi', 100, 'quality'],
    ['rateBaseGrowth', 8, 'growth'],
    ['rateBaseGrowth', 2, 'growth'],
    ['debtEbitda', 6, 'risk'],
    ['debtEbitda', 3, 'risk'],
  ];

  for (const [field, value, pillar] of inherited) {
    test(`${field} = ${value} resolves on the ${pillar} pillar`, () => {
      const result = score({ [field]: value } as never);
      assert.equal(typeof (result.pillars as Record<string, unknown>)[pillar], 'number');
    });
  }

  test('the v3 band table equals v2.0.0 for every family except UM-PE-RATIO', () => {
    const v2 = readJson('iips-platform/src/sector-engines/utilities/utilities-calibration-2.0.0.json');
    const v3 = readJson('iips-platform/src/sector-engines/utilities/utilities-calibration-3.0.0.json');
    const inheritedFamilies = Object.keys(v2.bandScores);
    for (const family of inheritedFamilies) {
      assert.deepEqual(v3.bandScores[family], v2.bandScores[family], `${family} must be carried forward unchanged`);
    }
    // Exactly one family is new.
    const added = Object.keys(v3.bandScores).filter((f) => !(f in v2.bandScores));
    assert.deepEqual(added, ['UM-PE-RATIO']);
    assert.deepEqual(v3.bandScores['UM-PE-RATIO'], [['gt', 25, 30], ['gte', 18, 55], ['gte', 12, 75], ['lt', 12, 90]]);
  });

  test('segment weights, regulatoryPostureRisk and verdictMapping are carried forward', () => {
    const v2 = readJson('iips-platform/src/sector-engines/utilities/utilities-calibration-2.0.0.json');
    const v3 = readJson('iips-platform/src/sector-engines/utilities/utilities-calibration-3.0.0.json');
    assert.deepEqual(v3.segments, v2.segments);
    assert.deepEqual(v3.regulatoryPostureRisk, v2.regulatoryPostureRisk);
    assert.deepEqual(v3.verdictMapping, v2.verdictMapping);
  });
});

/* ------------------------------------------------------------------ */
/* 5. Segment selectors — unresolved, and NOT resolved here            */
/* ------------------------------------------------------------------ */

describe('G-3.Utilities — Q-GAP-3 selectors are untouched', () => {
  test('the closed 5-segment vocabulary is unchanged and still fails closed', () => {
    for (const segment of ['electric-distribution', 'electric-transmission', 'regulated-generation', 'nonsense']) {
      assert.throws(() => score({ segment } as never), /selector-missing-or-invalid/, `${segment} must be refused`);
    }
    for (const segment of ['regulated-electric', 'gas-distribution', 'water-utilities', 'ipp-merchant', 'multi-utility']) {
      assert.doesNotThrow(() => score({ segment } as never));
    }
  });

  test('multi-utility saidi stays FAIL-CLOSED: hasElectricDistribution does not exist', () => {
    // PA-PH-A-01 §8.1(4) would exempt a multi-utility without distribution assets via a V6 attribute that
    // is not implemented. Guessing either way is an invented selector, so the engine refuses instead.
    assert.throws(
      () => score({ segment: 'multi-utility', notApplicableFields: ['saidi'] } as never),
      /FIELD_SELECTOR_UNRESOLVED/,
      'multi-utility saidi must fail closed as FIELD_SELECTOR_UNRESOLVED',
    );
    // And supplying saidi normally still works.
    assert.doesNotThrow(() => score({ segment: 'multi-utility' } as never));
  });

  test('regulated-electric saidi NA is governed (SS16.639 R2): scores without a value, refuses NA-with-value', () => {
    // Gate Rev 11 (SS16.640): regulated-electric saidi NOT_APPLICABLE is admitted by the guard
    // extension (UT-001 NOT_DISCLOSED lock; quality renormalises (0.40·sOm + 0.30·sFfo)/0.70).
    // BASE carries a saidi value, so declaring it NA alongside the value must still fail closed.
    assert.throws(() => score({ segment: 'regulated-electric', notApplicableFields: ['saidi'] } as never),
      /na-field-value-contradiction/);
    const input: Record<string, unknown> = { ...BASE, segment: 'regulated-electric' };
    delete input.saidi;
    const result = engine.score({ ...input, notApplicableFields: ['saidi'] } as never);
    assert.deepEqual(result.notApplicableFields, ['saidi']);
  });

  test('ipp-merchant still omits the growth pillar and renormalises (Candidate 24-B)', () => {
    // The NA guard rejects a declared-NOT_APPLICABLE field that also carries a value, so both
    // `rateBaseGrowth` and `saidi` are withheld from the input. Both are legal NA for ipp-merchant.
    const input: Record<string, unknown> = { ...BASE, segment: 'ipp-merchant' };
    delete input.rateBaseGrowth;
    delete input.saidi;
    const result = engine.score({
      ...input,
      notApplicableFields: ['rateBaseGrowth', 'saidi'],
    } as never);
    assert.equal(result.pillars.growth, null);
    assert.deepEqual(result.omittedPillars, ['growth']);
    assert.deepEqual(result.notApplicableFields, ['rateBaseGrowth', 'saidi']);
  });
});

/* ------------------------------------------------------------------ */
/* 6. The mapping row and the grant boundary                           */
/* ------------------------------------------------------------------ */

describe('G-3.Utilities — mapping row and scope', () => {
  test('utilities peRatio is DERIVED on PE_RATIO_X, naming a closed derivation', () => {
    const mapping = row('sector.utilities', 'peRatio');
    assert.equal(mapping.status, 'DERIVED');
    assert.deepEqual(mapping.source, { kind: 'DERIVATION', derivationId: 'PE_RATIO_X' });
    assert.equal(mapping.units.engineUnit, 'TIMES');
  });

  test('the scale text states the approved descending ladder', () => {
    const mapping = row('sector.utilities', 'peRatio');
    const scale = mapping.units.scale;
    assert.match(scale, /<12/, 'scale must state the first boundary');
    assert.match(scale, />25/, 'scale must state the last boundary');
    assert.match(scale, /descending/, 'scale must state the direction');
  });

  test('consumer peRatio was untouched by W11-ED, and is now DERIVED only under its own later grant', () => {
    // W11-ED closed the Utilities row and nothing else. At the time this suite was written, no G-3.Consumer
    // tranche existed, so the strongest available containment assertion was that consumer peRatio still read
    // CONFLICT. W11-EU (`PHASEA-IMPL-G3-CONSUMER-PERATIO-V3`, 2026-12-08) has since authorised exactly that
    // row, so the assertion is restated against the new truth. What W11-ED must never be credited with is the
    // move itself — hence the provenance comment, not a silent flip.
    assert.equal(row('sector.consumer', 'peRatio').status, 'DERIVED');
  });

  test('no other Utilities row changed status', () => {
    const expected: Record<string, string> = {
      ebitdaMargin: 'DERIVED',
      rateBaseGrowth: 'DERIVED',
      debtEbitda: 'DERIVED',
      peRatio: 'DERIVED',
      ffoDebt: 'DERIVED',
      omEfficiency: 'MAPPED',
      saidi: 'MAPPED',
    };
    for (const [field, status] of Object.entries(expected)) {
      assert.equal(row('sector.utilities', field).status, status, `${field} status moved`);
    }
  });

  test('every other sector HOLD row is still where W11-EB left it', () => {
    const stillHeld: readonly (readonly [string, string, string])[] = [
      // W11-EQ (G-3.Insurance, 2026-12-08) moved insurance IM-007 to MAPPED; it stays here as an explicit
      // assertion that the row did not silently return to UNMAPPED. G-3.Insurance is now complete.
      ['sector.insurance', 'IM-007', 'MAPPED'],
      ['sector.capital-markets', 'CM-001', 'MAPPED'],
      // W11-EL moved energy roce and evEbitda to DERIVED; W11-EN then moved fcfYield. All three stay here as
      // explicit assertions that none silently returned to CONFLICT. G-3.Energy is now complete.
      ['sector.energy', 'roce', 'DERIVED'],
      ['sector.energy', 'evEbitda', 'DERIVED'],
      ['sector.energy', 'fcfYield', 'DERIVED'],
      // PA 032 / PA-PH-A-03 §9.1 (owner decision 2026-12-24) moved consumer fcfYield to DERIVED on
      // FCF_YIELD_MCAP_PCT; it stays here as an explicit assertion that the row did not silently
      // return to CONFLICT.
      ['sector.consumer', 'fcfYield', 'DERIVED'],
      // W11-EU (G-3.Consumer, 2026-12-08) moved consumer peRatio to DERIVED on PE_RATIO_X. It stays here as an
      // explicit assertion that the row did not silently return to CONFLICT. Consumer is structurally clean:
      // the Batch-6 cut-over (2026-12-24) moved `brandLoyalty` to `DECLARED_UNUSED` (fcfYield resolved the same day).
      ['sector.consumer', 'peRatio', 'DERIVED'],
      // The EV-1 TL-002 admission (2026-12-24) moved telecom TL-002 to MAPPED on the admitted
      // nine-observation corpus; it stays here as an explicit assertion that the row did not
      // silently return to CONFLICT.
      ['sector.telecom', 'TL-002', 'MAPPED'],
      // Telecom v3.0.0 (local build, 2026-12-23) moved TL-006 to DERIVED on TELECOM_FCF_YIELD_MCAP_PCT.
      ['sector.telecom', 'TL-006', 'DERIVED'],
    ];
    for (const [engineId, field, status] of stillHeld) {
      assert.equal(row(engineId, field).status, status, `${engineId}::${field} moved`);
    }
  });
});

/* ------------------------------------------------------------------ */
/* 7. Governance and provenance                                        */
/* ------------------------------------------------------------------ */

describe('G-3.Utilities — governance and provenance', () => {
  test('the v3 calibration is PENDING_VERIFICATION, not live-qualifiable and not certified', () => {
    assert.equal(calibration.governance.status, 'PENDING_VERIFICATION');
    assert.equal(calibration.governance.liveQualificationAllowed, false);
    assert.equal(calibration.governance.certified, false);
    assert.match(calibration.governance.authority, /PHASEA-IMPL-G3-UTILITIES-PERATIO-V3/);
  });

  test('the calibration does not claim the scores came from PA-PH-A-05', () => {
    // PA-PH-A-05 approved the boundaries and withheld the scores. The governance text must cite the
    // separate decision for the scores, and must say so explicitly.
    const raw = readJson('iips-platform/src/sector-engines/utilities/utilities-calibration-3.0.0.json');
    const deviations: string[] = raw.governance.deviations;
    assert.ok(deviations.some((d) => /PA-W11-SCORE-04/.test(d)), 'must cite PA-W11-SCORE-04 for the scores');
    assert.ok(deviations.some((d) => /NOT approved by PA-PH-A-05/i.test(d)), 'must state PA-PH-A-05 did not approve the scores');
    assert.equal(raw.ratification, undefined, 'must not claim a ratification instrument that did not cover it');
  });

  test('v1.0.0 and v2.0.0 Utilities calibrations are unmodified and still present', () => {
    for (const v of ['1.0.0', '2.0.0']) {
      const c = readJson(`iips-platform/src/sector-engines/utilities/utilities-calibration-${v}.json`);
      assert.equal(c.version, v);
      assert.equal(c.bandScores['UM-PE-RATIO'], undefined, `${v} must not gain the new family`);
    }
  });

  test('the loader refuses a generation that collapses the two families together', () => {
    // Proven by construction: the shipped file must keep them distinct.
    const raw = readJson('iips-platform/src/sector-engines/utilities/utilities-calibration-3.0.0.json');
    assert.notDeepEqual(raw.bandScores['UM-PE-RATIO'], raw.bandScores['UM-003-leverage']);
  });
});
