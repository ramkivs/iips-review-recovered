#!/usr/bin/env tsx
/**
 * IID Stage 6 — operator CLI: ensure assessments and held dispositions for ONE portfolio.
 *
 *   npm run iid:portfolio:batch -- --portfolio <portfolioId> \
 *     [--data-root <dir>] [--db <path>] [--owner-carrier <path>] \
 *     [--as-of <YYYY-MM-DD>] [--generated-at <iso>] [--dry-run] [--rebuild] [--out <file>]
 *
 * The portfolio is read ONCE through the same-host IPC channel used by the application. The caller's
 * portfolio id, the returned revision, and the holding count all come from that snapshot; no Dhan roster,
 * 65-row portfolio, or 55-issuer pack is a fixed scope. That one snapshot is used for identity resolution
 * and for every disposition in the batch. For each ACTIVE, RESOLVED holding the command tries the existing
 * held-disposition producer. If that producer says
 * the issuer assessment is absent (or the store does not exist yet), it invokes the existing IID-3
 * mint producer for that issuer, then retries the disposition once. Existing assessments are not
 * re-minted merely because the batch is running. The explicit --rebuild flag is the exception: it
 * requests a mint for every active, resolved holding, including issuers that already have an
 * assessment, and refreshes the disposition when that mint changes the assessment. Normal artifact
 * idempotency still applies; rebuild never invents missing financial inputs or bypasses the store's
 * integrity checks.
 *
 * An issuer with several securities therefore needs at most one mint attempt in a batch. A failed
 * holding does not prevent later holdings from being attempted. The JSON report names every row and
 * every failure; the process exits non-zero when any active holding could not be completed.
 *
 * --dry-run never writes an assessment or a disposition. If an assessment is missing, the mint is
 * also dry-run and the disposition is reported as PENDING: a dry-run assessment is not persisted,
 * so the disposition producer cannot honestly read it back.
 *
 * The two owner carriers are deliberately different settings:
 *   --owner-carrier / IIPS_REPORTS_OWNER_PATH  -> Reports/NP-04 owner partition
 *   IIPS_OWNER_CONTEXT_PATH                  -> server-owned IPC binding owner context
 * The portfolio read also requires IIPS_G2_IPC_ENDPOINT and IIPS_G3_IPC_BINDING_PROVISIONED=true.
 */
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { loadRuntimeIdentitySources, runtimeIdentityDir } from '../../../../iips-platform/src/investment/identity/runtime';
import type { SourceLoadResult } from '../../../../iips-platform/src/investment/identity/sources';
import type { IssuerSector } from '../../../../iips-platform/src/investment/fundamentals/types';
import { openLocalSnapshot, resolveDatasetDir } from '../../../../iips-platform/src/investment/port/localSnapshotStore';
import {
  NP04_DATABASE_PATH_ENV,
  acquireReadPort,
  openNp04Persistence,
  releaseAllNp04Databases,
  type Np04PersistenceScope,
} from '../../reports/persistence-port.js';
import {
  REPORTS_OWNER_PATH_ENV,
  resolveReportsOwnerContext,
  type ReportsOwnerContext,
} from '../../reports-owner-resolver.js';
import type { G2HoldingView, G2PortfolioView } from '../../user-portfolio/userPortfolioContract.js';
import { createPortfolioViewProvider, effectiveHoldingIsin } from '../sources.js';
import { resolveHoldingIdentities, type HoldingIdentity } from '../holding-identity-transport.js';
import {
  HoldingDispositionFailure,
  generateHoldingDisposition,
  type HoldingDispositionRunReport,
} from '../holdingDisposition.js';
import { runCli as runMintCli, type CliSummary as MintCliSummary } from './generate-investment-artifacts.js';

export const PORTFOLIO_BATCH_SCHEMA = 'iid-stage6/portfolio-batch/1' as const;

export const PORTFOLIO_BATCH_USAGE =
  'usage: npm run iid:portfolio:batch -- --portfolio <portfolioId> ' +
  '[--data-root <dir>] [--db <path>] [--owner-carrier <path>] [--as-of <YYYY-MM-DD>] ' +
  '[--generated-at <iso>] [--dry-run] [--rebuild] [--out <file>]';

export interface PortfolioBatchArgs {
  readonly portfolioId: string;
  readonly dbPath: string | null;
  readonly carrierPath: string | null;
  readonly dataRoot: string | null;
  readonly asOf: string | null;
  readonly generatedAt: string | null;
  readonly dryRun: boolean;
  /** Explicitly reprocess existing assessments and dispositions; never implied by a normal run. */
  readonly rebuild: boolean;
  readonly out: string | null;
}

