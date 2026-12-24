/**
 * `G-3.Materials` — the two rows this grant authorises, and nothing else.
 *
 *   sector.materials::MM-004 (input 060) -> DERIVED ROCE_CLOSING_PCT
 *     approved ladder <8 → 40 / 8–14 → 60 / 14–20 → 75 / ≥20 → 90   (PA-PH-A-06 §12.1(2))
 *
 *   sector.materials::MM-008 (input 062) -> DERIVED EV_TO_TRAILING_EBITDA_X
 *     approved subsegment ladders, steel/aluminium | cement | diversified  (PA-PH-A-06 §12.1(1))
 *
 * The suite is deliberately adversarial in two directions:
 *  1. It proves the approved behaviour is reached — valid, missing, invalid and **exactly on every
 *     boundary**, since a `range` op that is inclusive at both ends would make `8` score 60 *and* 75.
 *  2. It proves the grant **did not leak** — every other sector and every other Materials row must be
 *     unchanged. A tranche that quietly moved `MM-007` or `sector.energy::roce` would still pass a
 *     test suite that only looked at MM-004/MM-008.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { allFieldMappings, type FieldMapping } from '../../src/investment/qualification/mapping';
import { loadMaterialsCalibrationV3 } from '../../src/sector-engines/materials/calibration/MaterialsCalibrationV3';
import { MaterialsScoreEngineV3 } from '../../src/sector-engines/materials/scoring/MaterialsScoreEngineV3';

const REPO = resolve(__dirname, '../../..');
const readJson = (p: string): any => JSON.parse(readFileSync(resolve(REPO, p), 'utf8'));

const calibration = loadMaterialsCalibrationV3();
const engine = new MaterialsScoreEngineV3(calibration);

/** A complete, valid steel/integrated input. Individual tests override one field at a time. */
const BASE = {
  'MM-001': 65,
  'MM-002': 3200,
  'MM-003': 8,
  'MM-004': 16,
  'MM-005': 2.5,
  'MM-006': 12,
  'MM-007': 2,
  'MM-008': 6,
  subsegment: 'steel',
  archetype: 'integrated',
} as const;

const score = (over: Record<string, unknown> = {}) =>
  engine.score({ ...BASE, ...over } as never);

const row = (engineId: string, field: string): FieldMapping => {
  const found = allFieldMappings().find((m) => m.engineId === engineId && m.field === field);
  assert.ok(found, `no mapping row for ${engineId}::${field}`);
  return found as FieldMapping;
};

/* ------------------------------------------------------------------ */
/* 1. The mapping rows                                                 */
/* ------------------------------------------------------------------ */

describe('G-3.Materials — mapping rows', () => {
  test('MM-004 and MM-008 are DERIVED on the approved canonical metrics', () => {
    const mm004 = row('sector.materials', 'MM-004');
    const mm008 = row('sector.materials', 'MM-008');
    assert.equal(mm004.status, 'DERIVED');
    assert.equal(mm008.status, 'DERIVED');
    assert.deepEqual(mm004.source, { kind: 'DERIVATION', derivationId: 'ROCE_CLOSING_PCT' });
    assert.deepEqual(mm008.source, { kind: 'DERIVATION', derivationId: 'EV_TO_TRAILING_EBITDA_X' });
  });

  test('the rows cite the grant and the approved policy, so the authority travels with the code', () => {
    for (const field of ['MM-004', 'MM-008']) {
      const r = row('sector.materials', field);
      assert.match(String(r.calibrationImplication), /PHASEA-IMPL-G3-MATERIALS-V3/);
      assert.match(String(r.calibrationImplication), /PA-PH-A-06/);
    }
  });

  test('MM-004 acknowledges the closing-balance gate without flipping the global default', () => {
    const mm004 = row('sector.materials', 'MM-004');
    assert.match(String(mm004.calibrationImplication), /CLOSING_BALANCE_DENOMINATOR/);
    assert.match(String(mm004.calibrationImplication), /allowClosingBalanceRatioDerivations/);
    // The default must stay false: the policy act required an acknowledgment, not a flag change.
    const types = readFileSync(resolve(REPO, 'iips-platform/src/investment/qualification/types.ts'), 'utf8');
    assert.match(types, /allowClosingBalanceRatioDerivations:\s*false/);
  });
});

