/**
 * Typed, source-separated completed-daily-close reference valuation.
 *
 * This module is a pure projector over an already available snapshot and explicit session
 * calendar. It performs no quote or history request, has no provider transport, and never
 * falls back between sources. The production screen currently has no source adapter enabled.
 */
import type { G2PortfolioView } from './userPortfolioContract.js';
import { validateCapturedRevisionRef } from '../market-data/dhanRevisionCoverage';

export type CloseReferenceSourceId =
  | 'LOCAL_VERIFIED_SNAPSHOT'
  | 'EQUICORE_NSE_DAILY'
  | 'DHAN_DAILY_HISTORY'
  | 'SYNTHETIC_FIXTURE_ONLY';
export type CloseReferenceExchange = 'NSE' | 'BSE';
export type CloseReferenceAdjustmentBasis = 'RAW_UNADJUSTED' | 'ADJUSTED_VERIFIED' | 'UNKNOWN';
export type CloseReferencePublication = 'FINAL' | 'UNCONFIRMED' | 'CORRECTED';
export type CloseReferenceFreshness = 'CURRENT' | 'STALE' | 'UNKNOWN';

export interface DailyCloseObservation {
  readonly source: CloseReferenceSourceId;
  readonly companyId: string;
  readonly securityId: string;
  readonly listingId: string;
  readonly exchange: CloseReferenceExchange;
  readonly sessionDate: string;
  readonly closePrice: number | null;
  readonly currency: string | null;
  readonly datasetVersion: string | null;
  readonly contentDigest: string | null;
  /** Null is permitted for a retained local snapshot when the original retrieval time is absent. */
  readonly retrievedAt: string | null;
  readonly publication: CloseReferencePublication;
  readonly freshness: CloseReferenceFreshness;
  readonly adjustmentBasis: CloseReferenceAdjustmentBasis;
  readonly corporateActionCoverage: 'COMPLETE' | 'INCOMPLETE' | 'UNKNOWN';
  readonly corporateActionVersion: string | null;
  readonly limitations: readonly string[];
}

export interface CompletedSessionCalendar {
  readonly calendarId: string;
  readonly version: string;
  readonly digest: string;
  readonly source: string;
  readonly coveredFrom: string;
  readonly coveredThrough: string;
  readonly days: readonly {
    readonly exchange: CloseReferenceExchange;
    readonly date: string;
    readonly status: 'OPEN' | 'CLOSED' | 'UNKNOWN';
    readonly closesAt: string | null;
  }[];
}

export interface CloseReferenceSnapshot {
  readonly source: CloseReferenceSourceId;
  readonly datasetVersion: string;
  readonly contentDigest: string;
  readonly capturedAt: string;
  /** Only source-declared coverage; never inferred from the first/last returned bar. */
  readonly coveredFrom: string;
  readonly coveredThrough: string;
  readonly supportedExchanges: readonly CloseReferenceExchange[];
  readonly limitations: readonly string[];
  readonly observations: readonly DailyCloseObservation[];
}

export interface CloseReferenceListingSelection {
  /** Index into the exact captured portfolio revision; not a symbol-derived mapping. */
  readonly positionIndex: number;
  readonly listingId: string;
  readonly listingMapVersion: string;
  readonly listingMapDigest: string;
}

export interface CloseReferenceSnapshotAdapter {
  readonly source: CloseReferenceSourceId;
  /** This interface is deliberately local-snapshot-only; it has no network/fetch operation. */
  readonly access: 'LOCAL_SNAPSHOT_ONLY';
  readSnapshot(): Promise<CloseReferenceSnapshot | null>;
}

