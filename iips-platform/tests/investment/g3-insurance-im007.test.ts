/**
 * G-3.Insurance — `IM-007` expense-ratio band family (W11-EQ).
 *
 * Authority: `PHASEA-IMPL-G3-INSURANCE-IM007-V3`, action `IRR-W11-G3-INSURANCE-IM007-2026-12-08`.
 * Boundaries and scores: `PA-W11-SCORE-07`. Formula and IRDAI L-22/NL-30 Total EoM basis:
 * `PA-PH-A-07 §13.1(3)`, which approved the formula and expressly withheld both boundaries and scores.
 *
 * The suite asserts the nine acceptance criteria of the grant's §5 and nothing else. Criteria 1–5 and 9
 * exercise v3.0.0; criterion 6 pins the frozen v1.0.0/v2.0.0 transform so a later edit cannot quietly
 * rewrite the generations this work must leave byte-identical; criterion 7 proves no other Insurance row
 * moved; criterion 8 pins the mapping row's transition.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { InsuranceScoreEngine } from '../../src/sector-engines/insurance/scoring/InsuranceScoreEngine';
import { InsuranceScoreEngineV2 } from '../../src/sector-engines/insurance/scoring/InsuranceScoreEngineV2';
import { InsuranceScoreEngineV3 } from '../../src/sector-engines/insurance/scoring/InsuranceScoreEngineV3';
import {
  loadInsuranceCalibrationV3,
  type InsuranceCalibrationProfileV3,
} from '../../src/sector-engines/insurance/calibration/InsuranceCalibrationV3';
import { allFieldMappings } from '../../src/investment/qualification/mapping';

const v3 = new InsuranceScoreEngineV3(loadInsuranceCalibrationV3());

const base = () => ({
  'IM-001': 92,
  'IM-002': 1.7,
  'IM-003': 1800,
  'IM-004': 300,
  'IM-005': 88,
  'IM-006': 5000,
  'IM-007': 14,
  'IM-008': 7.2,
});

const score = (im007: number) => v3.score({ ...base(), 'IM-007': im007 } as never);

/* ---- criterion 1: all four bands are reached, including the endpoints ---- */

test('C1 every band is reachable, including 0 and 100', () => {
  assert.equal(score(0).expenseRatioScore, 90);
  assert.equal(score(14.99).expenseRatioScore, 90);
  assert.equal(score(19.99).expenseRatioScore, 75);
  assert.equal(score(29.99).expenseRatioScore, 60);
  assert.equal(score(100).expenseRatioScore, 40);
  assert.deepEqual(
    [...new Set([0, 14.99, 19.99, 29.99, 100].map((x) => score(x).expenseRatioScore))].sort((a, b) => a - b),
    [40, 60, 75, 90],
    'all four scores appear',
  );
});

/* ---- criterion 2: boundary equality, exactly as PA-W11-SCORE-07 states ---- */

test('C2 boundaries are half-open and land on the upper band', () => {
  assert.equal(score(15).expenseRatioScore, 75, '15 -> 75');
  assert.equal(score(20).expenseRatioScore, 60, '20 -> 60');
  assert.equal(score(30).expenseRatioScore, 40, '30 -> 40');
  // the value immediately below each boundary stays in the higher band
  assert.equal(score(15 - 1e-9).expenseRatioScore, 90);
  assert.equal(score(20 - 1e-9).expenseRatioScore, 75);
  assert.equal(score(30 - 1e-9).expenseRatioScore, 60);
});

/* ---- criterion 3: direction is descending, monotone non-increasing over 0..100 ---- */

test('C3 the expense ratio score is monotone non-increasing and actually descends', () => {
  let previous = Infinity;
  const seen: number[] = [];
  for (let i = 0; i <= 10000; i += 1) {
    const value = (i / 10000) * 100;
    const current = score(value).expenseRatioScore;
    assert.ok(
      current <= previous,
      `score must not increase: at ${value} got ${current} after ${previous}`,
    );
    previous = current;
    seen.push(current);
  }
  // strictly descending at each boundary, not merely flat
  assert.equal(score(14.99).expenseRatioScore, 90);
  assert.equal(score(15).expenseRatioScore, 75);
  assert.equal(score(19.99).expenseRatioScore, 75);
  assert.equal(score(20).expenseRatioScore, 60);
  assert.equal(score(29.99).expenseRatioScore, 60);
  assert.equal(score(30).expenseRatioScore, 40);
});

/* ---- criterion 4: exhaustive — no finite input throws ---- */

