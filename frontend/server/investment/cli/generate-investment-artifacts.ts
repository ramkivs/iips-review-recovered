#!/usr/bin/env tsx
/**
 * IID-3 — operator CLI: assessment → canonical artifact → governed persistence.
 *
 *   tsx server/investment/cli/generate-investment-artifacts.ts \
 *     --issuer <issuerId> --data-dir <datasetDir> [--identity-dir <dir>] [--db <path>] \
 *     [--owner-carrier <path>] [--generated-at <iso>] [--out <summary.json>] [--dry-run] \
 *     [--quote-valuation --listing-id <governedListingId> --exchange NSE|BSE]
 *
 * THE SEQUENCE IS THE CONTRACT (roadmap IID-3 §E). Each step is recorded in the machine-readable summary,
 * and any failed step stops the sequence:
 *
 *   1 snapshot      read an operator dataset through IID-0's verified reader
 *   2 identity      load the IID-1 identity sources and resolve the requested issuer
 *   3 assessment    run the IID-2 engine (the ONLY analysis in this process)
 *   4 compose       transcribe the payload into canonical ReportContent (no re-derivation)
 *   5 validate      artifact + scope token, before the store is touched
 *   6 chain-head    read the existing chain head for this scope, or observe that none exists
 *   7 compare       content identity and input identity against the head
 *   8 persist       UNCHANGED (no write) or append a new version to the SAME chain
 *   9 verify        re-read and revalidate the whole chain after any write
 *
 * WHAT IT WILL NOT DO. It does not compute analysis, choose a valuation method, adjust an assumption,
 * synthesise a missing value, open a database, or fall back to a substitute store. If the governed
 * persistence boundary cannot be resolved it reports `PERSISTENCE_UNAVAILABLE` and writes nothing — the
 * same failure the read transport surfaces as HTTP 503.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { assessCompany } from '../../../../iips-platform/src/investment/assessment/engine';
import type { QuoteValuationEvidence } from '../../../../iips-platform/src/investment/assessment/types';
import { PERSONAL_QUOTE_VALUATION_POLICY } from '../../../../iips-platform/src/investment/assessment/margin';
import { isSectorName } from '../../../../iips-platform/src/investment/contracts/operatingMetrics';
import { loadIdentitySources, IDENTITY_FILE_NAMES } from '../../../../iips-platform/src/investment/identity/sources';
import { buildBinding, resolveIdentity } from '../../../../iips-platform/src/investment/identity/resolver';
import type {
  IdentityObservation,
  IdentitySources,
} from '../../../../iips-platform/src/investment/identity/types';
import { readDataset } from '../../../../iips-platform/src/investment/ingestion/writer';
import { XBRL_TAG_MAP } from '../../../../iips-platform/src/investment/ingestion/xbrl';
import { DERIVATIONS } from '../../../../iips-platform/src/investment/fundamentals/derive';
import { classifyDataset } from '../../../../iips-platform/src/investment/fundamentals/datasetClass';
import { assertScopeToken } from '../../../../iips-platform/src/investment/artifacts/scopeToken';
import { NP04_DATABASE_PATH_ENV, loadAuthoritativeNp04Persistence } from '../../reports/persistence-port.js';
import {
  REPORTS_OWNER_PATH_ENV,
  resolveReportsOwnerContext,
  type ReportsOwnerContext,
} from '../../reports-owner-resolver.js';
import {
  ASSESSMENT_REPORT_TYPE,
  composeAssessmentArtifact,
  type ComposedAssessment,
  type DatasetClass,
} from '../assessmentComposition.js';
import { buildCompanyPriceContext, type CompanyPriceContextDependencies, type CompanyPriceContextView } from '../companyPriceContext.js';
import { resolveW33SessionCalendarEvidence } from '../w33SessionCalendar.js';
import type { TradingCalendar } from 'iips-production-market-data/dhan-server';
import {
  InvestmentArtifactError,
  createInvestmentArtifactService,
  type InvestmentChainView,
  type InvestmentArtifactService,
  type RecordResult,
} from '../investmentArtifacts.js';

export const CLI_SCHEMA_VERSION = 1 as const;

function valuationEvidenceFromContext(
  context: CompanyPriceContextView,
  issuerId: string,
  governedSecurityId: string,
  listing: NonNullable<CompanyPriceContextView['selectedListing']>,
  corporateActionTableVersion: string,
  corporateActionCoverage: IdentitySources['corporateActionTable']['coverage'],
  sessionCalendarEvidence: ReturnType<typeof resolveW33SessionCalendarEvidence>,
): QuoteValuationEvidence | null {
  const quote = context.quote;
  if (quote === null) return null;
  const status = quote.freshnessStatus;
  return {
    source: 'W29_D01_QUOTE',
    issuerId,
    securityId: governedSecurityId,
    providerSecurityId: quote.securityId ?? '',
    listingId: listing.listingId,
    identityMatch: context.observationIdentityMatch,
    exchange: listing.exchange,
    exchangeSegment: quote.request.exchangeSegment ?? (listing.exchange === 'NSE' ? 'NSE_EQ' : 'BSE_EQ'),
    companyId: quote.request.companyId ?? '',
    returnedCompanyId: quote.value?.companyId ?? null,
    returnedExchange: quote.value?.exchange ?? null,
    providerSymbol: quote.value?.symbol ?? null,
    value: quote.value?.ltp ?? null,
    currency: quote.value?.currency ?? null,
    asOf: quote.asOf,
    receivedAt: quote.receivedAt,
    evaluatedAt: quote.evaluatedAt,
    outcome: quote.outcome,
    qualityState: quote.qualityState,
    freshness: quote.freshness,
    freshnessVerdict: quote.freshnessVerdict,
    freshnessStatus: status === null ? null : {
      asOf: status.asOf,
      evaluatedAt: status.evaluatedAt,
      verdict: status.verdict,
      freshness: status.freshness,
      eligibleForUse: status.eligibleForUse,
      staleConcessionActive: status.staleConcessionActive,
      suppressExecution: status.suppressExecution,
      timestampEvidence: status.timestampEvidence,
      ageSeconds: status.ageSeconds,
      thresholdSeconds: status.thresholdSeconds,
      calendarMode: status.calendarMode ?? null,
      calendarAssessment: status.calendarAssessment ?? null,
      sessionState: status.sessionState ?? null,
      calendarVersion: status.calendarVersion ?? null,
      calendarDigest: status.calendarDigest ?? null,
      sessionCalendarDigest: sessionCalendarEvidence?.calendarDigest ?? null,
      sessionOpenAt: sessionCalendarEvidence?.sessionOpenAt ?? null,
      sessionCloseAt: sessionCalendarEvidence?.sessionCloseAt ?? null,
      sessionCalendarId: sessionCalendarEvidence?.calendarId ?? null,
      sessionCalendarReviewedBy: sessionCalendarEvidence?.reviewedBy ?? null,
      sessionCalendarSource: sessionCalendarEvidence?.source ?? null,
    },
    providerQualification: quote.providerQualification,
    corporateActionTableVersion,
    corporateActionCoverage: corporateActionCoverage?.find((row) => row.issuerId === issuerId && row.securityId === governedSecurityId) ?? null,
    corporateActions: [],

    provenance: quote.provenance,
    adjustment: null,
    eligibility: {
      eligible: false,
      policy: 'personal-quote-valuation/1.0.0',
      maxAgeSeconds: PERSONAL_QUOTE_VALUATION_POLICY.maxAgeSeconds,
      providerThresholdSeconds: status?.thresholdSeconds ?? null,
      effectiveAgeLimitSeconds: status?.thresholdSeconds == null ? null : Math.min(PERSONAL_QUOTE_VALUATION_POLICY.maxAgeSeconds, status.thresholdSeconds),
      observedAgeSeconds: null,
      refusal: 'NOT_EVALUATED',
    },
  };
}

export type CliStepStatus = 'OK' | 'SKIPPED' | 'FAILED';

export interface CliStep {
  readonly step: string;
  readonly status: CliStepStatus;
  readonly detail: string;
}

export interface CliSummary {
  readonly schemaVersion: typeof CLI_SCHEMA_VERSION;
  readonly status: 'OK' | 'FAILED';
  readonly generatedAt: string;
  readonly steps: readonly CliStep[];
  readonly dataset: {
    readonly dir: string;
    readonly datasetVersion: string;
    readonly contentDigest: string;
    readonly provider: string;
    readonly datasetClass: DatasetClass;
    readonly dataAsOf: string | null;
    readonly knownAsOf: string | null;
  } | null;
  readonly identity: {
    readonly state: string;
    readonly issuerId: string | null;
    readonly securityId: string | null;
    readonly listingId: string | null;
    readonly resolutionBasis: string | null;
    readonly bindingId: string | null;
    readonly rosterVersion: string | null;
    readonly listingMapVersion: string | null;
    readonly corporateActionTableVersion: string | null;
  } | null;
  readonly assessment: {
    readonly modelVersion: string;
    readonly policyVersion: string;
    readonly adequacy: string;
    readonly qualityVerdict: string;
    readonly confidence: number;
    readonly methodCount: number;
    readonly withheldMethodCount: number;
    readonly missingFieldCount: number;
    readonly evidenceCount: number;
    readonly limitationCount: number;
  } | null;
  readonly artifact: {
    readonly reportType: string;
    readonly scopeToken: string;
    readonly reportKey: string;
    readonly payloadDigest: string;
    readonly inputDigest: string;
    readonly outcome: string;
    readonly wrote: boolean;
    readonly reportId: string | null;
    readonly artifactVersion: number | null;
    readonly chainRootReportId: string | null;
    readonly versionCount: number;
  } | null;
  readonly chain: {
    readonly versionCount: number;
    readonly versions: readonly {
      readonly reportId: string;
      readonly artifactVersion: number;
      readonly payloadDigest: string;
      readonly inputDigest: string;
      readonly generatedAt: string;
    }[];
  } | null;
  readonly limitations: readonly string[];
  readonly failure: { readonly code: string; readonly message: string } | null;
}

export interface CliDependencies {
  readonly env?: NodeJS.ProcessEnv;
  /** Resolve the governed persistence boundary. Injected so tests can prove the fail-closed path. */
  readonly loadPort?: () => Promise<unknown>;
  /** Resolve the owner context. Injected for the same reason. */
  readonly resolveOwner?: (env: NodeJS.ProcessEnv) => ReportsOwnerContext | null;
  readonly now?: () => Date;
  /** W-32/W-29 boundary dependencies, injectable for synthetic verification. */
  readonly priceContext?: CompanyPriceContextDependencies;
  /** Optional already-parsed governed snapshot; production normally uses the configured env path. */
  readonly sessionCalendar?: TradingCalendar;
}