/* ------------------------------------------------------------------ */
/* 2. MM-004 — the approved cyclical ladder, boundary by boundary      */
/* ------------------------------------------------------------------ */

describe('G-3.Materials — MM-004 approved ladder', () => {
  test('each band scores exactly as approved', () => {
    assert.equal(engine.band('MM-004', 5), 40);
    assert.equal(engine.band('MM-004', 11), 60);
    assert.equal(engine.band('MM-004', 16), 75);
    assert.equal(engine.band('MM-004', 24), 90);
  });

  test('every boundary resolves to exactly one band, lower-inclusive and upper-exclusive', () => {
    // 8 belongs to 8-14 (60), not to <8 (40); 14 to 14-20 (75); 20 to >=20 (90).
    assert.equal(engine.band('MM-004', 7.999), 40);
    assert.equal(engine.band('MM-004', 8), 60, 'boundary 8 must open the 8-14 band');
    assert.equal(engine.band('MM-004', 13.999), 60);
    assert.equal(engine.band('MM-004', 14), 75, 'boundary 14 must open the 14-20 band');
    assert.equal(engine.band('MM-004', 19.999), 75);
    assert.equal(engine.band('MM-004', 20), 90, 'boundary 20 must open the >=20 band');
  });

  test('a mid-range ROCE is not scored at the floor, which the old ladder would have done', () => {
    // The v1.0.0 <25 band scored a typical Indian steel/cement ROCE of 16 % at 40. The approved
    // ladder scores the same value 75. This is the defect the grant exists to fix.
    assert.equal(engine.band('MM-004', 16), 75);
    const result = score({ 'MM-004': 16 });
    assert.ok(result.pillars.profitability > 40, `profitability ${result.pillars.profitability} not lifted`);
  });

  test('the ladder is monotone non-decreasing in ROCE across the full range', () => {
    let previous = -1;
    for (let v = 0; v <= 60; v += 0.5) {
      const s = engine.band('MM-004', v);
      assert.ok(s >= previous, `MM-004 reversed at ${v}: ${previous} -> ${s}`);
      previous = s;
    }
  });

  test('every declared band is reachable', () => {
    const reached = new Set<number>();
    for (let v = 0; v <= 60; v += 0.25) reached.add(engine.band('MM-004', v));
    assert.deepEqual([...reached].sort((a, b) => a - b), [40, 60, 75, 90]);
  });

  test('a negative ROCE is refused, not banded', () => {
    assert.throws(() => score({ 'MM-004': -1 }), /invalid-negative MM-004/);
  });

  /* PA-W11-SCORE-08 §7: renormalising a missing figure away could lift the composite. */
  test('a missing ROCE is refused, not renormalised away', () => {
    assert.throws(() => score({ 'MM-004': undefined }), /missing-or-invalid required field MM-004/);
  });

  test('a non-finite ROCE is refused, never scored as zero', () => {
    for (const bad of [null, Number.NaN, Number.POSITIVE_INFINITY, '16']) {
      assert.throws(() => score({ 'MM-004': bad }), /missing-or-invalid required field MM-004/, String(bad));
    }
  });
});

/* ------------------------------------------------------------------ */
/* 3. MM-008 — the approved subsegment ladders                         */
/* ------------------------------------------------------------------ */

