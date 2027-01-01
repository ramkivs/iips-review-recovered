#!/usr/bin/env tsx
/**
 * Phase 2 vertical slice — operator CLI: ONE governed holding through the engine-execution chain.
 *
 *   npx tsx server/investment/cli/generate-holding-engine-assessment.ts \
 *     --data-root <dir> --as-of <YYYY-MM-DD> \
 *     (--isin <ISIN> | --symbol <SYM> [--exchange <NSE|BSE>]) \
 *     [--engine-version <1.0.0|3.0.0>] [--dataset-dir <dir>] \
 *     [--portfolio-id <id>] [--revision <n>] [--read-source <label>] \
 *     [--quantity <n>] [--weight-percentage <n>] [--out <file>]
 *
 * The chain is the production one, with no HTTP surface and no store writes:
 *
 *   G2 holding → `toHoldingObservation` (sources.ts, reused verbatim)
 *     → `identityInputOf` → `resolveIdentity` (W08, over the runtime identity sources)
 *     → `toPortfolioHoldingEvidence` (portfolioEngineEvidence.ts)
 *     → `executeIssuerEngine`, which routes (`routeEngine`), qualifies
 *       (`prepareEngineExecution`) and dispatches through `versionAwareEngineExecutor`.
 *
 * Engine version discipline: `--engine-version` omitted means `1.0.0` for the issuer's sector
 * engine (the registry route's default). `3.0.0` runs only when explicitly requested, and a
 * refused `3.0.0` stays refused — it is never answered by `1.0.0`.
 *
 * The holding is supplied by explicit flags for this slice (the dispositions CLI's IPC/G2
 * snapshot read is a later phase); the flags are assembled into a `G2HoldingView` and then flow
 * through the identical observation/resolution path a governed read would. The revision evidence
 * is likewise operator-declared and labelled as such (`--read-source`).
 *
 * Exit codes: 0 = EXECUTED, 1 = REFUSED (named) or FAILED (sources/dataset unavailable),
 * 2 = command line wrong. The JSON report prints to stdout and, with `--out`, to that file.
 * Nothing is persisted: no assessment artifact, no store row.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { loadRuntimeIdentitySources, runtimeIdentityDir } from '../../../../iips-platform/src/investment/identity/runtime';
import type { SourceLoadResult } from '../../../../iips-platform/src/investment/identity/sources';
import { identityInputOf, resolveIdentity } from '../../../../iips-platform/src/investment/identity/resolver';
import { executeIssuerEngine, versionAwareEngineExecutor } from '../../../../iips-platform/src/investment/execution';
import type { EngineVersionSelection, ExecutionRefusalCode, PortfolioHoldingEvidence } from '../../../../iips-platform/src/investment/execution/types';
import { TRACKED_ENGINE_PROFILES } from '../../../../iips-platform/src/investment/qualification';
import { readDataset } from '../../../../iips-platform/src/investment/ingestion/writer';
import { resolveDatasetDir } from '../../../../iips-platform/src/investment/port/localSnapshotStore';
import type { G2HoldingView } from '../../user-portfolio/userPortfolioContract.js';
import { toHoldingObservation } from '../sources.js';
import { toPortfolioHoldingEvidence } from '../portfolioEngineEvidence.js';

export const HOLDING_ENGINE_SCHEMA = 'phase2/holding-engine-assessment/1' as const;

export const HOLDING_ENGINE_USAGE =
  'usage: npx tsx server/investment/cli/generate-holding-engine-assessment.ts ' +
  '--data-root <dir> --as-of <YYYY-MM-DD> (--isin <ISIN> | --symbol <SYM> [--exchange <NSE|BSE>]) ' +
  '[--engine-version <1.0.0|3.0.0>] [--dataset-dir <dir>] [--portfolio-id <id>] [--revision <n>] ' +
  '[--observed-at <iso>] [--quantity <n>] [--weight-percentage <n>] [--out <file>]';

export interface HoldingEngineArgs {
  readonly dataRoot: string;
  readonly datasetDir: string | null;
  readonly asOf: string;
  readonly portfolioId: string;
  readonly revision: number;
  readonly observedAt: string;
  readonly readSource: string;
  readonly isin: string | null;
  readonly symbol: string | null;
  readonly exchange: 'NSE' | 'BSE' | null;
  readonly quantity: number;
  readonly weightPercentage: number;
  /** Absent means the route default `1.0.0`; never widened implicitly. */
  readonly engineVersion: '1.0.0' | '3.0.0' | null;
  readonly out: string | null;
}

