/**
 * Contract tests for `tools/windows/w03-inventory-publish-host.mjs`.
 *
 * WHY A TEST ON A PUBLICATION SCRIPT
 *   This script is the only route by which a completed Windows host inventory becomes a sealed
 *   evidence package. Its refusals are the whole of its value: it must never read the
 *   `LOCAL-ONLY-DO-NOT-PUBLISH` directory, never seal a non-host run as host evidence, never
 *   carry a local path into a package, and never grade a run.
 *
 * SIMULATION BOUNDARY
 *   These are static checks of the script text plus one behavioural check against a synthetic
 *   fixture in an OS temp directory. No Windows host is involved and nothing here is W03 evidence.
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
const REPOSITORY_ROOT = path.resolve(HERE, '../../../..');
const SCRIPT_PATH = path.join(REPOSITORY_ROOT, 'tools/windows/w03-inventory-publish-host.mjs');

const SCRIPT = readFileSync(SCRIPT_PATH, 'utf8');
const CODE = SCRIPT.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((line) => !/^\s*(\/\/|\*)/.test(line)).join('\n');

/** A synthetic document shaped like a real host summary. NOT host evidence. */
/** The subset of the host summary these tests depend on. Deliberately loose. */
interface SyntheticDocument {
  schema: string;
  runId: string;
  outcome: string;
  evidenceEligibility: string;
  inventory: Record<string, unknown>;
  reconciliation: Record<string, unknown>;
  host: Record<string, unknown>;
  [key: string]: unknown;
}

function syntheticDocument(overrides: Partial<SyntheticDocument> = {}): SyntheticDocument {
  return {
    schema: 'iips.w03.reports-inventory.summary/v1',
    runId: 'w03-reports-inventory-20260101T000000Z-aaaaaaaa',
    outcome: 'INVENTORY_COLLECTED',
    evidenceEligibility: 'HOST_INVENTORY_SUBJECT_TO_REVIEW',
    inventory: { rowsTotal: 1, persisted: 1, unreadable: 0, chains: 1, brokenChains: 0, reportTypes: [] },
    reconciliation: { status: 'RECONCILED_AGAINST_CAPTURE', capturedRevision: 1, artifactsReconciledToCapturedRevision: 0 },
    host: { platform: 'win32', irrCommit: null, irrDirty: null, irrTransportProcessCount: null },
    ...overrides,
  };
}

function fixture(document: SyntheticDocument) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'iips-w03-host-pub-'));
  const sanitized = path.join(directory, 'SANITIZED-INVENTORY');
  mkdirSync(sanitized, { recursive: true });
  const jsonPath = path.join(sanitized, 'w03-reports-inventory.json');
  const markdownPath = path.join(sanitized, 'w03-reports-inventory.md');
  writeFileSync(jsonPath, `${JSON.stringify(document, null, 2)}\n`);
  writeFileSync(markdownPath, '# synthetic\n');
  return { directory, sanitized, jsonPath, markdownPath };
}

function sha256(file: string) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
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

function standardArgs(f: ReturnType<typeof fixture>, document: SyntheticDocument) {
  return [
    '--source', f.sanitized,
    '--expect-json-sha256', sha256(f.jsonPath),
    '--expect-markdown-sha256', sha256(f.markdownPath),
    '--expect-run-id', document.runId,
    '--expect-outcome', document.outcome,
    '--evidence-eligibility', 'HOST_INVENTORY_SUBJECT_TO_REVIEW',
    '--output-root', path.join(f.directory, 'out'),
  ];
}

