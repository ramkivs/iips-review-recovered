#!/usr/bin/env tsx
/**
 * W11-DF — run the hospitality observation acquisition and publish its evidence.
 *
 * What this does, in order:
 *
 *   1. loads the pinned `v3.0.0` calibration and the batch-1 corpus;
 *   2. validates every record in `records/` (the **admissible** corpus) and reports exactly why each rejected
 *      record failed;
 *   3. runs the same pipeline over `self-test-corpus/` — synthetic fixtures that must be rejected for
 *      `SYNTHETIC_RECORD` and nothing else, which is how the mechanism is proven where no real data exists;
 *   4. measures band-family coverage on the admissible corpus (both sides of a threshold, per family);
 *   5. runs the deterministic ≥20 % audit and requires 100 % agreement;
 *   6. writes `acquisition-evidence.json` and `missing-observation-ledger.json`.
 *
 * The evidence is a *measurement*, not a claim: every number in it is computed here. If the corpus is empty the
 * evidence says so, and `E-06` stays unsatisfied.
 */
import { readFileSync, mkdirSync, existsSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

import { loadHospitalityCalibrationV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import {
  auditCorpus,
  auditRecord,
  calibrationDigest,
  computeOutputs,
  coverageReport,
  DEFAULT_WINDOW,
  HOSPITALITY_BAND_FAMILIES,
  HOSPITALITY_OBSERVATION_SCHEMA,
  HOSPITALITY_ENGINE_VERSION,
  selectRecordsOfRecord,
  validateObservation,
  type HospitalityObservationRecord,
} from '../src/qualification/observations';
import { canonicalObservationJson } from '../src/qualification/observations/hospitalityObservation';

const REPO = resolve(__dirname, '../..');
const CORPUS = 'iips-platform/qualification/hospitality-batch-1';
const OUT = 'docs/integration/artifacts/w11-df-2026-12-04';

const calibration = loadHospitalityCalibrationV3();
const context = { calibration, window: DEFAULT_WINDOW, repoRoot: REPO };

const readJsonDir = (relative: string): { path: string; record: HospitalityObservationRecord }[] => {
  const absolute = resolve(REPO, relative);
  if (!existsSync(absolute)) return [];
  return readdirSync(absolute)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => ({
      path: `${relative}/${file}`,
      record: JSON.parse(readFileSync(resolve(absolute, file), 'utf8')) as HospitalityObservationRecord,
    }));
};

const digestOf = (body: unknown): string => createHash('sha256').update(canonicalObservationJson(body)).digest('hex');

/* 1. Admissible corpus ------------------------------------------------------- */
const corpusFiles = readJsonDir(`${CORPUS}/records`);
const admissible: HospitalityObservationRecord[] = [];
const rejected: { recordId: string; path: string; codes: string[]; details: string[] }[] = [];

for (const file of corpusFiles) {
  const result = validateObservation(file.record, context);
  if (result.admissible) admissible.push(file.record);
  else rejected.push({ recordId: file.record.recordId ?? file.path, path: file.path, codes: result.issues.map((issue) => issue.code), details: result.issues.map((issue) => `${issue.code} ${issue.path}: ${issue.detail}`) });
}

/* 2. Self-test corpus -------------------------------------------------------- */
const fixtureFiles = readJsonDir(`${CORPUS}/self-test-corpus`);
const fixtures = fixtureFiles.map((file) => {
  const validation = validateObservation(file.record, context);
  const audit = auditRecord(file.record, calibration);
  const codes = validation.issues.map((issue) => issue.code);
  return {
    recordId: file.record.recordId,
    path: file.path,
    schemaValid: codes.filter((code) => code !== 'SYNTHETIC_RECORD').length === 0,
    rejectedOnlyAsSynthetic: codes.length === 1 && codes[0] === 'SYNTHETIC_RECORD',
    codes,
    auditAgreementPercent: audit.agreementPercent,
    auditPassed: audit.passed,
    composite: file.record.outputs.composite,
    notApplicable: file.record.outputs.notApplicable,
    digest: file.record.digest,
  };
});

/* 3. Coverage ---------------------------------------------------------------- */
const admissibleCoverage = coverageReport(admissible, calibration);
const fixtureCoverage = coverageReport(fixtures.length > 0 ? fixtureFiles.map((file) => file.record) : [], calibration);
const selection = selectRecordsOfRecord(admissible);

/* 4. Audit ------------------------------------------------------------------- */
const audit = auditCorpus(admissible, calibration);

/* 5. Fiscal-year and issuer coverage ----------------------------------------- */
const issuers = [...new Set(admissible.map((record) => record.issuer.lei))].sort();
const fiscalYears = [...new Set(admissible.map((record) => record.period.fiscalYear))].sort();

/* 6. Reproducible execution over whatever is admissible --------------------- */
const executed = admissible.map((record) => {
  const computed = computeOutputs(record, calibration);
  return {
    recordId: record.recordId,
    composite: computed.composite,
    pillars: computed.pillars,
    notApplicable: computed.notApplicable,
    reproduces: Math.abs(computed.composite - record.outputs.composite) <= 1e-9,
  };
});

/* 7. Roster / missing-observation ledger ------------------------------------ */
const roster = JSON.parse(readFileSync(resolve(REPO, `${CORPUS}/intake-candidates.json`), 'utf8'));
const ledger = {
  ledgerId: 'W11-DF-MISSING-OBSERVATIONS',
  workItem: 'W11-DF',
  date: '2026-12-04',
  roster: `${CORPUS}/intake-candidates.json`,
  window: roster.window,
  requiredDocuments: roster.requiredDocuments,
  requiredInputs: roster.requiredInputs,
  summary: {
    candidates: roster.candidates.length,
    identityVerified: roster.candidates.filter((candidate: any) => candidate.identityVerified === true).length,
    documentsObtained: roster.candidates.reduce((sum: number, candidate: any) => sum + candidate.documentsPresent, 0),
    documentsRequired: roster.candidates.reduce((sum: number, candidate: any) => sum + candidate.documentsRequired, 0),
    inputsObtained: roster.candidates.reduce((sum: number, candidate: any) => sum + candidate.inputsPresent, 0),
    inputsRequired: roster.candidates.reduce((sum: number, candidate: any) => sum + candidate.inputsRequired, 0),
    admissibleObservations: admissible.length,
  },
  blockers: [
    'No primary issuer document is obtainable in this environment: the repository holds no hospitality issuer financial statements, and the working environment has no access to filings, exchange archives or issuer websites.',
    'operatingMetricRecords is 0 on the installed dataset (IID-S4-R6-OPERATING-METRICS-2026-11-18.md), so no engine input can be sourced from a governed dataset either.',
    'Identity verification cannot be performed without a regulatory source, so no LEI is recorded for any candidate (LEI_FIELD left null rather than guessed).',
    'Occupancy and RevPAR are not derivable from financial statements alone; both require a results release or investor presentation that is not held.'
  ],
  missing: roster.candidates.map((candidate: any) => ({
    slot: candidate.slot,
    legalName: candidate.legalName,
    candidateBusinessModel: candidate.candidateBusinessModel,
    lei: candidate.lei,
    identityVerified: candidate.identityVerified,
    documentsMissing: roster.requiredDocuments,
    inputsMissing: roster.requiredInputs,
    missingObservation: `2 periods (FY2025 ending 2025-03-31 and FY2026 ending 2026-03-31) x ${roster.requiredInputs.length} inputs = ${2 * (roster.requiredInputs as string[]).length} values`,
    blocker: 'SOURCE_DOCUMENTS_UNAVAILABLE',
  })),
  digest: '',
};
const ledgerWithDigest = { ...ledger, digest: digestOf({ ...ledger, digest: undefined }) };

/* 8. Evidence ----------------------------------------------------------------- */
const evidenceBody = {
  workItem: 'W11-DF',
  date: '2026-12-04',
  classification:
    'ACQUISITION EVIDENCE — MECHANISM DELIVERED, DATA NOT OBTAINED. No observation is admissible; W-R4 remains open and PA-W11-VER-01 E-06 remains unsatisfied.',
  pipeline: {
    schema: HOSPITALITY_OBSERVATION_SCHEMA,
    engineId: 'sector.hospitality',
    engineVersion: HOSPITALITY_ENGINE_VERSION,
    calibration: { version: calibration.version, digest: calibrationDigest(calibration) },
    window: DEFAULT_WINDOW,
    correlation: { auditFraction: 0.2, auditAgreementRequired: 100 },
  },
  corpus: {
    directory: `${CORPUS}/records`,
    filesPresent: corpusFiles.length,
    admissibleRecords: admissible.length,
    admissibleIssuers: issuers.length,
    rejectedRecords: rejected,
    fiscalYearsCovered: fiscalYears,
    issuers,
  },
  coverage: {
    required: HOSPITALITY_BAND_FAMILIES.length,
    coveredBothSides: admissibleCoverage.familiesCovered,
    families: admissibleCoverage.families,
    satisfied: admissibleCoverage.allFamiliesBothSides,
  },
  execution: { recordsExecuted: executed.length, reproduces: executed.every((entry) => entry.reproduces), results: executed },
  audit: {
    sampleSize: audit.sampleSize,
    fraction: audit.fraction,
    agreementPercent: audit.results.length === 0 ? null : audit.agreementPercent,
    passed: audit.passed,
    reason: admissible.length === 0 ? 'no admissible record exists to sample — the audit cannot be attempted' : null,
    results: audit.results,
  },
  selfTest: {
    purpose: 'proves schema, provenance hashing, digest, execution, independent recomputation, coverage and audit on synthetic fixtures without admitting a single number',
    fixtures: fixtures.length,
    allRejectedOnlyAsSynthetic: fixtures.every((fixture) => fixture.rejectedOnlyAsSynthetic),
    allAuditsAgree: fixtures.every((fixture) => fixture.auditPassed && fixture.auditAgreementPercent === 100),
    coverageOnFixtures: { coveredBothSides: fixtureCoverage.familiesCovered, required: fixtureCoverage.familiesRequired },
    fixtureDetail: fixtures,
  },
  gateImpact: {
    requirement: 'W-R4',
    gateCriterion: 'E-06',
    floor: { issuersRequired: 12, fiscalYearsRequired: 2, bandFamiliesRequired: HOSPITALITY_BAND_FAMILIES.length },
    obtained: { issuers: issuers.length, fiscalYears: fiscalYears.length, bandFamiliesBothSides: admissibleCoverage.familiesCovered },
    verdict: admissible.length === 0 ? 'W-R4 REMAINS OPEN — E-06 REMAINS UNSATISFIED' : 'see corpus counts',
  },
  reasonNoData: [
    'No primary hospitality issuer document exists in this repository and none is reachable from this environment.',
    'An observation requires an archived document whose SHA-256 the validator can re-check; without the document there is nothing to hash.',
    'operatingMetricRecords is 0 on the installed dataset, so the governed-dataset path is also empty.',
    'The alternative — constructing plausible figures — is excluded by W-R4 and rejected by the validator as ESTIMATED_VALUE.',
  ],
  supersedes: null,
  digest: '',
};

const evidence = { ...evidenceBody, digest: digestOf({ ...evidenceBody, digest: undefined }) };

mkdirSync(resolve(REPO, OUT), { recursive: true });
writeFileSync(resolve(REPO, `${OUT}/acquisition-evidence.json`), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
writeFileSync(resolve(REPO, `${OUT}/missing-observation-ledger.json`), `${JSON.stringify(ledgerWithDigest, null, 2)}\n`, 'utf8');

console.log(`evidence   ${evidence.digest}`);
console.log(`ledger     ${ledgerWithDigest.digest}`);
console.log(`corpus     ${corpusFiles.length} files · ${admissible.length} admissible · ${issuers.length} issuers · ${fiscalYears.length} fiscal years`);
console.log(`coverage   ${admissibleCoverage.familiesCovered}/${HOSPITALITY_BAND_FAMILIES.length} families both sides (admissible) · ${fixtureCoverage.familiesCovered}/${fixtureCoverage.familiesRequired} on fixtures`);
console.log(`audit      sample ${audit.sampleSize} · ${audit.results.length === 0 ? 'not attemptable' : `${audit.agreementPercent}%`} · passed ${audit.passed}`);
console.log(`self-test  ${fixtures.length} fixtures, all rejected only as synthetic: ${fixtures.every((fixture) => fixture.rejectedOnlyAsSynthetic)}, all audits 100%: ${fixtures.every((fixture) => fixture.auditPassed && fixture.auditAgreementPercent === 100)}`);
console.log(`W-R4       ${evidence.gateImpact.verdict}`);
if (rejected.length > 0) for (const entry of rejected) console.log(`  rejected ${entry.recordId}: ${entry.codes.join(', ')}`);
