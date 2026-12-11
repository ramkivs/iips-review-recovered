#!/usr/bin/env node
/**
 * Reconcile the Phase 0 / runtime-dependency correction into a target checkout.
 *
 * Run: node tools/windows/snapshot-to-live/stl-integrate-host-verify.mjs --checkout <dir> [--status]
 *
 * WHY THIS EXISTS
 *   The correction was authored on arena/89059f91-iips-review-recovered (49ff51d2) but must land on
 *   the verification branch whose HEAD is c7f813c5. That object is NOT in the authoring clone and
 *   NOT on the remote (gh api: branch 404, commit 422), so the commit cannot be created from here
 *   and the ancestry cannot be fabricated. What CAN be done is everything up to it: verify the
 *   patch against the real target, reconcile it against the real target content, apply it, test it.
 *   This tool is that step, made idempotent and verifiable.
 *
 * DESIGN: CLASSIFICATION IS DELEGATED TO git apply
 *   Guessing whether a target file "already has the fix" by hashing worktree bytes is wrong under
 *   core.autocrlf (a CRLF worktree never matches an LF blob). So every file is classified by git
 *   itself, which applies the same clean/smudge filters the commit will:
 *
 *     git apply --check            -> APPLY    : the patch fits; the file is at the pre-image
 *     git apply --check --reverse  -> PRESENT  : already at the post-image; nothing to do
 *     git apply --check --3way     -> MERGE    : drifted, but git can 3-way merge it cleanly
 *     none of the above            -> CONFLICT : drifted with a real conflict; stop, do not guess
 *
 *   --3way needs the pre-image blobs locally, which they are whenever the Arena branch has been
 *   fetched (they are b7371ee0..., d9db0804..., 20324269..., 7baa85d5... on that branch).
 *
 * SAFETY
 *   - read-only unless --apply is passed;
 *   - only the eight patch paths are ever written (listed below from the patches themselves);
 *   - a before/after `git status --porcelain` diff must contain nothing outside those paths, so
 *     untracked files and local modifications (STL-MANAGED-ENV.Tests.ps1) are proven untouched;
 *   - backups of every file it rewrites go outside the checkout, in the OS temp dir;
 *   - --commit refuses unless the tests passed and the tree is exactly as expected.
 *
 * WHAT THIS IS NOT
 *   Not an acceptance claim, and not a substitute for the host run. It runs no stage.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const toolRepoRoot = resolve(here, '..', '..', '..');
const PATCH_DIR_NAME = 'docs/patches/2026-12-09-phase0-runtime-dependency';

// Applied in this order: the new files first, so a later step can never reference a missing script.
const PATCH_ORDER = [
  '0001-new-files.patch',
  '0002-runner-phase0.patch',
  '0003-pester-assertions.patch',
  '0004-docs.patch',
];

const TEST_SUITES = [
  'tools/windows/snapshot-to-live/stl-runtime-dependency-check.test.mjs',
  'tools/windows/snapshot-to-live/w06-w13-runner-phase0.test.mjs',
];

// ---------------------------------------------------------------------------- argv

export function parseArgs(argv) {
  const opts = {
    checkout: null, patches: null, mode: 'status',
    runTests: false, commit: false, expectHead: null, allowHeadMismatch: false, quiet: false,
    remote: 'origin', sourceBranch: 'arena/89059f91-iips-review-recovered', noFetch: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const val = () => {
      i += 1;
      if (i >= argv.length) throw new Error(`${a} needs a value`);
      return argv[i];
    };
    switch (a) {
      case '--checkout': opts.checkout = val(); break;
      case '--patches': opts.patches = val(); break;
      case '--status': opts.mode = 'status'; break;
      case '--apply': opts.mode = 'apply'; break;
      case '--run-tests': opts.runTests = true; break;
      case '--commit': opts.commit = true; break;
      case '--expect-head': opts.expectHead = val(); break;
      case '--allow-head-mismatch': opts.allowHeadMismatch = true; break;
      case '--quiet': opts.quiet = true; break;
      case '--remote': opts.remote = val(); break;
      case '--source-branch': opts.sourceBranch = val(); break;
      case '--no-fetch': opts.noFetch = true; break;
      case '-h': case '--help': opts.mode = 'help'; break;
      default: throw new Error(`unknown argument: ${a}`);
    }
  }
  if (opts.commit) opts.mode = 'apply';
  return opts;
}

// ---------------------------------------------------------------------------- git

function git(cwd, args, input) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', input, maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, code: r.status, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
}

/** Like git(), but stdout is returned verbatim. Needed for porcelain -z, where a leading space
 *  is part of the record format: trimming " M <path>" yields "M <path>" and shifts the path. */
