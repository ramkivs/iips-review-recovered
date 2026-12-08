/**
 * `W11-EE` — the external evidence archive contract.
 *
 * This suite is the executable form of the `W11-EA` §A7 resolution. It has to prove four things that pull in
 * different directions, so it is organised around them:
 *
 *  1. **Verifiable provenance without repository residency.** An operator's filing, held outside the tree, still
 *     yields a digest that is recomputed from the real bytes and re-checked later.
 *  2. **Fail-closed on every integrity axis.** Modified, missing, resized, mismatched, derivative, unattested
 *     mirror, unknown rights, unstated basis, out-of-repo-traversal — each refused, each with its own code.
 *  3. **The no-commit rule is enforced, not merely documented.** The committed register cannot carry bytes, text
 *     or an absolute path, and a binary document under the governed evidence root is refused.
 *  4. **Nothing here retrieves anything.** There is no acquisition function; the closed method vocabulary has no
 *     automated member and rejects one.
 *
 * Every file this suite creates lives in a temporary directory that is **outside** the repository working tree,
 * which is also the property under test in `ARCHIVE_ROOT_INSIDE_REPOSITORY`.
 */
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import {
  ADMISSIBLE_ARCHIVE_PROVENANCE,
  ARCHIVE_ACQUISITION_METHODS,
  EVIDENCE_ARCHIVE_ENV,
  EXTERNAL_ARCHIVE_REGISTER_SCHEMA,
  EXTERNAL_REFERENCE_PREFIX,
  MIN_EXTERNAL_PRIMARY_BYTES,
  assertNoSourceDocumentsCommitted,
  buildExternalArchiveRegister,
  evaluateArchiveRights,
  parseExternalReference,
  prefixedDigest,
  resolveExternalArchiveRoot,
  reverifyExternalArchive,
  sha256OfBytes,
  verifyExternalArchiveDocument,
  type ExternalArchiveContext,
  type ExternalArchiveDocumentInput,
} from '../../src/qualification/observations/externalArchive';
import { EVIDENCE_ROOT } from '../../src/qualification/observations/intake';
import type { SourceRightsDeclaration } from '../../src/investment/fundamentals/manifest';

const REPO = resolve(__dirname, '../../..');

/* A payload that is comfortably above the minimum and stable across runs. */
const PAYLOAD = Buffer.from(`%PDF-1.7\n${'A'.repeat(MIN_EXTERNAL_PRIMARY_BYTES)}\n%%EOF\n`, 'utf8');

let root = '';
let outsideRepo = '';

before(() => {
  // Created under the OS temp dir, so it is guaranteed to be outside the repository working tree.
  outsideRepo = mkdtempSync(join(tmpdir(), 'iips-ee-'));
  root = join(outsideRepo, 'archive');
  mkdirSync(join(root, 'eicher'), { recursive: true });
  writeFileSync(join(root, 'eicher', 'ar-fy26.pdf'), PAYLOAD);
});

after(() => {
  rmSync(outsideRepo, { recursive: true, force: true });
});

const context = (): ExternalArchiveContext => ({ repoRoot: REPO, absoluteRoot: root, gateOwner: 'Principal / Program Authority (Ramki)' });

const rights = (over: Partial<SourceRightsDeclaration> = {}): SourceRightsDeclaration => ({
  state: 'OPERATOR_ASSERTED',
  basis: 'filed with the exchange and downloaded by the operator for personal research use',
  note: '',
  ...over,
});

const input = (over: Partial<ExternalArchiveDocumentInput> = {}): ExternalArchiveDocumentInput => ({
  externalRef: `${EXTERNAL_REFERENCE_PREFIX}eicher/ar-fy26.pdf`,
  expectedSha256: sha256OfBytes(PAYLOAD),
  expectedBytes: PAYLOAD.length,
  capturedAt: '2026-12-08',
  fidelity: 'BYTE_IDENTICAL',
  provenance: 'ISSUER_PRIMARY',
  acquisitionMethod: 'MANUAL_PERSONAL_LOCAL',
  locator: 'Annual Report FY2025-26, p. 42',
  rights: rights(),
  ...over,
});

const codes = (findings: readonly { code: string }[]): string[] => findings.map((finding) => finding.code);

/* ------------------------------------------------------------------ */
/* 1. The happy path, and what it records                              */
/* ------------------------------------------------------------------ */

