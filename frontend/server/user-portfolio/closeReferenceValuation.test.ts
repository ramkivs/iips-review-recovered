/** @vitest-environment node */
import { describe, expect, it, vi } from 'vitest';
import type { G2PortfolioView } from './userPortfolioContract.js';
import {
  buildCloseReferenceValuation,
  readCloseReferenceSnapshot,
  type CloseReferenceListingSelection,
  type CloseReferenceSnapshot,
  type CompletedSessionCalendar,
  type DailyCloseObservation,
} from './closeReferenceValuation';

const SOURCE = 'SYNTHETIC_FIXTURE_ONLY' as const;
const BASE_ID = { securityId: 'ISIN:INE002A01018:EQ', isin: 'INE002A01018', series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE' as const };
const CAPTURED = '2026-11-06T09:45:00.000Z';
const DIGEST_A = 'a'.repeat(64);
const DIGEST_B = 'b'.repeat(64);
const IDENTITY_B = { securityId: 'ISIN:INE009A01021:EQ', isin: 'INE009A01021', series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE' as const };
const listingIdFor = (companyId: string, exchange: string): string => `SYNTH-LISTING:${companyId}:${exchange}`;

function holding(overrides: Record<string, unknown> = {}) {
  return {
    symbol: 'SYNTH-A', companyId: 'SYNTH:COMPANY-A', isin: 'INE002A01018', exchange: 'NSE', securityIdentity: BASE_ID,
    quantity: 2, averageBuyPrice: 40, currentPrice: 50, marketValue: 100, weightPercentage: 100,
    active: true, sourceBroker: 'fictional-fixture', lineageDigest: DIGEST_A,
    identityStatus: 'RESOLVED', resolutionDisposition: 'CANONICAL_P04',
    ...overrides,
  };
}

function portfolio(holdings = [holding()]): G2PortfolioView {
  return {
    portfolioId: 'PORTFOLIO-SYNTHETIC', portfolioName: 'Synthetic only', revision: 12,
    holdings, totalMarketValue: 100, totalHoldingsCount: holdings.length, weightSumPercentage: 100,
    lastUpdated: CAPTURED, provenanceDigest: DIGEST_B, isSaved: true, contributions: [],
  } as unknown as G2PortfolioView;
}

function bar(overrides: Partial<DailyCloseObservation> = {}): DailyCloseObservation {
  return {
    source: SOURCE, companyId: 'SYNTH:COMPANY-A', securityId: BASE_ID.securityId, listingId: listingIdFor('SYNTH:COMPANY-A', 'NSE'), exchange: 'NSE',
    sessionDate: '2026-11-06', closePrice: 100.6, currency: 'INR', datasetVersion: 'fixture-close-v1',
    contentDigest: DIGEST_A, retrievedAt: '2026-11-06T10:03:00.000Z', publication: 'FINAL', freshness: 'CURRENT',
    adjustmentBasis: 'RAW_UNADJUSTED', corporateActionCoverage: 'COMPLETE', corporateActionVersion: 'fixture-actions-v1',
    limitations: ['fictional test data'],
    ...overrides,
  };
}

function snapshot(observations: readonly DailyCloseObservation[] = [bar()], overrides: Partial<CloseReferenceSnapshot> = {}): CloseReferenceSnapshot {
  return {
    source: SOURCE, datasetVersion: 'fixture-close-v1', contentDigest: DIGEST_B, capturedAt: '2026-11-06T10:04:00.000Z',
    coveredFrom: '2026-11-04', coveredThrough: '2026-11-06', supportedExchanges: ['NSE'],
    limitations: ['Synthetic snapshot only; no live provider or owner data.'], observations,
    ...overrides,
  };
}

function calendar(overrides: Partial<CompletedSessionCalendar> = {}): CompletedSessionCalendar {
  const days: CompletedSessionCalendar['days'] = [
    { exchange: 'NSE', date: '2026-11-04', status: 'OPEN', closesAt: '2026-11-04T10:00:00.000Z' },
    { exchange: 'NSE', date: '2026-11-05', status: 'OPEN', closesAt: '2026-11-05T10:00:00.000Z' },
    { exchange: 'NSE', date: '2026-11-06', status: 'OPEN', closesAt: '2026-11-06T10:00:00.000Z' },
    { exchange: 'NSE', date: '2026-11-07', status: 'CLOSED', closesAt: null },
    { exchange: 'NSE', date: '2026-11-08', status: 'CLOSED', closesAt: null },
  ];
  return {
    calendarId: 'synthetic-calendar', version: 'fixture-calendar-v1', digest: 'c'.repeat(64), source: 'fictional calendar fixture',
    coveredFrom: '2026-11-04', coveredThrough: '2026-11-08', days, ...overrides,
  };
}

function build(options: {
  readonly portfolio?: G2PortfolioView;
  readonly observations?: readonly DailyCloseObservation[];
  readonly snapshot?: CloseReferenceSnapshot | null;
  readonly calendar?: CompletedSessionCalendar | null;
  readonly source?: CloseReferenceSnapshot['source'];
  readonly through?: string;
  readonly evaluatedAt?: string;
  readonly listingSelections?: readonly CloseReferenceListingSelection[];
} = {}) {
  const evaluatedAt = options.evaluatedAt ?? '2026-11-06T10:05:00.000Z';
  const selectedPortfolio = options.portfolio ?? portfolio();
  const selectedSnapshot = options.snapshot === undefined
    ? snapshot(options.observations ?? [bar()], { capturedAt: evaluatedAt })
    : options.snapshot;
  const listingSelections = options.listingSelections ?? selectedPortfolio.holdings.map((item, positionIndex) => ({
    positionIndex,
    listingId: listingIdFor(item.companyId, item.exchange ?? 'NSE'),
    listingMapVersion: 'fixture-listing-map-v1',
    listingMapDigest: 'd'.repeat(64),
  }));
  return buildCloseReferenceValuation({
    portfolio: selectedPortfolio,
    requestedThroughDate: options.through ?? '2026-11-06',
    evaluatedAt,
    source: options.source ?? SOURCE,
    snapshot: selectedSnapshot,
    calendar: options.calendar === undefined ? calendar() : options.calendar,
    listingSelections,
  });
}

describe('completed daily-close reference valuation (synthetic, pure projection)', () => {
  it('uses the prior completed session before close and the same-day bar only after close', () => {
    const priorBar = bar({ sessionDate: '2026-11-05', closePrice: 99.5, retrievedAt: '2026-11-05T10:01:00.000Z' });
    const todayUnconfirmed = bar({ publication: 'UNCONFIRMED', retrievedAt: '2026-11-06T09:50:00.000Z' });
    const before = build({ observations: [priorBar, todayUnconfirmed], evaluatedAt: '2026-11-06T09:59:00.000Z' });
    expect(before.ok).toBe(true);
    if (before.ok) expect(before.report.positions[0]).toMatchObject({ status: 'REFERENCE_VALUED', sessionDate: '2026-11-05', closePrice: 99.5 });

    const after = build({ observations: [priorBar, bar()], evaluatedAt: '2026-11-06T10:05:00.000Z' });
    expect(after.ok).toBe(true);
    if (after.ok) expect(after.report.positions[0]).toMatchObject({ status: 'REFERENCE_VALUED', sessionDate: '2026-11-06', closePrice: 100.6, observedReferenceValue: 201.2 });
  });

  it('uses the venue-local evaluation date before the session opens, even across a UTC date boundary', () => {
    const priorBar = bar({ sessionDate: '2026-11-05', closePrice: 99.5, retrievedAt: '2026-11-05T10:01:00.000Z' });
    const todayBar = bar({ retrievedAt: '2026-11-06T10:01:00.000Z' });
    // 20:00Z on Nov 5 is 01:30 on Nov 6 in the NSE/BSE venue timezone.
    const result = build({ observations: [priorBar, todayBar], through: '2026-11-06', evaluatedAt: '2026-11-05T20:00:00.000Z' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.report.positions[0]).toMatchObject({
      status: 'REFERENCE_VALUED', sessionDate: '2026-11-05', closePrice: 99.5,
    });
  });

  it('withholds an unconfirmed same-day bar and never falls back to an older bar', () => {
    const priorBar = bar({ sessionDate: '2026-11-05', retrievedAt: '2026-11-05T10:01:00.000Z' });
    const unconfirmed = bar({ publication: 'UNCONFIRMED' });
    const result = build({ observations: [priorBar, unconfirmed] });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.report.positions[0]).toMatchObject({ status: 'PUBLICATION_UNCONFIRMED', sessionDate: '2026-11-06', closePrice: null });
  });

  it('withholds a missing latest-session bar instead of choosing a previous bar', () => {
    const priorBar = bar({ sessionDate: '2026-11-05', retrievedAt: '2026-11-05T10:01:00.000Z' });
    const result = build({ observations: [priorBar] });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.report.positions[0]).toMatchObject({ status: 'BAR_UNAVAILABLE', sessionDate: '2026-11-06' });
  });

  it('selects the exact venue when the snapshot also contains the same identity on another venue', () => {
    const nse = bar();
    const bse = bar({ exchange: 'BSE', listingId: listingIdFor('SYNTH:COMPANY-A', 'BSE'), closePrice: 77 });
    for (const observations of [[bse, nse], [nse, bse]]) {
      const result = build({ observations });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.report.positions[0]).toMatchObject({
        status: 'REFERENCE_VALUED', source: SOURCE, listingId: listingIdFor('SYNTH:COMPANY-A', 'NSE'),
        closePrice: 100.6, observedReferenceValue: 201.2,
      });
    }
  });

  it('selects the previous completed session across a covered weekend or holiday closure', () => {
    const fri = bar({ sessionDate: '2026-11-06', retrievedAt: '2026-11-06T10:01:00.000Z' });
    const result = build({ observations: [fri], through: '2026-11-08', evaluatedAt: '2026-11-08T12:00:00.000Z' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.report.positions[0]).toMatchObject({ status: 'REFERENCE_VALUED', sessionDate: '2026-11-06' });

    const holidayCalendar = calendar({
      coveredThrough: '2026-11-09',
      days: [...calendar().days, { exchange: 'NSE', date: '2026-11-09', status: 'CLOSED', closesAt: null }],
    });
    const holiday = build({ through: '2026-11-09', evaluatedAt: '2026-11-09T12:00:00.000Z', calendar: holidayCalendar, observations: [fri] });
    expect(holiday.ok && holiday.report.positions[0]).toMatchObject({ status: 'REFERENCE_VALUED', sessionDate: '2026-11-06' });
  });

  it('withholds on absent or UNKNOWN calendar coverage rather than inferring from an old bar', () => {
    const missing = calendar({ days: calendar().days.filter((day) => day.date !== '2026-11-07') });
    const missingResult = build({ through: '2026-11-08', evaluatedAt: '2026-11-08T12:00:00.000Z', calendar: missing, observations: [bar({ sessionDate: '2026-11-06' })] });
    expect(missingResult.ok).toBe(true);
    if (missingResult.ok) expect(missingResult.report.positions[0]?.status).toBe('CALENDAR_COVERAGE_MISSING');

    const unknown = calendar({ days: calendar().days.map((day) => day.date === '2026-11-07' ? { ...day, status: 'UNKNOWN' as const } : day) });
    const unknownResult = build({ through: '2026-11-08', evaluatedAt: '2026-11-08T12:00:00.000Z', calendar: unknown, observations: [bar({ sessionDate: '2026-11-06' })] });
    expect(unknownResult.ok).toBe(true);
    if (unknownResult.ok) expect(unknownResult.report.positions[0]?.status).toBe('CALENDAR_DATE_UNKNOWN');
  });

  it('fails closed on unrecognized calendar statuses and close timestamps on another local session date', () => {
    const unknownStatus = calendar({
      days: calendar().days.map((day) => day.date === '2026-11-06'
        ? { ...day, status: 'HALF_DAY' as unknown as 'OPEN' } : day),
    });
    const unknownResult = build({ calendar: unknownStatus });
    expect(unknownResult.ok && unknownResult.report.positions[0]?.status).toBe('CALENDAR_DATE_UNKNOWN');

    const wrongLocalDate = calendar({
      days: calendar().days.map((day) => day.date === '2026-11-06'
        ? { ...day, closesAt: '2026-11-06T20:00:00.000Z' } : day),
    });
    const inconsistentResult = build({ calendar: wrongLocalDate });
    expect(inconsistentResult.ok && inconsistentResult.report.positions[0]?.status).toBe('CALENDAR_DATE_UNKNOWN');

    const closedWithCloseTime = calendar({
      days: calendar().days.map((day) => day.date === '2026-11-07'
        ? { ...day, closesAt: '2026-11-07T10:00:00.000Z' } : day),
    });
    const closedResult = build({ calendar: closedWithCloseTime, through: '2026-11-07', evaluatedAt: '2026-11-07T12:00:00.000Z' });
    expect(closedResult.ok && closedResult.report.positions[0]?.status).toBe('CALENDAR_DATE_UNKNOWN');
  });

  it('requires exact governed listing binding and rejects wrong venue or company identity', () => {
    const noListing = build({ listingSelections: [] });
    expect(noListing.ok && noListing.report.positions[0]?.status).toBe('LISTING_ID_UNAVAILABLE');
    const incompleteListing = build({ listingSelections: [{ positionIndex: 0, listingId: listingIdFor('SYNTH:COMPANY-A', 'NSE'), listingMapVersion: '', listingMapDigest: 'bad' }] });
    expect(incompleteListing.ok && incompleteListing.report.positions[0]?.status).toBe('LISTING_BINDING_INCOMPLETE');
    const wrongListing = build({ observations: [bar({ listingId: 'SYNTH-LISTING:OTHER:NSE' })] });
    expect(wrongListing.ok && wrongListing.report.positions[0]?.status).toBe('LISTING_MISMATCH');

    const wrongVenue = build({ observations: [bar({ exchange: 'BSE' })] });
    expect(wrongVenue.ok).toBe(true);
    if (wrongVenue.ok) expect(wrongVenue.report.positions[0]?.status).toBe('WRONG_VENUE');

    const wrongCompany = build({ observations: [bar({ companyId: 'SYNTH:OTHER' })] });
    expect(wrongCompany.ok).toBe(true);
    if (wrongCompany.ok) expect(wrongCompany.report.positions[0]?.status).toBe('IDENTITY_MISMATCH');
  });

  it('withholds stale, corrected, invalid, and unproven bars', () => {
    const stale = build({ observations: [bar({ freshness: 'STALE' })] });
    expect(stale.ok && stale.report.positions[0]?.status).toBe('BAR_STALE');
    const corrected = build({ observations: [bar({ publication: 'CORRECTED' })] });
    expect(corrected.ok && corrected.report.positions[0]?.status).toBe('BAR_CORRECTED');
    const invalid = build({ observations: [bar({ closePrice: Number.NaN })] });
    expect(invalid.ok && invalid.report.positions[0]?.status).toBe('INVALID_PRICE');
    const unknownActions = build({ observations: [bar({ corporateActionCoverage: 'UNKNOWN', corporateActionVersion: null })] });
    expect(unknownActions.ok && unknownActions.report.positions[0]?.status).toBe('CORPORATE_ACTION_COVERAGE_UNKNOWN');
    const unknownAdjustment = build({ observations: [bar({ adjustmentBasis: 'UNKNOWN' })] });
    expect(unknownAdjustment.ok && unknownAdjustment.report.positions[0]?.status).toBe('ADJUSTMENT_UNKNOWN');
    const futureRetrieval = build({ observations: [bar({ retrievedAt: '2026-11-06T10:06:00.000Z' })] });
    expect(futureRetrieval.ok && futureRetrieval.report.positions[0]?.status).toBe('BAR_AFTER_EVALUATION');
    const missingProvenance = build({ observations: [bar({ contentDigest: 'invalid' })] });
    expect(missingProvenance.ok && missingProvenance.report.positions[0]?.status).toBe('PROVENANCE_INCOMPLETE');
  });

  it('rejects conflicting duplicate bars and corrected duplicates regardless of snapshot order', () => {
    const first = bar({ closePrice: 100.6 });
    const conflicting = bar({ closePrice: 101.25, contentDigest: DIGEST_B });
    for (const observations of [[first, conflicting], [conflicting, first]]) {
      const result = build({ observations });
      expect(result.ok && result.report.positions[0]?.status).toBe('BAR_DUPLICATE_CONFLICT');
    }

    const corrected = bar({ publication: 'CORRECTED' });
    for (const observations of [[first, corrected], [corrected, first]]) {
      const result = build({ observations });
      expect(result.ok && result.report.positions[0]?.status).toBe('BAR_CORRECTED');
    }
  });

  it('fails closed on unrecognized publication and adjustment values at runtime', () => {
    const unknownPublication = build({ observations: [bar({ publication: 'PUBLISHED' as unknown as DailyCloseObservation['publication'] })] });
    expect(unknownPublication.ok && unknownPublication.report.positions[0]?.status).toBe('PUBLICATION_UNKNOWN');

    const unknownAdjustment = build({ observations: [bar({ adjustmentBasis: 'ADJUSTED_SPLIT_ONLY' as unknown as DailyCloseObservation['adjustmentBasis'] })] });
    expect(unknownAdjustment.ok && unknownAdjustment.report.positions[0]?.status).toBe('ADJUSTMENT_UNKNOWN');
  });

  it('keeps unsupported BSE and unavailable or mismatched sources explicit without fallback', () => {
    const bse = portfolio([holding({ exchange: 'BSE' })]);
    const unsupported = build({ portfolio: bse });
    expect(unsupported.ok && unsupported.report.positions[0]?.status).toBe('UNSUPPORTED_VENUE');
    const noSource = build({ snapshot: null });
    expect(noSource.ok && noSource.report.positions[0]?.status).toBe('SOURCE_UNAVAILABLE');
    const mismatch = build({ source: 'DHAN_DAILY_HISTORY', snapshot: snapshot() });
    expect(mismatch.ok && mismatch.report.positions[0]?.status).toBe('SOURCE_MISMATCH');
  });

  it('keeps partial, all-unvalued, mixed-currency, and mixed-date totals honest', () => {
    const partial = build({ portfolio: portfolio([holding(), holding({ symbol: 'MISSING', companyId: 'SYNTH:MISSING', lineageDigest: DIGEST_B })]) });
    expect(partial.ok).toBe(true);
    if (partial.ok) expect(partial.report.totals).toMatchObject({ valued: 1, unvaluedActive: 1, observedReferenceTotal: 201.2, isPartial: true });

    const none = build({ snapshot: null });
    expect(none.ok && none.report.totals).toMatchObject({ valued: 0, observedReferenceTotal: null, isPartial: true });

    const mixedCurrency = build({
      portfolio: portfolio([holding(), holding({ symbol: 'SYNTH-B', companyId: 'SYNTH:COMPANY-B', securityIdentity: IDENTITY_B, isin: IDENTITY_B.isin, lineageDigest: DIGEST_B })]),
      observations: [bar(), bar({ companyId: 'SYNTH:COMPANY-B', securityId: IDENTITY_B.securityId, listingId: listingIdFor('SYNTH:COMPANY-B', 'NSE'), currency: 'USD' })],
    });
    expect(mixedCurrency.ok && mixedCurrency.report.totals).toMatchObject({ mixedCurrencies: true, observedReferenceTotal: null, groups: expect.arrayContaining([expect.objectContaining({ currency: 'INR' }), expect.objectContaining({ currency: 'USD' })]) });

    const mixedDates = build({
      portfolio: portfolio([holding(), holding({ symbol: 'SYNTH-B', companyId: 'SYNTH:COMPANY-B', securityIdentity: IDENTITY_B, isin: IDENTITY_B.isin, exchange: 'BSE', lineageDigest: DIGEST_B })]),
      observations: [bar(), bar({ companyId: 'SYNTH:COMPANY-B', securityId: IDENTITY_B.securityId, listingId: listingIdFor('SYNTH:COMPANY-B', 'BSE'), exchange: 'BSE', sessionDate: '2026-11-05' })],
      snapshot: snapshot([bar(), bar({ companyId: 'SYNTH:COMPANY-B', securityId: IDENTITY_B.securityId, listingId: listingIdFor('SYNTH:COMPANY-B', 'BSE'), exchange: 'BSE', sessionDate: '2026-11-05' })], { supportedExchanges: ['NSE', 'BSE'] }),
      calendar: calendar({ days: [...calendar().days, { exchange: 'BSE', date: '2026-11-04', status: 'OPEN', closesAt: '2026-11-04T10:00:00.000Z' }, { exchange: 'BSE', date: '2026-11-05', status: 'OPEN', closesAt: '2026-11-05T10:00:00.000Z' }, { exchange: 'BSE', date: '2026-11-06', status: 'CLOSED', closesAt: null }] }),
    });
    expect(mixedDates.ok && mixedDates.report.totals).toMatchObject({ mixedSessionDates: true, observedReferenceTotal: null, groups: expect.arrayContaining([expect.objectContaining({ sessionDate: '2026-11-05' }), expect.objectContaining({ sessionDate: '2026-11-06' })]) });
  });

  it('does not call a source adapter except through its explicit local-snapshot method', async () => {
    const readSnapshot = vi.fn(async () => snapshot());
    const adapter = { source: SOURCE, access: 'LOCAL_SNAPSHOT_ONLY' as const, readSnapshot };
    const result = await readCloseReferenceSnapshot(adapter);
    expect(result?.source).toBe(SOURCE);
    expect(readSnapshot).toHaveBeenCalledTimes(1);
  });
});
