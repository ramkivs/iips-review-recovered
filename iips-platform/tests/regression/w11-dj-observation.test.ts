/**
 * W11-DJ-OBSERVATION-01 — the three approved methodology changes.
 *
 * These assert the *transparency* properties, not the scores: an incomplete record must declare what it is
 * missing, a net-cash balance sheet must survive validation, and a partial record must never present an
 * unqualified verdict. The composite is deliberately not asserted against a target — a test that pins the
 * score would have to be edited every time the calibration moved, and would stop testing the thing that
 * matters.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { computeOutputs, recomputeOutputs, PARTIAL_VERDICT } from '../../src/qualification/observations/engineMapping';
import { dataQualityIssues } from '../../src/qualification/observations/periodAlignment';
import { FIELD_TO_METRIC, type HospitalityObservationRecord } from '../../src/qualification/observations/hospitalityObservation';

const REPO = resolve(__dirname, '../../..');
/* PA-W11-VER-02: the live v3 profile is 3.1.0 — demandQualityMix is retired and the demandRevpar
 * pillar is RevPAR at weight 1.0. The 3.0.0 file remains on disk frozen, but it is no longer the
 * calibration these tests exercise. */
const calibration = JSON.parse(
  readFileSync(resolve(REPO, 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.1.0.json'), 'utf8'),
) as never;

const UNITS: Record<string, string> = {
  occupancy: '%', revpar: 'currency-per-room', revparGrowth: '%', gopMargin: '%',
  ebitdaMargin: '%', feeMix: '%', debtEbitda: 'x', roic: '%',
};

type Spec = { field: string; value: number | null; reason?: string; derivation?: { formula: string; terms: { field: string; value: number; docRef: string }[] } };

function buildRecord(specs: readonly Spec[]): HospitalityObservationRecord {
  const inputs = specs.map((spec) => ({
    field: spec.field,
    metricId: (FIELD_TO_METRIC as Record<string, string>)[spec.field],
    unit: UNITS[spec.field],
    observation:
      spec.value === null
        ? { presence: 'MISSING' as const, value: null, reason: spec.reason ?? 'NOT_REPORTED' }
        : { presence: 'PRESENT' as const, value: spec.value, source: { kind: 'FILING' as const, ref: 'DOC' } },
    ...(spec.derivation === undefined ? {} : { derivation: spec.derivation }),
  }));
  return {
    schema: 'HOSP-OBS-SEAL-V1',
    recordId: 'test',
    engineId: 'HOSPITALITY',
    engineVersion: '3.0.0',
    calibrationDigest: 'x',
    issuer: { lei: '33580076CH5SBY5HWA22', issuerId: 'x', legalName: 'IHCL', sector: 'Hospitality', subSegment: 's', businessModel: 'owned', reportingCurrency: 'INR', identitySourceRef: { kind: 'FILING', ref: 'DOC' }, identityVerifiedAt: '2026-12-07', identityVerifiedBy: 'test' },
    period: { fiscalYear: 'FY2026', periodStart: '2025-04-01', periodEnd: '2026-03-31', periodEndKind: 'MONTH_END', months: 12, basis: 'AS_FILED', filingRef: 'DOC' },
    documents: [],
    inputs,
    decisions: specs.map((s) => ({ field: s.field, presence: s.value === null ? 'MISSING' : 'PRESENT', reason: s.value === null ? (s.reason ?? 'NOT_REPORTED') : null, note: '' })),
    outputs: { pillars: {}, composite: 0, notApplicable: [], verdict: '', qualifiedVerdict: '', coverage: { present: 0, required: 9, ratio: 0, missingFields: [] }, absences: [], inputDigest: '' },
    audit: { sampled: false, status: 'NOT_SAMPLED', auditedAt: null, auditedBy: null, agreementPercent: null },
    digest: 'x',
  } as never;
}

const NEGATIVE_DEBT: Spec = {
  field: 'debtEbitda',
  value: -0.5119303049303107,
  derivation: {
    formula: 'debtEbitda = netDebt ÷ ebitda',
    terms: [
      { field: 'netDebt', value: -1779.91 * 1e7, docRef: 'DOC' },
      { field: 'ebitda', value: 3476.86 * 1e7, docRef: 'DOC' },
    ],
  },
};

const PARTIAL: readonly Spec[] = [
  { field: 'occupancy', value: 78 },
  { field: 'revpar', value: 14390 },
  { field: 'revparGrowth', value: 8 },
  { field: 'gopMargin', value: null },
  { field: 'ebitdaMargin', value: 34.8682 },
  { field: 'feeMix', value: null },
  NEGATIVE_DEBT,
  { field: 'roic', value: 12.6449 },
];

test('an incomplete record declares coverage and does not imply full input coverage', () => {
  const out = computeOutputs(buildRecord(PARTIAL), calibration);
  assert.equal(out.coverage.present, 6);
  /* 9 -> 8 required inputs: demandQualityMix is retired, not missing. */
  assert.equal(out.coverage.required, 8);
  assert.deepEqual([...out.coverage.missingFields].sort(), ['feeMix', 'gopMargin']);
});

test('the profitability pillar records gopMargin as missing and ebitdaMargin as the basis actually used', () => {
  const out = computeOutputs(buildRecord(PARTIAL), calibration);
  const entry = out.absences.find((a) => a.missingInput === 'gopMargin');
  assert.ok(entry !== undefined, 'gopMargin must appear in the absence register');
  assert.equal(entry.pillar, 'profitability');
  assert.deepEqual(entry.basisUsed, ['ebitdaMargin']);
  assert.equal(entry.expectedWeight, 0.6);
  assert.equal(entry.reason, 'NOT_REPORTED');
});

test('the demand pillar is RevPAR alone: demandQualityMix is retired, not missing', () => {
  const out = computeOutputs(buildRecord(PARTIAL), calibration);
  /* The retired input must not surface as an absence against a pillar that no longer carries it. */
  assert.equal(out.absences.find((a) => a.missingInput === 'demandQualityMix'), undefined);
  /* RevPAR is present, so the pillar is scored and is never inapplicable. */
  assert.equal(out.notApplicable.includes('demand-revpar'), false);
  assert.ok(out.pillars.demandRevpar > 0);
});

/* --- W11-DJ-IDENTITY-03: feeMix captured from Note 34 (Standalone) --------------------------------
 * Primary evidence is the FY2025-26 Annual Report, printed p.270 / PDF p.208, Note 34 "Revenue from
 * contracts with customers (Standalone)", table (i). The registered formula's two terms are two lines of
 * that one table, so the ratio shares a perimeter by construction and mixes nothing:
 *
 *     Management fee                    644.21
 *     Total Revenue from operations   5,379.55   (= 5,331.17 contracts + 48.38 other operating revenue)
 *
 * NOTE ON THE YEAR: printed p.270 / Note 34 is the FY2025-**26** report (the one the observation records).
 * The FY2024-25 report is only 195 pages, so it has no printed p.270 at all, and its Note 34 prints the
 * prior-year column instead (543.86 / 4,916.54). Citing the FY2024-25 report would not support these figures.
 */
const WITH_FEE_MIX: readonly Spec[] = PARTIAL.map((s) => (s.field === 'feeMix' ? { field: 'feeMix', value: 11.9752 } : s));

test('7/8: capturing feeMix lifts coverage and leaves the verdict capped', () => {
  const out = computeOutputs(buildRecord(WITH_FEE_MIX), calibration);
  assert.equal(out.coverage.present, 7);
  assert.deepEqual([...out.coverage.missingFields].sort(), ['gopMargin']);
  assert.equal(out.qualifiedVerdict, PARTIAL_VERDICT);
});

test('feeMix primary evidence is Note 34 (Standalone), printed p.270', () => {
  /* The sealed extraction must cite the note, not the MD&A summary table, and must cite the page the note
     is actually printed on (270), not its PDF index (208). */
  const artefact = JSON.parse(
    readFileSync(
      resolve(REPO, 'docs/integration/artifacts/w11-dj-observation-01-2026-12-07/observation.json'),
      'utf8',
    ),
  ) as { extractions: readonly { extractionId: string; field: string; value: number }[] };
  const fee = artefact.extractions.find((e) => e.field === 'feeMix');
  assert.ok(fee !== undefined, 'feeMix must be among the sealed extractions');
  assert.equal(fee.extractionId, 'IHCL-07-FEE-MIX');
  /* 644.21 / 5,379.55 x 100 */
  assert.ok(Math.abs((fee.value as number) - 11.9752) < 1e-3, `expected ~11.9752, got ${fee.value}`);
});

test('the Note 34 revenue reconciliation holds arithmetically', () => {
  /* table (i): revenue from contracts with customers 5,331.17 + other operating revenue 48.38 = 5,379.55,
     which is the denominator. If this identity ever fails, the denominator is not the one the note prints. */
  assert.equal(Number((5331.17 + 48.38).toFixed(2)), 5379.55);
  assert.ok(Math.abs((644.21 / 5379.55) * 100 - 11.9752) < 1e-3);
});

test('feeMix populates the earnings-quality pillar and closes that notApplicable entry', () => {
  const without = computeOutputs(buildRecord(PARTIAL), calibration);
  const withFee = computeOutputs(buildRecord(WITH_FEE_MIX), calibration);
  assert.ok(without.notApplicable.includes('earnings-quality'), 'without feeMix the pillar is not applicable');
  assert.ok(!withFee.notApplicable.includes('earnings-quality'), 'with feeMix the pillar is scored');
  /* 11.98% falls in the <15% band, which the calibration scores at 40. */
  assert.equal(withFee.pillars['earningsQuality'], 40);
});

test('capturing feeMix leaves gopMargin as the only remaining absence', () => {
  const out = computeOutputs(buildRecord(WITH_FEE_MIX), calibration);
  assert.deepEqual([...out.absences.map((a) => a.missingInput)].sort(), ['gopMargin']);
});

test('a partial record is never presented under an unqualified verdict', () => {
  const out = computeOutputs(buildRecord(PARTIAL), calibration);
  assert.equal(out.qualifiedVerdict, PARTIAL_VERDICT);
  assert.notEqual(out.qualifiedVerdict, out.verdict);
});

test('PARTIAL is the ceiling: no band name survives into the qualified verdict', () => {
  /* The requirement is that an incomplete record cannot communicate a complete assessment. A suffix such as
     "Buy (PARTIAL: 6/9 inputs)" keeps the band name in front, which is the part a reader takes away. */
  const out = computeOutputs(buildRecord(PARTIAL), calibration);
  for (const band of ['Strong Buy', 'Buy', 'Accumulate', 'Hold', 'Watch', 'Avoid']) {
    assert.ok(
      !out.qualifiedVerdict.includes(band),
      `qualified verdict "${out.qualifiedVerdict}" must not contain the band name "${band}"`,
    );
  }
});

test('the composite and the raw banded verdict survive the cap, for transparency', () => {
  const out = computeOutputs(buildRecord(PARTIAL), calibration);
  /* 79.8 is a Buy band on the calibration as it stands. Both numbers stay visible and unchanged. */
  assert.equal(out.composite, 79.8);
  assert.equal(out.verdict, 'Buy');
  assert.equal(out.qualifiedVerdict, 'PARTIAL');
});

test('the cap holds regardless of the raw score, including a Strong Buy composite', () => {
  /* Build a record whose present inputs all score at the top of their bands, so the composite clears 80 and
     the raw verdict is Strong Buy. The qualified verdict must still be PARTIAL, not "Strong Buy (PARTIAL)". */
  const strong: readonly Spec[] = PARTIAL.map((s) => {
    if (s.field === 'occupancy') return { field: 'occupancy', value: 92 };
    if (s.field === 'revpar') return { field: 'revpar', value: 20000 };
    if (s.field === 'revparGrowth') return { field: 'revparGrowth', value: 18 };
    if (s.field === 'ebitdaMargin') return { field: 'ebitdaMargin', value: 38 };
    if (s.field === 'roic') return { field: 'roic', value: 30 };
    return s;
  });
  const out = computeOutputs(buildRecord(strong), calibration);
  assert.ok(out.composite >= 80, `expected a Strong Buy composite, got ${out.composite}`);
  assert.equal(out.verdict, 'Strong Buy');
  assert.equal(out.qualifiedVerdict, PARTIAL_VERDICT);
  assert.equal(out.coverage.present, 6);
});

test('the cap applies to every shortfall, not only the 6/8 case', () => {
  /* Fill one of the two gaps, leaving gopMargin absent. */
  const sevenOfEight = PARTIAL.map((s) =>
    s.field === 'feeMix' ? { field: 'feeMix', value: 35 } : s,
  );
  const out = computeOutputs(buildRecord(sevenOfEight), calibration);
  assert.equal(out.coverage.present, 7);
  assert.equal(out.qualifiedVerdict, PARTIAL_VERDICT);
});

test('the missing inputs are still named while the verdict is capped', () => {
  const out = computeOutputs(buildRecord(PARTIAL), calibration);
  assert.deepEqual([...out.coverage.missingFields].sort(), ['feeMix', 'gopMargin']);
  assert.equal(out.coverage.ratio, 6 / 8);
  assert.deepEqual(out.absences.map((a) => a.missingInput).sort(), ['gopMargin']);
});

test('a complete record carries an unqualified verdict', () => {
  const full: readonly Spec[] = PARTIAL.map((s) =>
    s.field === 'gopMargin' ? { field: 'gopMargin', value: 22 } : s.field === 'feeMix' ? { field: 'feeMix', value: 35 } : s,
  );
  const out = computeOutputs(buildRecord(full), calibration);
  assert.equal(out.coverage.ratio, 1);
  assert.equal(out.qualifiedVerdict, out.verdict);
  assert.notEqual(out.qualifiedVerdict, PARTIAL_VERDICT);
  assert.equal(out.absences.length, 0);
});

test('a negative net-debt/EBITDA is a valid observation, not a data-quality error', () => {
  const record = buildRecord(PARTIAL);
  const issues = dataQualityIssues(record).filter((i) => i.field === undefined || i.field === 'debtEbitda');
  assert.equal(issues.filter((i) => i.code === 'VALUE_OUT_OF_RANGE').length, 0, 'net cash must not be an out-of-range error');
});

test('a net-cash balance sheet carries the NET_CASH_POSITION marker with its components and lease treatment', () => {
  const out = computeOutputs(buildRecord(PARTIAL), calibration);
  assert.ok(out.netCash !== undefined, 'the marker must be present');
  assert.equal(out.netCash.marker, 'NET_CASH_POSITION');
  assert.ok(out.netCash.netDebt < 0, 'net debt is negative');
  assert.equal(out.netCash.leaseLiabilitiesIncluded, false, 'lease treatment must be stated, not implied');
  assert.ok(out.netCash.grossDebt >= 0 && out.netCash.grossDebt < out.netCash.cashAndBalances);
  assert.ok(out.netCash.note.length > 40);
});

test('gross and net debt stay separable in the marker', () => {
  const out = computeOutputs(buildRecord(PARTIAL), calibration);
  assert.ok(out.netCash !== undefined);
  assert.notEqual(out.netCash.grossDebt, out.netCash.netDebt);
  assert.ok(out.netCash.leaseLiabilities > 0, 'the excluded lease figure is still reported');
});

test('a positive leverage ratio carries no net-cash marker', () => {
  const positive = PARTIAL.map((s) => (s.field === 'debtEbitda' ? { field: 'debtEbitda', value: 1.8 } : s));
  const out = computeOutputs(buildRecord(positive), calibration);
  assert.equal(out.netCash, undefined);
});

test('the independent re-implementation agrees with the engine on coverage and absences', () => {
  const record = buildRecord(PARTIAL);
  const engine = computeOutputs(record, calibration);
  const independent = recomputeOutputs(record, calibration);
  assert.deepEqual(engine.coverage, independent.coverage);
  assert.deepEqual(engine.absences, independent.absences);
  assert.equal(engine.qualifiedVerdict, independent.qualifiedVerdict);
});
