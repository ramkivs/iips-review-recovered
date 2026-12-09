#!/usr/bin/env node
/**
 * `iips-platform` CI — test summary and known-failure accounting.
 *
 * WHY THIS EXISTS. `node --test` exits non-zero when any test fails, which is correct but useless in a
 * repository where one failure is a **pre-existing defect that cannot pass in CI at all**. Silencing
 * the command would hide *every* future failure with it. This script therefore parses the TAP summary
 * and enforces three separate facts:
 *
 *   1. the total/pass counts meet the recorded floor, so removed tests are caught;
 *   2. every failure is matched to an entry in the selected `--suite` group of `KNOWN_FAILURES`;
 *   3. any failure NOT in that list fails the run.
 *
 * KNOWN FAILURES ARE NEVER CONVERTED INTO PASSES. They are printed in their own section, counted
 * separately, and the run reports them as `known-failing` — not as green. If a known failure starts
 * passing, that is reported as `UNEXPECTEDLY FIXED` and is **not** a failure (an improvement must not
 * turn the build red), but it demands the entry be removed.
 *
 * USAGE
 *   node .ci/check-iips-test-summary.mjs <tap-file> --suite <name> --floor-tests <n> --floor-pass <n>
 *
 * `--suite` selects which group of known failures applies. Without it, NO failure is known, so any
 * failure fails the run — the safe default. This matters: the one known failure lives in the
 * investment suite, and running the regression suite with the investment allowance loaded would print
 * a misleading "known failure appears fixed" note on every green regression run.
 *
 * Exit codes: 0 = no unknown failure and floors met. 1 = unknown failure or floor not met. 2 = bad input.
 */
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const file = args[0];
if (file === undefined || file.startsWith('--')) {
  console.error('usage: check-iips-test-summary.mjs <tap-file> --floor-tests <n> --floor-pass <n>');
  process.exit(2);
}
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 || args[i + 1] === undefined ? null : Number(args[i + 1]);
};
const str = (name) => {
  const i = args.indexOf(name);
  return i === -1 || args[i + 1] === undefined ? null : args[i + 1];
};
const suiteName = str('--suite');
const floorTests = flag('--floor-tests');
const floorPass = flag('--floor-pass');

let text;
try {
  text = readFileSync(file, 'utf8');
} catch (error) {
  console.error(`cannot read TAP output '${file}': ${error.message}`);
  process.exit(2);
}

/**
 * Known failures — every one is a **pre-existing defect**, not a tolerated new one. Removing an entry
 * must be justified by the defect actually being fixed. The `reason` is printed on every run so the
 * exception never becomes invisible.
 *
 * MEASURED at `main` @ `7a445763ecfb2fbbab54adfea16079198dd19aee` (`npm run test:iid`):
 *   tests 2005 · pass 2003 · fail 1
 * The single failure is `s4R3CandidateBuild`, which compares generated JSON containing the
 * **absolute checkout path** against a fixture recorded at `/home/user/iips-review-recovered`.
 * It therefore fails on any other checkout location, including every GitHub runner, and can never be
 * green in CI. It is a genuine defect in that test, out of scope here, and reported as known-failing.
 */
const KNOWN_FAILURES = Object.freeze({
  investment: Object.freeze([
    Object.freeze({
      name: 'S4-R3 candidate build',
      reason:
        'compares generated JSON embedding the absolute checkout path against a fixture recorded at /home/user/iips-review-recovered; fails at any other path, so it cannot pass on a runner',
    }),
  ]),
  regression: Object.freeze([]),
});

const active = KNOWN_FAILURES[suiteName ?? ''] ?? [];
if (suiteName !== null && KNOWN_FAILURES[suiteName] === undefined) {
  console.error(`unknown --suite '${suiteName}'; known groups: ${Object.keys(KNOWN_FAILURES).join(', ')}`);
  process.exit(2);
}

const num = (label) => {
  const m = new RegExp(`^# ${label} (\\d+)$`, 'm').exec(text);
  return m === null ? null : Number(m[1]);
};

const tests = num('tests');
const pass = num('pass');
const fail = num('fail');
const skipped = num('skipped');
const cancelled = num('cancelled');

if (tests === null || pass === null || fail === null) {
  console.error('TAP output has no recognisable summary (# tests / # pass / # fail).');
  console.error('First 20 lines:');
  console.error(text.split('\n').slice(0, 20).join('\n'));
  process.exit(2);
}

// A failing *suite* appears as `not ok N - <name>` at column 0. Nested `    not ok` lines are the
// individual failing tests and carry the same names; only the outermost line is the suite boundary.
const failingSuites = [...text.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1].trim());

const known = [];
const unknown = [];
for (const name of failingSuites) {
  const hit = active.find((k) => name.includes(k.name));
  if (hit === undefined) unknown.push(name);
  else known.push({ name, hit });
}

console.log('iips-platform — test summary');
console.log(`  tests     : ${tests}`);
console.log(`  pass      : ${pass}`);
console.log(`  fail      : ${fail}`);
console.log(`  skipped   : ${skipped ?? 0}`);
console.log(`  cancelled : ${cancelled ?? 0}`);
console.log(`  failing suites reported : ${failingSuites.length}`);
console.log(`  suite group             : ${suiteName ?? '(none — every failure is fatal)'}`);
console.log(`  matched known failures  : ${known.length}`);
console.log(`  UNKNOWN failures        : ${unknown.length}`);

if (known.length > 0) {
  console.log('\n  KNOWN FAILURES (pre-existing; reported, NOT counted as passing):');
  for (const { name, hit } of known) {
    console.log(`  x ${name}`);
    console.log(`      reason: ${hit.reason}`);
  }
}

if (known.length < active.length) {
  const matched = new Set(known.map((k) => k.hit));
  console.log('\n  NOTE — known failures no longer observed (appear FIXED):');
  for (const k of active) if (!matched.has(k)) console.log(`  ~ ${k.name}`);
  console.log('         Not a failure. Remove the entry when the defect is fixed.');
}

let bad = false;

if (unknown.length > 0) {
  bad = true;
  console.error(`\nFAIL — ${unknown.length} failing suite(s) are NOT in the known-failure list:`);
  for (const n of unknown) console.error(`  x ${n}`);
}

if (floorTests !== null && tests < floorTests) {
  bad = true;
  console.error(`\nFAIL — only ${tests} tests executed; the recorded floor is ${floorTests}.`);
  console.error('         Tests were removed or a file stopped being collected.');
}
if (floorPass !== null && pass < floorPass) {
  bad = true;
  console.error(`\nFAIL — only ${pass} passing; the recorded floor is ${floorPass}.`);
}

if (bad) process.exit(1);

console.log(
  `\nPASS — ${pass} passing, ${known.length} known failure(s) reported separately, 0 unknown failures.`,
);
