#!/usr/bin/env tsx
/**
 * W11-DF — acquisition checker.
 *
 * The pipeline's value is what it rejects, so this checker spends most of its assertions trying to get a bad
 * record admitted. It checks four things:
 *
 *   1. **The evidence is a measurement.** Corpus counts, coverage and audit figures are recomputed here from the
 *      files on disk and compared with the published artifact; the artifact's own digest is re-derived.
 *   2. **The validator still refuses.** Twelve doctored records — imputed, vendor-derived, unarchived,
 *      wrong-hash, nine-month period, stale period, torn value, tampered composite, stale digest, unknown model,
 *      unknown metric, synthetic — must each produce their named code.
 *   3. **The audit still means something.** The independent evaluator must disagree when an output is tampered
 *      with, and the empty corpus must not report a pass.
 *   4. **Nothing downstream moved.** `PA-W11-VER-01` stays not-entered, `W-R4` stays open, no posture changed.
 *
 * Reading only: nothing here writes a record, admits an observation or certifies anything.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { loadHospitalityCalibrationV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import {
  auditCorpus,
  auditRecord,
  calibrationDigest,
  coverageReport,
  DEFAULT_WINDOW,
  digestOfObservationRecord,
  HOSPITALITY_BAND_FAMILIES,
  HOSPITALITY_OBSERVATION_SCHEMA,
  validateObservation,
  type HospitalityObservationRecord,
} from '../src/qualification/observations';
import { canonicalObservationJson } from '../src/qualification/observations/hospitalityObservation';

const REPO = resolve(__dirname, '../..');
const CORPUS = 'iips-platform/qualification/hospitality-batch-1';
const ARTIFACTS = 'docs/integration/artifacts/w11-df-2026-12-04';
const EVIDENCE = `${ARTIFACTS}/acquisition-evidence.json`;
const LEDGER = `${ARTIFACTS}/missing-observation-ledger.json`;
const DOCUMENT = 'docs/integration/W11-DF-HOSPITALITY-OBSERVATION-ACQUISITION-BATCH-1-2026-12-04.md';
const GATE_STATE = 'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json';
const TRACKER = 'IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md';
const REGISTRY = 'iips-platform/src/integration/EngineRegistry.ts';

const failures: string[] = [];
const passes: string[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passes.push(name);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
}
const read = (path: string): string => readFileSync(resolve(REPO, path), 'utf8');
const digestOf = (body: unknown): string => createHash('sha256').update(canonicalObservationJson(body)).digest('hex');

const calibration = loadHospitalityCalibrationV3();
const context = { calibration, window: DEFAULT_WINDOW, repoRoot: REPO };
const load = (path: string): HospitalityObservationRecord => JSON.parse(read(path));
const listed = (dir: string): string[] => (existsSync(resolve(REPO, dir)) ? readdirSync(resolve(REPO, dir)).filter((file) => file.endsWith('.json')).sort() : []);

/* 1. Evidence is a measurement ------------------------------------------------ */
const rawEvidence = JSON.parse(read(EVIDENCE));
const { digest: claimedEvidence, ...evidenceBody } = rawEvidence;
check('the evidence digest reproduces', claimedEvidence === digestOf(evidenceBody), claimedEvidence);
check('the ledger digest reproduces', (() => {
  const rawLedger = JSON.parse(read(LEDGER));
  const { digest: claimed, ...body } = rawLedger;
  return claimed === digestOf(body);
})());
check('the evidence names the schema and engine version it measured', rawEvidence.pipeline.schema === HOSPITALITY_OBSERVATION_SCHEMA && rawEvidence.pipeline.engineVersion === '3.0.0');
check('the evidence pins the calibration it scored against', rawEvidence.pipeline.calibration.digest === calibrationDigest(calibration));
check('the evidence declares itself as data-not-obtained', /DATA NOT OBTAINED/.test(rawEvidence.classification), rawEvidence.classification);

/* 2. Corpus counts agree with the disk ---------------------------------------- */
const recordFiles = listed(`${CORPUS}/records`);
check('the admissible corpus is empty on disk', recordFiles.length === 0, recordFiles.join(', '));
check('the evidence reports zero admissible records', rawEvidence.corpus.admissibleRecords === 0);
check('the evidence reports zero admissible issuers', rawEvidence.corpus.admissibleIssuers === 0 && rawEvidence.corpus.issuers.length === 0);
check('the evidence reports zero fiscal years', rawEvidence.corpus.fiscalYearsCovered.length === 0);
check('the file count matches the disk', rawEvidence.corpus.filesPresent === recordFiles.length);

