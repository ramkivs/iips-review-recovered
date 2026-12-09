#!/usr/bin/env node
/**
 * Tests for stl-integrate-host-verify.mjs - the reconciliation tool for the Phase 0 correction.
 *
 * Run: node --test tools/windows/snapshot-to-live/stl-integrate-host-verify.test.mjs
 *
 * Every test builds a REAL git repository in the OS temp dir and runs the real tool against it.
 * Nothing is mocked, because the whole value of the tool is that it asks git rather than guessing:
 * a mock would prove nothing about whether `git apply --check` / `--reverse` / `--3way` are being
 * read correctly.
 *
 * The cases that matter, and why:
 *   1. clean pre-image                       -> APPLY, writes, commits, and the commit's FIRST PARENT
 *                                               is the checkout's previous HEAD (the whole point)
 *   2. already integrated                    -> PRESENT, writes nothing, exits 0
 *   3. drifted but mergeable (CRLF worktree) -> MERGE, and crucially NOT misreported as conflict.
 *                                               This is the case that byte-hashing gets wrong.
 *   4. truly conflicting drift               -> CONFLICT, exit 4, NOTHING written
 *   5. unrelated file pre-modified/untracked -> preserved, hash unchanged
 *   6. HEAD != expected                      -> refuses to write without --allow-head-mismatch
 *   7. failing test suite                    -> exit 8, NO commit
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePatchFiles, parseCommitMessage, parseArgs, evaluateSuite } from './stl-integrate-host-verify.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const tool = join(here, 'stl-integrate-host-verify.mjs');

const RUNNER = 'w06-w13-host-rerun.ps1';
const NEWFILE = 'tools/windows/snapshot-to-live/stl-runtime-dependency-check.mjs';
const DOC = 'docs/snapshot-to-live-runbooks/README.md';
const LOCALMOD = 'tools/windows/snapshot-to-live/STL-MANAGED-ENV.Tests.ps1';
const UNTRACKED = 'W12-DEP1-unrelated-notes.md';

const RUNNER_PRE = [
  '$script:abort = $false',
  '$script:chainBroken = $false',
  '# provenance',
  "  foreach ($projRel in @('tools\\windows\\snapshot-to-live', 'frontend\\package.json', 'package.json')) {",
  "    Check ('irr-project:' + $projRel) $false ($projRel) $false",
  '  }',
  'if ($preFails.Count -gt 0) {',
  '  $script:abort = $true',
  "  Say 'PHASE 0 FAILED - refusing to proceed.'",
  '}',
  "Say 'Terminal stays open - do not close this window.'",
].join('\n') + '\n';

const RUNNER_POST = [
  '$script:abort = $false',
  '$script:chainBroken = $false',
  '$script:exitCode    = 0',
  '# provenance',
  '  $script:projectChecks = @(',
  "    @{ Name = 'frontend-package-json'; Rel = 'frontend\\package.json'; Kind = 'Leaf' }",
  '  )',
  'if ($preFails.Count -gt 0) {',
  '  $script:abort = $true',
  "  Say ('PHASE 0 FAILED - ' + $preFails.Count + ' mandatory prerequisite(s) failed:')",
  '}',
  "if ($script:abort) { Say '  Phase 1 W09, Phase 2 W06 and Phase 3 W13 are SKIPPED.' }",
  "Say 'Terminal stays open - do not close this window.'",
  'exit $script:exitCode',
].join('\n') + '\n';

function sh(cwd, args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr || r.stdout}`);
  return (r.stdout || '').trim();
}

/**
 * Build the checkout + patch set. `variant` selects the reconciliation case:
 *   'clean'    - target is at the pre-image
 *   'present'  - target already has the post-image
 *   'drifted'  - target has unrelated extra content in the same file (mergeable)
 *   'conflict' - target has conflicting content in the changed lines
 *
 * The patches are generated INSIDE the checkout repository, so the pre-image blobs named in their
 * `index` lines really are in the object database - which is what makes `git apply --3way` possible.
 * Generating them in a separate repo would leave the target unable to 3-way, which is exactly the
 * failure mode this tool has to distinguish from a genuine conflict.
 */