export interface BatchFailure {
  readonly code: string;
  readonly message: string;
  readonly detail?: Readonly<Record<string, unknown>>;
}

/** The narrow result shared by the real IID-3/IID-4 adapters and the batch tests. */
export interface BatchOperationResult {
  readonly ok: boolean;
  readonly outcome: string;
  readonly failure: BatchFailure | null;
  readonly reportId: string | null;
  readonly artifactVersion: number | null;
  readonly verb: string | null;
  readonly wrote: boolean;
  readonly detail: Readonly<Record<string, unknown>>;
}

export interface BatchDispositionRequest {
  readonly holdingIndex: number;
  readonly issuerId: string;
  readonly securityId: string;
  readonly generatedAt: string;
  readonly asOf: string;
  readonly dryRun: boolean;
}

export interface BatchMintRequest {
  readonly issuerId: string;
  readonly generatedAt: string;
  readonly dryRun: boolean;
}

export interface BatchOperations {
  readonly disposition: (request: BatchDispositionRequest) => Promise<BatchOperationResult>;
  readonly mint: (request: BatchMintRequest) => Promise<BatchOperationResult>;
}

export interface PortfolioBatchDependencies {
  readonly env?: NodeJS.ProcessEnv;
  readonly now?: () => string;
  readonly loadPortfolioView?: (portfolioId: string) => Promise<G2PortfolioView>;
  readonly loadIdentitySources?: (dataRoot: string) => SourceLoadResult;
  readonly resolveOwner?: (env: NodeJS.ProcessEnv) => ReportsOwnerContext | null;
  /** Test seam. Production constructs the two adapters below from the existing producers. */
  readonly operations?: BatchOperations;
  /** Test seam for the READ port used by the real disposition adapter. */
  readonly loadPort?: () => Promise<unknown>;
}

export interface BatchHoldingReport {
  readonly index: number;
  readonly symbol: string;
  readonly isin: string | null;
  readonly issuerId: string | null;
  readonly securityId: string | null;
  readonly identityState: string;
  readonly active: boolean;
  readonly mint: {
    readonly attempted: boolean;
    readonly outcome: string | null;
    readonly reportId: string | null;
    readonly artifactVersion: number | null;
    readonly failure: BatchFailure | null;
  };
  readonly disposition: {
    readonly outcome: string;
    readonly reportId: string | null;
    readonly artifactVersion: number | null;
    readonly verb: string | null;
    readonly failure: BatchFailure | null;
  };
}

export interface PortfolioBatchSummary {
  readonly total: number;
  readonly active: number;
  readonly resolved: number;
  readonly mintAttempts: number;
  readonly assessmentsWritten: number;
  readonly dispositionsRecorded: number;
  readonly dispositionsUnchanged: number;
  readonly dispositionsDryRun: number;
  readonly pending: number;
  readonly skipped: number;
  readonly failed: number;
}

export interface PortfolioBatchReport {
  readonly schemaVersion: typeof PORTFOLIO_BATCH_SCHEMA;
  readonly status: 'OK' | 'FAILED' | 'DRY_RUN';
  readonly generatedAt: string;
  readonly asOf: string;
  readonly dryRun: boolean;
  readonly rebuild: boolean;
  readonly portfolio: {
    readonly portfolioId: string;
    readonly revision: number;
    readonly lastUpdated: string;
    readonly holdingsCount: number;
    readonly activeHoldingsCount: number;
  } | null;
  readonly holdings: readonly BatchHoldingReport[];
  readonly summary: PortfolioBatchSummary;
  readonly failure: BatchFailure | null;
}

export interface PortfolioBatchOutcome {
  readonly exitCode: number;
  readonly report: PortfolioBatchReport;
}

class PortfolioBatchUsageError extends Error {}

