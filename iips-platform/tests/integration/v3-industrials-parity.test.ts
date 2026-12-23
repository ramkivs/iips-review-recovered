/**
 * Wave 4 Order 9 Rev 2 (C1) — Industrials IES-014 `v3.0.0` scorer/calibration parity with `v2.0.0`.
 *
 * The v3.0.0 generation is a clone: bands, weights, leverageAlerts, archetypeRisk,
 * verdict mapping, closed-6 enum, backlog-only NA and ALWAYS-required
 * `aftermarketShare`/`projectRiskExposure` are identical to v2.0.0 (PA-B4-NA-04).
 * This suite proves at scorer level — before any wiring (C2) — that:
 *   - loaded v3 calibration deep-equals v2 outside the header, and the loader's
 *     drift check itself fails closed on a tampered candidate;
 *   - V3 ≡ V2 (pillars, composite, NA/waived echoes) on full, transportation-NA and
 *     KEC-shaped waived inputs, and refuses identically off-enum / unauthorised-NA /
 *     waived-with-value / unwaived-missing-aftermarket.
 *
 * Every input is a test construction. KEC-shaped values mirror the §16.561 probe
 * fixture in `kec1Waiver.test.ts` (no issuer data is introduced here).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { IndustrialsScoreEngineV2 } from '../../src/sector-engines/industrials/scoring/IndustrialsScoreEngineV2';
import { IndustrialsScoreEngineV3 } from '../../src/sector-engines/industrials/scoring/IndustrialsScoreEngineV3';
import { loadIndustrialsCalibrationV2 } from '../../src/sector-engines/industrials/calibration/IndustrialsCalibrationV2';
import {
  industrialsV3CalibrationDrift,
  loadIndustrialsCalibrationV3,
} from '../../src/sector-engines/industrials/calibration/IndustrialsCalibrationV3';
import calibrationV2Json from '../../src/sector-engines/industrials/industrials-calibration-2.0.0.json';

const scorerV2 = new IndustrialsScoreEngineV2(loadIndustrialsCalibrationV2());
const scorerV3 = new IndustrialsScoreEngineV3(loadIndustrialsCalibrationV3());

const FULL = {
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

/** KEC-shaped probe inputs (§16.561 values: waived aftermarket renormalises quality). */
const KEC_SHAPED = {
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

test('calibration: v3.0.0 loads deep-equal to v2.0.0 outside the header', () => {
  const v3 = loadIndustrialsCalibrationV3();
  const v2 = loadIndustrialsCalibrationV2();
  assert.equal(v3.version, '3.0.0');
  assert.equal(v3.profileId, 'industrials-calibration-3.0.0');
  assert.equal(v2.version, '2.0.0');
  assert.deepEqual(v3.bandScores, v2.bandScores);
  assert.deepEqual(v3.segments, v2.segments);
  assert.deepEqual(v3.archetypeRisk, v2.archetypeRisk);
  assert.deepEqual(v3.verdictMapping, v2.verdictMapping);
});

test('calibration drift check fails closed on any tampered carried section', () => {
  const baseline = JSON.parse(JSON.stringify(calibrationV2Json)) as Record<string, unknown>;
  assert.equal(industrialsV3CalibrationDrift(baseline as never), null, 'untampered v2 body is drift-free');
  for (const section of ['bandScores', 'segments', 'archetypeRisk', 'verdictMapping'] as const) {
    const tampered = JSON.parse(JSON.stringify(calibrationV2Json)) as Record<string, Record<string, unknown>>;
    if (section === 'bandScores') (tampered.bandScores['IM-001'] as unknown[])[0] = ['lt', 9, 40];
    if (section === 'segments') (tampered.segments['eandc'] as { leverageAlert: number }).leverageAlert = 9.9;
    if (section === 'archetypeRisk') tampered.archetypeRisk['epc'] = 9.9;
    if (section === 'verdictMapping') (tampered.verdictMapping as unknown[]).splice(0, 1);
    assert.equal(industrialsV3CalibrationDrift(tampered as never), section, `${section} drift must be named`);
  }
});

test('parity: full capital-goods input scores identically on V3 and V2', () => {
  const v3 = scorerV3.score({ ...FULL });
  const v2 = scorerV2.score({ ...FULL });
  assert.deepEqual(v3.pillars, v2.pillars);
  assert.equal(v3.composite, v2.composite);
  assert.deepEqual([...v3.notApplicableFields], [...v2.notApplicableFields]);
  assert.deepEqual([...v3.waivedFields], [...v2.waivedFields]);
  assert.equal(v3.composite, 73.8, 'pinned v2 golden composite (v2-industrials-api.test.ts)');
});

test('parity: transportation backlog NOT_APPLICABLE renormalises identically', () => {
  const { backlog: _omitted, ...rest } = FULL;
  const input = { ...rest, subsegment: 'transportation', notApplicableFields: ['backlog'] };
  const v3 = scorerV3.score(input);
  const v2 = scorerV2.score(input);
  assert.deepEqual(v3.pillars, v2.pillars);
  assert.equal(v3.composite, v2.composite);
  assert.deepEqual([...v3.notApplicableFields], ['backlog']);
});

test('parity: KEC-shaped waived input renormalises intra-quality identically on V3 and V2', () => {
  const v3 = scorerV3.score({ ...KEC_SHAPED, waivedFields: ['aftermarketShare'] });
  const v2 = scorerV2.score({ ...KEC_SHAPED, waivedFields: ['aftermarketShare'] });
  assert.deepEqual(v3.pillars, v2.pillars);
  assert.equal(v3.composite, v2.composite);
  assert.deepEqual([...v3.waivedFields], ['aftermarketShare']);
});

test('parity of refusals: off-enum, unauthorised NA, waived-with-value, unwaived missing all refuse on both', () => {
  const cases: Array<Record<string, unknown>> = [
    { ...FULL, subsegment: 'logistics' },
    { ...FULL, subsegment: 'capital-goods', notApplicableFields: ['aftermarketShare'] },
    { ...KEC_SHAPED, waivedFields: ['aftermarketShare'], aftermarketShare: 20 },
    { ...KEC_SHAPED },
  ];
  for (const input of cases) {
    assert.throws(() => scorerV2.score(input as never), Error);
    assert.throws(
      () => scorerV3.score(input as never),
      (error: unknown) => error instanceof Error && (error as Error).message.length > 0,
    );
  }
});
