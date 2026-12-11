import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const temporaryRoots: string[] = [];
afterEach(() => {
  for (const root of temporaryRoots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe('W-28 CLI safe failures', () => {
  it('does not echo owner identifiers, tokens, manifest paths, or output paths on a blocker', () => {
    const marker = 'SYNTHETIC_OWNER_TOKEN_INE999A99999';
    const root = mkdtempSync(join(tmpdir(), 'w28-publication-test-'));
    temporaryRoots.push(root);
    const ownerOutput = join(root, `${marker}-owner.json`);
    const publicOutput = join(root, `${marker}-public.json`);
    const manifestPath = join(root, `${marker}-manifest.json`);
    const cliPath = resolve(process.cwd(), 'server/w28/measureCoverageCli.ts');
    const result = spawnSync(process.execPath, [
      '--import', 'tsx', cliPath,
      '--manifest', manifestPath,
      '--ownerOutput', ownerOutput,
      '--publicOutput', publicOutput,
    ], { cwd: process.cwd(), encoding: 'utf8', timeout: 30_000 });

    expect(result.status).toBe(2);
    const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
    expect(output).not.toContain(marker);
    expect(output).not.toContain(ownerOutput);
    expect(output).not.toContain(publicOutput);
    expect(output).not.toContain(manifestPath);
    expect(existsSync(ownerOutput)).toBe(false);
    expect(existsSync(publicOutput)).toBe(false);
  });
});