interface CliArgs {
  readonly issuer: string;
  readonly dataDir: string;
  readonly identityDir: string;
  readonly generatedAt: string;
  readonly generatedAtExplicit: boolean;
  readonly out: string | null;
  readonly dryRun: boolean;
  readonly dbPath: string | null;
  readonly carrierPath: string | null;
  readonly quoteValuation: boolean;
  readonly listingId: string | null;
  readonly exchange: 'NSE' | 'BSE' | null;
}

class CliFailure extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = 'CliFailure';
  }
}

export function parseArgs(argv: readonly string[]): CliArgs {
  const get = (flag: string): string | undefined => {
    const index = argv.indexOf(flag);
    return index === -1 ? undefined : argv[index + 1];
  };
  const issuer = get('--issuer');
  const dataDir = get('--data-dir');
  if (issuer === undefined || dataDir === undefined) {
    throw new CliFailure(
      'USAGE',
      'usage: generate-investment-artifacts.ts --issuer <issuerId> --data-dir <datasetDir> ' +
        '[--identity-dir <dir>] [--db <path>] [--owner-carrier <path>] [--generated-at <iso>] [--out <file>] [--dry-run] ' +
        '[--quote-valuation --listing-id <governedListingId> --exchange NSE|BSE]',
    );
  }
  const env = process.env;
  const identityDir =
    get('--identity-dir') ??
    resolve(env.IIPS_DATA_DIR ?? resolve(process.cwd(), '.iips-data'), 'investment', 'identity');
  const quoteValuation = argv.includes('--quote-valuation');
  const listingId = get('--listing-id') ?? null;
  const rawExchange = get('--exchange') ?? null;
  const occurrences = (flag: string): number => argv.filter((entry) => entry === flag).length;
  if (quoteValuation && (occurrences('--quote-valuation') !== 1 || occurrences('--listing-id') !== 1 || occurrences('--exchange') !== 1 ||
    listingId === null || listingId.trim() === '' || (rawExchange !== 'NSE' && rawExchange !== 'BSE'))) {
    throw new CliFailure('QUOTE_SELECTION_REQUIRED', 'quote valuation requires an explicit --listing-id and --exchange NSE|BSE');
  }
  if (!quoteValuation && (listingId !== null || rawExchange !== null)) {
    throw new CliFailure('QUOTE_SELECTION_REQUIRES_MODE', '--listing-id and --exchange are accepted only with --quote-valuation');
  }
  return {
    issuer,
    dataDir: resolve(dataDir),
    identityDir: resolve(identityDir),
    generatedAt: get('--generated-at') ?? new Date().toISOString(),
    generatedAtExplicit: get('--generated-at') !== undefined,
    out: get('--out') === undefined ? null : resolve(get('--out')!),
    dryRun: argv.includes('--dry-run'),
    dbPath: get('--db') ?? null,
    carrierPath: get('--owner-carrier') ?? null,
    quoteValuation,
    listingId,
    exchange: rawExchange === 'NSE' || rawExchange === 'BSE' ? rawExchange : null,
  };
}

