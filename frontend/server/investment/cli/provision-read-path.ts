/**
 * IID — operator CLI: provision the read path's local carriers and report what is still missing.
 *
 *   tsx server/investment/cli/provision-read-path.ts --target-dir <dir> [--json] [--check-only]
 *
 * WHY THIS EXISTS. The three capabilities read a governed store, and that store is addressed through two
 * SERVER-OWNED CARRIER FILES whose bytes are pinned by SHA-256. Both materialisers already existed
 * (`materialiseReportsOwnerCarrier`, `materialiseOwnerContextCarrier`) and both refuse to write inside a Git
 * working tree — but there was no COMMAND that called them. An operator had to hand-author byte-exact JSON
 * whose digest had to match a value they could only read out of the source, and a single wrong byte produced
 * an unreadable carrier and a 503 with no hint as to why.
 *
 * This command removes that hand-work. It:
 *
 *   1 materialises both carriers from their governing declarations, at the EXACT canonical bytes, and
 *   verifies each file's SHA-256 against the digest pinned in code;
 *   2 prints the environment exports that point the server at them;
 *   3 runs the read-only readiness assessment and reports, per dependency, whether it is now satisfied and
 *     — where it is not — who owns the remaining action.
 *
 * IT WRITES ONLY THE TWO CARRIER FILES. It creates no store, moves no dataset, edits no identity file and
 * changes no repository content. The store path, the data directory and the IPD IPC endpoint are HOST
 * decisions; this command reports them, it does not guess them.
 *
 * IT NEVER PRINTS A SECRET. The carriers carry an owner PAIR (a partition label), not a credential, and the
 * output shows the file paths and the digests it verified — the same facts `iid-readiness.ts` already reports.
 *
 * `--check-only` verifies whatever is already present and writes nothing.
 *
 * EXIT CODES
 *   0  every dependency the three capabilities need is satisfied
 *   1  at least one dependency is still outstanding (the report says which, and who owns it)
 *   2  the invocation itself was invalid
 */
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

import {
  CANONICAL_REPORTS_CARRIER_TEXT,
  REPORTS_OWNER_CARRIER_SHA256,
  materialiseReportsOwnerCarrier,
} from '../../reports-owner-carrier.js';
import {
  CANONICAL_CARRIER_TEXT,
  OWNER_CONTEXT_CARRIER_SHA256,
  materialiseOwnerContextCarrier,
} from '../../owner-context-carrier.js';
import { assessIidReadiness, type ReadinessReport } from '../runtimeReadiness.js';

export const USAGE = 'usage: provision-read-path.ts --target-dir <dir> [--json] [--check-only]';

export class UsageError extends Error {}

export interface ProvisionArgs {
  readonly targetDir: string;
  readonly json: boolean;
  readonly checkOnly: boolean;
}

export interface ProvisionCarrierReport {
  readonly carrier: 'reports-owner' | 'owner-context';
  readonly path: string;
  readonly state: 'MATERIALISED' | 'VERIFIED' | 'ABSENT' | 'MISMATCH';
  readonly expectedSha256: string;
  readonly actualSha256: string | null;
}

export interface ProvisionOutput {
  readonly status: 'OK' | 'INCOMPLETE';
  readonly targetDir: string;
  readonly carriers: readonly ProvisionCarrierReport[];
  readonly exports: readonly string[];
  readonly readiness: {
    readonly ready: boolean;
    readonly findings: readonly {
      readonly id: string;
      readonly reason: string;
      readonly ownership: string;
      readonly requiredAction: string;
    }[];
  };
  readonly failure: { readonly code: string; readonly message: string } | null;
}

export function parseArgs(argv: readonly string[]): ProvisionArgs {
  const index = argv.indexOf('--target-dir');
  const targetDir = index === -1 ? undefined : argv[index + 1];
  if (targetDir === undefined || targetDir.startsWith('--')) throw new UsageError(`--target-dir requires a value\n${USAGE}`);
  return {
    targetDir: resolve(targetDir),
    json: argv.includes('--json'),
    checkOnly: argv.includes('--check-only'),
  };
}

/** The digest of a file's bytes, or null when the file is absent. */
function digestOf(path: string): string | null {
  if (!existsSync(path)) return null;
  return createHash('sha256').update(readFileSync(path), 'utf8').digest('hex');
}