describe('G-3.Materials — MM-008 approved subsegment ladders', () => {
  test('steel and aluminium share the approved ladder', () => {
    for (const sub of ['steel', 'aluminium']) {
      assert.equal(engine.band('MM-008', 4, sub), 90);
      assert.equal(engine.band('MM-008', 6, sub), 75);
      assert.equal(engine.band('MM-008', 8, sub), 55);
      assert.equal(engine.band('MM-008', 12, sub), 35);
    }
  });

  test('cement uses its own approved ladder', () => {
    assert.equal(engine.band('MM-008', 7, 'cement'), 90);
    assert.equal(engine.band('MM-008', 10, 'cement'), 75);
    assert.equal(engine.band('MM-008', 14, 'cement'), 55);
    assert.equal(engine.band('MM-008', 20, 'cement'), 35);
  });

  test('diversified uses its own approved ladder', () => {
    assert.equal(engine.band('MM-008', 4, 'diversified'), 90);
    assert.equal(engine.band('MM-008', 6, 'diversified'), 75);
    assert.equal(engine.band('MM-008', 9, 'diversified'), 55);
    assert.equal(engine.band('MM-008', 12, 'diversified'), 35);
  });

  test('every boundary of every subsegment ladder is exact', () => {
    const cases: readonly (readonly [string, number, number])[] = [
      ['steel', 4.999, 90], ['steel', 5, 75], ['steel', 7.499, 75], ['steel', 7.5, 55],
      ['steel', 9.999, 55], ['steel', 10, 35],
      ['cement', 7.999, 90], ['cement', 8, 75], ['cement', 11.999, 75], ['cement', 12, 55],
      ['cement', 15.999, 55], ['cement', 16, 35],
      ['diversified', 4.999, 90], ['diversified', 5, 75], ['diversified', 7.999, 75],
      ['diversified', 8, 55], ['diversified', 10.999, 55], ['diversified', 11, 35],
    ];
    for (const [sub, v, expected] of cases) {
      assert.equal(engine.band('MM-008', v, sub), expected, `${sub} @ ${v}`);
    }
  });

  test('each subsegment ladder is monotone non-increasing in the multiple', () => {
    for (const sub of ['steel', 'aluminium', 'cement', 'diversified']) {
      let previous = Number.POSITIVE_INFINITY;
      for (let v = 0; v <= 40; v += 0.25) {
        const s = engine.band('MM-008', v, sub);
        assert.ok(s <= previous, `${sub} reversed at ${v}: ${previous} -> ${s}`);
        previous = s;
      }
    }
  });

  test('the ladders genuinely differ between subsegments', () => {
    // A cement issuer at 7x scores 90 (its <8 band) while steel scores 75 at the same multiple.
    // If the ladders were accidentally shared this would collapse and the subsegment dimension would
    // be decorative.
    assert.equal(engine.band('MM-008', 7, 'cement'), 90);
    assert.equal(engine.band('MM-008', 7, 'steel'), 75);
    // And at 9x steel is 55 (7.5-10) while cement is still 75 (8-12).
    assert.equal(engine.band('MM-008', 9, 'steel'), 55);
    assert.equal(engine.band('MM-008', 9, 'cement'), 75);
  });

  test('MM-008 cannot be scored without a subsegment — no silent default', () => {
    assert.throws(() => engine.band('MM-008', 6 as never), /no MM-008 band scale without a subsegment/);
    assert.throws(
      () => engine.score({ ...BASE, subsegment: undefined } as never),
      /missing subsegment selector/,
    );
  });

  test('an undeclared subsegment is refused, never mapped to steel', () => {
    assert.throws(() => score({ subsegment: 'paper' }), /unknown materials subsegment: paper/);
  });

  test('a missing MM-008 is refused, not renormalised away', () => {
    assert.throws(() => score({ 'MM-008': undefined }), /missing-or-invalid required field MM-008/);
  });

  test('a negative EV/EBITDA is refused', () => {
    assert.throws(() => score({ 'MM-008': -3 }), /invalid-negative MM-008/);
  });
});

/* ------------------------------------------------------------------ */
/* 4. Valid / invalid posture end-to-end                               */
/* ------------------------------------------------------------------ */