/** Build the observation the resolver is asked about, from the roster and listing map themselves. */
function observationForIssuer(
  issuerId: string,
  sources: IdentitySources,
  asOf: string,
  selectedListingId: string | null = null,
  selectedExchange: 'NSE' | 'BSE' | null = null,
): IdentityObservation | null {
  const issuer = sources.roster.issuers.find((entry) => entry.issuerId === issuerId);
  if (issuer === undefined) return null;
  const securities = sources.roster.securities.filter(
    (entry) => entry.issuerId === issuerId && entry.status === 'ASSESSABLE',
  );
  const requestedListings = selectedListingId === null ? [] : sources.listingMap.entries.filter((entry) =>
    entry.listingId === selectedListingId && entry.issuerId === issuerId &&
    entry.effectiveFrom <= asOf && (entry.effectiveTo === null || entry.effectiveTo >= asOf) &&
    (selectedExchange === null || entry.exchange === selectedExchange),
  );
  if (selectedListingId !== null && requestedListings.length !== 1) return null;
  const selected = requestedListings[0];
  const security = selected === undefined
    ? securities[0]
    : securities.find((entry) => entry.securityId === selected.securityId);
  const listing = selected ?? sources.listingMap.entries.find(
    (entry) =>
      (security === undefined || entry.securityId === security.securityId) &&
      entry.issuerId === issuerId &&
      (entry.effectiveTo === null || entry.effectiveTo >= asOf) &&
      entry.effectiveFrom <= asOf,
  );
  return {
    observationId: `cli-${issuerId}`,
    source: 'WATCHLIST',
    isin: issuer.equityIsin ?? security?.isin ?? null,
    symbol: listing?.symbol ?? null,
    exchange: listing?.exchange ?? null,
    series: listing?.series ?? null,
    cin: issuer.cin,
    companyIdHint: null,
    displayName: issuer.legalName,
    portfolioId: null,
    quantity: null,
    upstreamStatus: null,
    raw: { issuerId, isin: issuer.equityIsin ?? null, symbol: listing?.symbol ?? null },
  };
}

/** Read the three identity files and label their provenance class. */
function loadSources(dir: string, dataClass: 'SYNTHETIC_FIXTURE' | 'OPERATOR_SUPPLIED') {
  const paths = {
    roster: join(dir, IDENTITY_FILE_NAMES.roster),
    listingMap: join(dir, IDENTITY_FILE_NAMES.listingMap),
    corporateActions: join(dir, IDENTITY_FILE_NAMES.corporateActions),
  };
  const missing = Object.entries(paths)
    .filter(([, path]) => !existsSync(path))
    .map(([, path]) => path);
  if (missing.length > 0) {
    throw new CliFailure('IDENTITY_SOURCES_MISSING', `identity source file(s) missing: ${missing.join(', ')}`);
  }
  const result = loadIdentitySources({
    roster: readFileSync(paths.roster, 'utf8'),
    listingMap: readFileSync(paths.listingMap, 'utf8'),
    corporateActions: readFileSync(paths.corporateActions, 'utf8'),
    dataClass,
  });
  if (!result.available) {
    throw new CliFailure(
      'IDENTITY_SOURCES_INVALID',
      `identity sources failed validation: ${result.issues.map((issue) => `${issue.code} ${issue.subject}`).join('; ')}`,
    );
  }
  return result.sources;
}

