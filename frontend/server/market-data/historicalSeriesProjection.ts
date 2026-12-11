/** Shared fail-closed projection for IPD historical OHLCV responses. */
export interface ProjectedHistoricalCandle {
  readonly candleStart: string;
  readonly candleEnd: string;
  readonly interval: string;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
  readonly vwap?: number;
  readonly tradeCount?: number;
  /** Adapter false defaults are not evidence of a raw series. */
  readonly isAdjusted: boolean | null;
}

export interface AssessmentValue {
  readonly state: 'PRESENT' | 'UNKNOWN' | 'MALFORMED';
  readonly value: unknown;
}

export interface ProjectedHistoricalSeries {
  readonly candles: readonly ProjectedHistoricalCandle[];
  readonly returnedCandleCount: number;
  readonly requestedFromDate: string;
  readonly requestedToDate: string;
  readonly coverageClaim: string | null;
  readonly dailyFreshness: AssessmentValue;
  readonly dailyCompleteness: AssessmentValue;
  readonly latestCompletedSession: AssessmentValue;
  readonly dailyPublication: AssessmentValue;
}

export class HistoricalSeriesProjectionError extends Error {
  constructor(message: string) { super(message); this.name = 'HistoricalSeriesProjectionError'; }
}

function recordOf(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const millis = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(millis) && new Date(millis).toISOString().slice(0, 10) === value;
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function validAssessment(kind: 'dailyFreshness' | 'dailyCompleteness' | 'latestCompletedSession' | 'dailyPublication', value: unknown): boolean {
  if (kind === 'dailyFreshness') {
    return Array.isArray(value) && value.every((entry) => {
      if (!isRecord(entry)) return false;
      return ['GOOD', 'STALE', 'PARTIAL', 'UNAVAILABLE'].includes(String(entry.quality)) &&
        (entry.ageSeconds === null || (typeof entry.ageSeconds === 'number' && Number.isFinite(entry.ageSeconds))) &&
        typeof entry.nominalThresholdSeconds === 'number' && Number.isFinite(entry.nominalThresholdSeconds) &&
        typeof entry.staleConcessionActive === 'boolean' && typeof entry.suppressExecution === 'boolean';
    });
  }
  if (kind === 'dailyCompleteness') {
    if (!isRecord(value)) return false;
    return isoDate(value.requestedFromDate) && isoDate(value.requestedToDate) &&
      typeof value.calendarCoversWindow === 'boolean' && Number.isSafeInteger(value.expectedSessionCount) &&
      Number.isSafeInteger(value.returnedCandleCount) && strings(value.missingDates) && strings(value.duplicateDates) &&
      strings(value.unexpectedDates) && strings(value.unresolvedDates) && typeof value.complete === 'boolean' &&
      Array.isArray(value.findings) && typeof value.basis === 'string';
  }
  if (kind === 'latestCompletedSession') {
    if (!isRecord(value)) return false;
    return isoDate(value.asOfDate) && (value.latestCompletedSessionDate === null || isoDate(value.latestCompletedSessionDate)) &&
      typeof value.barPresent === 'boolean' &&
      ['LATEST_BAR_PRESENT', 'LATEST_BAR_PENDING', 'LATEST_BAR_OVERDUE', 'LATEST_SESSION_UNRESOLVED'].includes(String(value.outcome)) &&
      (value.calendarVersion === null || typeof value.calendarVersion === 'string');
  }
  return Array.isArray(value) && value.every((entry) => {
    if (!isRecord(entry)) return false;
    return isoDate(entry.date) &&
      ['PUBLISHED', 'PENDING_PUBLICATION_WINDOW', 'OVERDUE_ABSENT', 'SESSION_NOT_CLOSED', 'UNRESOLVED'].includes(String(entry.state)) &&
      (entry.secondsSinceSessionClose === null || (typeof entry.secondsSinceSessionClose === 'number' && Number.isFinite(entry.secondsSinceSessionClose))) &&
      typeof entry.publicationToleranceSeconds === 'number' && Number.isFinite(entry.publicationToleranceSeconds) &&
      entry.derivation === 'EXCHANGE_SESSION_CLOSE_PLUS_DECLARED_TOLERANCE' && entry.vendorPublicationInstantDeclared === false;
  });
}

function assessment(
  kind: 'dailyFreshness' | 'dailyCompleteness' | 'latestCompletedSession' | 'dailyPublication',
  value: unknown,
  present: boolean,
  context: { readonly fromDate: string; readonly toDate: string; readonly candleDates: readonly string[] },
): AssessmentValue {
  if (!present) return { state: 'UNKNOWN', value: null };
  if (!validAssessment(kind, value)) return { state: 'MALFORMED', value: null };
  if (kind === 'dailyCompleteness' && isRecord(value) &&
      (value.requestedFromDate !== context.fromDate || value.requestedToDate !== context.toDate)) {
    return { state: 'MALFORMED', value: null };
  }
  if ((kind === 'dailyFreshness' || kind === 'dailyPublication') && Array.isArray(value) && value.length !== context.candleDates.length) {
    return { state: 'MALFORMED', value: null };
  }
  if (kind === 'dailyPublication' && Array.isArray(value) &&
      value.some((entry, index) => !isRecord(entry) || entry.date !== context.candleDates[index])) {
    return { state: 'MALFORMED', value: null };
  }
  return { state: 'PRESENT', value };
}

function requiredNumber(raw: unknown, field: string): number {
  if (!(typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== ''))) {
    throw new HistoricalSeriesProjectionError(`Historical candle ${field} is missing or non-numeric.`);
  }
  const value = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(value)) throw new HistoricalSeriesProjectionError(`Historical candle ${field} must be finite.`);
  return value;
}

