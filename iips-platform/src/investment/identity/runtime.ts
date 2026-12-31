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
import {
  FundamentalsBoundaryError,
  type FundamentalsReadPort,
} from '../port/fundamentalsReadPort';
import { measureCoverage } from '../coverage/measure';
import { buildFinancialCoverageDisclosure, type FinancialCoverageDisclosure } from './coverage';
import { loadIdentitySourcesFromDir, resolveIdentityDir, type SourceLoadResult } from './sources';
import type { IdentitySources } from './types';
import {
  buildInvestmentCoverageReport,
  type InvestmentCoverageReport,
} from '../coverage/investmentCoverage';
import { DatasetMissingError } from '../fundamentals/errors';
import type { IssuerRecord } from '../fundamentals/types';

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

/** Read the same records through either a filesystem snapshot or an in-memory read port. */
function recordsFromReadPort(port: FundamentalsReadPort) {
  const manifest = port.manifest();
  const issuers = port.listIssuers();
  const securities = issuers.flatMap((issuer) => port.securitiesFor(issuer.issuerId));
  return {
    manifest,
    issuers,
    securities,
    listings: issuers.flatMap((issuer) => port.listingsFor(issuer.issuerId)),
    periods: issuers.flatMap((issuer) => port.periodsFor(issuer.issuerId)),
    prices: securities.flatMap((security) => port.pricesFor(security.securityId)),
    corporateActions: issuers.flatMap((issuer) => port.corporateActionsFor(issuer.issuerId)),
    operatingMetrics: issuers.flatMap((issuer) => port.operatingMetricsFor(issuer.issuerId)),
    issues: port.issues(),
  };
}

/**
 * Disclose coverage for any read-only fundamentals port. This wrapper is deliberately separate from
 * the filesystem loader so a test or personal non-production caller can supply an in-memory snapshot.
 */
export function financialCoverageFromReadPort(port: FundamentalsReadPort): FinancialCoverageDisclosure {
  const records = recordsFromReadPort(port);
  const report = measureCoverage(
    {
      issuers: records.issuers,
      securities: records.securities,
      listings: records.listings,
      periods: records.periods,
      prices: records.prices,
      corporateActions: records.corporateActions,
      operatingMetrics: records.operatingMetrics,
      issues: records.issues,
    },
    { datasetVersion: records.manifest.datasetVersion, generatedAt: records.manifest.lastImportAt },
  );
  const unmapped = records.issues
    .filter((issue) => issue.code === 'UNMAPPED_XBRL_TAG')
    .map((issue) => /tag "([^"]+)"/.exec(issue.detail)?.[1] ?? issue.detail);
  return buildFinancialCoverageDisclosure({
    sectorReport: report,
    manifest: records.manifest,
    unmappedTagsObserved: unmapped,
  });
}

/**
 * Disclose what the served dataset has actually been measured for. Never throws: an absent or
 * unreadable dataset is disclosed as `NONE`, which is the truthful answer and keeps identity coverage
 * independent of financial coverage.
 */
export function financialCoverageFromLocalDataset(dataRoot?: string): FinancialCoverageDisclosure {
  try {
    return financialCoverageFromReadPort(openLocalSnapshot(dataRoot === undefined ? {} : { dataRoot }));
  } catch {
    return buildFinancialCoverageDisclosure({});
  }
}

const IDENTITY_SOURCES_NOT_LOADED: SourceLoadResult = { available: false, issues: [] };

function identitySourceDetail(identitySources: SourceLoadResult): string | null {
  if (identitySources.available) return null;
  const detail = identitySources.issues.map((issue) => `${issue.file}: ${issue.code}`).join('; ');
  return detail.length > 0 ? detail : 'identity sources were not loaded for this read';
}

/**
 * Build the INVESTMENT coverage report from any read-only fundamentals port. Identity sources are
 * consulted only for disclosure and per-issuer identity state; they never supply or replace dataset
 * values. The composition root must supply an identity result: if omitted, identity is disclosed as
 * not loaded rather than silently reading a filesystem data root. No filesystem or write operation
 * occurs in this wrapper.
 */
export function investmentCoverageFromReadPort(
  asOf: string,
  port: FundamentalsReadPort,
  identitySources: SourceLoadResult = IDENTITY_SOURCES_NOT_LOADED,
): InvestmentCoverageReport {
  const records = recordsFromReadPort(port);
  const identitySourcesAvailable = identitySources.available;
  return buildInvestmentCoverageReport({
    asOf,
    generatedAt: `${asOf}T00:00:00.000Z`,
    ...records,
    identitySourcesAvailable,
    identitySourceDetail: identitySourceDetail(identitySources),
    issuerIdentityState: identitySourcesAvailable
      ? evaluateIssuerIdentityStates(records.issuers, identitySources.sources, asOf)
      : null,
  });
}

/**
 * Read the INVESTMENT coverage position of the served filesystem dataset.
 *
 * A genuinely absent dataset is disclosed as `NONE`. Integrity failures, digest mismatches, invalid
 * manifests, and other read errors propagate so callers fail closed instead of misreporting corruption
 * as an empty installation. The read-port wrapper above is the in-memory equivalent.
 */
export function investmentCoverageFromLocalDataset(
  asOf: string,
  dataRoot?: string,
): InvestmentCoverageReport {
  const identitySources = loadRuntimeIdentitySources(dataRoot);
  try {
    return investmentCoverageFromReadPort(
      asOf,
      openLocalSnapshot(dataRoot === undefined ? {} : { dataRoot }),
      identitySources,
    );
  } catch (cause) {
    // Only a genuinely absent dataset is disclosed as NONE. Digest mismatches, corrupt files,
    // permission errors, and invalid manifests MUST propagate so callers fail closed.
    const isMissing =
      cause instanceof FundamentalsBoundaryError && cause.cause instanceof DatasetMissingError;
    if (!isMissing) throw cause;
    return buildInvestmentCoverageReport({
      asOf,
      generatedAt: `${asOf}T00:00:00.000Z`,
      manifest: null,
      issuers: [],
      securities: [],
      listings: [],
      periods: [],
      prices: [],
      corporateActions: [],
      operatingMetrics: [],
      issues: [],
      identitySourcesAvailable: identitySources.available,
      identitySourceDetail: identitySourceDetail(identitySources),
      issuerIdentityState: identitySources.available
        ? evaluateIssuerIdentityStates([], identitySources.sources, asOf)
        : null,
    });
  }
}