function summarise(chain: InvestmentChainView | null): CliSummary['chain'] {
  if (chain === null) return null;
  return {
    versionCount: chain.versionCount,
    versions: chain.versions.map((version) => ({
      reportId: version.reportId,
      artifactVersion: version.artifactVersion,
      payloadDigest: version.payloadDigest,
      inputDigest: version.inputDigest,
      generatedAt: version.generatedAt,
    })),
  };
}

/**
 * The limitation lines this CLI publishes in its summary.
 *
 * L-004 and L-009 describe the *shipped reference dataset* and the historical absence of a real-issuer run. When
 * this CLI is pointed at operator-supplied real data (`OPERATOR_SUPPLIED`) those two sentences would be false
 * about the run in hand, so they are restated for that data class. Neither limitation is closed or renumbered: the
 * identifiers, the subject and the direction of both limitations are unchanged, and the shipped reference dataset
 * stays synthetic either way. See `LIMITATION_AND_COVERAGE_REGISTER` for the dated entry.
 *
 * `datasetClass === null` means no dataset was read yet (a run that fails before the snapshot step): the
 * historical wording is kept so a broken run never claims more than it knows.
 *
 * `datasetClass === 'UNKNOWN'` means a dataset WAS read but its rights evidence was not supplied. The run is then
 * described as an UNKNOWN-class dataset rather than as operator-supplied: the data may well be real and permitted,
 * but nothing in the evidence says so, and this summary must not assert it.
 *
 * **The counts in L-002 and L-003 are read from the code, not typed here.** They were literals, and a literal
 * went stale: the V2 associates/JV work added two tags to `XBRL_TAG_MAP` (20 → 22) and this notice kept saying
 * 20, while the same product published 22 through `identity/coverage.ts` (`xbrlMappedTags`), through
 * `INVESTMENT_COVERAGE_TAG_MAP_SIZE` and in the coverage note's own sentence. One product, two reader-visible
 * counts, one of them false — defect A in
 * `evidence/real-issuer/HEAD-REVALIDATION-INFOSYS-2026-11-12/findings/A-STALE-LIMITATION-COUNTS.md`, found by running a
 * real issuer at head. Deriving them makes the drift impossible rather than merely corrected, and
 * `rivHeadRevalidation.test.ts` fails if either side moves alone. The register's own prose for `L-002` still
 * reads "20 XBRL tags"; that is the register owner's to reconcile, and nothing here edits it.
 */
export function limitationsForDatasetClass(datasetClass: DatasetClass | null): readonly string[] {
  const real = datasetClass === 'OPERATOR_SUPPLIED';
  const unknown = datasetClass === 'UNKNOWN';
  return [
    'L-001 3 of 13 sectors measured; 10 remain in outstandingSectors (sector-analytics coverage, not this milestone)',
    `L-002 ${Object.keys(XBRL_TAG_MAP).length} XBRL tags mapped; unmapped tags remain visible gaps`,
    `L-003 closed derivation set = ${DERIVATIONS.length} items`,
    unknown
      ? 'L-004 the reference dataset shipped with the product is synthetic: mechanics only, no company validation. This run read a dataset whose rights evidence was not supplied, so its permitted use is not established and it is not described here as operator-supplied real data'
      : real
        ? 'L-004 the reference dataset shipped with the product is synthetic: mechanics only, no company validation. This run read operator-supplied real data (OPERATOR_SUPPLIED) instead, so the limitation attaches to the reference dataset, not to this run'
        : 'L-004 the reference dataset is synthetic: mechanics only, no company validation',
    unknown
      ? 'L-009 no real issuer had been assessed through IID-3 before this work item, and the product still ships no real dataset. This run assessed one issuer from a dataset of unknown rights status; that is one issuer reached through one path, not general real-issuer coverage'
      : real
        ? 'L-009 no real issuer had been assessed through IID-3 before this work item, and the product still ships no real dataset. This run assessed one real issuer from operator-supplied data (OPERATOR_SUPPLIED); that is one issuer reached through one path, not general real-issuer coverage'
        : 'L-009 no real issuer has been assessed through IID-3; M-1 uses synthetic reference data',
    'L-010 investment artifact chains are validated by scan; NP-04 exposes no find-by-chain operation',
    'L-011 two scope namespaces exist: co:/hd:/hc:/icr: chain scope vs the payload subjectScope',
    'L-012 the chain root reportId stands in for NP-04 chainId, which the canonical artifact shape omits',
    'L-013 idempotency is decided against the chain HEAD only, not against arbitrary historical versions',
  ];
}

/**
 * Run the CLI. Returns the summary and an exit code; never throws for an expected failure.
 *
 * The summary is the machine-readable contract: a caller can assert on `status`, on each step's status, and
 * on the four identities without parsing prose.
 */