/** Parse without accepting a misspelled flag as a silently ignored option. */
export function parsePortfolioBatchArgs(argv: readonly string[]): PortfolioBatchArgs {
  const values = new Map<string, string>();
  let dryRun = false;
  let rebuild = false;
  const valueFlags = new Set(['--portfolio', '--db', '--owner-carrier', '--data-root', '--as-of', '--generated-at', '--out']);
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index]!;
    if (flag === '--dry-run' || flag === '--rebuild') {
      const selected = flag === '--dry-run' ? dryRun : rebuild;
      if (selected) throw new PortfolioBatchUsageError(`${flag} was supplied more than once\n${PORTFOLIO_BATCH_USAGE}`);
      if (flag === '--dry-run') dryRun = true;
      else rebuild = true;
      continue;
    }
    if (!valueFlags.has(flag)) throw new PortfolioBatchUsageError(`unknown argument ${flag}\n${PORTFOLIO_BATCH_USAGE}`);
    if (values.has(flag)) throw new PortfolioBatchUsageError(`${flag} was supplied more than once\n${PORTFOLIO_BATCH_USAGE}`);
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) throw new PortfolioBatchUsageError(`${flag} requires a value\n${PORTFOLIO_BATCH_USAGE}`);
    values.set(flag, value);
    index += 1;
  }
  const portfolioId = values.get('--portfolio')?.trim();
  if (portfolioId === undefined || portfolioId.length === 0) throw new PortfolioBatchUsageError(PORTFOLIO_BATCH_USAGE);
  const asOf = values.get('--as-of') ?? null;
  if (asOf !== null && !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
    throw new PortfolioBatchUsageError(`--as-of must be YYYY-MM-DD\n${PORTFOLIO_BATCH_USAGE}`);
  }
  const generatedAt = values.get('--generated-at') ?? null;
  if (generatedAt !== null && (generatedAt.trim().length === 0 || !Number.isFinite(Date.parse(generatedAt)))) {
    throw new PortfolioBatchUsageError(`--generated-at must be a valid ISO instant\n${PORTFOLIO_BATCH_USAGE}`);
  }
  return {
    portfolioId,
    dbPath: values.get('--db') ?? null,
    carrierPath: values.get('--owner-carrier') ?? null,
    dataRoot: values.get('--data-root') ?? null,
    asOf,
    generatedAt,
    dryRun,
    rebuild,
    out: values.get('--out') ?? null,
  };
}

function emptySummary(): PortfolioBatchSummary {
  return {
    total: 0,
    active: 0,
    resolved: 0,
    mintAttempts: 0,
    assessmentsWritten: 0,
    dispositionsRecorded: 0,
    dispositionsUnchanged: 0,
    dispositionsDryRun: 0,
    pending: 0,
    skipped: 0,
    failed: 0,
  };
}

function failure(code: string, message: string, detail: Readonly<Record<string, unknown>> = {}): BatchFailure {
  return { code, message, detail };
}

function operationFailure(code: string, message: string, detail: Readonly<Record<string, unknown>> = {}): BatchOperationResult {
  return {
    ok: false,
    outcome: 'FAILED',
    failure: failure(code, message, detail),
    reportId: null,
    artifactVersion: null,
    verb: null,
    wrote: false,
    detail,
  };
}

function controlResult(outcome: 'PENDING' | 'SKIPPED', reason: BatchFailure | null = null): BatchOperationResult {
  return {
    ok: false,
    outcome,
    failure: reason,
    reportId: null,
    artifactVersion: null,
    verb: null,
    wrote: false,
    detail: {},
  };
}

function fromDisposition(report: HoldingDispositionRunReport): BatchOperationResult {
  return {
    ok: true,
    outcome: report.status,
    failure: null,
    reportId: report.persistence?.headReportId ?? null,
    artifactVersion: report.persistence?.headArtifactVersion ?? null,
    verb: report.disposition.verb,
    wrote: report.persistence?.wrote ?? false,
    detail: {
      portfolioRevision: report.portfolio.revision,
      holdingIndex: report.holding.index,
      issuerId: report.identity.issuerId,
      securityId: report.identity.securityId,
      scopeToken: report.disposition.scopeToken,
    },
  };
}

function fromMint(result: { readonly exitCode: number; readonly summary: MintCliSummary }, requestedIssuer: string): BatchOperationResult {
  const { summary } = result;
  const artifact = summary.artifact;
  const ok = result.exitCode === 0 && summary.status === 'OK';
  return {
    ok,
    outcome: ok ? artifact?.outcome ?? 'OK' : 'FAILED',
    failure: ok || summary.failure === null ? null : failure(summary.failure.code, summary.failure.message),
    reportId: artifact?.reportId ?? null,
    artifactVersion: artifact?.artifactVersion ?? null,
    verb: null,
    wrote: artifact?.wrote ?? false,
    detail: {
      issuerId: summary.identity?.issuerId ?? requestedIssuer,
      scopeToken: artifact?.scopeToken ?? null,
    },
  };
}

function noMint(): BatchHoldingReport['mint'] {
  return { attempted: false, outcome: null, reportId: null, artifactVersion: null, failure: null };
}

function mintReport(result: BatchOperationResult): BatchHoldingReport['mint'] {
  return {
    attempted: true,
    outcome: result.outcome,
    reportId: result.reportId,
    artifactVersion: result.artifactVersion,
    failure: result.failure,
  };
}

function dispositionReport(result: BatchOperationResult): BatchHoldingReport['disposition'] {
  return {
    outcome: result.outcome,
    reportId: result.reportId,
    artifactVersion: result.artifactVersion,
    verb: result.verb,
    failure: result.failure,
  };
}

