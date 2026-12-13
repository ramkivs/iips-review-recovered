/**
 * W-28 — Measure Mapping Coverage Against Actual Persisted Holdings.
 *
 * Measurement owner: IRR. Registry owner: IPD.
 *
 * WHAT THIS MODULE IS
 *   The IRR-owned coverage measurement that takes the owner's actual persisted
 *   G-2 holdings (via IpcUserPortfolioPort) and the IPD-immutable Dhan registry
 *   snapshot (qualification-manifest.json) and produces one explicit result per
 *   holding using the full persisted quote identity (companyId + exchange segment +
 *   canonical ISIN:series). No name/symbol/fuzzy/partial matching. Proposed is never
 *   counted as qualified. Company mismatch and duplicate listing suffixes stay unresolved.
 *
 * WHAT THIS MODULE IS NOT
 *   - Not a new identity authority or mapping-expansion exercise (W-27 owns that).
 *   - Not a registry duplicate: it consumes IPD's immutable manifest/registry via
 *     a read-only snapshot; it never re-implements IPD's qualification rules.
 *   - Not a live mapping qualification (W-14 owns that).
 *   - No holdings are modified, no quantities invented, no price requests.
 *
 * PRIVACY
 *   The detailed per-holding report contains real ISINs and must stay in an
 *   owner-controlled local location (not committed to public repo). Published
 *   evidence uses masked identifiers, ordinal-only row references, closed reason
 *   enums, and generic reason text; owner IDs, raw ISINs, symbols, and digests are omitted.
 */

import { isDeepStrictEqual } from 'node:util';
import type { G2HoldingView, G2PortfolioView } from '../user-portfolio/userPortfolioContract';

// ── Registry snapshot (immutable, IPD-owned) ────────────────────────────────────

/**
 * The IPD Dhan registry snapshot as consumed by IRR for W-28.
 *
 * `qualifiedRegistry` is the exact set of qualified mappings from the
 * qualification-manifest.json (each entry is `companyId|exchangeSegment|securityId`
 * where securityId is `ISIN:<isin>:<series>`). `proposedRegistry` is the set of
 * proposed-only mappings (W-27, awaiting W-14 qualification) when available.
 *
 * `p04Universe` and `providerUniverse` are optional governed sets for precise
 * reason attribution (MISSING_P04_CORRESPONDENCE vs NO_PROVIDER_ROW). When not
 * available (as with the 371bf3 manifest which retains only 4680 qualified + 500
 * sampled non-equity rows and not the 19,060 no-P04 rows individually), a missing
 * qualified mapping is reported as `NO_QUALIFIED_MAPPING_EVIDENCE_LIMITED`.
 */
export interface RegistrySnapshot {
  /** Commit that produced the manifest (e.g. 371bf3bd...) */
  readonly manifestCommit: string;
  /** Pipeline commit (e.g. 325266d...) */
  readonly pipelineCommit: string;
  /** Manifest SHA-256 */
  readonly manifestSha256: string;
  /** Qualified registry entries (exact, 4680 at 371bf3) */
  readonly qualifiedRegistry: ReadonlySet<string>;
  /** Proposed-only entries (empty if not provided) */
  readonly proposedRegistry?: ReadonlySet<string>;
  /** P04 population ISINs (optional, for MISSING_P04_CORRESPONDENCE) */
  readonly p04Universe?: ReadonlySet<string>;
  /** Provider universe ISINs (optional, for NO_PROVIDER_ROW) */
  readonly providerUniverse?: ReadonlySet<string>;
  /** Human-readable version label */
  readonly registryVersion: string;
  /** Commit timestamp for this immutable manifest, not an observation or runtime timestamp. */
  readonly manifestCommittedAt?: string | null;
}

// ── Per-holding result ────────────────────────────────────────────────────────