describe('W03 host publication script — source contract', () => {
  it('never names the local-only directory in a read or copy call', () => {
    // The constant exists (to document the exclusion), but no read/copy/walk call may use it.
    const readOrCopy = CODE.split('\n').filter((line) => /readFileSync|readdirSync|cpSync|statSync/.test(line));
    for (const line of readOrCopy) {
      expect(line).not.toContain('LOCAL_ONLY_DIRECTORY');
      expect(line).not.toContain('LOCAL-ONLY-DO-NOT-PUBLISH');
    }
  });

  it('reads only the two fixed sanitized basenames', () => {
    expect(SCRIPT).toContain("const SUMMARY_JSON_FILE = 'w03-reports-inventory.json'");
    expect(SCRIPT).toContain("const SUMMARY_MARKDOWN_FILE = 'w03-reports-inventory.md'");
    // No directory enumeration of the SOURCE: the only readdir calls are the package walk and the leak scan.
    const readdirCalls = CODE.match(/readdirSync\([^)]*\)/g) ?? [];
    expect(readdirCalls.length).toBeGreaterThan(0);
    for (const call of readdirCalls) expect(call).not.toContain('sourceDirectory');
  });

  it('pins the only permitted publication root and refuses any other', () => {
    expect(SCRIPT).toContain("const PUBLICATION_ROOT = path.join('docs', 'evidence', 'snapshot-to-live', 'W03-REPORTS-INVENTORY')");
    expect(CODE).toContain('--publish-to must be');
  });

  it('requires the host eligibility token exactly, and grades nothing', () => {
    expect(SCRIPT).toContain("const HOST_ELIGIBILITY = 'HOST_INVENTORY_SUBJECT_TO_REVIEW'");
    expect(SCRIPT).toContain("result: 'NOT_EVALUATED_BY_PUBLISHER'");
    // No PASS/FAIL verdict is ever emitted as the run result.
    expect(SCRIPT).not.toContain("result: 'PASS'");
    expect(SCRIPT).not.toContain("result: 'FAIL'");
  });

  it('refuses to seal from inside a git working tree', () => {
    expect(CODE).toContain('ensureOutsideGitWorkTree');
    expect(SCRIPT).toContain('it is inside the git working tree');
  });
});

describe('W03 host publication script — behaviour on a synthetic fixture', () => {
  it('seals a package from a correctly described host run, carrying both files verbatim', () => {
    const document = syntheticDocument();
    const f = fixture(document);
    const result = run(standardArgs(f, document));
    expect(result.code).toBe(0);
    const packageDirectory = path.join(f.directory, 'out', 'W03-HOST-INVENTORY-20260101T000000Z-AAAAAAAA');
    expect(sha256(path.join(packageDirectory, 'SANITIZED-INVENTORY', 'w03-reports-inventory.json'))).toBe(sha256(f.jsonPath));
    expect(sha256(path.join(packageDirectory, 'SANITIZED-INVENTORY', 'w03-reports-inventory.md'))).toBe(sha256(f.markdownPath));
    const manifest = JSON.parse(readFileSync(path.join(packageDirectory, 'manifest.json'), 'utf8'));
    expect(manifest.workstream).toBe('W03');
    expect(manifest.algorithm).toBe('SHA-256');
    expect(manifest.fileCount).toBe(manifest.files.length);
    const verify = JSON.parse(readFileSync(path.join(packageDirectory, 'manifest-verify.json'), 'utf8'));
    expect(verify.Ok).toBe(true);
    expect(verify.Verified).toBe(verify.FileCount);
  });

  it('refuses when a source digest differs', () => {
    const document = syntheticDocument();
    const f = fixture(document);
    const args = standardArgs(f, document);
    args[3] = 'f'.repeat(64);
    const result = run(args);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('does not match the operator-supplied digests');
  });

  it('refuses a document whose platform is not win32 even when the operator claims host eligibility', () => {
    const document = syntheticDocument({ host: { platform: 'linux', irrCommit: null, irrDirty: null, irrTransportProcessCount: null } });
    const f = fixture(document);
    const result = run(standardArgs(f, document));
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('not win32');
  });

  it('refuses a document whose own eligibility is not the host token', () => {
    const document = syntheticDocument({ evidenceEligibility: 'NOT_EVIDENCE_SYNTHETIC_CAPTURE' });
    const f = fixture(document);
    const result = run(standardArgs(f, document));
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('guard against sealing a non-host run as host evidence');
  });

  it('does not read a local-only directory that sits beside the source', () => {
    const document = syntheticDocument();
    const f = fixture(document);
    const localOnly = path.join(f.sanitized, 'LOCAL-ONLY-DO-NOT-PUBLISH');
    mkdirSync(localOnly, { recursive: true });
    writeFileSync(path.join(localOnly, 'reports-inventory-detail.json'), JSON.stringify({ canary: 'DO-NOT-PUBLISH-LEAK' }));
    const result = run(standardArgs(f, document));
    expect(result.code).toBe(0);
    const packageDirectory = path.join(f.directory, 'out', 'W03-HOST-INVENTORY-20260101T000000Z-AAAAAAAA');
    const files = execFileSync('find', [packageDirectory, '-type', 'f'], { encoding: 'utf8' }).trim().split('\n');
    for (const file of files) expect(readFileSync(file, 'utf8')).not.toContain('DO-NOT-PUBLISH-LEAK');
    expect(files.some((file) => file.includes('LOCAL-ONLY'))).toBe(false);
  });
});
