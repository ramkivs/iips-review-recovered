/**
 * W10 reconciliation checker — negative controls.
 *
 * WHY THIS SUITE EXISTS. `w10-reconciliation-check.ts` publishes several figures and refuses the
 * document when any of them drifts from the executing registry. For two tranches it did NOT check the
 * prose sentence that states the blocked-input total, and that sentence silently read
 * "18 — (`7 UNMAPPED + 11 CONFLICT`)" after the registry had fallen to 14 (7 + 7). The sentence no
 * longer summed to its own total, and nothing failed, because nothing looked at it.
 *
 * Adding the check is only half the fix. A check that has never been seen to fail is indistinguishable
 * from a check that cannot fail, so this suite drives the real script as a process against deliberately
 * mutated copies of the document and asserts that each mutation is REJECTED, and that the unmutated
 * document PASSES. The mutations cover the total, each category separately, and the case that a
 * plausible total cannot mask an incorrect split.
 *
 * The script is exercised as a subprocess rather than by importing it: it calls `process.exit(1)` on
 * failure, and its `--doc`/`--csv` arguments are the supported seam for exactly this kind of control.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const REPO = resolve(__dirname, '../../..');
const SCRIPT = resolve(REPO, 'iips-platform/scripts/w10-reconciliation-check.ts');
const DOC = resolve(REPO, 'docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md');

const ORIGINAL_SENTENCE = '**Blocked inputs:** 14 — matching the registry (`7 UNMAPPED + 7 CONFLICT`) and the regenerated W10 matrix.';

/** Run the checker with an arbitrary `--doc` (and optionally `--csv`) path. */
function run(docPath?: string, csvPath?: string): { status: number | null; stdout: string; stderr: string } {
  const args = ['--import', 'tsx', SCRIPT];
  if (docPath !== undefined) args.push(`--doc=${docPath}`);
  if (csvPath !== undefined) args.push(`--csv=${csvPath}`);
  const result = spawnSync(process.execPath, args, { cwd: join(REPO, 'iips-platform'), encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

/** Write the committed document, with the blocked-input sentence replaced by `replacement`. */
function docWithSentence(replacement: string, dir: string): string {
  const source = readFileSync(DOC, 'utf8');
  assert.equal(source.split(ORIGINAL_SENTENCE).length, 2, 'the committed sentence must appear exactly once');
  const path = join(dir, 'MUTATED.md');
  writeFileSync(path, source.replace(ORIGINAL_SENTENCE, replacement), 'utf8');
  return path;
}

describe('W10 reconciliation — the blocked-input sentence is validated', () => {
  test('the committed document passes the checker', () => {
    const result = run();
    assert.equal(result.status, 0, `expected PASS, got exit ${result.status}\n${result.stdout}\n${result.stderr}`);
    assert.ok(result.stdout.includes('PASS — registry, CSV and document agree on every count'));
  });

  test('a wrong blocked total is rejected', () => {
    const dir = mkdtempSync(join(tmpdir(), 'w10-recon-total-'));
    try {
      // 15 is wrong even though the breakdown still sums to itself.
      const path = docWithSentence('**Blocked inputs:** 15 — matching the registry (`7 UNMAPPED + 8 CONFLICT`) and the regenerated W10 matrix.', dir);
      const result = run(path);
      assert.equal(result.status, 1, 'an incorrect total must be rejected');
      assert.ok(result.stderr.includes('document blocked-input sentence says 15'), result.stderr);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('a wrong UNMAPPED count is rejected', () => {
    const dir = mkdtempSync(join(tmpdir(), 'w10-recon-unmapped-'));
    try {
      const path = docWithSentence('**Blocked inputs:** 14 — matching the registry (`6 UNMAPPED + 8 CONFLICT`) and the regenerated W10 matrix.', dir);
      const result = run(path);
      assert.equal(result.status, 1, 'an incorrect UNMAPPED count must be rejected');
      assert.ok(result.stderr.includes('sentence says 6 UNMAPPED'), result.stderr);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('a wrong CONFLICT count is rejected', () => {
    const dir = mkdtempSync(join(tmpdir(), 'w10-recon-conflict-'));
    try {
      const path = docWithSentence('**Blocked inputs:** 14 — matching the registry (`8 UNMAPPED + 6 CONFLICT`) and the regenerated W10 matrix.', dir);
      const result = run(path);
      assert.equal(result.status, 1, 'an incorrect CONFLICT count must be rejected');
      assert.ok(result.stderr.includes('sentence says 6 CONFLICT'), result.stderr);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('the historical drift — 18 as "7 UNMAPPED + 11 CONFLICT" — is rejected on both components', () => {
    // This is the exact sentence that was committed for two tranches. It is the regression this
    // whole check exists to prevent, so it is pinned verbatim rather than approximated.
    const dir = mkdtempSync(join(tmpdir(), 'w10-recon-historic-'));
    try {
      const path = docWithSentence('**Blocked inputs:** 18 — matching the registry (`7 UNMAPPED + 11 CONFLICT`) and the regenerated W10 matrix.', dir);
      const result = run(path);
      assert.equal(result.status, 1, 'the historical stale sentence must be rejected');
      assert.ok(result.stderr.includes('sentence says 18'), result.stderr);
      assert.ok(result.stderr.includes('sentence says 11 CONFLICT'), result.stderr);
      // The UNMAPPED half was correct at 7, so it must NOT be reported as wrong — a checker that
      // flags everything on a partial drift is no more useful than one that flags nothing.
      assert.equal(result.stderr.includes('sentence says 7 UNMAPPED'), false, 'only the drifted components should be named');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('a self-inconsistent breakdown is rejected even when the total is right', () => {
    // 7 + 6 = 13 != 14. The total matches what the registry says, so this can only be caught by the
    // internal-arithmetic rule; it proves the two rules are independent rather than one shadowing
    // the other.
    const dir = mkdtempSync(join(tmpdir(), 'w10-recon-arithmetic-'));
    try {
      const path = docWithSentence('**Blocked inputs:** 14 — matching the registry (`7 UNMAPPED + 6 CONFLICT`) and the regenerated W10 matrix.', dir);
      const result = run(path);
      assert.equal(result.status, 1, 'a breakdown that does not sum to its total must be rejected');
      assert.ok(result.stderr.includes('internally inconsistent'), result.stderr);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('a document that omits the sentence entirely is rejected', () => {
    // A silent deletion must not read as compliance.
    const dir = mkdtempSync(join(tmpdir(), 'w10-recon-missing-'));
    try {
      const path = docWithSentence('*The blocked-input sentence was removed.*', dir);
      const result = run(path);
      assert.equal(result.status, 1, 'a missing sentence must be rejected');
      assert.ok(result.stderr.includes('does not publish a parseable'), result.stderr);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