export type CloseReferenceStatus =
  | 'REFERENCE_VALUED'
  | 'POSITION_INACTIVE'
  | 'IDENTITY_UNRESOLVED'
  | 'LISTING_ID_UNAVAILABLE'
  | 'LISTING_BINDING_INCOMPLETE'
  | 'LISTING_MISMATCH'
  | 'INVALID_POSITION_QUANTITY'
  | 'SOURCE_UNAVAILABLE'
  | 'SOURCE_MISMATCH'
  | 'UNSUPPORTED_VENUE'
  | 'CALENDAR_COVERAGE_MISSING'
  | 'CALENDAR_DATE_UNKNOWN'
  | 'NO_COMPLETED_SESSION'
  | 'BAR_UNAVAILABLE'
  | 'IDENTITY_MISMATCH'
  | 'WRONG_VENUE'
  | 'PUBLICATION_UNCONFIRMED'
  | 'PUBLICATION_UNKNOWN'
  | 'BAR_CORRECTED'
  | 'BAR_DUPLICATE_CONFLICT'
  | 'BAR_STALE'
  | 'BAR_FRESHNESS_UNKNOWN'
  | 'INVALID_PRICE'
  | 'PROVENANCE_INCOMPLETE'
  | 'BAR_AFTER_EVALUATION'
  | 'ADJUSTMENT_UNKNOWN'
  | 'CORPORATE_ACTION_COVERAGE_UNKNOWN';

export interface CloseReferencePosition {
  readonly rowId: string;
  readonly securityId: string | null;
  readonly listingId: string | null;
  readonly status: CloseReferenceStatus;
  readonly reason: string;
  readonly quantity: number;
  readonly storedMarketValue: number;
  readonly closePrice: number | null;
  readonly observedReferenceValue: number | null;
  readonly currency: string | null;
  readonly source: CloseReferenceSourceId | null;
  readonly sessionDate: string | null;
  readonly retrievedAt: string | null;
  readonly datasetVersion: string | null;
  readonly contentDigest: string | null;
  readonly adjustmentBasis: CloseReferenceAdjustmentBasis | null;
  readonly corporateActionVersion: string | null;
  readonly limitations: readonly string[];
}

export interface CloseReferenceValuationReport {
  readonly schema: 'iips.w30.completed-close-reference/v1';
  readonly capture: {
    readonly portfolioId: string;
    readonly revision: number;
    readonly provenanceDigest: string;
    readonly capturedAt: string;
  };
  readonly evaluatedAt: string;
  readonly requestedThroughDate: string;
  readonly source: CloseReferenceSourceId;
  readonly sourceVersion: string | null;
  readonly sourceDigest: string | null;
  readonly sourceLimitations: readonly string[];
  readonly calendar: { readonly calendarId: string; readonly version: string; readonly digest: string; readonly source: string } | null;
  readonly listingMapBinding: { readonly version: string; readonly digest: string } | null;
  readonly closeClassification: 'DAILY_BAR_REFERENCE_NOT_INDEPENDENTLY_CERTIFIED_AS_OFFICIAL_EXCHANGE_CLOSE';
  readonly positions: readonly CloseReferencePosition[];
  readonly totals: {
    readonly positions: number;
    readonly active: number;
    readonly inactive: number;
    readonly valued: number;
    readonly unvaluedActive: number;
    readonly observedReferenceTotal: number | null;
    readonly mixedCurrencies: boolean;
    readonly mixedSessionDates: boolean;
    readonly isPartial: boolean;
    readonly groups: readonly { readonly currency: string; readonly sessionDate: string; readonly positions: number; readonly value: number }[];
  };
}

export interface BuildCloseReferenceInput {
  readonly portfolio: G2PortfolioView;
  readonly requestedThroughDate: string;
  readonly evaluatedAt: string;
  readonly source: CloseReferenceSourceId;
  readonly snapshot: CloseReferenceSnapshot | null;
  readonly calendar: CompletedSessionCalendar | null;
  /** Exact governed listing-map resolution for each captured position; symbols are never used. */
  readonly listingSelections: readonly CloseReferenceListingSelection[];
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DIGEST_PATTERN = /^[a-f0-9]{64}$/i;
const CLOSE_CLASSIFICATION = 'DAILY_BAR_REFERENCE_NOT_INDEPENDENTLY_CERTIFIED_AS_OFFICIAL_EXCHANGE_CLOSE' as const;

function validDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function validInstant(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 19) === value.slice(0, 19);
}

