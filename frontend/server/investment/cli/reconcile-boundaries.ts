/**
 * IID-5 — operator CLI: reconcile the boundary reports of stored assessment chains (roadmap task 7).
 *
 *   tsx server/investment/cli/reconcile-boundaries.ts --issuer <issuerId> [--db <path>] \
 *     [--owner-carrier <path>] [--dry-run] [--out <summary.json>]
 *
 *   tsx server/investment/cli/reconcile-boundaries.ts --all [--db <path>] \
 *     [--owner-carrier <path>] [--dry-run] [--out <summary.json>]
 *
 * WHY THIS EXISTS. The change service can already compare stored versions, compose a boundary report and
 * record it on the `icr:` chain — `createChangeService().reconcile()` is implemented and tested. What was
 * missing was the OPERATOR ENTRY POINT: nothing could invoke it, so every stored chain kept a permanent,
 * unexplained boundary gap. The `/changes/boundaries` read surface reports that gap honestly
 * (`boundaryCount: 0`, `complete: false`) because a gap is a fact about the history — but an operator needs
 * a way to CLOSE it, and that is this command.
 *
 * WHAT IT DOES, IN ORDER.
 *
 *   1 resolve      the owner context and the governed persistence boundary (both fail closed)
 *   2 enumerate    the assessment chains this owner can see (`--issuer` selects one; `--all` selects every)
 *   3 cover        compute, per chain, which consecutive version pairs a stored boundary report explains
 *   4 reconcile    write a boundary report for every unexplained pair, through the SAME service path the
 *                  read surface uses — never through a second writer
 *   5 report       the created boundaries, the gaps that remain, and the resulting coverage
 *
 * IDEMPOTENT BY CONSTRUCTION. A boundary's `generatedAt` is the explained version's `generatedAt` and its
 * content is a pure function of the two stored payloads, so a second run over an already-reconciled chain
 * recomputes the same bytes, the record path reports `UNCHANGED`, and nothing is written. This command is
 * therefore safe to run on a schedule and safe to re-run after a partial failure.
 *
 * IT NEVER LOSES AN ASSESSMENT. An assessment is persisted BEFORE reconciliation runs, so a failed boundary
 * append can never cost an assessment version: the version stays, the coverage keeps reporting the gap, and
 * the next run fills it. The command never deletes and never rewrites an existing version.
 *
 * `--dry-run` REPORTS THE GAPS WITHOUT WRITING ANYTHING. It is the safe way to see what a run would do.
 *
 * EXIT CODES
 *   0  every selected chain is fully covered afterwards (or `--dry-run` completed)
 *   1  a gap remains, or a run stopped on a named precondition
 *   2  the invocation itself was invalid
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { companyScopeToken } from '../../../../iips-platform/src/investment/artifacts/scopeToken.js';
import { parseIssuerId } from '../../../../iips-platform/src/investment/contracts/ids.js';
import { NP04_DATABASE_PATH_ENV, loadAuthoritativeNp04Persistence, releaseAllNp04Databases } from '../../reports/persistence-port.js';
import { REPORTS_OWNER_PATH_ENV, resolveReportsOwnerContext } from '../../reports-owner-resolver.js';
import { ASSESSMENT_REPORT_TYPE } from '../assessmentComposition.js';
import { createInvestmentArtifactService } from '../investmentArtifacts.js';
import { createChangeService, type BoundaryCoverage, type BoundarySummary } from '../changeService.js';

export const USAGE =
  'usage: reconcile-boundaries.ts (--issuer <issuerId> | --all) [--db <path>] [--owner-carrier <path>] [--dry-run] [--out <file>]';

export interface ReconcileBoundariesArgs {
  readonly issuerId: string | null;
  readonly all: boolean;
  readonly dbPath: string | null;
  readonly carrierPath: string | null;
  readonly dryRun: boolean;
  readonly out: string | null;
}

export interface ReconcileChainReport {
  readonly scopeToken: string;
  readonly versionCount: number;
  readonly pairCount: number;
  readonly boundaryCountBefore: number;
  readonly boundaryCountAfter: number;
  readonly created: readonly BoundarySummary[];
  readonly gaps: readonly string[];
  readonly complete: boolean;
  readonly failure: { readonly code: string; readonly message: string } | null;
}

export interface ReconcileBoundariesOutput {
  readonly status: 'OK' | 'FAILED';
  readonly dryRun: boolean;
  readonly chains: readonly ReconcileChainReport[];
  readonly summary: {
    readonly chainCount: number;
    readonly chainsComplete: number;
    readonly boundariesCreated: number;
    readonly gapsRemaining: number;
  };
  readonly failure: { readonly code: string; readonly message: string } | null;
}

export interface ReconcileBoundariesDependencies {
  readonly env?: NodeJS.ProcessEnv;
  readonly loadPort?: () => Promise<unknown>;
  readonly resolveOwner?: (env?: NodeJS.ProcessEnv) => { readonly tenantId: string; readonly ownerUserId?: string; readonly userId?: string } | null;
}

/** Parse the arguments. Throws `UsageError` for an invalid invocation. */
export class UsageError extends Error {}