export interface HoldingEngineReport {
  readonly schemaVersion: typeof HOLDING_ENGINE_SCHEMA;
  readonly status: 'EXECUTED' | 'REFUSED' | 'FAILED';
  readonly asOf: string;
  readonly engineVersionRequested: string;
  readonly holding: {
    readonly symbol: string | null;
    readonly isin: string | null;
    readonly exchange: string | null;
    readonly quantity: number | null;
  };
  readonly identity: {
    readonly state: string | null;
    readonly resolutionBasis: string | null;
    readonly issuerId: string | null;
    readonly securityId: string | null;
    readonly listingId: string | null;
    readonly assessable: boolean | null;
    readonly reason: string | null;
  } | null;
  readonly execution: {
    readonly engineId: string;
    readonly engineVersion: string;
    readonly calibrationVersion: string;
    readonly verdict: string | null;
    readonly composite: number | null;
    readonly outputState: string;
    readonly requestId: string;
    readonly inputDigest: string;
    readonly qualificationDigest: string;
    readonly contentDigest: string;
    readonly datasetVersion: string | null;
    readonly periodEnd: string | null;
    readonly statementScope: string | null;
    readonly securityId: string | null;
    readonly listingId: string | null;
    readonly resolutionBasis: string | null;
  } | null;
  readonly refusal: {
    readonly code: string;
    readonly detail: string;
    readonly engineId: string | null;
    readonly qualificationState: string | null;
    readonly fieldRefusals: readonly { readonly field: string; readonly outcome: string; readonly codes: readonly string[] }[];
  } | null;
  readonly failure: { readonly code: string; readonly message: string } | null;
}

export interface HoldingEngineOutcome {
  readonly exitCode: number;
  readonly report: HoldingEngineReport;
}

export class HoldingEngineUsageError extends Error {}

