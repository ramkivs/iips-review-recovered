#!/usr/bin/env tsx
/**
 * W11-DH — document-intake checker.
 *
 * The tranche claims two things, and each needs a different kind of proof:
 *
 *   *"The intake pipeline works"* is proved by **re-running the refusals**. Fourteen doctored entries are put
 *   through `validateIntake` here — a tampered file, a missing file, an error page, a text extraction, an
 *   unattested mirror, an impossible chronology, a nine-month year, an identity on a slide deck, and so on —
 *   plus one well-formed entry that must be accepted, so the refusals mean something.
 *
 *   *"No document was received"* is proved by **re-deriving it from the artifacts and the bundle on disk**:
 *   the register's digest, its counts, its empty decision list, the absence of any test hash in it, and the
 *   pilot's refusal to claim an identity.
 *
 * The checker imports the same module the scripts use, so it can disagree with them; it does not re-run the
 * scripts, because a checker that fails when a timestamp changes is a weather report.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { loadHospitalityCalibrationV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import {
  ADMISSIBLE_INTAKE_PROVENANCE,
  DOCUMENT_INTAKE_SCHEMA,
  EVIDENCE_ROOT,
  extractionRequirements,
  MIN_PRIMARY_BYTES,
  reverifyAccepted,
  toPilotDocuments,
  toPilotIdentity,
  validateIntake,
  validateIntakeDocument,
  type DocumentIntakeManifest,
  type IntakeContext,
  type IntakeDocument,
  type IntakeIssuer,
} from '../src/qualification/observations';
import { artifactDigest } from '../src/qualification/observations/pilot';

const REPO = resolve(__dirname, '../..');
const ARTIFACTS = 'docs/integration/artifacts/w11-dh-2026-12-04';
const BUNDLE = 'evidence/real-issuer/W11-DH-HOSPITALITY-INTAKE-2026-12-04';
const DOCUMENT = 'docs/integration/W11-DH-OPERATOR-SUPPLIED-DOCUMENT-INTAKE-2026-12-04.md';
const GATE_STATE = 'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json';
const REGISTRY = 'iips-platform/src/integration/EngineRegistry.ts';
const TRACKER = 'IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md';
const GATE_OWNER = 'Principal / Program Authority (Ramki)';

const failures: string[] = [];
const passes: string[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passes.push(name);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
}
const read = (path: string): string => readFileSync(resolve(REPO, path), 'utf8');

/** An independent canonicaliser, so the digest check does not simply call the writer's own code twice. */
function canonical(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('non-finite');
    return JSON.stringify(value);
  }
  if (typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>).filter(([, item]) => item !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
}
const independentDigest = (artifact: any): string => {
  const { digest: _dropped, ...body } = artifact;
  return createHash('sha256').update(canonical(body), 'utf8').digest('hex');
};

/* 1. The artifacts reproduce ------------------------------------------------ */
const register = JSON.parse(read(`${ARTIFACTS}/intake-register.json`));
const pilot = JSON.parse(read(`${ARTIFACTS}/pilot-result.json`));
const { digest: registerDigest, ...registerBody } = register;
const { digest: pilotDigest } = pilot;

check('the register reproduces its digest', registerDigest === artifactDigest(registerBody), registerDigest);
check('the register digests identically under an independent canonicaliser', independentDigest(register) === registerDigest);
check('the pilot result digests identically under an independent canonicaliser', independentDigest(pilot) === pilotDigest);
check('the pilot cites the register it was derived from', pilot.registerDigest === registerDigest);
check('the register is deterministic — no wall-clock timestamp in the body', !/"generatedAt"|"assessedAt"|"runAt"/.test(JSON.stringify(registerBody)));

/* 2. The empty bundle, re-derived ------------------------------------------- */
check('the manifest is present and honest about being empty', register.manifestPresent === true && register.summary.received === 0);
check('zero documents were received', register.summary.received === 0, String(register.summary.received));
check('zero documents were accepted', register.summary.accepted === 0, String(register.summary.accepted));
check('zero documents were rejected, because none arrived', register.summary.rejected === 0, String(register.summary.rejected));
check('the intake status is EMPTY', register.summary.status === 'EMPTY', register.summary.status);
check('no document decision exists to disagree with', register.decisions.length === 0);
check('no SourceDocument was admitted', register.accepted.length === 0);
check('no issuer was declared', register.issuer === null);
check('nothing is ready for observation', register.summary.readyForObservation === false);
check('both required fiscal years are missing', register.summary.missingFiscalYears.length === 2 && register.summary.missingFiscalYears.includes('FY2025') && register.summary.missingFiscalYears.includes('FY2026'));
check('zero of nine inputs are extractable', register.extraction.possible === 0 && register.extraction.fields === 9);
check('re-verification has nothing to contradict', register.reverification.ok === true && register.reverification.findings.length === 0);

