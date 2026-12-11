/**
 * W11-DF — the governed observation pipeline, tested for what it must **refuse**.
 *
 * A validator that accepts everything is indistinguishable from no validator, so most of this suite is
 * negative: doctored records, torn periods, estimated values, unreachable archives, tampered composites and
 * self-referential audits must each be rejected, with the named code. The positive cases are the three synthetic
 * fixtures, which exist precisely so that the machinery is exercised without a single real number entering the
 * evidence.
 *
 * The one thing this suite deliberately cannot prove is that the corpus is non-empty. It is not: no real
 * hospitality issuer document is obtainable here, and pretending otherwise is the failure this pipeline exists to
 * prevent.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { loadHospitalityCalibrationV3 } from '../../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import {
  auditCorpus,
  auditRecord,
  calibrationDigest,
  computeOutputs,
  coverageReport,
  DEFAULT_WINDOW,
  digestOfObservationRecord,
  HOSPITALITY_BAND_FAMILIES,
  HOSPITALITY_OBSERVATION_SCHEMA,
  monthsBetween,
  selectAuditSample,
  selectRecordsOfRecord,
  validateObservation,
  type HospitalityObservationRecord,
} from '../../src/qualification/observations';
import { canonicalObservationJson } from '../../src/qualification/observations/hospitalityObservation';

const REPO = resolve(__dirname, '../../..');
const CORPUS = resolve(REPO, 'iips-platform/qualification/hospitality-batch-1');
const calibration = loadHospitalityCalibrationV3();
const context = { calibration, window: DEFAULT_WINDOW, repoRoot: REPO };

const fixtures: HospitalityObservationRecord[] = readdirSync(resolve(CORPUS, 'self-test-corpus'))
  .filter((file) => file.endsWith('.json'))
  .sort()
  .map((file) => JSON.parse(readFileSync(resolve(CORPUS, 'self-test-corpus', file), 'utf8')));

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/** Named lookups, because a positional index silently changes meaning when a file is added. */
const owned = fixtures.find((fixture) => fixture.recordId.includes('OWNED-FULL')) as HospitalityObservationRecord;
const managed = fixtures.find((fixture) => fixture.recordId.includes('RENORMALISED')) as HospitalityObservationRecord;
const capitalNa = fixtures.find((fixture) => fixture.recordId.includes('CAPITAL-NA')) as HospitalityObservationRecord;
const reseal = (record: HospitalityObservationRecord): HospitalityObservationRecord => {
  const body = clone(record);
  delete (body as { digest?: string }).digest;
  return { ...(body as HospitalityObservationRecord), digest: digestOfObservationRecord(body as HospitalityObservationRecord) };
};
const codesOf = (record: HospitalityObservationRecord): string[] => validateObservation(record, context).issues.map((issue) => issue.code);

test('W11-DF — the fixtures are well formed and rejected only as synthetic', () => {
  assert.equal(fixtures.length, 3);
  for (const fixture of fixtures) {
    assert.equal(fixture.schema, HOSPITALITY_OBSERVATION_SCHEMA);
    assert.equal(fixture.synthetic, true, 'a fixture without the synthetic flag would be admissible — that must never happen');
    assert.deepEqual(codesOf(fixture), ['SYNTHETIC_RECORD'], `${fixture.recordId} rejected for more than being synthetic: ${codesOf(fixture).join(', ')}`);
    assert.equal(fixture.calibrationDigest, calibrationDigest(calibration), 'fixture pinned to a different calibration');
    assert.equal(fixture.digest, digestOfObservationRecord(fixture), 'fixture digest does not reproduce');
  }
});

test('W11-DF — the admissible corpus is empty, and the runner must say so', () => {
  const records = readdirSync(resolve(CORPUS, 'records')).filter((file) => file.endsWith('.json'));
  assert.deepEqual(records, [], 'records/ must contain no observation until a real issuer document is archived');
});