export type PersistedIdentityAvailability = 'COMPLETE' | 'MISSING_ISIN' | 'MISSING_EXCHANGE' | 'MISSING_BOTH';
export type ExactRegistryMatch = 'YES' | 'NO';
export type MappingQualification = 'QUALIFIED' | 'PROPOSED' | 'NOT_AVAILABLE';
export type CoverageResult = 'RESOLVED' | 'UNRESOLVED';
export type CoverageReason =
  | 'EXACT_QUALIFIED_MATCH'
  | 'MISSING_PERSISTED_ISIN'
  | 'UNSUPPORTED_EXCHANGE'
  | 'IDENTITY_NOT_RESOLVED'
  | 'AMBIGUOUS_IDENTITY'
  | 'COMPANY_IDENTITY_MISMATCH'
  | 'AMBIGUOUS_REGISTRY_LISTING'
  | 'MISSING_P04_CORRESPONDENCE'
  | 'NO_PROVIDER_ROW'
  | 'PROPOSED_MAPPING_NOT_QUALIFIED'
  | 'NO_QUALIFIED_MAPPING'
  | 'NO_QUALIFIED_MAPPING_EVIDENCE_LIMITED';

export interface HoldingCoverageResult {
  /** Row scope. Inactive positions remain distinct and are counted separately. */
  readonly active: boolean;
  /** Stable owner-local reference: `holding:<portfolioId>:<index>` (1-based). Never publish verbatim. */
  readonly holdingReference: string;
  /** Portfolio that contributed this holding */
  readonly portfolioId: string;
  /** Position within that portfolio's holdings array (0-based) */
  readonly holdingIndex: number;
  /** Persisted identity availability (derived from isin + exchange) */
  readonly persistedIdentityAvailability: PersistedIdentityAvailability;
  /** Exact persisted ISIN (masked in published evidence; raw in owner-local report) */
  readonly isin: string | null;
  /** Persisted exchange (NSE/BSE or raw) */
  readonly exchange: string | null;
  /** G-2 identityStatus as persisted */
  readonly identityStatus: string | null;
  /** G-2 resolutionDisposition as persisted */
  readonly resolutionDisposition: string | null;
  /** Whether an exact registry match exists (YES/NO) */
  readonly exactRegistryMatch: ExactRegistryMatch;
  /** Mapping qualification */
  readonly mappingQualification: MappingQualification;
  /** Coverage result */
  readonly result: CoverageResult;
  /** Specific reason */
  readonly reason: CoverageReason;
  /** Human-readable detail for the reason */
  readonly reasonDetail: string;
  /** Masked ISIN for published evidence (e.g. INE0***021) */
  readonly maskedIsin: string | null;
}

// ── Summary & gap report ──────────────────────────────────────────────────────

export interface CoverageSummary {
  readonly totalHoldings: number;
  readonly activeHoldings: number;
  readonly inactiveHoldings: number;
  readonly holdingsWithCompletePersistedIdentity: number;
  readonly holdingsWithExactRegistryMatch: number;
  readonly holdingsWithQualifiedMappings: number;
  readonly holdingsWithProposedOnly: number;
  readonly unresolvedHoldings: number;
  readonly missingIdentityCount: number;
  readonly coveragePercentage: number; // qualified / total * 100, 2-decimal
  readonly unresolvedReasons: Readonly<Record<string, number>>;
  /** Distinguish exact registry vs qualified */
  readonly exactRegistryCoveragePercentage: number;
  readonly qualifiedCoveragePercentage: number;
}

export interface GapEntry {
  readonly reason: CoverageReason;
  readonly count: number;
  readonly percentage: number;
  readonly description: string;
}

export interface PrioritisedGapReport {
  readonly gaps: readonly GapEntry[];
  readonly topGapReason: CoverageReason | null;
}

export interface HoldingsSnapshotRef {
  readonly portfolioIds: readonly string[];
  readonly revisions: Readonly<Record<string, number>>;
  readonly totalHoldings: number;
  readonly capturedAt: string;
  readonly provenanceDigests: Readonly<Record<string, string>>;
}

// ── Core measurement ──────────────────────────────────────────────────────────

/**
 * Mask an ISIN for public evidence: preserve first 3 + last 2, mask middle.
 * Example: INE002A01018 → INE***018 (or INE0***021 for shorter). Raw stays in owner-local report.
 */
export function maskIsin(isin: string | null): string | null {
  if (!isin) return null;
  if (isin.length <= 6) return `${isin.slice(0, 2)}***${isin.slice(-2)}`;
  return `${isin.slice(0, 3)}***${isin.slice(-3)}`;
}

function persistedIdentityAvailability(isin: string | null, exchange: string | null): PersistedIdentityAvailability {
  const hasIsin = typeof isin === 'string' && isin.trim() !== '';
  const hasEx = typeof exchange === 'string' && exchange.trim() !== '';
  if (hasIsin && hasEx) return 'COMPLETE';
  if (!hasIsin && !hasEx) return 'MISSING_BOTH';
  if (!hasIsin) return 'MISSING_ISIN';
  return 'MISSING_EXCHANGE';
}