function optionalNumber(raw: unknown, field: string): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  return requiredNumber(raw, field);
}

export function projectHistoricalSeries(
  raw: unknown,
  requested: { readonly fromDate: string; readonly toDate: string },
): ProjectedHistoricalSeries {
  if (!isoDate(requested.fromDate) || !isoDate(requested.toDate) || requested.fromDate > requested.toDate) {
    throw new HistoricalSeriesProjectionError('Requested historical range must contain ordered ISO calendar dates.');
  }
  const result = recordOf(raw);
  if (!Array.isArray(result.candles)) throw new HistoricalSeriesProjectionError('Historical response candles must be an array.');
  for (const [field, expected] of [['requestedFromDate', requested.fromDate], ['requestedToDate', requested.toDate]] as const) {
    const echoed = result[field];
    if (echoed !== undefined && echoed !== expected) {
      throw new HistoricalSeriesProjectionError(`Historical response ${field} contradicts the requested range.`);
    }
  }
  const candles = result.candles.map((rawCandle, index): ProjectedHistoricalCandle => {
    const candle = recordOf(rawCandle);
    const candleStart = candle.candleStart;
    const candleEnd = candle.candleEnd;
    const interval = candle.interval;
    if (typeof candleStart !== 'string' || candleStart.length === 0 || typeof candleEnd !== 'string' || candleEnd.length === 0 || typeof interval !== 'string' || interval.length === 0) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} has missing time/interval metadata.`);
    }
    const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
    if (!timestampPattern.test(candleStart) || !Number.isFinite(Date.parse(candleStart)) || !timestampPattern.test(candleEnd) || !Number.isFinite(Date.parse(candleEnd))) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} has an invalid UTC timestamp.`);
    }
    const candleDate = candleStart.slice(0, 10);
    if (!isoDate(candleDate) || !isoDate(candleEnd.slice(0, 10)) || candleDate !== candleEnd.slice(0, 10)) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} has an invalid daily date interval.`);
    }
    if (candleDate < requested.fromDate || candleDate > requested.toDate) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} falls outside the requested inclusive range.`);
    }
    return {
      candleStart,
      candleEnd,
      interval,
      open: requiredNumber(candle.open, 'open'),
      high: requiredNumber(candle.high, 'high'),
      low: requiredNumber(candle.low, 'low'),
      close: requiredNumber(candle.close, 'close'),
      volume: requiredNumber(candle.volume, 'volume'),
      ...(optionalNumber(candle.vwap, 'vwap') !== undefined ? { vwap: optionalNumber(candle.vwap, 'vwap') } : {}),
      ...(optionalNumber(candle.tradeCount, 'tradeCount') !== undefined ? { tradeCount: optionalNumber(candle.tradeCount, 'tradeCount') } : {}),
      isAdjusted: typeof candle.isAdjusted === 'boolean' ? candle.isAdjusted : null,
    };
  });
  const candleDates = candles.map((candle) => candle.candleStart.slice(0, 10));
  const assessmentContext = { fromDate: requested.fromDate, toDate: requested.toDate, candleDates };
  const count = result.returnedCandleCount;
  if (count !== undefined && (!Number.isSafeInteger(count) || count !== candles.length)) {
    throw new HistoricalSeriesProjectionError('Historical response returnedCandleCount does not match its candles.');
  }
  return {
    candles,
    returnedCandleCount: candles.length,
    requestedFromDate: requested.fromDate,
    requestedToDate: requested.toDate,
    coverageClaim: typeof result.coverageClaim === 'string' ? result.coverageClaim : null,
    dailyFreshness: assessment('dailyFreshness', result.dailyFreshness, Object.prototype.hasOwnProperty.call(result, 'dailyFreshness'), assessmentContext),
    dailyCompleteness: assessment('dailyCompleteness', result.dailyCompleteness, Object.prototype.hasOwnProperty.call(result, 'dailyCompleteness'), assessmentContext),
    latestCompletedSession: assessment('latestCompletedSession', result.latestCompletedSession, Object.prototype.hasOwnProperty.call(result, 'latestCompletedSession'), assessmentContext),
    dailyPublication: assessment('dailyPublication', result.dailyPublication, Object.prototype.hasOwnProperty.call(result, 'dailyPublication'), assessmentContext),
  };
}