test('W11-DF — a corpus of only synthetic fixtures yields zero admissible observations', () => {
  const admitted = fixtures.filter((fixture) => validateObservation(fixture, context).admissible);
  assert.deepEqual(admitted, [], 'a synthetic fixture was admitted');
  const coverage = coverageReport(admitted, calibration);
  assert.equal(coverage.familiesCovered, 0);
  assert.equal(coverage.allFamiliesBothSides, false);
});

/* ------------------------------------------------------------------ */
/* Negative controls — the validator must refuse                        */
/* ------------------------------------------------------------------ */

test('W11-DF — an imputed value is refused as an estimate', () => {
  const doctored = clone(owned);
  const occupancy = doctored.inputs.find((input) => input.field === 'occupancy');
  assert.ok(occupancy);
  (occupancy!.observation as { presence: string }).presence = 'IMPUTED';
  assert.ok(codesOf(reseal(doctored)).includes('ESTIMATED_VALUE'));
});

test('W11-DF — a vendor-derived value is refused', () => {
  const doctored = clone(owned);
  const revpar = doctored.inputs.find((input) => input.field === 'revpar');
  assert.ok(revpar);
  (revpar!.observation as { source: { kind: string; ref: string } }).source = { kind: 'VENDOR_ENTRY', ref: 'some-vendor' };
  assert.ok(codesOf(reseal(doctored)).includes('VENDOR_DERIVED_VALUE'));
});

test('W11-DF — an unreachable archive path is refused', () => {
  const doctored = clone(owned);
  (doctored.documents[0] as { archivePath: string }).archivePath = 'iips-platform/qualification/hospitality-batch-1/self-test-corpus/archive/does-not-exist.txt';
  assert.ok(codesOf(reseal(doctored)).includes('DOCUMENT_ARCHIVE_MISSING'));
});

test('W11-DF — a document hash that does not match its archived bytes is refused', () => {
  const doctored = clone(owned);
  (doctored.documents[0] as { sha256: string }).sha256 = 'a'.repeat(64);
  assert.ok(codesOf(reseal(doctored)).includes('DOCUMENT_HASH_MISMATCH'));
});

test('W11-DF — a period that is not twelve months is refused', () => {
  const doctored = clone(owned);
  (doctored.period as { months: number }).months = 9;
  assert.ok(codesOf(reseal(doctored)).includes('PERIOD_NOT_TWELVE_MONTHS'));
  const torn = clone(owned);
  (torn.period as { periodStart: string }).periodStart = '2025-07-01';
  assert.ok(codesOf(reseal(torn)).includes('PERIOD_NOT_TWELVE_MONTHS'));
});

test('W11-DF — a stale or future period is refused', () => {
  // PA-WR4-063 (48-month window): FY2023–FY2026 are admissible, so the stale probe uses FY2022-23's
  // predecessor. `2022-03-31` sits 56 months before `asOf` and is refused by the rolling boundary.
  const stale = clone(owned);
  (stale.period as { periodEnd: string }).periodEnd = '2022-03-31';
  assert.ok(codesOf(reseal(stale)).includes('PERIOD_OUT_OF_WINDOW'));
  const future = clone(owned);
  (future.period as { periodEnd: string }).periodEnd = '2027-03-31';
  assert.ok(codesOf(reseal(future)).includes('PERIOD_OUT_OF_WINDOW'));
});

test('W11-DF — a torn figure outside the plausible range is refused before it is scored', () => {
  const doctored = clone(owned);
  const occupancy = doctored.inputs.find((input) => input.field === 'occupancy');
  assert.ok(occupancy);
  (occupancy!.observation as { value: number }).value = 740;
  assert.ok(codesOf(reseal(doctored)).includes('VALUE_OUT_OF_RANGE'));
});

