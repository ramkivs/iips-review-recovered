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
  readonly issues: readonly IngestionIssue[];
}
