/** @vitest-environment node */
import { describe, expect, it } from 'vitest';
import { normalizeDhanHistoricalToCandles } from 'iips-production-market-data/dhan-server';
import { dailySessionDate, projectHistoricalSeries, HistoricalSeriesProjectionError } from './historicalSeriesProjection';

const candle = (overrides: Record<string, unknown> = {}) => {
  const start = String(overrides.candleStart ?? '2026-11-25T00:00:00.000Z');
  return {
    candleStart: start,
    candleEnd: String(overrides.candleEnd ?? new Date(Date.parse(start) + 86_400_000).toISOString()),
    interval: '1d', open: 100, high: 110, low: 95, close: 105, volume: 0, isAdjusted: false, ...overrides,
  };
};
const dates = { fromDate: '2026-11-25', toDate: '2026-11-27' };

function pinnedIpdDailyResult(sessionDates: readonly string[], withCalendar = false) {
  const calendar = {
    schemaVersion: 1 as const,
    id: 'synthetic-normalizer-calendar',
    version: 'synthetic-v1',
    reviewedBy: 'offline test fixture',
    days: sessionDates.map((date) => ({
      exchange: 'NSE' as const,
      date,
      status: 'OPEN' as const,
      source: 'synthetic offline fixture',
      sessions: [{ opensAt: `${date}T09:15:00+05:30`, closesAt: `${date}T15:30:00+05:30` }],
    })),
  };
  const normalized = normalizeDhanHistoricalToCandles({
    dto: {
      timestamp: sessionDates.map((date) => Date.parse(`${date}T00:00:00+05:30`) / 1000),
      open: sessionDates.map(() => 100), high: sessionDates.map(() => 110),
      low: sessionDates.map(() => 95), close: sessionDates.map(() => 105), volume: sessionDates.map(() => 0),
    },
    mapping: {
      companyId: 'SYNTHETIC:COMPANY', isin: 'INE009A01021', securityId: 'ISIN:INE009A01021:EQ',
      exchange: 'NSE', symbol: 'SYNTH', exchangeSegment: 'NSE_EQ', dhanSecurityId: 'SYNTHETIC:Dhan-ID',
      mappingProvenance: 'SYNTHETIC_PRE_ACCESS_FIXTURE',
    },
    interval: '1D', fromDate: sessionDates[0]!, toDate: sessionDates[sessionDates.length - 1]!,
    ...(withCalendar ? { tradingCalendar: calendar, evaluationTime: `${sessionDates[sessionDates.length - 1]}T23:00:00+05:30` } : {}),
  });
  if (!normalized.ok) throw new Error(`Pinned IPD normalizer fixture failed: ${normalized.failure.code}`);
  return normalized.value;
}