test('W11-DF — an output that does not recompute from its inputs is refused', () => {
  const doctored = clone(owned);
  (doctored.outputs as { composite: number }).composite = doctored.outputs.composite + 5;
  const codes = codesOf(reseal(doctored));
  assert.ok(codes.includes('OUTPUT_MISMATCH'), codes.join(', '));
});

test('W11-DF — a record edited after hashing is refused', () => {
  const doctored = clone(owned);
  (doctored.outputs as { composite: number }).composite = doctored.outputs.composite + 1;
  assert.ok(codesOf(doctored).includes('DIGEST_MISMATCH'), 'a stale digest must be caught even when the output also fails');
});

test('W11-DF — an unknown business model, metric binding or calibration is refused', () => {
  const model = clone(owned);
  (model.issuer as { businessModel: string }).businessModel = 'hostel';
  assert.ok(codesOf(reseal(model)).includes('BUSINESS_MODEL_UNKNOWN'));

  const metric = clone(owned);
  (metric.inputs[0] as { metricId: string }).metricId = 'HM-999-invented';
  assert.ok(codesOf(reseal(metric)).includes('METRIC_NOT_IN_CALIBRATION'));

  const calibrationMismatch = clone(owned);
  (calibrationMismatch as { calibrationDigest: string }).calibrationDigest = 'b'.repeat(64);
  assert.ok(codesOf(reseal(calibrationMismatch)).includes('CALIBRATION_DIGEST_MISMATCH'));
});

test('W11-DF — a non-hospitality or unverified issuer is refused', () => {
  const sector = clone(owned);
  (sector.issuer as { sector: string }).sector = 'Technology';
  const codes = codesOf(reseal(sector));
  assert.ok(codes.includes('SECTOR_NOT_HOSPITALITY'), codes.join(', '));

  const unverified = clone(owned);
  (unverified.issuer as { identityVerifiedBy: string }).identityVerifiedBy = '';
  assert.ok(codesOf(reseal(unverified)).includes('IDENTITY_UNVERIFIED'));

  const badLei = clone(owned);
  (badLei.issuer as { lei: string }).lei = 'NOT-A-LEI';
  assert.ok(codesOf(reseal(badLei)).includes('LEI_SHAPE_INVALID'));
});

test('W11-DF — an absence with no closed-vocabulary decision is refused', () => {
  const doctored = clone(capitalNa);
  const capitalRiskInput = doctored.inputs.find((input) => input.field === 'roic');
  assert.ok(capitalRiskInput);
  (capitalRiskInput!.observation as { reason?: string }).reason = undefined;
  assert.ok(codesOf(reseal(doctored)).includes('DECISION_CODE_UNKNOWN'));
});

/* ------------------------------------------------------------------ */
/* Provenance, digests and determinism                                  */
/* ------------------------------------------------------------------ */

test('W11-DF — the canonical digest ignores key order and refuses non-finite numbers', () => {
  assert.equal(canonicalObservationJson({ b: 1, a: 2 }), canonicalObservationJson({ a: 2, b: 1 }));
  assert.throws(() => canonicalObservationJson({ a: Number.NaN }), /non-finite/);
  const reordered = { digest: owned.digest, ...clone(owned) } as HospitalityObservationRecord;
  assert.equal(digestOfObservationRecord(reordered), owned.digest, 'a key-reordered record must hash identically');
});

test('W11-DF — execution is deterministic and the independent evaluator agrees exactly', () => {
  for (const fixture of fixtures) {
    const first = computeOutputs(fixture, calibration);
    const second = computeOutputs(fixture, calibration);
    assert.deepEqual(first, second);
    const audit = auditRecord(fixture, calibration);
    assert.equal(audit.agreementPercent, 100, `${fixture.recordId}: ${audit.findings.join('; ')}`);
    assert.equal(audit.passed, true);
  }
});