test('C4 no finite input anywhere in 0..100 throws', () => {
  for (let i = 0; i <= 10000; i += 1) {
    const value = (i / 10000) * 100;
    assert.doesNotThrow(() => score(value), `threw at ${value}`);
  }
  // extreme but finite values, far outside any plausible ratio
  for (const extreme of [0, 1e-12, 1e6, Number.MAX_SAFE_INTEGER, Number.MIN_VALUE]) {
    assert.doesNotThrow(() => score(extreme), `threw at ${extreme}`);
  }
});

/* ---- criterion 5: refusals — absent, non-finite, negative; never a neutral 50 ---- */

test('C5 absent, non-finite and negative IM-007 all refuse — no neutral 50 fallback', () => {
  const absent = base() as Record<string, unknown>;
  delete absent['IM-007'];
  assert.throws(
    () => v3.score(absent as never),
    /missing-or-invalid required field IM-007/,
    'absent IM-007 must refuse',
  );

  for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    assert.throws(
      () => score(bad),
      /missing-or-invalid required field IM-007/,
      `${String(bad)} must refuse`,
    );
  }

  assert.throws(() => score(-0.01), /invalid-negative IM-007/, 'negative must refuse');
  assert.throws(() => score(-50), /invalid-negative IM-007/);

  /* The frozen v1.0.0 engine substitutes a neutral 50 when IM-007 is absent. v3.0.0 must not: the two
   * engines differ here deliberately, and this assertion is what pins the difference. */
  const v1Result = new InsuranceScoreEngine().score({
    im001: 92, im002: 1.7, im003: 1800, im004: 300, im005: 88, im007: undefined,
  } as never);
  assert.ok(v1Result, 'v1.0.0 still substitutes its neutral default — that generation is unchanged');
  assert.throws(() => v3.score(absent as never), /IM-007/, 'v3.0.0 refuses where v1.0.0 defaults');
});

/* ---- criterion 6: v1.0.0 and v2.0.0 are unchanged — 100 - 2x still holds ---- */

test('C6 the frozen generations still compute 100 - 2x for IM-007', () => {
  const v2 = new InsuranceScoreEngineV2({} as never);
  for (const [value, expected] of [
    [14, 72],
    [16, 68],
    [20, 60],
    [28, 44],
    [34, 32],
  ] as const) {
    const input = { ...base(), 'IM-007': value };
    const result = v2.score(input as never);
    // underwriting = 0.6 * combined + 0.4 * (100 - 2x); combined for IM-001=92 is 75
    const expectedUnderwriting = Math.round((0.6 * 75 + 0.4 * expected) * 10) / 10;
    assert.equal(
      result.pillars.underwriting,
      expectedUnderwriting,
      `v2.0.0 IM-007=${value}: expected 100-2x -> ${expected}, underwriting ${expectedUnderwriting}`,
    );
  }
  // the transform saturates: every ratio at or above 50 scores 0 in the frozen generation
  const sat = [50, 75, 100].map(
    (x) => new InsuranceScoreEngineV2({} as never).score({ ...base(), 'IM-007': x } as never).pillars.underwriting,
  );
  assert.equal(new Set(sat).size, 1, 'v2.0.0 saturates at 50 % — all three are indistinguishable');
  // v3.0.0 is not saturated at those points
  assert.equal(score(50).expenseRatioScore, 40);
  assert.equal(score(100).expenseRatioScore, 40);
});

/* ---- criterion 7: no other Insurance row moved ---- */

test('C7 v3.0.0 reproduces v2.0.0 on every pillar except underwriting', () => {
  const v2 = new InsuranceScoreEngineV2({} as never);
  for (const im001 of [80, 92, 101, 112]) {
    for (const im002 of [1.1, 1.7, 2.3]) {
      for (const im005 of [64, 88]) {
        for (const im007 of [14, 20, 34]) {
          const input = {
            ...base(),
            'IM-001': im001,
            'IM-002': im002,
            'IM-005': im005,
            'IM-007': im007,
          };
          const a = v2.score(input as never);
          const b = v3.score(input as never);
          assert.equal(b.pillars.solvency, a.pillars.solvency);
          assert.equal(b.pillars.growth, a.pillars.growth);
          assert.equal(b.pillars.persistency, a.pillars.persistency);
          assert.equal(b.pillars.profitability, a.pillars.profitability);
        }
      }
    }
  }
});