describe('W11-EE — a valid external document is verified and recorded', () => {
  test('matching digest is accepted and the observed hash equals the recorded hash', () => {
    const result = verifyExternalArchiveDocument(input(), context());
    assert.equal(result.accepted, true, JSON.stringify(result.findings));
    assert.equal(result.observedSha256, sha256OfBytes(PAYLOAD));
    assert.equal(result.observedBytes, PAYLOAD.length);
    assert.equal(result.reference?.sha256, sha256OfBytes(PAYLOAD));
    assert.equal(result.reference?.bytes, PAYLOAD.length);
  });

  test('the reference carries the external marker and never an absolute path', () => {
    const result = verifyExternalArchiveDocument(input(), context());
    assert.ok(result.reference?.externalRef.startsWith(EXTERNAL_REFERENCE_PREFIX));
    assert.equal(result.reference?.externalRef, `${EXTERNAL_REFERENCE_PREFIX}eicher/ar-fy26.pdf`);
    assert.equal(/[A-Za-z]:\\|^\//.test(result.reference!.externalRef), false, 'no absolute path may be recorded');
  });

  test('rights are recorded as NOT_CLAIMED / NOT_AUTHORISED, not inferred', () => {
    const result = verifyExternalArchiveDocument(input(), context());
    assert.equal(result.reference?.rights.independentSourceRightsVerification, 'NOT_CLAIMED');
    assert.equal(result.reference?.rights.redistribution, 'NOT_AUTHORISED');
    assert.equal(result.reference?.rights.state, 'OPERATOR_ASSERTED');
    assert.match(result.reference!.rights.basis, /personal research use/);
  });

  test('REGULATOR_ARCHIVE is admissible without a mirror attestation', () => {
    const result = verifyExternalArchiveDocument(input({ provenance: 'REGULATOR_ARCHIVE' }), context());
    assert.equal(result.accepted, true);
  });

  test('the min-bytes floor matches the intake contract rather than drifting from it', () => {
    assert.equal(MIN_EXTERNAL_PRIMARY_BYTES, 2048);
  });
});

/* ------------------------------------------------------------------ */
/* 2. Integrity: the file is the identity                              */
/* ------------------------------------------------------------------ */

describe('W11-EE — the source file is re-hashed, so drift is caught', () => {
  test('a file modified after capture is refused on digest mismatch', () => {
    const path = join(root, 'eicher', 'mutated.pdf');
    writeFileSync(path, PAYLOAD);
    const sha = sha256OfBytes(PAYLOAD);
    // Operator captures the digest, then the file changes underneath the record.
    writeFileSync(path, Buffer.concat([PAYLOAD, Buffer.from('tampered')]));
    const result = verifyExternalArchiveDocument(input({ externalRef: `${EXTERNAL_REFERENCE_PREFIX}eicher/mutated.pdf`, expectedSha256: sha }), context());
    assert.equal(result.accepted, false);
    assert.ok(codes(result.findings).includes('DIGEST_MISMATCH'));
    assert.equal(result.reference, null, 'a refused document yields no reference');
  });

  test('a resized file with a stale byte count is refused', () => {
    const path = join(root, 'eicher', 'resized.pdf');
    writeFileSync(path, PAYLOAD);
    const result = verifyExternalArchiveDocument(
      input({ externalRef: `${EXTERNAL_REFERENCE_PREFIX}eicher/resized.pdf`, expectedBytes: PAYLOAD.length + 10 }),
      context(),
    );
    assert.equal(result.accepted, false);
    assert.ok(codes(result.findings).includes('SOURCE_FILE_RESIZED'));
  });

  test('a missing file fails closed and says so', () => {
    const result = verifyExternalArchiveDocument(input({ externalRef: `${EXTERNAL_REFERENCE_PREFIX}eicher/never-existed.pdf` }), context());
    assert.equal(result.accepted, false);
    assert.ok(codes(result.findings).includes('SOURCE_FILE_ABSENT'));
    assert.equal(result.observedSha256, null);
  });

  test('an inaccessible archive root fails closed before any document is considered', () => {
    const resolution = resolveExternalArchiveRoot(REPO, join(outsideRepo, 'does-not-exist'));
    assert.equal(resolution.root, null);
    assert.ok(codes(resolution.findings).includes('ARCHIVE_ROOT_MISSING'));
  });

  test('an unconfigured root is not an empty archive', () => {
    const resolution = resolveExternalArchiveRoot(REPO, null, {});
    assert.equal(resolution.root, null);
    assert.ok(codes(resolution.findings).includes('ARCHIVE_ROOT_NOT_CONFIGURED'));
  });

  test('a path pointing at a directory is not a document', () => {
    mkdirSync(join(root, 'eicher', 'a-folder'), { recursive: true });
    const result = verifyExternalArchiveDocument(input({ externalRef: `${EXTERNAL_REFERENCE_PREFIX}eicher/a-folder` }), context());
    assert.equal(result.accepted, false);
    assert.ok(codes(result.findings).includes('SOURCE_FILE_NOT_REGULAR'));
  });

  test('re-verification catches a file replaced between two runs', () => {
    const path = join(root, 'eicher', 'replaced.pdf');
    writeFileSync(path, PAYLOAD);
    const first = verifyExternalArchiveDocument(input({ externalRef: `${EXTERNAL_REFERENCE_PREFIX}eicher/replaced.pdf` }), context());
    assert.equal(first.accepted, true);
    writeFileSync(path, Buffer.concat([PAYLOAD, Buffer.from('later edit')]));
    const recheck = reverifyExternalArchive([first.reference!], context());
    assert.equal(recheck.ok, false);
    assert.match(recheck.findings.join('\n'), /bytes changed since capture|size changed/);
  });

  test('re-verification of an intact archive passes', () => {
    const first = verifyExternalArchiveDocument(input(), context());
    const recheck = reverifyExternalArchive([first.reference!], context());
    assert.equal(recheck.ok, true, recheck.findings.join('\n'));
  });
});

/* ------------------------------------------------------------------ */
/* 3. Containment: the root must be external, references must not escape */
/* ------------------------------------------------------------------ */

describe('W11-EE — containment', () => {
  test('a root inside the repository is refused — that IS the W11-EA conflict', () => {
    const resolution = resolveExternalArchiveRoot(REPO, join(REPO, 'evidence'));
    assert.equal(resolution.root, null);
    assert.ok(codes(resolution.findings).includes('ARCHIVE_ROOT_INSIDE_REPOSITORY'));
  });

  test('the governed evidence root itself is refused as an archive root', () => {
    const resolution = resolveExternalArchiveRoot(REPO, join(REPO, EVIDENCE_ROOT.replace(/\/$/, '')));
    assert.equal(resolution.root, null);
    assert.ok(codes(resolution.findings).includes('ARCHIVE_ROOT_INSIDE_REPOSITORY'));
  });

  test('a relative root is refused: it would move with the working directory', () => {
    const resolution = resolveExternalArchiveRoot(REPO, 'evidence/local');
    assert.equal(resolution.root, null);
    assert.ok(codes(resolution.findings).includes('ARCHIVE_ROOT_NOT_ABSOLUTE'));
  });

  test('the root comes from the environment when no explicit root is passed', () => {
    const resolution = resolveExternalArchiveRoot(REPO, null, { [EVIDENCE_ARCHIVE_ENV]: root });
    assert.equal(resolution.root?.absoluteRoot, root);
    assert.equal(resolution.root?.source, 'ENVIRONMENT');
  });

  for (const [label, reference, expected] of [
    ['traversal', `${EXTERNAL_REFERENCE_PREFIX}../outside.pdf`, 'REFERENCE_TRAVERSAL'],
    ['absolute path', `${EXTERNAL_REFERENCE_PREFIX}/etc/passwd`, 'REFERENCE_ABSOLUTE_PATH'],
    ['windows drive', `${EXTERNAL_REFERENCE_PREFIX}C:/Users/x/report.pdf`, 'REFERENCE_ABSOLUTE_PATH'],
    ['backslash', `${EXTERNAL_REFERENCE_PREFIX}eicher\\ar.pdf`, 'REFERENCE_BACKSLASH'],
    ['empty', `${EXTERNAL_REFERENCE_PREFIX}`, 'REFERENCE_EMPTY'],
    ['no prefix', 'evidence/real-issuer/x.pdf', 'EXTERNAL_PREFIX_MISSING'],
  ] as const) {
    test(`reference ${label} is refused with ${expected}`, () => {
      const parsed = parseExternalReference(reference, REPO, root);
      assert.equal(parsed.relativePath, null);
      assert.ok(codes(parsed.findings).includes(expected), codes(parsed.findings).join(','));
    });
  }

  test('a symlink out of the archive root cannot smuggle a path back into the repository', () => {
    const linkPath = join(root, 'eicher', 'link-to-repo');
    try {
      symlinkSync(REPO, linkPath, 'dir');
    } catch {
      return; // symlinks unavailable in this environment; the direct checks above already cover containment
    }
    const parsed = parseExternalReference(`${EXTERNAL_REFERENCE_PREFIX}eicher/link-to-repo/README.md`, REPO, root);
    assert.equal(parsed.relativePath, null);
    assert.ok(codes(parsed.findings).includes('REFERENCE_INSIDE_REPOSITORY'));
  });
});

/* ------------------------------------------------------------------ */
/* 4. Rights: assertion is not verification                            */
/* ------------------------------------------------------------------ */

describe('W11-EE — rights fail closed, and an assertion never becomes a licence', () => {
  test('UNKNOWN rights are refused', () => {
    const evaluation = evaluateArchiveRights(rights({ state: 'UNKNOWN' }), 'MANUAL_PERSONAL_LOCAL');
    assert.ok(codes(evaluation.findings).includes('RIGHTS_STATE_UNKNOWN'));
  });

  test('an absent declaration is UNKNOWN and refused', () => {
    const evaluation = evaluateArchiveRights(undefined, 'MANUAL_PERSONAL_LOCAL');
    assert.ok(codes(evaluation.findings).includes('RIGHTS_ABSENT'));
    assert.equal(evaluation.state, 'UNKNOWN');
  });

  test('OPERATOR_ASSERTED without a basis is refused', () => {
    const evaluation = evaluateArchiveRights(rights({ basis: '   ' }), 'MANUAL_PERSONAL_LOCAL');
    assert.ok(codes(evaluation.findings).includes('RIGHTS_BASIS_MISSING'));
  });

  test('a real filing cannot be declared SYNTHETIC', () => {
    const evaluation = evaluateArchiveRights(rights({ state: 'SYNTHETIC' }), 'MANUAL_PERSONAL_LOCAL');
    assert.ok(codes(evaluation.findings).includes('RIGHTS_STATE_UNKNOWN'));
  });

  test('even a perfect declaration never claims independent verification or redistribution', () => {
    const evaluation = evaluateArchiveRights(rights(), 'MANUAL_PERSONAL_LOCAL');
    assert.equal(evaluation.findings.filter((f) => f.severity === 'REJECT').length, 0);
    assert.equal(evaluation.independentSourceRightsVerification, 'NOT_CLAIMED');
    assert.equal(evaluation.redistribution, 'NOT_AUTHORISED');
  });

  test('there is no automated acquisition member, and a claimed one is refused', () => {
    assert.equal(ARCHIVE_ACQUISITION_METHODS.includes('AUTOMATED_EXCHANGE_RETRIEVAL' as never), false);
    assert.equal(ARCHIVE_ACQUISITION_METHODS.includes('SCRIPTED' as never), false);
    for (const invented of ['AUTOMATED_RETRIEVAL', 'SCHEDULED_SCRAPE', 'API_PULL']) {
      const evaluation = evaluateArchiveRights(rights(), invented);
      assert.ok(codes(evaluation.findings).includes('RIGHTS_ACQUISITION_METHOD_INVALID'), invented);
    }
  });

  test('an unknown-rights document cannot be rescued by otherwise-perfect metadata', () => {
    const result = verifyExternalArchiveDocument(input({ rights: rights({ state: 'UNKNOWN' }) }), context());
    assert.equal(result.accepted, false);
    assert.ok(codes(result.findings).includes('RIGHTS_STATE_UNKNOWN'));
  });
});

/* ------------------------------------------------------------------ */
/* 5. Fidelity and provenance                                          */
/* ------------------------------------------------------------------ */

describe('W11-EE — derivatives and unattested mirrors', () => {
  test('a text extraction is not byte-identical primary bytes', () => {
    const result = verifyExternalArchiveDocument(input({ fidelity: 'DERIVATIVE' }), context());
    assert.equal(result.accepted, false);
    assert.ok(codes(result.findings).includes('FIDELITY_NOT_BYTE_IDENTICAL'));
  });

  test('an unattested third-party mirror is refused', () => {
    const result = verifyExternalArchiveDocument(input({ provenance: 'THIRD_PARTY_MIRROR' }), context());
    assert.equal(result.accepted, false);
    assert.ok(codes(result.findings).includes('MIRROR_NOT_ATTESTED'));
  });

  test('a mirror attested by someone other than the Gate Owner is still refused', () => {
    const result = verifyExternalArchiveDocument(
      input({
        provenance: 'THIRD_PARTY_MIRROR',
        attestation: { attestedBy: 'someone else', attestedAt: '2026-12-08', reference: 'chain of custody note' },
      }),
      context(),
    );
    assert.equal(result.accepted, false);
    assert.ok(codes(result.findings).includes('MIRROR_NOT_ATTESTED'));
  });

  test('the admissible provenance set is exactly issuer and regulator', () => {
    assert.deepEqual([...ADMISSIBLE_ARCHIVE_PROVENANCE].sort(), ['ISSUER_PRIMARY', 'REGULATOR_ARCHIVE']);
  });
});

/* ------------------------------------------------------------------ */
/* 6. The committed artifact cannot carry a document                   */
/* ------------------------------------------------------------------ */

describe('W11-EE — no source document enters a Git artifact', () => {
  test('the register carries no bytes, no text and no absolute path', () => {
    const verified = verifyExternalArchiveDocument(input(), context());
    const register = buildExternalArchiveRegister([verified.reference!], {
      generatedFor: 'W11-EE test',
      root: { absoluteRoot: root, source: 'ARGUMENT' },
    });
    const serialised = JSON.stringify(register);

    assert.equal(register.schema, EXTERNAL_ARCHIVE_REGISTER_SCHEMA);
    assert.equal(register.documentsOutsideRepository, true);
    assert.equal(register.rootConfigured, true);
    assert.equal(register.rootSource, 'ARGUMENT');

    // The most important assertion in this file: the root never appears in the committed form.
    assert.equal(serialised.includes(root), false, 'the archive root must never be serialised');
    assert.equal(serialised.includes(outsideRepo), false, 'no parent of the root may leak either');
    // And neither does any fragment of the document.
    assert.equal(serialised.includes('%%EOF'), false, 'no document content may be serialised');
    assert.equal(serialised.includes(PAYLOAD.toString('base64').slice(0, 24)), false, 'no base64 payload may be serialised');
    // `bytes` is the recorded SIZE; what must never appear is a field carrying the bytes themselves.
    assert.equal(/"(content|data|payload|base64|body|text)":/.test(serialised), false, 'no field may carry document bytes');
    // Every document field is metadata: prove the shape rather than trusting the absence of a word.
    for (const document of register.documents) {
      assert.deepEqual(
        Object.keys(document).sort(),
        ['acquisitionMethod', 'bytes', 'capturedAt', 'externalRef', 'fidelity', 'locator', 'provenance', 'rights', 'sha256'].sort(),
      );
      assert.equal(typeof document.bytes, 'number');
      assert.equal(typeof document.sha256, 'string');
    }
  });

  test('the register records the rights posture as literals, not as prose', () => {
    const register = buildExternalArchiveRegister([], { generatedFor: 'posture', root: null });
    assert.equal(register.rightsPolicy.independentSourceRightsVerification, 'NOT_CLAIMED');
    assert.equal(register.rightsPolicy.redistribution, 'NOT_AUTHORISED');
    assert.equal(register.rightsPolicy.unknownRightsFailClosed, true);
    assert.equal(register.rightsPolicy.automatedRetrievalSupported, false);
  });

  test('an unconfigured root still yields a committable register that says so', () => {
    const register = buildExternalArchiveRegister([], { generatedFor: 'unconfigured', root: null });
    assert.equal(register.rootConfigured, false);
    assert.equal(register.rootSource, null);
  });

  test('a binary document under the governed evidence root is refused', () => {
    const findings = assertNoSourceDocumentsCommitted([
      'evidence/real-issuer/eicher/ar-fy26.pdf',
      'evidence/real-issuer/some-bundle/source/page.txt',
      'docs/integration/W11-EE.md',
    ]);
    assert.equal(findings.length, 1);
    assert.equal(findings[0]!.path, 'evidence/real-issuer/eicher/ar-fy26.pdf');
  });

  test('the guard covers the formats a filing actually arrives in', () => {
    for (const extension of ['pdf', 'xlsx', 'docx', 'zip', 'png']) {
      const findings = assertNoSourceDocumentsCommitted([`evidence/real-issuer/x.${extension}`]);
      assert.equal(findings.length, 1, extension);
    }
  });

  test('review artifacts under the evidence root are not policed by this guard', () => {
    // The guard is about source documents, not about the review bundles that legitimately live there.
    assert.deepEqual(assertNoSourceDocumentsCommitted(['evidence/real-issuer/bundle/README.md', 'evidence/real-issuer/bundle/runs/out.json']), []);
  });

  test('the guard is anchored on the real evidence root, so it cannot drift', () => {
    assert.equal(EVIDENCE_ROOT, 'evidence/real-issuer/');
  });

  test('a grandfathered path is excused only while its pinned digest still matches', () => {
    const pin = 'a'.repeat(64);
    const register = {
      schema: 'W11-EE-GRANDFATHERED-SOURCE-DOCUMENTS-V1' as const,
      expectedCount: 1,
      baselineCommit: 'deadbeef',
      policy: 'test',
      entries: [{ path: 'evidence/real-issuer/old.pdf', sha256: pin, bytes: 10, classification: 'SOURCE_DOCUMENT' as const, remediation: 'withdraw' }],
    };
    // Unchanged bytes: excused.
    assert.deepEqual(assertNoSourceDocumentsCommitted(['evidence/real-issuer/old.pdf'], undefined, register, () => pin), []);
    // Changed bytes: refused, because an exception for a path is not an exception for new content.
    const changed = assertNoSourceDocumentsCommitted(['evidence/real-issuer/old.pdf'], undefined, register, () => 'b'.repeat(64));
    assert.equal(changed.length, 1);
    assert.match(changed[0]!.reason, /grandfathered bytes have changed/);
  });

  test('grandfathering a path does not excuse a different path', () => {
    const register = {
      schema: 'W11-EE-GRANDFATHERED-SOURCE-DOCUMENTS-V1' as const,
      expectedCount: 1,
      baselineCommit: 'deadbeef',
      policy: 'test',
      entries: [{ path: 'evidence/real-issuer/old.pdf', sha256: 'a'.repeat(64), bytes: 10, classification: 'SOURCE_DOCUMENT' as const, remediation: 'withdraw' }],
    };
    const findings = assertNoSourceDocumentsCommitted(['evidence/real-issuer/new.pdf'], undefined, register, () => null);
    assert.equal(findings.length, 1);
  });

  test('a shortened grandfathering register is itself refused', () => {
    const register = {
      schema: 'W11-EE-GRANDFATHERED-SOURCE-DOCUMENTS-V1' as const,
      expectedCount: 40,
      baselineCommit: 'deadbeef',
      policy: 'test',
      entries: [{ path: 'evidence/real-issuer/old.pdf', sha256: 'a'.repeat(64), bytes: 10, classification: 'SOURCE_DOCUMENT' as const, remediation: 'withdraw' }],
    };
    const findings = assertNoSourceDocumentsCommitted([], undefined, register, () => null);
    assert.equal(findings.length, 1);
    assert.match(findings[0]!.reason, /shortened exception list/);
  });

  test('the committed register pins exactly the files the sweep found, and each still matches', async () => {
    const { readFileSync } = await import('node:fs');
    const register = JSON.parse(
      readFileSync(resolve(REPO, 'evidence/real-issuer/W11-EE-EXTERNAL-ARCHIVE-2026-12-08/grandfathered-source-documents.json'), 'utf8'),
    );
    assert.equal(register.schema, 'W11-EE-GRANDFATHERED-SOURCE-DOCUMENTS-V1');
    assert.equal(register.entries.length, register.expectedCount);
    // Every pinned file is under the governed root and is a binary document — no text artifact was grandfathered.
    for (const entry of register.entries) {
      assert.ok(entry.path.startsWith('evidence/real-issuer/'), entry.path);
      assert.match(entry.path, /\.(pdf|gz|zip|xlsx?)$/i, entry.path);
      assert.equal(entry.sha256.length, 64);
    }
    // The source documents are named so remediation can find them without re-deriving anything.
    const pdfs = register.entries.filter((entry: { path: string }) => entry.path.toLowerCase().endsWith('.pdf'));
    assert.equal(pdfs.length, 4);
    assert.equal(register.entries.filter((entry: { classification: string }) => entry.classification === 'EXCHANGE_CAPTURE').length, 34);
  });

  test('digest helpers agree with each other', () => {
    assert.equal(prefixedDigest(sha256OfBytes(PAYLOAD)), `sha256:${sha256OfBytes(PAYLOAD)}`);
  });
});