function isSupportedExchange(exchange: string | null): boolean {
  return exchange === 'NSE' || exchange === 'BSE';
}

function toExchangeSegment(exchange: string | null): string | null {
  if (exchange === 'NSE') return 'NSE_EQ';
  if (exchange === 'BSE') return 'BSE_EQ';
  return null;
}

/** Generic fail-closed error; deliberately carries no owner data or identifiers. */
export class CoverageInputConsistencyError extends Error {
  constructor() {
    super('W-28 input rows do not exactly match the supplied portfolio view(s).');
    this.name = 'CoverageInputConsistencyError';
  }
}

/**
 * Measure coverage for a set of holdings against a registry snapshot.
 *
 * Strict: starts from holding's persisted ISIN + exchange identity (including
 * securityIdentity.series when present), checks exact registry, preserves
 * qualification, never matches by names/symbols/partial ISIN/fuzzy, never
 * promotes proposed to qualified, ambiguous stays unresolved.
 *
 * Every input holding appears exactly once in output, in input order.
 * Re-running with identical holdings + registry produces identical results
 * (deterministic, no random, no timestamp in per-holding result).
 */
export function measureCoverage(
  holdings: readonly G2HoldingView[],
  portfolioViewsById: ReadonlyMap<string, G2PortfolioView> | Map<string, G2PortfolioView> | Record<string, G2PortfolioView>,
  registry: RegistrySnapshot,
): {
  readonly results: readonly HoldingCoverageResult[];
  readonly summary: CoverageSummary;
  readonly gaps: PrioritisedGapReport;
} {
  const portfolioMap = portfolioViewsById instanceof Map
    ? portfolioViewsById
    : new Map(Object.entries(portfolioViewsById as Record<string, G2PortfolioView>));

  const results: HoldingCoverageResult[] = [];
  const portfolios = [...portfolioMap.values()];
  if (portfolios.length > 0) {
    const ids = new Set<string>();
    for (const [key, portfolio] of portfolioMap.entries()) {
      if (key !== portfolio.portfolioId || ids.has(portfolio.portfolioId)) {
        throw new CoverageInputConsistencyError();
      }
      ids.add(portfolio.portfolioId);
    }
    const flattened = portfolios.flatMap((portfolio) => portfolio.holdings);
    if (!isDeepStrictEqual(holdings, flattened)) {
      throw new CoverageInputConsistencyError();
    }
    for (const portfolio of portfolios) {
      for (let index = 0; index < portfolio.holdings.length; index++) {
        const holding = portfolio.holdings[index]!;
        if (typeof holding.active !== 'boolean') throw new CoverageInputConsistencyError();
        results.push(measureOneHolding(holding, portfolio.portfolioId, index, registry));
      }
    }
  } else {
    for (let index = 0; index < holdings.length; index++) {
      const holding = holdings[index]!;
      if (typeof holding.active !== 'boolean') throw new CoverageInputConsistencyError();
      results.push(measureOneHolding(holding, 'unattributed-portfolio', index, registry));
    }
  }

  const summary = buildSummary(results);
  const gaps = buildGapReport(summary);

  return { results, summary, gaps };
}

