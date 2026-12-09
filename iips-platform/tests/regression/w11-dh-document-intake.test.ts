/**
 * W11-DH — operator-supplied document intake.
 *
 * The value of this module is what it refuses. The tests therefore spend most of their assertions trying to get
 * a bad document admitted: bytes that do not match their declared hash, a file that is not there, an error page
 * saved as a "report", a page of extracted text offered as a filing, an unattested mirror, an impossible
 * chronology, a nine-month year and an identity that rests on a slide deck.
 *
 * Every byte used here is an in-memory buffer created by the test. Nothing is written to `evidence/`, and two
 * tests assert that the real bundle is still empty and that no test hash appears in the published register —
 * because a test that proves the door opens must never be mistaken for a document that came through it.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

import {
  DOCUMENT_INTAKE_SCHEMA,
  extractionRequirements,
  MIN_PRIMARY_BYTES,
  reverifyAccepted,
  toPilotDocuments,
  toPilotIdentity,
  toSourceDocument,
  validateIntake,
  validateIntakeDocument,
  validateIntakeIssuer,
  type DocumentIntakeManifest,
  type IntakeContext,
  type IntakeDocument,
  type IntakeFinding,
  type IntakeIssuer,
} from '../../src/qualification/observations';

const REPO = resolve(__dirname, '../../..');
const GATE_OWNER = 'Principal / Program Authority (Ramki)';
const PATH = 'evidence/real-issuer/TEST-BUNDLE/documents/hospitality-ar-fy2025.pdf';

/** Deterministic in-memory bytes, comfortably above the placeholder threshold. */
const bytesOf = (seed: string, size = MIN_PRIMARY_BYTES + 512): Buffer => {
  const base = Buffer.from(`${seed} — synthetic test payload, never a published document. `.repeat(64), 'utf8');
  return Buffer.concat([base, Buffer.alloc(Math.max(0, size - base.length), 0x20)]).subarray(0, size);
};

const hash = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

function document(overrides: Partial<IntakeDocument> = {}, payload = bytesOf('annual-report')): IntakeDocument {
  return {
    intakeId: 'AR-FY2025',
    kind: 'ANNUAL_REPORT',
    fiscalYear: 'FY2025',
    periodStart: '2024-04-01',
    periodEnd: '2025-03-31',
    title: 'Annual Report FY2025',
    publisher: 'Test Hospitality Limited',
    archivePath: PATH,
    declaredSha256: hash(payload),
    declaredBytes: payload.length,
    provenance: 'ISSUER_PRIMARY',
    sourceBytesClass: 'PRIMARY_BYTES',
    sourceUrl: 'https://example-issuer.test/investors/annual-report-fy2025.pdf',
    publishedAt: '2025-07-15',
    retrievedAt: '2026-12-04',
    declaration: {
      declaredBy: 'Test Operator',
      declaredRole: 'Research operator',
      declaredAt: '2026-12-04',
      method: 'MANUAL_DOWNLOAD',
      statement: 'I downloaded this file from the issuer investor-relations page on 2026-12-04 and placed it unmodified in the bundle.',
    },
    ...overrides,
  };
}

const issuer = (overrides: Partial<IntakeIssuer> = {}): IntakeIssuer => ({
  legalName: 'Test Hospitality Limited',
  sector: 'Hospitality',
  subSegment: 'owned-and-managed',
  businessModel: 'OWNED',
  reportingCurrency: 'INR',
  lei: '5493001KJTIIGC8Y1R12',
  leiSourceUrl: 'https://api.gleif.org/api/v1/lei-records/5493001KJTIIGC8Y1R12',
  leiVerifiedAt: '2026-12-04',
  leiVerifiedBy: 'Test verifying role',
  cin: 'L55101MH1902PLC000001',
  registeredOffice: 'Mumbai, India',
  identitySourceIntakeId: 'AR-FY2025',
  ...overrides,
});

function context(payloads: Readonly<Record<string, Buffer>>): IntakeContext {
  return {
    requiredFiscalYears: ['FY2025', 'FY2026'],
    gateOwner: GATE_OWNER,
    readBytes: (path) => payloads[path] ?? null,
  };
}

