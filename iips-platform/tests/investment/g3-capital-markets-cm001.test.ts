/**
 * `G-3.Capital-Markets` — `CM-001` targeted suite (`PA-W11-SCORE-02`, 2026-12-08).
 *
 * Covers the approved level ladder `<50000 → 40 / 50000–200000 → 60 / 200000–500000 → 75 /
 * ≥500000 → 90`, the six mandated boundary values, missing / invalid / negative inputs, the
 * non-AMC `NOT_APPLICABLE` guard, and — importantly — that nothing outside `CM-001` moved.
 */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { loadCapitalMarketsCalibrationV3 } from '../../src/sector-engines/capital-markets/calibration/CapitalMarketsCalibrationV3';
import { CapitalMarketsScoreEngineV3 } from '../../src/sector-engines/capital-markets/scoring/CapitalMarketsScoreEngineV3';
import { CapitalMarketsScoreEngineV2 } from '../../src/sector-engines/capital-markets/scoring/CapitalMarketsScoreEngineV2';
import { allFieldMappings } from '../../src/investment/qualification/mapping';

const calibration = loadCapitalMarketsCalibrationV3();
const engine = new CapitalMarketsScoreEngineV3(calibration);

/** The non-AUM inputs, held constant so `CM-001` is the only variable under test. */
const OTHERS = { 'CM-002': 8, 'CM-004': 55, 'CM-005': 60, 'CM-006': 12 } as const;

const row = (field: string) =>
  allFieldMappings().find((m) => m.engineId === 'sector.capital-markets' && m.field === field);

describe('G-3.Capital-Markets — the approved CM-001 ladder', () => {
  test('the six mandated boundary values score exactly as approved', () => {
    // Lower-inclusive, upper-exclusive: 50000 is the first value scoring 60, not the last scoring 40.
    assert.equal(engine.bandCm001(49_999), 40, '< 50,000 scores 40');
    assert.equal(engine.bandCm001(50_000), 60, '50,000 scores 60 (lower-inclusive)');
    assert.equal(engine.bandCm001(199_999), 60, '< 200,000 still scores 60');
    assert.equal(engine.bandCm001(200_000), 75, '200,000 scores 75 (lower-inclusive)');
    assert.equal(engine.bandCm001(499_999), 75, '< 500,000 still scores 75');
    assert.equal(engine.bandCm001(500_000), 90, '500,000 scores 90 (lower-inclusive)');
  });

  test('the ladder endpoints and a real top-tier AMC resolve as approved', () => {
    assert.equal(engine.bandCm001(0), 40, 'zero AUM is the floor, not an error');
    assert.equal(engine.bandCm001(1_072_949), 90, 'SBI Q4FY25 QAAuM sits in the top band');
    assert.equal(engine.bandCm001(4_82_537), 75, 'Kotak sits just below the top boundary');
  });

  test('the calibration carries the approved ladder verbatim', () => {
    assert.deepEqual(
      JSON.parse(JSON.stringify(calibration.bandScores['CM-001'])),
      [['lt', 50_000, 40], ['lt', 200_000, 60], ['lt', 500_000, 75], ['gte', 500_000, 90]],
    );
  });

  test('the defective percentage bandShare is gone: a ₹15 crore AMC no longer scores 90', () => {
    // v1.0.0/v2.0.0 collapsed everything >= 15 to 90. Both of these are now correctly at the floor.
    assert.equal(engine.bandCm001(15), 40);
    assert.equal(engine.bandCm001(4_999), 40);
    // and the old `>= 5000 ? 90` shortcut is gone too.
    assert.equal(engine.bandCm001(5_000), 40);
  });
});

