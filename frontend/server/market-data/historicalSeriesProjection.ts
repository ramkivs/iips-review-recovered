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

const DAILY_INTERVAL = '1d';
const DAILY_INTERVAL_MS = 86_400_000;
const IST_OFFSET_MS = 330 * 60_000;

/** D02/IPD session dates are calendar dates in Asia/Kolkata, not UTC date slices. */
export function dailySessionDate(timestamp: string): string {
  const millis = Date.parse(timestamp);
  if (!Number.isFinite(millis)) throw new HistoricalSeriesProjectionError('Historical candle timestamp is invalid.');
  return new Date(millis + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function recordOf(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validUtcTimestamp(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value)) return false;
  const millis = Date.parse(value);
  return Number.isFinite(millis) && new Date(millis).toISOString().slice(0, 19) === value.slice(0, 19);
}

function isoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const millis = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(millis) && new Date(millis).toISOString().slice(0, 10) === value;
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

const COMPLETENESS_BASES = [
  'COMPLETE_FOR_REQUESTED_WINDOW',
  'INCOMPLETE_MISSING_SESSIONS',
  'INCOMPLETE_UNEXPECTED_BARS',
  'INCOMPLETE_DUPLICATE_BARS',
  'NOT_ASSESSABLE_CALENDAR_COVERAGE',
  'NOT_ASSESSABLE_TIMESTAMPS',
] as const;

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
    const findingValid = (entry: unknown): boolean => isRecord(entry) && isoDate(entry.date) &&
      ['PRESENT', 'ABSENT', 'UNEXPECTED', 'UNRESOLVED'].includes(String(entry.presence)) &&
      typeof entry.calendarCovered === 'boolean' &&
      (entry.calendarStatus === null || ['OPEN', 'CLOSED', 'UNKNOWN'].includes(String(entry.calendarStatus))) &&
      (entry.absenceExplained === undefined || entry.absenceExplained === 'WEEKEND_OR_HOLIDAY') &&
      (entry.anomaly === undefined || ['BAR_ON_NON_TRADING_DAY', 'BAR_OUTSIDE_REQUESTED_RANGE'].includes(String(entry.anomaly)));
    return isoDate(value.requestedFromDate) && isoDate(value.requestedToDate) && value.requestedFromDate <= value.requestedToDate &&
      (value.calendarVersion === null || typeof value.calendarVersion === 'string') &&
      ['NSE', 'BSE'].includes(String(value.exchange)) && typeof value.calendarCoversWindow === 'boolean' &&
      Number.isSafeInteger(value.expectedSessionCount) && Number(value.expectedSessionCount) >= 0 &&
      Number.isSafeInteger(value.returnedCandleCount) && Number(value.returnedCandleCount) >= 0 &&
      strings(value.missingDates) && value.missingDates.every(isoDate) &&
      strings(value.duplicateDates) && value.duplicateDates.every(isoDate) &&
      strings(value.unexpectedDates) && value.unexpectedDates.every(isoDate) &&
      strings(value.unresolvedDates) && value.unresolvedDates.every(isoDate) &&
      strings(value.malformedTimestamps) && typeof value.complete === 'boolean' &&
      Array.isArray(value.findings) && value.findings.every(findingValid) &&
      COMPLETENESS_BASES.includes(value.basis as (typeof COMPLETENESS_BASES)[number]);
  }
  if (kind === 'latestCompletedSession') {
    if (!isRecord(value)) return false;
    if (!isoDate(value.asOfDate) || !(value.latestCompletedSessionDate === null || isoDate(value.latestCompletedSessionDate)) ||
      typeof value.barPresent !== 'boolean' ||
      !['LATEST_BAR_PRESENT', 'LATEST_BAR_PENDING', 'LATEST_BAR_OVERDUE', 'LATEST_SESSION_UNRESOLVED'].includes(String(value.outcome)) ||
      !(value.calendarVersion === null || typeof value.calendarVersion === 'string')) return false;
    const asOfDate = value.asOfDate;
    const sessionDate = value.latestCompletedSessionDate;
    const unresolved = value.outcome === 'LATEST_SESSION_UNRESOLVED';
    if (unresolved) return sessionDate === null && value.barPresent === false;
    if (sessionDate === null || sessionDate > asOfDate) return false;
    return value.outcome === 'LATEST_BAR_PRESENT'
      ? value.barPresent === true
      : value.barPresent === false;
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

function completenessConsistent(value: Record<string, unknown>, context: { readonly fromDate: string; readonly toDate: string; readonly exchange: 'NSE' | 'BSE' | null; readonly candleDates: readonly string[] }): boolean {
  const missing = value.missingDates as readonly string[];
  const duplicates = value.duplicateDates as readonly string[];
  const unexpected = value.unexpectedDates as readonly string[];
  const unresolved = value.unresolvedDates as readonly string[];
  const malformed = value.malformedTimestamps as readonly string[];
  const findings = value.findings as readonly Record<string, unknown>[];
  const hasFinding = (date: string, presence: string): boolean => findings.some((finding) => finding.date === date && finding.presence === presence);
  const completeBasis = value.basis === 'COMPLETE_FOR_REQUESTED_WINDOW';
  const expectedBasis = malformed.length > 0 ? 'NOT_ASSESSABLE_TIMESTAMPS'
    : !value.calendarCoversWindow ? 'NOT_ASSESSABLE_CALENDAR_COVERAGE'
      : duplicates.length > 0 ? 'INCOMPLETE_DUPLICATE_BARS'
        : missing.length > 0 ? 'INCOMPLETE_MISSING_SESSIONS'
          : unexpected.length > 0 ? 'INCOMPLETE_UNEXPECTED_BARS'
            : 'COMPLETE_FOR_REQUESTED_WINDOW';
  const expectedFromFindings = findings.filter((finding) => typeof finding.date === 'string' && finding.date >= context.fromDate && finding.date <= context.toDate && finding.calendarCovered === true && finding.calendarStatus === 'OPEN').length;
  const listFindingsAgree = missing.every((date) => hasFinding(date, 'ABSENT')) &&
    unresolved.every((date) => hasFinding(date, 'UNRESOLVED')) &&
    unexpected.every((date) => hasFinding(date, 'UNEXPECTED')) &&
    duplicates.every((date) => findings.some((finding) => finding.date === date));
  const sessionFindings = findings.filter((finding) => typeof finding.date === 'string' && finding.date >= context.fromDate && finding.date <= context.toDate);
  const uniqueFindingDates = new Set(findings.map((finding) => finding.date));
  const windowDays: string[] = [];
  for (let millis = Date.parse(`${context.fromDate}T00:00:00.000Z`), end = Date.parse(`${context.toDate}T00:00:00.000Z`); millis <= end; millis += DAILY_INTERVAL_MS) {
    windowDays.push(new Date(millis).toISOString().slice(0, 10));
  }
  const findingsCoverWindow = sessionFindings.length === windowDays.length && windowDays.every((date) => findings.some((finding) => finding.date === date));
  const malformedTimestampsValid = malformed.every((timestamp) => timestamp.length > 0 && !Number.isFinite(Date.parse(timestamp)));
  const listCandleAgreement = missing.every((date) => !context.candleDates.includes(date)) &&
    context.candleDates.every((date) => !missing.includes(date)) &&
    unexpected.every((date) => date < context.fromDate || date > context.toDate || context.candleDates.includes(date)) &&
    findings.every((finding) => {
      const hasCandle = context.candleDates.includes(String(finding.date));
      if (finding.presence === 'ABSENT') return missing.includes(String(finding.date)) && !hasCandle;
      if (finding.presence === 'UNEXPECTED') return unexpected.includes(String(finding.date)) && hasCandle;
      if (finding.presence === 'UNRESOLVED') return unresolved.includes(String(finding.date)) && (!hasCandle || finding.anomaly === 'BAR_OUTSIDE_REQUESTED_RANGE');
      if (finding.absenceExplained === 'WEEKEND_OR_HOLIDAY') return !hasCandle && finding.calendarStatus === 'CLOSED';
      return hasCandle;
    });
  return context.exchange !== null && value.exchange === context.exchange &&
    value.requestedFromDate === context.fromDate && value.requestedToDate === context.toDate &&
    value.returnedCandleCount === context.candleDates.length &&
    value.calendarCoversWindow === (unresolved.length === 0) &&
    Number(value.expectedSessionCount) === expectedFromFindings && listFindingsAgree && findingsCoverWindow &&
    uniqueFindingDates.size === findings.length && malformedTimestampsValid && listCandleAgreement &&
    value.basis === expectedBasis && value.complete === completeBasis &&
    (!completeBasis || (value.calendarCoversWindow === true && value.expectedSessionCount === context.candleDates.length &&
      missing.length === 0 && duplicates.length === 0 && unexpected.length === 0 && unresolved.length === 0 && malformed.length === 0));
}
function assessment(
  kind: 'dailyFreshness' | 'dailyCompleteness' | 'latestCompletedSession' | 'dailyPublication',
  value: unknown,
  present: boolean,
  context: { readonly fromDate: string; readonly toDate: string; readonly exchange: 'NSE' | 'BSE' | null; readonly candleDates: readonly string[] },
): AssessmentValue {
  if (!present) return { state: 'UNKNOWN', value: null };
  if (!validAssessment(kind, value)) return { state: 'MALFORMED', value: null };
  if (kind === 'dailyCompleteness' && isRecord(value) && !completenessConsistent(value, context)) {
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
  requested: { readonly fromDate: string; readonly toDate: string; readonly exchange: 'NSE' | 'BSE' | null },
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
  let previousStartMs = -Infinity;
  const seenSessionDates = new Set<string>();
  const candles = result.candles.map((rawCandle, index): ProjectedHistoricalCandle => {
    const candle = recordOf(rawCandle);
    const candleStart = candle.candleStart;
    const candleEnd = candle.candleEnd;
    const interval = candle.interval;
    if (typeof candleStart !== 'string' || candleStart.length === 0 || typeof candleEnd !== 'string' || candleEnd.length === 0 || typeof interval !== 'string') {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} has missing time/interval metadata.`);
    }
    if (interval !== DAILY_INTERVAL) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} interval must be canonical daily (${DAILY_INTERVAL}).`);
    }
    if (!validUtcTimestamp(candleStart) || !validUtcTimestamp(candleEnd)) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} has an invalid UTC timestamp.`);
    }
    const startMs = Date.parse(candleStart);
    const endMs = Date.parse(candleEnd);
    if (endMs <= startMs || endMs - startMs !== DAILY_INTERVAL_MS) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} must end exactly one daily interval after its start.`);
    }
    const sessionDate = dailySessionDate(candleStart);
    if (!isoDate(sessionDate)) throw new HistoricalSeriesProjectionError(`Historical candle ${index} has an invalid session date.`);
    if (sessionDate < requested.fromDate || sessionDate > requested.toDate) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} falls outside the requested inclusive range.`);
    }
    if (startMs <= previousStartMs || seenSessionDates.has(sessionDate)) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} is duplicated or out of chronological order.`);
    }
    previousStartMs = startMs;
    seenSessionDates.add(sessionDate);
    const open = requiredNumber(candle.open, 'open');
    const high = requiredNumber(candle.high, 'high');
    const low = requiredNumber(candle.low, 'low');
    const close = requiredNumber(candle.close, 'close');
    const volume = requiredNumber(candle.volume, 'volume');
    if (open <= 0 || high <= 0 || low <= 0 || close <= 0) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} OHLC prices must be positive.`);
    }
    if (high < Math.max(open, close, low) || low > Math.min(open, close, high)) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} has contradictory OHLC values.`);
    }
    if (!Number.isInteger(volume) || volume < 0) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} volume must be a non-negative integer.`);
    }
    const vwap = optionalNumber(candle.vwap, 'vwap');
    const tradeCount = optionalNumber(candle.tradeCount, 'tradeCount');
    if (tradeCount !== undefined && (!Number.isInteger(tradeCount) || tradeCount < 0)) {
      throw new HistoricalSeriesProjectionError(`Historical candle ${index} tradeCount must be a non-negative integer.`);
    }
    return {
      candleStart,
      candleEnd,
      interval,
      open,
      high,
      low,
      close,
      volume,
      ...(vwap !== undefined ? { vwap } : {}),
      ...(tradeCount !== undefined ? { tradeCount } : {}),
      isAdjusted: typeof candle.isAdjusted === 'boolean' ? candle.isAdjusted : null,
    };
  });
  const candleDates = candles.map((candle) => dailySessionDate(candle.candleStart));
  const assessmentContext = { fromDate: requested.fromDate, toDate: requested.toDate, exchange: requested.exchange, candleDates };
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
