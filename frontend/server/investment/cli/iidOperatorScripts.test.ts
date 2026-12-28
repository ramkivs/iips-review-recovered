/**
 * IID — the operator entry points must run in the environment the transport runs in.
 *
 * An operator-facing CLI that reads the governed store, the owner carriers or the same-host IPC
 * channel has to see the SAME server-owned configuration the transport sees, or its output
 * describes a different machine than the one serving the application. The repository already
 * establishes that convention for `server:dev`, `portfolio:capture` and `w28:measure`:
 *
 *   - `--env-file-if-exists=../.env.local` and `--env-file-if-exists=.env.local` load the managed
 *     configuration in the same order as the transport, and are non-fatal when the file is absent;
 *   - a script that reads the IPC channel must also be reachable by name, so the operator runs the
 *     documented command rather than hand-assembling a `tsx` invocation.
 *
 * These tests assert the convention for the five IID operator scripts.
 *
 * @vitest-environment node
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const REPOSITORY_ROOT = join(__dirname, '..', '..', '..', '..');
const MANIFEST = JSON.parse(readFileSync(join(REPOSITORY_ROOT, 'frontend', 'package.json'), 'utf8')) as {
  scripts: Record<string, string>;
};

const ENV_FLAGS = ['--env-file-if-exists=../.env.local', '--env-file-if-exists=.env.local'];

/** Every IID operator script, and the CLI file each one runs. */
const IID_SCRIPTS: ReadonlyArray<readonly [string, string]> = [
  ['iid:readiness', 'server/investment/cli/iid-readiness.ts'],
  ['iid:provision', 'server/investment/cli/provision-read-path.ts'],
  ['iid:reconcile', 'server/investment/cli/reconcile-boundaries.ts'],
  ['iid:disposition:candidate', 'server/investment/cli/generate-candidate-disposition.ts'],
  ['iid:disposition:holding', 'server/investment/cli/generate-holding-disposition.ts'],
];

describe('the IID operator scripts', () => {
  it('all exist as named entry points', () => {
    for (const [name] of IID_SCRIPTS) {
      expect(MANIFEST.scripts[name], `${name} has no package script`).toBeTruthy();
    }
  });

  it('load the managed configuration in the same order as the transport', () => {
    for (const [name] of IID_SCRIPTS) {
      const script = MANIFEST.scripts[name]!;
      for (const flag of ENV_FLAGS) {
        expect(script, `${name} does not load ${flag}`).toContain(flag);
      }
      // The relative flags are only right when node runs from frontend\.
      expect(script.indexOf(ENV_FLAGS[0]!)).toBeLessThan(script.indexOf(ENV_FLAGS[1]!));
    }
  });

  it('run a CLI file that is actually in the repository', () => {
    for (const [name, cli] of IID_SCRIPTS) {
      expect(MANIFEST.scripts[name]).toContain(cli);
      expect(existsSync(join(REPOSITORY_ROOT, 'frontend', cli)), `${cli} is missing`).toBe(true);
    }
  });

  it('expose the held-disposition CLI, which is the one that needs the IPC channel', () => {
    // A HELD subject reads the portfolio over the same-host IPC channel, so this command cannot be
    // exercised at all unless IPD is listening. It therefore needs a named entry point of its own,
    // like its candidate sibling: the operator runs a command, not a hand-built invocation.
    expect(MANIFEST.scripts['iid:disposition:holding']).toContain(
      'server/investment/cli/generate-holding-disposition.ts',
    );
  });
});
