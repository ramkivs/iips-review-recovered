/**
 * Contract tests for `tools/windows/w12-a13-publish-evidence.mjs`.
 *
 * WHY A TEST ON A PUBLICATION SCRIPT
 *   This script is the only route by which the accepted W12 run becomes a sealed, published
 *   evidence package. Its refusals are the whole of its value: it must publish only the accepted
 *   labelled-partial run (63 of 65), only that run's own gate output, never a PASS attestation,
 *   never a Dhan provider identifier, never a local path, and never a second W12 index entry.
 *
 * SIMULATION BOUNDARY
 *   Synthetic report / gate / vector fixtures in an OS temp directory. NOT host evidence and NOT
 *   a W12 result — the fixtures merely satisfy the same face-fact shape the script verifies.
 *
 * @vitest-environment node
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPOSITORY_ROOT = path.resolve(HERE, '../../..');
const SCRIPT_PATH = path.join(REPOSITORY_ROOT, 'tools/windows/w12-a13-publish-evidence.mjs');
const PS1_PATH = path.join(REPOSITORY_ROOT, 'tools/windows/market-open-2026-12-13/47-W12-A13-PUBLISH-EVIDENCE.ps1');

const SCRIPT = readFileSync(SCRIPT_PATH, 'utf8');
const CODE = SCRIPT.replace(/\/\*[\s\S]*?\*\//g, '')
  .split('\n')
  .filter((line) => !/^\s*(\/\/|\*)/.test(line))
  .join('\n');

const sha256 = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');

/** A synthetic 63/65 labelled-partial report — shaped like the accepted run, NOT it. */
function syntheticReport(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const positions = [];
  for (let i = 0; i < 65; i += 1) {
    const valued = i < 63;
    positions.push({
      rowId: `g2:${i}`,
      securityId: `ISIN:INE0000000${String(i).padStart(2, '0')}:EQ`,
      status: valued ? 'VALUED' : 'OBSERVATION_UNREADABLE',
      observedMarketValue: valued ? 100 : null,
      currency: valued ? 'INR' : null,
      observation: valued
        ? { freshnessVerdict: 'GOOD', ltp: 50, securityId: `ISIN:INE0000000${String(i).padStart(2, '0')}:EQ` }
        : null,
      readError: valued ? null : { code: 'RATE_LIMITED', message: 'synthetic fixture' },
    });
  }
  return {
    schema: 'iips.w13.position-valuation/v1',
    capture: {
      portfolioId: 'DHAN_PORTFOLIO',
      revision: 5,
      provenanceDigest: 'b381ad2ac919e4fe737e34da8649f18321397d3b01abc228fd281bc43d2a210c',
      capturedAt: '2026-12-03T10:53:25.230Z',
    },
    evaluatedAt: '2026-12-14T05:28:46.429Z',
    positions,
    totals: {
      positions: 65,
      active: 65,
      inactive: 0,
      valued: 63,
      unvaluedActive: 2,
      identityUnresolved: 0,
      observedMarketValueTotal: 6300,
      storedActiveMarketValue: 479438.1,
      storedActiveWeightPct: 100,
      observedCoverageOfStored: 1.31,
      observedTotalIsPartial: true,
    },
    openMethodologyDecisions: [],
    ...overrides,
  };
}

function syntheticGate(report: Record<string, unknown>, overrides: Record<string, unknown> = {}) {
  return {
    schema: 'iips.w20.monetary-coverage-gate/v1',
    note: 'synthetic fixture',
    thetaMInjected: 1,
    gate: {
      schema: 'iips.w20.monetary-coverage-gate/v1',
      capture: report.capture,
      valuationInstant: report.evaluatedAt,
      thetaM: { status: 'ESTABLISHED', value: 1 },
      population: { eligible: 65, valued: 63, unknownExposure: 2, inactive: 0 },
      aggregates: {
        numeratorUnrounded: 6300,
        denominatorUnrounded: null,
        denominatorExact: false,
        coverageRatioUnrounded: null,
        coverageRatioPresentationPct: null,
      },
      holdings: [],
      result: 'BLOCKED',
      reasonCodes: ['DENOMINATOR_INDETERMINATE'],
      ...overrides,
    },
  };
}