function venueLocalDate(exchange: CloseReferenceExchange, instant: string): string | null {
  if (!validInstant(instant)) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: exchange === 'NSE' || exchange === 'BSE' ? 'Asia/Kolkata' : 'UTC',
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date(instant));
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value;
    const year = part('year');
    const month = part('month');
    const day = part('day');
    return year && month && day ? `${year}-${month}-${day}` : null;
  } catch {
    return null;
  }
}

function dateRange(from: string, through: string): string[] | null {
  if (!validDate(from) || !validDate(through) || from > through) return null;
  const spanDays = (Date.parse(`${through}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) / 86_400_000;
  if (spanDays > 3660) return null;
  const dates: string[] = [];
  for (let time = Date.parse(`${from}T00:00:00.000Z`); time <= Date.parse(`${through}T00:00:00.000Z`); time += 86_400_000) {
    dates.push(new Date(time).toISOString().slice(0, 10));
  }
  return dates;
}

function row(
  position: G2PortfolioView['holdings'][number],
  status: CloseReferenceStatus,
  reason: string,
  extra: Partial<CloseReferencePosition> = {},
): CloseReferencePosition {
  return {
    rowId: position.lineageDigest,
    securityId: position.securityIdentity?.securityId ?? null,
    listingId: null,
    status,
    reason,
    quantity: position.quantity,
    storedMarketValue: position.marketValue,
    closePrice: null,
    observedReferenceValue: null,
    currency: null,
    source: null,
    sessionDate: null,
    retrievedAt: null,
    datasetVersion: null,
    contentDigest: null,
    adjustmentBasis: null,
    corporateActionVersion: null,
    limitations: [],
    ...extra,
  };
}

function dailyCloseFingerprint(bar: DailyCloseObservation): string {
  // Field order is fixed so duplicate resolution never depends on array/object insertion order.
  return JSON.stringify([
    bar.source, bar.companyId, bar.securityId, bar.listingId, bar.exchange, bar.sessionDate,
    bar.closePrice, bar.currency, bar.datasetVersion, bar.contentDigest, bar.retrievedAt,
    bar.publication, bar.freshness, bar.adjustmentBasis, bar.corporateActionCoverage,
    bar.corporateActionVersion, bar.limitations,
  ]);
}

function hasConflictingDailyCloses(bars: readonly DailyCloseObservation[]): boolean {
  return new Set(bars.map(dailyCloseFingerprint)).size > 1;
}

function exactIdentity(position: G2PortfolioView['holdings'][number]): { companyId: string; securityId: string; exchange: CloseReferenceExchange } | null {
  const identity = position.securityIdentity;
  if (position.identityStatus !== 'RESOLVED' || position.resolutionDisposition === 'MANUAL_PERSONAL_ENTRY' ||
      typeof position.companyId !== 'string' || position.companyId.trim() === '' || identity == null ||
      (position.exchange !== 'NSE' && position.exchange !== 'BSE') ||
      typeof identity.securityId !== 'string' || identity.securityId !== `ISIN:${identity.isin}:${identity.series}` ||
      identity.isinAuthority !== 'NON_AUTHORITATIVE' || (position.isin !== undefined && position.isin !== identity.isin)) return null;
  return { companyId: position.companyId, securityId: identity.securityId, exchange: position.exchange };
}

function findCompletedSession(
  exchange: CloseReferenceExchange,
  throughDate: string,
  evaluatedAt: string,
  calendar: CompletedSessionCalendar | null,
): { ok: true; sessionDate: string } | { ok: false; status: 'CALENDAR_COVERAGE_MISSING' | 'CALENDAR_DATE_UNKNOWN' | 'NO_COMPLETED_SESSION'; reason: string } {
  if (calendar === null || !validDate(calendar.coveredFrom) || !validDate(calendar.coveredThrough) ||
      calendar.coveredFrom > throughDate || calendar.coveredThrough < throughDate) {
    return { ok: false, status: 'CALENDAR_COVERAGE_MISSING', reason: 'Explicit venue calendar does not cover the requested through-date.' };
  }
  if (typeof calendar.calendarId !== 'string' || calendar.calendarId.trim() === '' ||
      typeof calendar.version !== 'string' || calendar.version.trim() === '' ||
      typeof calendar.digest !== 'string' || !DIGEST_PATTERN.test(calendar.digest) ||
      typeof calendar.source !== 'string' || calendar.source.trim() === '' || !Array.isArray(calendar.days)) {
    return { ok: false, status: 'CALENDAR_DATE_UNKNOWN', reason: 'Calendar identity, version, digest, source provenance or day data is incomplete.' };
  }
  const evaluatedLocalDate = venueLocalDate(exchange, evaluatedAt);
  if (evaluatedLocalDate === null || throughDate > evaluatedLocalDate) {
    return { ok: false, status: 'CALENDAR_DATE_UNKNOWN', reason: `Requested through-date ${throughDate} is after the ${exchange} local evaluation date.` };
  }
  const dates = dateRange(calendar.coveredFrom, throughDate);
  if (dates === null) return { ok: false, status: 'CALENDAR_COVERAGE_MISSING', reason: 'Calendar date coverage is malformed.' };

  const byDate = new Map<string, CompletedSessionCalendar['days'][number]>();
  for (const candidate of calendar.days as readonly unknown[]) {
    if (candidate === null || typeof candidate !== 'object') {
      return { ok: false, status: 'CALENDAR_DATE_UNKNOWN', reason: 'Calendar contains a malformed day entry.' };
    }
    const day = candidate as Partial<CompletedSessionCalendar['days'][number]>;
    if ((day.exchange !== 'NSE' && day.exchange !== 'BSE') || typeof day.date !== 'string' || !validDate(day.date) ||
        (day.status !== 'OPEN' && day.status !== 'CLOSED' && day.status !== 'UNKNOWN')) {
      return { ok: false, status: 'CALENDAR_DATE_UNKNOWN', reason: 'Calendar contains an unrecognized venue, date or session status.' };
    }
    if (day.date < calendar.coveredFrom || day.date > calendar.coveredThrough) {
      return { ok: false, status: 'CALENDAR_DATE_UNKNOWN', reason: `Calendar entry ${day.date} is outside its declared coverage.` };
    }
    if (day.status === 'UNKNOWN') {
      return { ok: false, status: 'CALENDAR_DATE_UNKNOWN', reason: `Calendar status for ${day.exchange} ${day.date} is UNKNOWN.` };
    }
    if (day.status === 'OPEN') {
      if (typeof day.closesAt !== 'string' || !validInstant(day.closesAt) || venueLocalDate(day.exchange, day.closesAt) !== day.date) {
        return { ok: false, status: 'CALENDAR_DATE_UNKNOWN', reason: `Open-session close time for ${day.exchange} ${day.date} is missing, invalid or belongs to another local session date.` };
      }
    } else if (day.closesAt !== null) {
      return { ok: false, status: 'CALENDAR_DATE_UNKNOWN', reason: `Closed-session ${day.exchange} ${day.date} must not declare a close time.` };
    }
    if (day.exchange === exchange) {
      if (byDate.has(day.date)) return { ok: false, status: 'CALENDAR_DATE_UNKNOWN', reason: `Calendar has duplicate ${exchange} entries for ${day.date}.` };
      byDate.set(day.date, day as CompletedSessionCalendar['days'][number]);
    }
  }

  let latest: string | null = null;
  for (const date of dates) {
    const day = byDate.get(date);
    if (day === undefined) return { ok: false, status: 'CALENDAR_COVERAGE_MISSING', reason: `Calendar does not explicitly cover ${exchange} ${date}.` };
    if (day.status === 'CLOSED') continue;
    // All non-OPEN statuses were rejected above; this guard also protects runtime values
    // that bypass the TypeScript declaration.
    if (day.status !== 'OPEN' || typeof day.closesAt !== 'string') {
      return { ok: false, status: 'CALENDAR_DATE_UNKNOWN', reason: `Calendar session for ${exchange} ${date} is not recognized.` };
    }
    if (Date.parse(day.closesAt) <= Date.parse(evaluatedAt)) latest = date;
  }
  return latest === null
    ? { ok: false, status: 'NO_COMPLETED_SESSION', reason: `No completed ${exchange} session is established by the supplied calendar and evaluation time.` }
    : { ok: true, sessionDate: latest };
}

/** Pure read-only projection: no requests, no source fallback, no stored-price substitution. */
export function buildCloseReferenceValuation(input: BuildCloseReferenceInput):
  | { readonly ok: true; readonly report: CloseReferenceValuationReport }
  | { readonly ok: false; readonly code: string; readonly message: string } {
  const { portfolio, requestedThroughDate, evaluatedAt, source, snapshot, calendar, listingSelections } = input;
  if (portfolio === null || typeof portfolio !== 'object' || !Array.isArray(portfolio.holdings) ||
      typeof portfolio.portfolioId !== 'string' || !Number.isInteger(portfolio.revision) ||
      typeof portfolio.provenanceDigest !== 'string' || typeof portfolio.lastUpdated !== 'string') {
    return { ok: false, code: 'INVALID_PORTFOLIO_REVISION', message: 'The stored portfolio revision is incomplete.' };
  }
  const capture = { portfolioId: portfolio.portfolioId, revision: portfolio.revision, provenanceDigest: portfolio.provenanceDigest, capturedAt: portfolio.lastUpdated };
  const binding = validateCapturedRevisionRef(capture);
  if (!binding.ok) return binding;
  if (!validDate(requestedThroughDate) || !validInstant(evaluatedAt)) {
    return { ok: false, code: 'INVALID_REFERENCE_TIME', message: 'A valid market-session date and evaluation instant are required.' };
  }
  if (!Array.isArray(listingSelections)) {
    return { ok: false, code: 'LISTING_BINDING_INVALID', message: 'Exact governed listing selections are required; symbols are never used to infer a listing.' };
  }
  const listingByIndex = new Map<number, CloseReferenceListingSelection>();
  for (const selection of listingSelections) {
    if (selection === null || typeof selection !== 'object' ||
        !Number.isInteger(selection.positionIndex) || selection.positionIndex < 0 || selection.positionIndex >= portfolio.holdings.length ||
        typeof selection.listingId !== 'string' || typeof selection.listingMapVersion !== 'string' || typeof selection.listingMapDigest !== 'string' ||
        listingByIndex.has(selection.positionIndex)) {
      return { ok: false, code: 'LISTING_BINDING_INVALID', message: 'Listing selection indices must uniquely bind to rows in the exact captured revision.' };
    }
    listingByIndex.set(selection.positionIndex, selection);
  }
  const mapBindings = new Set([...listingByIndex.values()].filter((selection) =>
    selection.listingMapVersion.trim() !== '' && DIGEST_PATTERN.test(selection.listingMapDigest),
  ).map((selection) => JSON.stringify([selection.listingMapVersion, selection.listingMapDigest])));
  if (mapBindings.size > 1) {
    return { ok: false, code: 'LISTING_BINDING_INVALID', message: 'All listing selections must come from one exact listing-map version and digest.' };
  }
  const listingMapBinding = mapBindings.size === 1
    ? (() => { const [version, digest] = JSON.parse([...mapBindings][0]!) as [string, string]; return { version, digest }; })()
    : null;

  const sourceSnapshot = snapshot?.source === source ? snapshot : null;
  const positions: CloseReferencePosition[] = portfolio.holdings.map((storedPosition, index) => {
    // A per-row opaque local key keeps duplicate holdings distinct in the projection.
    const position = { ...storedPosition, lineageDigest: `close-reference-row-${index}` };
    if (!position.active) return row(position, 'POSITION_INACTIVE', 'Inactive stored position is excluded from reference totals.');
    if (!Number.isFinite(position.quantity) || position.quantity <= 0 || !Number.isFinite(position.marketValue)) {
      return row(position, 'INVALID_POSITION_QUANTITY', 'Stored quantity or reference-only stored amount is invalid; no valuation is computed.');
    }
    const identity = exactIdentity(position);
    if (identity === null) return row(position, 'IDENTITY_UNRESOLVED', 'Exact stored company, security and venue identity is not resolved; no substitute identity is selected.');
    const listing = listingByIndex.get(index);
    if (listing === undefined || listing.listingId.trim() === '') {
      return row(position, 'LISTING_ID_UNAVAILABLE', 'No exact governed listing is bound to this portfolio row; a listing is not inferred from its symbol.', { source });
    }
    if (listing.listingMapVersion.trim() === '' || !DIGEST_PATTERN.test(listing.listingMapDigest)) {
      return row(position, 'LISTING_BINDING_INCOMPLETE', 'The selected listing lacks a governed listing-map version or digest.', { source, listingId: listing.listingId });
    }
    if (sourceSnapshot === null) {
      const status = snapshot === null ? 'SOURCE_UNAVAILABLE' : 'SOURCE_MISMATCH';
      return row(position, status, snapshot === null ? `No ${source} snapshot is available; no other source is tried.` : `Snapshot source ${snapshot.source} does not match selected source ${source}; no fallback is used.`, { source, listingId: listing.listingId });
    }
    if (!sourceSnapshot.supportedExchanges.includes(identity.exchange)) {
      return row(position, 'UNSUPPORTED_VENUE', `${source} has no declared support for ${identity.exchange}; no other venue or source is used.`, { source, listingId: listing.listingId });
    }
    const session = findCompletedSession(identity.exchange, requestedThroughDate, evaluatedAt, calendar);
    if (!session.ok) return row(position, session.status, session.reason, { source, listingId: listing.listingId });

    if (sourceSnapshot.datasetVersion.trim() === '' || !DIGEST_PATTERN.test(sourceSnapshot.contentDigest) ||
        !validInstant(sourceSnapshot.capturedAt) || Date.parse(sourceSnapshot.capturedAt) > Date.parse(evaluatedAt) ||
        !validDate(sourceSnapshot.coveredFrom) || !validDate(sourceSnapshot.coveredThrough) ||
        sourceSnapshot.coveredFrom > sourceSnapshot.coveredThrough) {
      return row(position, 'PROVENANCE_INCOMPLETE', 'Selected source snapshot has invalid version, digest, capture time or declared date coverage.', { source, listingId: listing.listingId });
    }
    const sameSecurity = sourceSnapshot.observations.filter((bar) =>
      bar.source === source && bar.securityId === identity.securityId && bar.sessionDate === session.sessionDate,
    );
    const exactCompanyBars = sameSecurity.filter((candidate) => candidate.companyId === identity.companyId);
    const sameVenueBars = exactCompanyBars.filter((candidate) => candidate.exchange === identity.exchange);
    const wrongCompanyAtVenue = sameSecurity.some((candidate) =>
      candidate.exchange === identity.exchange && candidate.companyId !== identity.companyId,
    );
    if (sameVenueBars.length === 0 && wrongCompanyAtVenue) {
      return row(position, 'IDENTITY_MISMATCH', `A bar for ${session.sessionDate} has the same security string but a different company identity.`, { source, listingId: listing.listingId, sessionDate: session.sessionDate });
    }
    // A wrong-venue bar is only a failure when the selected venue has no candidate. If both
    // venues are present, continue with the exact venue rather than letting array order decide.
    if (sameVenueBars.length === 0 && exactCompanyBars.length > 0) {
      return row(position, 'WRONG_VENUE', `A bar for ${session.sessionDate} exists only for another venue; exact ${identity.exchange} identity is required.`, { source, listingId: listing.listingId, sessionDate: session.sessionDate });
    }
    if (sameVenueBars.length === 0) {
      return row(position, 'BAR_UNAVAILABLE', `No ${source} bar is available for the latest completed session ${session.sessionDate}; an older bar is not substituted.`, { source, listingId: listing.listingId, sessionDate: session.sessionDate, datasetVersion: sourceSnapshot.datasetVersion, contentDigest: sourceSnapshot.contentDigest, limitations: sourceSnapshot.limitations });
    }
    const sameListingBars = sameVenueBars.filter((candidate) => candidate.listingId === listing.listingId);
    if (sameListingBars.length === 0) {
      return row(position, 'LISTING_MISMATCH', 'Bars exist for the same company, security and venue but not the selected governed listing.', { source, listingId: listing.listingId, sessionDate: session.sessionDate });
    }
    // CORRECTED is a withholding signal even when a FINAL duplicate is also present. Check the
    // whole set before choosing any representative so output is independent of array order.
    if (sameListingBars.some((candidate) => candidate.publication === 'CORRECTED')) {
      return row(position, 'BAR_CORRECTED', 'Source marks a matching daily bar as corrected; no duplicate or alternate is used to bypass correction policy.', { source, listingId: listing.listingId, sessionDate: session.sessionDate });
    }
    const knownPublications: readonly string[] = ['FINAL', 'UNCONFIRMED', 'CORRECTED'];
    if (sameListingBars.some((candidate) => !knownPublications.includes(candidate.publication))) {
      return row(position, 'PUBLICATION_UNKNOWN', 'Daily-bar publication value is unrecognized; the reference is withheld.', { source, listingId: listing.listingId, sessionDate: session.sessionDate });
    }
    if (hasConflictingDailyCloses(sameListingBars)) {
      return row(position, 'BAR_DUPLICATE_CONFLICT', 'Conflicting bars share the exact company, security, venue, listing and session; no row is selected by order.', { source, listingId: listing.listingId, sessionDate: session.sessionDate });
    }
    // Exact duplicate records have identical evidence, so any representative is equivalent.
    const bar = sameListingBars[0]!;
    const common = {
      source,
      listingId: listing.listingId,
      sessionDate: bar.sessionDate,
      retrievedAt: bar.retrievedAt,
      datasetVersion: bar.datasetVersion ?? sourceSnapshot.datasetVersion,
      contentDigest: bar.contentDigest ?? sourceSnapshot.contentDigest,
      adjustmentBasis: bar.adjustmentBasis,
      corporateActionVersion: bar.corporateActionVersion,
      limitations: [...sourceSnapshot.limitations, ...bar.limitations, 'Daily bar is a reference observation; it is not independently certified as the official exchange close or an execution price.'],
    };
    if (bar.publication === 'UNCONFIRMED') return row(position, 'PUBLICATION_UNCONFIRMED', 'Source has not established final publication for this daily bar; it is withheld.', common);
    if (bar.publication === 'CORRECTED') return row(position, 'BAR_CORRECTED', 'Source marks this bar as corrected; this reference view withholds it pending a qualified correction policy.', common);
    if (bar.freshness === 'STALE') return row(position, 'BAR_STALE', 'The selected source marks this retained bar stale; no older or other-source fallback is used.', common);
    if (bar.freshness !== 'CURRENT') return row(position, 'BAR_FRESHNESS_UNKNOWN', 'Source freshness is unknown; the daily bar is withheld.', common);
    if (bar.closePrice === null || !Number.isFinite(bar.closePrice) || bar.closePrice <= 0 ||
        bar.currency === null || !/^[A-Z]{3}$/.test(bar.currency)) {
      return row(position, 'INVALID_PRICE', 'Daily close price or currency is missing or invalid; stored prices are not used.', common);
    }
    if (!validDate(bar.sessionDate) ||
        (bar.datasetVersion !== null && bar.datasetVersion.trim() === '') ||
        (bar.contentDigest !== null && !DIGEST_PATTERN.test(bar.contentDigest)) ||
        sourceSnapshot.coveredFrom > bar.sessionDate || sourceSnapshot.coveredThrough < bar.sessionDate) {
      return row(position, 'PROVENANCE_INCOMPLETE', 'The selected source lacks coherent dataset version, content digest or declared date coverage.', common);
    }
    if (bar.retrievedAt !== null && (!validInstant(bar.retrievedAt) || Date.parse(bar.retrievedAt) > Date.parse(evaluatedAt))) {
      return row(position, 'BAR_AFTER_EVALUATION', 'The bar retrieval timestamp is invalid or later than this evaluation.', common);
    }
    if (bar.adjustmentBasis !== 'RAW_UNADJUSTED' && bar.adjustmentBasis !== 'ADJUSTED_VERIFIED') {
      return row(position, 'ADJUSTMENT_UNKNOWN', 'Adjustment basis is unknown or unrecognized; the bar is withheld.', common);
    }
    if (bar.corporateActionCoverage !== 'COMPLETE' || bar.corporateActionVersion === null || bar.corporateActionVersion.trim() === '') {
      return row(position, 'CORPORATE_ACTION_COVERAGE_UNKNOWN', 'Corporate-action coverage or its version is not complete; no adjusted valuation is inferred.', common);
    }
    const observedReferenceValue = Math.round(position.quantity * bar.closePrice * 100) / 100;
    return row(position, 'REFERENCE_VALUED', 'Eligible completed daily bar for the exact identity and venue; reference only, not live or execution-ready.', {
      ...common,
      closePrice: bar.closePrice,
      observedReferenceValue,
      currency: bar.currency,
    });
  });

  const active = positions.filter((position) => position.status !== 'POSITION_INACTIVE');
  const valued = positions.filter((position) => position.status === 'REFERENCE_VALUED');
  const groupsMap = new Map<string, { currency: string; sessionDate: string; positions: number; value: number }>();
  for (const position of valued) {
    const key = JSON.stringify([position.currency, position.sessionDate]);
    const bucket = groupsMap.get(key) ?? { currency: position.currency!, sessionDate: position.sessionDate!, positions: 0, value: 0 };
    bucket.positions += 1;
    bucket.value = Math.round((bucket.value + position.observedReferenceValue!) * 100) / 100;
    groupsMap.set(key, bucket);
  }
  const groups = [...groupsMap.values()].sort((left, right) => left.currency.localeCompare(right.currency) || left.sessionDate.localeCompare(right.sessionDate));
  const currencies = new Set(valued.map((position) => position.currency));
  const sessionDates = new Set(valued.map((position) => position.sessionDate));
  const mixedCurrencies = currencies.size > 1;
  const mixedSessionDates = sessionDates.size > 1;
  const singleGroup = groups.length === 1 && !mixedCurrencies && !mixedSessionDates;
  const observedReferenceTotal = singleGroup ? groups[0]!.value : null;
  const totals = {
    positions: positions.length,
    active: active.length,
    inactive: positions.length - active.length,
    valued: valued.length,
    unvaluedActive: active.length - valued.length,
    observedReferenceTotal,
    mixedCurrencies,
    mixedSessionDates,
    isPartial: active.length > valued.length,
    groups,
  };
  return {
    ok: true,
    report: {
      schema: 'iips.w30.completed-close-reference/v1',
      capture,
      evaluatedAt,
      requestedThroughDate,
      source,
      sourceVersion: sourceSnapshot?.datasetVersion ?? null,
      sourceDigest: sourceSnapshot?.contentDigest ?? null,
      sourceLimitations: sourceSnapshot?.limitations ?? ['No source snapshot is selected or available.'],
      calendar: calendar === null ? null : { calendarId: calendar.calendarId, version: calendar.version, digest: calendar.digest, source: calendar.source },
      listingMapBinding,
      closeClassification: CLOSE_CLASSIFICATION,
      positions,
      totals,
    },
  };
}

/** A local reader wrapper only; never use this for a provider-backed history request. */
export async function readCloseReferenceSnapshot(adapter: CloseReferenceSnapshotAdapter): Promise<CloseReferenceSnapshot | null> {
  if (adapter.access !== 'LOCAL_SNAPSHOT_ONLY') throw new Error('Only an explicitly local snapshot adapter is supported.');
  const snapshot = await adapter.readSnapshot();
  return snapshot?.source === adapter.source ? snapshot : null;
}
