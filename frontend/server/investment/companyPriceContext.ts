/**
 * W-32 — issuer-scoped price context for the IID assessment surface.
 *
 * `/research/company/:id` and `/api/company/:id` are sector-reference capabilities; this
 * route is deliberately mounted only beneath the IID issuer-id namespace. It resolves the
 * issuer, its assessable equity security, and an effective NSE/BSE listing from the governed
 * identity files before it can call W-29. No issuer/security/listing is guessed from a sector,
 * name, or symbol.
 *
 * GET resolves identity and listing choices only; it never consumes a quote, even when one
 * listing is unique or selected. With multiple active venues it returns candidates and makes
 * NO quote call. Only a deliberate POST carrying one exact listing and venue can request a
 * quote, and that selection is revalidated against source files before `consumeQuotes` is
 * reached. Historical data is not included here; W-39 remains a separate boundary.
 */
import type http from 'node:http';
import {
  parseIssuerId,
  parseListingId,
  parseSecurityId,
  listingParts,
  isListingSeriesForExchange,
} from '../../../iips-platform/src/investment/contracts/ids';
import { loadRuntimeIdentitySources } from '../../../iips-platform/src/investment/identity/runtime';
import type { IdentitySources, ListingMapEntry } from '../../../iips-platform/src/investment/identity/types';
import {
  consumeQuotes,
  type QuoteConsumptionDeps,
  type QuoteConsumptionEntry,
} from '../market-data/quoteConsumptionBoundary';
import { DHAN_IDENTITY_ROUTES, requestDhanIdentity } from '../market-data/dhanIdentityTransport';