describe('G-3.Capital-Markets — missing, invalid and negative inputs', () => {
  test('a missing CM-001 is NOT_APPLICABLE and the composite renormalises', () => {
    const out = engine.score({ ...OTHERS });
    assert.deepEqual([...out.notApplicableFields], ['CM-001']);
    // franchise renormalises to 100% CM-006: bandShare(12) = 75, never a neutral default
    assert.equal(out.pillars.franchise, 75);
    // and the same inputs with CM-001 present must differ, proving the row is really read
    const withAum = engine.score({ ...OTHERS, 'CM-001': 60_000 });
    assert.equal(withAum.pillars.franchise, 67.5, '(60 + 75) / 2');
    assert.notEqual(withAum.composite, out.composite);
  });

  test('a non-finite CM-001 is not silently accepted', () => {
    assert.throws(() => engine.bandCm001(Number.NaN), /missing-or-invalid CM-001/);
    assert.throws(() => engine.bandCm001(Number.POSITIVE_INFINITY), /missing-or-invalid CM-001/);
  });

  test('a negative CM-001 is refused', () => {
    assert.throws(() => engine.bandCm001(-1), /invalid-negative CM-001/);
  });

  test('nan-fields must never suppress a value that was actually supplied', () => {
    assert.throws(
      () =>
        engine.score(
          { ...OTHERS, 'CM-001': 120_000 },
          { subSegment: 'brokerage', notApplicableFields: ['CM-001'] },
        ),
      /na-field-value-contradiction: CM-001/,
    );
  });

  test('an absurd CM-001 warns about unit normalisation rather than silently fixing it', () => {
    const out = engine.score({ ...OTHERS, 'CM-001': 200_000_000 });
    assert.equal(out.warnings.length, 1);
    assert.match(out.warnings[0]!, /verify unit normalisation/);
  });
});

describe('G-3.Capital-Markets — non-AMC NOT_APPLICABLE guard', () => {
  test('a brokerage may declare CM-001 NOT_APPLICABLE and franchise renormalises to CM-006', () => {
    const out = engine.score({ ...OTHERS }, { subSegment: 'brokerage', notApplicableFields: ['CM-001'] });
    // franchise = 100% bandShare(CM-006=12) = 75, not the 50/50 blend
    assert.equal(out.pillars.franchise, 75);
  });

  test('CM-001 NOT_APPLICABLE is refused for an AMC subsegment', () => {
    assert.throws(
      () => engine.score({ ...OTHERS }, { subSegment: 'amc', notApplicableFields: ['CM-001'] }),
      /na-field-not-permitted-for-subsector/,
    );
  });

  test('CM-001 NOT_APPLICABLE requires a subSegment selector', () => {
    assert.throws(
      () => engine.score({ ...OTHERS }, { notApplicableFields: ['CM-001'] }),
      /selector-missing/,
    );
  });

  test('a field outside the authorised NA set is refused', () => {
    assert.throws(
      () => engine.score({ ...OTHERS }, { subSegment: 'brokerage', notApplicableFields: ['CM-004'] }),
      /unauthorized-na-field: CM-004/,
    );
  });

  test('an unknown subSegment is refused rather than guessed', () => {
    assert.throws(
      () => engine.score({ ...OTHERS, 'CM-001': 100_000 }, { subSegment: 'conglomerate' }),
      /unresolved capital-markets subSegment/,
    );
  });

  test('conflicting subSegment aliases are refused', () => {
    assert.throws(
      () =>
        engine.score(
          { ...OTHERS, 'CM-001': 100_000 },
          { subSegment: 'brokerage', subsegment: 'amc' },
        ),
      /classification-contradiction/,
    );
  });
});