function portfolioReport(view: G2PortfolioView): PortfolioBatchReport['portfolio'] {
  return {
    portfolioId: view.portfolioId,
    revision: view.revision,
    lastUpdated: view.lastUpdated,
    holdingsCount: view.holdings.length,
    activeHoldingsCount: view.holdings.filter((holding) => holding.active).length,
  };
}

function baseReport(
  generatedAt: string,
  asOf: string,
  dryRun: boolean,
  portfolio: PortfolioBatchReport['portfolio'],
  holdings: readonly BatchHoldingReport[],
  mintAttempts: number,
  assessmentsWritten: number,
  topFailure: BatchFailure | null,
  unexpected = false,
  rebuild = false,
): PortfolioBatchOutcome {
  const summary = {
    ...emptySummary(),
    total: portfolio?.holdingsCount ?? 0,
    active: portfolio?.activeHoldingsCount ?? 0,
    mintAttempts,
    assessmentsWritten,
  };
  let failed = topFailure === null ? 0 : 1;
  for (const holding of holdings) {
    if (holding.disposition.outcome === 'RECORDED') summary.dispositionsRecorded += 1;
    if (holding.disposition.outcome === 'UNCHANGED') summary.dispositionsUnchanged += 1;
    if (holding.disposition.outcome === 'DRY_RUN') summary.dispositionsDryRun += 1;
    if (holding.disposition.outcome === 'PENDING') summary.pending += 1;
    if (holding.disposition.outcome === 'SKIPPED' && holding.disposition.failure === null) summary.skipped += 1;
    const holdingFailed = holding.mint.failure !== null || holding.disposition.failure !== null || holding.disposition.outcome === 'FAILED';
    if (holdingFailed) failed += 1;
  }
  // A preflight failure has no holding rows; do not count it twice when a row also failed.
  if (topFailure !== null && holdings.length === 0) failed = 1;
  summary.failed = failed;
  summary.resolved = holdings.filter((holding) => holding.active && holding.identityState === 'RESOLVED' && holding.issuerId !== null && holding.securityId !== null).length;
  const status = failed > 0 ? 'FAILED' : dryRun ? 'DRY_RUN' : 'OK';
  return {
    exitCode: status === 'OK' || status === 'DRY_RUN' ? 0 : unexpected ? 1 : 2,
    report: {
      schemaVersion: PORTFOLIO_BATCH_SCHEMA,
      status,
      generatedAt,
      asOf,
      dryRun,
      rebuild,
      portfolio,
      holdings,
      summary,
      failure: topFailure,
    },
  };
}

function usageFailure(argv: readonly string[], generatedAt: string): PortfolioBatchOutcome {
  let message = 'invalid portfolio batch arguments';
  try {
    parsePortfolioBatchArgs(argv);
  } catch (cause) {
    message = cause instanceof Error ? cause.message : String(cause);
  }
  return baseReport(
    generatedAt,
    generatedAt.slice(0, 10),
    argv.includes('--dry-run'),
    null,
    [],
    0,
    0,
    failure('USAGE', message),
  );
}

/**
 * Acquire a READ handle without leaving it open while the mint producer initialises or writes the
 * same store. The explicit --db path is temporarily placed in the process environment because the
 * established NP-04 loader reads that server-owned setting; it is restored immediately after acquire.
 */
async function acquireBatchReadPort(
  dbPath: string | null,
  env: NodeJS.ProcessEnv,
  loadPort?: () => Promise<unknown>,
): ReturnType<typeof acquireReadPort> {
  const previous = process.env[NP04_DATABASE_PATH_ENV];
  const configured = dbPath ?? env[NP04_DATABASE_PATH_ENV];
  if (configured === undefined) delete process.env[NP04_DATABASE_PATH_ENV];
  else process.env[NP04_DATABASE_PATH_ENV] = dbPath === null ? configured : resolve(dbPath);
  try {
    return await acquireReadPort(loadPort);
  } finally {
    if (previous === undefined) delete process.env[NP04_DATABASE_PATH_ENV];
    else process.env[NP04_DATABASE_PATH_ENV] = previous;
  }
}

/**
 * Distinguish a confirmed absent store from every other read problem. In particular, a permission
 * error must never look like permission to initialise or overwrite a store.
 */
function batchStoreState(dbPath: string | null, env: NodeJS.ProcessEnv): 'STORE_NOT_FOUND' | 'STORE_UNAVAILABLE' {
  const configured = dbPath ?? env[NP04_DATABASE_PATH_ENV];
  if (configured === undefined || configured.trim().length === 0) return 'STORE_UNAVAILABLE';
  try {
    statSync(resolve(configured));
    return 'STORE_UNAVAILABLE';
  } catch (cause) {
    const code = (cause as NodeJS.ErrnoException).code;
    return code === 'ENOENT' || code === 'ENOTDIR' ? 'STORE_NOT_FOUND' : 'STORE_UNAVAILABLE';
  }
}