describe('G-3.Materials — end-to-end posture', () => {
  test('a fully-populated issuer scores inside [0, 100] with no NA pillars', () => {
    for (const sub of ['steel', 'cement', 'aluminium']) {
      const r = score({ subsegment: sub });
      assert.ok(r.composite >= 0 && r.composite <= 100, `${sub} composite ${r.composite} out of range`);
      assert.deepEqual(r.notApplicablePillars, []);
      assert.ok(r.pillars.valuation > 0);
    }
  });

  test('diversified requires the MM-002 NA guard, exactly as v2.0.0 did', () => {
    assert.throws(
      () => score({ subsegment: 'diversified' }),
      /na-guard-required/,
      'diversified without the NA guard must be refused',
    );
    const ok = score({ subsegment: 'diversified', 'MM-002': undefined, notApplicableFields: ['MM-002'] });
    assert.ok(Number.isFinite(ok.composite));
  });

  test('the archetype multiplier still moves risk, and only risk', () => {
    const integrated = score({ archetype: 'integrated' });
    const producer = score({ archetype: 'producer' });
    assert.equal(integrated.pillars.quality, producer.pillars.quality);
    assert.equal(integrated.pillars.valuation, producer.pillars.valuation);
    assert.notEqual(integrated.composite, producer.composite);
  });

  test('the composite is deterministic across repeated calls', () => {
    const a = score();
    const b = score();
    assert.deepEqual(a, b);
  });

  test('the approved ladders are the ones actually reachable from the engine', () => {
    // Guard against the mapping being right while the calibration silently reverted.
    const mm004Scores = new Set<number>();
    for (let v = 0; v <= 40; v += 0.5) mm004Scores.add(engine.band('MM-004', v));
    assert.deepEqual([...mm004Scores].sort((a, b) => a - b), [40, 60, 75, 90]);
  });
});

/* ------------------------------------------------------------------ */
/* 5. The grant did not leak                                           */
/* ------------------------------------------------------------------ */

