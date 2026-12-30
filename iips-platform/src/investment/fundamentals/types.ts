/**
 * IID-0 — fundamental dataset content model.
 *
 * Everything here is a *dataset* fact. None of it is an assessment, and none of it is an opinion.
 */
import type { Exchange, InstrumentType, IssuerKeyBasis, ListingSeries } from '../contracts/ids';
import type { NumericObservation } from '../contracts/observation';
import type { LineItemId } from '../contracts/lineItems';
import type { PeriodIdentity, ReportingCurrency, Scale, ScaleApplied } from '../contracts/period';
import type { OperatingMetricRecord, SectorName } from '../contracts/operatingMetrics';
import type { DatasetSchema } from '../contracts/lineItems';

export type InstrumentStatus = 'ASSESSABLE' | 'OUT_OF_SCOPE' | 'INELIGIBLE';

/** Closed Healthcare quality-standing reason codes (Dataset schema V5 / PA 010). */
export type ClinicalQualityReasonCode =
  | 'CDSCO_WHO_GMP_CLEAN'
  | 'USFDA_NAI'
  | 'USFDA_VAI_NON_MATERIAL'
  | 'FORM_483_NON_ESCALATED_ONLY'
  | 'USFDA_OAI'
  | 'USFDA_WARNING_LETTER'
  | 'USFDA_IMPORT_ALERT'
  | 'RECALL_OR_GMP_SUSPENSION';

/** Governed binary clinical/regulatory quality standing (Dataset schema V5 / PA 010). */
export interface ClinicalQualityEvidence {
  readonly status: 'PASS' | 'FAIL';
  readonly reasonCode: ClinicalQualityReasonCode | string;
  readonly asOf: string;
  readonly sourceRef: string;
  readonly form483Count?: number;
}

/** Closed Hospitality operating-model classifications (Dataset schema V5 / PA 011). */
export type HospitalityBusinessModel = 'owned' | 'leased' | 'managed' | 'franchised' | 'asset-light';

/** Closed Industrials archetype classifications (Dataset schema V5 / PA 035). */
export type IndustrialsArchetype = 'oem' | 'aftermarket' | 'epc' | 'distributor' | 'diversified';

/** Closed Technology archetype classifications (Dataset schema V5 / PA 043). */
export type TechnologyAtomicArchetype =
  | 'license'
  | 'subscription'
  | 'usage-based'
  | 'transaction-platform'
  | 'hardware'
  | 'foundry-manufacturing'
  | 'services-project'
  | 'managed-services';

export type TechnologyArchetype = TechnologyAtomicArchetype | 'hybrid';

/*
 * Conflict resolution at the PR #699 merge. Both sides are additive and both are kept:
 * this branch contributes the Dataset-V5 sector archetypes (Healthcare/Hospitality/
 * Industrials/Technology, PA 010/011/035/043), and `main` contributes `IssuerSector`
 * (W12 DEP-9 Option B). They declare different names and do not overlap. `IssuerSector`
 * is placed after the archetypes so the sector-state contract reads immediately above the
 * `IssuerRecord.sector` field it types.
 */

/**
 * W12 DEP-9 (Option B) — the sector state an issuer carries in a dataset.
 *
 * Three states, all explicit:
 *
 * - a canonical `SectorName` — measurable by the sector operating-metric engines;
 * - `'UNCLASSIFIED'` — the owner-ratified explicit absence (`OWNER_APPROVED_UNCLASSIFIED`);
 * - `null` — the absence of a decision (`UNDECIDED_NULL`).
 *
 * The two absence states are governed data, not invalid data and not defects: they are carried,
 * keyed, listed and reported, and they are never coerced into a canonical sector, into each
 * other, or into a zero. Neither absence state is a member of the frozen thirteen-sector
 * vocabulary, and admitting them here widens the *issuer record*, never the vocabulary.
 */
export type IssuerSector = SectorName | 'UNCLASSIFIED' | null;

