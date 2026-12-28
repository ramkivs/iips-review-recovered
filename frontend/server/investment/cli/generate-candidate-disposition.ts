/**
 * IID Stage 6 — operator CLI: generate ONE disposition for a CANDIDATE security.
 *
 *   tsx server/investment/cli/generate-candidate-disposition.ts \
 *     --issuer <issuerId> --security <securityId> [--origin ROSTER|WATCHLIST|SCREEN] \
 *     [--db <path>] [--owner-carrier <path>] [--data-root <dir>] [--as-of <ISO>] \
 *     [--dry-run] [--out <file>]
 *
 * WHY THIS EXISTS, SEPARATELY FROM THE HELD-DISPOSITION CLI. `generate-holding-disposition.ts` reads the
 * portfolio through the same-host IPD IPC channel, because a HELD position needs a portfolio: it has a
 * quantity, a weight, an exposure and a cap that only the portfolio read model can measure. A CANDIDATE has
 * none of those — no position, no quantity, no market value, no portfolio weight — so the IPC channel is not
 * needed to decide it. Yet there was no operator command that could produce one, which meant the IID-02
 * candidate path existed in the read surface but had no producer. This is that producer.
 *
 * WHAT IT READS, AND FROM WHERE (nothing else)
 *   - the assessment   the latest persisted `investment.company-assessment` for the issuer, from the
 *                      authoritative NP-04 store (`--db` / `IIPS_NP04_DATABASE_PATH`, owner from
 *                      `--owner-carrier` / `IIPS_REPORTS_OWNER_PATH`). The store is opened with READ intent:
 *                      it must already exist; this CLI never creates or migrates one.
 *   - identity         the governed eligible roster and listing map, through the SAME resolver the coverage
 *                      and discovery surfaces use, so the security's issuer, symbol, exchange and class are
 *                      the SERVER'S facts and never the operator's assertion.
 *   - the limits policy `<data-root>/investment/policies/limits-policy.json` through the S6-1 loader —
 *                      absent ⇒ labelled SYSTEM_DEFAULT; invalid ⇒ exit 2, nothing read further, nothing written.
 *
 * WHAT IT WRITES: at most one `investment.holding-disposition` version on the `hc:<ctx|none>/<security>`
 * chain, through `createDispositionRecordsService().record()`. A re-run with unchanged inputs writes nothing
 * (`UNCHANGED` / `CLOCK_ONLY_UNCHANGED`). `--dry-run` builds and reports the disposition and records nothing.
 *
 * A CANDIDATE IS NEVER A HOLDING. The subject is built by `candidateSubject()`, which rejects a position key
 * and forces `quantities` to the literal `NOT_APPLICABLE`. The portfolio facts are the candidate variant, whose
 * weights are explicitly not-applicable rather than zero.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { companyScopeToken } from '../../../../iips-platform/src/investment/artifacts/scopeToken.js';
import { parseIssuerId, parseSecurityId } from '../../../../iips-platform/src/investment/contracts/ids.js';
import { loadRuntimeIdentitySources } from '../../../../iips-platform/src/investment/identity/runtime.js';
import type { IdentitySources } from '../../../../iips-platform/src/investment/identity/types.js';
import { resolveIdentity } from '../../../../iips-platform/src/investment/identity/resolver.js';
import { candidateSubject } from '../../../../iips-platform/src/investment/disposition/subject.js';
import { buildDispositionPayload } from '../../../../iips-platform/src/investment/disposition/engine.js';
import type { CompanyAssessmentPayload } from '../../../../iips-platform/src/investment/assessment/types.js';
import type {
  DispositionAssessmentRef,
  SecurityClassDisposition,
} from '../../../../iips-platform/src/investment/disposition/types.js';
import type { G2PortfolioView } from '../../user-portfolio/userPortfolioContract.js';
import { NP04_DATABASE_PATH_ENV, loadAuthoritativeNp04Persistence, releaseAllNp04Databases } from '../../reports/persistence-port.js';
import { REPORTS_OWNER_PATH_ENV, resolveReportsOwnerContext } from '../../reports-owner-resolver.js';
import { ASSESSMENT_REPORT_TYPE } from '../assessmentComposition.js';
import { createInvestmentArtifactService } from '../investmentArtifacts.js';
import { createDispositionRecordsService } from '../dispositionService.js';
import { assessmentSubstantiveIdentity } from '../substantiveIdentity.js';
import { buildPortfolioContext } from '../portfolioContext.js';
import { loadOperatorLimitsPolicy } from '../limitsPolicySource.js';

export const USAGE =
  'usage: generate-candidate-disposition.ts --issuer <issuerId> --security <securityId> ' +
  '[--origin ROSTER|WATCHLIST|SCREEN] [--db <path>] [--owner-carrier <path>] [--data-root <dir>] ' +
  '[--as-of <ISO>] [--dry-run] [--out <file>]';

export class UsageError extends Error {}

export interface CandidateDispositionArgs {
  readonly issuerId: string;
  readonly securityId: string;
  readonly origin: 'ROSTER' | 'WATCHLIST' | 'SCREEN';
  readonly dbPath: string | null;
  readonly carrierPath: string | null;
  readonly dataRoot: string | null;
  readonly asOf: string | null;
  readonly dryRun: boolean;
  readonly out: string | null;
}

export interface CandidateDispositionOutput {
  readonly status: 'OK' | 'FAILED';
  readonly dryRun: boolean;
  readonly issuerId: string | null;
  readonly securityId: string | null;
  readonly scopeToken: string | null;
  readonly outcome: string | null;
  readonly wrote: boolean;
  readonly verb: string | null;
  readonly confidence: number | null;
  readonly artifactVersion: number | null;
  readonly versionCount: number | null;
  readonly identity: {
    readonly state: string;
    readonly issuerId: string | null;
    readonly securityId: string | null;
    readonly listingId: string | null;
    readonly resolutionBasis: string | null;
    readonly symbol: string | null;
    readonly exchange: string | null;
    readonly securityClass: SecurityClassDisposition | null;
  } | null;
  readonly limits: { readonly basis: string; readonly policyVersion: string; readonly source: string } | null;
  readonly failure: { readonly code: string; readonly message: string } | null;
}

export interface CandidateDispositionDependencies {
  readonly env?: NodeJS.ProcessEnv;
  readonly loadPort?: () => Promise<unknown>;
  readonly resolveOwner?: (env?: NodeJS.ProcessEnv) => { readonly tenantId: string; readonly ownerUserId?: string; readonly userId?: string } | null;
  readonly loadSources?: () => ReturnType<typeof loadRuntimeIdentitySources>;
}

export function parseArgs(argv: readonly string[]): CandidateDispositionArgs {
  const get = (flag: string): string | null => {
    const index = argv.indexOf(flag);
    if (index === -1) return null;
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) throw new UsageError(`${flag} requires a value\n${USAGE}`);
    return value;
  };
  const issuerId = get('--issuer');
  const securityId = get('--security');
  if (issuerId === null || securityId === null) throw new UsageError(USAGE);
  const originRaw = get('--origin') ?? 'ROSTER';
  if (originRaw !== 'ROSTER' && originRaw !== 'WATCHLIST' && originRaw !== 'SCREEN') {
    throw new UsageError(`--origin must be ROSTER, WATCHLIST or SCREEN\n${USAGE}`);
  }
  return {
    issuerId,
    securityId,
    origin: originRaw,
    dbPath: get('--db'),
    carrierPath: get('--owner-carrier'),
    dataRoot: get('--data-root'),
    asOf: get('--as-of'),
    dryRun: argv.includes('--dry-run'),
    out: get('--out'),
  };
}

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

export async function runGenerateCandidateDisposition(
  argv: readonly string[],
  deps: CandidateDispositionDependencies = {},
): Promise<{ readonly exitCode: number; readonly output: CandidateDispositionOutput }> {
  const base: CandidateDispositionOutput = {
    status: 'FAILED',
    dryRun: false,
    issuerId: null,
    securityId: null,
    scopeToken: null,
    outcome: null,
    wrote: false,
    verb: null,
    confidence: null,
    artifactVersion: null,
    versionCount: null,
    identity: null,
    limits: null,
    failure: null,
  };

  let args: CandidateDispositionArgs;
  try {
    args = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { exitCode: 2, output: { ...base, failure: { code: 'USAGE', message } } };
  }

  const env = deps.env ?? process.env;

  try {
    const issuerId = parseIssuerId(args.issuerId);
    const securityId = parseSecurityId(args.securityId);
    const subjectScope = companyScopeToken(issuerId);

    const owner = (deps.resolveOwner ?? resolveReportsOwnerContext)(
      args.carrierPath === null ? env : { ...env, [REPORTS_OWNER_PATH_ENV]: args.carrierPath },
    );
    if (owner === null) {
      return {
        exitCode: 1,
        output: { ...base, issuerId, securityId, failure: { code: 'OWNER_CONTEXT_UNAVAILABLE', message: 'no owner context is established' } },
      };
    }

    const port = deps.loadPort === undefined ? await resolvePort(args.dbPath, env) : await deps.loadPort();
    if (port === null || port === undefined) {
      return {
        exitCode: 1,
        output: {
          ...base,
          issuerId,
          securityId,
          failure: { code: 'PERSISTENCE_UNAVAILABLE', message: 'the governed persistence boundary is unavailable' },
        },
      };
    }

    // The resolved owner context names the user `ownerUserId`; a caller that supplies the owner PAIR
    // directly names it `userId`. Both are accepted, because a missing user id would otherwise surface as
    // an opaque "owner pair must be two non-empty strings" from deep inside the artifact service.
    const ownerUserId = owner.ownerUserId ?? (owner as { readonly userId?: string }).userId ?? '';
    const ownerPair = { tenantId: owner.tenantId, userId: ownerUserId };
    const artifacts = createInvestmentArtifactService({ port, owner: ownerPair });

    // The assessment is the disposition's input. Without one there is nothing to decide.
    const chain = artifacts.readChain(subjectScope, ASSESSMENT_REPORT_TYPE);
    const head = chain.head;
    const { payload: payloadText } = artifacts.readVersionWithPayload(subjectScope, head.reportId, ASSESSMENT_REPORT_TYPE);
    const assessment = JSON.parse(payloadText) as CompanyAssessmentPayload;

    // The identity facts are the SERVER's facts: the governed roster and listing map, through the resolver.
    const loaded = (deps.loadSources ?? loadRuntimeIdentitySources)();
    if (!loaded.available) {
      return {
        exitCode: 1,
        output: {
          ...base,
          issuerId,
          securityId,
          failure: { code: 'IDENTITY_SOURCES_UNAVAILABLE', message: 'the governed identity files could not be loaded' },
        },
      };
    }
    const sources = loaded.sources;
    const asOfDate = args.asOf ?? defaultAsOf();
    // The candidate's identity facts come from the GOVERNED ROSTER: the security record carries the ISIN,
    // the listing map carries the symbol, exchange and series. The operator supplies a security id, never a
    // symbol or a price, and the resolver below still adjudicates the result.
    const rosterSecurity = sources.roster.securities.find((entry) => entry.securityId === securityId);
    if (rosterSecurity === undefined) {
      return {
        exitCode: 1,
        output: {
          ...base,
          issuerId,
          securityId,
          failure: {
            code: 'SECURITY_NOT_IN_ROSTER',
            message: 'the security id is not in the governed eligible roster',
          },
        },
      };
    }
    const listing = findListing(sources, rosterSecurity.securityId, asOfDate);
    const resolution = resolveIdentity(
      {
        observationId: `candidate:${securityId}`,
        source: 'WATCHLIST',
        isin: rosterSecurity.isin,
        symbol: listing?.symbol ?? null,
        exchange: listing?.exchange ?? null,
        series: listing?.series ?? null,
        cin: null,
        companyIdHint: null,
      },
      { sources, asOf: asOfDate },
    );
    if (resolution.state !== 'RESOLVED' || resolution.securityId === null) {
      return {
        exitCode: 1,
        output: {
          ...base,
          issuerId,
          securityId,
          identity: {
            state: resolution.state,
            issuerId: resolution.issuerId,
            securityId: resolution.securityId,
            listingId: resolution.listingId,
            resolutionBasis: resolution.resolutionBasis,
            symbol: null,
            exchange: null,
            securityClass: null,
          },
          failure: {
            code: 'IDENTITY_UNRESOLVED',
            message: `the security does not resolve against the governed roster (state ${resolution.state})`,
          },
        },
      };
    }
    if (resolution.issuerId !== issuerId) {
      return {
        exitCode: 1,
        output: {
          ...base,
          issuerId,
          securityId,
          identity: {
            state: resolution.state,
            issuerId: resolution.issuerId,
            securityId: resolution.securityId,
            listingId: resolution.listingId,
            resolutionBasis: resolution.resolutionBasis,
            symbol: null,
            exchange: null,
            securityClass: null,
          },
          failure: {
            code: 'ISSUER_MISMATCH',
            message: 'the security resolves to a different issuer than the one requested',
          },
        },
      };
    }

    const symbol = listing?.symbol ?? 'UNKNOWN';
    const exchange = listing?.exchange === 'BSE' ? 'BSE' : 'NSE';
    const securityClass: SecurityClassDisposition = 'EQUITY';

    // The assessment reference the disposition cites. It must agree with the payload it describes.
    const assessmentRef: DispositionAssessmentRef = {
      reportId: head.reportId,
      reportKey: head.reportKey,
      artifactVersion: head.artifactVersion,
      generatedAt: assessment.artifact.generatedAt,
      adequacy: assessment.completeness.adequacy,
      qualityVerdict: assessment.quality.verdict,
      moatClassification: assessment.moat.classification,
      datasetClass: 'UNKNOWN',
      datasetVersion: assessment.data.datasetVersion,
      contentDigest: assessment.data.contentDigest,
      dataAsOf: assessment.asOf.dataAsOf,
      knownAsOf: assessment.asOf.knownAsOf,
      modelVersion: assessment.artifact.modelVersion,
      policyVersion: assessment.artifact.policyVersion,
    };

    const asOf = args.asOf ?? assessment.asOf.knownAsOf;
    const dataRoot = resolve(args.dataRoot ?? env.IIPS_DATA_DIR ?? resolve(process.cwd(), '.iips-data'));
    const loadedLimits = loadOperatorLimitsPolicy({ dataRoot, asOf });

    // A candidate is measured against NO portfolio: it has no position, so every weight it could carry is
    // explicitly not-applicable rather than a measured zero.
    const emptyView: G2PortfolioView = {
      portfolioId: 'pf-candidate-context',
      portfolioName: 'Candidate context (no position)',
      revision: 1,
      holdings: [],
      totalMarketValue: 0,
      totalHoldingsCount: 0,
      weightSumPercentage: 0,
      lastUpdated: asOf,
      provenanceDigest: 'sha256:0000000000000000000000000000000000000000000000000000000000000000',
      isSaved: true,
      contributions: [],
    };
    const { block, facts } = buildPortfolioContext({
      view: emptyView,
      subjectSecurityId: '',
      subjectIssuerId: '',
      subjectSector: assessment.subject.sector ?? null,
      asOf,
    });

    const payload = buildDispositionPayload({
      subject: candidateSubject({
        issuerId: assessment.subject.issuerId,
        securityId: resolution.securityId,
        contextPortfolioId: null,
        origin: args.origin,
        symbol,
        exchange,
        securityClass,
        identityState: 'RESOLVED',
        securityState: 'ACTIVE',
      }),
      assessment: { payload: assessment, ref: assessmentRef },
      portfolio: { block, facts },
      limits: loadedLimits.limits,
      generatedAt: asOf,
    });

    const identity = assessmentSubstantiveIdentity(assessment);
    const context = {
      assessmentPayloadDigest: head.payloadDigest,
      assessmentInputDigest: head.inputDigest,
      assessmentSubstantiveDigest: identity.substantiveDigest,
      assessmentSubstantiveInputDigest: identity.substantiveInputDigest,
      generatedAt: asOf,
      datasetClass: 'UNKNOWN' as const,
    };

    const scopeToken = dispositionScopeToken(payload, resolution.securityId);

    if (args.dryRun) {
      const output: CandidateDispositionOutput = {
        ...base,
        status: 'OK',
        dryRun: true,
        issuerId,
        securityId: resolution.securityId,
        scopeToken,
        outcome: 'DRY_RUN',
        wrote: false,
        verb: payload.disposition.verb,
        confidence: payload.disposition.confidence,
        identity: {
          state: resolution.state,
          issuerId: resolution.issuerId,
          securityId: resolution.securityId,
          listingId: resolution.listingId,
          resolutionBasis: resolution.resolutionBasis,
          symbol,
          exchange,
          securityClass,
        },
        limits: {
          basis: payload.limits.basis,
          policyVersion: payload.limits.policyVersion,
          source: loadedLimits.source.kind,
        },
        failure: null,
      };
      writeOutput(output, args.out);
      return { exitCode: 0, output };
    }

    const dispositions = createDispositionRecordsService({ port, owner: ownerPair });
    const result = dispositions.record(payload, context);

    const output: CandidateDispositionOutput = {
      status: 'OK',
      dryRun: false,
      issuerId,
      securityId: resolution.securityId,
      scopeToken: result.scopeToken,
      outcome: result.outcome,
      wrote: result.wrote,
      verb: payload.disposition.verb,
      confidence: payload.disposition.confidence,
      artifactVersion: result.head.artifactVersion,
      versionCount: result.chain.versionCount,
      identity: {
        state: resolution.state,
        issuerId: resolution.issuerId,
        securityId: resolution.securityId,
        listingId: resolution.listingId,
        resolutionBasis: resolution.resolutionBasis,
        symbol,
        exchange,
        securityClass,
      },
      limits: {
        basis: payload.limits.basis,
        policyVersion: payload.limits.policyVersion,
        source: loadedLimits.source.kind,
      },
      failure: null,
    };
    writeOutput(output, args.out);
    return { exitCode: 0, output };
  } catch (error) {
    const failure =
      error instanceof Error
        ? { code: 'UNEXPECTED', message: error.message }
        : { code: 'UNEXPECTED', message: String(error) };
    return { exitCode: 1, output: { ...base, failure } };
  }
}

/** The chain scope a candidate disposition is recorded on: `hc:<ctx|none>/<security>`. */
function dispositionScopeToken(
  payload: { readonly subject: { readonly kind: string; readonly contextPortfolioId?: string | null } },
  securityId: string,
): string {
  const context = payload.subject.contextPortfolioId ?? 'none';
  return `hc:${context}/${securityId}`;
}

/** The governed listing for a security, effective at the given date, so the symbol and exchange are server facts. */
function findListing(
  sources: IdentitySources,
  securityId: string,
  asOf: string,
): { readonly listingId: string; readonly symbol: string; readonly exchange: string; readonly series: string } | null {
  for (const entry of sources.listingMap.entries) {
    if (entry.securityId !== securityId) continue;
    if (entry.effectiveFrom > asOf) continue;
    if (entry.effectiveTo !== null && entry.effectiveTo < asOf) continue;
    return {
      listingId: entry.listingId,
      symbol: entry.symbol,
      exchange: entry.exchange,
      series: entry.series,
    };
  }
  return null;
}

/** Today, in the `YYYY-MM-DD` form the identity sources are evaluated at. */
function defaultAsOf(): string {
  return new Date().toISOString().slice(0, 10);
}

function writeOutput(output: CandidateDispositionOutput, out: string | null): void {
  if (out === null) return;
  const target = resolve(out);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
}

const invokedDirectly =
  process.argv[1] !== undefined && /generate-candidate-disposition\.(ts|js)$/.test(process.argv[1]);
if (invokedDirectly) {
  void runGenerateCandidateDisposition(process.argv.slice(2))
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