function measureOneHolding(
  holding: G2HoldingView,
  portfolioId: string,
  holdingIndex: number,
  registry: RegistrySnapshot,
): HoldingCoverageResult {
  const holdingRecord = holding as unknown as Record<string, unknown>;
  const securityIdentity = holdingRecord.securityIdentity as
    | { securityId?: string; isin?: string; series?: string; isinAuthority?: string } | null | undefined;
  const hasSecurityIdentity = securityIdentity !== null && securityIdentity !== undefined && typeof securityIdentity === 'object';
  // IPD's persisted HoldingInput projects the ISIN in securityIdentity, not at
  // the top level. An optional top-level ISIN, when supplied, remains an
  // independent consistency check; never replace a present invalid value.
  const rawIsin = holdingRecord.isin === undefined && hasSecurityIdentity ? securityIdentity.isin : holdingRecord.isin;
  const isin = typeof rawIsin === 'string' && rawIsin.trim() !== '' ? rawIsin.trim() : null;
  const exchange = typeof holding.exchange === 'string' && holding.exchange.trim() !== '' ? holding.exchange.trim() : null;
  const identityStatus = holdingRecord.identityStatus as string | undefined ?? null;
  const resolutionDisposition = holdingRecord.resolutionDisposition as string | undefined ?? null;
  const companyId = typeof holding.companyId === 'string' && holding.companyId.trim() !== '' ? holding.companyId.trim() : null;

  const holdingReference = `holding:${portfolioId}:${String(holdingIndex + 1).padStart(4, '0')}`;
  const maskedIsin = maskIsin(isin);
  const availability = persistedIdentityAvailability(isin, exchange);

  // ── Step 1: persisted identity completeness ────────────────────────────────
  if (availability === 'MISSING_ISIN' || availability === 'MISSING_BOTH') {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'NO',
      mappingQualification: 'NOT_AVAILABLE',
      result: 'UNRESOLVED',
      reason: 'MISSING_PERSISTED_ISIN',
      reasonDetail: 'Persisted ISIN is absent or empty; no exact identity can be resolved and no registry check was attempted.',
      maskedIsin,
    };
  }
  if (availability === 'MISSING_EXCHANGE') {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'NO',
      mappingQualification: 'NOT_AVAILABLE',
      result: 'UNRESOLVED',
      reason: 'UNSUPPORTED_EXCHANGE',
      reasonDetail: `Persisted exchange is missing or empty; supported exchanges are NSE and BSE. Got: ${exchange ?? '(null)'}.`,
      maskedIsin,
    };
  }
  // Both present, check supported exchange
  if (!isSupportedExchange(exchange)) {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'NO',
      mappingQualification: 'NOT_AVAILABLE',
      result: 'UNRESOLVED',
      reason: 'UNSUPPORTED_EXCHANGE',
      reasonDetail: `Exchange '${exchange}' is not supported; only NSE and BSE are admitted for Dhan mapping.`,
      maskedIsin,
    };
  }

  if (companyId === null) {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'NO',
      mappingQualification: 'NOT_AVAILABLE',
      result: 'UNRESOLVED',
      reason: 'AMBIGUOUS_IDENTITY',
      reasonDetail: 'Persisted company identity is missing or malformed; full quote identity cannot be checked.',
      maskedIsin,
    };
  }

  // ── Step 2: existing G-2 identity resolution status ──────────────────────
  // If IPD's durable store already says UNRESOLVED, or securityIdentity is null,
  // we must not invent a resolution — report IDENTITY_NOT_RESOLVED.
  const securityId = hasSecurityIdentity && typeof securityIdentity.securityId === 'string' ? securityIdentity.securityId.trim() : null;
  const series = hasSecurityIdentity && typeof securityIdentity.series === 'string' ? securityIdentity.series.trim() : null;

  // Every persisted component must be present, canonical, and mutually coherent.
  if (!/^[A-Z0-9]{12}$/.test(isin ?? '')) {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'NO',
      mappingQualification: 'NOT_AVAILABLE',
      result: 'UNRESOLVED',
      reason: 'AMBIGUOUS_IDENTITY',
      reasonDetail: 'Persisted ISIN is malformed; no normalization or identity guess was applied.',
      maskedIsin,
    };
  }

  if (hasSecurityIdentity && securityId) {
    // Validate securityId grammar: ISIN:<uppercase ISIN>:<series>
    const m = /^ISIN:([A-Z0-9]{12}):([A-Z0-9]+)$/.exec(securityId);
    if (!m) {
      return {
        active: holding.active,
        holdingReference,
        portfolioId,
        holdingIndex,
        persistedIdentityAvailability: availability,
        isin,
        exchange,
        identityStatus: identityStatus ?? null,
        resolutionDisposition: resolutionDisposition ?? null,
        exactRegistryMatch: 'NO',
        mappingQualification: 'NOT_AVAILABLE',
        result: 'UNRESOLVED',
        reason: 'AMBIGUOUS_IDENTITY',
        reasonDetail: `securityIdentity.securityId '${securityId}' is not a canonical ISIN:isin:series identity; exact match cannot be determined without guessing.`,
        maskedIsin,
      };
    }
    const [, secIsin, secSeries] = m;
    if (
      secIsin !== isin ||
      securityIdentity.isin !== isin ||
      securityIdentity.series !== secSeries ||
      securityIdentity.isinAuthority !== 'NON_AUTHORITATIVE'
    ) {
      return {
        active: holding.active,
        holdingReference,
        portfolioId,
        holdingIndex,
        persistedIdentityAvailability: availability,
        isin,
        exchange,
        identityStatus: identityStatus ?? null,
        resolutionDisposition: resolutionDisposition ?? null,
        exactRegistryMatch: 'NO',
        mappingQualification: 'NOT_AVAILABLE',
        result: 'UNRESOLVED',
        reason: 'AMBIGUOUS_IDENTITY',
        reasonDetail: 'Persisted ISIN, nested ISIN, securityId, and series fields are contradictory or incomplete.',
        maskedIsin,
      };
    }
  }

  if (identityStatus !== 'RESOLVED' || resolutionDisposition !== 'CANONICAL_P04' || !hasSecurityIdentity || !securityId) {
    // The durable store says unresolved or no security identity — do not invent one.
    // We still check if the persisted ISIN alone would have a registry entry, but we must
    // report that identity itself was not resolved.
    // For strict exact security/listing match, a holding without a resolved security identity
    // cannot be considered to have an exact registry match, even if a same-ISIN different
    // series exists — because series is part of exact identity.
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'NO',
      mappingQualification: 'NOT_AVAILABLE',
      result: 'UNRESOLVED',
      reason: 'IDENTITY_NOT_RESOLVED',
      reasonDetail: 'Persisted identity must be resolved and canonical, with a complete security identity; no exact security/listing was qualified for this holding.',
      maskedIsin,
    };
  }

  // ── Step 3: exact registry check ────────────────────────────────────────
  // At this point we have a resolved security identity with securityId = ISIN:isin:series
  // and exchange (NSE/BSE) → exchangeSegment (NSE_EQ/BSE_EQ).
  const exchangeSegment = toExchangeSegment(exchange)!;
  // The installed Dhan contract consumes the full companyId + segment + securityId
  // tuple. The historical manifest is keyed the same way; suffix-only presence is not
  // proof that the quote identity resolves to the same company. Multiple company IDs
  // for one listing suffix are ambiguous even if one happens to equal the holding ID.
  const listingCompanies = registryListingCompanies(registry, exchangeSegment, securityId!);
  if (listingCompanies.size > 1) {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'NO',
      mappingQualification: 'NOT_AVAILABLE',
      result: 'UNRESOLVED',
      reason: 'AMBIGUOUS_REGISTRY_LISTING',
      reasonDetail: 'Multiple company identities share this listing tuple in the supplied registry snapshot.',
      maskedIsin,
    };
  }
  const hasExactQualified = hasExactMatchInRegistry(registry.qualifiedRegistry, companyId, exchangeSegment, securityId!);
  if (hasExactQualified) {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'YES',
      mappingQualification: 'QUALIFIED',
      result: 'RESOLVED',
      reason: 'EXACT_QUALIFIED_MATCH',
      reasonDetail: `Exact Dhan registry match for ${securityId} @ ${exchangeSegment} with qualified mapping.`,
      maskedIsin,
    };
  }

  // Check proposed
  if (registry.proposedRegistry && hasExactMatchInRegistry(registry.proposedRegistry, companyId, exchangeSegment, securityId!)) {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'YES',
      mappingQualification: 'PROPOSED',
      result: 'UNRESOLVED',
      reason: 'PROPOSED_MAPPING_NOT_QUALIFIED',
      reasonDetail: `An exact Dhan registry entry exists for ${securityId} @ ${exchangeSegment} but it is PROPOSED awaiting W-14 live qualification, not qualified; must not be counted as qualified coverage.`,
      maskedIsin,
    };
  }

  const companyMismatch = listingCompanies.size === 1 && !listingCompanies.has(companyId);
  if (companyMismatch) {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'NO',
      mappingQualification: 'NOT_AVAILABLE',
      result: 'UNRESOLVED',
      reason: 'COMPANY_IDENTITY_MISMATCH',
      reasonDetail: 'A registry listing exists for this security and venue under a different company identity; full identity did not match.',
      maskedIsin,
    };
  }

  // No exact match — determine precise reason if we have universe evidence
  // Use optional p04/provider universes for precise attribution, else evidence-limited.
  if (registry.p04Universe && !registry.p04Universe.has(isin!)) {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'NO',
      mappingQualification: 'NOT_AVAILABLE',
      result: 'UNRESOLVED',
      reason: 'MISSING_P04_CORRESPONDENCE',
      reasonDetail: `No P04 correspondence for ISIN ${maskedIsin}; the ISIN is not in the governed P04 population, so no mapping could be constructed.`,
      maskedIsin,
    };
  }
  if (registry.providerUniverse && !registry.providerUniverse.has(isin!)) {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'NO',
      mappingQualification: 'NOT_AVAILABLE',
      result: 'UNRESOLVED',
      reason: 'NO_PROVIDER_ROW',
      reasonDetail: `P04 correspondence exists but no provider registry row for ISIN ${maskedIsin} @ ${exchangeSegment}; Dhan master has no listing for this security.`,
      maskedIsin,
    };
  }

  // Check for ambiguous same-company different series: if any registry entry shares same ISIN
  // but different series, we must not count it as match — and we should report that explicitly
  // as evidence of series mismatch, but the result remains unresolved with generic reason.
  // For now, generic evidence-limited.
  if (!registry.p04Universe && !registry.providerUniverse) {
    return {
      active: holding.active,
      holdingReference,
      portfolioId,
      holdingIndex,
      persistedIdentityAvailability: availability,
      isin,
      exchange,
      identityStatus: identityStatus ?? null,
      resolutionDisposition: resolutionDisposition ?? null,
      exactRegistryMatch: 'NO',
      mappingQualification: 'NOT_AVAILABLE',
      result: 'UNRESOLVED',
      reason: 'NO_QUALIFIED_MAPPING_EVIDENCE_LIMITED',
      reasonDetail:
        `No qualified registry entry for ${securityId} @ ${exchangeSegment}. ` +
        `The manifest retains only qualified (4680) + sampled non-equity; the 19,060 no-P04 rows are not individually retained, ` +
        `so P04 vs provider-row cannot be distinguished without additional governed evidence. See blocker doc.`,
      maskedIsin,
    };
  }

  return {
    active: holding.active,
    holdingReference,
    portfolioId,
    holdingIndex,
    persistedIdentityAvailability: availability,
    isin,
    exchange,
    identityStatus: identityStatus ?? null,
    resolutionDisposition: resolutionDisposition ?? null,
    exactRegistryMatch: 'NO',
    mappingQualification: 'NOT_AVAILABLE',
    result: 'UNRESOLVED',
    reason: 'NO_QUALIFIED_MAPPING',
    reasonDetail: `No qualified mapping for ${securityId} @ ${exchangeSegment} in the registry.`,
    maskedIsin,
  };
}

