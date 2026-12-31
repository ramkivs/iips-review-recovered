/**
 * IID-1 — identity resolution contract.
 *
 * Three identity levels, never conflated: issuer (CIN-primary, equity-ISIN fallback), security (ISIN),
 * listing (exchange + symbol + series + instrument + effective window). An observation resolves to all
 * three or it resolves to nothing, with a named state and a displayable reason.
 *
 * AC-1.10 IS STRUCTURAL. `IdentityInput` carries only identity-bearing fields. There is no `legalName`,
 * `displayName` or free-text field on it, so a resolver physically cannot match on a company name. The
 * presentation-only fields live on `IdentityObservation` and are carried through untouched for display.
 */
import type { CorporateActionRecord } from '../fundamentals/types';
import type { D114SecurityIdentity, SecurityIdentityRejection } from './d114Projection';

/** Closed resolution ladder (roadmap IID-1 item 3 + Revision 3 §E listing ambiguity). */
export const RESOLUTION_STATES = [
  'RESOLVED',
  'AMBIGUOUS',
  'UNMATCHED',
  'INELIGIBLE',
  'OUT_OF_SCOPE_SECURITY',
  'STALE_REFERENCE',
  'REJECTED_MALFORMED_ISIN',
  'ISSUER_KEY_CONFLICT',
  'AMBIGUOUS_LISTING',
] as const;
export type ResolutionState = (typeof RESOLUTION_STATES)[number];

/** Which observed surface an item came from. */
export type ObservationSource = 'HOLDING' | 'BROKER_PREVIEW' | 'WATCHLIST';

/**
 * Closed reason vocabulary. Every non-`RESOLVED` state must carry one of these, and each has display
 * text — an unresolved item is never merely "unresolved".
 */
export const UNRESOLVED_REASONS = [
  'SECTOR_REFERENCE_NOT_AN_IDENTITY',
  'NO_IDENTIFIER_PROVIDED',
  'ISIN_FORMAT_INVALID',
  'ISIN_CHECK_DIGIT_FAILED',
  'ISIN_NOT_IN_ROSTER',
  'SYMBOL_NOT_IN_LISTING_MAP',
  'DUPLICATE_ACTIVE_SYMBOL',
  'SYMBOL_REUSED_BY_OTHER_SECURITY',
  'LISTING_WINDOW_EXPIRED',
  'LISTING_NOT_YET_EFFECTIVE',
  'MULTIPLE_SECURITIES_SHARE_LISTING',
  'NO_LISTING_FOR_SECURITY',
  'SECURITY_NOT_LISTED',
  'INSTRUMENT_NOT_ASSESSABLE',
  'NON_INDIAN_ISSUER',
  'EXCHANGE_NOT_SUPPORTED',
  'ISSUER_KEY_CONFLICT',
  'ISSUER_NOT_ELIGIBLE',
  'SECURITY_IDENTITY_MALFORMED',
  'INDUSTRY_CLASSIFICATION_UNVERIFIED',
  'BSE_SCRIP_UNVERIFIED',
] as const;
export type UnresolvedReason = (typeof UNRESOLVED_REASONS)[number];

