import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  parseTradingCalendar,
  type TradingCalendar,
} from 'iips-production-market-data/dhan-server';

/** Set to the same reviewed, explicit-date calendar snapshot configured in IPD. */
export const W33_TRADING_CALENDAR_PATH_ENV = 'IIPS_W33_TRADING_CALENDAR_PATH';

export interface W33SessionCalendarEvidence {
  readonly sessionOpenAt: string;
  readonly sessionCloseAt: string;
  readonly calendarId: string;
  readonly calendarVersion: string;
  readonly reviewedBy: string;
  readonly source: string;
}

export interface W33FreshnessCalendarClaim {
  readonly evaluatedAt: string | null | undefined;
  readonly asOf: string | null | undefined;
  readonly calendarMode: string | null | undefined;
  readonly calendarAssessment: string | null | undefined;
  readonly sessionState: string | null | undefined;
  readonly calendarVersion: string | null | undefined;
  readonly sessionOpenAt?: string | null;
  readonly sessionCloseAt?: string | null;
}

function istDate(ms: number): string {
  return new Date(ms + 330 * 60_000).toISOString().slice(0, 10);
}

function parseConfiguredCalendar(env: NodeJS.ProcessEnv): TradingCalendar | null {
  const configuredPath = env[W33_TRADING_CALENDAR_PATH_ENV]?.trim();
  if (!configuredPath) return null;
  try {
    return parseTradingCalendar(JSON.parse(readFileSync(resolve(configuredPath), 'utf8')) as unknown);
  } catch {
    // Missing, unreadable, or malformed governed input is unavailable evidence, never a guess.
    return null;
  }
}

/**
 * Completes the pinned IPD freshness contract from its matching reviewed calendar snapshot.
 * IPD's response validator currently retains the calendar version/state but not session
 * instants. We only project the exact explicit-date session when the versions agree and the
 * freshness evaluation and quote timestamp fall inside that session. No weekday/holiday or
 * default-hours inference is performed.
 */
export function resolveW33SessionCalendarEvidence(input: {
  readonly status: W33FreshnessCalendarClaim;
  readonly exchange: 'NSE' | 'BSE';
  readonly env: NodeJS.ProcessEnv;
  readonly calendar?: TradingCalendar;
}): W33SessionCalendarEvidence | null {
  const { status, exchange } = input;
  if (status.calendarMode !== 'SESSION_CALENDAR_CONFIGURED' ||
    status.calendarAssessment !== 'COVERED' || status.sessionState !== 'OPEN' ||
    !status.calendarVersion || !status.evaluatedAt || !status.asOf) return null;

  const configuredCalendar = input.calendar ?? parseConfiguredCalendar(input.env);
  if (!configuredCalendar) return null;
  let calendar: TradingCalendar;
  try {
    // Validate injected snapshots too; tests and alternate callers do not bypass the schema.
    calendar = parseTradingCalendar(configuredCalendar);
  } catch {
    return null;
  }
  if (calendar.version !== status.calendarVersion) return null;
  const evaluatedMs = Date.parse(status.evaluatedAt);
  const quoteMs = Date.parse(status.asOf);
  if (!Number.isFinite(evaluatedMs) || !Number.isFinite(quoteMs) || quoteMs > evaluatedMs) return null;

  const date = istDate(evaluatedMs);
  if (istDate(quoteMs) !== date) return null;
  const day = calendar.days.find((candidate) => candidate.exchange === exchange && candidate.date === date);
  if (!day || day.status !== 'OPEN') return null;

  const evaluatedSessions = day.sessions.filter((session) =>
    Date.parse(session.opensAt) <= evaluatedMs && evaluatedMs < Date.parse(session.closesAt));
  if (evaluatedSessions.length !== 1) return null;
  const session = evaluatedSessions[0]!;
  if (quoteMs < Date.parse(session.opensAt) || quoteMs >= Date.parse(session.closesAt)) return null;

  // If a future IPD contract does supply bounds, do not silently prefer conflicting data.
  if ((status.sessionOpenAt !== undefined && status.sessionOpenAt !== null && status.sessionOpenAt !== session.opensAt) ||
    (status.sessionCloseAt !== undefined && status.sessionCloseAt !== null && status.sessionCloseAt !== session.closesAt)) return null;

  return {
    sessionOpenAt: session.opensAt,
    sessionCloseAt: session.closesAt,
    calendarId: calendar.id,
    calendarVersion: calendar.version,
    reviewedBy: calendar.reviewedBy,
    source: day.source,
  };
}