const codes = (findings: readonly IntakeFinding[]): string[] => findings.filter((finding) => finding.severity === 'REJECT').map((finding) => finding.code);

function decideOne(overrides: Partial<IntakeDocument>, payloads?: Record<string, Buffer>) {
  const payload = bytesOf('annual-report');
  const entry: IntakeDocument = { ...document(), ...overrides };
  const hashes = payloads ?? { [entry.archivePath]: payload };
  return validateIntakeDocument(entry, { ...context(hashes), minPrimaryBytes: MIN_PRIMARY_BYTES }, new Set(), new Set());
}

function manifest(overrides: Partial<DocumentIntakeManifest> = {}): DocumentIntakeManifest {
  return {
    schema: DOCUMENT_INTAKE_SCHEMA,
    manifestId: 'TEST-INTAKE',
    workItem: 'W11-DH',
    createdAt: '2026-12-04',
    issuer: issuer(),
    documents: [document()],
    ...overrides,
  };
}

/* ------------------------------------------------------------------ */
/* A. The door opens for a well-formed entry                           */
/* ------------------------------------------------------------------ */

test('a fully declared entry with matching bytes is accepted', () => {
  const payload = bytesOf('annual-report');
  const outcome = validateIntake(manifest({ documents: [document({}, payload)] }), context({ [PATH]: payload }));
  assert.equal(outcome.status, 'ACCEPTED');
  assert.deepEqual(outcome.counts, { received: 1, accepted: 1, rejected: 0 });
  assert.equal(outcome.decisions[0].accepted, true);
  assert.equal(outcome.decisions[0].observedSha256, hash(payload));
  assert.equal(outcome.decisions[0].observedBytes, payload.length);
});

test('an accepted entry becomes the SourceDocument an observation cites', () => {
  const payload = bytesOf('annual-report');
  const outcome = validateIntake(manifest({ documents: [document({}, payload)] }), context({ [PATH]: payload }));
  const [source] = outcome.accepted;
  assert.equal(source.docId, 'AR-FY2025');
  assert.equal(source.sha256, hash(payload));
  assert.equal(source.bytes, payload.length);
  assert.equal(source.archivePath, PATH);
  assert.equal(source.kind, 'ANNUAL_REPORT');
  assert.equal(toSourceDocument(document({}, payload)).docId, source.docId);
});

test('accepted documents cross into the W11-DG pilot bundle with their provenance intact', () => {
  const payload = bytesOf('annual-report');
  const docs = [document({}, payload)];
  const outcome = validateIntake(manifest({ documents: docs }), context({ [PATH]: payload }));
  const pilotDocuments = toPilotDocuments(outcome, docs);
  assert.equal(pilotDocuments.length, 1);
  assert.equal(pilotDocuments[0].provenanceClass, 'ISSUER_PRIMARY');
  assert.equal(pilotDocuments[0].retrievedBy, 'Test Operator');
  assert.equal(pilotDocuments[0].sha256, hash(payload));
});

test('the pilot identity is built only from an accepted filing', () => {
  const payload = bytesOf('annual-report');
  const outcome = validateIntake(manifest({ documents: [document({}, payload)] }), context({ [PATH]: payload }));
  const identity = toPilotIdentity(issuer(), outcome);
  assert.ok(identity);
  assert.equal(identity.lei, '5493001KJTIIGC8Y1R12');
  assert.equal(identity.identitySourceDocId, 'AR-FY2025');
});

test('readyForObservation requires identity and both annual reports', () => {
  const payload = bytesOf('annual-report');
  const onlyOne = validateIntake(manifest({ documents: [document({}, payload)] }), context({ [PATH]: payload }));
  assert.equal(onlyOne.readyForObservation, false);
  assert.deepEqual([...onlyOne.missingFiscalYears], ['FY2026']);
});

/* ------------------------------------------------------------------ */
/* B. Bytes and archive                                                */
/* ------------------------------------------------------------------ */

test('bytes that no longer match the declared hash are refused', () => {
  const declared = bytesOf('original');
  const onDisk = bytesOf('tampered');
  const decision = validateIntakeDocument(document({ declaredSha256: hash(declared), declaredBytes: declared.length }), context({ [PATH]: onDisk }), new Set(), new Set());
  assert.equal(decision.accepted, false);
  assert.ok(codes(decision.findings).includes('DECLARED_HASH_MISMATCH'));
});

