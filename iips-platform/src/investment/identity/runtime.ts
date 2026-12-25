/**
 * IID-1 — runtime adapters for the surfaces that live outside `iips-platform`.
 *
 * The frontend server needs exactly two things from IRR: the versioned identity files, and the
 * financial-coverage disclosure for the dataset it serves. Both are expressed here so the transport
 * imports one module instead of reaching into the platform's internal layout — and so the platform
 * decides how its own files are read.
 *
 * Read-only. No write, no store, no cache, no persistence.
 */
import { openLocalSnapshot } from '../port/localSnapshotStore';
import { FundamentalsBoundaryError } from '../port/fundamentalsReadPort';
import { measureCoverage } from '../coverage/measure';
import { buildFinancialCoverageDisclosure, type FinancialCoverageDisclosure } from './coverage';
import { loadIdentitySourcesFromDir, resolveIdentityDir, type SourceLoadResult } from './sources';
import type { IdentitySources } from './types';
import {
  buildInvestmentCoverageReport,
  type InvestmentCoverageReport,
} from '../coverage/investmentCoverage';
import { DatasetMissingError } from '../fundamentals/errors';
import type { DatasetManifest } from '../fundamentals/manifest';
import type {
  CorporateActionRecord,
  IngestionIssue,
  IssuerRecord,
  ListingRecord,
  NormalizedPeriod,
  PriceRecord,
  SecurityRecord,
} from '../fundamentals/types';
import type { OperatingMetricRecord } from '../contracts/operatingMetrics';

/**
 * Evaluate each dataset issuer against the loaded versioned identity sources at `asOf`.
 *
 * Fail-closed: an issuer is `RESOLVED` only when all three identity levels agree at `asOf`:
 *   1. present in `eligible-roster.json` with `status === 'ELIGIBLE'` and `!foreignIssuer`,
 *   2. has at least one `ASSESSABLE` security in `eligible-roster.json`, and
 *   3. has at least one active listing in `listing-map.json` for that security at `asOf`.
 * Every other issuer present in the dataset is `UNRESOLVED`. Never invents a binding.
 */
function evaluateIssuerIdentityStates(
  issuers: readonly IssuerRecord[],
  sources: IdentitySources,
  asOf: string,
): ReadonlyMap<string, 'RESOLVED' | 'UNRESOLVED'> {
  const eligibleIssuers = new Set(
    sources.roster.issuers
      .filter((entry) => entry.status === 'ELIGIBLE' && !entry.foreignIssuer)
      .map((entry) => entry.issuerId),
  );
  const assessableSecuritiesByIssuer = new Map<string, Set<string>>();
  for (const security of sources.roster.securities) {
    if (security.status !== 'ASSESSABLE') continue;
    let bucket = assessableSecuritiesByIssuer.get(security.issuerId);
    if (bucket === undefined) {
      bucket = new Set<string>();
      assessableSecuritiesByIssuer.set(security.issuerId, bucket);
    }
    bucket.add(security.securityId);
  }
  const activeListingsByIssuer = new Set<string>();
  for (const entry of sources.listingMap.entries) {
    const active = entry.effectiveFrom <= asOf && (entry.effectiveTo === null || entry.effectiveTo >= asOf);
    if (!active) continue;
    const assessable = assessableSecuritiesByIssuer.get(entry.issuerId);
    if (assessable !== undefined && assessable.has(entry.securityId)) {
      activeListingsByIssuer.add(entry.issuerId);
    }
  }
  const states = new Map<string, 'RESOLVED' | 'UNRESOLVED'>();
  for (const issuer of issuers) {
    const resolved = eligibleIssuers.has(issuer.issuerId) && activeListingsByIssuer.has(issuer.issuerId);
    states.set(issuer.issuerId, resolved ? 'RESOLVED' : 'UNRESOLVED');
  }
  return states;
}

/** Load the eligible roster, listing map and corporate-action table from the local data domain. */
export function loadRuntimeIdentitySources(dataRoot?: string): SourceLoadResult {
  return loadIdentitySourcesFromDir(resolveIdentityDir(dataRoot));
}

/** The directory the runtime reads, exposed so a failure can name it without guessing. */
export function runtimeIdentityDir(dataRoot?: string): string {
  return resolveIdentityDir(dataRoot);
}

/**
 * Disclose what the served dataset has actually been measured for. Never throws: an absent or
 * unreadable dataset is disclosed as `NONE`, which is the truthful answer and keeps identity coverage
 * independent of financial coverage.
 */
