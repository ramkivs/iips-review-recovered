import { noAuthFetch } from '../core/network/noAuthFetch';

export interface CompanyPriceListingChoice {
  readonly listingId: string;
  readonly exchange: 'NSE' | 'BSE';
  readonly symbol: string;
  readonly series: string;
  readonly securityId: string;
  readonly sourceRef: string;
}

export interface CompanyPriceFreshnessStatus {
  readonly domain: string;
  readonly freshness: string;
  readonly verdict: string;
  readonly cacheState: string;
  readonly asOf: string | null;
  readonly receivedAt: string | null;
  readonly evaluatedAt: string;
  readonly timestampEvidence: string;
  readonly thresholdSeconds: number;
  readonly ageSeconds: number | null;
  readonly staleConcessionActive: boolean;
  readonly suppressExecution: boolean;
  readonly eligibleForUse: boolean;
  readonly evidenceAvailable: boolean;
  readonly explanation: string;
}

export interface CompanyPriceQuote {
  readonly outcome: 'CURRENT' | 'STALE' | 'UNAVAILABLE' | 'UNMAPPED' | 'MALFORMED_IDENTITY';
  /** Resolved IPD provider security identity used for the exact W-29 request. */
  readonly securityId: string | null;
  readonly value: {
    readonly companyId: string;
    readonly ltp: number;
    readonly currency: string;
    readonly symbol: string;
    readonly exchange: string;
  } | null;
  readonly asOf: string | null;
  readonly freshness: string;
  readonly freshnessVerdict: string | null;
  readonly freshnessStatus: CompanyPriceFreshnessStatus | null;
  readonly providerQualification: string;
  readonly provenance: {
    readonly sourceClassification: string | null;
    readonly dataVersion: string | null;
    readonly lineageHash: string | null;
    readonly vendorTier: string | null;
  } | null;
  readonly unavailable: { readonly code: string; readonly message: string } | null;
  readonly unmapped: { readonly code: string; readonly message: string } | null;
  readonly malformedIdentity: { readonly code: string; readonly reason: string } | null;
  readonly freshnessStatusFailure: { readonly code: string; readonly message: string } | null;
}

export interface CompanyPriceContextView {
  readonly status: 'OK' | 'UNAVAILABLE';
  readonly issuerId?: string;
  readonly identityState?: 'RESOLVED' | 'AMBIGUOUS' | 'UNRESOLVED' | 'WRONG_VENUE';
  readonly reason?: string | null;
  readonly selectedListing?: CompanyPriceListingChoice | null;
  readonly listingChoices?: readonly CompanyPriceListingChoice[];
  readonly identityCoverage?: {
    readonly sourceClass: 'SYNTHETIC_FIXTURE' | 'OPERATOR_SUPPLIED' | null;
    readonly rosterVersion: string | null;
    readonly listingMapVersion: string | null;
    readonly identityAsOf: string | null;
    readonly candidateListings: number;
    readonly quoteRequested: boolean;
  };
  readonly quote?: CompanyPriceQuote | null;
  readonly quoteCoverage?: {
    readonly requestedCount: number;
    readonly providerPricedCount: number;
    readonly displayedPriceCount: number;
    readonly counts: Readonly<Record<string, number>>;
  } | null;
  readonly observationIdentityMatch?: 'MATCHED' | 'MISMATCHED' | null;
  readonly providerQualification?: string | null;
}

export function companyPriceContextPath(
  issuerId: string,
  selection?: Pick<CompanyPriceListingChoice, 'listingId' | 'exchange'>,
): string {
  const path = `/api/investment/company/${encodeURIComponent(issuerId)}/price-context`;
  if (selection === undefined) return path;
  const params = new URLSearchParams({ listingId: selection.listingId, exchange: selection.exchange });
  return `${path}?${params.toString()}`;
}

export async function fetchCompanyPriceContext(
  issuerId: string,
  selection?: Pick<CompanyPriceListingChoice, 'listingId' | 'exchange'>,
  requestQuote = false,
  baseUrl = '',
): Promise<CompanyPriceContextView> {
  if (requestQuote && selection === undefined) {
    throw new Error('An exact governed listing is required for an explicit quote request.');
  }
  const response = await noAuthFetch(`${baseUrl}${companyPriceContextPath(issuerId, selection)}`, {
    method: requestQuote ? 'POST' : 'GET',
  });
  if (!response.ok) throw new Error(`company price context returned ${response.status}`);
  return await response.json() as CompanyPriceContextView;
}