function syntheticVectors(overrides: Record<string, unknown> = {}) {
  const assertions = Array.from({ length: 18 }, (_, i) => ({
    fullName: `W12 design vectors synthetic ${i + 1}`,
    status: 'passed',
  }));
  return {
    numTotalTestSuites: 1,
    numPassedTestSuites: 1,
    numFailedTestSuites: 0,
    numTotalTests: 18,
    numPassedTests: 18,
    numFailedTests: 0,
    success: true,
    testResults: [
      {
        name: '/tmp/operator/synthetic/frontend/server/investment/w12ValuationDesignVectors.test.ts',
        status: 'passed',
        assertionResults: assertions,
      },
    ],
    ...overrides,
  };
}

function fixture(reportOverrides: Record<string, unknown> = {}, gateOverrides: Record<string, unknown> = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'iips-w12-a13-pub-'));
  const report = syntheticReport(reportOverrides);
  const reportPath = path.join(directory, 'w13-report-synthetic.json');
  const reportText = `${JSON.stringify(report, null, 2)}\n`;
  writeFileSync(reportPath, reportText);
  const gatePath = path.join(directory, 'w20-gate-replay-synthetic.json');
  writeFileSync(gatePath, `${JSON.stringify(syntheticGate(report, gateOverrides), null, 2)}\n`);
  const confirmationPath = path.join(directory, 'A12-CONFIRMATION-RECORD.md');
  writeFileSync(confirmationPath, '# W12 / A12 — confirmation record\n\n63 of 65 eligible positions valued.\n');
  const parameters = path.join(directory, 'a12');
  mkdirSync(parameters, { recursive: true });
  writeFileSync(path.join(parameters, 'A12-parameters.json'), '{"synthetic":true}\n');
  writeFileSync(path.join(parameters, 'A12-parameters.txt'), 'synthetic\n');
  const vectorPath = path.join(directory, 'vectors.json');
  writeFileSync(vectorPath, `${JSON.stringify(syntheticVectors(), null, 2)}\n`);
  const out = path.join(directory, 'out');
  return { directory, reportPath, reportSha: sha256(reportText), gatePath, confirmationPath, parameters, vectorPath, out };
}

function evidenceTree() {
  const tree = mkdtempSync(path.join(os.tmpdir(), 'iips-w12-evidence-tree-'));
  const root = path.join(tree, 'docs', 'evidence', 'snapshot-to-live');
  mkdirSync(root, { recursive: true });
  writeFileSync(
    path.join(root, 'publication-index.json'),
    `${JSON.stringify(
      {
        publicationType: 'STL_EVIDENCE_ONLY',
        updatedAtUtc: '2026-12-02T11:34:45.3779599Z',
        branch: 'evidence/stl-w02-w12-publication',
        workItems: [{ workItem: 'W02', statusAttested: 'PASS', files: [] }],
        note: 'synthetic index fixture',
      },
      null,
      2,
    )}\n`,
  );
  return tree;
}

function run(args: readonly string[]) {
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT_PATH, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { code: 0, stdout, stderr: '' };
  } catch (error) {
    const failure = error as { status?: number | null; stdout?: unknown; stderr?: unknown };
    return { code: failure.status ?? -1, stdout: String(failure.stdout ?? ''), stderr: String(failure.stderr ?? '') };
  }
}

function standardArgs(f: ReturnType<typeof fixture>, extra: readonly string[] = []) {
  return [
    '--report', f.reportPath,
    '--gate', f.gatePath,
    '--confirmation', f.confirmationPath,
    '--parameters', f.parameters,
    '--vector-test-json', f.vectorPath,
    '--out', f.out,
    '--expect-report-sha256', f.reportSha,
    ...extra,
  ];
}


