/**
 * IID — operator CLI tests for `provision-read-path.ts`.
 *
 * The command exists because both owner carriers are addressed by a SHA-256 that is pinned in code, and
 * nothing could produce the bytes an operator needed. These tests assert the properties that make the
 * command safe to run on a working machine:
 *
 *   1 the carriers it writes are the CANONICAL bytes — the digest it verifies is the digest pinned in code;
 *   2 it refuses to write inside a Git working tree, so a carrier can never be committed;
 *   3 `--check-only` writes nothing and still reports what is present;
 *   4 it reports the dependencies that are STILL outstanding, and who owns them.
 *
 * @vitest-environment node
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { runProvisionReadPath } from './provision-read-path';
import {
  CANONICAL_REPORTS_CARRIER_TEXT,
  REPORTS_OWNER_CARRIER_SHA256,
} from '../../reports-owner-carrier';
import {
  CANONICAL_CARRIER_TEXT,
  OWNER_CONTEXT_CARRIER_SHA256,
} from '../../owner-context-carrier';

const roots: string[] = [];

function newRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'iid-provision-'));
  roots.push(root);
  return root;
}

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

describe('provision-read-path — one command for the carriers an operator must not hand-write', () => {
  it('materialises BOTH carriers at the canonical bytes and verifies their digests', () => {
    const root = newRoot();
    const { exitCode, output } = runProvisionReadPath(['--target-dir', root]);

    expect(output.status).toBe('INCOMPLETE');
    expect(output.carriers).toHaveLength(2);

    const reports = output.carriers.find((carrier) => carrier.carrier === 'reports-owner')!;
    const context = output.carriers.find((carrier) => carrier.carrier === 'owner-context')!;

    // The digests are the ones PINNED IN CODE, not merely self-consistent.
    expect(reports.state).toBe('VERIFIED');
    expect(reports.expectedSha256).toBe(REPORTS_OWNER_CARRIER_SHA256);
    expect(reports.actualSha256).toBe(REPORTS_OWNER_CARRIER_SHA256);

    expect(context.state).toBe('VERIFIED');
    expect(context.expectedSha256).toBe(OWNER_CONTEXT_CARRIER_SHA256);
    expect(context.actualSha256).toBe(OWNER_CONTEXT_CARRIER_SHA256);

    // And the bytes on disk are literally the canonical text.
    expect(readFileSync(reports.path, 'utf8')).toBe(CANONICAL_REPORTS_CARRIER_TEXT);
    expect(readFileSync(context.path, 'utf8')).toBe(CANONICAL_CARRIER_TEXT);

    // The exit code reflects the READINESS, not the carrier write: the carriers were written fine, but the
    // store, the data directory and the IPD endpoint are still host decisions.
    expect(exitCode).toBe(1);
  });

  it('prints the environment the server needs, and names what is still outstanding', () => {
    const root = newRoot();
    const { output } = runProvisionReadPath(['--target-dir', root]);

    expect(output.exports.join('\n')).toContain('IIPS_REPORTS_OWNER_PATH=');
    expect(output.exports.join('\n')).toContain('IIPS_OWNER_CONTEXT_PATH=');
    expect(output.exports.join('\n')).toContain('IIPS_NP04_DATABASE_PATH=');
    expect(output.exports.join('\n')).toContain('IIPS_DATA_DIR=');

    // Every outstanding dependency names its owner and its action.
    expect(output.readiness.findings.length).toBeGreaterThan(0);
    for (const finding of output.readiness.findings) {
      expect(finding.id.length).toBeGreaterThan(0);
      expect(finding.ownership.length).toBeGreaterThan(0);
      expect(finding.requiredAction.length).toBeGreaterThan(0);
    }
  });

  it('writes NOTHING on a check-only run, and still reports what is present', () => {
    const root = newRoot();
    const { output } = runProvisionReadPath(['--target-dir', root, '--check-only']);

    expect(output.carriers.every((carrier) => carrier.state === 'ABSENT')).toBe(true);
    expect(existsSync(join(root, 'reports-owner-context.json'))).toBe(false);
    expect(existsSync(join(root, 'owner-context.json'))).toBe(false);
  });

  it('verifies carriers that are already present, and reports a tampered one as MISMATCH', () => {
    const root = newRoot();
    runProvisionReadPath(['--target-dir', root]);

    const verified = runProvisionReadPath(['--target-dir', root, '--check-only']);
    expect(verified.output.carriers.every((carrier) => carrier.state === 'VERIFIED')).toBe(true);

    // One wrong byte must be visible, not silently accepted.
    const path = join(root, 'reports-owner-context.json');
    const tampered = readFileSync(path, 'utf8').replace('owner-irr-reports-personal', 'owner-irr-reports-personaL');
    writeFileSync(path, tampered, 'utf8');

    const after = runProvisionReadPath(['--target-dir', root, '--check-only']);
    const reports = after.output.carriers.find((carrier) => carrier.carrier === 'reports-owner')!;
    expect(reports.state).toBe('MISMATCH');
    expect(reports.actualSha256).not.toBe(reports.expectedSha256);
  });

  it('refuses to write inside a Git working tree', () => {
    // The repository itself is a Git working tree, and a carrier inside it could be committed.
    const { exitCode, output } = runProvisionReadPath(['--target-dir', process.cwd()]);

    expect(exitCode).toBe(1);
    expect(output.status).toBe('INCOMPLETE');
    expect(output.failure?.code).toBe('CARRIER_MATERIALISATION_FAILED');
    expect(output.failure?.message).toContain('Git working tree');
  });

  it('refuses an invalid invocation rather than guessing a target directory', () => {
    const { exitCode, output } = runProvisionReadPath([]);

    expect(exitCode).toBe(2);
    expect(output.failure?.code).toBe('USAGE');
  });
});
