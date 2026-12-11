#!/usr/bin/env tsx
/**
 * W11-DJ-IDENTITY-03 — assertions for the external-corroboration capture route.
 *
 * This work item built *plumbing*, not evidence, so the checker has two jobs that pull in opposite directions:
 *
 *   1. prove the route works — that the helper hashes correctly, emits a schema-valid entry, and refuses the
 *      four things it must refuse;
 *   2. prove the route captured nothing — that the staging bundle is still empty, that no placeholder was
 *      committed, and that no existing verification status was upgraded because a helper now exists.
 *
 * A capture tool that has never been used is indistinguishable from one that works, unless something checks both.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { loadHospitalityCalibrationV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { EVIDENCE_ROOT, MIN_PRIMARY_BYTES } from '../src/qualification/observations';

const REPO = resolve(__dirname, '../..');
const BUNDLE = 'evidence/real-issuer/W11-DJ-IDENTITY-03';
const DOCUMENT = 'docs/integration/W11-DJ-IDENTITY-03-EXTERNAL-LEI-CORROBORATION-CAPTURE-2026-12-04.md';
const IDENTITY_02 = 'docs/integration/artifacts/w11-dj-identity-02-2026-12-04/identity-verification.json';
const TRACKER = 'IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md';

const failures: string[] = [];
const passes: string[] = [];
const check = (name: string, ok: boolean, detail = ''): void => {
  if (ok) passes.push(name);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
};

const read = (path: string): string => readFileSync(resolve(REPO, path), 'utf8');
const sha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

/* A throwaway copy of the bundle, so the refusal tests never touch the committed one. */
const scratch = mkdtempSync(join(tmpdir(), 'w11dj3-'));
const scratchBundle = `evidence/real-issuer/W11-DJ-IDENTITY-03-CHECK-${process.pid}`;
const scratchDocuments = resolve(REPO, `${scratchBundle}/documents`);