test('a declaration describing a file that is not there is refused', () => {
  const decision = validateIntakeDocument(document(), context({}), new Set(), new Set());
  assert.equal(decision.accepted, false);
  assert.ok(codes(decision.findings).includes('ARCHIVE_FILE_ABSENT'));
  assert.equal(decision.observedSha256, null);
});

test('an error page saved as a report is too small to be one', () => {
  const small = Buffer.from('<html><body>404 Not Found</body></html>', 'utf8');
  const decision = validateIntakeDocument(document({ declaredSha256: hash(small), declaredBytes: small.length }), context({ [PATH]: small }), new Set(), new Set());
  assert.equal(decision.accepted, false);
  assert.ok(codes(decision.findings).includes('DOCUMENT_TOO_SMALL'));
});

test('a byte count that does not describe the file is refused', () => {
  const payload = bytesOf('annual-report');
  const decision = validateIntakeDocument(document({ declaredBytes: payload.length + 7 }, payload), context({ [PATH]: payload }), new Set(), new Set());
  assert.ok(codes(decision.findings).includes('DECLARED_BYTES_MISMATCH'));
});

test('a malformed hash is refused before any comparison', () => {
  const decision = decideOne({ declaredSha256: 'not-a-hash' });
  assert.ok(codes(decision.findings).includes('DECLARED_HASH_MALFORMED'));
});

test('bytes outside the evidence root are not governed evidence', () => {
  const payload = bytesOf('annual-report');
  const decision = validateIntakeDocument(
    document({ archivePath: 'iips-platform/qualification/hospitality-batch-1/anything.pdf' }, payload),
    context({ 'iips-platform/qualification/hospitality-batch-1/anything.pdf': payload }),
    new Set(),
    new Set(),
  );
  assert.ok(codes(decision.findings).includes('ARCHIVE_PATH_OUTSIDE_EVIDENCE_ROOT'));
});

test('a path that escapes the repository is refused', () => {
  const decision = decideOne({ archivePath: 'evidence/real-issuer/../../../etc/passwd' });
  assert.ok(codes(decision.findings).includes('ARCHIVE_PATH_INVALID'));
});

test('the same bytes cannot enter twice', () => {
  const payload = bytesOf('annual-report');
  const docs = [document({}, payload), document({ intakeId: 'AR-COPY', kind: 'REGULATORY_FILING' }, payload)];
  const outcome = validateIntake(manifest({ documents: docs }), context({ [PATH]: payload }));
  const failures = outcome.decisions.flatMap((decision) => codes(decision.findings));
  assert.ok(failures.includes('DOCUMENT_DUPLICATE_CONTENT'));
  assert.equal(outcome.counts.accepted, 1);
});

test('the same intakeId cannot be used twice', () => {
  const payload = bytesOf('annual-report');
  const docs = [document({}, payload), document({}, payload)];
  const outcome = validateIntake(manifest({ documents: docs }), context({ [PATH]: payload }));
  assert.ok(outcome.decisions.some((decision) => codes(decision.findings).includes('DOCUMENT_ID_DUPLICATE')));
});

/* ------------------------------------------------------------------ */
/* C. Provenance, source and chronology                                */
/* ------------------------------------------------------------------ */

test('an unattested third-party mirror is refused', () => {
  const decision = decideOne({ provenance: 'THIRD_PARTY_MIRROR' });
  assert.ok(codes(decision.findings).includes('MIRROR_NOT_ATTESTED'));
});

test('a mirror attested by someone other than the Gate Owner is still refused', () => {
  const decision = decideOne({
    provenance: 'THIRD_PARTY_MIRROR',
    attestation: { attestedBy: 'Some Analyst', attestedAt: '2026-12-04', reference: 'tracker §16.1' },
  });
  assert.ok(codes(decision.findings).includes('MIRROR_NOT_ATTESTED'));
});

