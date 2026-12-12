/**
 * `W11-EV` — the external archive registration front door.
 *
 * These tests pin the two properties that make the tool safe to point at a real filing folder:
 *
 *  1. **Nothing is committed that could be a document.** The footprint carries `external:` references, digests
 *     and byte counts only — never an absolute path, never the archive root, never a document byte. The whole
 *     point of `W11-EF` is that the identity of a document is its SHA-256, and a test that only checked the
 *     happy path would not notice the day a path slipped into a `notes` field.
 *  2. **A changed file fails closed.** Registration recomputes the digest from the bytes on disk on every run, so
 *     a replaced, truncated or moved document is refused with a named code rather than silently re-described.
 *
 * The tool is a script, not a library, so the guarantee is asserted at the level that matters: its output
 * footprint, built from a temporary tree whose bytes this test controls.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

/**
 * The repository root — NOT `iips-platform`.
 *
 * This test lives in `iips-platform/tests/regression`, so `resolve(__dirname, '../..')` is `iips-platform`, while
 * the script under test (in `iips-platform/scripts`) resolves the same expression to the repo root. The mismatch was
 * silent and corrosive: `git status --porcelain evidence/` ran with `cwd = iips-platform`, where no `evidence/`
 * directory exists, so git warned `could not open directory` and printed nothing — and the "nothing was written
 * under the evidence root" assertion passed *vacuously*, whether or not a document had leaked.
 */
const REPO = resolve(__dirname, '../../..');
const PLATFORM = resolve(__dirname, '../..');

/** A minimal PDF-shaped payload above the 2048-byte floor, distinct per `tag`. */
function payload(tag: string, size = 3000): Buffer {
  const head = Buffer.from(`%PDF-1.7\n% ${tag}\n`, 'latin1');
  const fill = Buffer.alloc(Math.max(0, size - head.length), tag.charCodeAt(0));
  return Buffer.concat([head, fill]);
}