const VALUE_FLAGS = new Set([
  '--data-root', '--dataset-dir', '--as-of', '--portfolio-id', '--revision', '--observed-at',
  '--read-source', '--isin', '--symbol', '--exchange', '--quantity', '--weight-percentage',
  '--engine-version', '--out',
]);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Parse without accepting a misspelled flag as a silently ignored option. Throws on any misuse. */
export function parseHoldingEngineArgs(argv: readonly string[]): HoldingEngineArgs {
  const values = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]!;
    if (!VALUE_FLAGS.has(token)) throw new HoldingEngineUsageError(`unknown argument ${token}`);
    if (values.has(token)) throw new HoldingEngineUsageError(`${token} was supplied more than once`);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) throw new HoldingEngineUsageError(`${token} requires a value`);
    values.set(token, value);
    i += 1;
  }
  const required = (flag: string): string => {
    const value = values.get(flag);
    if (value === undefined) throw new HoldingEngineUsageError(`${flag} is required`);
    return value;
  };
  const asOf = required('--as-of');
  if (!ISO_DATE.test(asOf) || Number.isNaN(Date.parse(asOf))) {
    throw new HoldingEngineUsageError(`--as-of must be a YYYY-MM-DD date; received ${asOf}`);
  }
  const isin = values.get('--isin') ?? null;
  const symbol = values.get('--symbol') ?? null;
  if (isin === null && symbol === null) {
    throw new HoldingEngineUsageError('supply --isin and/or --symbol to identify the holding');
  }
  const exchangeRaw = values.get('--exchange') ?? null;
  if (exchangeRaw !== null && exchangeRaw !== 'NSE' && exchangeRaw !== 'BSE') {
    throw new HoldingEngineUsageError(`--exchange must be NSE or BSE; received ${exchangeRaw}`);
  }
  const engineVersionRaw = values.get('--engine-version') ?? null;
  if (engineVersionRaw !== null && engineVersionRaw !== '1.0.0' && engineVersionRaw !== '3.0.0') {
    throw new HoldingEngineUsageError(`--engine-version must be 1.0.0 or 3.0.0; received ${engineVersionRaw}`);
  }
  const revisionRaw = values.get('--revision') ?? '1';
  const revision = Number(revisionRaw);
  if (!Number.isInteger(revision) || revision < 1) {
    throw new HoldingEngineUsageError(`--revision must be a positive integer; received ${revisionRaw}`);
  }
  const quantity = Number(values.get('--quantity') ?? '1');
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new HoldingEngineUsageError(`--quantity must be a positive number; received ${values.get('--quantity') ?? '1'}`);
  }
  const weightPercentage = Number(values.get('--weight-percentage') ?? '100');
  if (!Number.isFinite(weightPercentage) || weightPercentage < 0) {
    throw new HoldingEngineUsageError(`--weight-percentage must be a non-negative number; received ${values.get('--weight-percentage') ?? '100'}`);
  }
  const observedAt = values.get('--observed-at') ?? `${asOf}T00:00:00.000Z`;
  if (Number.isNaN(Date.parse(observedAt))) {
    throw new HoldingEngineUsageError(`--observed-at must be an ISO timestamp; received ${observedAt}`);
  }
  return Object.freeze({
    dataRoot: required('--data-root'),
    datasetDir: values.get('--dataset-dir') ?? null,
    asOf,
    portfolioId: values.get('--portfolio-id') ?? 'phase2-vertical-slice',
    revision,
    observedAt,
    readSource: values.get('--read-source') ?? 'phase2-slice-cli explicit holding flags (not a G2 IPC read)',
    isin,
    symbol,
    exchange: exchangeRaw as 'NSE' | 'BSE' | null,
    quantity,
    weightPercentage,
    engineVersion: engineVersionRaw as '1.0.0' | '3.0.0' | null,
    out: values.get('--out') ?? null,
  });
}

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function baseReport(args: HoldingEngineArgs): HoldingEngineReport {
  return {
    schemaVersion: HOLDING_ENGINE_SCHEMA,
    status: 'FAILED',
    asOf: args.asOf,
    engineVersionRequested: args.engineVersion ?? '1.0.0 (route default; not requested)',
    holding: { symbol: args.symbol, isin: args.isin, exchange: args.exchange, quantity: args.quantity },
    identity: null,
    execution: null,
    refusal: null,
    failure: null,
  };
}

/**
 * The identity gate, mirroring `identityRefusalCode` in the platform execution module
 * (execute.ts): the single-issuer executor does not gate, so the slice refuses here by the
 * same names before anything is attempted.
 */
function identityGate(evidence: PortfolioHoldingEvidence): { code: ExecutionRefusalCode; detail: string } | null {
  if (evidence.issuerId !== null && evidence.identityState === 'RESOLVED' && evidence.securityId !== null && evidence.assessable) {
    return null;
  }
  const reason = evidence.reason ?? 'no further reason was published';
  if (evidence.identityState === 'RESOLVED' && !evidence.assessable) {
    return { code: 'HOLDING_NOT_ASSESSABLE', detail: `Holding ${evidence.holdingIndex} resolved to an issuer but carries no assessable listing (${reason}).` };
  }
  if (evidence.identityState.startsWith('AMBIGUOUS') || evidence.identityState === 'ISSUER_KEY_CONFLICT') {
    return { code: 'HOLDING_IDENTITY_AMBIGUOUS', detail: `Holding ${evidence.holdingIndex} is ambiguous under the identity contract (${reason}); the execution path refuses to choose.` };
  }
  if (evidence.identityState.startsWith('REJECTED')) {
    return { code: 'HOLDING_IDENTITY_REJECTED', detail: `Holding ${evidence.holdingIndex} was rejected by the identity contract (${reason}).` };
  }
  return { code: 'HOLDING_IDENTITY_UNRESOLVED', detail: `Holding ${evidence.holdingIndex} did not resolve to an issuer (${evidence.identityState}; ${reason}).` };
}