export function financialCoverageFromLocalDataset(dataRoot?: string): FinancialCoverageDisclosure {
  try {
    const port = openLocalSnapshot(dataRoot === undefined ? {} : { dataRoot });
    const manifest = port.manifest();
    const issuers = port.listIssuers();
    const securities = issuers.flatMap((issuer) => port.securitiesFor(issuer.issuerId));
    const report = measureCoverage(
      {
        issuers,
        securities,
        listings: issuers.flatMap((issuer) => port.listingsFor(issuer.issuerId)),
        periods: issuers.flatMap((issuer) => port.periodsFor(issuer.issuerId)),
        prices: securities.flatMap((security) => port.pricesFor(security.securityId)),
        corporateActions: issuers.flatMap((issuer) => port.corporateActionsFor(issuer.issuerId)),
        operatingMetrics: issuers.flatMap((issuer) => port.operatingMetricsFor(issuer.issuerId)),
        issues: port.issues(),
      },
      { datasetVersion: manifest.datasetVersion, generatedAt: manifest.lastImportAt },
    );
    const unmapped = port
      .issues()
      .filter((issue) => issue.code === 'UNMAPPED_XBRL_TAG')
      .map((issue) => /tag "([^"]+)"/.exec(issue.detail)?.[1] ?? issue.detail);
    return buildFinancialCoverageDisclosure({
      sectorReport: report,
      manifest,
      unmappedTagsObserved: unmapped,
    });
  } catch {
    return buildFinancialCoverageDisclosure({});
  }
}

/**
 * Read the INVESTMENT coverage position of the served dataset.
 *
 * INDEPENDENT OF THE IDENTITY SOURCES, BY CONSTRUCTION. This reads the local snapshot store and
 * the sector measurement only. The identity files are consulted for ONE thing only — whether they
 * could be loaded, so the report can disclose that fact — and their absence never prevents the
 * dataset position from being computed.
 *
 * Never throws for an absent dataset (`DatasetMissingError`): a missing dataset is reported as
 * `datasetClass: 'NONE'`, which is the truthful answer. Integrity failures, digest mismatches,
 * invalid manifests, and other read errors propagate so callers (including the HTTP endpoint)
 * fail closed instead of misreporting corruption as an empty installation.
 *
 * Read-only. No write, no store, no cache, no persistence.
 */
export function investmentCoverageFromLocalDataset(
  asOf: string,
  dataRoot?: string,
): InvestmentCoverageReport {
  const identitySources = loadRuntimeIdentitySources(dataRoot);
  const identitySourcesAvailable = identitySources.available;

  let manifest: DatasetManifest | null = null;
  let issuers: readonly IssuerRecord[] = [];
  let securities: readonly SecurityRecord[] = [];
  let listings: readonly ListingRecord[] = [];
  let periods: readonly NormalizedPeriod[] = [];
  let prices: readonly PriceRecord[] = [];
  let corporateActions: readonly CorporateActionRecord[] = [];
  let operatingMetrics: readonly OperatingMetricRecord[] = [];
  let issues: readonly IngestionIssue[] = [];

  try {
    const port = openLocalSnapshot(dataRoot === undefined ? {} : { dataRoot });
    manifest = port.manifest();
    const issuerRecords = port.listIssuers();
    issuers = issuerRecords;
    securities = issuerRecords.flatMap((issuer) => port.securitiesFor(issuer.issuerId));
    listings = issuerRecords.flatMap((issuer) => port.listingsFor(issuer.issuerId));
    periods = issuerRecords.flatMap((issuer) => port.periodsFor(issuer.issuerId));
    prices = securities.flatMap((security) => port.pricesFor(security.securityId));
    corporateActions = issuerRecords.flatMap((issuer) => port.corporateActionsFor(issuer.issuerId));
    operatingMetrics = issuerRecords.flatMap((issuer) => port.operatingMetricsFor(issuer.issuerId));
    issues = port.issues();
  } catch (cause) {
    // Only a genuinely absent dataset is disclosed as NONE. Digest mismatches, corrupt files,
    // permission errors, and invalid manifests MUST propagate so callers fail closed.
    const isMissing =
      cause instanceof FundamentalsBoundaryError && cause.cause instanceof DatasetMissingError;
    if (!isMissing) throw cause;
    manifest = null;
    issuers = [];
    securities = [];
    listings = [];
    periods = [];
    prices = [];
    corporateActions = [];
    operatingMetrics = [];
    issues = [];
  }

  return buildInvestmentCoverageReport({
    asOf,
    generatedAt: `${asOf}T00:00:00.000Z`,
    manifest,
    issuers,
    securities,
    listings,
    periods,
    prices,
    corporateActions,
    operatingMetrics,
    issues,
    identitySourcesAvailable,
    identitySourceDetail: identitySourcesAvailable
      ? null
      : identitySources.issues.map((issue) => `${issue.file}: ${issue.code}`).join('; '),
    // Evaluate real issuer identity state when identity sources loaded; keep `null` ("not evaluated")
    // when unavailable. Never fabricate a resolved binding.
    issuerIdentityState: identitySources.available
      ? evaluateIssuerIdentityStates(issuers, identitySources.sources, asOf)
      : null,
  });
}