function readDatasetSectors(dataRoot: string): ReadonlyMap<string, IssuerSector> {
  const port = openLocalSnapshot({ dataRoot });
  const sectors = new Map<string, IssuerSector>();
  for (const issuer of port.listIssuers()) sectors.set(issuer.issuerId, issuer.sector);
  return sectors;
}

function checkDispositionSubject(
  report: HoldingDispositionRunReport,
  view: G2PortfolioView,
  request: BatchDispositionRequest,
): BatchOperationResult | null {
  if (
    report.portfolio.revision !== view.revision ||
    report.holding.index !== request.holdingIndex ||
    report.identity.issuerId !== request.issuerId ||
    report.identity.securityId !== request.securityId
  ) {
    return operationFailure(
      'BATCH_SUBJECT_MISMATCH',
      'the disposition producer returned a different portfolio revision or holding identity than the batch snapshot',
      {
        expected: {
          revision: view.revision,
          holdingIndex: request.holdingIndex,
          issuerId: request.issuerId,
          securityId: request.securityId,
        },
        actual: {
          revision: report.portfolio.revision,
          holdingIndex: report.holding.index,
          issuerId: report.identity.issuerId,
          securityId: report.identity.securityId,
        },
      },
    );
  }
  return null;
}

/** Production adapters: the actual IID-4 generator and the actual IID-3 mint CLI. */
function productionOperations(
  args: PortfolioBatchArgs,
  env: NodeJS.ProcessEnv,
  dataRoot: string,
  view: G2PortfolioView,
  sources: SourceLoadResult & { readonly available: true },
  owner: ReportsOwnerContext,
  loadPort?: () => Promise<unknown>,
): BatchOperations {
  const datasetDir = resolveDatasetDir({ dataRoot });
  // Read an present dataset once, before the first write. Absence remains roster-only; an unreadable
  // present dataset is a batch preflight failure, never a silent sector fallback.
  const datasetSectors = existsSync(datasetDir) ? readDatasetSectors(dataRoot) : undefined;
  return {
    disposition: async (request) => {
      let acquired: Awaited<ReturnType<typeof acquireReadPort>>;
      try {
        acquired = await acquireBatchReadPort(args.dbPath, env, loadPort);
      } catch (cause) {
        return operationFailure('PERSISTENCE_UNAVAILABLE', cause instanceof Error ? cause.message : String(cause));
      }
      if (acquired.port === null) {
        const storeState = batchStoreState(args.dbPath, env);
        const storeNotFound = storeState === 'STORE_NOT_FOUND';
        return operationFailure(
          'PERSISTENCE_UNAVAILABLE',
          storeNotFound
            ? 'the authoritative NP-04 store does not exist; the mint producer may initialise it when this is a new batch'
            : 'the authoritative NP-04 store could not be read; no assessment mint was authorised by this failure',
          { code: storeState },
        );
      }
      try {
        const report = await generateHoldingDisposition(
          {
            portfolioId: view.portfolioId,
            holding: { kind: 'INDEX', value: request.holdingIndex },
            generatedAt: request.generatedAt,
            asOf: request.asOf,
            dryRun: request.dryRun,
          },
          {
            loadPortfolioView: async () => view,
            loadIdentitySources: () => sources,
            ...(datasetSectors === undefined ? {} : { loadDatasetSectors: () => datasetSectors }),
            dataRoot,
            port: acquired.port,
            owner: { tenantId: owner.tenantId, userId: owner.ownerUserId },
          },
        );
        return checkDispositionSubject(report, view, request) ?? fromDisposition(report);
      } catch (cause) {
        if (cause instanceof HoldingDispositionFailure) {
          return operationFailure(cause.code, cause.message, cause.detail);
        }
        throw cause;
      } finally {
        acquired.release();
      }
    },
    mint: async (request) => {
      const cliArgs = [
        '--issuer', request.issuerId,
        '--data-dir', resolveDatasetDir({ dataRoot }),
        '--identity-dir', runtimeIdentityDir(dataRoot),
        '--generated-at', request.generatedAt,
      ];
      if (args.dbPath !== null) cliArgs.push('--db', args.dbPath);
      if (args.carrierPath !== null) cliArgs.push('--owner-carrier', args.carrierPath);
      if (request.dryRun) cliArgs.push('--dry-run');

      const previous = process.env[NP04_DATABASE_PATH_ENV];
      const configured = args.dbPath ?? env[NP04_DATABASE_PATH_ENV];
      if (configured === undefined) delete process.env[NP04_DATABASE_PATH_ENV];
      else process.env[NP04_DATABASE_PATH_ENV] = args.dbPath === null ? configured : resolve(args.dbPath);
      const openedScopes: Np04PersistenceScope[] = [];
      try {
        const result = await runMintCli(cliArgs, {
          env,
          now: () => new Date(request.generatedAt),
          resolveOwner: () => owner,
          // The mint CLI calls this only at its normal persist step. Keeping the handle scoped here
          // preserves that ordering and closes it before the next disposition opens READ.
          loadPort: async () => {
            const opened = await openNp04Persistence('INITIALISE');
            if (opened !== null) openedScopes.push(opened);
            return opened?.port ?? null;
          },
        });
        return fromMint(result, request.issuerId);
      } finally {
        try {
          for (const opened of openedScopes) opened.release();
        } finally {
          if (previous === undefined) delete process.env[NP04_DATABASE_PATH_ENV];
          else process.env[NP04_DATABASE_PATH_ENV] = previous;
        }
      }
    },
  };
}