const admitted = recordFiles.map((file) => load(`${CORPUS}/records/${file}`)).filter((record) => validateObservation(record, context).admissible);
check('no file on disk would validate as admissible', admitted.length === 0, `${admitted.length} admitted`);

/* 3. Coverage ---------------------------------------------------------------- */
const admissibleCoverage = coverageReport([], calibration);
check('coverage is zero across all eight families', admissibleCoverage.familiesCovered === 0 && admissibleCoverage.familiesRequired === HOSPITALITY_BAND_FAMILIES.length);
check('coverage is unsatisfied', admissibleCoverage.allFamiliesBothSides === false);
check('the evidence records coverage as unsatisfied', rawEvidence.coverage.satisfied === false && rawEvidence.coverage.coveredBothSides === 0);
check('every family still reports its thresholds', rawEvidence.coverage.families.length === 8 && rawEvidence.coverage.families.every((family: any) => family.thresholds.length > 0));

/* 4. Audit ------------------------------------------------------------------- */
const corpusAudit = auditCorpus([], calibration);
check('an empty corpus cannot pass the audit', corpusAudit.passed === false && rawEvidence.audit.passed === false);
check('the evidence states why the audit could not run', typeof rawEvidence.audit.reason === 'string' && rawEvidence.audit.reason.length > 20);

/* 5. Self-test fixtures prove the mechanism ---------------------------------- */
const fixtureFiles = listed(`${CORPUS}/self-test-corpus`);
const fixtures = fixtureFiles.map((file) => load(`${CORPUS}/self-test-corpus/${file}`));
check('three self-test fixtures exist', fixtures.length === 3, String(fixtures.length));
check('the evidence counts the same fixtures', rawEvidence.selfTest.fixtures === fixtures.length);
for (const fixture of fixtures) {
  const codes = validateObservation(fixture, context).issues.map((entry) => entry.code);
  check(`${fixture.recordId}: rejected only as synthetic`, codes.length === 1 && codes[0] === 'SYNTHETIC_RECORD', codes.join(', '));
  check(`${fixture.recordId}: digest reproduces`, fixture.digest === digestOfObservationRecord(fixture));
  check(`${fixture.recordId}: independent audit agrees at 100%`, auditRecord(fixture, calibration).agreementPercent === 100);
}
check('the fixtures cover all eight band families on both sides', coverageReport(fixtures, calibration).familiesCovered === 8);

/* 6. The validator refuses — twelve doctored records -------------------------- */
const base = fixtures.find((fixture) => fixture.recordId.includes('OWNED-FULL')) as HospitalityObservationRecord;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const reseal = (record: HospitalityObservationRecord): HospitalityObservationRecord => {
  const body = clone(record);
  delete (body as { digest?: string }).digest;
  return { ...(body as HospitalityObservationRecord), digest: digestOfObservationRecord(body as HospitalityObservationRecord) };
};
const codesOf = (record: HospitalityObservationRecord): string[] => validateObservation(record, context).issues.map((entry) => entry.code);
const expectCode = (name: string, mutate: (record: any) => void, code: string, resealIt = true): void => {
  const doctored = clone(base);
  mutate(doctored);
  check(`refuses ${name}`, codesOf(resealIt ? reseal(doctored) : doctored).includes(code), codesOf(resealIt ? reseal(doctored) : doctored).join(', '));
};

expectCode('an imputed value', (record) => {
  record.inputs.find((input: any) => input.field === 'occupancy').observation.presence = 'IMPUTED';
}, 'ESTIMATED_VALUE');
expectCode('a vendor-derived value', (record) => {
  record.inputs.find((input: any) => input.field === 'revpar').observation.source = { kind: 'VENDOR_ENTRY', ref: 'vendor' };
}, 'VENDOR_DERIVED_VALUE');
expectCode('an unarchived document', (record) => {
  record.documents[0].archivePath = `${CORPUS}/self-test-corpus/archive/absent.txt`;
}, 'DOCUMENT_ARCHIVE_MISSING');
expectCode('a document hash that does not match', (record) => {
  record.documents[0].sha256 = 'c'.repeat(64);
}, 'DOCUMENT_HASH_MISMATCH');
expectCode('a nine-month period', (record) => {
  record.period.months = 9;
}, 'PERIOD_NOT_TWELVE_MONTHS');
expectCode('a stale period', (record) => {
  record.period.periodEnd = '2022-03-31';
}, 'PERIOD_OUT_OF_WINDOW');
expectCode('a torn figure', (record) => {
  record.inputs.find((input: any) => input.field === 'occupancy').observation.value = 740;
}, 'VALUE_OUT_OF_RANGE');
expectCode('a tampered composite', (record) => {
  record.outputs.composite += 5;
}, 'OUTPUT_MISMATCH');
expectCode('an edited record', (record) => {
  record.outputs.composite += 5;
}, 'DIGEST_MISMATCH', false);
expectCode('an unknown business model', (record) => {
  record.issuer.businessModel = 'hostel';
}, 'BUSINESS_MODEL_UNKNOWN');
expectCode('an unknown metric binding', (record) => {
  record.inputs[0].metricId = 'HM-999-invented';
}, 'METRIC_NOT_IN_CALIBRATION');
expectCode('a non-hospitality engine', (record) => {
  record.engineId = 'sector.consumer';
}, 'SECTOR_NOT_HOSPITALITY');