/** Assemble the explicit-flag holding into the G2 row shape the observation layer consumes. */
export function holdingFromArgs(args: HoldingEngineArgs): G2HoldingView {
  return Object.freeze({
    symbol: args.symbol ?? '',
    companyId: 'phase2-slice',
    ...(args.isin !== null ? { isin: args.isin } : {}),
    ...(args.exchange !== null ? { exchange: args.exchange } : {}),
    quantity: args.quantity,
    averageBuyPrice: 0,
    currentPrice: 0,
    marketValue: 0,
    weightPercentage: args.weightPercentage,
    active: true,
    sourceBroker: 'phase2-slice-cli',
    lineageDigest: 'phase2-slice',
  });
}

export interface HoldingEngineDependencies {
  readonly loadIdentitySources?: (dataRoot: string) => SourceLoadResult;
  readonly readDatasetAt?: (datasetDir: string) => ReturnType<typeof readDataset>;
}

/** Run the slice. Pure of process concerns: no stdout, no writes except the caller's `--out`. */
export function runHoldingEngineAssessment(
  args: HoldingEngineArgs,
  deps: HoldingEngineDependencies = {},
): HoldingEngineOutcome {
  const report = baseReport(args);

  let loaded: SourceLoadResult;
  try {
    loaded = (deps.loadIdentitySources ?? loadRuntimeIdentitySources)(args.dataRoot);
  } catch (cause) {
    return { exitCode: 1, report: { ...report, failure: { code: 'IDENTITY_SOURCES_UNAVAILABLE', message: errorMessage(cause) } } };
  }
  if (!loaded.available) {
    const issues = loaded.issues.map((issue) => `${issue.file} ${issue.code} [${issue.subject}] ${issue.detail}`).join('; ');
    return {
      exitCode: 1,
      report: {
        ...report,
        failure: {
          code: 'IDENTITY_SOURCES_UNAVAILABLE',
          message: `the identity sources at ${runtimeIdentityDir(args.dataRoot)} could not be loaded: ${issues}`,
        },
      },
    };
  }

  const datasetDir = args.datasetDir ?? resolveDatasetDir({ dataRoot: args.dataRoot });
  let dataset: ReturnType<typeof readDataset>;
  try {
    dataset = (deps.readDatasetAt ?? readDataset)(datasetDir);
  } catch (cause) {
    return { exitCode: 1, report: { ...report, failure: { code: 'DATASET_UNAVAILABLE', message: errorMessage(cause) } } };
  }
  const { content, manifest } = dataset;

  const holding = holdingFromArgs(args);
  const observation = toHoldingObservation(args.portfolioId, holding, 0, args.revision);
  const resolution = resolveIdentity(identityInputOf(observation), { sources: loaded.sources, asOf: args.asOf });
  const evidence = toPortfolioHoldingEvidence({ holdingIndex: 0, holding, observation, resolution });
  const identity = {
    state: resolution.state,
    resolutionBasis: resolution.resolutionBasis,
    issuerId: resolution.issuerId,
    securityId: resolution.securityId,
    listingId: resolution.listingId,
    assessable: evidence.assessable,
    reason: evidence.reason,
  };

  const gate = identityGate(evidence);
  if (gate !== null) {
    return {
      exitCode: 1,
      report: {
        ...report,
        status: 'REFUSED',
        identity,
        refusal: { code: gate.code, detail: gate.detail, engineId: null, qualificationState: null, fieldRefusals: [] },
      },
    };
  }

  const issuerId = evidence.issuerId!;
  const datasetIssuer = content.issuers.find((candidate) => candidate.issuerId === issuerId);
  const sectorEngineId =
    datasetIssuer !== undefined && datasetIssuer.sector !== null && datasetIssuer.sector !== 'UNCLASSIFIED'
      ? TRACKED_ENGINE_PROFILES.find((profile) => profile.sectorFamily === datasetIssuer.sector)?.engineId
      : undefined;
  const engineVersions: EngineVersionSelection | undefined =
    args.engineVersion !== null && sectorEngineId !== undefined
      ? { [sectorEngineId]: args.engineVersion }
      : undefined;

  const result = executeIssuerEngine({
    content,
    issuerId,
    asOf: args.asOf,
    portfolio: {
      portfolioId: args.portfolioId,
      revision: args.revision,
      readSource: args.readSource,
      observedAt: args.observedAt,
    },
    holding: evidence,
    datasetVersion: manifest.datasetVersion,
    executor: versionAwareEngineExecutor(),
    ...(engineVersions === undefined ? {} : { engineVersions }),
  });

  if (result.record === null) {
    const refusal = result.refusal!;
    return {
      exitCode: 1,
      report: {
        ...report,
        status: 'REFUSED',
        identity,
        refusal: {
          code: refusal.code,
          detail: refusal.detail,
          engineId: refusal.engineId,
          qualificationState: refusal.qualificationState,
          fieldRefusals: refusal.fieldRefusals,
        },
      },
    };
  }

  const record = result.record;
  return {
    exitCode: 0,
    report: {
      ...report,
      status: 'EXECUTED',
      identity,
      execution: {
        engineId: record.engineId,
        engineVersion: record.engineVersion,
        calibrationVersion: record.calibrationVersion,
        verdict: record.output.verdict,
        composite: record.output.composite,
        outputState: record.output.state,
        requestId: record.requestId,
        inputDigest: record.inputDigest,
        qualificationDigest: record.qualificationDigest,
        contentDigest: record.contentDigest,
        datasetVersion: record.datasetVersion,
        periodEnd: record.periodEnd,
        statementScope: record.statementScope,
        securityId: record.securityId,
        listingId: record.listingId,
        resolutionBasis: record.resolutionBasis,
      },
    },
  };
}

