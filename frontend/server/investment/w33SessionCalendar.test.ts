import { describe, expect, it } from 'vitest';
import type { TradingCalendar } from 'iips-production-market-data/dhan-server';
import { resolveW33SessionCalendarEvidence, w33TradingCalendarDigest } from './w33SessionCalendar';

const calendar: TradingCalendar = {
  schemaVersion: 1,
  id: 'calendar-test',
  version: 'calendar-test-v1',
  reviewedBy: 'offline unit test',
  days: [{
    exchange: 'NSE',
    date: '2026-11-06',
    status: 'OPEN',
    sessions: [{ opensAt: '2026-11-06T03:45:00.000Z', closesAt: '2026-11-06T10:30:00.000Z' }],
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
  calendarDigest: w33TradingCalendarDigest(calendar),
};

describe('W-33 governed session-calendar projection', () => {
  it('projects only the explicit exchange/date session whose version and content digest match IPD', () => {
    expect(resolveW33SessionCalendarEvidence({
      status: claim,
      exchange: 'NSE',
      env: {},
      calendar,
    })).toEqual({
      sessionOpenAt: '2026-11-06T03:45:00.000Z',
      sessionCloseAt: '2026-11-06T10:30:00.000Z',
      calendarDigest: claim.calendarDigest,
      calendarId: 'calendar-test',
      calendarVersion: 'calendar-test-v1',
      reviewedBy: 'offline unit test',
      source: 'offline fixture only',
    });
  });

  it('rejects same-version snapshots with different session bytes', () => {
    const ipdCalendar: TradingCalendar = {
      ...calendar,
      // Same text version, but IPD closed at 15:30 IST while this IRR snapshot says 16:00 IST.
      days: [{ ...calendar.days[0]!, sessions: [{ opensAt: '2026-11-06T03:45:00.000Z', closesAt: '2026-11-06T10:00:00.000Z' }] }],
    };
    expect(ipdCalendar.version).toBe(calendar.version);
    expect(w33TradingCalendarDigest(ipdCalendar)).not.toBe(w33TradingCalendarDigest(calendar));
    expect(resolveW33SessionCalendarEvidence({
      status: {
        ...claim,
        evaluatedAt: '2026-11-06T10:01:00.000Z',
        asOf: '2026-11-06T09:59:59.000Z',
        calendarDigest: w33TradingCalendarDigest(ipdCalendar),
      },
      exchange: 'NSE',
      env: {},
      calendar,
    })).toBeNull();
  });

  it('fails closed without the configured snapshot, on version mismatch, or when evaluation reaches close', () => {
    expect(resolveW33SessionCalendarEvidence({ status: claim, exchange: 'NSE', env: {} })).toBeNull();
    expect(resolveW33SessionCalendarEvidence({
      status: { ...claim, calendarVersion: 'other-version' }, exchange: 'NSE', env: {}, calendar,
    })).toBeNull();
    expect(resolveW33SessionCalendarEvidence({
      status: { ...claim, evaluatedAt: '2026-11-06T10:30:00.000Z', asOf: '2026-11-06T10:29:59.000Z' },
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
