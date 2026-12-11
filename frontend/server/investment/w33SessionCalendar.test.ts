import { describe, expect, it } from 'vitest';
import type { TradingCalendar } from 'iips-production-market-data/dhan-server';
import { resolveW33SessionCalendarEvidence } from './w33SessionCalendar';

const calendar: TradingCalendar = {
  schemaVersion: 1,
  id: 'calendar-test',
  version: 'calendar-test-v1',
  reviewedBy: 'offline unit test',
  days: [{
    exchange: 'NSE',
    date: '2026-11-06',
    status: 'OPEN',
    sessions: [{ opensAt: '2026-11-06T03:45:00.000Z', closesAt: '2026-11-06T10:00:00.000Z' }],
    source: 'offline fixture only',
  }],
};

const claim = {
  evaluatedAt: '2026-11-06T09:55:01.000Z',
  asOf: '2026-11-06T09:55:00.000Z',
  calendarMode: 'SESSION_CALENDAR_CONFIGURED',
  calendarAssessment: 'COVERED',
  sessionState: 'OPEN',
  calendarVersion: 'calendar-test-v1',
};

describe('W-33 governed session-calendar projection', () => {
  it('projects only the explicit exchange/date session whose version matches IPD freshness', () => {
    expect(resolveW33SessionCalendarEvidence({
      status: claim,
      exchange: 'NSE',
      env: {},
      calendar,
    })).toEqual({
      sessionOpenAt: '2026-11-06T03:45:00.000Z',
      sessionCloseAt: '2026-11-06T10:00:00.000Z',
      calendarId: 'calendar-test',
      calendarVersion: 'calendar-test-v1',
      reviewedBy: 'offline unit test',
      source: 'offline fixture only',
    });
  });

  it('fails closed without the configured snapshot, on version mismatch, or when evaluation reaches close', () => {
    expect(resolveW33SessionCalendarEvidence({ status: claim, exchange: 'NSE', env: {} })).toBeNull();
    expect(resolveW33SessionCalendarEvidence({
      status: { ...claim, calendarVersion: 'other-version' }, exchange: 'NSE', env: {}, calendar,
    })).toBeNull();
    expect(resolveW33SessionCalendarEvidence({
      status: { ...claim, evaluatedAt: '2026-11-06T10:00:00.000Z', asOf: '2026-11-06T09:59:59.000Z' },
      exchange: 'NSE', env: {}, calendar,
    })).toBeNull();
  });

  it('fails closed when a supplied IPD interval conflicts with the governed calendar row', () => {
    expect(resolveW33SessionCalendarEvidence({
      status: { ...claim, sessionOpenAt: '2026-11-06T04:00:00.000Z' },
      exchange: 'NSE', env: {}, calendar,
    })).toBeNull();
  });
});