function run(args: readonly string[]): { code: number; stdout: string; stderr: string } {
  try {
    const stdout = execFileSync('npx', ['tsx', 'scripts/w11-dj-identity-03-capture.ts', ...args], { cwd: resolve(REPO, 'iips-platform'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { code: 0, stdout, stderr: '' };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string };
    return { code: failure.status ?? 1, stdout: failure.stdout ?? '', stderr: failure.stderr ?? '' };
  }
}

try {
  /* ---- 1. The helper hashes what is on disk ---- */
  const report = `evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/documents/IHCL-Annual-Report.pdf`;
  const hashRun = run(['hash', report]);
  const expectedDigest = '6c6e745bacbde99c8ba221a5336b621c6387fc714325af4fad9a4ea300d4428d';
  check('the helper reproduces the known digest of the real filing', hashRun.stdout.includes(expectedDigest), hashRun.stdout.trim().slice(0, 80));
  check('the helper reports the true byte count', hashRun.stdout.includes('29439451'));

  /* ---- 2. The helper refuses what it must ---- */
  const emptyDir = resolve(REPO, `${scratchBundle}/documents`);
  execFileSync('mkdir', ['-p', emptyDir]);

  const tiny = Buffer.from('<html><body>404 Not Found</body></html>');
  writeFileSync(join(emptyDir, 'error.html'), tiny);
  const tinyRun = run(['hash', `${scratchBundle}/documents/error.html`]);
  check('the helper flags a file below the 2048-byte floor', tinyRun.code !== 0 && /BELOW THE 2048-BYTE FLOOR/.test(tinyRun.stdout));

  const entryBase = ['entry', '--bundle', scratchBundle, '--fiscal-year', 'FY2026', '--period-start', '2025-04-01', '--period-end', '2026-03-31', '--title', 'T', '--published', '2026-05-11', '--retrieved', '2026-12-04', '--by', 'T', '--role', 'T'];

  const tinyEntry = run([...entryBase, '--file', 'documents/error.html', '--id', 'X', '--kind', 'REGULATORY_FILING', '--url', 'https://example.test/a.pdf', '--provenance', 'ISSUER_PRIMARY']);
  check('the helper refuses to build an entry for an error page', tinyEntry.code !== 0 && /below the 2048-byte floor/.test(tinyEntry.stderr));

  const big = Buffer.concat([Buffer.from('%PDF-1.4 test payload '), Buffer.alloc(MIN_PRIMARY_BYTES + 1024, 0x20)]);
  writeFileSync(join(emptyDir, 'big.pdf'), big);
  const httpRun = run([...entryBase, '--file', 'documents/big.pdf', '--id', 'X', '--kind', 'REGULATORY_FILING', '--url', 'http://example.test/a.pdf', '--provenance', 'ISSUER_PRIMARY']);
  check('the helper refuses a plaintext URL', httpRun.code !== 0 && /plaintext URL/.test(httpRun.stderr));

  const kindRun = run([...entryBase, '--file', 'documents/big.pdf', '--id', 'X', '--kind', 'SLIDE_DECK', '--url', 'https://example.test/a.pdf', '--provenance', 'ISSUER_PRIMARY']);
  check('the helper refuses an ungoverned document kind', kindRun.code !== 0 && /not one of/.test(kindRun.stderr));

  const provRun = run([...entryBase, '--file', 'documents/big.pdf', '--id', 'X', '--kind', 'REGULATORY_FILING', '--url', 'https://example.test/a.pdf', '--provenance', 'BLOG_POST']);
  check('the helper refuses an unknown provenance class', provRun.code !== 0 && /not one of/.test(provRun.stderr));

  /* ---- 3. The helper produces a schema-valid entry when given a real file ---- */
  const good = Buffer.concat([Buffer.from('%PDF-1.4 synthetic control '), Buffer.alloc(MIN_PRIMARY_BYTES + 2048, 0x20)]);
  writeFileSync(join(emptyDir, 'good.pdf'), good);
  const goodRun = run([...entryBase, '--file', 'documents/good.pdf', '--id', 'CHK-1', '--kind', 'REGULATORY_FILING', '--url', 'https://example.test/a.pdf', '--provenance', 'ISSUER_PRIMARY', '--by', 'Check Harness']);
  check('the helper builds an entry for a conforming file', goodRun.code === 0 && goodRun.stdout.includes('"intakeId": "CHK-1"'));
  const built = JSON.parse(goodRun.stdout) as Record<string, unknown>;
  check('the emitted digest is the hash of the scratch bytes', built.declaredSha256 === sha256(good));
  check('the emitted byte count is the true size', built.declaredBytes === good.length);
  check('the emitted provenance is primary bytes', built.sourceBytesClass === 'PRIMARY_BYTES');
  check('the emitted path sits under the evidence root', String(built.archivePath).startsWith(EVIDENCE_ROOT));

  const mirrorRun = run([...entryBase, '--file', 'documents/good.pdf', '--id', 'CHK-2', '--kind', 'REGULATORY_FILING', '--url', 'https://example.test/a.pdf', '--provenance', 'THIRD_PARTY_MIRROR', '--attestation-reference', 'chain of custody ref']);
  const mirrorEntry = JSON.parse(mirrorRun.stdout) as { attestation?: { attestedBy: string } };
  check('a mirror entry automatically carries a Gate Owner attestation block', mirrorEntry.attestation?.attestedBy === 'Principal / Program Authority (Ramki)');

  /* The emitted entry must survive the real validator, in a scratch manifest. */
  writeFileSync(resolve(REPO, `${scratchBundle}/intake-manifest.json`), JSON.stringify({
    schema: 'HOSP-DOC-INTAKE-V1', manifestId: 'CHK', workItem: 'W11-DJ-IDENTITY-03', createdAt: '2026-12-04',
    issuer: { legalName: 'The Indian Hotels Company Limited', sector: 'Hospitality', subSegment: 'x', businessModel: 'owned', reportingCurrency: 'INR', lei: '33580076CH5SBY5HWA22', leiSourceUrl: 'https://lei.bloomberg.com/leis/view/33580076CH5SBY5HWA22', leiVerifiedAt: '2026-12-04', leiVerifiedBy: 'check', cin: 'L74999MH1902PLC000183', identitySourceIntakeId: 'CHK-1' },
    documents: [built],
  }, null, 2));
  const checkRun = run(['check', '--bundle', scratchBundle]);
  check('the emitted entry is accepted by the unmodified intake', checkRun.code === 0 && /"accepted": 1/.test(checkRun.stdout), checkRun.stdout.slice(0, 120));

  /* ---- 4. The committed bundle is still empty ---- */
  check('the committed staging bundle has an empty documents directory', readdirSync(resolve(REPO, `${BUNDLE}/documents`)).filter((name) => name !== 'README.md').length === 0, readdirSync(resolve(REPO, `${BUNDLE}/documents`)).join(','));
  check('the committed manifest declares no documents', (JSON.parse(read(`${BUNDLE}/intake-manifest.json`)).documents as unknown[]).length === 0);
  check('the committed manifest is governed and names the work item', JSON.parse(read(`${BUNDLE}/intake-manifest.json`)).schema === 'HOSP-DOC-INTAKE-V1');
  check('the committed bundle reports EMPTY through the real intake', (() => {
    const result = run(['check', '--bundle', BUNDLE]);
    return /"status": "EMPTY"/.test(result.stdout);
  })());
  check('the committed bundle is not ready for observation', /"readyForObservation": false/.test(run(['check', '--bundle', BUNDLE]).stdout));

  /* The identity-02 sources directory may hold only its README plus the GLEIF custody scaffold that
   * W11-DJ-IDENTITY-04 added (`gleif/` — metadata only, no archived bytes). This check originally asserted
   * the directory held nothing but its README, which was correct for IDENTITY-03 and became wrong the moment
   * IDENTITY-04 recorded a custody entry. It is narrowed, not deleted: an unrecorded evidence file still
   * fails, and the GLEIF directory is still forbidden from holding an archive. */
  const sourcesEntries = readdirSync(resolve(REPO, 'evidence/real-issuer/W11-DJ-IDENTITY-02/sources'));
  /* W11-DJ-IDENTITY-05 added `ihcl-fy2025/` — the FY2025 annual report PDF, its text extraction and a source
   * bundle — to this directory. The check is widened to name the permitted subdirectories explicitly rather
   * than loosened to "anything goes", so an unrecorded evidence file still fails. */
  check(
    'the identity-02 sources directory holds only its README and the recorded source subdirectories',
    sourcesEntries.filter((n) => n !== 'README.md' && n !== 'gleif' && n !== 'ihcl-fy2025').length === 0,
  );
  const gleifEntries = readdirSync(resolve(REPO, 'evidence/real-issuer/W11-DJ-IDENTITY-02/sources/gleif'));
  /* IDENTITY-04 has since completed custody. The directory may now hold exactly the archive its custody record
   * names — and still nothing else. The scaffold emptiness assertion was correct while capture was pending and is
   * now superseded; it is inverted here rather than dropped, so the progression is asserted. */
  const custody = JSON.parse(read('evidence/real-issuer/W11-DJ-IDENTITY-02/sources/gleif/custody.json'));
  const archivedName = custody.archive.archivePath.split('/').pop() as string;
  check(
    'the GLEIF custody directory holds only its README, its custody record, and the archive that record names',
    gleifEntries.filter((n) => n !== 'README.md' && n !== 'custody.json' && n !== archivedName).length === 0,
  );
  check('the GLEIF archive is present under the name its custody record names', gleifEntries.includes(archivedName));

  /* ---- 5. Building the route did not upgrade any status ---- */
  const identity02 = JSON.parse(read(IDENTITY_02));
  /* When this file was written, IDENTITY-03 captured nothing and identity-02 still recorded external verification
   * as NOT_PERFORMED. IDENTITY-04 has since closed that blocker. The assertions are inverted, not removed — the
   * two that matter for this work item (not qualified, not certified) are unchanged. */
  check('identity-02 records external verification as performed via GLEIF', identity02.externalVerification.status === 'PERFORMED_VIA_GLEIF');
  check('identity-02 records the LEI as externally corroborated', identity02.determination.identityVerifiedExternal === true);
  /* W11-DJ-OBSERVATION-01 sealed a real PARTIAL observation, so the issuer is now observation-qualified.
   * The certification refusal below is unchanged and is the assertion that still guards the gate. */
  check('identity-02 records the issuer as observation-qualified on a capped PARTIAL record', identity02.determination.observationQualified === true && identity02.determination.observation.qualifiedVerdict === 'PARTIAL');
  check('identity-02 still records the issuer as not certified', identity02.determination.certified === false);
  check('the identity-02 digest is the post-GLEIF digest', identity02.digest === 'b6743aee695b701b8dd886d09fe025ab84c410fb2e56993d65f56bf7e16fd7cd');

  check('the registry still has no v3 entry', !/V3/.test(read('iips-platform/src/integration/EngineRegistry.ts')));
  check('no certification constant exists', !existsSync(resolve(REPO, 'iips-platform/src/sector-engines/CERTIFIED_ENGINES_V3.ts')));
  const gate = JSON.parse(read('docs/integration/artifacts/w11-de-2026-12-04/verification-state.json'));
  check('the gate is still not entered', /NOT ENTERED/.test(gate.stateStatus));
  check('the gate still records zero real observations', gate.observations.every((entry: { realIssuerObservations: number }) => entry.realIssuerObservations === 0));
  const calibration = loadHospitalityCalibrationV3();
  check('the calibration is still PENDING_VERIFICATION and uncertified', calibration.governance.status === 'PENDING_VERIFICATION' && calibration.governance.certified === false);

  /* ---- 6. The document and the tracker ---- */
  const document = existsSync(resolve(REPO, DOCUMENT)) ? read(DOCUMENT) : '';
  check('the work item document exists', document.length > 6000, `${document.length} chars`);
  check('the document states the route captured nothing', /captured nothing|0 documents/i.test(document));
  check('the document gives literal PowerShell commands', /Get-FileHash/.test(document) && /Invoke-WebRequest/.test(document));
  check('the document states W-R4 remains open', /W-R4/.test(document));
  check('the document separates identity from qualification and certification', /observation-qualified/i.test(document) && /certified/i.test(document));

  const tracker = read(TRACKER);
  check('the tracker carries §16.453', /^## 16\.453 /m.test(tracker));
  const entry = tracker.slice(tracker.indexOf('## 16.453 '), tracker.lastIndexOf('Next free line:'));
  check('the tracker entry says what was built, not what was obtained', /capture route/i.test(entry) && /0 documents/i.test(entry));
  check('the tracker entry keeps W-R4 open', /W-R4/.test(entry));
  check('the tracker next free line advanced past §16.453', /Next free line: §16\.(45[5-9]|4[6-9]\d|[5-9]\d{2})\./.test(tracker));
  check('the tracker §16.452 is preserved', /^## 16\.452 /m.test(tracker));
} finally {
  rmSync(resolve(REPO, scratchBundle), { recursive: true, force: true });
  rmSync(scratch, { recursive: true, force: true });
}

/* Nothing left behind. */
check('the scratch bundle was removed', !existsSync(resolve(REPO, 'evidence/real-issuer/' + readdirSync(resolve(REPO, 'evidence/real-issuer')).find((n) => n.startsWith('W11-DJ-IDENTITY-03-CHECK-')) ?? 'none')) );

const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(`PASS — ${total} checks: the helper reproduces the real filing's digest, refuses an error page, a plaintext URL, an ungoverned kind and an unknown provenance, emits an entry the unmodified intake accepts, and the committed bundle is still empty — 0 documents captured, nothing certified.`);