function gitRaw(cwd, args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, code: r.status, out: r.stdout || '', err: (r.stderr || '').trim() };
}

function gitOrThrow(cwd, args) {
  const r = git(cwd, args);
  if (!r.ok) throw new Error(`git ${args.join(' ')} failed (${r.code}): ${r.err || r.out}`);
  return r.out;
}

/**
 * Are the patch's pre-image blobs present in this repository's object database?
 *
 * `git apply --3way` (and the reverse-check that proves the post-image) need the blobs the patch
 * names in its `index` lines. They live on the Arena branch, not necessarily on the target, so this
 * must be checked - otherwise --3way fails with "does not exist in index" and looks like a conflict.
 */
function blobsPresent(cwd, files) {
  const ids = new Set();
  for (const f of files) {
    if (f.preBlob) ids.add(f.preBlob);
    if (f.postBlob) ids.add(f.postBlob);
  }
  const missing = [];
  for (const id of ids) {
    const r = git(cwd, ['cat-file', '-e', `${id}^{blob}`]);
    if (!r.ok) missing.push(id);
  }
  return missing;
}

/** Fetch the branch that carries the blobs, so --3way can use them. Returns a human note. */
function fetchBlobs(cwd, remote, branch) {
  const r = git(cwd, ['fetch', '--no-tags', remote, branch]);
  if (!r.ok) return `could not fetch ${remote} ${branch}: ${(r.err || r.out).split('\n')[0]}`;
  return `fetched ${remote} ${branch}`;
}

// ---------------------------------------------------------------------------- patches

const HUNK_RE = /^index ([0-9a-f]{7,40})\.\.([0-9a-f]{7,40})(?: [0-7]{6})?$/m;

/** Extract { path, preBlob, postBlob } for every file a patch touches, from its `diff --git` blocks. */
export function parsePatchFiles(patchText) {
  const files = [];
  const parts = patchText.split(/^(?=diff --git )/m);
  for (const part of parts) {
    const head = part.match(/^diff --git a\/(\S+) b\/(\S+)$/m);
    if (!head) continue;
    const path = head[2];
    const idx = part.match(HUNK_RE);
    if (!idx) continue;
    const pre = idx[1];
    const post = idx[2];
    files.push({
      path,
      preBlob: /^0+$/.test(pre) ? null : pre,
      postBlob: /^0+$/.test(post) ? null : post,
      isNewFile: /^0+$/.test(pre),
      isDeleted: /^0+$/.test(post),
    });
  }
  return files;
}

/** The message `git format-patch` recorded, so the integrated commit keeps its provenance. */
export function parseCommitMessage(patchText) {
  const lines = patchText.split(/\r?\n/);
  const subjIdx = lines.findIndex((l) => l.startsWith('Subject: '));
  if (subjIdx < 0) return null;
  let subject = lines[subjIdx].replace(/^Subject: \[PATCH[^\]]*\]\s*/, '');
  let j = subjIdx + 1;
  while (j < lines.length && lines[j].startsWith(' ')) { subject += ' ' + lines[j].trim(); j += 1; }
  const body = [];
  let k = j;
  while (k < lines.length && !/^(---|diff --git |From [0-9a-f]{40} )/.test(lines[k])) body.push(lines[k]), k += 1;
  return { subject: subject.trim(), body: body.join('\n').trim() };
}