describe('shared historical projection — synthetic boundary regressions', () => {
  it('accepts actual pinned-IPD normalizer daily output across UTC dates and aligns IST inclusivity/publication dates', () => {
    const normalized = pinnedIpdDailyResult(['2025-11-27', '2025-11-28'], true);
    expect(normalized.candles[0]).toMatchObject({
      candleStart: '2025-11-26T18:30:00.000Z', candleEnd: '2025-11-27T18:30:00.000Z', interval: '1d',
    });
    expect(dailySessionDate(normalized.candles[0]!.candleStart)).toBe('2025-11-27');
    expect(dailySessionDate(normalized.candles[1]!.candleStart)).toBe('2025-11-28');
    const projected = projectHistoricalSeries(normalized, { fromDate: '2025-11-27', toDate: '2025-11-28' });
    expect(projected.candles).toHaveLength(2);
    expect(projected.requestedFromDate).toBe('2025-11-27');
    expect(projected.requestedToDate).toBe('2025-11-28');
    expect(projected.dailyPublication).toMatchObject({
      state: 'PRESENT', value: [{ date: '2025-11-27' }, { date: '2025-11-28' }],
    });
    expect(projected.dailyCompleteness).toMatchObject({ state: 'PRESENT', value: { complete: true } });
  });

  it('accepts the pinned normalizer single-session/same-day inclusive window', () => {
    const normalized = pinnedIpdDailyResult(['2025-11-27'], true);
    const projected = projectHistoricalSeries(normalized, { fromDate: '2025-11-27', toDate: '2025-11-27' });
    expect(projected.candles).toHaveLength(1);
    expect(projected.dailyPublication).toMatchObject({ state: 'PRESENT', value: [{ date: '2025-11-27' }] });
  });

  it('preserves multiple candle values, requested inclusive range and honest unknown assessments', () => {
    const result = projectHistoricalSeries({
      candles: [candle(), candle({ candleStart: '2026-11-27T00:00:00.000Z', close: 107, volume: 18 })],
      returnedCandleCount: 2,
      dailyFreshness: [
        { quality: 'UNAVAILABLE', ageSeconds: null, nominalThresholdSeconds: 86400, staleConcessionActive: false, suppressExecution: true },
        { quality: 'STALE', ageSeconds: 90000, nominalThresholdSeconds: 86400, staleConcessionActive: true, suppressExecution: false },
      ],
      dailyCompleteness: { requestedFromDate: dates.fromDate, requestedToDate: dates.toDate, calendarVersion: null, exchange: 'NSE', calendarCoversWindow: false, expectedSessionCount: 2, returnedCandleCount: 2, missingDates: [], duplicateDates: [], unexpectedDates: [], unresolvedDates: ['2026-11-26'], malformedTimestamps: [], complete: false, findings: [
        { date: '2026-11-25', presence: 'PRESENT', calendarCovered: true, calendarStatus: 'OPEN' },
        { date: '2026-11-26', presence: 'UNRESOLVED', calendarCovered: false, calendarStatus: 'UNKNOWN' },
        { date: '2026-11-27', presence: 'PRESENT', calendarCovered: true, calendarStatus: 'OPEN' },
      ], basis: 'NOT_ASSESSABLE_CALENDAR_COVERAGE' },
      latestCompletedSession: { asOfDate: '2026-11-27', latestCompletedSessionDate: null, barPresent: false, outcome: 'LATEST_SESSION_UNRESOLVED', calendarVersion: null },
      dailyPublication: [
        { date: '2026-11-25', state: 'PUBLISHED', secondsSinceSessionClose: 10, publicationToleranceSeconds: 21600, derivation: 'EXCHANGE_SESSION_CLOSE_PLUS_DECLARED_TOLERANCE', vendorPublicationInstantDeclared: false },
        { date: '2026-11-27', state: 'UNRESOLVED', secondsSinceSessionClose: null, publicationToleranceSeconds: 21600, derivation: 'EXCHANGE_SESSION_CLOSE_PLUS_DECLARED_TOLERANCE', vendorPublicationInstantDeclared: false },
      ],
    }, dates);
    expect(result).toMatchObject({
      requestedFromDate: dates.fromDate, requestedToDate: dates.toDate, returnedCandleCount: 2,
      candles: [{ close: 105, volume: 0, isAdjusted: false }, { close: 107, volume: 18 }],
      dailyFreshness: { state: 'PRESENT', value: [{ quality: 'UNAVAILABLE', ageSeconds: null, suppressExecution: true }, { quality: 'STALE', suppressExecution: false }] },
      dailyCompleteness: { state: 'PRESENT', value: expect.objectContaining({ complete: false, unresolvedDates: ['2026-11-26'] }) },
      dailyPublication: { state: 'PRESENT', value: expect.arrayContaining([expect.objectContaining({ state: 'UNRESOLVED' })]) },
    });
  });

  it('carries a complete requested-window assessment as IPD supplied it', () => {
    const dailyCompleteness = {
      requestedFromDate: dates.fromDate, requestedToDate: dates.toDate, calendarVersion: 'synthetic-calendar-v1',
      exchange: 'NSE', calendarCoversWindow: true, expectedSessionCount: 2, returnedCandleCount: 2,
      missingDates: [], duplicateDates: [], unexpectedDates: [], unresolvedDates: [], malformedTimestamps: [],
      complete: true, findings: [
        { date: '2026-11-25', presence: 'PRESENT', calendarCovered: true, calendarStatus: 'OPEN' },
        { date: '2026-11-26', presence: 'PRESENT', calendarCovered: true, calendarStatus: 'CLOSED', absenceExplained: 'WEEKEND_OR_HOLIDAY' },
        { date: '2026-11-27', presence: 'PRESENT', calendarCovered: true, calendarStatus: 'OPEN' },
      ], basis: 'COMPLETE_FOR_REQUESTED_WINDOW',
    };
    expect(projectHistoricalSeries({ candles: [candle(), candle({ candleStart: '2026-11-27T00:00:00.000Z' })], dailyCompleteness }, dates).dailyCompleteness)
      .toEqual({ state: 'PRESENT', value: dailyCompleteness });
  });

  it('keeps a correctly classified timestamp-incomplete assessment, but rejects unknown or contradictory assessment claims', () => {
    const complete = {
      requestedFromDate: dates.fromDate, requestedToDate: dates.toDate, calendarVersion: 'synthetic-calendar-v1',
      exchange: 'NSE', calendarCoversWindow: true, expectedSessionCount: 2, returnedCandleCount: 2,
      missingDates: [], duplicateDates: [], unexpectedDates: [], unresolvedDates: [], malformedTimestamps: [],
      complete: true, findings: [
        { date: '2026-11-25', presence: 'PRESENT', calendarCovered: true, calendarStatus: 'OPEN' },
        { date: '2026-11-26', presence: 'PRESENT', calendarCovered: true, calendarStatus: 'CLOSED', absenceExplained: 'WEEKEND_OR_HOLIDAY' },
        { date: '2026-11-27', presence: 'PRESENT', calendarCovered: true, calendarStatus: 'OPEN' },
      ], basis: 'COMPLETE_FOR_REQUESTED_WINDOW',
    };
    const candles = [candle(), candle({ candleStart: '2026-11-27T00:00:00.000Z' })];
    expect(projectHistoricalSeries({ candles, dailyCompleteness: {
      ...complete, complete: false, malformedTimestamps: ['not-a-timestamp'], basis: 'NOT_ASSESSABLE_TIMESTAMPS',
    } }, dates).dailyCompleteness).toMatchObject({ state: 'PRESENT', value: { complete: false, basis: 'NOT_ASSESSABLE_TIMESTAMPS' } });
    expect(projectHistoricalSeries({ candles, dailyCompleteness: { ...complete, basis: 'FUTURE_UNKNOWN_BASIS' } }, dates).dailyCompleteness)
      .toEqual({ state: 'MALFORMED', value: null });
    expect(projectHistoricalSeries({ candles, dailyCompleteness: { ...complete, missingDates: ['2026-11-27'] } }, dates).dailyCompleteness)
      .toEqual({ state: 'MALFORMED', value: null });
    expect(projectHistoricalSeries({ candles, dailyCompleteness: { ...complete, unresolvedDates: ['2026-11-26'] } }, dates).dailyCompleteness)
      .toEqual({ state: 'MALFORMED', value: null });
  });

  it('keeps absent and malformed assessment explicit; never infers completeness from count', () => {
    expect(projectHistoricalSeries({ candles: [], returnedCandleCount: 0 }, dates)).toMatchObject({
      returnedCandleCount: 0, dailyFreshness: { state: 'UNKNOWN' }, dailyCompleteness: { state: 'UNKNOWN' },
      latestCompletedSession: { state: 'UNKNOWN' }, dailyPublication: { state: 'UNKNOWN' },
    });
    expect(projectHistoricalSeries({ candles: [], dailyFreshness: [{ quality: 'CURRENT' }], dailyCompleteness: null }, dates)).toMatchObject({
      dailyFreshness: { state: 'MALFORMED', value: null }, dailyCompleteness: { state: 'MALFORMED', value: null },
    });
    expect(projectHistoricalSeries({ candles: [candle()], dailyFreshness: [], dailyCompleteness: {
      requestedFromDate: '2026-11-24', requestedToDate: dates.toDate, calendarVersion: null, exchange: 'NSE', calendarCoversWindow: true,
      expectedSessionCount: 1, returnedCandleCount: 1, missingDates: [], duplicateDates: [], unexpectedDates: [], malformedTimestamps: [],
      unresolvedDates: [], complete: true, findings: [], basis: 'COMPLETE_FOR_REQUESTED_WINDOW',
    } }, dates)).toMatchObject({
      dailyFreshness: { state: 'MALFORMED' }, dailyCompleteness: { state: 'MALFORMED' },
    });
    expect(projectHistoricalSeries({ candles: [candle()], dailyCompleteness: {
      requestedFromDate: dates.fromDate, requestedToDate: dates.toDate, calendarVersion: null, exchange: 'NSE',
      calendarCoversWindow: false, expectedSessionCount: 2, returnedCandleCount: 99,
      missingDates: ['2026-11-26'], duplicateDates: [], unexpectedDates: [], unresolvedDates: ['2026-11-26'],
      malformedTimestamps: [], complete: true, findings: [], basis: 'COMPLETE_FOR_REQUESTED_WINDOW',
    } }, dates).dailyCompleteness).toEqual({ state: 'MALFORMED', value: null });
  });

  it.each([
    ['missing close', { close: undefined }], ['non-numeric close', { close: 'bad' }],
    ['NaN close', { close: NaN }], ['infinite volume', { volume: Infinity }],
  ])('rejects %s rather than synthesizing zero', (_label, malformed) => {
    expect(() => projectHistoricalSeries({ candles: [candle(malformed)] }, dates)).toThrow(HistoricalSeriesProjectionError);
  });

  it.each([
    ['invalid normalized timestamp', [candle({ candleStart: '2026-02-30T00:00:00.000Z' })]],
    ['end before start', [candle({ candleEnd: '2026-11-24T00:00:00.000Z' })]],
    ['high below low', [candle({ high: 90, low: 95 })]],
    ['negative volume', [candle({ volume: -1 })]],
    ['fractional volume', [candle({ volume: 1.5 })]],
    ['non-canonical interval', [candle({ interval: '1D' })]],
    ['duplicate daily session', [candle(), candle()]],
    ['out-of-order daily sessions', [candle({ candleStart: '2026-11-26T00:00:00.000Z' }), candle()]],
  ])('rejects a candle violating the pinned D02 contract: %s', (_label, candles) => {
    expect(() => projectHistoricalSeries({ candles }, dates)).toThrow(HistoricalSeriesProjectionError);
  });

  it('retains a truly empty result and valid zero volume', () => {
    expect(projectHistoricalSeries({ candles: [], returnedCandleCount: 0 }, dates).candles).toEqual([]);
    expect(projectHistoricalSeries({ candles: [candle()], returnedCandleCount: 1 }, dates).candles[0]?.volume).toBe(0);
  });

  it('rejects count/range contradictions but uses requested dates when optional range echoes are absent', () => {
    expect(projectHistoricalSeries({ candles: [candle()] }, dates).requestedFromDate).toBe(dates.fromDate);
    expect(() => projectHistoricalSeries({ candles: [candle()], returnedCandleCount: 2 }, dates)).toThrow(/returnedCandleCount/);
    expect(() => projectHistoricalSeries({ candles: [candle({ candleStart: '2026-11-28T00:00:00.000Z' })] }, dates)).toThrow(/outside/);
    expect(() => projectHistoricalSeries({ candles: [], requestedToDate: '2026-11-28' }, dates)).toThrow(/contradicts/);
  });
});