/** Build the operator's folder shape under a temp root: <root>/<ISSUER>/<FY>/<DOC_TYPE>/<file>.pdf */
function makeTree(files: ReadonlyArray<readonly [string, string, string, string]>): { root: string; cleanup: () => void } {
  const root = mkdtempSync(join(tmpdir(), 'w11ev-'));
  for (const [issuer, fy, kind, name] of files) {
    const dir = join(root, issuer, fy, kind);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, name), payload(`${issuer}${fy}${kind}`));
  }
  return { root, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

const FOUR_YEARS = ['FY2022-23', 'FY2023-24', 'FY2024-25', 'FY2025-26'] as const;

function fourYearTree(issuer = 'TESTCO'): { root: string; cleanup: () => void } {
  const files: Array<readonly [string, string, string, string]> = [];
  for (const fy of FOUR_YEARS) {
    files.push([issuer, fy, 'ANNUAL_REPORT', `${issuer}_AR_${fy}.pdf`]);
    files.push([issuer, fy, 'INVESTOR_PRESENTATION', `${issuer}_IP_${fy}.pdf`]);
  }
  return makeTree(files);
}

/**
 * Launch the script through the running Node binary, not through `npx`.
 *
 * `npx` is a `.cmd` shim on Windows, and `execFileSync` cannot launch a `.cmd` without a shell — it fails with
 * `EINVAL`, which every test reported as a registration failure. That made this suite pass on Linux and fail 9 of
 * 10 on Windows for a reason that had nothing to do with the behaviour under test. `process.execPath` is a real
 * executable on every platform, and `--import tsx` gives the same loader `npx tsx` would have given us. This is the
 * precedent already used by `tests/investment/assessment-engine.test.ts`.
 */
function run(root: string, issuer: string, args: string[] = []): { stdout: string; code: number } {
  try {
    const stdout = execFileSync(
      process.execPath,
      ['--import', 'tsx', join(PLATFORM, 'scripts/w11-ev-register-external.ts'), issuer, ...args],
      {
        cwd: PLATFORM,
        env: { ...process.env, IIPS_EVIDENCE_ARCHIVE_DIR: root },
        encoding: 'utf8',
        stdio: 'pipe',
      },
    );
    return { stdout, code: 0 };
  } catch (error) {
    const e = error as { stdout?: string; stderr?: string; status?: number };
    return { stdout: `${e.stdout ?? ''}${e.stderr ?? ''}`, code: e.status ?? 1 };
  }
}

const registerPath = (issuer: string): string =>
  join(PLATFORM, 'qualification/hospitality-batch-1/external-registers', `${issuer.toLowerCase()}.json`);

test('W11-EV — a four-year tree registers every document and reports no blocking finding', () => {
  const tree = fourYearTree();
  try {
    const { stdout } = run(tree.root, 'TESTCO');
    assert.match(stdout, /8 registered, 0 finding/);
    const footprint = JSON.parse(readFileSync(registerPath('TESTCO'), 'utf8'));
    assert.equal(footprint.counts.documentsRegistered, 8);
    assert.equal(footprint.counts.fiscalYears, 4);
    assert.equal(footprint.coverage.length, 4);

    // Every fiscal year in the PA-WR4-063 window must resolve to the right period end.
    assert.deepEqual(
      footprint.coverage.map((c: { fiscalYear: string; periodEnd: string }) => [c.fiscalYear, c.periodEnd]),
      [
        ['FY2022-23', '2023-03-31'],
        ['FY2023-24', '2024-03-31'],
        ['FY2024-25', '2025-03-31'],
        ['FY2025-26', '2026-03-31'],
      ],
    );
  } finally {
    tree.cleanup();
    rmSync(registerPath('TESTCO'), { force: true });
  }
});

test('W11-EV — the committed footprint carries no root, no absolute path and no document byte', () => {
  const tree = fourYearTree('LEAKTEST');
  try {
    run(tree.root, 'LEAKTEST');
    const serialised = readFileSync(registerPath('LEAKTEST'), 'utf8');

    // No root, no parent, no drive letter, no PDF marker, no temp-dir fragment.
    for (const forbidden of [tree.root, tmpdir(), '%PDF', 'w11ev-', '\\']) {
      assert.ok(!serialised.includes(forbidden), `footprint must not contain ${JSON.stringify(forbidden)}`);
    }

    // Every document address must be an `external:` reference, and must not be absolute.
    const footprint = JSON.parse(serialised);
    for (const doc of footprint.documents) {
      assert.ok(doc.externalRef.startsWith('external:'), `${doc.externalRef} must carry the marker prefix`);
      assert.ok(!doc.externalRef.slice('external:'.length).startsWith('/'), 'an external ref must be relative');
      assert.match(doc.sha256, /^[0-9a-f]{64}$/);
    }

    // Rights can never be promoted from the artifact.
    assert.equal(footprint.rights.state, 'OPERATOR_ASSERTED');
    assert.equal(footprint.rights.independentSourceRightsVerification, 'NOT_CLAIMED');
    assert.equal(footprint.rights.redistribution, 'NOT_AUTHORISED');
  } finally {
    tree.cleanup();
    rmSync(registerPath('LEAKTEST'), { force: true });
  }
});

test('W11-EV — a changed file is refused, and restoring it recovers', () => {
  const tree = fourYearTree('TAMPERCO');
  try {
    const first = run(tree.root, 'TAMPERCO');
    assert.match(first.stdout, /8 registered, 0 finding/);

    // Replace one document's bytes with a different, still-PDF payload. Detection is a *verification* act: the
    // expected digest comes from the recorded footprint, so the tampered file fails rather than being re-hashed
    // and silently accepted as a new reference.
    const target = join(tree.root, 'TAMPERCO', 'FY2025-26', 'ANNUAL_REPORT', 'TAMPERCO_AR_FY2025-26.pdf');
    writeFileSync(target, payload('different-bytes'));

    const second = run(tree.root, 'TAMPERCO', ['--verify']);
    assert.match(second.stdout, /DIGEST_MISMATCH|SOURCE_FILE_RESIZED/);
    assert.match(second.stdout, /7 registered/);
    assert.ok(second.code !== 0, 'a finding must be a non-zero exit so a script cannot ignore it');

    // Restore the original bytes; verification must return to clean.
    writeFileSync(target, payload('TAMPERCOFY2025-26ANNUAL_REPORT'));
    const third = run(tree.root, 'TAMPERCO', ['--verify']);
    assert.match(third.stdout, /8 registered, 0 finding/);
  } finally {
    tree.cleanup();
    rmSync(registerPath('TAMPERCO'), { force: true });
  }
});

test('W11-EV — a missing root and a root inside the repository are both refused', () => {
  const tree = fourYearTree('REFUSECO');
  try {
    // Root inside the repository: the W11-EA conflict, refused rather than resolved by accident.
    const inside = run(join(REPO, 'evidence'), 'REFUSECO');
    assert.match(inside.stdout, /ARCHIVE_ROOT_INSIDE_REPOSITORY/);
    assert.ok(inside.code !== 0);

    // Unconfigured root: a missing root is not an empty archive. The script exits non-zero, so the assertion is
    // made on the combined output the child produced rather than on a return value.
    // `env -u` is a POSIX utility with no Windows equivalent, so the variable is unset on the child's environment
    // directly. Same guarantee, no external dependency.
    const unconfiguredEnv = { ...process.env };
    delete unconfiguredEnv.IIPS_EVIDENCE_ARCHIVE_DIR;
    let unconfiguredOutput = '';
    try {
      execFileSync(
        process.execPath,
        ['--import', 'tsx', join(PLATFORM, 'scripts/w11-ev-register-external.ts'), 'REFUSECO'],
        { cwd: PLATFORM, env: unconfiguredEnv, encoding: 'utf8', stdio: 'pipe' },
      );
    } catch (error) {
      const e = error as { stdout?: string; stderr?: string };
      unconfiguredOutput = `${e.stdout ?? ''}${e.stderr ?? ''}`;
    }
    assert.match(unconfiguredOutput, /ARCHIVE_ROOT_NOT_CONFIGURED/);
  } finally {
    tree.cleanup();
    rmSync(registerPath('REFUSECO'), { force: true });
  }
});

test('W11-EV — an empty document-kind folder is reported and does not stop the other documents', () => {
  const tree = fourYearTree('EMPTYCO');
  try {
    // Lemon Tree's real FY2023-24 shape: a RESULTS_RELEASE folder is present but holds no file.
    mkdirSync(join(tree.root, 'EMPTYCO', 'FY2023-24', 'RESULTS_RELEASE'), { recursive: true });
    const { stdout } = run(tree.root, 'EMPTYCO');
    assert.match(stdout, /DOC_FOLDER_EMPTY/);
    assert.match(stdout, /8 registered, 1 finding/);

    // FY2023-24 remains fully coverable from ANNUAL_REPORT + INVESTOR_PRESENTATION, because `revparGrowth`
    // accepts INVESTOR_PRESENTATION. The empty folder is a finding, not a blocker.
    const footprint = JSON.parse(readFileSync(registerPath('EMPTYCO'), 'utf8'));
    const fy2324 = footprint.coverage.find((c: { fiscalYear: string }) => c.fiscalYear === 'FY2023-24');
    assert.equal(fy2324.inputsSupported, 8, 'all eight inputs remain supported without a results release');
  } finally {
    tree.cleanup();
    rmSync(registerPath('EMPTYCO'), { force: true });
  }
});

test('W11-EV — registration never writes a file under the governed evidence root', () => {
  const tree = fourYearTree('NOROOTCO');
  const beforeDir = existsSync(join(REPO, 'evidence/real-issuer'));
  const evidenceRoot = join(REPO, 'evidence');
  const snapshot = (): string =>
    execFileSync('git', ['status', '--porcelain', '--', 'evidence/'], {
      cwd: REPO,
      encoding: 'utf8',
      stdio: 'pipe',
    })
      .trim()
      .split('\n')
      .filter((line) => line !== '')
      .sort()
      .join('\n');

  try {
    // Nothing NEW may appear under evidence/: the whole contract exists to keep document bytes out of the tree.
    //
    // The property is the *difference* registration makes, not global cleanliness. The operator's working clone
    // legitimately carries untracked files under `evidence/` (their own filings and an LEI record), and asserting
    // an absolutely empty `git status` would fail on a clean checkout of this repo through no fault of the code.
    // A snapshot taken before and compared after isolates exactly the property under test.
    //
    // The pathspec is also proven to resolve before an empty result is allowed to mean anything: `git status`
    // prints nothing *and* warns on stderr when the directory does not exist, which is how the previous version of
    // this test passed vacuously (its `cwd` was `iips-platform`, where there is no `evidence/`).
    assert.ok(
      existsSync(evidenceRoot),
      `the guard must look at a real directory; ${evidenceRoot} does not exist, so an empty status would prove nothing`,
    );
    // Baseline captured from the operator's own working tree, whatever it already carries.
    const before = snapshot();

    run(tree.root, 'NOROOTCO');
    const after = snapshot();
    assert.equal(after, before, `registration must not change evidence/; it added or removed\n${after}`);
  } finally {
    tree.cleanup();
    rmSync(registerPath('NOROOTCO'), { force: true });
    assert.equal(existsSync(join(REPO, 'evidence/real-issuer')), beforeDir);
  }
});

test('W11-EV — content screening overrides kind-level coverage, and a term absent from every candidate blocks the input', () => {
  // Two documents of accepted kinds exist for FY2023-24, so a KIND-level check would report 8/8. The operator's
  // screening says neither contains a like-for-like growth figure, so the truthful answer is 7/8 with
  // `revparGrowth` unsupported. This is the failure mode that looks complete on paper and strands extraction.
  const tree = fourYearTree('SCREENCO');
  const bundlePath = join(tmpdir(), `w11ev-bundle-${process.pid}.json`);
  try {
    const registerRows: Array<Record<string, unknown>> = [];
    const records: Array<Record<string, unknown>> = [];
    for (const fy of FOUR_YEARS) {
      // FY2023-24 is the year where growth is absent from both admitted kinds.
      const growthPresent = fy !== 'FY2023-24';
      for (const kind of ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION']) {
        registerRows.push({ financial_year: fy, doc_type: kind, sha256: 'a'.repeat(64), byte_length: '3000' });
        records.push({
          financial_year: fy,
          doc_type: kind,
          pdf_screening: {
            screened: true,
            hits: {
              revpar: { matched: true },
              revpar_growth: { matched: growthPresent },
              occupancy: { matched: true },
            },
          },
        });
      }
    }
    writeFileSync(bundlePath, JSON.stringify({ register_rows: registerRows, manifest_slice: { records } }), 'utf8');

    const { stdout } = run(tree.root, 'SCREENCO', ['--bundle', bundlePath]);
    assert.match(stdout, /CONTENT GAPS/);
    assert.match(stdout, /FY2023-24 revparGrowth/);
    // FY2023-24 must drop to 7/8 while every other year stays complete.
    assert.match(stdout, /FY2023-24  7\/8 inputs/);
    assert.match(stdout, /FY2022-23  8\/8 inputs/);

    // The bundle's digests do not match the synthetic bytes, and that must be reported, not swallowed.
    assert.match(stdout, /digests DIFFERING\s+: 8/);
    assert.match(stdout, /byte counts DIFFERING\s+: 0/);

    const footprint = JSON.parse(readFileSync(registerPath('SCREENCO'), 'utf8'));
    assert.equal(footprint.coverageBasis, 'CONTENT');
    const fy2324 = footprint.coverage.find((c: { fiscalYear: string }) => c.fiscalYear === 'FY2023-24');
    assert.equal(fy2324.inputsSupported, 7);
    assert.deepEqual(fy2324.inputsUnsupported, ['revparGrowth']);
  } finally {
    tree.cleanup();
    rmSync(bundlePath, { force: true });
    rmSync(registerPath('SCREENCO'), { force: true });
  }
});

test('W11-EV — without a bundle, coverage is labelled KIND so a reader cannot mistake it for screened', () => {
  const tree = fourYearTree('KINDCO');
  try {
    run(tree.root, 'KINDCO');
    const footprint = JSON.parse(readFileSync(registerPath('KINDCO'), 'utf8'));
    assert.equal(footprint.coverageBasis, 'KIND');
    assert.equal(footprint.bundleCrossCheck, null);
    for (const row of footprint.coverage) {
      assert.equal(row.coverageBasis, 'KIND');
      assert.equal(row.contentConfirmed, 0, 'nothing may be reported as content-confirmed without screening');
    }
  } finally {
    tree.cleanup();
    rmSync(registerPath('KINDCO'), { force: true });
  }
});

test('W11-EV — a slot the bundle records as missing (empty sha256) is an agreed absence, never a mismatch', () => {
  // Measured defect: the acquisition tool writes `sha256: ''` and `byte_length: ''` for a missing document, not
  // `undefined`/absent. The first version of the cross-check compared "" against the disk digest and
  // `Number('') === 0` against the byte count, so EVERY absent slot was reported as a mismatch. Against a real
  // bundle (CHALET) that produced "digests DIFFERING: 2 / byte counts DIFFERING: 2" for slots that simply had no
  // documents — a fabricated discrepancy. Absence is not disagreement.
  const tree = fourYearTree('ABSENTCO');
  const bundlePath = join(tmpdir(), `w11ev-absent-${process.pid}.json`);
  try {
    const registerRows: Array<Record<string, unknown>> = [];
    const records: Array<Record<string, unknown>> = [];
    for (const fy of FOUR_YEARS) {
      for (const kind of ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION']) {
        // FY2024-25 RESULTS_RELEASE is the absent slot: empty strings, exactly as the acquisition tool writes it.
        registerRows.push({ financial_year: fy, doc_type: kind, sha256: 'a'.repeat(64), byte_length: '3000' });
        records.push({
          financial_year: fy,
          doc_type: kind,
          pdf_screening: { screened: true, hits: { revpar: { matched: true } } },
        });
      }
      registerRows.push({ financial_year: fy, doc_type: 'RESULTS_RELEASE', sha256: '', byte_length: '' });
      records.push({ financial_year: fy, doc_type: 'RESULTS_RELEASE', pdf_screening: { screened: false, reason: 'no_local_pdf', hits: {} } });
    }
    writeFileSync(bundlePath, JSON.stringify({ register_rows: registerRows, manifest_slice: { records } }), 'utf8');

    const { stdout } = run(tree.root, 'ABSENTCO', ['--bundle', bundlePath]);

    // The four empty RESULTS_RELEASE slots must be counted as agreed absences, and must NOT produce byte
    // mismatches: the fabricated "bundle 0 vs disk N" line was the defect.
    assert.match(stdout, /slots bundle records as missing \(agreed, not a mismatch\) : 4/);
    assert.match(stdout, /byte counts DIFFERING\s+: 0/);
    assert.ok(!/bundle 0 vs disk/.test(stdout), 'a missing slot must never be reported as "bundle 0 vs disk N"');
    // No empty-string digest may be rendered as a mismatch either.
    assert.ok(!/bundle\s+\.\.\. vs disk/.test(stdout), 'an empty digest must not be interpolated as a mismatch');

    const footprint = JSON.parse(readFileSync(registerPath('ABSENTCO'), 'utf8'));
    assert.equal(footprint.bundleCrossCheck.slotsRecordedAbsentInBundle, 4);
    assert.equal(footprint.bundleCrossCheck.byteCountsDiffering.length, 0);
    assert.deepEqual(footprint.bundleCrossCheck.acquiredButNotInBundle, []);
  } finally {
    tree.cleanup();
    rmSync(bundlePath, { force: true });
    rmSync(registerPath('ABSENTCO'), { force: true });
  }
});

test('W11-EV — a slot the bundle says is missing but which has bytes on disk is named, not silently accepted', () => {
  const tree = fourYearTree('GHOSTCO');
  const bundlePath = join(tmpdir(), `w11ev-ghost-${process.pid}.json`);
  try {
    const registerRows: Array<Record<string, unknown>> = [];
    for (const fy of FOUR_YEARS) {
      for (const kind of ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION']) {
        // The bundle claims these are absent; the tree has them on disk.
        registerRows.push({ financial_year: fy, doc_type: kind, sha256: '', byte_length: '' });
      }
    }
    writeFileSync(bundlePath, JSON.stringify({ register_rows: registerRows, manifest_slice: { records: [] } }), 'utf8');

    const { stdout } = run(tree.root, 'GHOSTCO', ['--bundle', bundlePath]);
    assert.match(stdout, /ACQUIRED BUT NOT IN THE BUNDLE : 8/);
    assert.match(stdout, /bundle records the slot as missing/);
  } finally {
    tree.cleanup();
    rmSync(bundlePath, { force: true });
    rmSync(registerPath('GHOSTCO'), { force: true });
  }
});

/**
 * `manifest_slice.records` is the whole opportunity set — every candidate × every slot — not an issuer slice.
 * Keying it by `${financial_year}|${doc_type}` let the LAST candidate in the file decide every other candidate's
 * screening verdict. Measured against CHALET's real bundle: Chalet's FY2025-26 INVESTOR_PRESENTATION was screened
 * and matched `revpar`, `revpar_growth` and `occupancy`, yet all three were reported
 * `TERM_ABSENT_IN_ALL_CANDIDATES` because an unscreened record from a later candidate overwrote it.
 */
test('W11-EV — screening is read only from the issuer being registered, never from a later candidate', () => {
  const tree = fourYearTree('SCOPECO');
  const bundlePath = join(tmpdir(), `w11ev-scope-${process.pid}.json`);
  try {
    const registerRows: Array<Record<string, unknown>> = [];
    for (const fy of FOUR_YEARS) {
      for (const kind of ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION']) {
        registerRows.push({ candidate_key: 'SCOPECO', financial_year: fy, doc_type: kind, sha256: 'a'.repeat(64), byte_length: '3000' });
      }
    }
    const records: Array<Record<string, unknown>> = [];
    for (const fy of FOUR_YEARS) {
      for (const kind of ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION']) {
        // Our issuer WAS screened and the terms ARE present.
        records.push({
          candidate_key: 'SCOPECO',
          financial_year: fy,
          doc_type: kind,
          pdf_screening: { screened: true, hits: { revpar: { matched: true }, revpar_growth: { matched: true }, occupancy: { matched: true } } },
        });
        // A later candidate in the same file, never screened — must not speak for us.
        records.push({
          candidate_key: 'LATERCO',
          financial_year: fy,
          doc_type: kind,
          pdf_screening: { screened: false, reason: 'no_local_pdf', hits: {} },
        });
      }
    }
    writeFileSync(bundlePath, JSON.stringify({ issuer: 'SCOPECO', register_rows: registerRows, manifest_slice: { records } }), 'utf8');

    const { stdout } = run(tree.root, 'SCOPECO', ['--bundle', bundlePath]);
    assert.match(stdout, /8 of 16 manifest records belong to it/);
    // Every year must be fully content-confirmed: the later unscreened candidate must be invisible to us.
    assert.ok(!/TERM_ABSENT_IN_ALL_CANDIDATES/.test(stdout), 'another issuer\'s unscreened record must never become our verdict');
    for (const fy of FOUR_YEARS) {
      assert.ok(new RegExp(`${fy}\\s+8/8 inputs`).test(stdout), `${fy} must be fully content-confirmed, saw: ${stdout}`);
    }

    const footprint = JSON.parse(readFileSync(registerPath('SCOPECO'), 'utf8'));
    assert.equal(footprint.bundleCrossCheck.manifestRecordsInFile, 16);
    assert.equal(footprint.bundleCrossCheck.manifestRecordsForIssuer, 8);
    assert.equal(footprint.bundleCrossCheck.slotsWithoutScreeningVerdict, 0);
  } finally {
    tree.cleanup();
    rmSync(bundlePath, { force: true });
    rmSync(registerPath('SCOPECO'), { force: true });
  }
});

test('W11-EV — an unscreened slot is reported UNKNOWN, never as "term absent"', () => {
  const tree = fourYearTree('BLINDCO');
  const bundlePath = join(tmpdir(), `w11ev-blind-${process.pid}.json`);
  try {
    const registerRows: Array<Record<string, unknown>> = [];
    const records: Array<Record<string, unknown>> = [];
    for (const fy of FOUR_YEARS) {
      for (const kind of ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION']) {
        registerRows.push({ financial_year: fy, doc_type: kind, sha256: 'a'.repeat(64), byte_length: '3000' });
        // The packer could not read these PDFs, so it made no claim about their content.
        records.push({ financial_year: fy, doc_type: kind, pdf_screening: { screened: false, reason: 'no_local_pdf', hits: {} } });
      }
    }
    writeFileSync(bundlePath, JSON.stringify({ register_rows: registerRows, manifest_slice: { records } }), 'utf8');

    const { stdout } = run(tree.root, 'BLINDCO', ['--bundle', bundlePath]);
    assert.match(stdout, /SCREENING GAPS — no verdict in the bundle, so content is UNKNOWN/);
    assert.ok(
      !/CONTENT GAPS/.test(stdout),
      'an unscreened document is not evidence that the term is absent — filing it under CONTENT GAPS sends the operator hunting for a document they already hold',
    );
    assert.match(stdout, /occupancy \(NOT_SCREENED\)/);
  } finally {
    tree.cleanup();
    rmSync(bundlePath, { force: true });
    rmSync(registerPath('BLINDCO'), { force: true });
  }
});

test('W11-EV — a bundle for a different issuer is refused, not silently cross-checked', () => {
  const tree = fourYearTree('WRONGCO');
  const bundlePath = join(tmpdir(), `w11ev-wrong-${process.pid}.json`);
  try {
    writeFileSync(
      bundlePath,
      JSON.stringify({
        issuer: 'SOMEONE_ELSE',
        register_rows: [{ candidate_key: 'SOMEONE_ELSE', financial_year: 'FY2024-25', doc_type: 'ANNUAL_REPORT', sha256: 'a'.repeat(64), byte_length: '3000' }],
        manifest_slice: { records: [] },
      }),
      'utf8',
    );
    const { stdout, code } = run(tree.root, 'WRONGCO', ['--bundle', bundlePath]);
    assert.match(stdout, /REFUSED — .* is SOMEONE_ELSE, but WRONGCO is being registered/);
    assert.notEqual(code, 0);
  } finally {
    tree.cleanup();
    rmSync(bundlePath, { force: true });
    rmSync(registerPath('WRONGCO'), { force: true });
  }
});

/**
 * The digest half of the bundle cross-check read only `register_rows`. When the availability register had no rows
 * for an issuer, the comparison was skipped entirely and reported `digestsMatching: 0` with no mismatch and no
 * explanation — zero matches and zero mismatches, which reads as "clean" while meaning "nothing was compared".
 *
 * Measured on INDIAN_HOTELS: a bundle with twelve fully-populated `manifest_slice.records` and an empty
 * `register_rows` produced `digestsMatching: 0` against twelve documents on disk whose digests the bundle
 * actually recorded. The declared digests must be read from the manifest records when the register has none.
 */
test('W11-EV — declared digests fall back to manifest_slice.records when register_rows is empty', () => {
  const tree = fourYearTree('FALLBACKCO');
  const bundlePath = join(tmpdir(), `w11ev-fallback-${process.pid}.json`);
  try {
    const manifestRecords: Array<Record<string, unknown>> = [];
    for (const fy of FOUR_YEARS) {
      for (const kind of ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION']) {
        // The digest the file will actually have: the fixture writes payload(`${issuer}${fy}${kind}`).
        const sha256 = createHash('sha256').update(payload(`FALLBACKCO${fy}${kind}`)).digest('hex');
        manifestRecords.push({
          candidate_key: 'FALLBACKCO',
          financial_year: fy,
          doc_type: kind,
          sha256,
          byte_length: payload(`FALLBACKCO${fy}${kind}`).length,
          pdf_screening: { screened: true, hits: { revpar: { matched: true } } },
        });
      }
    }
    // register_rows deliberately EMPTY — the exact INDIAN_HOTELS shape.
    writeFileSync(
      bundlePath,
      JSON.stringify({ issuer: 'FALLBACKCO', register_rows: [], manifest_slice: { records: manifestRecords } }),
      'utf8',
    );

    const { stdout } = run(tree.root, 'FALLBACKCO', ['--bundle', bundlePath]);
    assert.match(stdout, /declared digests read from\s+: manifest_slice\.records/);
    assert.match(stdout, /digests matching the bytes on disk : 8/);
    assert.match(stdout, /digests DIFFERING\s+: 0/);
    assert.match(stdout, /byte counts DIFFERING\s+: 0/);
    assert.ok(
      !/digests matching the bytes on disk : 0/.test(stdout),
      'zero matches against a populated manifest is the vacuous-comparison defect this test exists for',
    );

    const footprint = JSON.parse(readFileSync(registerPath('FALLBACKCO'), 'utf8'));
    assert.equal(footprint.bundleCrossCheck.digestSource, 'manifest_slice.records');
    assert.equal(footprint.bundleCrossCheck.digestsMatching, 8);
  } finally {
    tree.cleanup();
    rmSync(bundlePath, { force: true });
    rmSync(registerPath('FALLBACKCO'), { force: true });
  }
});

test('W11-EV — a populated register_rows is preferred over the manifest records', () => {
  const tree = fourYearTree('PREFERCO');
  const bundlePath = join(tmpdir(), `w11ev-prefer-${process.pid}.json`);
  try {
    const registerRows: Array<Record<string, unknown>> = [];
    const manifestRecords: Array<Record<string, unknown>> = [];
    for (const fy of FOUR_YEARS) {
      for (const kind of ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION']) {
        const sha256 = createHash('sha256').update(payload(`PREFERCO${fy}${kind}`)).digest('hex');
        registerRows.push({ candidate_key: 'PREFERCO', financial_year: fy, doc_type: kind, sha256, byte_length: String(payload(`PREFERCO${fy}${kind}`).length) });
        // A deliberately WRONG digest in the manifest: if the register is preferred, this must never be compared.
        manifestRecords.push({
          candidate_key: 'PREFERCO',
          financial_year: fy,
          doc_type: kind,
          sha256: 'deadbeef'.repeat(8),
          byte_length: 1,
          pdf_screening: { screened: true, hits: {} },
        });
      }
    }
    writeFileSync(
      bundlePath,
      JSON.stringify({ issuer: 'PREFERCO', register_rows: registerRows, manifest_slice: { records: manifestRecords } }),
      'utf8',
    );

    const { stdout } = run(tree.root, 'PREFERCO', ['--bundle', bundlePath]);
    assert.match(stdout, /declared digests read from\s+: register_rows/);
    assert.match(stdout, /digests matching the bytes on disk : 8/);
    assert.match(stdout, /digests DIFFERING\s+: 0/, 'the manifest digests are wrong and must not be used');
    assert.equal(JSON.parse(readFileSync(registerPath('PREFERCO'), 'utf8')).bundleCrossCheck.digestSource, 'register_rows');
  } finally {
    tree.cleanup();
    rmSync(bundlePath, { force: true });
    rmSync(registerPath('PREFERCO'), { force: true });
  }
});

test('W11-EV — byte_length is accepted as a string or a number, and a wrong size is still caught', () => {
  const tree = fourYearTree('SIZECO');
  const bundlePath = join(tmpdir(), `w11ev-size-${process.pid}.json`);
  try {
    const manifestRecords: Array<Record<string, unknown>> = [];
    for (const fy of FOUR_YEARS) {
      for (const kind of ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION']) {
        const bytes = payload(`SIZECO${fy}${kind}`);
        // manifest_slice.records carries byte_length as a NUMBER; register_rows carries it as a STRING.
        // FY2025-26 is given a wrong size so the mismatch path is exercised through the numeric form.
        const declaredBytes = fy === 'FY2025-26' && kind === 'ANNUAL_REPORT' ? bytes.length + 7 : bytes.length;
        manifestRecords.push({
          candidate_key: 'SIZECO',
          financial_year: fy,
          doc_type: kind,
          sha256: createHash('sha256').update(bytes).digest('hex'),
          byte_length: declaredBytes,
          pdf_screening: { screened: true, hits: {} },
        });
      }
    }
    writeFileSync(bundlePath, JSON.stringify({ issuer: 'SIZECO', register_rows: [], manifest_slice: { records: manifestRecords } }), 'utf8');

    const { stdout } = run(tree.root, 'SIZECO', ['--bundle', bundlePath]);
    assert.match(stdout, /digests matching the bytes on disk : 8/);
    assert.match(stdout, /byte counts DIFFERING\s+: 1/, 'a numeric byte_length must still be compared, not dropped');
    assert.match(stdout, /FY2025-26\|ANNUAL_REPORT: bundle \d+ vs disk \d+/);
  } finally {
    tree.cleanup();
    rmSync(bundlePath, { force: true });
    rmSync(registerPath('SIZECO'), { force: true });
  }
});