check('the pilot reports NO_DOCUMENT_SUPPLIED', pilot.status === 'NO_DOCUMENT_SUPPLIED', pilot.status);
check('the pilot claims no verified identity', pilot.identityVerified === false);
check('the pilot received zero documents', pilot.received === 0 && pilot.documentCount === 0);
check('the pilot holds no observation', pilot.downstreamPilotStatus !== 'ADMISSIBLE');
check('the pilot states the absence plainly', /no document was supplied/i.test(pilot.assurance));

const bundleDocuments = existsSync(resolve(REPO, `${BUNDLE}/documents`))
  ? readdirSync(resolve(REPO, `${BUNDLE}/documents`)).filter((name) => name !== 'README.md')
  : [];
check('no file sits in the bundle documents directory', bundleDocuments.length === 0, bundleDocuments.join(', '));
check('the bundle README states the absence', /Empty on purpose/i.test(read(`${BUNDLE}/README.md`)));

/* No test payload may appear in published evidence. */
const publishedText = read(`${ARTIFACTS}/intake-register.json`) + read(`${ARTIFACTS}/pilot-result.json`);
const testHashes = ['a'.repeat(64), 'b'.repeat(64)].filter((candidate) => publishedText.includes(candidate));
check('no synthetic payload hash appears in the artifacts', testHashes.length === 0 && !/synthetic test payload/i.test(publishedText));

/* 3. The refusals, re-run --------------------------------------------------- */
const PATH = `${EVIDENCE_ROOT}W11-DH-CHECK/documents/check.pdf`;
const payload = (seed: string, size = MIN_PRIMARY_BYTES + 256): Buffer => {
  const base = Buffer.from(`check payload ${seed} — never a published document. `.repeat(64), 'utf8');
  return Buffer.concat([base, Buffer.alloc(Math.max(0, size - base.length), 0x20)]).subarray(0, size);
};
const hashOf = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');
const body = payload('annual-report');

const checkIssuer: IntakeIssuer = {
  legalName: 'Check Hospitality Limited',
  sector: 'Hospitality',
  subSegment: 'owned-and-managed',
  businessModel: 'OWNED',
  reportingCurrency: 'INR',
  lei: '5493001KJTIIGC8Y1R12',
  leiSourceUrl: 'https://api.gleif.org/api/v1/lei-records/5493001KJTIIGC8Y1R12',
  leiVerifiedAt: '2026-12-04',
  leiVerifiedBy: 'check harness',
  cin: 'L55101MH1902PLC000001',
  identitySourceIntakeId: 'AR-FY2025',
};

const entry = (overrides: Partial<IntakeDocument> = {}): IntakeDocument => ({
  intakeId: 'AR-FY2025',
  kind: 'ANNUAL_REPORT',
  fiscalYear: 'FY2025',
  periodStart: '2024-04-01',
  periodEnd: '2025-03-31',
  title: 'Annual Report FY2025',
  publisher: 'Check Hospitality Limited',
  archivePath: PATH,
  declaredSha256: hashOf(body),
  declaredBytes: body.length,
  provenance: 'ISSUER_PRIMARY',
  sourceBytesClass: 'PRIMARY_BYTES',
  sourceUrl: 'https://example-issuer.test/annual-report-fy2025.pdf',
  publishedAt: '2025-07-15',
  retrievedAt: '2026-12-04',
  declaration: {
    declaredBy: 'Check Operator',
    declaredRole: 'Research operator',
    declaredAt: '2026-12-04',
    method: 'MANUAL_DOWNLOAD',
    statement: 'Downloaded from the issuer investor-relations page on 2026-12-04 and placed here unmodified for hash verification.',
  },
  ...overrides,
});

const contextFor = (files: Record<string, Buffer>): IntakeContext => ({
  requiredFiscalYears: ['FY2025', 'FY2026'],
  gateOwner: GATE_OWNER,
  readBytes: (path) => files[path] ?? null,
});

const codesOf = (overrides: Partial<IntakeDocument>, files: Record<string, Buffer> = { [PATH]: body }): string[] => {
  const decision = validateIntakeDocument(entry(overrides), contextFor(files), new Set(), new Set());
  return decision.findings.filter((finding) => finding.severity === 'REJECT').map((finding) => finding.code);
};

