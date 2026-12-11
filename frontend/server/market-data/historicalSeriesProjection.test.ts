/** @vitest-environment node */
import { describe, expect, it } from 'vitest';
import { projectHistoricalSeries, HistoricalSeriesProjectionError } from './historicalSeriesProjection';

const candle = (overrides: Record<string, unknown> = {}) => ({
  candleStart: '2026-11-25T00:00:00.000Z', candleEnd: '2026-11-25T23:59:59.999Z', interval: '1d',
  open: 100, high: 110, low: 95, close: 105, volume: 0, isAdjusted: false, ...overrides,
});
const dates = { fromDate: '2026-11-25', toDate: '2026-11-27' };

describe('shared historical projection — synthetic boundary regressions', () => {
  it('preserves multiple candle values, requested inclusive range and honest unknown assessments', () => {
    const result = projectHistoricalSeries({
      candles: [candle(), candle({ candleStart: '2026-11-27T00:00:00.000Z', candleEnd: '2026-11-27T23:59:59.999Z', close: 107, volume: 18 })],
      returnedCandleCount: 2,
      dailyFreshness: [
        { quality: 'UNAVAILABLE', ageSeconds: null, nominalThresholdSeconds: 86400, staleConcessionActive: false, suppressExecution: true },
        { quality: 'STALE', ageSeconds: 90000, nominalThresholdSeconds: 86400, staleConcessionActive: true, suppressExecution: false },
      ],
      dailyCompleteness: { requestedFromDate: dates.fromDate, requestedToDate: dates.toDate, calendarVersion: null, exchange: 'NSE', calendarCoversWindow: false, expectedSessionCount: 2, returnedCandleCount: 2, missingDates: ['2026-11-26'], duplicateDates: [], unexpectedDates: [], unresolvedDates: ['2026-11-26'], malformedTimestamps: [], complete: false, findings: [], basis: 'NOT_ASSESSABLE_CALENDAR_COVERAGE' },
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
      complete: true, findings: [], basis: 'COMPLETE_FOR_REQUESTED_WINDOW',
    };
    expect(projectHistoricalSeries({ candles: [candle(), candle({ candleStart: '2026-11-27T00:00:00.000Z', candleEnd: '2026-11-27T23:59:59.999Z' })], dailyCompleteness }, dates).dailyCompleteness)
      .toEqual({ state: 'PRESENT', value: dailyCompleteness });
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
      requestedFromDate: '2026-11-24', requestedToDate: dates.toDate, calendarCoversWindow: true,
      expectedSessionCount: 1, returnedCandleCount: 1, missingDates: [], duplicateDates: [], unexpectedDates: [],
      unresolvedDates: [], complete: true, findings: [], basis: 'COMPLETE_FOR_REQUESTED_WINDOW',
    } }, dates)).toMatchObject({
      dailyFreshness: { state: 'MALFORMED' }, dailyCompleteness: { state: 'MALFORMED' },
    });
  });

  it.each([
    ['missing close', { close: undefined }], ['non-numeric close', { close: 'bad' }],
    ['NaN close', { close: NaN }], ['infinite volume', { volume: Infinity }],
  ])('rejects %s rather than synthesizing zero', (_label, malformed) => {
    expect(() => projectHistoricalSeries({ candles: [candle(malformed)] }, dates)).toThrow(HistoricalSeriesProjectionError);
  });

  it('retains a truly empty result and valid zero volume', () => {
    expect(projectHistoricalSeries({ candles: [], returnedCandleCount: 0 }, dates).candles).toEqual([]);
    expect(projectHistoricalSeries({ candles: [candle()], returnedCandleCount: 1 }, dates).candles[0]?.volume).toBe(0);
  });

  it('rejects count/range contradictions but uses requested dates when optional range echoes are absent', () => {
    expect(projectHistoricalSeries({ candles: [candle()] }, dates).requestedFromDate).toBe(dates.fromDate);
    expect(() => projectHistoricalSeries({ candles: [candle()], returnedCandleCount: 2 }, dates)).toThrow(/returnedCandleCount/);
    expect(() => projectHistoricalSeries({ candles: [candle({ candleStart: '2026-11-28T00:00:00.000Z', candleEnd: '2026-11-28T23:59:59.999Z' })] }, dates)).toThrow(/outside/);
    expect(() => projectHistoricalSeries({ candles: [], requestedToDate: '2026-11-28' }, dates)).toThrow(/contradicts/);
  });
});