describe('W12 A13 publication PowerShell wrapper — source contract', () => {
  const PS1 = readFileSync(PS1_PATH, 'utf8');
  // The first version aborted on `git clone` because Windows PowerShell 5.1 under
  // $ErrorActionPreference='Stop' turns a native command's STDERR output into a terminating error
  // when redirected with 2>&1 (git writes "Cloning into ..." to stderr). Every external command
  // must go through Invoke-Native, which relaxes the preference for the call only.
  const PS1_CODE = PS1.split('\n').filter((line) => !/^\s*(#|\*)/.test(line)).join('\n');
  // A bare `& git ...`, `& npx ...` or `& node ...` anywhere in executable code is the trap that
  // aborted the first version; the only native call may be the one inside Invoke-Native itself.
  const bareNative = PS1_CODE.split('\n').filter((line) => /\s&\s+(git|npx|node)\b/.test(line));

  it('routes every external command through Invoke-Native, never a bare & git/npx/node', () => {
    expect(PS1).toContain('function Invoke-Native {');
    expect(bareNative).toHaveLength(0);
    expect(PS1).toContain('& $Exe @Arguments 2>&1');
    for (const exe of ['git', 'npx', 'node']) {
      expect(PS1).toMatch(new RegExp(`Invoke-Native -Exe '${exe}'`));
    }
  });

  it('relaxes $ErrorActionPreference around the native call and restores it', () => {
    expect(PS1).toContain("$ErrorActionPreference = 'Continue'");
    expect(PS1).toContain('$ErrorActionPreference = $previous');
  });

  it('asks once and skips the ask with -ConfirmRun; supports -NoPush', () => {
    expect(PS1).toContain('Read-Host');
    expect(PS1).toContain('[switch]$ConfirmRun');
    expect(PS1).toContain('[switch]$NoPush');
    expect(PS1).toContain("$EvidenceBranch = 'evidence/stl-w02-w12-publication'");
  });

  it('refuses a directory at the checkout path that is not a git checkout, instead of guessing', () => {
    expect(PS1).toContain('is not a git checkout');
    expect(PS1).toContain('git clone');
  });
});

describe('W12 A13 publication script — source contract', () => {
  it('pins the only permitted publication root and the evidence branch', () => {
    expect(SCRIPT).toContain("const PUBLICATION_ROOT = path.join('docs', 'evidence', 'snapshot-to-live', 'W12')");
    expect(SCRIPT).toContain("const EVIDENCE_BRANCH = 'evidence/stl-w02-w12-publication'");
    expect(CODE).toContain('--publish-to must be');
  });

  it('attests the result as NOT_EVALUATED_BY_PUBLISHER and LABELLED_PARTIAL, never PASS', () => {
    expect(SCRIPT).toContain("result: 'NOT_EVALUATED_BY_PUBLISHER'");
    expect(SCRIPT).toContain("statusAttested: 'LABELLED_PARTIAL'");
    expect(SCRIPT).not.toContain("result: 'PASS'");
    expect(SCRIPT).not.toContain("statusAttested: 'PASS'");
  });

  it('never reads or copies the local-only directory', () => {
    const readOrCopy = CODE.split('\n').filter((line) => /readFileSync|readdirSync|cpSync|statSync/.test(line));
    for (const line of readOrCopy) expect(line).not.toContain('LOCAL_ONLY_DIRECTORY');
  });

  it('refuses to seal from inside a git working tree and refuses a Dhan identifier', () => {
    expect(CODE).toContain('ensureOutsideGitWorkTree');
    expect(SCRIPT).toContain('a Dhan provider security identifier');
    expect(CODE).toContain('DHAN_IDENTIFIER');
  });
});

describe('W12 A13 publication script — behaviour on synthetic fixtures', () => {
  it('seals the labelled-partial package and appends a LABELLED_PARTIAL W12 index entry', () => {
    const f = fixture();
    const tree = evidenceTree();
    const result = run([
      ...standardArgs(f),
      '--evidence-tree', tree,
      '--publish-to', 'docs/evidence/snapshot-to-live/W12',
      '--execution-id', 'STL-W12-A13-20260101T000000Z',
      '--source-directory', 'G:\\IIPS-Evidence\\W12\\A13-synthetic',
    ]);
    expect(result.code, result.stderr).toBe(0);
    const pkg = path.join(tree, 'docs', 'evidence', 'snapshot-to-live', 'W12', 'STL-W12-A13-20260101T000000Z');
    const manifest = JSON.parse(readFileSync(path.join(pkg, 'manifest.json'), 'utf8'));
    expect(manifest.workstream).toBe('W12');
    expect(manifest.algorithm).toBe('SHA-256');
    expect(manifest.fileCount).toBe(manifest.files.length);
    const verify = JSON.parse(readFileSync(path.join(pkg, 'manifest-verify.json'), 'utf8'));
    expect(verify.Ok).toBe(true);
    expect(verify.Verified).toBe(verify.FileCount);
    const resultDoc = JSON.parse(readFileSync(path.join(pkg, 'result.json'), 'utf8'));
    expect(resultDoc.result).toBe('NOT_EVALUATED_BY_PUBLISHER');
    expect(resultDoc.faceFacts.disposition).toBe('LABELLED_PARTIAL');
    expect(resultDoc.faceFacts.valued).toBe(63);
    expect(resultDoc.faceFacts.d1Monetary).toBe('NOT_MET');
    const index = JSON.parse(readFileSync(path.join(tree, 'docs', 'evidence', 'snapshot-to-live', 'publication-index.json'), 'utf8'));
    const w12 = index.workItems.find((item: { workItem: string }) => item.workItem === 'W12');
    expect(w12.statusAttested).toBe('LABELLED_PARTIAL');
    expect(w12.files.length).toBeGreaterThanOrEqual(manifest.fileCount);
    // The vector JSON's absolute path is normalised out of the package.
    const packedVectors = readFileSync(path.join(pkg, 'output', 'w12-synthetic-vectors-vitest.json'), 'utf8');
    expect(packedVectors).not.toContain('/tmp/operator/');
  });

  it('refuses a report that is not the 63/65 labelled partial', () => {
    const f = fixture();
    const report = JSON.parse(readFileSync(f.reportPath, 'utf8'));
    report.totals.observedTotalIsPartial = false;
    writeFileSync(f.reportPath, `${JSON.stringify(report, null, 2)}\n`);
    const result = run(standardArgs({ ...f, reportSha: sha256(readFileSync(f.reportPath)) }, ['--validate-only']));
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('not the accepted 63/65 labelled partial');
  });

  it('refuses a report carrying a Dhan provider identifier', () => {
    const f = fixture();
    const report = JSON.parse(readFileSync(f.reportPath, 'utf8'));
    report.positions[0].dhanSecurityId = '14667';
    writeFileSync(f.reportPath, `${JSON.stringify(report, null, 2)}\n`);
    const result = run(standardArgs({ ...f, reportSha: sha256(readFileSync(f.reportPath)) }, ['--validate-only']));
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('Dhan provider security identifier');
  });

  it('refuses a gate output from another run (capture or valuation instant differs)', () => {
    const f = fixture({}, { valuationInstant: '2026-12-10T12:33:13.250Z' });
    const result = run(standardArgs(f, ['--validate-only']));
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("not the accepted run's gate evaluation");
  });

  it('refuses a gate that is not BLOCKED / DENOMINATOR_INDETERMINATE or that fabricates a ratio', () => {
    const notBlocked = fixture({}, { result: 'PASS' });
    const r1 = run(standardArgs(notBlocked, ['--validate-only']));
    expect(r1.code).toBe(2);
    expect(r1.stderr).toContain('gate result is PASS, not BLOCKED');
    const ratio = fixture({}, {
      aggregates: { numeratorUnrounded: 6300, denominatorUnrounded: 479438.1, denominatorExact: false, coverageRatioUnrounded: 0.013, coverageRatioPresentationPct: 1.31 },
    });
    const r2 = run(standardArgs(ratio, ['--validate-only']));
    expect(r2.code).toBe(2);
    expect(r2.stderr).toContain('fabricates a coverage ratio');
  });

  it('refuses a vector suite that is not 18/18 or not the W12 vector test', () => {
    const f = fixture();
    const vectors = syntheticVectors({ numPassedTests: 17, numTotalTests: 17, numFailedTests: 1, success: false });
    writeFileSync(f.vectorPath, `${JSON.stringify(vectors, null, 2)}\n`);
    const result = run(standardArgs(f, ['--validate-only']));
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('synthetic-vector test evidence is not acceptable');
  });

  it('refuses a second W12 publication', () => {
    const f = fixture();
    const tree = evidenceTree();
    const args = [
      ...standardArgs(f),
      '--evidence-tree', tree,
      '--publish-to', 'docs/evidence/snapshot-to-live/W12',
      '--execution-id', 'STL-W12-A13-20260101T000000Z',
    ];
    expect(run(args).code).toBe(0);
    const other = args.map((value) => (value === 'STL-W12-A13-20260101T000000Z' ? 'STL-W12-A13-20260101T000001Z' : value));
    const again = run(other);
    expect(again.code).toBe(2);
    expect(again.stderr).toContain('already in the publication index');
  });

  it('refuses when the report digest differs from the expected one', () => {
    const f = fixture();
    const result = run(standardArgs({ ...f, reportSha: 'a'.repeat(64) }, ['--validate-only']));
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('not the expected');
  });
});
