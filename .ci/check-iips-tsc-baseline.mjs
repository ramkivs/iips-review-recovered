#!/usr/bin/env node
/**
 * `iips-platform` CI — TypeScript baseline comparison.
 *
 * WHY THIS EXISTS. `tsc --noEmit` is not clean on every tree, and asserting "0 errors" would make CI
 * red for a defect that predates the change under test. Asserting a bare *count* would be worse: if a
 * pre-existing diagnostic is later fixed, the count drops and a naive equality check fails on an
 * improvement. The rule this file implements is therefore:
 *
 *   FAIL on added diagnostics. Never FAIL because a baseline diagnostic disappeared.
 *
 * A diagnostic is identified by its **stable code + file + message**, never by line/column: a line
 * number moves whenever an unrelated edit shifts the file, and treating that as a new diagnostic would
 * make this check unusable. `TS2552` in `UtilitiesScoreEngineV3.ts` is the same defect at line 56 or
 * 156.
 *
 * THE BASELINE IS MEASURED, NOT ASSUMED. `BASELINE` below was captured by running `tsc --noEmit` on
 * `main` @ `cbbdd8d9c4b7a0f6ae5b143c476b5b2118ad60c1` (0 errors; refreshed from PR #727 @ `7a445763`).
 * It is deliberately an explicit list: an empty list means "clean", and if this repo's `main` later
 * carries a known diagnostic, it is added here with its reason, visibly.
 *
 * USAGE
 *   node .ci/check-iips-tsc-baseline.mjs            # compare against BASELINE
 *   node .ci/check-iips-tsc-baseline.mjs --print    # print current diagnostics grouped, then compare
 *
 * Exit codes: 0 = no new diagnostics. 1 = new diagnostics (listed). 2 = could not run.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const platform = resolve(root, 'iips-platform');

/**
 * Known-baseline diagnostics. Each entry is a defect that exists on the base commit and is **out of
 * scope** for the change under test. Matching is on `code` + `file` + `message`; line/column are
 * compared only for reporting.
 *
 * MEASURED at `main` @ `cbbdd8d9c4b7a0f6ae5b143c476b5b2118ad60c1`: `tsc --noEmit` reports **0**
 * errors, so this list is empty. It is retained as an explicit structure rather than deleted so that
 * adding a future exemption is a reviewed, visible edit instead of a loosened assertion.
 *
 * @type {ReadonlyArray<{code: string, file: string, message: string, reason: string}>}
 */
const BASELINE = Object.freeze([]);

if (!existsSync(resolve(platform, 'node_modules'))) {
  console.error('iips-platform/node_modules is absent; run `npm ci` in iips-platform/ first.');
  process.exit(2);
}

const run = spawnSync(
  process.execPath,
  [resolve(platform, 'node_modules/typescript/bin/tsc'), '--noEmit', '--pretty', 'false'],
  { cwd: platform, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
);

if (run.error) {
  console.error(`could not execute tsc: ${run.error.message}`);
  process.exit(2);
}
if (run.status !== 0 && run.status !== 1 && run.status !== 2) {
  console.error(`tsc exited ${run.status}:\n${run.stderr}`);
  process.exit(2);
}
if (/\berror TS\d+: .*\n.*tsconfig|Cannot read file '.*tsconfig/.test(run.stderr ?? '')) {
  console.error(`tsc configuration failure:\n${run.stderr}`);
  process.exit(2);
}

/** `src/foo.ts(12,34): error TS2552: Cannot find name 'X'.` */
const LINE = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/;

const diagnostics = [];
for (const raw of (run.stdout ?? '').replace(/\r\n/g, '\n').split('\n')) {
  const line = raw.trim();
  if (line === '') continue;
  const m = LINE.exec(line);
  if (m === null) continue; // tsc also emits indented continuation lines; ignore non-header lines
  diagnostics.push({ file: m[1], line: Number(m[2]), col: Number(m[3]), code: m[4], message: m[5] });
}

// Fail closed when `tsc` exits non-zero without emitting any parsed file diagnostic (e.g. a
// compiler-option or tsconfig error such as `error TS5023:` printed to stdout without file coords).
if (run.status !== 0 && diagnostics.length === 0) {
  console.error(`tsc exited ${run.status} with 0 parsed file diagnostics:`);
  if ((run.stdout ?? '').trim() !== '') console.error(run.stdout.trim());
  if ((run.stderr ?? '').trim() !== '') console.error(run.stderr.trim());
  process.exit(2);
}

const key = (d) => `${d.code}\u0000${d.file}\u0000${d.message}`;
const baselineKeys = new Map(BASELINE.map((b) => [`${b.code}\u0000${b.file}\u0000${b.message}`, b]));
const seen = new Set();
const added = [];
const stillPresent = [];
for (const d of diagnostics) {
  seen.add(key(d));
  if (baselineKeys.has(key(d))) stillPresent.push(d);
  else added.push(d);
}
// A baseline entry that is no longer reported means the defect was fixed. That is good news, never a
// failure — reported for the operator's attention only.
const nowFixed = BASELINE.filter((b) => !seen.has(`${b.code}\u0000${b.file}\u0000${b.message}`));

const show = (d) => `  ${d.file}(${d.line},${d.col}): ${d.code}: ${d.message}`;

console.log('iips-platform — TypeScript diagnostic baseline');
console.log(`  base commit under test : ${process.env.GITHUB_SHA ?? '(local)'}`);
console.log(`  diagnostics reported   : ${diagnostics.length}`);
console.log(`  baseline entries       : ${BASELINE.length}`);
console.log(`  matched baseline       : ${stillPresent.length}`);
console.log(`  NEW diagnostics        : ${added.length}`);
console.log(`  baseline now resolved  : ${nowFixed.length}`);

if (process.argv.includes('--print')) {
  if (diagnostics.length > 0) {
    console.log('\n  all reported diagnostics:');
    for (const d of diagnostics) console.log(show(d));
  }
}

if (stillPresent.length > 0) {
  console.log('\n  known-baseline diagnostics (out of scope, NOT failing this run):');
  for (const d of stillPresent) console.log(show(d));
}

if (nowFixed.length > 0) {
  console.log('\n  NOTE — baseline entries no longer reported (the defect appears FIXED).');
  console.log('         This is not a failure. Remove the entry in the same change that fixes it.');
  for (const b of nowFixed) console.log(`  ${b.code}: ${b.file} — ${b.reason}`);
}

if (added.length > 0) {
  console.error(`\nFAIL — ${added.length} TypeScript diagnostic(s) are not in the known baseline:`);
  for (const d of added) console.error(show(d));
  console.error('\nA new diagnostic is a defect introduced by this change. Fix it, or add it to');
  console.error('`.ci/check-iips-tsc-baseline.mjs` BASELINE with a written reason and the base commit.');
  process.exit(1);
}

console.log('\nPASS — no TypeScript diagnostic outside the known baseline.');