export const REASON_TEXT: Readonly<Record<UnresolvedReason, string>> = Object.freeze({
  SECTOR_REFERENCE_NOT_AN_IDENTITY:
    'This identifier is a sector reference (for example "Banking-H1"), not a company or security. It can never be used as identity input.',
  NO_IDENTIFIER_PROVIDED: 'The row carries neither an ISIN nor an exchange symbol, so nothing can be resolved.',
  ISIN_FORMAT_INVALID: 'The ISIN is not 12 characters in the required format.',
  ISIN_CHECK_DIGIT_FAILED: 'The ISIN fails its Luhn check digit, which means at least one character is corrupt.',
  ISIN_NOT_IN_ROSTER: 'The ISIN is valid but is not in the eligible roster. No symbol fallback is attempted.',
  SYMBOL_NOT_IN_LISTING_MAP: 'The exchange symbol is not in the listing map.',
  DUPLICATE_ACTIVE_SYMBOL: 'More than one active issuer currently uses this exchange symbol.',
  SYMBOL_REUSED_BY_OTHER_SECURITY: 'The symbol now belongs to a different security than the one observed.',
  LISTING_WINDOW_EXPIRED: 'The symbol matched only outside its listing effective window (delisted or renamed).',
  LISTING_NOT_YET_EFFECTIVE: 'The symbol matches a listing whose effective window has not started at the observation date.',
  MULTIPLE_SECURITIES_SHARE_LISTING:
    'Two distinct securities claim the same exchange, symbol, series and instrument class. Distinct instruments must never collapse into one listing.',
  NO_LISTING_FOR_SECURITY: 'The security exists in the roster but has no listing in the listing map.',
  SECURITY_NOT_LISTED: 'The security is not listed, so it cannot be assessed in v1.',
  INSTRUMENT_NOT_ASSESSABLE:
    'The instrument class is not assessable in v1 (only listed equity is). It is disclosed, not assessed by proxy.',
  NON_INDIAN_ISSUER: 'The issuer is not an Indian listed issuer, which is outside v1 scope.',
  EXCHANGE_NOT_SUPPORTED: 'The exchange is not NSE or BSE.',
  ISSUER_KEY_CONFLICT:
    'A CIN and an equity ISIN disagree about the same issuer or security. This is never resolved by picking one.',
  ISSUER_NOT_ELIGIBLE: 'The issuer exists but is excluded from the eligible roster.',
  SECURITY_IDENTITY_MALFORMED:
    'The nested D114 securityIdentity envelope is incomplete or malformed, so no fallback symbol resolution is attempted.',
  INDUSTRY_CLASSIFICATION_UNVERIFIED:
    'The security carries no verified NSE 4-tier industry classification, so it is not assessable. An operator-supplied, checksum-pinned classification record is required; none is inferred.',
  BSE_SCRIP_UNVERIFIED:
    'The BSE listing carries no governed BSE scrip code, so it is not assessable. A BSE listing must declare the scrip code that equals its governed symbol.',
});

/** Identity-bearing fields only. Nothing here can express a company name (AC-1.10). */
export interface IdentityInput {
  readonly observationId: string;
  readonly source: ObservationSource;
  /** Normalised to upper case, spaces removed, or null when absent. */
  readonly isin: string | null;
  readonly symbol: string | null;
  readonly exchange: string | null;
  /** Optional series (EQ/BE/…) when the source publishes one; never inferred otherwise. */
  readonly series: string | null;
  /** Optional CIN supplied by the caller (broker/portfolio row). Validated, never trusted blindly. */
  readonly cin: string | null;
  /** IPD `companyId`, used as a conflict indicator only — it is never proof of identity. */
  readonly companyIdHint: string | null;
  /** Non-null when the upstream row carried a malformed or conflicting nested D114 `securityIdentity`. */
  readonly securityIdentityRejection?: SecurityIdentityRejection | null;
}

/** An observation as received, including presentation-only fields the resolver never sees. */
export interface IdentityObservation extends IdentityInput {
  readonly displayName: string | null;
  readonly portfolioId: string | null;
  readonly quantity: number | null;
  /** Upstream status the source surface published, carried for reconciliation, not for authority. */
  readonly upstreamStatus: string | null;
  /** Lossless nested D114 `securityIdentity` (`null` when explicitly unresolved upstream; omitted on flat rows). */
  readonly securityIdentity?: D114SecurityIdentity | null;
  /** The raw row exactly as observed, shown verbatim beside an unresolved state. */
  readonly raw: Readonly<Record<string, string | number | boolean | null>>;
}

export interface ResolutionFailure {
  readonly state: Exclude<ResolutionState, 'RESOLVED'>;
  readonly reason: UnresolvedReason;
  readonly detail: string;
  /** Candidates the resolver refused to choose between. Empty when the item simply did not match. */
  readonly candidates: readonly string[];
}

export interface IdentityResolution {
  readonly observationId: string;
  readonly state: ResolutionState;
  readonly issuerId: string | null;
  readonly securityId: string | null;
  readonly listingId: string | null;
  /** How identity was established — recorded so a symbol-only match is never mistaken for an ISIN match. */
  readonly resolutionBasis: 'ISIN' | 'EXCHANGE_SYMBOL' | null;
  /**
   * The broker-reported series the observation carried when it matched a listing ONLY through a
   * listing-declared broker variant (e.g. `B` for governed NSE `EQ`, ODR D5 / ASKAUTOLTD). `null`
   * when the observation's series matched exactly or no series was observed. Never set unless a
   * listing declared the variant — this is the audit trail, not a tolerance band.
   */
  readonly seriesVariantUsed: string | null;
  /**
   * The broker-reported SYMBOL the observation carried when it matched a listing ONLY through a
   * listing-declared symbol variant (e.g. `ASKAUTOLTD` for the BSE scrip listing `544022`, whose own
   * governed symbol is the scrip code). `null` when the observation's symbol matched exactly or no
   * symbol was observed. Like `seriesVariantUsed`, this is set only when a listing declared the
   * variant, and it exists so an audit can tell an exact symbol match from an aliased one.
   */
  readonly symbolVariantUsed: string | null;
  readonly failure: ResolutionFailure | null;
}