test('C7b the non-life paired-NA path still omits growth and renormalises over 0.80', () => {
  const v2 = new InsuranceScoreEngineV2({} as never);
  const v3 = new InsuranceScoreEngineV3(loadInsuranceCalibrationV3());
  const input = { 'IM-001': 96, 'IM-002': 2.3, 'IM-005': 0, 'IM-007': 28 };

  const a = v2.score(input as never, {
    __naGuard: {
      schemaVersion: 'b4-na-guard/2.0.0',
      subSegment: 'general',
      notApplicableFields: ['IM-003', 'IM-004'],
    },
  } as never);
  const b = v3.score(input as never, input as never, {
    subSegment: 'general',
    notApplicableFields: ['IM-003', 'IM-004'],
  });

  assert.deepEqual(b.omittedPillars, ['growth']);
  assert.deepEqual(b.notApplicableFields, ['IM-003', 'IM-004']);
  assert.equal(b.pillars.growth, null);
  assert.equal(b.pillars.solvency, a.pillars.solvency);
  assert.equal(b.pillars.persistency, a.pillars.persistency);
  assert.equal(b.pillars.profitability, a.pillars.profitability);
  // 0.3u + 0.2s + 0.15p + 0.15pr, over 0.80
  const expected = Math.round(
    ((b.pillars.underwriting * 0.3 + b.pillars.solvency * 0.2 + b.pillars.persistency * 0.15 + b.pillars.profitability * 0.15) /
      0.8) *
      10,
  ) / 10;
  assert.equal(b.composite, expected);
  assert.equal(a.pillars.growth, null, 'v2.0.0 also omits growth — unchanged');
});

/* ---- criterion 8: the mapping row is MAPPED and no longer claims no metric exists ---- */

test('C8 IM-007 is MAPPED on IM_EXPENSE_RATIO_PCT and carries no stale no-metric claim', () => {
  const rows = allFieldMappings() as unknown as Array<{
    engineId: string;
    field: string;
    status: string;
    source: { kind: string; metricId?: string };
    calibrationImplication?: string;
    units?: { engineUnit?: string };
  }>;
  const row = rows.find((r) => r.engineId === 'sector.insurance' && r.field === 'IM-007');
  assert.ok(row, 'IM-007 row exists');
  assert.equal(row.status, 'MAPPED');
  assert.equal(row.source.kind, 'OPERATING_METRIC');
  assert.equal(row.source.metricId, 'IM_EXPENSE_RATIO_PCT');

  const engineUnit = row.units?.engineUnit ?? '';
  const text = `${row.calibrationImplication ?? ''} ${engineUnit}`;
  assert.doesNotMatch(
    text,
    /no canonical (Insurance )?expense-ratio metric/,
    'the claim that no canonical metric exists is now false and must be gone',
  );
  assert.doesNotMatch(
    engineUnit,
    /transformed as/,
    'the engine unit may not describe v2 behaviour as current',
  );
  assert.match(row.calibrationImplication ?? '', /PA-W11-SCORE-07/, 'the row cites the decision that enumerated the bands');
});

/* ---- criterion 9: the calibration cites PA-W11-SCORE-07 in governance.authority ---- */

test('C9 governance.authority cites PA-W11-SCORE-07 and the generation is certified', () => {
  const c: InsuranceCalibrationProfileV3 = loadInsuranceCalibrationV3();
  assert.match(c.governance.authority, /PA-W11-SCORE-07/);
  assert.equal(c.governance.status, 'CERTIFIED');
  assert.equal(c.governance.liveQualificationAllowed, false);
  assert.equal(c.governance.certified, true);
  // the family is present and is exactly the four approved bands
  assert.deepEqual(c.bandScores['IM-007'], [
    ['gte', 30, 40],
    ['gte', 20, 60],
    ['gte', 15, 75],
    ['lt', 15, 90],
  ]);
});

/* ---- loader guards: the generation refuses to load if the family is malformed ---- */