function registryListingCompanies(registry: RegistrySnapshot, exchangeSegment: string, securityId: string): ReadonlySet<string> {
  const suffix = `|${exchangeSegment}|${securityId}`;
  const companies = new Set<string>();
  for (const entry of [...registry.qualifiedRegistry, ...(registry.proposedRegistry ?? [])]) {
    if (!entry.endsWith(suffix)) continue;
    const companyId = entry.slice(0, -suffix.length);
    if (companyId !== '' && !companyId.includes('|')) companies.add(companyId);
  }
  return companies;
}

function hasExactMatchInRegistry(
  registry: ReadonlySet<string>,
  companyId: string,
  exchangeSegment: string,
  securityId: string,
): boolean {
  return registry.has(`${companyId}|${exchangeSegment}|${securityId}`);
}

function buildSummary(results: readonly HoldingCoverageResult[]): CoverageSummary {
  const totalHoldings = results.length;
  const activeHoldings = results.filter((r) => r.active).length;
  const inactiveHoldings = totalHoldings - activeHoldings;
  const holdingsWithCompletePersistedIdentity = results.filter((r) => r.persistedIdentityAvailability === 'COMPLETE').length;
  const holdingsWithExactRegistryMatch = results.filter((r) => r.exactRegistryMatch === 'YES').length;
  const holdingsWithQualifiedMappings = results.filter((r) => r.mappingQualification === 'QUALIFIED').length;
  const holdingsWithProposedOnly = results.filter((r) => r.mappingQualification === 'PROPOSED').length;
  const unresolvedHoldings = results.filter((r) => r.result === 'UNRESOLVED').length;
  const missingIdentityCount = results.filter((r) => r.persistedIdentityAvailability !== 'COMPLETE').length;

  const coveragePercentage = totalHoldings === 0 ? 0 : Number(((holdingsWithQualifiedMappings / totalHoldings) * 100).toFixed(2));
  const exactRegistryCoveragePercentage = totalHoldings === 0 ? 0 : Number(((holdingsWithExactRegistryMatch / totalHoldings) * 100).toFixed(2));
  const qualifiedCoveragePercentage = coveragePercentage;

  const unresolvedReasons: Record<string, number> = {};
  for (const r of results) {
    if (r.result === 'UNRESOLVED') {
      unresolvedReasons[r.reason] = (unresolvedReasons[r.reason] ?? 0) + 1;
    }
  }

  return {
    totalHoldings,
    activeHoldings,
    inactiveHoldings,
    holdingsWithCompletePersistedIdentity,
    holdingsWithExactRegistryMatch,
    holdingsWithQualifiedMappings,
    holdingsWithProposedOnly,
    unresolvedHoldings,
    missingIdentityCount,
    coveragePercentage,
    unresolvedReasons,
    exactRegistryCoveragePercentage,
    qualifiedCoveragePercentage,
  };
}