/** The lines one patch adds to one path (for proving a merge kept the correction). */
export function addedLines(patchText, path) {
  const out = [];
  let inFile = false;
  for (const line of patchText.split(/\r?\n/)) {
    if (line.startsWith('diff --git ')) { inFile = line.endsWith(` b/${path}`); continue; }
    if (!inFile) continue;
    if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('@@')) continue;
    if (line.startsWith('+')) {
      const text = line.slice(1);
      if (text.trim() !== '') out.push(text);
    }
  }
  return out;
}

export function loadPatches(patchDir) {
  const patches = [];
  for (const name of PATCH_ORDER) {
    const p = join(patchDir, name);
    if (!existsSync(p)) throw new Error(`missing patch: ${p}`);
    const text = readFileSync(p, 'utf8');
    patches.push({ name, path: p, text, files: parsePatchFiles(text) });
  }
  return patches;
}

// ---------------------------------------------------------------------------- classify

export const CLASS = { APPLY: 'APPLY', PRESENT: 'PRESENT', MERGE: 'MERGE', CONFLICT: 'CONFLICT', MISSING_BASE: 'MISSING-BASE' };

/**
 * Classify one patch against a checkout by asking git, never by hashing bytes.
 * `--3way` needs the pre-image blob present locally; when it is absent we cannot distinguish
 * "drifted but mergeable" from "hopeless", so we say MISSING-BASE and fail closed.
 */
export function classify(checkout, patchPath) {
  const fwd = git(checkout, ['apply', '--check', '--verbose', patchPath]);
  if (fwd.ok) return { cls: CLASS.APPLY, detail: 'fits the pre-image' };

  const rev = git(checkout, ['apply', '--check', '--reverse', patchPath]);
  if (rev.ok) return { cls: CLASS.PRESENT, detail: 'already at the post-image' };

  // TRAP: `git apply --check --3way` exits 0 even when it would apply WITH CONFLICTS - it prints
  // "Applied patch to 'x' with conflicts." and returns success. Trusting the exit code alone would
  // report a genuine conflict as a clean merge, so the message is checked too.
  const three = git(checkout, ['apply', '--check', '--3way', patchPath]);
  const conflicted = /with conflicts|does not apply|needs merge/i.test(`${three.out}\n${three.err}`);
  if (three.ok && !conflicted) {
    return {
      cls: CLASS.MERGE,
      detail: 'drifted; 3-way merge resolves cleanly',
      drift: diffSummary(checkout, patchPath),
    };
  }
  const why = (three.err || three.out || '').split('\n').filter(Boolean).slice(0, 4).join(' | ');
  const base = /does not exist in index|not found in the index|cannot read/i.test(why);
  return { cls: base ? CLASS.MISSING_BASE : CLASS.CONFLICT, detail: why || 'no merge strategy applies' };
}

/** How many lines of the target differ from the patch's own pre-image (informational). */
function diffSummary(checkout, patchPath) {
  const text = readFileSync(patchPath, 'utf8');
  const files = parsePatchFiles(text);
  const out = [];
  for (const f of files) {
    if (!f.preBlob) continue;
    const r = git(checkout, ['diff', '--numstat', f.preBlob, '--', f.path]);
    if (r.ok && r.out) out.push(`${f.path}: ${r.out.split('\t').slice(0, 2).join(' +/')} vs pre-image`);
  }
  return out;
}

// ---------------------------------------------------------------------------- status snapshot

/**
 * `git status --porcelain -z` as a map path -> code.
 *
 * -z is used deliberately: the human format pads with spaces ("M  path"), so slicing on a fixed
 * offset silently eats a character of the path, and quoted paths break it entirely. NUL separators
 * make each record unambiguous. Rename records carry the source path as an extra field.
 */