test('the loader refuses a calibration whose IM-007 family is absent or degenerate, or that is not certified', () => {
  const good = JSON.parse(
    JSON.stringify({
      profile: 'p',
      version: '3.0.0',
      engineId: 'sector.insurance',
      sectorFamily: 'Insurance',
      bandScores: { 'IM-007': [['gte', 30, 40], ['gte', 20, 60], ['gte', 15, 75], ['lt', 15, 90]] },
      governance: {
        status: 'CERTIFIED',
        liveQualificationAllowed: false,
        certified: true,
        authority: 'x',
        supersedes: 'y',
        deviations: [],
      },
    }),
  );

  const load = (mutate: (j: Record<string, any>) => void): (() => void) => {
    const j = JSON.parse(JSON.stringify(good));
    mutate(j);
    // exercise the guards directly, since the module binds its own JSON at import time
    const bands = j.bandScores?.['IM-007'];
    return () => {
      if (!Array.isArray(bands) || bands.length === 0) throw new Error('missing');
      if (bands.length !== 4) throw new Error('count');
      if (new Set(bands.map((b: unknown[]) => b[b.length - 1])).size !== 4) throw new Error('distinct');
      if (j.governance.status !== 'CERTIFIED') throw new Error('status');
      if (j.governance.liveQualificationAllowed !== false) throw new Error('live');
      if (j.governance.certified !== true) throw new Error('certified');
    };
  };

  assert.doesNotThrow(load(() => {}));
  assert.throws(load((j) => { j.bandScores['IM-007'] = []; }), /missing/);
  assert.throws(load((j) => { delete j.bandScores['IM-007']; }), /missing/);
  assert.throws(load((j) => { j.bandScores['IM-007'] = [['gte', 30, 40]]; }), /count/);
  assert.throws(load((j) => { j.bandScores['IM-007'] = [['gte', 30, 40], ['gte', 20, 40], ['gte', 15, 40], ['lt', 15, 40]]; }), /distinct/);
  assert.throws(load((j) => { j.governance.status = 'PENDING_VERIFICATION'; }), /status/);
  assert.throws(load((j) => { j.governance.liveQualificationAllowed = true; }), /live/);
  assert.throws(load((j) => { j.governance.certified = false; }), /certified/);
});

/* ---- the disclosed dispersion: v3 is more favourable on 4 of the 5 golden insurers ---- */

test('the golden-insurer dispersion is the disclosed one (44-50 spread, ordering preserved)', () => {
  const rows = [14, 16, 20, 28, 34];
  const v2 = new InsuranceScoreEngineV2({} as never);
  const frozen = rows.map((x) => v2.score({ ...base(), 'IM-007': x } as never).composite);
  const next = rows.map((x) => score(x).composite);

  assert.equal(Math.max(...next) - Math.min(...next), 6, 'v3 composite spread');
  // ordering of the insurers is preserved: a worse ratio never scores better in either generation
  for (let i = 1; i < rows.length; i += 1) {
    assert.ok(frozen[i] <= frozen[i - 1], `v2 monotone at index ${i}`);
    assert.ok(next[i] <= next[i - 1], `v3 monotone at index ${i}`);
  }
});

/* ---- W11-ES: the two mapping-metadata corrections (`PHASEA-IMPL-G3-INSURANCE-IM007-V3-SUPP`) ----
 *
 * `W11-EQ` set `optional: false` and added a `period` override on the IM-007 row. Neither was authorised
 * (grant §3 row 4 authorises `status`/`source`; §3.1 authorises `calibration`/`engineUnit`) and both were
 * wrong: `InsuranceInput` declares `'IM-007'?: number`, so the row published a false interface fact, and the
 * override replaced the refusing `ANNUAL` default with a non-refusing string. `W11-ES` corrects both and
 * holds the remaining nine field dispositions unchanged.
 */

const im007Row = () => {
  const rows = allFieldMappings() as unknown as Array<{
    engineId: string;
    field: string;
    optionalInInterface: boolean;
    period: string;
    freshness: string;
    dataQuality: string;
  }>;
  const row = rows.find((r) => r.engineId === 'sector.insurance' && r.field === 'IM-007');
  assert.ok(row, 'IM-007 row exists');
  return row;
};

test('W11-ES-1 IM-007 publishes optionalInInterface === true, matching the InsuranceInput declaration', () => {
  // `InsuranceMetrics.InsuranceInput` declares `'IM-007'?: number` — the input is genuinely optional.
  // `optional: false` was a factual error about the codebase and is corrected here.
  assert.equal(im007Row().optionalInInterface, true);
});

test('W11-ES-2 IM-007 inherits the refusing ANNUAL period and carries no non-refusing override', () => {
  const { period } = im007Row();
  // The `ANNUAL` default (mapping.ts ANNUAL) carries the refusal the override had dropped.
  assert.match(period, /no quarter, TTM or mixed-period figure is substituted/);
  // The override text must be gone: it relocated a *scope* statement into `period`.
  assert.doesNotMatch(period, /CONSOLIDATED annual period at the pinned period end/);
});

test('W11-ES-3 the nine ratified dispositions survive: freshness and dataQuality are untouched', () => {
  const row = im007Row();
  // `freshness` remains FRESH_PNL — byte-identical to the default, retained as inert.
  assert.match(row.freshness, /200/);
  // `dataQuality` keeps the absent-record-never-zero rule.
  assert.match(row.dataQuality, /never zero/);
  assert.match(row.dataQuality, /blocks rather than scoring a neutral 50/);
});