test('W11-DF — the independent evaluator is not the engine: a doctored output is caught by the audit', () => {
  const doctored = clone(owned);
  (doctored.outputs.pillars as Record<string, number>).occupancy = 90;
  const audit = auditRecord(reseal(doctored), calibration);
  assert.equal(audit.passed, false);
  assert.ok(audit.findings.some((finding) => /occupancy/.test(finding)), audit.findings.join(' | '));
});

test('W11-DF — the NA path is real: a missing input removes its pillar instead of scoring zero', () => {
  const withCapital = fixtures.find((fixture) => fixture.recordId.includes('CAPITAL-NA'));
  assert.ok(withCapital);
  assert.deepEqual(withCapital!.outputs.notApplicable, ['capital-risk']);
  const filled = fixtures.find((fixture) => fixture.recordId.includes('OWNED-FULL'));
  assert.deepEqual(filled!.outputs.notApplicable, []);
});

/* ------------------------------------------------------------------ */
/* Period selection                                                     */
/* ------------------------------------------------------------------ */

test('W11-DF — monthsBetween counts calendar months, and a restatement supersedes its as-filed twin', () => {
  assert.equal(monthsBetween('2025-04-01', '2026-03-31'), 12);
  assert.equal(monthsBetween('2025-01-01', '2025-12-31'), 12);

  const asFiled = clone(owned);
  const restated = clone(owned);
  (asFiled as { recordId: string }).recordId = 'A-AS-FILED';
  (restated as { recordId: string }).recordId = 'B-RESTATED';
  (restated.period as { basis: string }).basis = 'RESTATED';
  (restated.period as { restatementOf: string }).restatementOf = 'A-AS-FILED';
  const selection = selectRecordsOfRecord([asFiled, restated]);
  assert.equal(selection.selected.length, 1);
  assert.equal(selection.selected[0].recordId, 'B-RESTATED');
  assert.deepEqual(selection.superseded, [{ recordId: 'A-AS-FILED', by: 'B-RESTATED' }]);
});

test('W11-DF — two as-filed records for the same issuer-period are a duplicate, not a choice', () => {
  const first = clone(owned);
  const second = clone(owned);
  (first as { recordId: string }).recordId = 'DUP-1';
  (second as { recordId: string }).recordId = 'DUP-2';
  const selection = selectRecordsOfRecord([first, second]);
  assert.equal(selection.selected.length, 0);
  assert.equal(selection.duplicateIssuerPeriods.length, 1);
});

/* ------------------------------------------------------------------ */
/* Coverage and audit                                                   */
/* ------------------------------------------------------------------ */

test('W11-DF — coverage is measured against the calibration, and one record cannot cover both sides', () => {
  const single = coverageReport([owned], calibration);
  assert.ok(single.familiesCovered < HOSPITALITY_BAND_FAMILIES.length, 'one observation cannot straddle every threshold');
  const all = coverageReport(fixtures, calibration);
  assert.equal(all.familiesRequired, HOSPITALITY_BAND_FAMILIES.length);
  assert.ok(all.families.every((family) => family.thresholds.length > 0), 'a family with no discovered threshold is not being measured');
});

test('W11-DF — the audit sample is deterministic and at least 20 %', () => {
  const sample = selectAuditSample(fixtures);
  assert.ok(sample.length >= Math.ceil(fixtures.length * 0.2));
  assert.deepEqual(
    sample.map((record) => record.recordId),
    selectAuditSample([...fixtures].reverse()).map((record) => record.recordId),
    'sample order must not depend on input order',
  );
  const report = auditCorpus(fixtures, calibration);
  assert.equal(report.sampleSize, sample.length);
  assert.ok(report.fraction >= 0.2);
  assert.equal(report.agreementPercent, 100);
  assert.equal(report.passed, true);
});

test('W11-DF — an empty corpus cannot pass the audit', () => {
  const report = auditCorpus([], calibration);
  assert.equal(report.sampleSize, 0);
  assert.equal(report.passed, false, 'nothing audited is not an audit passing');
});