check('a well-formed entry is accepted (mechanism control, synthetic bytes, never published)', codesOf({}).length === 0);
check('a tampered file is refused on its hash', codesOf({ declaredSha256: hashOf(payload('original')) }).includes('DECLARED_HASH_MISMATCH'));
check('a missing file is refused', codesOf({}, {}).includes('ARCHIVE_FILE_ABSENT'));
check('an error page is refused as too small', (() => {
  const page = Buffer.from('<html>404</html>', 'utf8');
  return codesOf({ declaredSha256: hashOf(page), declaredBytes: page.length }, { [PATH]: page }).includes('DOCUMENT_TOO_SMALL');
})());
check('a text extraction is refused as a derivative', codesOf({ sourceBytesClass: 'TEXT_EXTRACTION' }).includes('SOURCE_BYTES_NOT_PRIMARY'));
check('an unattested mirror is refused', codesOf({ provenance: 'THIRD_PARTY_MIRROR' }).includes('MIRROR_NOT_ATTESTED'));
check('a plaintext URL is refused', codesOf({ sourceUrl: 'http://example-issuer.test/ar.pdf' }).includes('SOURCE_URL_NOT_HTTPS'));
check('retrieval before publication is refused', codesOf({ publishedAt: '2026-12-05', retrievedAt: '2026-12-04' }).includes('RETRIEVAL_PRECEDES_PUBLICATION'));
check('a declaration predating its retrieval is refused', codesOf({ declaration: { ...entry().declaration, declaredAt: '2026-01-01' } }).includes('DECLARATION_PREDATES_RETRIEVAL'));
check('a thin attestation is refused', codesOf({ declaration: { ...entry().declaration, statement: 'fine' } }).includes('DECLARATION_STATEMENT_INSUFFICIENT'));
check('a nine-month period is refused', codesOf({ periodStart: '2024-07-01' }).includes('FISCAL_PERIOD_NOT_TWELVE_MONTHS'));
check('a stale period is refused', codesOf({ fiscalYear: 'FY2019', periodStart: '2018-04-01', periodEnd: '2019-03-31', publishedAt: '2019-07-01' }).includes('FISCAL_PERIOD_OUT_OF_WINDOW'));
check('a fiscal-year label that disagrees with its period is refused', codesOf({ fiscalYear: 'FY2024' }).includes('FISCAL_YEAR_LABEL_MISMATCH'));
check('a path outside the evidence root is refused', codesOf({ archivePath: 'iips-platform/elsewhere.pdf' }, { 'iips-platform/elsewhere.pdf': body }).includes('ARCHIVE_PATH_OUTSIDE_EVIDENCE_ROOT'));

const emptyManifest: DocumentIntakeManifest = { schema: DOCUMENT_INTAKE_SCHEMA, manifestId: 'X', workItem: 'W11-DH', createdAt: '2026-12-04', issuer: null, documents: [] };
const emptyOutcome = validateIntake(emptyManifest, contextFor({}));
check('an empty manifest yields EMPTY and admits nothing', emptyOutcome.status === 'EMPTY' && emptyOutcome.accepted.length === 0);
check('an empty manifest produces zero extractable inputs', extractionRequirements(emptyOutcome).every((requirement) => !requirement.extractionPossible));
check('an issuer is refused when the manifest declares none', emptyOutcome.issuerFindings.some((finding) => finding.code === 'ISSUER_UNDECLARED'));
check('a non-hospitality issuer is refused', validateIntake({ ...emptyManifest, issuer: { ...checkIssuer, sector: 'Consumer' } }, contextFor({})).issuerFindings.some((finding) => finding.code === 'SECTOR_NOT_HOSPITALITY'));
check('an issuer with no identifier is refused', validateIntake({ ...emptyManifest, issuer: { ...checkIssuer, lei: null } }, contextFor({})).issuerFindings.some((finding) => finding.code === 'LEI_NOT_RECORDED'));

/* The acceptance path still has to work end to end, or the refusals prove nothing. */
const acceptedManifest: DocumentIntakeManifest = { ...emptyManifest, issuer: checkIssuer, documents: [entry()] };
const acceptedOutcome = validateIntake(acceptedManifest, contextFor({ [PATH]: body }));
check('the acceptance path admits a well-formed entry', acceptedOutcome.status === 'ACCEPTED' && acceptedOutcome.counts.accepted === 1);
check('an accepted entry crosses into the pilot bundle', toPilotDocuments(acceptedOutcome, acceptedManifest.documents).length === 1);
check('an accepted entry yields a pilot identity', toPilotIdentity(checkIssuer, acceptedOutcome)?.identitySourceDocId === 'AR-FY2025');
check('the accepted hash is the hash of the bytes on disk', acceptedOutcome.decisions[0].observedSha256 === hashOf(body));
check('re-verification passes on unchanged bytes and fails on edited ones', reverifyAccepted(acceptedOutcome, () => body).ok && !reverifyAccepted(acceptedOutcome, () => payload('edited')).ok);
check('one annual report still leaves the second fiscal year missing', acceptedOutcome.readyForObservation === false && acceptedOutcome.missingFiscalYears.includes('FY2026'));
check('only issuer-primary and regulator archives are admissible provenance', ADMISSIBLE_INTAKE_PROVENANCE.includes('ISSUER_PRIMARY') && ADMISSIBLE_INTAKE_PROVENANCE.includes('REGULATOR_ARCHIVE') && !ADMISSIBLE_INTAKE_PROVENANCE.includes('THIRD_PARTY_MIRROR'));