export interface IssuerRecord {
  readonly issuerId: string;
  readonly legalName: string;
  readonly issuerKeyBasis: IssuerKeyBasis;
  readonly sector: IssuerSector;
  readonly subSegment: string | null;
  readonly reportingCurrency: ReportingCurrency;
  readonly fiscalYearEnd: string;
  /** Dataset schema V5+ only: governed regulatory/clinical quality standing (PA 010). */
  readonly clinicalQuality?: ClinicalQualityEvidence | null;
  /** Dataset schema V5+ only: explicit Hospitality inventory model (PA 011). */
  readonly businessModel?: HospitalityBusinessModel | string | null;
  /** Dataset schema V5+ only: optional Hospitality room-inventory mix shares for threshold validation (PA 011). */
  readonly hospitalityInventorySharePct?: Readonly<Record<string, number>> | null;
  /** Dataset schema V5+ only: explicit sector archetype (PA 035 Industrials, PA 043 Technology). */
  readonly archetype?: TechnologyArchetype | IndustrialsArchetype | string | null;
  /** Dataset schema V5+ only: dominant atomic archetype when Technology `archetype === 'hybrid'` (PA 043). */
  readonly hybridDominant?: TechnologyAtomicArchetype | string | null;
  /** Dataset schema V5+ only: audited revenue-mix shares across sector archetypes (PA 035 Industrials, PA 043 Technology). */
  readonly revenueMixPct?: Readonly<Record<string, number>> | null;
  /** Dataset schema V5+ only: defensible revenue-weighted basket for diversified Materials (PA 058). */
  readonly commodityBasketWeights?: Readonly<Record<string, number>> | null;
}

export const ISSUER_ATTRIBUTES_INTRODUCED_BY_V5 = Object.freeze([
  'clinicalQuality',
  'businessModel',
  'hospitalityInventorySharePct',
  'archetype',
  'hybridDominant',
  'revenueMixPct',
  'commodityBasketWeights',
] as const);

export type V5IssuerAttributeName = (typeof ISSUER_ATTRIBUTES_INTRODUCED_BY_V5)[number];

/** Returns any V5-only optional classification/governance keys carried by an `IssuerRecord` (`!== undefined`). */
export function v5IssuerAttributeNames(issuer: IssuerRecord): readonly V5IssuerAttributeName[] {
  return ISSUER_ATTRIBUTES_INTRODUCED_BY_V5.filter((key) => issuer[key] !== undefined);
}

export interface SecurityRecord {
  readonly securityId: string;
  readonly issuerId: string;
  readonly instrumentType: InstrumentType;
  readonly status: InstrumentStatus;
  readonly statusReason: string | null;
}

export interface ListingRecord {
  readonly listingId: string;
  readonly securityId: string;
  readonly issuerId: string;
  readonly exchange: Exchange;
  readonly symbol: string;
  readonly series: ListingSeries;
  readonly instrumentType: InstrumentType;
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
}

export interface NormalizedPeriod {
  readonly issuerId: string;
  readonly period: PeriodIdentity;
  readonly taxonomy: string;
  readonly normalizationVersion: string;
  readonly currency: ReportingCurrency;
  readonly sourceScale: Scale;
  readonly scaleApplied: ScaleApplied;
  readonly basis: 'AS_FILED' | 'RESTATED';
  readonly filingRef: string;
  readonly filedAt: string;
  readonly restatementOf: string | null;
  /** As filed. */
  readonly values: Readonly<Partial<Record<LineItemId, NumericObservation>>>;
  /** Produced from `values` by the closed derivation set; never filed, never a substitute for a filing. */
  readonly derived: Readonly<Partial<Record<LineItemId, NumericObservation>>>;
}

export interface PriceRecord {
  readonly securityId: string;
  readonly value: number;
  readonly currency: ReportingCurrency;
  readonly asOf: string;
  readonly kind: 'CLOSE' | 'VWAP' | 'LAST';
  readonly source: 'PIT_D01' | 'DATASET_EOD';
  readonly sourceRef: string;
  readonly adjustment: { readonly factor: number; readonly corporateActionId: string } | null;
}