export function parseArgs(argv: readonly string[]): ReconcileBoundariesArgs {
  const get = (flag: string): string | null => {
    const index = argv.indexOf(flag);
    if (index === -1) return null;
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) throw new UsageError(`${flag} requires a value\n${USAGE}`);
    return value;
  };
  const issuerId = get('--issuer');
  const dbPath = get('--db');
  const carrierPath = get('--owner-carrier');
  const out = get('--out');
  const all = argv.includes('--all');
  if (issuerId !== null && all) throw new UsageError(`--issuer and --all are mutually exclusive\n${USAGE}`);
  if (issuerId === null && !all) throw new UsageError(`one of --issuer or --all is required\n${USAGE}`);
  return {
    issuerId,
    all,
    dbPath,
    carrierPath,
    dryRun: argv.includes('--dry-run'),
    out,
  };
}

/**
 * Resolve the governed persistence boundary.
 *
 * The store path is read from the environment, so an explicit `--db` is placed into the environment for the
 * duration of the call and restored afterwards. Nothing else about resolution changes: it is the same loader,
 * the same package and the same adapter every other read path uses.
 */
async function resolvePort(dbPath: string | null, env: NodeJS.ProcessEnv): Promise<unknown> {
  if (dbPath === null) return loadAuthoritativeNp04Persistence('READ');
  const previous = env[NP04_DATABASE_PATH_ENV];
  env[NP04_DATABASE_PATH_ENV] = resolve(dbPath);
  try {
    return await loadAuthoritativeNp04Persistence('READ');
  } finally {
    if (previous === undefined) delete env[NP04_DATABASE_PATH_ENV];
    else env[NP04_DATABASE_PATH_ENV] = previous;
  }
}