export async function runCli(
  argv: readonly string[],
  deps: CliDependencies = {},
): Promise<{ readonly exitCode: number; readonly summary: CliSummary }> {
  const env = deps.env ?? process.env;
  const now = deps.now ?? ((): Date => new Date());
  const steps: CliStep[] = [];
  // Restated once the dataset class is known: a real-data run must not publish "the dataset is synthetic".
  let limitations: readonly string[] = limitationsForDatasetClass(null);

  let generatedAt = now().toISOString();
  let dataset: CliSummary['dataset'] = null;
  let identity: CliSummary['identity'] = null;
  let assessment: CliSummary['assessment'] = null;
  let artifact: CliSummary['artifact'] = null;
  let chain: CliSummary['chain'] = null;

  try {
    const args = parseArgs(argv);
    generatedAt = args.generatedAt;
    const asOf = generatedAt.slice(0, 10);

    // ---- 1 snapshot -------------------------------------------------------------------------
    let datasetRead;
    try {
      datasetRead = readDataset(args.dataDir);
    } catch (cause) {
      throw new CliFailure('DATASET_UNAVAILABLE', cause instanceof Error ? cause.message : String(cause));
    }
    const manifest = datasetRead.manifest;
    /**
     * Classified from the dataset's DECLARED RIGHTS EVIDENCE, not from its provider label.
     *
     * The previous test (`provider` does not contain "synthetic"/"fixture" -> "APPROVED") asserted a
     * rights state that nothing had verified, using a free-text label the same operator wrote. A
     * source is not permitted merely because it exists locally, and a provider string is not proof.
     * The class is now `UNKNOWN` unless the dataset carries a rights declaration, which is the
     * fail-closed outcome.
     */
    const datasetClass: DatasetClass = classifyDataset(manifest);
    limitations = limitationsForDatasetClass(datasetClass);
    dataset = {
      dir: datasetRead.dir,
      datasetVersion: manifest.datasetVersion,
      contentDigest: manifest.contentDigest,
      provider: manifest.provider,
      datasetClass,
      dataAsOf: manifest.dataAsOf,
      knownAsOf: manifest.knownAsOf,
    };
    steps.push({ step: 'snapshot', status: 'OK', detail: `datasetVersion ${manifest.datasetVersion}` });

    // ---- 2 identity -------------------------------------------------------------------------
    const sources = loadSources(args.identityDir, datasetClass === 'SYNTHETIC_REFERENCE' ? 'SYNTHETIC_FIXTURE' : 'OPERATOR_SUPPLIED');
    const observation = observationForIssuer(args.issuer, sources, asOf, args.quoteValuation ? args.listingId : null, args.quoteValuation ? args.exchange : null);
    if (observation === null) {
      throw new CliFailure('ISSUER_NOT_IN_ROSTER', `issuer ${args.issuer} is not in the identity roster`);
    }
    const resolution = resolveIdentity(
      {
        observationId: observation.observationId,
        source: observation.source,
        isin: observation.isin,
        symbol: observation.symbol,
        exchange: observation.exchange,
        series: observation.series,
        cin: observation.cin,
        companyIdHint: observation.companyIdHint,
      },
      { sources, asOf },
    );
    const binding = buildBinding(observation, resolution, { sources, asOf });
    identity = {
      state: resolution.state,
      issuerId: resolution.issuerId,
      securityId: resolution.securityId,
      listingId: resolution.listingId,
      resolutionBasis: resolution.resolutionBasis,
      bindingId: binding.bindingId,
      rosterVersion: sources.versions.rosterVersion,
      listingMapVersion: sources.versions.listingMapVersion,
      corporateActionTableVersion: sources.versions.corporateActionTableVersion,
    };
    if (resolution.state !== 'RESOLVED') {
      throw new CliFailure(
        'IDENTITY_UNRESOLVED',
        `identity resolution returned ${resolution.state}${resolution.failure === null ? '' : ` (${resolution.failure.reason})`}`,
      );
    }
    if (resolution.issuerId !== args.issuer) {
      throw new CliFailure(
        'IDENTITY_MISMATCH',
        `resolved issuer ${String(resolution.issuerId)} does not match the requested issuer`,
      );
    }
    if (args.quoteValuation && (resolution.listingId !== args.listingId ||
      observation.exchange !== args.exchange || observation.symbol === null)) {
      throw new CliFailure('QUOTE_LISTING_REVALIDATION_FAILED', 'selected listing did not resolve exactly to the requested issuer and exchange');
    }
    steps.push({ step: 'identity', status: 'OK', detail: `RESOLVED via ${resolution.resolutionBasis}` });

    // ---- W-33 optional quote source ----------------------------------------------------------
    let marketQuote: QuoteValuationEvidence | undefined;
    if (args.quoteValuation) {
      const context = await buildCompanyPriceContext(args.issuer, args.exchange, args.listingId, {
        ...deps.priceContext,
        // Forward the CLI's server-owned environment as a fallback. An explicitly injected
        // quote environment (including {}) and transport remain authoritative.
        quoteDeps: { ...deps.priceContext?.quoteDeps, env: deps.priceContext?.quoteDeps?.env ?? env },
        // Use the exact identity snapshot used by the resolver above; never re-resolve against a different file set.
        loadSources: () => ({ available: true, sources }),
        today: () => asOf,
      }, true); // W-33 is itself an explicit CLI opt-in to quote-backed assessment creation.
      if (context.status !== 'OK' || context.identityState !== 'RESOLVED' ||
        context.selectedListing?.listingId !== args.listingId || context.selectedListing.exchange !== args.exchange ||
        resolution.securityId === null || context.selectedListing.securityId.split(':')[1] !== resolution.securityId.split(':')[2]) {
        throw new CliFailure('QUOTE_IDENTITY_UNRESOLVED', 'W-32 could not revalidate the exact selected listing and exchange; quote valuation stopped');
      }
      // The assessment clock is captured only after quote and freshness evidence have been received.
      // Explicit historical/test clocks remain authoritative and are rejected if evidence is later.
      if (!args.generatedAtExplicit) generatedAt = now().toISOString();
      const freshnessStatus = context.quote?.freshnessStatus;
      const sessionCalendarEvidence = freshnessStatus === null || freshnessStatus === undefined
        ? null
        : resolveW33SessionCalendarEvidence({
          status: {
            evaluatedAt: freshnessStatus.evaluatedAt,
            asOf: freshnessStatus.asOf,
            calendarMode: freshnessStatus.calendarMode,
            calendarAssessment: freshnessStatus.calendarAssessment,
            sessionState: freshnessStatus.sessionState,
            calendarVersion: freshnessStatus.calendarVersion,
            calendarDigest: freshnessStatus.calendarDigest,
            sessionOpenAt: freshnessStatus.sessionOpenAt,
            sessionCloseAt: freshnessStatus.sessionCloseAt,
          },
          exchange: context.selectedListing.exchange,
          env: deps.env ?? process.env,
          calendar: deps.sessionCalendar,
        });
      const evidence = valuationEvidenceFromContext(
        context, args.issuer, resolution.securityId!, context.selectedListing,
        sources.versions.corporateActionTableVersion, sources.corporateActionTable.coverage,
        sessionCalendarEvidence,
      );
      if (evidence === null) {
        throw new CliFailure('QUOTE_EVIDENCE_UNAVAILABLE', 'W-29 returned no quote evidence; no quote-backed assessment was created');
      }
      marketQuote = evidence;
      steps.push({ step: 'quote', status: 'OK', detail: `W-29 ${evidence.outcome}; identity ${evidence.identityMatch ?? 'UNKNOWN'}; source W29_D01_QUOTE` });
    }

    // ---- 3 assessment -----------------------------------------------------------------------
    const issuerRecord = sources.roster.issuers.find((entry) => entry.issuerId === args.issuer)!;
    /**
     * The sector that drives method selection is the DATASET's, not the identity roster's.
     *
     * Why this was wrong, and why it is not a style preference. `coverage/` reads the issuer's
     * sector from the dataset (`measure.ts`), where `S3-D1` validated it at ingestion: a value is
     * either a canonical sector or one of the two governed absence states (`null`, `UNCLASSIFIED`),
     * and an off-vocabulary string is refused outright. The identity roster is a DIFFERENT source
     * with a DIFFERENT completeness profile: `identity/sources.ts` maps an absent roster sector to
     * the literal string `'UNCLASSIFIED'`, and 55 of the 67 issuers in the published roster carry
     * no sector at all. The mint used to read the sector from that roster and cast it to
     * `SectorName` unchecked, so for any issuer whose roster record omits a sector the engine
     * indexed `SECTOR_METHODS['UNCLASSIFIED']` — a key that does not exist — and the run died with
     * an opaque `UNEXPECTED: import_methodMatrix.SECTOR_METHODS[context.sector] is not iterable`.
     *
     * The dataset is the authority the rest of the product already uses for this field, it is
     * validated at ingestion, and where the roster and the dataset both carry a sector they agree.
     * So the dataset is read first and the roster is only a fallback for an issuer the dataset
     * does not carry.
     */
    const datasetIssuer = datasetRead.content.issuers.find((entry) => entry.issuerId === args.issuer);
    const datasetSector = datasetIssuer === undefined ? undefined : datasetIssuer.sector;
    const rosterSector = issuerRecord.sector;
    const resolvedSector = datasetSector ?? rosterSector;
    if (!isSectorName(resolvedSector)) {
      // A governed absence state, never a silent coercion and never a guessed sector. An issuer
      // with no canonical sector has no sector methods, so no assessment can be produced for it;
      // saying so is the answer, and it names the issuer so the operator can act on it.
      const state = resolvedSector === null || resolvedSector === undefined ? 'null' : String(resolvedSector);
      throw new CliFailure(
        'ISSUER_SECTOR_UNCLASSIFIED',
        `issuer ${args.issuer} carries no canonical sector (${state}) in the dataset or the identity roster; ` +
          'an issuer with no sector has no sector methods, so no assessment can be created for it. ' +
          'Classify the issuer in the dataset (a canonical sector) and re-run. Nothing was written.',
      );
    }
    // A roster entry is identity evidence, not financial evidence. Refuse an absent issuer or an
    // issuer with no periods here, rather than letting the engine produce an empty assessment and
    // reporting a misleading composition error later. Keep this after the sector check: an undecided
    // sector still needs the sector worklist, and this guard must not classify or invent a sector.
    if (datasetIssuer === undefined) {
      throw new CliFailure(
        'ISSUER_NOT_IN_DATASET',
        `Issuer ${args.issuer} is not present in the financial dataset, so there are no financial records to assess. Nothing was written.`,
      );
    }
    const datasetPeriods = datasetRead.content.periods.filter((period) => period.issuerId === args.issuer);
    if (datasetPeriods.length === 0) {
      throw new CliFailure(
        'ISSUER_FINANCIAL_PERIODS_UNAVAILABLE',
        `Issuer ${args.issuer} has no financial periods in the dataset, so no assessment can be created. Nothing was written.`,
      );
    }

    const engineResult = assessCompany({
      issuerId: args.issuer,
      legalName: issuerRecord.legalName,
      sector: resolvedSector,
      sectorSubsegment: datasetIssuer?.subSegment ?? issuerRecord.subSegment,
      securityId: resolution.securityId ?? args.issuer,
      dataset: datasetRead.content,
      datasetVersion: manifest.datasetVersion,
      contentDigest: manifest.contentDigest,
      provider: manifest.provider,
      identity: {
        bindingRef: binding.bindingId,
        rosterVersion: sources.versions.rosterVersion,
        listingMapVersion: sources.versions.listingMapVersion,
        corporateActionTableVersion: sources.versions.corporateActionTableVersion,
      },
      generatedAt,
      knownAsOf: manifest.knownAsOf ?? generatedAt,
      ...(marketQuote === undefined ? {} : {
        marketQuote,
        marketQuoteCorporateActions: sources.corporateActionTable.actions,
        marketQuoteCorporateActionCoverage: marketQuote.corporateActionCoverage,
      }),
    });
    const payload = engineResult.payload;
    if (engineResult.violations.length > 0) {
      throw new CliFailure(
        'ASSESSMENT_INVARIANTS_FAILED',
        `${engineResult.violations.length} engine invariant violation(s); refusing to persist an invalid assessment`,
      );
    }
    // Periods can exist but be excluded by the series-selection rules. If that leaves no valuation
    // basis, stop before composition instead of publishing an empty dataAsOf or mislabelling the
    // resulting validation error as a composition defect.
    if (payload.asOf.dataAsOf.length === 0) {
      throw new CliFailure(
        'ISSUER_FINANCIAL_PERIODS_UNAVAILABLE',
        `Issuer ${args.issuer} has no usable financial period in the dataset, so no assessment can be created. Nothing was written.`,
      );
    }
    assessment = {
      modelVersion: payload.artifact.modelVersion,
      policyVersion: payload.artifact.policyVersion,
      adequacy: payload.completeness.adequacy,
      qualityVerdict: payload.quality.verdict,
      confidence: payload.confidence.combined,
      methodCount: payload.valuation.methods.length,
      // A method is "withheld" when the engine produced no output for it: either it is not applicable in
      // this sector or its metric-qualified inputs were unavailable. Both are reported, never imputed.
      withheldMethodCount: payload.valuation.methods.filter((method) => method.output === null).length,
      missingFieldCount: payload.completeness.missingFields.length,
      evidenceCount: payload.evidence.length,
      limitationCount: payload.limitations.length,
    };
    const marginRefusal = payload.valuation.marginOfSafety?.refusal;
    steps.push({
      step: 'assessment',
      status: 'OK',
      detail: `${payload.completeness.adequacy} / ${payload.quality.verdict} / confidence ${payload.confidence.combined.toFixed(4)}${
        marginRefusal === null || marginRefusal === undefined ? '' : ` / marginOfSafety ${marginRefusal}`
      }`,
    });

    // ---- 4 compose --------------------------------------------------------------------------
    let composed: ComposedAssessment;
    try {
      composed = composeAssessmentArtifact({
        payload,
        inputDigest: engineResult.inputDigest,
        generatedAt,
        datasetClass,
        violations: engineResult.violations,
      });
    } catch (cause) {
      throw new CliFailure('COMPOSITION_FAILED', cause instanceof Error ? cause.message : String(cause));
    }
    steps.push({
      step: 'compose',
      status: 'OK',
      detail: `reportKey ${composed.content.reportKey.slice(0, 12)}… payloadDigest ${composed.payloadDigest.slice(0, 12)}…`,
    });

    // ---- 5 validate -------------------------------------------------------------------------
    let scope;
    try {
      scope = assertScopeToken(composed.scopeToken);
      if (composed.content.portfolioId !== composed.scopeToken) {
        throw new Error('artifact portfolioId differs from the scope token');
      }
      if (composed.content.reportType !== ASSESSMENT_REPORT_TYPE) {
        throw new Error('artifact reportType is not the company-assessment report type');
      }
    } catch (cause) {
      throw new CliFailure('ARTIFACT_VALIDATION_FAILED', cause instanceof Error ? cause.message : String(cause));
    }
    steps.push({ step: 'validate', status: 'OK', detail: `scope ${scope.token} (${scope.subjectKind})` });

    // ---- store ------------------------------------------------------------------------------
    if (args.dryRun) {
      steps.push({ step: 'chain-head', status: 'SKIPPED', detail: 'dry run: no store access' });
      steps.push({ step: 'persist', status: 'SKIPPED', detail: 'dry run: nothing written' });
      artifact = {
        reportType: composed.reportType,
        scopeToken: composed.scopeToken,
        reportKey: composed.content.reportKey,
        payloadDigest: composed.payloadDigest,
        inputDigest: composed.inputDigest,
        outcome: 'DRY_RUN',
        wrote: false,
        reportId: null,
        artifactVersion: null,
        chainRootReportId: null,
        versionCount: 0,
      };
      return finish('OK', null);
    }

    // Owner context first: resolving a database path would otherwise create an empty store for a run that is
    // about to abort.
    const owner = (deps.resolveOwner ?? resolveReportsOwnerContext)(
      args.carrierPath === null ? env : { ...env, [REPORTS_OWNER_PATH_ENV]: args.carrierPath },
    );
    if (owner === null) {
      throw new CliFailure(
        'OWNER_CONTEXT_UNAVAILABLE',
        'no owner context is established; nothing is read or written (the transport reports this as 503)',
      );
    }
    const port = await (deps.loadPort ?? defaultLoadPort)(args, env);
    if (port === null) {
      throw new CliFailure(
        'PERSISTENCE_UNAVAILABLE',
        `the governed persistence boundary is unavailable (set ${NP04_DATABASE_PATH_ENV}); nothing was written`,
      );
    }

    let service: InvestmentArtifactService;
    try {
      service = createInvestmentArtifactService({
        port,
        owner: { tenantId: owner.tenantId, userId: owner.ownerUserId },
      });
    } catch (cause) {
      if (cause instanceof InvestmentArtifactError && cause.code === 'PERSISTENCE_UNAVAILABLE') {
        throw new CliFailure('PERSISTENCE_UNAVAILABLE', 'the governed persistence boundary is not usable');
      }
      throw cause;
    }

    // ---- 6 chain head -----------------------------------------------------------------------
    let headChain: InvestmentChainView | null = null;
    try {
      headChain = service.readChain(composed.scopeToken);
      steps.push({
        step: 'chain-head',
        status: 'OK',
        detail: `existing chain at version ${headChain.head.artifactVersion}`,
      });
    } catch (cause) {
      if (cause instanceof InvestmentArtifactError && cause.code === 'CHAIN_NOT_FOUND') {
        steps.push({ step: 'chain-head', status: 'OK', detail: 'no chain for this scope yet' });
      } else {
        throw cause;
      }
    }

    // ---- 7 compare --------------------------------------------------------------------------
    if (headChain !== null) {
      const head = headChain.head;
      const comparison =
        head.payloadDigest === composed.payloadDigest
          ? head.inputDigest === composed.inputDigest
            ? 'content and input identical'
            : 'input changed, content identical'
          : 'content changed';
      steps.push({ step: 'compare', status: 'OK', detail: comparison });
    } else {
      steps.push({ step: 'compare', status: 'SKIPPED', detail: 'no head to compare against' });
    }

    // ---- 8 persist --------------------------------------------------------------------------
    let record: RecordResult;
    try {
      record = service.recordAssessment(composed);
    } catch (cause) {
      if (cause instanceof InvestmentArtifactError) {
        throw new CliFailure(cause.code, cause.message);
      }
      throw cause;
    }
    steps.push({
      step: 'persist',
      status: 'OK',
      detail: `${record.outcome} (${record.wrote ? 'wrote' : 'no write'})`,
    });

    // ---- 9 verify ---------------------------------------------------------------------------
    const verified = service.readChain(composed.scopeToken);
    steps.push({
      step: 'verify',
      status: 'OK',
      detail: `chain valid: ${verified.versionCount} version(s), head v${verified.head.artifactVersion}`,
    });

    chain = summarise(verified);
    artifact = {
      reportType: composed.reportType,
      scopeToken: composed.scopeToken,
      reportKey: verified.reportKey,
      payloadDigest: composed.payloadDigest,
      inputDigest: composed.inputDigest,
      outcome: record.outcome,
      wrote: record.wrote,
      reportId: record.written?.reportId ?? record.head.reportId,
      artifactVersion: record.written?.artifactVersion ?? record.head.artifactVersion,
      chainRootReportId: verified.chainRootReportId,
      versionCount: verified.versionCount,
    };
    return finish('OK', null);
  } catch (cause) {
    const failure =
      cause instanceof CliFailure
        ? { code: cause.code, message: cause.message }
        : { code: 'UNEXPECTED', message: cause instanceof Error ? cause.message : String(cause) };
    steps.push({ step: 'abort', status: 'FAILED', detail: failure.code });
    return finish('FAILED', failure);
  }

  function finish(
    status: 'OK' | 'FAILED',
    failure: CliSummary['failure'],
  ): { exitCode: number; summary: CliSummary } {
    const summary: CliSummary = {
      schemaVersion: CLI_SCHEMA_VERSION,
      status,
      generatedAt,
      steps,
      dataset,
      identity,
      assessment,
      artifact,
      chain,
      limitations,
      failure,
    };
    return { exitCode: status === 'OK' ? 0 : 1, summary };
  }
}