/** Record emitted for every observation, resolved or not (roadmap IID-1 item 6). */
export interface CompanyIdentityBinding {
  readonly bindingId: string;
  readonly observationId: string;
  readonly source: ObservationSource;
  readonly portfolioId: string | null;
  readonly status: ResolutionState;
  readonly reason: UnresolvedReason | null;
  readonly issuerId: string | null;
  readonly issuerKeyBasis: 'CIN' | 'EQUITY_ISIN' | null;
  readonly securityId: string | null;
  readonly listingId: string | null;
  readonly resolutionBasis: 'ISIN' | 'EXCHANGE_SYMBOL' | null;
  /** The declared broker variant used to match the listing, or `null` (mirrors `IdentityResolution.seriesVariantUsed`). */
  readonly seriesVariantUsed: string | null;
  /** The declared symbol variant used to match the listing, or `null` (mirrors `IdentityResolution.symbolVariantUsed`). */
  readonly symbolVariantUsed: string | null;
  readonly assessable: boolean;
  readonly effectiveFrom: string | null;
  readonly effectiveTo: string | null;
  readonly rosterVersion: string;
  readonly listingMapVersion: string;
  readonly corporateActionTableVersion: string;
  readonly observedAt: string;
  readonly provenance: {
    readonly rosterDigest: string;
    readonly listingMapDigest: string;
    readonly corporateActionTableDigest: string;
    readonly resolutionBasis: 'IDENTITY_FIELDS_ONLY';
  };
}

/* --------------------------------------------------------------- source files */

export const IDENTITY_SCHEMA = 'IIPS_INVESTMENT_IDENTITY_V1' as const;

export interface RosterIssuer {
  readonly issuerId: string;
  readonly legalName: string;
  readonly cin: string | null;
  readonly equityIsin: string | null;
  readonly issuerKeyBasis: 'CIN' | 'EQUITY_ISIN';
  readonly sector: string;
  readonly subSegment: string | null;
  readonly status: 'ELIGIBLE' | 'EXCLUDED';
  readonly statusReason: string | null;
  readonly foreignIssuer: boolean;
}

/**
 * Governed NSE industry classification (four tiers below the taxonomy name): as published in the
 * exchange's industry-classification master — Macro-Economy, Sector, Industry, Basic Industry.
 * `classificationAsOf` pins the master vintage the values were taken from; the supplying file is
 * checksum-pinned by the operator pack that carries it (see pack `digests.json`).
 *
 * Absent (`null`) means UNVERIFIED, never "unknown tier": the resolver refuses assessability with
 * `INDUSTRY_CLASSIFICATION_UNVERIFIED` rather than inferring a tier from a name, a sector label or a
 * business description. A present-but-malformed value is refused at load (fail-closed file rejection).
 */
export interface IndustryClassification {
  readonly taxonomy: 'NSE_INDUSTRY_CLASSIFICATION';
  readonly classificationAsOf: string;
  readonly macroEconomy: string;
  readonly sector: string;
  readonly industry: string;
  readonly basicIndustry: string;
}

export interface RosterSecurity {
  readonly securityId: string;
  readonly issuerId: string;
  readonly isin: string;
  readonly instrumentType: string;
  readonly status: 'ASSESSABLE' | 'OUT_OF_SCOPE' | 'INELIGIBLE';
  readonly statusReason: string | null;
  /**
   * Verified NSE 4-tier industry classification, or `null` when unverified. Optional at the type
   * level only so pre-governance snapshots still load; runtime assessability requires it.
   */
  readonly industryClassification?: IndustryClassification | null;
}

export interface EligibleRoster {
  readonly schemaVersion: typeof IDENTITY_SCHEMA;
  readonly rosterLabel: string;
  readonly issuers: readonly RosterIssuer[];
  readonly securities: readonly RosterSecurity[];
}