export function fixture(variant = 'clean') {
  const root = mkdtempSync(join(tmpdir(), 'stl-int-'));
  const co = join(root, 'checkout');
  mkdirSync(co, { recursive: true });
  sh(co, ['init', '-q']);
  sh(co, ['config', 'user.email', 't@example.com']);
  sh(co, ['config', 'user.name', 'T']);
  sh(co, ['config', 'core.autocrlf', 'false']);

  const write = (rel, text) => {
    mkdirSync(dirname(join(co, rel)), { recursive: true });
    writeFileSync(join(co, rel), text, 'utf8');
  };

  // ---- commit 1: the PRE-IMAGE. Patches are always generated against this exact tree, so the
  // `index` lines name blobs that stay in the object database - which is what makes --3way possible.
  write(RUNNER, RUNNER_PRE);
  write('frontend/package.json', '{"name":"irr-frontend"}\n');
  write(DOC, 'index\n');
  write('pester.ps1', 'old\n');
  write('STL.txt', 'x\n');
  write(LOCALMOD, 'Describe original\n');
  sh(co, ['add', '-A']);
  sh(co, ['commit', '-qm', 'c7f813c5 stand-in']);
  const base = sh(co, ['rev-parse', 'HEAD']);

  // ---- the patches, each diffed against that one base
  const pdir = join(root, 'patches');
  mkdirSync(pdir, { recursive: true });
  const genPatch = (name, edits) => {
    for (const [rel, text] of edits) write(rel, text);
    sh(co, ['add', '-A']);
    const diff = sh(co, ['diff', '--cached', 'HEAD']);
    if (!diff) throw new Error(`fixture: patch ${name} is empty`);
    sh(co, ['reset', '-q', '--hard', base]);
    writeFileSync(join(pdir, name), `${diff}\n`, 'utf8');
  };

  genPatch('0001-new-files.patch', [[NEWFILE, 'export const x = 1;\n']]);
  genPatch('0002-runner-phase0.patch', [[RUNNER, RUNNER_POST]]);
  genPatch('0003-pester-assertions.patch', [['pester.ps1', 'new\n']]);
  genPatch('0004-docs.patch', [[DOC, 'index\n\nnew line from the correction\n']]);

  writeFileSync(join(pdir, '0000-full-combined.patch'), [
    'From 0000000000000000000000000000000000000000 Mon Sep 17 00:00:00 2001',
    'From: ramkivs <t@example.com>',
    'Date: Tue, 9 Dec 2026 13:39:16 +0000',
    'Subject: [PATCH] fix(stl): gate Phase 0 on the real structure and on the',
    " runtime's dependencies",
    '',
    'Body line one.',
    'Body line two.',
    '---',
  ].join('\n'), 'utf8');

  // ---- commit 2 (variants only): the target's own history, so HEAD's tree differs from the
  // patch pre-image while those pre-image blobs remain available for 3-way merge.
  if (variant === 'present') {
    write(RUNNER, RUNNER_POST);
    write(DOC, 'index\n\nnew line from the correction\n');
    write(NEWFILE, 'export const x = 1;\n');
    write('pester.ps1', 'new\n');
    sh(co, ['add', '-A']);
    sh(co, ['commit', '-qm', 'target already carries the correction']);
  } else if (variant === 'drifted') {
    // unrelated content elsewhere in the file, so the hunk still merges
    write(RUNNER, RUNNER_PRE.replace('$script:abort = $false',
      '$script:abort = $false\n# target-only line\n$targetOnly = 1'));
    sh(co, ['add', '-A']);
    sh(co, ['commit', '-qm', 'target added unrelated content']);
  } else if (variant === 'conflict') {
    // the same lines the patch replaces, changed by the target
    // Break the same line the patch rewrites, without wrestling with nested quoting: the target
    // replaces the whole "foreach ($projRel" line with its own single-entry version.
    const lines = RUNNER_PRE.split('\n');
    const i = lines.findIndex((l) => l.includes('foreach ($projRel'));
    lines[i] = "  foreach ($projRel in @('frontend/package.json')) {";
    const j = lines.findIndex((l) => l.includes('$script:chainBroken'));
    lines.splice(j + 1, 0, '$script:exitCode = 0  # target version');
    write(RUNNER, lines.join('\n'));
    sh(co, ['add', '-A']);
    sh(co, ['commit', '-qm', 'target rewrote the same lines']);
  }

  // ---- a local modification and an untracked file that MUST survive the integration
  write(LOCALMOD, 'Describe local modification\n');
  write(UNTRACKED, 'untracked evidence\n');

  // ---- passing regression suites, so --run-tests exercises the real code path
  const stub = "import { test } from 'node:test';\nimport assert from 'node:assert';\ntest('stub suite passes', () => { assert.ok(true); });\n";
  write('tools/windows/snapshot-to-live/stl-runtime-dependency-check.test.mjs', stub);
  write('tools/windows/snapshot-to-live/w06-w13-runner-phase0.test.mjs', stub);

  return { root, co, pdir };
}