/** Default boundary resolution: the same fail-closed loader the Reports transport uses. */
async function defaultLoadPort(args: CliArgs, env: NodeJS.ProcessEnv): Promise<unknown> {
  if (args.dbPath !== null) {
    // Deliberately NOT a construction path: the path is passed to the same loader, via the environment the
    // loader reads. IID-3 owns no database handle of its own.
    return loadAuthoritativeNp04PersistenceWithPath(args.dbPath, env);
  }
  // `G-11` hardening: the mint CLI is the one caller that must be able to bring a store into
  // existence, so it asks for INITIALISE explicitly (create the directory, run migrations). Every
  // read path uses READ, which cannot do either.
  return loadAuthoritativeNp04Persistence('INITIALISE');
}

/**
 * Resolve the authoritative port for an explicit path.
 *
 * The loader reads its path from the environment and this module must not construct a store, so the path
 * is placed in the environment for the duration of the call and restored afterwards. Nothing else about
 * resolution changes: it is the same loader, the same package, the same adapter.
 */
async function loadAuthoritativeNp04PersistenceWithPath(
  dbPath: string,
  env: NodeJS.ProcessEnv,
): Promise<unknown> {
  const previous = env[NP04_DATABASE_PATH_ENV];
  env[NP04_DATABASE_PATH_ENV] = resolve(dbPath);
  try {
    return await loadAuthoritativeNp04Persistence('INITIALISE');
  } finally {
    if (previous === undefined) delete env[NP04_DATABASE_PATH_ENV];
    else env[NP04_DATABASE_PATH_ENV] = previous;
  }
}

/** Write the summary to a file when asked, creating the parent directory. */
export function writeSummary(path: string, summary: CliSummary): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
}

const invokedDirectly = process.argv[1] !== undefined && /generate-investment-artifacts\.(ts|js)$/.test(process.argv[1]);
if (invokedDirectly) {
  const argv = process.argv.slice(2);
  const outIndex = argv.indexOf('--out');
  const out = outIndex === -1 ? null : argv[outIndex + 1];
  void runCli(argv).then(({ exitCode, summary }) => {
    if (out !== null && out !== undefined) writeSummary(resolve(out), summary);
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    for (const step of summary.steps) {
      process.stderr.write(`${step.status.padEnd(7)} ${step.step.padEnd(12)} ${step.detail}\n`);
    }
    if (summary.failure !== null) process.stderr.write(`\n${summary.failure.code}: ${summary.failure.message}\n`);
    process.exitCode = exitCode;
  });
}