export function runProvisionReadPath(
  argv: readonly string[],
): { readonly exitCode: number; readonly output: ProvisionOutput } {
  let args: ProvisionArgs;
  try {
    args = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      exitCode: 2,
      output: {
        status: 'INCOMPLETE',
        targetDir: '',
        carriers: [],
        exports: [],
        readiness: { ready: false, findings: [] },
        failure: { code: 'USAGE', message },
      },
    };
  }

  const reportsOwnerPath = resolve(args.targetDir, 'reports-owner-context.json');
  const ownerContextPath = resolve(args.targetDir, 'owner-context.json');

  const carriers: ProvisionCarrierReport[] = [];

  // The two carriers are materialised through their OWN materialisers, so the Git-tree refusal and the
  // canonical byte form are enforced by the same code the server's resolver trusts.
  if (args.checkOnly) {
    carriers.push(verifyCarrier('reports-owner', reportsOwnerPath, REPORTS_OWNER_CARRIER_SHA256));
    carriers.push(verifyCarrier('owner-context', ownerContextPath, OWNER_CONTEXT_CARRIER_SHA256));
  } else {
    try {
      const written = materialiseReportsOwnerCarrier(args.targetDir);
      carriers.push(verifyCarrier('reports-owner', written, REPORTS_OWNER_CARRIER_SHA256));
    } catch (error) {
      carriers.push({
        carrier: 'reports-owner',
        path: reportsOwnerPath,
        state: 'ABSENT',
        expectedSha256: REPORTS_OWNER_CARRIER_SHA256,
        actualSha256: null,
      });
      return {
        exitCode: 1,
        output: {
          status: 'INCOMPLETE',
          targetDir: args.targetDir,
          carriers,
          exports: [],
          readiness: { ready: false, findings: [] },
          failure: {
            code: 'CARRIER_MATERIALISATION_FAILED',
            message: error instanceof Error ? error.message : String(error),
          },
        },
      };
    }
    try {
      const written = materialiseOwnerContextCarrier(args.targetDir);
      carriers.push(verifyCarrier('owner-context', written, OWNER_CONTEXT_CARRIER_SHA256));
    } catch (error) {
      carriers.push({
        carrier: 'owner-context',
        path: ownerContextPath,
        state: 'ABSENT',
        expectedSha256: OWNER_CONTEXT_CARRIER_SHA256,
        actualSha256: null,
      });
      return {
        exitCode: 1,
        output: {
          status: 'INCOMPLETE',
          targetDir: args.targetDir,
          carriers,
          exports: [],
          readiness: { ready: false, findings: [] },
          failure: {
            code: 'CARRIER_MATERIALISATION_FAILED',
            message: error instanceof Error ? error.message : String(error),
          },
        },
      };
    }
  }

  // The readiness assessment runs against an environment that already points at what was just written, so
  // the report describes the state the operator will actually be in.
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    IIPS_REPORTS_OWNER_PATH: reportsOwnerPath,
    IIPS_OWNER_CONTEXT_PATH: ownerContextPath,
  };
  const readiness: ReadinessReport = assessIidReadiness({ env });
  const outstanding = readiness.findings.filter((finding) => !finding.configured || finding.readable === false);

  const output: ProvisionOutput = {
    status: readiness.ready && outstanding.length === 0 ? 'OK' : 'INCOMPLETE',
    targetDir: args.targetDir,
    carriers,
    exports: [
      `export IIPS_REPORTS_OWNER_PATH=${reportsOwnerPath}`,
      `export IIPS_OWNER_CONTEXT_PATH=${ownerContextPath}`,
      'export IIPS_NP04_DATABASE_PATH=<absolute path to the governed assessment store>',
      'export IIPS_DATA_DIR=<absolute path holding investment/identity and investment/dataset>',
    ],
    readiness: {
      ready: readiness.ready,
      findings: outstanding.map((finding) => ({
        id: finding.id,
        reason: finding.reason,
        ownership: finding.ownership,
        requiredAction: finding.requiredAction,
      })),
    },
    failure: null,
  };

  return { exitCode: output.status === 'OK' ? 0 : 1, output };
}

/** Verify one carrier file against the digest pinned in code. */
function verifyCarrier(
  carrier: ProvisionCarrierReport['carrier'],
  path: string,
  expectedSha256: string,
): ProvisionCarrierReport {
  const actual = digestOf(path);
  if (actual === null) return { carrier, path, state: 'ABSENT', expectedSha256, actualSha256: null };
  return {
    carrier,
    path,
    state: actual === expectedSha256 ? 'VERIFIED' : 'MISMATCH',
    expectedSha256,
    actualSha256: actual,
  };
}

const invokedDirectly = process.argv[1] !== undefined && /provision-read-path\.(ts|js)$/.test(process.argv[1]);
if (invokedDirectly) {
  const argv = process.argv.slice(2);
  const { exitCode, output } = runProvisionReadPath(argv);
  const wantsJson = argv.includes('--json');
  if (wantsJson) {
    process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
  } else {
    process.stdout.write(`IID read-path provisioning — ${output.status}\n`);
    process.stdout.write(`target dir: ${output.targetDir}\n\n`);
    for (const carrier of output.carriers) {
      process.stdout.write(`[${carrier.state}] ${carrier.carrier} → ${carrier.path}\n`);
      process.stdout.write(`          expected sha256 ${carrier.expectedSha256}\n`);
      process.stdout.write(`          actual   sha256 ${carrier.actualSha256 ?? '(absent)'}\n`);
    }
    process.stdout.write('\nexports:\n');
    for (const line of output.exports) process.stdout.write(`  ${line}\n`);
    process.stdout.write(`\nreadiness: ${output.readiness.ready ? 'READY' : 'NOT READY'}\n`);
    for (const finding of output.readiness.findings) {
      process.stdout.write(`  [todo] ${finding.id} — ${finding.ownership}\n`);
      process.stdout.write(`         ${finding.reason}\n`);
      process.stdout.write(`         ${finding.requiredAction}\n`);
    }
    if (output.failure !== null) {
      process.stdout.write(`\nfailure: ${output.failure.code} — ${output.failure.message}\n`);
    }
  }
  process.exitCode = exitCode;
}