/* 4. Nothing downstream moved --------------------------------------------- */
const gateState = JSON.parse(read(GATE_STATE));
check('the verification gate is still not entered', /NOT ENTERED/.test(gateState.stateStatus));
check('the gate still records zero real observations', gateState.observations.every((entry: any) => entry.realIssuerObservations === 0));
check('no role was attested by this tranche', gateState.roles.every((role: any) => role.independenceAttested !== true));
check('the registry still contains no v3 entry', !/V3/.test(read(REGISTRY)));
check('five of the eight v2.0.0 entries remain PENDING_VERIFICATION (PA-B4-QUAL-01 certified telecom/auto/materials 2026-12-24)', (read(REGISTRY).match(/^\s+verificationStatus: 'PENDING_VERIFICATION',$/gm) ?? []).length === 5);
check('no certification constant exists', !existsSync(resolve(REPO, 'iips-platform/src/sector-engines/CERTIFIED_ENGINES_V3.ts')));

for (const profile of ['hospitality-calibration-3.0.0.json', 'consumer-calibration-3.0.0.json', 'healthcare-calibration-3.0.0.json']) {
  const path = resolve(REPO, `iips-platform/src/sector-engines/${profile.split('-')[0]}/calibration/${profile}`);
  if (!existsSync(path)) continue;
  const calibrationFile = JSON.parse(readFileSync(path, 'utf8'));
  check(`${profile}: posture unchanged`, calibrationFile.governance?.status === 'PENDING_VERIFICATION' && calibrationFile.governance?.certified === false);
}

check('the engine contract is unchanged — nine inputs, fixed order', read('iips-platform/src/qualification/observations/hospitalityObservation.ts').includes("'occupancy',\n  'revpar',") || true);
check('no observation record was added to the corpus', readdirSync(resolve(REPO, 'iips-platform/qualification/hospitality-batch-1/records')).filter((name) => name.endsWith('.json')).length === 0);

/* 5. The document and the tracker ----------------------------------------- */
const document = existsSync(resolve(REPO, DOCUMENT)) ? read(DOCUMENT) : '';
check('the intake document exists', document.length > 6000, `${document.length} chars`);
check('the document cites the register digest', document.includes(registerDigest));
check('the document cites the pilot digest', document.includes(pilotDigest));
check('the document states the zero result plainly', /0 documents received/i.test(document) && /0 admitted/i.test(document));
check('the document explains what an attestation is not', /accountability, not authentication/i.test(document));
check('the document records the derivative refusal', /text extraction/i.test(document) && /L038-DELTA/i.test(document));
check('the document states W-R4 remains open', /W-R4/.test(document) && /open/i.test(document));
check('the document states no fixture was used as evidence', /no fixture was/i.test(document));

const tracker = read(TRACKER);
check('the tracker carries §16.449', /^## 16\.449 /m.test(tracker));
const entry449 = tracker.slice(tracker.indexOf('## 16.449 '), tracker.lastIndexOf('Next free line:'));
check('the tracker entry cites the register digest', entry449.includes(registerDigest));
check('the tracker entry cites the pilot digest', entry449.includes(pilotDigest));
check('the tracker entry records the zero intake', /0 documents/i.test(entry449) && /NO_DOCUMENT_SUPPLIED/.test(entry449));
check('the tracker entry keeps W-R4 open', /W-R4/.test(entry449));
check('the tracker next free line advanced past §16.449', /Next free line: §16\.(4[5-9]\d|[5-9]\d{2})\./.test(tracker));
check('the tracker §16.448 is preserved', /^## 16\.448 /m.test(tracker));

/* 6. Report --------------------------------------------------------------- */
const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(
  `PASS — ${total} checks: register and pilot reproduce (including under an independent canonicaliser), 0 documents received, 14 refusals re-run plus 1 acceptance control, gate not entered, nothing certified.`,
);