/** Parse + run, mapping a usage error to exit code 2 with a FAILED report skeleton. */
export function runHoldingEngineAssessmentCli(argv: readonly string[]): HoldingEngineOutcome {
  let args: HoldingEngineArgs;
  try {
    args = parseHoldingEngineArgs(argv);
  } catch (cause) {
    if (cause instanceof HoldingEngineUsageError) {
      return {
        exitCode: 2,
        report: {
          schemaVersion: HOLDING_ENGINE_SCHEMA,
          status: 'FAILED',
          asOf: '',
          engineVersionRequested: '',
          holding: { symbol: null, isin: null, exchange: null, quantity: null },
          identity: null,
          execution: null,
          refusal: null,
          failure: { code: 'USAGE', message: `${cause.message}. ${HOLDING_ENGINE_USAGE}` },
        },
      };
    }
    throw cause;
  }
  return runHoldingEngineAssessment(args);
}

const invokedDirectly =
  process.argv[1] !== undefined && /generate-holding-engine-assessment\.(ts|js)$/.test(process.argv[1]);
if (invokedDirectly) {
  const outcome = runHoldingEngineAssessmentCli(process.argv.slice(2));
  console.log(JSON.stringify(outcome.report, null, 2));
  if (outcome.exitCode !== 2) {
    try {
      const args = parseHoldingEngineArgs(process.argv.slice(2));
      if (args.out !== null) {
        mkdirSync(dirname(args.out), { recursive: true });
        writeFileSync(args.out, `${JSON.stringify(outcome.report, null, 2)}\n`, 'utf8');
      }
    } catch {
      // Usage already reported above with exit code 2; nothing to write.
    }
  }
  process.exitCode = outcome.exitCode;
}