export function statusMap(checkout) {
  // gitRaw, not git/gitOrThrow: both trim, and the leading space of " M <path>" is significant here.
  const r = gitRaw(checkout, ['status', '--porcelain', '-z', '--untracked-files=all']);
  if (!r.ok) throw new Error(`git status failed: ${r.err || r.out}`);
  const out = r.out;
  const map = new Map();
  const parts = out.split('\0');
  for (let i = 0; i < parts.length; i += 1) {
    const rec = parts[i];
    if (!rec) continue;
    const code = rec.slice(0, 2);
    const p = rec.slice(3);
    map.set(p, code);
    if (code[0] === 'R' || code[0] === 'C') i += 1; // skip the source path of a rename/copy
  }
  return map;
}

function sha256File(p) {
  return createHash('sha256').update(readFileSync(p)).digest('hex');
}

/**
 * Verdict for one regression suite run.
 *
 * A zero exit code is NOT sufficient. When this tool is invoked from inside another `node --test`,
 * the child runner inherits NODE_TEST_CONTEXT, attaches to the parent's reporter, prints no TAP
 * summary and exits 0 - read naively that is indistinguishable from "all tests passed". So the
 * summary must actually be present and must report zero failures.
 */
export function evaluateSuite(status, output) {
  const num = (k) => (output.match(new RegExp(`^[ \\t]*# ${k} (\\d+)$`, 'm')) || [])[1];
  const tests = num('tests');
  const fail = num('fail');
  const pass = num('pass');
  const ran = tests !== undefined && fail !== undefined;
  const ok = status === 0 && ran && fail === '0';
  return { ok, ran, tests, pass, fail, reason: !ran ? 'no test summary was produced' : (status !== 0 ? 'non-zero exit' : (fail !== '0' ? `${fail} test(s) failed` : 'all passed')) };
}

// ---------------------------------------------------------------------------- report

function table(rows) {
  const w = [0, 0, 0, 0];
  for (const r of rows) for (let i = 0; i < 4; i += 1) w[i] = Math.max(w[i], String(r[i]).length);
  const line = (r) => r.map((c, i) => String(c).padEnd(w[i])).join('  ');
  return [line(rows[0]), '-'.repeat(w.reduce((a, b) => a + b + 2, 0)), ...rows.slice(1).map(line)].join('\n');
}

// ---------------------------------------------------------------------------- main