test('a mirror with a Gate Owner attestation is accepted, but stays a mirror in the bundle', () => {
  const payload = bytesOf('annual-report');
  const doc = document({
    provenance: 'THIRD_PARTY_MIRROR',
    attestation: { attestedBy: GATE_OWNER, attestedAt: '2026-12-04', reference: 'chain-of-custody §3' },
  }, payload);
  const outcome = validateIntake(manifest({ documents: [doc] }), context({ [PATH]: payload }));
  assert.equal(outcome.decisions[0].accepted, true);
  assert.equal(toPilotDocuments(outcome, [doc])[0].provenanceClass, 'THIRD_PARTY_MIRROR');
});

test('a text extraction is not primary bytes', () => {
  const decision = decideOne({ sourceBytesClass: 'TEXT_EXTRACTION' });
  assert.ok(codes(decision.findings).includes('SOURCE_BYTES_NOT_PRIMARY'));
});

test('a plaintext source URL cannot establish provenance', () => {
  const decision = decideOne({ sourceUrl: 'http://example-issuer.test/annual-report.pdf' });
  assert.ok(codes(decision.findings).includes('SOURCE_URL_NOT_HTTPS'));
});

test('retrieval before publication is impossible and refused', () => {
  const decision = decideOne({ publishedAt: '2025-07-15', retrievedAt: '2025-07-01' });
  assert.ok(codes(decision.findings).includes('RETRIEVAL_PRECEDES_PUBLICATION'));
});

test('a filing published before its own period ends is refused', () => {
  const decision = decideOne({ periodEnd: '2025-03-31', publishedAt: '2025-03-01' });
  assert.ok(codes(decision.findings).includes('PUBLISHED_BEFORE_PERIOD_END'));
});

test('a declaration made before the retrieval it describes is refused', () => {
  const decision = decideOne({ retrievedAt: '2026-12-04', declaration: { ...document().declaration, declaredAt: '2026-06-01' } });
  assert.ok(codes(decision.findings).includes('DECLARATION_PREDATES_RETRIEVAL'));
});

test('a two-word attestation is not an attestation', () => {
  const decision = decideOne({ declaration: { ...document().declaration, statement: 'downloaded, looks fine' } });
  assert.ok(codes(decision.findings).includes('DECLARATION_STATEMENT_INSUFFICIENT'));
});

test('an anonymous file is refused', () => {
  const decision = decideOne({ declaration: { ...document().declaration, declaredBy: '   ' } });
  assert.ok(codes(decision.findings).includes('DECLARATION_NOT_ATTRIBUTED'));
});

/* ------------------------------------------------------------------ */
/* D. Period and identity                                              */
/* ------------------------------------------------------------------ */

test('a nine-month period cannot be pooled with an annual one', () => {
  const decision = decideOne({ periodStart: '2024-07-01', periodEnd: '2025-03-31' });
  assert.ok(codes(decision.findings).includes('FISCAL_PERIOD_NOT_TWELVE_MONTHS'));
});

test('a period outside the acquisition window is refused', () => {
  const decision = decideOne({ fiscalYear: 'FY2019', periodStart: '2018-04-01', periodEnd: '2019-03-31', publishedAt: '2019-07-01' });
  assert.ok(codes(decision.findings).includes('FISCAL_PERIOD_OUT_OF_WINDOW'));
});

test('the fiscal-year label must agree with the period it names', () => {
  const decision = decideOne({ fiscalYear: 'FY2024' });
  assert.ok(codes(decision.findings).includes('FISCAL_YEAR_LABEL_MISMATCH'));
});

test('a non-hospitality issuer is refused at intake, not scored later', () => {
  const payload = bytesOf('annual-report');
  const outcome = validateIntake(manifest({ issuer: issuer({ sector: 'Consumer' }), documents: [document({}, payload)] }), context({ [PATH]: payload }));
  const failures = codes(outcome.issuerFindings);
  assert.ok(failures.includes('SECTOR_NOT_HOSPITALITY'));
  assert.equal(outcome.readyForObservation, false);
});

test('an issuer with a name but no identifier is refused', () => {
  const payload = bytesOf('annual-report');
  const outcome = validateIntake(
    manifest({ issuer: issuer({ lei: null, leiSourceUrl: null, leiVerifiedAt: null, leiVerifiedBy: null }), documents: [document({}, payload)] }),
    context({ [PATH]: payload }),
  );
  assert.ok(codes(outcome.issuerFindings).includes('LEI_NOT_RECORDED'));
  assert.equal(toPilotIdentity(issuer({ lei: null }), outcome), null);
});