/**
 * A missing assessment—or a store that is explicitly confirmed absent—is the only disposition
 * failure that authorises a mint attempt. An existing but unreadable store is not a missing chain:
 * retrying a write against it could hide an integrity or permissions failure.
 */
function needsMint(result: BatchOperationResult): boolean {
  const code = result.failure?.code;
  // The real adapter mirrors this value in both places; accepting either keeps the test seam and
  // third-party adapters from losing the distinction between an absent and an unreadable store.
  const storeCode = result.failure?.detail?.code ?? result.detail.code;
  if (code === 'PERSISTENCE_UNAVAILABLE') return storeCode === 'STORE_NOT_FOUND';
  if (code !== 'ASSESSMENT_UNAVAILABLE') return false;
  // A chain-read integrity failure is not the same as a missing chain. Do not mint over a corrupt
  // chain; only the explicit no-chain/no-version shape is eligible.
  return storeCode === undefined || storeCode === 'CHAIN_NOT_FOUND';
}

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/**
 * Run the batch. Expected per-holding failures are returned in the report and processing continues;
 * an unexpected adapter exception is also isolated to that row, but makes the final exit code 1.
 */
export async function runPortfolioBatch(
  argv: readonly string[],
  deps: PortfolioBatchDependencies = {},
): Promise<PortfolioBatchOutcome> {
  const env = deps.env ?? process.env;
  const clock = deps.now ?? (() => new Date().toISOString());
  const generatedAt = clock();
  let args: PortfolioBatchArgs;
  try {
    args = parsePortfolioBatchArgs(argv);
  } catch {
    return usageFailure(argv, generatedAt);
  }
  const runGeneratedAt = args.generatedAt ?? generatedAt;
  const dataRoot = resolve(args.dataRoot ?? env.IIPS_DATA_DIR ?? resolve(process.cwd(), '.iips-data'));
  const asOf = args.asOf ?? runGeneratedAt.slice(0, 10);
  const ownerEnv = args.carrierPath === null ? env : { ...env, [REPORTS_OWNER_PATH_ENV]: args.carrierPath };
  const owner = (deps.resolveOwner ?? resolveReportsOwnerContext)(ownerEnv);
  if (owner === null) {
    return baseReport(runGeneratedAt, asOf, args.dryRun, null, [], 0, 0,
      failure('OWNER_CONTEXT_UNAVAILABLE', 'no Reports owner context is established; nothing was read or written'));
  }

  let view: G2PortfolioView;
  try {
    view = await (deps.loadPortfolioView ?? createPortfolioViewProvider({ env }))(args.portfolioId);
  } catch (cause) {
    return baseReport(runGeneratedAt, asOf, args.dryRun, null, [], 0, 0,
      failure('PORTFOLIO_UNAVAILABLE', errorMessage(cause), { portfolioId: args.portfolioId }));
  }
  if (view.portfolioId !== args.portfolioId) {
    return baseReport(runGeneratedAt, asOf, args.dryRun, null, [], 0, 0,
      failure('PORTFOLIO_UNAVAILABLE', 'the read channel returned a different portfolio than requested', {
        requested: args.portfolioId,
        returned: view.portfolioId,
      }));
  }

  let loadedSources: SourceLoadResult;
  try {
    loadedSources = (deps.loadIdentitySources ?? loadRuntimeIdentitySources)(dataRoot);
  } catch (cause) {
    return baseReport(runGeneratedAt, asOf, args.dryRun, portfolioReport(view), [], 0, 0,
      failure('IDENTITY_SOURCES_UNAVAILABLE', errorMessage(cause)));
  }
  if (!loadedSources.available) {
    return baseReport(runGeneratedAt, asOf, args.dryRun, portfolioReport(view), [], 0, 0,
      failure('IDENTITY_SOURCES_UNAVAILABLE', 'the versioned identity sources could not be loaded', {
        issues: loadedSources.issues.map((issue) => ({ file: issue.file, code: issue.code, subject: issue.subject })),
      }));
  }
  const sources = loadedSources;
  const identities = resolveHoldingIdentities(view.portfolioId, view.holdings, sources.sources, asOf);

  let operations: BatchOperations;
  try {
    operations = deps.operations ?? productionOperations(args, env, dataRoot, view, sources, owner, deps.loadPort);
  } catch (cause) {
    const code = cause instanceof Error && cause.name === 'FundamentalsBoundaryError' ? 'DATASET_UNAVAILABLE' : 'UNEXPECTED';
    return baseReport(runGeneratedAt, asOf, args.dryRun, portfolioReport(view), [], 0, 0,
      failure(code, errorMessage(cause)), code === 'UNEXPECTED');
  }

  // Two active rows for the same canonical security are not two independent held decisions. Refuse
  // both before any write rather than letting index selectors produce two versions of one chain.
  const securityCounts = new Map<string, number>();
  view.holdings.forEach((holding, index) => {
    const identity = identities[index]!;
    if (!holding.active || identity.state !== 'RESOLVED' || identity.securityId === null) return;
    securityCounts.set(identity.securityId, (securityCounts.get(identity.securityId) ?? 0) + 1);
  });
  const duplicateSecurities = new Set([...securityCounts].filter(([, count]) => count > 1).map(([securityId]) => securityId));

  const holdings: BatchHoldingReport[] = [];
  const mintCache = new Map<string, BatchOperationResult>();
  const knownAssessmentIssuers = new Set<string>();
  const writtenMintIssuers = new Set<string>();
  let mintAttempts = 0;
  let unexpected = false;

  const dispositionSafely = async (request: BatchDispositionRequest): Promise<BatchOperationResult> => {
    try {
      return await operations.disposition(request);
    } catch (cause) {
      unexpected = true;
      return operationFailure('UNEXPECTED', errorMessage(cause));
    }
  };
  const mintSafely = async (request: BatchMintRequest): Promise<BatchOperationResult> => {
    try {
      return await operations.mint(request);
    } catch (cause) {
      unexpected = true;
      return operationFailure('UNEXPECTED', errorMessage(cause));
    }
  };
  const mintOnce = async (issuerId: string): Promise<BatchOperationResult> => {
    const cached = mintCache.get(issuerId);
    if (cached !== undefined) return cached;
    mintAttempts += 1;
    const result = await mintSafely({ issuerId, generatedAt: runGeneratedAt, dryRun: args.dryRun });
    mintCache.set(issuerId, result);
    if (result.wrote) writtenMintIssuers.add(issuerId);
    return result;
  };

  for (let index = 0; index < view.holdings.length; index += 1) {
    const holding: G2HoldingView = view.holdings[index]!;
    const identity: HoldingIdentity = identities[index]!;
    const base = {
      index,
      symbol: holding.symbol,
      isin: effectiveHoldingIsin(holding) ?? identity.isin,
      issuerId: identity.issuerId,
      securityId: identity.securityId,
      identityState: identity.state,
      active: holding.active,
    };
    if (!holding.active) {
      holdings.push({ ...base, mint: noMint(), disposition: dispositionReport(controlResult('SKIPPED')) });
      continue;
    }
    if (identity.state !== 'RESOLVED' || !identity.assessable || identity.issuerId === null || identity.securityId === null) {
      holdings.push({
        ...base,
        mint: noMint(),
        disposition: dispositionReport(controlResult('SKIPPED', failure(
          'IDENTITY_UNRESOLVED',
          'the active holding does not resolve to an assessable listed security',
          { reason: identity.reason, reasonText: identity.reasonText },
        ))),
      });
      continue;
    }
    if (duplicateSecurities.has(identity.securityId)) {
      holdings.push({
        ...base,
        mint: noMint(),
        disposition: dispositionReport(controlResult('SKIPPED', failure(
          'HOLDING_AMBIGUOUS',
          'more than one active portfolio row resolves to this security; no disposition was written for either row',
          { securityId: identity.securityId },
        ))),
      });
      continue;
    }

    const request: BatchDispositionRequest = {
      holdingIndex: index,
      issuerId: identity.issuerId,
      securityId: identity.securityId,
      generatedAt: runGeneratedAt,
      asOf,
      dryRun: args.dryRun,
    };
    let disposition: BatchOperationResult;
    let mint: BatchHoldingReport['mint'] = noMint();
    if (args.rebuild) {
      // Read first even during rebuild. An unreadable existing store is not a missing assessment and
      // must never be bypassed by going straight to INITIALISE. An existing assessment does not
      // suppress the requested mint, but a failed disposition with another cause remains a stop.
      disposition = await dispositionSafely(request);
      if (disposition.ok || needsMint(disposition)) {
        const mintResult = await mintOnce(identity.issuerId);
        mint = mintReport(mintResult);
        if (!mintResult.ok) {
          disposition = controlResult('SKIPPED', mintResult.failure ?? failure('ASSESSMENT_MINT_FAILED', 'the issuer assessment could not be minted'));
        } else if (args.dryRun) {
          // A dry-run mint cannot supply a new assessment to read back. If the initial disposition
          // already succeeded, retain its DRY_RUN result; otherwise the rebuild is pending.
          if (!disposition.ok) disposition = controlResult('PENDING');
        } else if (!disposition.ok || mintResult.wrote) {
          // A changed assessment must be read back before the disposition is refreshed. If the mint
          // was unchanged and the first disposition succeeded, that result is already current.
          disposition = await dispositionSafely(request);
          if (disposition.ok) knownAssessmentIssuers.add(identity.issuerId);
        } else if (disposition.ok) {
          knownAssessmentIssuers.add(identity.issuerId);
        }
      }
    } else {
      disposition = await dispositionSafely(request);
      if (disposition.ok) knownAssessmentIssuers.add(identity.issuerId);

      const mayMint = !knownAssessmentIssuers.has(identity.issuerId) || mintCache.has(identity.issuerId);
      if (!disposition.ok && needsMint(disposition) && mayMint) {
        const mintResult = await mintOnce(identity.issuerId);
        mint = mintReport(mintResult);
        if (!mintResult.ok) {
          disposition = controlResult('SKIPPED', mintResult.failure ?? failure('ASSESSMENT_MINT_FAILED', 'the issuer assessment could not be minted'));
        } else if (args.dryRun) {
          disposition = controlResult('PENDING');
        } else {
          disposition = await dispositionSafely(request);
          if (disposition.ok) knownAssessmentIssuers.add(identity.issuerId);
        }
      }
    }

    holdings.push({ ...base, mint, disposition: dispositionReport(disposition) });
  }

  return baseReport(runGeneratedAt, asOf, args.dryRun, portfolioReport(view), holdings, mintAttempts, writtenMintIssuers.size, null, unexpected, args.rebuild);
}