function buildGapReport(summary: CoverageSummary): PrioritisedGapReport {
  const reasonDescriptions: Record<string, string> = {
    MISSING_PERSISTED_ISIN: 'Persisted ISIN absent — no exact identity can be resolved; requires backfill from broker source.',
    UNSUPPORTED_EXCHANGE: 'Exchange not NSE/BSE — Dhan mapping only for NSE_EQ/BSE_EQ; check persisted exchange.',
    IDENTITY_NOT_RESOLVED: 'Persisted identity is not resolved and canonical, or its security identity is incomplete.',
    AMBIGUOUS_IDENTITY: 'Persisted identity fields are missing, malformed, or contradictory — must remain unresolved.',
    COMPANY_IDENTITY_MISMATCH: 'A security/venue listing exists under a different company identity; the full quote identity does not match.',
    AMBIGUOUS_REGISTRY_LISTING: 'Multiple company identities share a security and venue in the supplied registry snapshot.',
    MISSING_P04_CORRESPONDENCE: 'No P04 correspondence — ISIN not in governed P04 population; W-27 pipeline cannot construct mapping.',
    NO_PROVIDER_ROW: 'No provider row — P04 exists but Dhan master has no listing for this ISIN/series.',
    PROPOSED_MAPPING_NOT_QUALIFIED: 'Proposed mapping awaiting W-14 live qualification — do not count as qualified.',
    NO_QUALIFIED_MAPPING: 'No qualified mapping — no exact qualified entry for this ISIN/series/exchange.',
    NO_QUALIFIED_MAPPING_EVIDENCE_LIMITED: 'No qualified mapping (evidence-limited) — qualifier vs P04/provider cannot be distinguished without additional governed evidence (19,060 no-P04 rows not retained individually).',
  };

  const gaps: GapEntry[] = Object.entries(summary.unresolvedReasons)
    .map(([reason, count]) => ({
      reason: reason as CoverageReason,
      count,
      percentage: summary.totalHoldings === 0 ? 0 : Number(((count / summary.totalHoldings) * 100).toFixed(2)),
      description: reasonDescriptions[reason] ?? reason,
    }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));

  return {
    gaps,
    topGapReason: gaps[0]?.reason ?? null,
  };
}