describe('G-3.Materials — scope containment', () => {
  test('no other Materials row changed status', () => {
    const expected: Record<string, string> = {
      'MM-001': 'MAPPED',
      'MM-002': 'MAPPED',     // PA-B4-QUAL-01 (2026-12-24) promoted it in a separate act, not this grant
      'MM-003': 'DERIVED',
      'MM-005': 'DERIVED',
      'MM-006': 'MAPPED',
      'MM-007': 'CONFLICT',
    };
    for (const [field, status] of Object.entries(expected)) {
      assert.equal(row('sector.materials', field).status, status, `${field} status moved`);
    }
  });

  test('MM-007 is still the rejected inverted-quartile row, untouched by this tranche', () => {
    // PA 061 is `REJECT CURRENT METRIC` (Batch 6). Fixing it here would exceed the grant, so its
    // mapping must still describe the inversion rather than a repaired ladder.
    const mm007 = row('sector.materials', 'MM-007');
    assert.match(String(mm007.calibrationImplication), /invert|ascending|reverses the direction/i);
  });

  test('every other sector HOLD row is still where W11-DN left it', () => {
    const stillHeld: readonly (readonly [string, string, string])[] = [
      // W11-EQ (G-3.Insurance, 2026-12-08) moved insurance IM-007 to MAPPED under `PHASEA-IMPL-G3-
      // INSURANCE-IM007-V3`; it stays here as an explicit assertion that the row did not silently return
      // to UNMAPPED. G-3.Insurance is now complete.
      ['sector.insurance', 'IM-007', 'MAPPED'],
      // W11-DS (G-3.Capital-Markets, 2026-12-08) resolved CM-001 to MAPPED; it is no longer held.
      // It stays in this list as an explicit assertion that the row did not silently return to CONFLICT.
      ['sector.capital-markets', 'CM-001', 'MAPPED'],
      // W11-EL (G-3.Energy, 2026-12-08) moved energy roce and evEbitda to DERIVED under `PHASEA-IMPL-G3-
      // ENERGY-V3`; W11-EN then moved fcfYield under `PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3`. All three stay here
      // as explicit assertions that none silently returned to CONFLICT. G-3.Energy is now complete.
      ['sector.energy', 'roce', 'DERIVED'],
      ['sector.energy', 'evEbitda', 'DERIVED'],
      ['sector.energy', 'fcfYield', 'DERIVED'],
      // W11-ED (G-3.Utilities, 2026-12-08) moved utilities peRatio to DERIVED under its own grant; it is
      // kept here as an explicit assertion that the row did not silently return to CONFLICT.
      ['sector.utilities', 'peRatio', 'DERIVED'],
      // PA 032 / PA-PH-A-03 §9.1 (owner decision 2026-12-24) moved consumer fcfYield to DERIVED on
      // FCF_YIELD_MCAP_PCT. It stays here as an explicit assertion that the row did not silently
      // return to CONFLICT.
      ['sector.consumer', 'fcfYield', 'DERIVED'],
      // W11-EU (G-3.Consumer, 2026-12-08) moved consumer peRatio to DERIVED on PE_RATIO_X. It stays here as
      // an explicit assertion that the row did not silently return to CONFLICT.
      ['sector.consumer', 'peRatio', 'DERIVED'],
      // The EV-1 TL-002 admission (2026-12-24) moved telecom TL-002 to MAPPED on the admitted
      // nine-observation corpus; it stays in this list as an explicit assertion that the row did
      // not silently return to CONFLICT.
      ['sector.telecom', 'TL-002', 'MAPPED'],
      // Telecom v3.0.0 (local build, 2026-12-23) moved TL-006 to DERIVED on TELECOM_FCF_YIELD_MCAP_PCT.
      ['sector.telecom', 'TL-006', 'DERIVED'],
    ];
    for (const [engineId, field, status] of stillHeld) {
      assert.equal(row(engineId, field).status, status, `${engineId}::${field} moved`);
    }
  });

  test('the v3 calibration declares PENDING_VERIFICATION and is not live-qualifiable', () => {
    assert.equal(calibration.governance.status, 'PENDING_VERIFICATION');
    assert.equal(calibration.governance.liveQualificationAllowed, false);
    assert.equal(calibration.governance.certified, false);
    assert.match(calibration.governance.authority, /PHASEA-IMPL-G3-MATERIALS-V3/);
  });

  test('v1.0.0 and v2.0.0 Materials calibrations are unmodified and still present', () => {
    for (const v of ['1.0.0', '2.0.0']) {
      const c = readJson(`iips-platform/src/sector-engines/materials/materials-metals-calibration-${v}.json`);
      assert.equal(c.version, v);
    }
    // v2.0.0 must still carry the OLD ladders: the grant created a new generation, it did not edit
    // the frozen ones.
    const v2 = readJson('iips-platform/src/sector-engines/materials/materials-metals-calibration-2.0.0.json');
    assert.deepEqual(v2.bandScores['MM-004'], [['lt', 25, 40], ['range', 25, 35, 60], ['range', 35, 45, 74.9], ['gte', 45, 90]]);
    assert.deepEqual(v2.bandScores['MM-008'], [['lt', 10, 90], ['range', 10, 25, 74.9], ['range', 25, 30, 60], ['gte', 30, 40]]);
  });

  test('the v3 calibration carries no flat MM-008 ladder', () => {
    const c = readJson('iips-platform/src/sector-engines/materials/materials-metals-calibration-3.0.0.json');
    assert.equal(c.bandScores['MM-008'], undefined, 'a flat MM-008 ladder would let a caller skip the subsegment');
    assert.deepEqual(Object.keys(c.bandScoresBySubsegment['MM-008']).sort(), ['aluminium', 'cement', 'diversified', 'steel']);
  });
});