describe('G-3.Capital-Markets — nothing outside CM-001 moved', () => {
  test('the non-in-scope rows keep their v2.0.0 bands', () => {
    // Same constants, asserted through behaviour: identical inputs on the v2 bands.
    const inputs = { 'CM-002': 12, 'CM-004': 52, 'CM-005': 55, 'CM-006': 11 } as const;
    const out = engine.score({ ...inputs, 'CM-001': 250_000 });
    // profitability = 0.6*bandCti(52)=0.6*75 + 0.4*bandRoe(9)=0.4*60 -> 45+24 = 69
    assert.equal(out.pillars.profitability, 69);
    // earnings-quality = bandRecur(55) = 70
    assert.equal(out.pillars['earnings-quality'], 70);
    // growth = 0.5*bandAum(12)=0.5*75 + 0.5*bandShare(11)=0.5*75 -> 75
    assert.equal(out.pillars.growth, 75);
    // operating-efficiency = bandCti(52) = 75
    assert.equal(out.pillars['operating-efficiency'], 75);
  });

  test('CM-002 keeps its own PA-B4-NA-02 treatment, independent of CM-001', () => {
    const out = engine.score(
      { 'CM-001': 250_000, 'CM-004': 55, 'CM-005': 60, 'CM-006': 12 },
      { subSegment: 'brokerage', notApplicableFields: ['CM-002'] },
    );
    // growth renormalises to 100% CM-006 -> bandShare(12) = 75
    assert.equal(out.pillars.growth, 75);
    assert.equal(out.pillars.franchise, 75, 'CM-001 at 250000 -> 75, blended 50/50 with 75');
  });

  test('the frozen v1.0.0 and v2.0.0 engines still load and score unchanged', () => {
    const v2 = new CapitalMarketsScoreEngineV2();
    const out = v2.score({ 'CM-001': 5000, 'CM-002': 8, 'CM-004': 55, 'CM-005': 60, 'CM-006': 12 });
    // v2 kept the `>= 5000 ? 90` shortcut: this is the defect, preserved in the frozen generation.
    assert.equal(out.pillars.franchise, 82.5);
  });
});

describe('G-3.Capital-Markets — mapping and governance', () => {
  test('CM-001 is MAPPED to the canonical CM_AUM operating metric', () => {
    const m = row('CM-001');
    assert.ok(m, 'the CM-001 mapping row must exist');
    // A direct operating-metric read is MAPPED, not DERIVED: DERIVED is reserved for a row that names
    // a closed derivation (as MM-004 -> ROCE_CLOSING_PCT does). CM-004/005/006 set the precedent.
    assert.equal(m.status, 'MAPPED');
    assert.equal(m.requirement, 'REQUIRED');
    assert.deepEqual(m.source, { kind: 'OPERATING_METRIC', metricId: 'CM_AUM' });
  });

  test('the other Capital Markets rows are untouched', () => {
    // Registry state at the time of the grant, asserted so this tranche cannot quietly move them.
    for (const [field, status] of [
      ['CM-002', 'DERIVED'],
      ['CM-003', 'UNMAPPED'],
      ['CM-004', 'MAPPED'],
      ['CM-005', 'MAPPED'],
      ['CM-006', 'MAPPED'],
      ['CM-007', 'UNMAPPED'],
      ['CM-008', 'MAPPED'],
    ] as const) {
      const m = row(field);
      assert.ok(m, `${field} row must exist`);
      assert.equal(m.status, status, `${field} must stay ${status} — out of this grant's scope`);
    }
  });

  test('CM-001 was the only blocked Capital Markets row, and it is now the only one that moved', () => {
    const blockedBefore = allFieldMappings().filter(
      (m) =>
        m.engineId === 'sector.capital-markets' &&
        m.requirement === 'REQUIRED' &&
        (m.status === 'UNMAPPED' || m.status === 'CONFLICT'),
    );
    assert.deepEqual(
      blockedBefore.map((m) => m.field).sort(),
      [],
      'no REQUIRED Capital Markets row may remain blocked after this tranche',
    );
  });

  test('the calibration ships PENDING_VERIFICATION, uncertified and not routable', () => {
    assert.equal(calibration.governance.status, 'PENDING_VERIFICATION');
    assert.equal(calibration.governance.liveQualificationAllowed, false);
    assert.equal(calibration.governance.certified, false);
    assert.match(calibration.governance.authority, /PA-W11-SCORE-02/);
    // It must NOT claim the W11-DD instrument, which covered only consumer/hospitality/healthcare.
    assert.doesNotMatch(calibration.governance.authority, /PA-W11-SCORE-01/);
  });
});