export interface ListingMapEntry {
  readonly listingId: string;
  readonly securityId: string;
  readonly issuerId: string;
  readonly exchange: string;
  readonly symbol: string;
  /** Canonical series for `exchange` — the value the closed, per-exchange vocabulary admits. */
  readonly series: string;
  /**
   * VERBATIM raw source series/group token, present only when normalization changed it (for example a
   * BSE export's `'B '` for canonical `B`). Provenance only: nothing resolves against this field.
   */
  readonly rawSeries?: string;
  readonly instrumentType: string;
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
  readonly sourceRef: string;
  /**
   * Broker-observation series variants of THIS listing's governed series, declared only by an
   * owner-authorized special treatment (e.g. ASKAUTOLTD NSE `EQ` with broker-reported `:B` — ODR
   * D5). An observation carrying one of these variants resolves to this listing via an explicit,
   * audited matching rule (see resolver) — never as an implicit `EQ`/`BE` interchange.
   *
   * Since W04 D4-c the governed vocabulary is PER EXCHANGE: `B` is a governed **BSE** series and is
   * never a governed **NSE** series, so ASK's governed NSE `EQ` listing may still admit an observed
   * `B` only through a declaration like this one. Variant membership is therefore NOT limited to
   * (nor derived from) the governed sets — a variant is admissible when it is 1-4 alphanumerics,
   * differs from the listing's own series and is not duplicated. A listing with no declared
   * variants never matches a variant observation.
   */
  readonly seriesVariants?: readonly string[];
  /**
   * Broker-observation SYMBOL variants of THIS listing, declared only by an owner-authorized special
   * treatment — the symbol counterpart of `seriesVariants`.
   *
   * ASKAUTOLTD is the case of record. The holding's D114 identity carries series `B` (BSE group B) and
   * the broker export reports the venue as BSE, but the accepted BSE listing is the scrip listing
   * `IN:BSE:544022:B:EQUITY`, whose governed symbol is `544022`. The observed symbol `ASKAUTOLTD` is
   * the NSE trading symbol, so the strict symbol filter rejected a row whose ISIN had already
   * identified exactly one security with exactly one BSE listing.
   *
   * Admission is narrow by construction: the variant is consulted only when no candidate matched the
   * observed symbol exactly, it must equal the observed symbol, it must be declared by exactly ONE
   * candidate, and the resolution must still collapse to a single security. A listing's own symbol
   * always wins; an undeclared symbol still fails closed.
   */
  readonly symbolVariants?: readonly string[];
  /**
   * Governed BSE scrip code for a BSE listing — the numeric venue identifier (six digits) that MUST
   * equal the listing's governed `symbol` (e.g. `IN:BSE:500209:EQ:EQUITY` carries `500209`). Declaring
   * it makes the scrip an explicit, validated field instead of a convention read off the symbol.
   *
   * Rules (enforced at load): present only on BSE listings; six digits; equal to `symbol`. Absent on
   * a BSE listing loads (legacy snapshots) but the resolver refuses assessability with
   * `BSE_SCRIP_UNVERIFIED`. Never present on an NSE listing — a scrip code is a BSE venue identifier
   * and its presence on an NSE row is a file-level error, not a tolerated annotation.
   */
  readonly bseScripCode?: string | null;
}

export interface ListingMap {
  readonly schemaVersion: typeof IDENTITY_SCHEMA;
  readonly entries: readonly ListingMapEntry[];
}

/** Explicit completeness attestation; an empty action array alone never establishes coverage. */
export interface CorporateActionCoverageRecord {
  readonly issuerId: string;
  readonly securityId: string;
  readonly coveredFrom: string;
  readonly coveredThrough: string;
  readonly checkedAt: string;
  readonly sourceRef: string;
  readonly status: 'COMPLETE';
}

export interface CorporateActionTable {
  readonly schemaVersion: typeof IDENTITY_SCHEMA;
  readonly actions: readonly CorporateActionRecord[];
  /** Optional for existing identity snapshots. W-33 requires an exact matching coverage row. */
  readonly coverage?: readonly CorporateActionCoverageRecord[];
}

export interface IdentitySourceVersions {
  readonly rosterVersion: string;
  readonly listingMapVersion: string;
  readonly corporateActionTableVersion: string;
  readonly rosterDigest: string;
  readonly listingMapDigest: string;
  readonly corporateActionTableDigest: string;
}

export interface IdentitySourceSummary {
  readonly issuerCount: number;
  readonly securityCount: number;
  readonly listingCount: number;
  readonly corporateActionCount: number;
  readonly corporateActionsEmpty: boolean;
}

export interface IdentitySources {
  readonly roster: EligibleRoster;
  readonly listingMap: ListingMap;
  readonly corporateActionTable: CorporateActionTable;
  readonly versions: IdentitySourceVersions;
  /** Which dataset the roster describes, so synthetic fixtures are never mistaken for live coverage. */
  readonly rosterDataClass: 'SYNTHETIC_FIXTURE' | 'OPERATOR_SUPPLIED';
  /** Explicit population summary distinguishing populated tables from valid empty corporate actions. */
  readonly sourceSummary?: IdentitySourceSummary;
}