function runTool(fx, extra = []) {
  const r = spawnSync(process.execPath, [tool, '--checkout', fx.co, '--patches', fx.pdir, '--no-fetch', ...extra], {
    encoding: 'utf8',
  });
  return { code: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
}

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

// --------------------------------------------------------------------------- unit

test('parsePatchFiles reads the index pre/post blobs and detects new files', () => {
  const text = [
    'diff --git a/n.mjs b/n.mjs',
    'new file mode 100644',
    'index 0000000..abc1234',
    '--- /dev/null',
    '+++ b/n.mjs',
    '@@ -0,0 +1 @@',
    '+hello',
    'diff --git a/m.ps1 b/m.ps1',
    'index b7371ee..e74977b 100644',
    '--- a/m.ps1',
    '+++ b/m.ps1',
    '@@ -1 +1 @@',
    '-a',
    '+b',
  ].join('\n');
  const files = parsePatchFiles(text);
  assert.equal(files.length, 2);
  assert.equal(files[0].path, 'n.mjs');
  assert.equal(files[0].isNewFile, true);
  assert.equal(files[0].preBlob, null);
  assert.equal(files[1].path, 'm.ps1');
  assert.equal(files[1].preBlob, 'b7371ee');
  assert.equal(files[1].postBlob, 'e74977b');
});

test('parseCommitMessage unwraps the folded subject and keeps the body', () => {
  const msg = parseCommitMessage([
    'From abc Mon Sep 17 00:00:00 2001',
    'Subject: [PATCH] fix(stl): a folded',
    ' subject line',
    '',
    'Body para.',
    '---',
    ' w.ps1 | 2 +-',
  ].join('\n'));
  assert.equal(msg.subject, 'fix(stl): a folded subject line');
  assert.equal(msg.body, 'Body para.');
});

test('parseArgs rejects unknown flags instead of silently ignoring them', () => {
  assert.throws(() => parseArgs(['--nope']), /unknown argument/);
  assert.equal(parseArgs(['--commit']).mode, 'apply');
  assert.equal(parseArgs(['--checkout', 'x']).checkout, 'x');
});

// --------------------------------------------------------------------------- integration

test('clean pre-image: applies, commits, and the commit first parent is the previous HEAD', () => {
  const fx = fixture('clean');
  try {
    const before = sh(fx.co, ['rev-parse', 'HEAD']);
    const r = runTool(fx, ['--apply', '--run-tests', '--commit']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /RESULT: INTEGRATED/);
    assert.match(r.out, /1st parent: [0-9a-f]{40}  <- the required parent/);

    const after = sh(fx.co, ['rev-parse', 'HEAD']);
    assert.notEqual(after, before);
    const parents = sh(fx.co, ['log', '--format=%P', '-1']).split(' ');
    assert.equal(parents[0], before, 'the first parent must be the checkout HEAD it was made on');
    assert.equal(parents.length, 1, 'a single-parent commit, not a merge');

    // content is the post-image
    assert.equal(readFileSync(join(fx.co, RUNNER), 'utf8'), RUNNER_POST);
    assert.ok(existsSync(join(fx.co, NEWFILE)));
    // message came from the combined patch
    assert.match(sh(fx.co, ['log', '-1', '--format=%s']), /gate Phase 0 on the real structure/);
  } finally { rmSync(fx.root, { recursive: true, force: true }); }
});

test('a local modification and an untracked file are preserved byte-for-byte', () => {
  const fx = fixture('clean');
  try {
    const localBefore = sha(join(fx.co, LOCALMOD));
    const untrackedBefore = sha(join(fx.co, UNTRACKED));
    const r = runTool(fx, ['--apply', '--run-tests', '--commit']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /no path outside the patch changed/);
    assert.equal(sha(join(fx.co, LOCALMOD)), localBefore, 'local modification must not be touched');
    assert.equal(sha(join(fx.co, UNTRACKED)), untrackedBefore, 'untracked evidence must not be touched');
    assert.equal(sh(fx.co, ['status', '--porcelain', '--untracked-files=all']).includes(LOCALMOD), true);
  } finally { rmSync(fx.root, { recursive: true, force: true }); }
});

test('already-integrated target is detected and nothing is written', () => {
  const fx = fixture('present');
  try {
    const headBefore = sh(fx.co, ['rev-parse', 'HEAD']);
    const r = runTool(fx, ['--apply']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /ALREADY INTEGRATED/);
    assert.equal(sh(fx.co, ['rev-parse', 'HEAD']), headBefore, 'no commit on a no-op');
  } finally { rmSync(fx.root, { recursive: true, force: true }); }
});

test('drifted-but-mergeable target is MERGE, not a false conflict (the CRLF failure mode)', () => {
  const fx = fixture('drifted');
  try {
    const r = runTool(fx, ['--apply']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /MERGE/, 'unrelated drift in the same file must 3-way merge');
    // a merge keeps target lines, so the proof is "every addition present", NOT byte equality
    assert.match(r.out, /merged; all additions present and no conflict markers/);
    assert.doesNotMatch(r.out, /CONFLICT/);
    const text = readFileSync(join(fx.co, RUNNER), 'utf8');
    assert.match(text, /target-only line/, 'the target-side line must survive the merge');
    assert.match(text, /exit \$script:exitCode/, 'and the correction must be present');
  } finally { rmSync(fx.root, { recursive: true, force: true }); }
});

test('a real conflict stops with exit 4 and writes nothing', () => {
  const fx = fixture('conflict');
  try {
    const headBefore = sh(fx.co, ['rev-parse', 'HEAD']);
    const runnerBefore = sha(join(fx.co, RUNNER));
    const r = runTool(fx, ['--apply', '--commit']);
    assert.equal(r.code, 4, r.out);
    assert.match(r.out, /BLOCKED/);
    assert.match(r.out, /Nothing was written/);
    assert.equal(sha(join(fx.co, RUNNER)), runnerBefore, 'the runner must be untouched');
    assert.equal(sh(fx.co, ['rev-parse', 'HEAD']), headBefore, 'and nothing committed');
  } finally { rmSync(fx.root, { recursive: true, force: true }); }
});

test('HEAD mismatch refuses to write unless explicitly allowed', () => {
  const fx = fixture('clean');
  try {
    const headBefore = sh(fx.co, ['rev-parse', 'HEAD']);
    const refused = runTool(fx, ['--apply', '--expect-head', 'f'.repeat(40)]);
    assert.equal(refused.code, 3, refused.out);
    assert.match(refused.out, /refusing to write/);
    assert.match(refused.out, /would NOT have the required first parent/);
    assert.equal(sh(fx.co, ['rev-parse', 'HEAD']), headBefore);
    assert.equal(readFileSync(join(fx.co, RUNNER), 'utf8'), RUNNER_PRE, 'no partial write');

    const allowed = runTool(fx, ['--apply', '--expect-head', 'f'.repeat(40), '--allow-head-mismatch']);
    assert.equal(allowed.code, 0, allowed.out);
    assert.match(allowed.out, /expected HEAD/);
    assert.match(allowed.out, /RESULT: INTEGRATED/);
  } finally { rmSync(fx.root, { recursive: true, force: true }); }
});

test('a failing regression suite blocks the commit and reports the failure', () => {
  const fx = fixture('clean');
  try {
    // a suite that always fails, as the runner would see a broken tree
    // the suite must be a file the patch does NOT create, or the apply step would overwrite it
    const bad = join(fx.co, 'tools/windows/snapshot-to-live/w06-w13-runner-phase0.test.mjs');
    mkdirSync(dirname(bad), { recursive: true });
    writeFileSync(bad, "import { test } from 'node:test';\nimport assert from 'node:assert';\ntest('deliberately failing', () => { assert.equal(1, 2); });\n", 'utf8');
    assert.match(readFileSync(bad, 'utf8'), /deliberately failing/, 'the failing body must be in place');
    const headBefore = sh(fx.co, ['rev-parse', 'HEAD']);
    const r = runTool(fx, ['--apply', '--run-tests', '--commit']);
    assert.equal(r.code, 8, r.out);
    assert.match(r.out, /TESTS FAILED - not committing/);
    assert.equal(sh(fx.co, ['rev-parse', 'HEAD']), headBefore, 'no commit after a failing test');
  } finally { rmSync(fx.root, { recursive: true, force: true }); }
});

test('a pre-staged path outside the patch blocks the commit', () => {
  const fx = fixture('clean');
  try {
    writeFileSync(join(fx.co, UNTRACKED), 'changed by someone else\n', 'utf8');
    sh(fx.co, ['add', UNTRACKED]);
    const headBefore = sh(fx.co, ['rev-parse', 'HEAD']);
    const r = runTool(fx, ['--apply', '--commit']);
    assert.equal(r.code, 9, r.out);
    assert.match(r.out, /index contains paths outside the patch/);
    assert.equal(sh(fx.co, ['rev-parse', 'HEAD']), headBefore);
  } finally { rmSync(fx.root, { recursive: true, force: true }); }
});

test('a zero exit with no TAP summary is NOT a pass (the NODE_TEST_CONTEXT trap)', () => {
  // Found while building this: a child `node --test` started from inside another test suite
  // inherits NODE_TEST_CONTEXT, attaches to the parent's reporter, prints no summary and exits 0.
  // Trusting the exit code alone would report a suite that never really ran as passing.
  const silent = evaluateSuite(0, '');
  assert.equal(silent.ok, false);
  assert.equal(silent.ran, false);
  assert.match(silent.reason, /no test summary/);

  // the same output with a real summary IS a pass
  const summary = ['TAP version 13', '# tests 9', '# pass 9', '# fail 0'].join('\n');
  assert.equal(evaluateSuite(0, summary).ok, true);
  assert.equal(evaluateSuite(0, summary).tests, '9');

  // a summary with failures is not a pass, whatever the exit code says
  const failing = ['# tests 9', '# pass 8', '# fail 1'].join('\n');
  assert.equal(evaluateSuite(0, failing).ok, false);
  assert.match(evaluateSuite(0, failing).reason, /1 test\(s\) failed/);

  // and a non-zero exit is not a pass even with a clean-looking summary
  assert.equal(evaluateSuite(1, summary).ok, false);
  assert.match(evaluateSuite(1, summary).reason, /non-zero exit/);
});