// ── Helpers for holdings snapshot identity ─────────────────────────────────

export function buildHoldingsSnapshotRef(
  portfolioViews: readonly G2PortfolioView[],
  capturedAt: string = new Date().toISOString(),
): HoldingsSnapshotRef {
  const portfolioIds = portfolioViews.map((p) => p.portfolioId);
  const revisions: Record<string, number> = {};
  const provenanceDigests: Record<string, string> = {};
  let totalHoldings = 0;
  for (const p of portfolioViews) {
    revisions[p.portfolioId] = p.revision;
    provenanceDigests[p.portfolioId] = p.provenanceDigest;
    totalHoldings += p.holdings.length;
  }
  return { portfolioIds, revisions, totalHoldings, capturedAt, provenanceDigests };
}

// ── Privacy helpers ─────────────────────────────────────────────────────────

export interface PublishedHoldingCoverageResult {
  readonly holdingReference: string;
  readonly active: boolean;
  readonly persistedIdentityAvailability: PersistedIdentityAvailability;
  readonly isin: null;
  readonly maskedIsin: string | null;
  readonly exchange: 'NSE' | 'BSE' | 'UNSUPPORTED' | 'UNAVAILABLE';
  readonly identityStatus: 'RESOLVED' | 'UNRESOLVED' | 'UNKNOWN';
  readonly resolutionDisposition: 'CANONICAL_P04' | 'NON_PRODUCTION_OPERATOR_BYPASS' | 'MANUAL_PERSONAL_ENTRY' | 'UNKNOWN';
  readonly exactRegistryMatch: ExactRegistryMatch;
  readonly mappingQualification: MappingQualification;
  readonly result: CoverageResult;
  readonly reason: CoverageReason;
  readonly reasonDetail: string;
}

