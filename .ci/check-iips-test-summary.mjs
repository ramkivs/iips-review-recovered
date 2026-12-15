#!/usr/bin/env node
/**
 * `iips-platform` CI — test summary and known-failure accounting.
 *
 * Parses the `node --test` TAP summary and enforces:
 *   1. the total/pass counts meet the recorded floors, so removed tests or dropped globs are caught;
 *   2. every failure is matched to an entry in the selected `--suite` group of `KNOWN_FAILURES`;
 *   3. any failure NOT in that list, any cancelled test, or any non-zero `--exit-code` with zero
 *      matched known failures fails the run.
 *
 * KNOWN FAILURES ARE NEVER CONVERTED INTO PASSES. They are printed in their own section, counted
 * separately, and never silently masked. If a known failure starts passing, it is reported as a note
 * (an improvement does not turn the build red) so the entry can be removed.
 *
 * USAGE
 *   node .ci/check-iips-test-summary.mjs <tap-file> --suite <name> \
 *     --floor-tests <n> --floor-pass <n> [--exit-code <n>]
 *
 * `--suite` selects which group of known failures applies. Without it, NO failure is known, so any
 * failure fails the run — the safe default.
 *
 * Exit codes: 0 = no unknown failure and floors met. 1 = unknown failure or floor not met. 2 = bad input.
 */
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const file = args[0];
if (file === undefined || file.startsWith('--')) {
  console.error(
    'usage: check-iips-test-summary.mjs <tap-file> [--suite <name>] --floor-tests <n> --floor-pass <n> [--exit-code <n>]',
  );
  process.exit(2);
}
const str = (name) => {
  const i = args.indexOf(name);
  return i === -1 || args[i + 1] === undefined ? null : args[i + 1];
};
const intFlag = (name) => {
  const raw = str(name);
  if (raw === null) return null;
  if (!/^-?\d+$/.test(raw)) {
    console.error(`invalid integer for ${name}: '${raw}'`);
    process.exit(2);
  }
  return Number(raw);
};

const suiteName = str('--suite');
const floorTests = intFlag('--floor-tests');
const floorPass = intFlag('--floor-pass');
const runnerExitCode = intFlag('--exit-code');

let text;
try {
  text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
} catch (error) {
  console.error(`cannot read TAP output '${file}': ${error.message}`);
  process.exit(2);
}

/**
 * Known failures — every entry must be a **pre-existing defect**, not a tolerated new one.
 *
 * MEASURED on `main` @ `cbbdd8d9c4b7a0f6ae5b143c476b5b2118ad60c1` (refreshed from PR #727):
 *   unit (`npm run test:unit`)             :   40 tests ·   40 pass · 0 fail
 *   integration (`npm run test:integration`):  37 tests ·   37 pass · 0 fail
 *   investment (`npm run test:iid`)        : 2500 tests · 2499 pass · 0 fail · 1 skipped (no pwsh)
 *   regression (`npm run test:regression`) :  934 tests ·  934 pass · 0 fail (with full git history)
 *
 * Note: the sole known failure in PR #727 (`s4R3CandidateBuild`, which previously compared raw
 * absolute checkout paths) was fixed on `main` in commit `a44e260` (`normaliseRecordedPaths`), so
 * all four lists below are empty.
 */
const KNOWN_FAILURES = Object.freeze({
  unit: Object.freeze([]),
  integration: Object.freeze([]),
  investment: Object.freeze([]),
  regression: Object.freeze([]),
});

if (suiteName !== null && KNOWN_FAILURES[suiteName] === undefined) {
  console.error(`unknown --suite '${suiteName}'; known groups: ${Object.keys(KNOWN_FAILURES).join(', ')}`);
  process.exit(2);
}
const active = KNOWN_FAILURES[suiteName ?? ''] ?? [];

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

// A failing *top-level* test or suite appears as `not ok N - <name>` at column 0. Nested `    not ok`
// lines are the individual failing subtests; only the outermost line is the suite boundary.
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

if (fail > 0 && failingSuites.length === 0) {
  bad = true;
  console.error(`\nFAIL — TAP summary reports ${fail} failure(s), but no top-level 'not ok' line was matched.`);
}

if (active.length === 0 && fail > 0 && unknown.length === 0 && failingSuites.length > 0) {
  bad = true;
  console.error(`\nFAIL — ${fail} failure(s) recorded with an empty known-failure list.`);
}

if ((cancelled ?? 0) > 0) {
  bad = true;
  console.error(`\nFAIL — ${cancelled} test(s) were cancelled.`);
}

if (runnerExitCode !== null && runnerExitCode !== 0 && known.length === 0) {
  bad = true;
  console.error(`\nFAIL — test runner exited ${runnerExitCode} with 0 matched known failures.`);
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