export async function runReconcileBoundaries(
  argv: readonly string[],
  deps: ReconcileBoundariesDependencies = {},
): Promise<{ readonly exitCode: number; readonly output: ReconcileBoundariesOutput }> {
  const base: ReconcileBoundariesOutput = {
    status: 'FAILED',
    dryRun: false,
    chains: [],
    summary: { chainCount: 0, chainsComplete: 0, boundariesCreated: 0, gapsRemaining: 0 },
    failure: null,
  };

  let args: ReconcileBoundariesArgs;
  try {
    args = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { exitCode: 2, output: { ...base, failure: { code: 'USAGE', message } } };
  }

  const env = deps.env ?? process.env;

  try {
    const owner = (deps.resolveOwner ?? resolveReportsOwnerContext)(
      args.carrierPath === null ? env : { ...env, [REPORTS_OWNER_PATH_ENV]: args.carrierPath },
    );
    if (owner === null) {
      return {
        exitCode: 1,
        output: {
          ...base,
          dryRun: args.dryRun,
          failure: { code: 'OWNER_CONTEXT_UNAVAILABLE', message: 'no owner context is established' },
        },
      };
    }

    const port = deps.loadPort === undefined ? await resolvePort(args.dbPath, env) : await deps.loadPort();
    if (port === null || port === undefined) {
      return {
        exitCode: 1,
        output: {
          ...base,
          dryRun: args.dryRun,
          failure: {
            code: 'PERSISTENCE_UNAVAILABLE',
            message: 'the governed persistence boundary is unavailable',
          },
        },
      };
    }

    // The resolved owner context names the user `ownerUserId`; a caller that supplies the owner PAIR
    // directly names it `userId`. Both are accepted, because a missing user id would otherwise surface as
    // an opaque "owner pair must be two non-empty strings" from deep inside the artifact service.
    const ownerUserId = owner.ownerUserId ?? (owner as { readonly userId?: string }).userId ?? '';
    const ownerPair = { tenantId: owner.tenantId, userId: ownerUserId };
    const artifacts = createInvestmentArtifactService({ port, owner: ownerPair });
    const service = createChangeService({ artifacts });

    // The chains to reconcile: one named chain, or every assessment chain this owner can see.
    const scopes: string[] = [];
    if (args.issuerId !== null) {
      scopes.push(companyScopeToken(parseIssuerId(args.issuerId)));
    } else {
      for (const chain of artifacts.inventory(ASSESSMENT_REPORT_TYPE)) {
        if (chain.valid) scopes.push(chain.scopeToken);
      }
    }

    const reports: ReconcileChainReport[] = [];
    for (const subjectScope of scopes) {
      const before: BoundaryCoverage = service.coverage({ subjectScope, reportType: ASSESSMENT_REPORT_TYPE });
      const boundaryCountBefore = before.boundaryCount;

      if (args.dryRun) {
        // A dry run reports the gaps and writes nothing. The chain is read, never reconciled.
        reports.push({
          scopeToken: subjectScope,
          versionCount: before.versionCount,
          pairCount: before.pairCount,
          boundaryCountBefore,
          boundaryCountAfter: boundaryCountBefore,
          created: [],
          gaps: before.unexplainedPairs.map((pair) => pair.toReportId),
          complete: before.complete,
          failure: null,
        });
        continue;
      }

      const result = service.reconcile({ subjectScope, reportType: ASSESSMENT_REPORT_TYPE });
      const after = result.coverage;
      reports.push({
        scopeToken: subjectScope,
        versionCount: after.versionCount,
        pairCount: after.pairCount,
        boundaryCountBefore,
        boundaryCountAfter: after.boundaryCount,
        created: result.created,
        gaps: result.gaps,
        complete: after.complete,
        failure: null,
      });
    }

    const summary = {
      chainCount: reports.length,
      chainsComplete: reports.filter((report) => report.complete).length,
      boundariesCreated: reports.reduce((total, report) => total + report.created.length, 0),
      gapsRemaining: reports.reduce((total, report) => total + report.gaps.length, 0),
    };

    const output: ReconcileBoundariesOutput = { status: 'OK', dryRun: args.dryRun, chains: reports, summary, failure: null };

    if (args.out !== null) {
      const target = resolve(args.out);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
    }

    // A remaining gap is a real, named outcome: the run succeeded but the history is still incomplete.
    const exitCode = summary.gapsRemaining === 0 ? 0 : 1;
    return { exitCode, output };
  } catch (error) {
    const failure =
      error instanceof Error
        ? { code: 'UNEXPECTED', message: error.message }
        : { code: 'UNEXPECTED', message: String(error) };
    return { exitCode: 1, output: { ...base, dryRun: args.dryRun, failure } };
  }
}

const invokedDirectly = process.argv[1] !== undefined && /reconcile-boundaries\.(ts|js)$/.test(process.argv[1]);
if (invokedDirectly) {
  void runReconcileBoundaries(process.argv.slice(2))
    .then(({ exitCode, output }) => {
      process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
      process.exitCode = exitCode;
    })
    .catch((cause: unknown) => {
      process.stderr.write(`FAIL ${cause instanceof Error ? cause.message : String(cause)}\n`);
      process.exitCode = 1;
    })
    .finally(() => {
      // This command MUTATES the governed store, so it opens the authoritative handle itself and must
      // release it before the process exits: an unreleased long-lived handle keeps the database file
      // open for the life of the process, which on Windows makes it undeletable.
      releaseAllNp04Databases();
    });
}