export type CorporateActionType =
  | 'SPLIT'
  | 'BONUS'
  | 'CONSOLIDATION'
  | 'RIGHTS'
  | 'BUYBACK_TENDER'
  | 'BUYBACK_OPEN_MARKET'
  | 'MERGER'
  | 'DEMERGER'
  | 'SYMBOL_CHANGE'
  | 'NAME_CHANGE'
  | 'DELISTING'
  | 'PREFERENCE_REDEMPTION'
  | 'CAPITAL_REDUCTION';

export interface CorporateActionRecord {
  readonly actionId: string;
  readonly type: CorporateActionType;
  readonly effectiveDate: string;
  readonly subjectIssuerId: string;
  readonly subjectSecurityId: string | null;
  /** False ⇒ per-share series are NOT comparable across this boundary unless a factor is applied. */
  readonly perShareComparable: boolean;
  readonly adjustmentFactor: number | null;
  readonly factorBasis: string | null;
  readonly successors: readonly { readonly issuerId: string; readonly ratio: number }[];
  readonly sourceRef: string;
}

export interface IngestionIssue {
  readonly severity: 'ERROR' | 'WARNING';
  readonly code: string;
  readonly subject: string;
  readonly detail: string;
}

/** The dataset content. `manifest` is computed from this and is not part of it. */
/** Owner-supplied Banking V3 input, explicitly bound to one issuer and standalone quarter.
 * Source assertions are not independent financial validation. */
export interface BankingV3EvidenceRecord {
  readonly issuerId: string;
  readonly periodEnd: string;
  readonly filingRef: string;
  readonly input: {
    readonly issuer: 'AU_SFB' | 'HDFC_Bank' | 'ICICI_Bank' | 'SBI';
    readonly quarter: string;
    readonly values: Readonly<Record<'roa' | 'roe' | 'nim' | 'casa' | 'gnpa' | 'nnpa' | 'cet1' | 'car' | 'growth' | 'efficiency' | 'bookValuePerShare' | 'marketClose', number | null>>;
    readonly maskReasons: Readonly<Partial<Record<'roa' | 'roe' | 'nim' | 'casa' | 'gnpa' | 'nnpa' | 'cet1' | 'car' | 'growth' | 'efficiency' | 'bookValuePerShare' | 'marketClose', string>>>;
    readonly nimBasis: 'IEA' | 'WHOLE_BANK' | 'ISSUER_REPORTED' | null;
    readonly sourceCaptures: readonly {readonly sourceRef: string; readonly retrievedLater: boolean | null; readonly capturePrecision: 'TIMESTAMP' | 'DATE' | 'UNKNOWN'; readonly captureTimestamp: string | null; readonly captureDate: string | null}[];
    readonly valuationProvenance: {readonly bvpsBasis: 'ISSUER_REPORTED_STANDALONE_ORDINARY' | null; readonly financialPublicationDate: string | null; readonly closeDate: string | null};
  };
}

export interface DatasetContent {
  /**
   * The schema the dataset declares. Optional so hand-built fixtures keep compiling; an absent value means V1,
   * which is the conservative reading (a V1 build cannot represent the V2 associates/JV item).
   */
  readonly datasetSchema?: DatasetSchema;
  readonly issuers: readonly IssuerRecord[];
  readonly securities: readonly SecurityRecord[];
  readonly listings: readonly ListingRecord[];
  readonly periods: readonly NormalizedPeriod[];
  readonly prices: readonly PriceRecord[];
  readonly corporateActions: readonly CorporateActionRecord[];
  readonly operatingMetrics: readonly OperatingMetricRecord[];
  readonly bankingV3Evidence?: readonly BankingV3EvidenceRecord[];
  readonly issues: readonly IngestionIssue[];
}