const PUBLIC_REASON_TEXT: Readonly<Record<CoverageReason, string>> = {
  EXACT_QUALIFIED_MATCH: 'Exact qualified identity match.',
  MISSING_PERSISTED_ISIN: 'Required persisted security identity is unavailable.',
  UNSUPPORTED_EXCHANGE: 'Persisted exchange is unavailable or unsupported.',
  IDENTITY_NOT_RESOLVED: 'Persisted identity is not resolved.',
  AMBIGUOUS_IDENTITY: 'Persisted identity fields are malformed or contradictory.',
  COMPANY_IDENTITY_MISMATCH: 'Listing identity exists under a different company identity.',
  AMBIGUOUS_REGISTRY_LISTING: 'Multiple company identities share the same listing identity.',
  MISSING_P04_CORRESPONDENCE: 'No matching entry in the governed P04 population.',
  NO_PROVIDER_ROW: 'No matching provider listing row was present in the supplied registry evidence.',
  PROPOSED_MAPPING_NOT_QUALIFIED: 'A proposed mapping exists but is not qualified.',
  NO_QUALIFIED_MAPPING: 'No exact qualified mapping was present in the supplied registry evidence.',
  NO_QUALIFIED_MAPPING_EVIDENCE_LIMITED: 'No exact qualified mapping; available evidence cannot attribute the gap further.',
};

/** Strict allowlist for public output. Never copy owner references or reasonDetail. */
export function sanitizeForPublication(results: readonly HoldingCoverageResult[]): readonly PublishedHoldingCoverageResult[] {
  const availability = new Set<PersistedIdentityAvailability>(['COMPLETE', 'MISSING_ISIN', 'MISSING_EXCHANGE', 'MISSING_BOTH']);
  const reasons = new Set<CoverageReason>(Object.keys(PUBLIC_REASON_TEXT) as CoverageReason[]);
  return results.map((row, index) => {
    const reason = reasons.has(row.reason) ? row.reason : 'AMBIGUOUS_IDENTITY';
    const maskedIsin = typeof row.maskedIsin === 'string' && /^[A-Z0-9]{2,3}\*{3}[A-Z0-9]{2,3}$/.test(row.maskedIsin)
      ? row.maskedIsin
      : null;
    return {
      holdingReference: `holding:${String(index + 1).padStart(4, '0')}`,
      active: row.active === true,
      persistedIdentityAvailability: availability.has(row.persistedIdentityAvailability) ? row.persistedIdentityAvailability : 'MISSING_BOTH',
      isin: null,
      maskedIsin,
      exchange: row.exchange === 'NSE' || row.exchange === 'BSE' ? row.exchange : row.exchange === null ? 'UNAVAILABLE' : 'UNSUPPORTED',
      identityStatus: row.identityStatus === 'RESOLVED' || row.identityStatus === 'UNRESOLVED' ? row.identityStatus : 'UNKNOWN',
      resolutionDisposition:
        row.resolutionDisposition === 'CANONICAL_P04' ||
        row.resolutionDisposition === 'NON_PRODUCTION_OPERATOR_BYPASS' ||
        row.resolutionDisposition === 'MANUAL_PERSONAL_ENTRY'
          ? row.resolutionDisposition
          : 'UNKNOWN',
      exactRegistryMatch: row.exactRegistryMatch === 'YES' ? 'YES' : 'NO',
      mappingQualification: row.mappingQualification === 'QUALIFIED' || row.mappingQualification === 'PROPOSED' ? row.mappingQualification : 'NOT_AVAILABLE',
      result: row.result === 'RESOLVED' ? 'RESOLVED' : 'UNRESOLVED',
      reason,
      reasonDetail: PUBLIC_REASON_TEXT[reason],
    };
  });
}
