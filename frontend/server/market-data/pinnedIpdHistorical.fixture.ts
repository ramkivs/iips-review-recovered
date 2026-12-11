/** Offline test utility that returns the pinned IPD Dhan normalizer's actual output shape. */
import { normalizeDhanHistoricalToCandles } from 'iips-production-market-data/dhan-server';

export function pinnedIpdDailyResult(
  sessionDates: readonly string[],
  withCalendar = false,
  exchange: 'NSE' | 'BSE' = 'NSE',
) {
  const exchangeSegment = exchange === 'BSE' ? 'BSE_EQ' : 'NSE_EQ';
  const calendar = {
    schemaVersion: 1 as const,
    id: `synthetic-normalizer-calendar-${exchange}`,
    version: 'synthetic-v1',
    reviewedBy: 'offline test fixture',
    days: sessionDates.map((date) => ({
      exchange,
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
      exchange, symbol: 'SYNTH', exchangeSegment, dhanSecurityId: 'SYNTHETIC:Dhan-ID',
      mappingProvenance: 'SYNTHETIC_PRE_ACCESS_FIXTURE',
    },
    interval: '1D', fromDate: sessionDates[0]!, toDate: sessionDates[sessionDates.length - 1]!,
    ...(withCalendar ? { tradingCalendar: calendar, evaluationTime: `${sessionDates[sessionDates.length - 1]}T23:00:00+05:30` } : {}),
  });
  if (!normalized.ok) throw new Error(`Pinned IPD normalizer fixture failed: ${normalized.failure.code}`);
  return normalized.value;
}