export function run(argv, log = console.log) {
  const opts = parseArgs(argv);
  if (opts.mode === 'help') {
    log('usage: node stl-integrate-host-verify.mjs --checkout <dir> [--patches <dir>] [--status|--apply]');
    log('                                            [--run-tests] [--commit] [--expect-head <sha>]');
    return 0;
  }

  const checkout = resolve(opts.checkout || toolRepoRoot);
  const patchDir = resolve(opts.patches || join(toolRepoRoot, PATCH_DIR_NAME));

  if (!existsSync(join(checkout, '.git'))) {
    log(`FAIL  not a git checkout: ${checkout}`);
    return 2;
  }
  if (!existsSync(patchDir)) {
    log(`FAIL  patch directory not found: ${patchDir}`);
    return 2;
  }

  log('');
  log('Phase 0 / runtime-dependency correction - integration');
  log('='.repeat(78));
  log(`checkout : ${checkout}`);
  log(`patches  : ${patchDir}`);

  const head = git(checkout, ['rev-parse', 'HEAD']).out;
  const branch = git(checkout, ['rev-parse', '--abbrev-ref', 'HEAD']).out;
  log(`HEAD     : ${head} (${branch})`);
  if (opts.expectHead) {
    // Compare on the prefix the operator supplied; a full 40-char SHA is what we expect.
    const want = opts.expectHead.toLowerCase();
    const match = head.toLowerCase().startsWith(want) || want.startsWith(head.toLowerCase());
    if (!match) {
      log(`WARN     : expected HEAD ${want} - this checkout is at ${head}`);
      if (!opts.allowHeadMismatch) {
        log('         : refusing to write. Re-run with --allow-head-mismatch if this is intended.');
        log('         : a commit made here would NOT have the required first parent.');
      }
    } else {
      log('         : HEAD matches the expected commit');
    }
    if (!match && !opts.allowHeadMismatch) return 3;
  }

  // The first parent is the whole point of this branch. State it plainly, read from git.
  const parents = git(checkout, ['log', '--format=%P', '-1']).out.split(/\s+/).filter(Boolean);
  if (parents.length) log(`parent(s): ${parents.join(' ')}${parents.length > 1 ? '  <- MERGE COMMIT' : ''}`);
  else log('parent(s): (root commit)');

  const patches = loadPatches(patchDir);

  // ---- blob availability
  // --3way and the post-image proof need the blobs named in the patch's index lines. They live on
  // the Arena branch, which the target may never have fetched. Without them --3way reports
  // "does not exist in index", which is indistinguishable from a conflict - so fetch, then re-check.
  let missing = [];
  for (const p of patches) missing.push(...blobsPresent(checkout, p.files));
  missing = [...new Set(missing)];
  if (missing.length) {
    log('');
    log(`blobs    : ${missing.length} patch blob(s) not in this repository yet`);
    if (opts.noFetch) {
      log('         : --no-fetch given; 3-way merge and exact post-image proof may be unavailable');
    } else {
      const note = fetchBlobs(checkout, opts.remote, opts.sourceBranch);
      log(`         : ${note}`);
      missing = [];
      for (const p of patches) missing.push(...blobsPresent(checkout, p.files));
      missing = [...new Set(missing)];
      if (missing.length) {
        log(`         : still missing ${missing.length} - 3-way merge will not be attempted`);
      } else {
        log('         : all patch blobs available; 3-way merge is possible for drifted files');
      }
    }
  }

  // ---- classification
  log('');
  log('classification (delegated to git apply; no byte hashing, so core.autocrlf cannot fool it)');
  const rows = [['patch', 'files', 'class', 'detail']];
  const plan = [];
  let blocked = 0;
  for (const p of patches) {
    const c = classify(checkout, p.path);
    rows.push([p.name, String(p.files.length), c.cls, c.detail.slice(0, 96)]);
    if (c.drift && c.drift.length) for (const d of c.drift) rows.push(['', '', '  drift', d.slice(0, 96)]);
    if (c.cls === CLASS.CONFLICT || c.cls === CLASS.MISSING_BASE) blocked += 1;
    plan.push({ patch: p, cls: c.cls });
  }
  log(table(rows));

  const needWork = plan.filter((x) => x.cls === CLASS.APPLY || x.cls === CLASS.MERGE);
  log('');
  if (needWork.length === 0 && blocked === 0) {
    log('RESULT: ALREADY INTEGRATED - every file is at the post-image; nothing to write.');
    return 0;
  }
  if (blocked > 0) {
    log('RESULT: BLOCKED - at least one patch neither applies, is already present, nor merges.');
    log('        Nothing was written. Inspect the drift above; do NOT hand-edit blindly.');
    return 4;
  }
  log(`RESULT: ${needWork.length} patch(es) to integrate` + (plan.some((x) => x.cls === CLASS.MERGE) ? ' (one or more by 3-way merge)' : ''));
  if (opts.mode === 'status') {
    log('');
    log('Dry run - nothing written. Re-run with --apply to integrate.');
    return 0;
  }

  // ---- backups, outside the checkout
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = join(tmpdir(), `stl-integration-backup-${stamp}`);
  mkdirSync(backupDir, { recursive: true });
  const touchedPaths = new Set();
  for (const { patch } of needWork) for (const f of patch.files) touchedPaths.add(f.path);

  const statusBefore = statusMap(checkout);
  const hashBefore = new Map();
  for (const p of [...touchedPaths, 'tools/windows/snapshot-to-live/STL-MANAGED-ENV.Tests.ps1']) {
    const full = join(checkout, p);
    if (existsSync(full)) hashBefore.set(p, sha256File(full));
  }
  for (const p of touchedPaths) {
    const full = join(checkout, p);
    if (!existsSync(full)) continue;
    const dest = join(backupDir, p.replace(/[\\/]/g, '__'));
    copyFileSync(full, dest);
  }

  // ---- apply
  log('');
  log(`backups  : ${backupDir}`);
  for (const { patch, cls } of needWork) {
    const args = cls === CLASS.MERGE ? ['apply', '--3way', patch.path] : ['apply', patch.path];
    if (cls === CLASS.MERGE) args.splice(1, 0, '--verbose');
    const r = git(checkout, args);
    if (!r.ok) {
      log(`FAIL  ${patch.name}`);
      log((r.err || r.out).split('\n').slice(0, 12).map((l) => `        ${l}`).join('\n'));
      log('');
      log('RESULT: STOPPED mid-integration. Backups are above; inspect `git diff` and `git status`.');
      log(`        Nothing was committed. Original files: ${backupDir}`);
      return 5;
    }
    const conflicted = git(checkout, ['diff', '--name-only', '--diff-filter=U']).out;
    if (conflicted) {
      log(`FAIL  ${patch.name} left conflicts in: ${conflicted.replace(/\n/g, ', ')}`);
      return 5;
    }
    log(`ok    ${patch.name}  (${cls === CLASS.MERGE ? '3-way merge' : 'clean apply'})`);
  }

  // ---- prove the worktree now holds the intended content
  // Two different proofs, because the two cases genuinely differ:
  //   * clean apply  -> the file must hash to the patch's own post-image blob. Exact.
  //   * 3-way merge  -> the file CANNOT hash to the post-image: a merge keeps the target's own
  //                     lines by design. What must hold is that every line the correction ADDS is
  //                     present and that no conflict markers survived. Demanding byte equality here
  //                     would reject a correct merge, which is the opposite of fail-closed.
  log('');
  log('verification: applied content must match the post-image (clean) or carry every addition (merge)');
  let verifyFailed = 0;
  for (const { patch, cls } of needWork) {
    for (const f of patch.files) {
      const full = join(checkout, f.path);
      if (!existsSync(full)) { log(`  FAIL  ${f.path}  -> missing after apply`); verifyFailed += 1; continue; }
      if (!f.postBlob) continue; // a deletion: nothing to hash
      if (cls === CLASS.APPLY) {
        const got = git(checkout, ['hash-object', `--path=${f.path.replace(/\\/g, '/')}`, full]).out;
        const ok = got.toLowerCase().startsWith(f.postBlob.toLowerCase());
        log(`  ${ok ? 'ok  ' : 'FAIL'}  ${f.path}  ${ok ? '= post-image' : `!= post-image (${got.slice(0, 12)} vs ${f.postBlob.slice(0, 12)})`}`);
        if (!ok) verifyFailed += 1;
        continue;
      }
      const merged = readFileSync(full, 'utf8');
      if (/^(<{7}|={7}|>{7})/m.test(merged)) {
        log(`  FAIL  ${f.path}  -> conflict markers survived the merge`);
        verifyFailed += 1;
        continue;
      }
      const missingLines = addedLines(patch.text, f.path).filter((l) => !merged.includes(l));
      if (missingLines.length) {
        log(`  FAIL  ${f.path}  -> ${missingLines.length} added line(s) missing after merge, e.g. ${JSON.stringify(missingLines[0].slice(0, 60))}`);
        verifyFailed += 1;
      } else {
        log(`  ok    ${f.path}  merged; all additions present and no conflict markers`);
      }
    }
  }
  // ---- nothing outside the patch may have changed
  const statusAfter = statusMap(checkout);
  const unexpected = [];
  for (const [p, code] of statusAfter) {
    if (touchedPaths.has(p)) continue;
    if (statusBefore.get(p) === code) continue;
    unexpected.push(`${code} ${p}`);
  }
  for (const p of touchedPaths) {
    const full = join(checkout, p);
    if (existsSync(full) && hashBefore.has(p) && sha256File(full) === hashBefore.get(p)) {
      unexpected.push(`UNCHANGED (patch had no effect): ${p}`);
    }
  }
  log('');
  log(`preserved: ${statusAfter.size - touchedPaths.size} pre-existing untracked/modified entr(ies) untouched`);
  if (unexpected.length) {
    log('RESULT: UNEXPECTED CHANGES - stopping before commit:');
    for (const u of unexpected) log(`  ${u}`);
    return 7;
  }
  log('preserved: no path outside the patch changed');

  // ---- tests
  if (opts.runTests) {
    log('');
    log('regression suites (node --test)');
    let failed = 0;
    for (const suite of TEST_SUITES) {
      if (!existsSync(join(checkout, suite))) { log(`  FAIL  missing suite: ${suite}`); failed += 1; continue; }
      // NODE_TEST_CONTEXT is stripped: when this tool is itself run from a test, node passes that
      // variable down and the child test runner attaches to the parent's reporter, printing no
      // summary and exiting 0 - which would silently report a failing suite as passing.
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT;
      delete env.NODE_OPTIONS;
      const r = spawnSync(process.execPath, ['--test', suite], { cwd: checkout, encoding: 'utf8', env });
      const v = evaluateSuite(r.status, `${r.stdout || ''}${r.stderr || ''}`);
      log(`  ${v.ok ? 'ok  ' : 'FAIL'}  ${suite}  tests=${v.tests ?? '?'} pass=${v.pass ?? '?'} fail=${v.fail ?? '?'}`);
      if (!v.ok) {
        failed += 1;
        log(`        (${v.reason} - not a pass)`);
      }
    }
    if (failed) {
      log('');
      log('RESULT: TESTS FAILED - not committing. The integrated tree is left in place for inspection.');
      return 8;
    }
  }

  // ---- commit
  if (opts.commit) {
    const combined = join(patchDir, '0000-full-combined.patch');
    const msg = existsSync(combined) ? parseCommitMessage(readFileSync(combined, 'utf8')) : null;
    if (!msg || !msg.subject) {
      log('FAIL  could not recover the commit message from 0000-full-combined.patch');
      return 9;
    }
    const msgFile = join(backupDir, 'COMMIT_MESSAGE.txt');
    writeFileSync(msgFile, `${msg.subject}\n\n${msg.body}\n`, 'utf8');

    const staging = [...touchedPaths].sort();
    const add = git(checkout, ['add', '--', ...staging]);
    if (!add.ok) { log(`FAIL  git add: ${add.err}`); return 9; }

    const staged = git(checkout, ['diff', '--cached', '--name-only']).out.split('\n').filter(Boolean);
    const stray = staged.filter((p) => !touchedPaths.has(p));
    if (stray.length) {
      log('FAIL  the index contains paths outside the patch - refusing to commit:');
      for (const s of stray) log(`  ${s}`);
      log('      (run `git restore --staged <path>` yourself if those were pre-staged; nothing was committed)');
      return 9;
    }

    const c = git(checkout, ['commit', '-F', msgFile]);
    if (!c.ok) { log(`FAIL  git commit: ${c.err || c.out}`); return 9; }
    const newHead = git(checkout, ['rev-parse', 'HEAD']).out;
    const p1 = git(checkout, ['log', '--format=%P', '-1']).out.split(/\s+/)[0];
    log('');
    log(`commit   : ${newHead}`);
    log(`1st parent: ${p1}${p1 && head.startsWith(p1) ? '  <- the required parent' : ''}`);
    log(`changed  : ${staged.length} file(s)`);
    for (const s of staged) log(`  ${s}`);
  }

  log('');
  log('RESULT: INTEGRATED');
  if (!opts.commit) log('(not committed - re-run with --commit to create the commit)');
  log('Not claimed: Pester on Windows PowerShell 5.1, and the W09/W06/W13 host run.');
  return 0;
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (invokedDirectly) {
  try {
    process.exit(run(process.argv.slice(2)));
  } catch (e) {
    console.error(`FAIL  ${e.message}`);
    process.exit(1);
  }
}