/** Operator-facing stderr lines; stdout and --out carry the complete machine-readable report. */
export function portfolioBatchSummaryLines(report: PortfolioBatchReport): readonly string[] {
  const lines: string[] = [];
  if (report.failure !== null) lines.push(`STOPPED ${report.failure.code}: ${report.failure.message}`);
  for (const holding of report.holdings) {
    const mint = holding.mint.attempted ? holding.mint.outcome ?? 'ATTEMPTED' : 'not-needed';
    const failure = holding.mint.failure ?? holding.disposition.failure;
    lines.push(
      `${holding.disposition.outcome.padEnd(9)} #${holding.index} ${holding.symbol} ` +
      `issuer=${holding.issuerId ?? 'unresolved'} mint=${mint} disposition=${holding.disposition.outcome}` +
      (failure === null ? '' : ` failure=${failure.code}`),
    );
  }
  lines.push(
    `SUMMARY holdings=${report.summary.total} active=${report.summary.active} mintAttempts=${report.summary.mintAttempts} ` +
    `assessmentsWritten=${report.summary.assessmentsWritten} recorded=${report.summary.dispositionsRecorded} ` +
    `unchanged=${report.summary.dispositionsUnchanged} pending=${report.summary.pending} failed=${report.summary.failed}`,
  );
  return lines;
}

const invokedDirectly = process.argv[1] !== undefined && /generate-portfolio-dispositions\.(ts|js)$/.test(process.argv[1]);
if (invokedDirectly) {
  const argv = process.argv.slice(2);
  void runPortfolioBatch(argv)
    .then(({ exitCode, report }) => {
      const outIndex = argv.indexOf('--out');
      const out = outIndex === -1 ? null : argv[outIndex + 1] ?? null;
      const text = `${JSON.stringify(report, null, 2)}\n`;
      if (out !== null) {
        mkdirSync(dirname(resolve(out)), { recursive: true });
        writeFileSync(resolve(out), text, 'utf8');
      }
      process.stdout.write(text);
      for (const line of portfolioBatchSummaryLines(report)) process.stderr.write(`${line}\n`);
      process.exitCode = exitCode;
    })
    .catch((cause: unknown) => {
      process.stderr.write(`FAIL ${errorMessage(cause)}\n`);
      process.exitCode = 1;
    })
    .finally(() => {
      releaseAllNp04Databases();
    });
}