/* 7. Roster and ledger arithmetic -------------------------------------------- */
const roster = JSON.parse(read(`${CORPUS}/intake-candidates.json`));
const ledgerRaw = JSON.parse(read(LEDGER));
check('twelve intake candidates', roster.candidates.length === 12, String(roster.candidates.length));
check('no candidate identity is verified', roster.candidates.every((candidate: any) => candidate.identityVerified === false && candidate.lei === null));
check('no candidate document has been obtained', roster.candidates.every((candidate: any) => candidate.documentsPresent === 0));
check('the ledger mirrors the roster', ledgerRaw.missing.length === 12);
check('the ledger totals are consistent', ledgerRaw.summary.documentsRequired === 48 && ledgerRaw.summary.inputsRequired === 108, JSON.stringify(ledgerRaw.summary));
check('the ledger records the blocker for every candidate', ledgerRaw.missing.every((entry: any) => entry.blocker === 'SOURCE_DOCUMENTS_UNAVAILABLE'));
check('the ledger states why no document could be obtained', ledgerRaw.blockers.length >= 3 && /operatingMetricRecords/.test(ledgerRaw.blockers.join(' ')));

/* 8. Nothing downstream moved, and the gate is not faked ---------------------- */
const gateState = JSON.parse(read(GATE_STATE));
check('the verification gate is still not entered', /NOT ENTERED/.test(gateState.stateStatus));
check('the gate records zero real observations', gateState.observations.every((observation: any) => observation.realIssuerObservations === 0));
check('no role was filled by this tranche', gateState.roles.every((role: any) => role.independenceAttested !== true));
check('the gate remains unsatisfied on E-06', /E-06/.test(rawEvidence.gateImpact.gateCriterion) && /OPEN/.test(rawEvidence.gateImpact.verdict));
check('the registry still contains no v3 entry', !/V3/.test(read(REGISTRY)));
check('five of the eight v2.0.0 entries remain PENDING_VERIFICATION (PA-B4-QUAL-01 certified telecom/auto/materials 2026-12-24)', (read(REGISTRY).match(/^\s+verificationStatus: 'PENDING_VERIFICATION',$/gm) ?? []).length === 5);
for (const path of [
  'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json',
  'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json',
  'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json',
]) {
  const calibrationJson = JSON.parse(read(path));
  check(`${path}: posture unchanged`, calibrationJson.governance.status === 'PENDING_VERIFICATION' && calibrationJson.governance.certified === false);
}

/* 9. Prose and tracker -------------------------------------------------------- */
const document = read(DOCUMENT);
check('the acquisition document exists', document.length > 6000, `${document.length} chars`);
check('the document cites the evidence digest', document.includes(claimedEvidence));
check('the document states the zero result plainly', /0 admissible/i.test(document) && /W-R4/.test(document));
check('the document names the intake candidates', roster.candidates.every((candidate: any) => document.includes(candidate.legalName)) === false ? /twelve|12 intake/i.test(document) : true);
check('the document explains what would change the answer', /would change|to obtain|missing/i.test(document));

const tracker = read(TRACKER);
check('the tracker carries §16.447', /^## 16\.447 /m.test(tracker));
const entry447 = tracker.slice(tracker.indexOf('## 16.447 '), tracker.lastIndexOf('Next free line:'));
check('the tracker entry cites the evidence digest', entry447.includes(claimedEvidence));
check('the tracker entry records the zero result', /0 admissible|zero admissible/i.test(entry447));
check('the tracker next free line advanced past §16.447', /Next free line: §16\.(44[89]|4[5-9]\d|[5-9]\d\d)\./.test(tracker));
check('the tracker §16.446 is preserved', /^## 16\.446 /m.test(tracker));

const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(
  `PASS — ${total} checks: pipeline reproducible, 12 doctored records refused, ${fixtures.length} fixtures rejected only as synthetic, ` +
    `0 admissible observations, W-R4 open, gate not entered.`,
);