test('an identifier with no source cannot be re-checked', () => {
  const payload = bytesOf('annual-report');
  const outcome = validateIntake(manifest({ issuer: issuer({ leiSourceUrl: null }), documents: [document({}, payload)] }), context({ [PATH]: payload }));
  assert.ok(codes(outcome.issuerFindings).includes('LEI_SOURCE_MISSING'));
});

test('identity that cites a slide deck is unresolved', () => {
  const payload = bytesOf('annual-report');
  const doc = document({ kind: 'INVESTOR_PRESENTATION' }, payload);
  const outcome = validateIntake(manifest({ issuer: issuer({ identitySourceIntakeId: 'AR-FY2025' }), documents: [doc] }), context({ [PATH]: payload }));
  assert.ok(codes(outcome.issuerFindings).includes('IDENTITY_DOCUMENT_UNRESOLVED'));
});

test('identity that cites a document which was refused is unresolved', () => {
  const declared = bytesOf('original');
  const onDisk = bytesOf('tampered');
  const doc = document({ declaredSha256: hash(declared) }, onDisk);
  const findings = validateIntakeIssuer(issuer(), [], [doc]);
  assert.ok(codes(findings).includes('IDENTITY_DOCUMENT_UNRESOLVED'));
});

/* ------------------------------------------------------------------ */
/* E. Integration, reproducibility and the state of the world          */
/* ------------------------------------------------------------------ */

test('an accepted document is re-hashed after acceptance, so a later edit is caught', () => {
  const payload = bytesOf('annual-report');
  const outcome = validateIntake(manifest({ documents: [document({}, payload)] }), context({ [PATH]: payload }));
  assert.equal(reverifyAccepted(outcome, () => payload).ok, true);
  const edited = reverifyAccepted(outcome, () => bytesOf('edited-after-acceptance'));
  assert.equal(edited.ok, false);
  assert.match(edited.findings.join(' '), /no longer match the accepted hash/);
});

test('with no document, nothing is extractable and no value is implied', () => {
  const outcome = validateIntake(manifest({ documents: [] }), context({}));
  assert.equal(outcome.status, 'EMPTY');
  assert.equal(outcome.counts.received, 0);
  assert.equal(outcome.readyForObservation, false);
  const extraction = extractionRequirements(outcome);
  assert.equal(extraction.length, 9);
  assert.equal(extraction.filter((requirement) => requirement.extractionPossible).length, 0);
});

test('an accepted annual report makes extraction possible without producing a value', () => {
  const payload = bytesOf('annual-report');
  const outcome = validateIntake(manifest({ documents: [document({}, payload)] }), context({ [PATH]: payload }));
  const extraction = extractionRequirements(outcome);
  const occupancy = extraction.find((requirement) => requirement.field === 'occupancy');
  assert.ok(occupancy);
  assert.equal(occupancy.extractionPossible, true);
  assert.equal(outcome.accepted.length, 1);
});

test('the real bundle holds no archived document', () => {
  const listing = readFileSync(resolve(REPO, 'evidence/real-issuer/W11-DH-HOSPITALITY-INTAKE-2026-12-04/documents/README.md'), 'utf8');
  assert.match(listing, /Empty/);
  const register = JSON.parse(readFileSync(resolve(REPO, 'docs/integration/artifacts/w11-dh-2026-12-04/intake-register.json'), 'utf8'));
  assert.equal(register.summary.received, 0);
  assert.equal(register.summary.accepted, 0);
  assert.equal(register.accepted.length, 0);
});

test('no test hash appears in the published register', () => {
  const register = readFileSync(resolve(REPO, 'docs/integration/artifacts/w11-dh-2026-12-04/intake-register.json'), 'utf8');
  for (const seed of ['annual-report', 'tampered', 'edited-after-acceptance']) {
    assert.equal(register.includes(hash(bytesOf(seed))), false, `the register cites a synthetic test payload (${seed})`);
  }
});