export const COMPANY_PRICE_CONTEXT_PATTERN = /^\/api\/investment\/company\/([^/?#]+)\/price-context$/;

export type CompanyPriceIdentityState = 'RESOLVED' | 'AMBIGUOUS' | 'UNRESOLVED' | 'WRONG_VENUE';

export interface CompanyPriceListingChoice {
  readonly listingId: string;
  readonly exchange: 'NSE' | 'BSE';
  readonly symbol: string;
  readonly series: string;
  readonly securityId: string;
  readonly sourceRef: string;
}

export interface CompanyPriceContextView {
  readonly status: 'OK';
  readonly issuerId: string;
  readonly identityState: CompanyPriceIdentityState;
  readonly reason: string | null;
  readonly selectedListing: CompanyPriceListingChoice | null;
  readonly listingChoices: readonly CompanyPriceListingChoice[];
  readonly identityCoverage: {
    readonly sourceClass: IdentitySources['rosterDataClass'] | null;
    readonly rosterVersion: string | null;
    readonly listingMapVersion: string | null;
    readonly identityAsOf: string | null;
    readonly candidateListings: number;
    readonly quoteRequested: boolean;
  };
  readonly quote: BrowserQuoteEntry | null;
  readonly quoteCoverage: {
    readonly requestedCount: number;
    readonly providerPricedCount: number;
    readonly displayedPriceCount: number;
    readonly counts: Readonly<Record<string, number>>;
  } | null;
  readonly observationIdentityMatch: 'MATCHED' | 'MISMATCHED' | null;
  /** A provider-level qualification field; never a classification of this observation. */
  readonly providerQualification: string | null;
}

/** Browser projection omits W-24 action/trace details while retaining observation provenance. */
type BrowserQuoteEntry = Omit<QuoteConsumptionEntry, 'trace' | 'provenance'> & {
  readonly provenance: {
    readonly sourceClassification: string | null;
    readonly dataVersion: string | null;
    readonly lineageHash: string | null;
    readonly vendorTier: string | null;
  } | null;
};

export interface CompanyPriceContextDependencies {
  readonly loadSources?: () => ReturnType<typeof loadRuntimeIdentitySources>;
  readonly quoteDeps?: QuoteConsumptionDeps;
  /** Published IPD ISIN qualification and exact-resolve contracts, injectable for synthetic verification. */
  readonly qualifyIpd?: (isin: string, exchange: 'NSE' | 'BSE') => Promise<{ readonly ok: true; readonly data: unknown } | { readonly ok: false }>;
  readonly resolveIpdIdentity?: (companyId: string, exchange: 'NSE' | 'BSE', securityId: string) => Promise<{ readonly ok: true; readonly data: unknown } | { readonly ok: false }>;
  readonly today?: () => string;
}

interface IpdQualifiedIdentity {
  readonly status: 'QUALIFIED';
  readonly companyId: string;
  readonly exchange: 'NSE' | 'BSE';
  readonly isinAuthority: 'NON_AUTHORITATIVE';
  readonly securityIdentity: {
    readonly securityId: string;
    readonly isin: string;
    readonly series: string;
    readonly isinAuthority: 'NON_AUTHORITATIVE';
  };
}

/**
 * Resolve the IPD identity from its governed P04-ISIN/P7 qualification contract, not search
 * display text. IPD owns provider-series qualification (e.g. BSE `A` vs IID `EQ`).
 */
async function resolveIpdIdentity(
  listing: CompanyPriceListingChoice,
  issuerId: string,
  deps: CompanyPriceContextDependencies,
): Promise<IpdQualifiedIdentity | null> {
  const isin = listing.securityId.startsWith('ISIN:') ? listing.securityId.split(':')[1] : undefined;
  if (!isin) return null;
  const qualify = deps.qualifyIpd ?? (async (value: string, exchange: 'NSE' | 'BSE') => {
    const result = await requestDhanIdentity(DHAN_IDENTITY_ROUTES.qualify, { isin: value, exchange });
    return result.ok ? { ok: true as const, data: result.data } : { ok: false as const };
  });
  let outcome: Awaited<ReturnType<typeof qualify>>;
  try { outcome = await qualify(isin, listing.exchange); }
  catch { return null; }
  if (!outcome.ok || typeof outcome.data !== 'object' || outcome.data === null) return null;
  const qualified = outcome.data as Partial<IpdQualifiedIdentity> & { readonly securityIdentity?: Partial<IpdQualifiedIdentity['securityIdentity']> };
  const identity = qualified.securityIdentity;
  if (qualified.status !== 'QUALIFIED' || typeof qualified.companyId !== 'string' || qualified.companyId.trim() === '' ||
      qualified.companyId.trim().toUpperCase() === issuerId.trim().toUpperCase() || qualified.exchange !== listing.exchange || qualified.isinAuthority !== 'NON_AUTHORITATIVE' ||
      identity?.isin !== isin || identity.isinAuthority !== 'NON_AUTHORITATIVE' || typeof identity.series !== 'string' || identity.series.trim() === '' ||
      identity.securityId !== `ISIN:${isin}:${identity.series}`) return null;
  const companyId = qualified.companyId.trim();
  const securityId = identity.securityId;
  const resolve = deps.resolveIpdIdentity ?? (async (id: string, exchange: 'NSE' | 'BSE', resolvedSecurityId: string) => {
    const result = await requestDhanIdentity(DHAN_IDENTITY_ROUTES.resolve, { companyId: id, exchange, securityId: resolvedSecurityId });
    return result.ok ? { ok: true as const, data: result.data } : { ok: false as const };
  });
  let exact: Awaited<ReturnType<typeof resolve>>;
  try { exact = await resolve(companyId, listing.exchange, securityId); }
  catch { return null; }
  if (!exact.ok || typeof exact.data !== 'object' || exact.data === null) return null;
  const resolved = exact.data as Partial<IpdQualifiedIdentity> & { readonly securityIdentity?: Partial<IpdQualifiedIdentity['securityIdentity']> };
  if (resolved.status !== 'QUALIFIED' || resolved.companyId !== companyId || resolved.exchange !== listing.exchange ||
      resolved.securityIdentity?.isin !== isin || resolved.securityIdentity.securityId !== securityId ||
      resolved.securityIdentity.series !== identity.series || resolved.isinAuthority !== 'NON_AUTHORITATIVE' ||
      resolved.securityIdentity.isinAuthority !== 'NON_AUTHORITATIVE') return null;
  return {
    ...qualified,
    companyId,
    securityIdentity: { ...identity, securityId },
  } as IpdQualifiedIdentity;
}

interface ParsedRoute {
  readonly issuerId: string;
  readonly listingId: string | null;
  readonly exchange: string | null;
  readonly invalidSelection: boolean;
}

function parseRoute(url: string | undefined): ParsedRoute | null {
  const raw = url ?? '';
  const path = raw.split('?')[0] ?? '';
  const match = COMPANY_PRICE_CONTEXT_PATTERN.exec(path);
  if (!match) return null;
  let issuerId: string;
  try {
    issuerId = decodeURIComponent(match[1]!);
  } catch {
    return null;
  }
  const query = raw.split('?')[1] ?? '';
  const params = new URLSearchParams(query);
  const listingIds = params.getAll('listingId');
  const exchanges = params.getAll('exchange');
  if (listingIds.length > 1 || exchanges.length > 1) {
    return { issuerId, listingId: null, exchange: null, invalidSelection: true };
  }
  const listingId = listingIds[0] ?? null;
  const exchange = exchanges[0] ?? null;
  return {
    issuerId,
    listingId,
    exchange,
    invalidSelection:
      (listingId !== null && listingId.trim() === '') ||
      (exchange !== null && exchange !== 'NSE' && exchange !== 'BSE') ||
      (listingId === null && exchange !== null && exchange !== 'NSE' && exchange !== 'BSE'),
  };
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

function listingChoice(entry: ListingMapEntry): CompanyPriceListingChoice | null {
  try {
    const listingId = parseListingId(entry.listingId);
    const security = parseSecurityId(entry.securityId);
    const parts = listingParts(listingId);
    if (
      parts.exchange !== entry.exchange || parts.symbol !== entry.symbol || parts.series !== entry.series ||
      parts.instrumentType !== entry.instrumentType || entry.instrumentType !== 'EQUITY' ||
      !isListingSeriesForExchange(entry.exchange, entry.series)
    ) return null;
    const isin = security.slice('IN:ISIN:'.length);
    return {
      listingId,
      exchange: entry.exchange as 'NSE' | 'BSE',
      symbol: entry.symbol,
      series: entry.series,
      securityId: `ISIN:${isin}:${entry.series}`,
      sourceRef: entry.sourceRef,
    };
  } catch {
    return null;
  }
}

function isActive(entry: ListingMapEntry, asOf: string): boolean {
  return entry.effectiveFrom <= asOf && (entry.effectiveTo === null || entry.effectiveTo >= asOf);
}

function emptyView(
  issuerId: string,
  sources: IdentitySources,
  identityState: CompanyPriceIdentityState,
  reason: string,
  choices: readonly CompanyPriceListingChoice[],
  identityAsOf: string | null = null,
): CompanyPriceContextView {
  return {
    status: 'OK',
    issuerId,
    identityState,
    reason,
    selectedListing: null,
    listingChoices: choices,
    identityCoverage: {
      sourceClass: sources.rosterDataClass,
      rosterVersion: sources.versions.rosterVersion,
      listingMapVersion: sources.versions.listingMapVersion,
      identityAsOf,
      candidateListings: choices.length,
      quoteRequested: false,
    },
    quote: null,
    quoteCoverage: null,
    observationIdentityMatch: null,
    providerQualification: null,
  };
}

function toBrowserQuote(entry: QuoteConsumptionEntry): BrowserQuoteEntry {
  const { trace, provenance, ...fields } = entry;
  void trace;
  return {
    ...fields,
    provenance: provenance === null ? null : {
      sourceClassification: provenance.sourceClassification,
      dataVersion: provenance.dataVersion,
      lineageHash: provenance.lineageHash,
      vendorTier: provenance.vendorTier,
    },
  };
}

/** Resolve the issuer's exact venue; consume through W-29 only when explicitly requested. */
export async function buildCompanyPriceContext(
  rawIssuerId: string,
  rawExchange: string | null,
  requestedListingId: string | null = null,
  deps: CompanyPriceContextDependencies = {},
  requestQuote = false,
): Promise<CompanyPriceContextView | { readonly status: 'UNAVAILABLE'; readonly reason: 'IDENTITY_SOURCES_UNAVAILABLE' }> {
  let issuerId: string;
  try {
    issuerId = parseIssuerId(rawIssuerId);
  } catch {
    return {
      status: 'OK', issuerId: rawIssuerId, identityState: 'UNRESOLVED', reason: 'ISSUER_ID_INVALID',
      selectedListing: null, listingChoices: [],
      identityCoverage: { sourceClass: null, rosterVersion: null, listingMapVersion: null, identityAsOf: null, candidateListings: 0, quoteRequested: false },
      quote: null, quoteCoverage: null, observationIdentityMatch: null, providerQualification: null,
    };
  }

  const loaded = (deps.loadSources ?? loadRuntimeIdentitySources)();
  if (!loaded.available) return { status: 'UNAVAILABLE', reason: 'IDENTITY_SOURCES_UNAVAILABLE' };
  const sources = loaded.sources;
  const issuers = sources.roster.issuers.filter((issuer) => issuer.issuerId === issuerId);
  if (issuers.length !== 1) {
    return emptyView(issuerId, sources, issuers.length > 1 ? 'AMBIGUOUS' : 'UNRESOLVED', issuers.length > 1 ? 'ISSUER_ID_DUPLICATED' : 'ISSUER_NOT_IN_ROSTER', []);
  }
  const issuer = issuers[0]!;
  if (issuer.status !== 'ELIGIBLE' || issuer.foreignIssuer || issuer.equityIsin === null) {
    return emptyView(issuerId, sources, 'UNRESOLVED', 'ISSUER_NOT_ELIGIBLE_FOR_LISTED_EQUITY', []);
  }

  const securityId = `IN:ISIN:${issuer.equityIsin}`;
  const securities = sources.roster.securities.filter((security) =>
    security.issuerId === issuerId && security.securityId === securityId && security.isin === issuer.equityIsin &&
    security.instrumentType === 'EQUITY' && security.status === 'ASSESSABLE',
  );
  if (securities.length !== 1) {
    return emptyView(issuerId, sources, securities.length > 1 ? 'AMBIGUOUS' : 'UNRESOLVED', securities.length > 1 ? 'EQUITY_SECURITY_AMBIGUOUS' : 'EQUITY_SECURITY_UNAVAILABLE', []);
  }

  const asOf = (deps.today ?? (() => new Date().toISOString().slice(0, 10)))();
  const securityLinkedEntries = sources.listingMap.entries.filter((entry) => entry.securityId === securityId);
  // A security linked to another issuer is a conflict, not an alternate identity to choose from.
  if (securityLinkedEntries.some((entry) => entry.issuerId !== issuerId)) {
    return emptyView(issuerId, sources, 'UNRESOLVED', 'ISSUER_SECURITY_LISTING_CONFLICT', [], asOf);
  }
  const activeEntries = sources.listingMap.entries.filter((entry) =>
    entry.issuerId === issuerId && entry.securityId === securityId && entry.instrumentType === 'EQUITY' && isActive(entry, asOf),
  );
  const choices = activeEntries.map(listingChoice);
  if (choices.some((choice) => choice === null)) {
    return emptyView(issuerId, sources, 'UNRESOLVED', 'LISTING_IDENTITY_MALFORMED', [], asOf);
  }
  const validChoices = choices as CompanyPriceListingChoice[];
  if (rawExchange !== null && rawExchange !== 'NSE' && rawExchange !== 'BSE') {
    return emptyView(issuerId, sources, 'WRONG_VENUE', 'VENUE_NOT_SUPPORTED', validChoices, asOf);
  }
  let venueChoices = validChoices;
  if (requestedListingId !== null) {
    const exactListing = validChoices.filter((choice) => choice.listingId === requestedListingId);
    if (exactListing.length !== 1 || (rawExchange !== null && exactListing[0]?.exchange !== rawExchange)) {
      return emptyView(issuerId, sources, 'WRONG_VENUE', 'SELECTED_LISTING_DOES_NOT_MATCH_ISSUER_AND_VENUE', validChoices, asOf);
    }
    venueChoices = exactListing;
  } else if (rawExchange !== null) {
    venueChoices = validChoices.filter((choice) => choice.exchange === rawExchange);
    if (venueChoices.length === 0) {
      return emptyView(issuerId, sources, 'WRONG_VENUE', 'VENUE_NOT_LISTED_FOR_ISSUER', validChoices, asOf);
    }
  }
  if (venueChoices.length === 0) return emptyView(issuerId, sources, 'UNRESOLVED', 'NO_ACTIVE_EQUITY_LISTING', [], asOf);
  if (venueChoices.length > 1) return emptyView(issuerId, sources, 'AMBIGUOUS', rawExchange === null ? 'VENUE_SELECTION_REQUIRED' : 'MULTIPLE_LISTINGS_AT_VENUE', venueChoices, asOf);

  const selectedListing = venueChoices[0]!;
  if (requestQuote && (requestedListingId === null || rawExchange === null)) {
    return emptyView(issuerId, sources, 'WRONG_VENUE', 'EXPLICIT_LISTING_REQUIRED_FOR_QUOTE', validChoices, asOf);
  }
  const ipdIdentity = await resolveIpdIdentity(selectedListing, issuerId, deps);
  if (ipdIdentity === null) {
    return emptyView(issuerId, sources, 'UNRESOLVED', 'IPD_COMPANY_ID_UNRESOLVED_OR_AMBIGUOUS', validChoices, asOf);
  }
  if (!requestQuote) {
    return {
      status: 'OK',
      issuerId,
      identityState: 'RESOLVED',
      reason: null,
      selectedListing,
      listingChoices: validChoices,
      identityCoverage: {
        sourceClass: sources.rosterDataClass,
        rosterVersion: sources.versions.rosterVersion,
        listingMapVersion: sources.versions.listingMapVersion,
        identityAsOf: asOf,
        candidateListings: validChoices.length,
        quoteRequested: false,
      },
      quote: null,
      quoteCoverage: null,
      observationIdentityMatch: null,
      providerQualification: null,
    };
  }
  const ipdCompanyId = ipdIdentity.companyId;
  const exchangeSegment = selectedListing.exchange === 'NSE' ? 'NSE_EQ' : 'BSE_EQ';
  const batch = await consumeQuotes([{
    companyId: ipdCompanyId,
    securityId: ipdIdentity.securityIdentity.securityId,
    exchangeSegment,
  }], deps.quoteDeps);
  const consumed = batch.entries[0];
  if (!consumed) {
    return emptyView(issuerId, sources, 'UNRESOLVED', 'QUOTE_CONSUMER_RETURNED_NO_ENTRY', validChoices, asOf);
  }
  const hasObservation = (consumed.outcome === 'CURRENT' || consumed.outcome === 'STALE') && consumed.value !== null;
  const observationMatchesResolvedIdentity = hasObservation && consumed.securityId === ipdIdentity.securityIdentity.securityId &&
    consumed.request.companyId === ipdCompanyId && consumed.request.securityId === ipdIdentity.securityIdentity.securityId &&
    consumed.request.exchangeSegment === exchangeSegment && consumed.value?.companyId === ipdCompanyId &&
    consumed.value.exchange === selectedListing.exchange;
  const safeConsumed: QuoteConsumptionEntry = hasObservation && !observationMatchesResolvedIdentity
    ? {
        ...consumed,
        outcome: 'UNAVAILABLE',
        value: null,
        asOf: null,
        receivedAt: null,
        evaluatedAt: null,
        qualityState: null,
        freshness: 'UNAVAILABLE',
        freshnessVerdict: null,
        unmapped: null,
        malformedIdentity: null,
        unavailable: {
          code: 'OBSERVATION_IDENTITY_MISMATCH',
          message: 'The returned quote company, security, or venue did not match the selected governed listing.',
          connectionAttempted: true,
          notAttempted: false,
        },
        provenance: null,
      }
    : consumed;
  return {
    status: 'OK',
    issuerId,
    identityState: 'RESOLVED',
    reason: null,
    selectedListing,
    listingChoices: validChoices,
    identityCoverage: {
      sourceClass: sources.rosterDataClass,
      rosterVersion: sources.versions.rosterVersion,
      listingMapVersion: sources.versions.listingMapVersion,
      identityAsOf: asOf,
      candidateListings: validChoices.length,
      quoteRequested: true,
    },
    quote: toBrowserQuote(safeConsumed),
    quoteCoverage: {
      requestedCount: batch.requestedCount,
      providerPricedCount: batch.pricedCount,
      displayedPriceCount: observationMatchesResolvedIdentity ? 1 : 0,
      counts: batch.counts,
    },
    observationIdentityMatch: hasObservation ? observationMatchesResolvedIdentity ? 'MATCHED' : 'MISMATCHED' : null,
    providerQualification: consumed.providerQualification,
  };
}

/** HTTP handler mounted before IID-3's broader `/api/investment/company/:issuerId` handler. */
export async function handleCompanyPriceContextRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  deps: CompanyPriceContextDependencies = {},
): Promise<boolean> {
  const route = parseRoute(req.url);
  if (route === null) return false;
  const method = (req.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    res.writeHead(405, { allow: 'GET, POST', 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ error: 'method-not-allowed' }));
    return true;
  }
  // W-29 intentionally does not read ambient settings; bind them at this HTTP composition
  // boundary while preserving explicit dependencies (including an intentionally empty env).
  const requestDeps: CompanyPriceContextDependencies = {
    ...deps,
    quoteDeps: { ...deps.quoteDeps, env: deps.quoteDeps?.env ?? process.env },
  };
  if (route.invalidSelection) {
    const body = await buildCompanyPriceContext(route.issuerId, '__INVALID_VENUE__', null, requestDeps);
    sendJson(res, 200, body);
    return true;
  }
  // GET is identity-only. Quote consumption is available only through an explicit POST carrying
  // one exact, server-revalidated listing and venue.
  const body = await buildCompanyPriceContext(route.issuerId, route.exchange, route.listingId, requestDeps, method === 'POST');
  const status = body.status === 'UNAVAILABLE' ? 503 : 200;
  sendJson(res, status, body);
  return true;
}
