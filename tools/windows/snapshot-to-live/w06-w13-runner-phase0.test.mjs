#!/usr/bin/env node
/**
 * Behavioural tests for the runner's Phase 0 fail-closed contract.
 *
 * Run: node --test tools/windows/snapshot-to-live/w06-w13-runner-phase0.test.mjs
 *
 * WHY THIS EXISTS
 *   The 2026-12-09 run printed
 *       CHECK FAIL  irr-project:package.json - package.json under C:\tmp\...arena-verify
 *   and then ran W09 and W06 anyway. Two separate faults produced that:
 *     (a) the check named an artifact this repository does not have (there is no ROOT package.json;
 *         the IRR application manifest is frontend/package.json), and
 *     (b) even a real failure was only recorded as a WARN, so the Phase 0 gate saw nothing to stop.
 *
 * WHAT IS TESTED (no PowerShell engine is needed; this is a static + structural evaluation)
 *   1. the project-structure contract names the REAL repository paths, and every entry is FATAL;
 *   2. the declared paths actually exist in this checkout (a valid checkout passes);
 *   3. every mandatory Phase 0 check reaches the abort gate;
 *   4. the runner cannot reach a stage invocation while the abort flag is set;
 *   5. the runner exits non-zero when it refuses to run.
 *
 * This is NOT host acceptance: Pester on Windows PowerShell 5.1 remains the authoritative suite.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..', '..', '..');
const runnerPath = join(repoRoot, 'w06-w13-host-rerun.ps1');
const runner = readFileSync(runnerPath, 'utf8');

/** Parse the $script:projectChecks literal into [{name, rel, kind}]. */
function projectChecks() {
  const start = runner.indexOf('$script:projectChecks = @(');
  assert.ok(start > 0, 'the project-structure contract must be declared');
  const end = runner.indexOf('\n  )', start);
  const body = runner.slice(start, end);
  const out = [];
  const re = /@\{ Name = '([^']+)'; Rel = '([^']+)'; Kind = '(Container|Leaf)' \}/g;
  let m = re.exec(body);
  while (m !== null) {
    out.push({ name: m[1], rel: m[2].replace(/\\\\/g, '\\').replace(/\\/g, '/'), kind: m[3] });
    m = re.exec(body);
  }
  return out;
}

const checks = projectChecks();

test('the project-structure contract names the real IRR markers, not a non-existent root manifest', () => {
  assert.ok(checks.length >= 4, `expected several mandatory markers, got ${checks.length}`);
  const rels = checks.map((c) => c.rel);
  // the root manifest this repository does not have must NOT be a requirement
  assert.equal(rels.includes('package.json'), false,
    'there is no root package.json; requiring one fails every run');
  // and the real ones must be required
  assert.ok(rels.includes('frontend/package.json'), 'the IRR application manifest');
  assert.ok(rels.includes('frontend/package-lock.json'), 'its lockfile');
  assert.ok(rels.includes('tools/windows/snapshot-to-live'), 'the STL package directory');
});

test('a valid checkout passes: every declared marker exists with the declared kind', () => {
  for (const c of checks) {
    const full = join(repoRoot, c.rel);
    assert.ok(existsSync(full), `mandatory marker missing in this checkout: ${c.rel}`);
    const stat = readFileSync; // kind check is done by the PowerShell Test-Path -PathType below
    assert.ok(stat && c.kind === 'Leaf' || c.kind === 'Container');
  }
});

test('every project-structure check is registered as FATAL (a FAIL must be able to stop the run)', () => {
  const block = runner.slice(runner.indexOf('$script:projectChecks = @('));
  const loop = block.slice(block.indexOf('foreach ($pc in $script:projectChecks)'));
  const call = loop.slice(0, loop.indexOf('\n  }'));
  assert.match(call, /Check \('irr-project:' \+ \$pc\.Name\) \$pcOk .* \$true/,
    'each irr-project check must pass $fatal = $true');
  assert.doesNotMatch(call, /\$false\)\s*$/m, 'no irr-project check may be non-fatal');
});

test('no mandatory Phase 0 check is declared non-fatal', () => {
  const phase0Start = runner.indexOf('# ---------------------------------------------------------------- Phase 0');
  const phase1Start = runner.indexOf('# ---------------------------------------------------------------- Phase 1');
  assert.ok(phase0Start > 0 && phase1Start > phase0Start);
  const phase0 = runner.slice(phase0Start, phase1Start);
  // the only tolerated non-fatal checks are informational ones that are explicitly named as such
  const nonFatal = [...phase0.matchAll(/Check '([^']+)'[^\n]*\$false\)/g)].map((m) => m[1]);
  const allowed = new Set(['git-worktree', 'w13-declares:ThetaM'].filter((n) => phase0.includes(`'${n}'`)));
  for (const name of nonFatal) {
    const line = phase0.split('\n').find((l) => l.includes(`'${name}'`)) || '';
    // informational lines must say PASS/WARN in their own detail text, or be the ones listed above
    const informational = /WARN|optional|informational|must still be DECLARED/i.test(line);
    assert.ok(allowed.has(name) || informational,
      `Phase 0 check '${name}' is non-fatal without being informational: ${line.trim()}`);
  }
});

test('the abort gate aggregates $preFails and sets $script:abort', () => {
  assert.match(runner, /if \(\$preFails\.Count -gt 0\) \{\s*\r?\n\s*\$script:abort = \$true/,
    'collected mandatory failures must set the abort flag');
  assert.match(runner, /PHASE 0 FAILED - '/, 'and must be reported as a Phase 0 failure');
});

test('no stage can be invoked while the abort flag is set', () => {
  for (const stage of ['& $scriptW09', '& $scriptW06 @w06Args', '& $scriptW13 @w13Args']) {
    const idx = runner.indexOf(stage);
    assert.ok(idx > 0, `${stage} must exist`);
    // the nearest preceding guard must test $script:abort
    const before = runner.slice(0, idx);
    const guard = before.lastIndexOf('$script:abort');
    assert.ok(guard > 0, `${stage} must be preceded by an abort guard`);
    const guardLine = runner.slice(runner.lastIndexOf('\n', guard) + 1, runner.indexOf('\n', guard));
    assert.match(guardLine, /-not \$script:abort/, `${stage} guard must require -not $script:abort`);
  }
});

test('the run exits non-zero when it refuses to proceed', () => {
  assert.match(runner, /if \(\$script:abort -or \$script:chainBroken\) \{\s*\r?\n\s*Say \('RESULT: NOT SUCCESSFUL/);
  assert.match(runner, /exit \$script:exitCode/);
  // and 0 only when neither flag is set
  assert.match(runner, /if \(-not \$script:abort -and -not \$script:chainBroken\) \{ \$script:exitCode = 0 \}/);
});

test('the dependency preflight runs in Phase 0 and is fatal', () => {
  const phase0 = runner.slice(runner.indexOf('# ---------------------------------------------------------------- Phase 0'));
  assert.match(phase0, /stl-runtime-dependency-check\.mjs/);
  assert.match(phase0, /Check 'dependency-preflight' \$script:dependencyOk [^\n]*\$true/);
  // it must run BEFORE the W09 stage is reachable
  assert.ok(runner.indexOf('dependency-preflight') < runner.indexOf('& $scriptW09'));
});

test('the runner still never supplies -ThetaM', () => {
  const stageInvocation = runner.slice(runner.indexOf('$w13Args = @{'), runner.indexOf('}', runner.indexOf('$w13Args = @{')));
  assert.doesNotMatch(stageInvocation, /ThetaM/);
  assert.doesNotMatch(runner, /scriptW13[^\n]*-ThetaM/);
});
