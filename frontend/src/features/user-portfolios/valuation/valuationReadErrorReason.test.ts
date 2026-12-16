/**
 * Safe read-error projection tests — the privacy rule in code.
 *
 * Only the exact merged-IPD grammar under `STALE_DATA_SUPPRESSED` with allowlisted
 * tokens may produce a label; everything else (absent, malformed, non-string,
 * over-long, unrecognized, wrong code, secret-like text) must show the public code
 * alone and must never leak the raw message.
 */
import { describe, expect, it } from 'vitest';
import { readErrorDisplayText, readErrorReasonLabel } from './valuationReadErrorReason';

const grammar = (observation: string, wait?: string): string =>
  `Dhan quote freshness unavailable: INVALID_OBSERVATION (${observation}); execution suppressed` +
  (wait === undefined ? '' : ` Wait: ${wait}.`);

describe('readErrorReasonLabel — exact IPD grammar, allowlisted tokens', () => {
  it('recognizes every allowlisted observation reason', () => {
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('FUTURE_OBSERVATION'))).toBe(
      'trade time was ahead of the receipt clock',
    );
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('CLOSED_SESSION_DAY'))).toBe(
      'market was closed on the observation day',
    );
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('OUTSIDE_SESSION'))).toBe(
      'quote was outside the trading session',
    );
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('INVALID_INSTANT'))).toBe(
      'observation instant was invalid',
    );
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('INVALID_CONTEXT'))).toBe(
      'observation context was invalid',
    );
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('INVALID_DAILY_CLOSE'))).toBe(
      'daily close was not complete',
    );
  });

  it('appends the wait reason only when IPD supplied one, as a separate part', () => {
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('FUTURE_OBSERVATION', 'CLOCK_NO_PROGRESS'))).toBe(
      'trade time was ahead of the receipt clock; wait: clock made no progress during the wait',
    );
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('FUTURE_OBSERVATION', 'FUTURE_LEAD_EXCEEDS_LIMIT'))).toBe(
      'trade time was ahead of the receipt clock; wait: future lead exceeded the bounded wait',
    );
    // No wait reason invented when none is supplied.
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('FUTURE_OBSERVATION'))).not.toContain('wait:');
  });

  it('never infers a reason for any other failure code', () => {
    expect(readErrorReasonLabel('RATE_LIMITED', grammar('FUTURE_OBSERVATION'))).toBeNull();
    expect(readErrorReasonLabel('OBSERVATION_MISSING', 'Dhan quote freshness unavailable: INVALID_OBSERVATION (FUTURE_OBSERVATION); execution suppressed')).toBeNull();
    expect(readErrorReasonLabel('IDENTITY_UNRESOLVED', grammar('OUTSIDE_SESSION'))).toBeNull();
  });

  it('rejects other STALE_DATA_SUPPRESSED variants (calendar, coverage, policy, age)', () => {
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', 'Dhan quote freshness unavailable: INVALID_CALENDAR; execution suppressed')).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', 'Dhan quote freshness unavailable: MISSING_COVERAGE; execution suppressed')).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', 'Dhan quote freshness unavailable: INVALID_POLICY; execution suppressed')).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', 'Dhan quote age 7200s exceeds twice the D01 freshness threshold; execution suppressed')).toBeNull();
  });

  it('rejects absent, non-string and over-long messages without crashing', () => {
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', undefined)).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', null)).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', 42)).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', { text: grammar('FUTURE_OBSERVATION') })).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', ['x'])).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', `${grammar('FUTURE_OBSERVATION')}${'x'.repeat(500)}`)).toBeNull();
  });

  it('rejects unrecognized tokens on either part of the grammar', () => {
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('SOMETHING_ELSE'))).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('FUTURE_OBSERVATION', 'SOME_UNKNOWN_WAIT'))).toBeNull();
    // Lowercase / lookalike tokens are not the exact vocabulary.
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('future_observation'))).toBeNull();
  });

  it('never matches substrings or surrounding arbitrary text', () => {
    const base = grammar('FUTURE_OBSERVATION');
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', `prefix ${base}`)).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', `${base} suffix`)).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', `${base} password=hunter2`)).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', `token INE009A01021 in ${base}`)).toBeNull();
    // The wait suffix is only valid in its exact position and form.
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', `${base} Wait: CLOCK_NO_PROGRESS`)).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', `${base} Wait: CLOCK_NO_PROGRESS..`)).toBeNull();
  });

  it('rejects a wait reason on any observation other than FUTURE_OBSERVATION (impossible combination)', () => {
    // Merged IPD appends `Wait:` only to FUTURE_OBSERVATION messages — the bounded wait
    // runs exclusively for a future trade time. Any other pair is not the grammar.
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('OUTSIDE_SESSION', 'WAIT_FAILED'))).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('CLOSED_SESSION_DAY', 'CLOCK_NO_PROGRESS'))).toBeNull();
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('INVALID_DAILY_CLOSE', 'FUTURE_LEAD_EXCEEDS_LIMIT'))).toBeNull();
    expect(
      readErrorDisplayText({ code: 'STALE_DATA_SUPPRESSED', message: grammar('OUTSIDE_SESSION', 'WAIT_FAILED') }),
    ).toBe('STALE_DATA_SUPPRESSED');
    // The real combination stays recognized.
    expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('FUTURE_OBSERVATION', 'WAIT_FAILED'))).toBe(
      'trade time was ahead of the receipt clock; wait: bounded wait failed',
    );
  });

  it('never resolves a label through inherited Object.prototype keys', () => {
    const proto = Object.prototype as unknown as Record<string, string>;
    proto.EVIL_OBSERVATION = 'inherited observation label';
    proto.EVIL_WAIT = 'inherited wait label';
    try {
      expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('EVIL_OBSERVATION'))).toBeNull();
      expect(readErrorReasonLabel('STALE_DATA_SUPPRESSED', grammar('FUTURE_OBSERVATION', 'EVIL_WAIT'))).toBeNull();
      expect(
        readErrorDisplayText({ code: 'STALE_DATA_SUPPRESSED', message: grammar('EVIL_OBSERVATION') }),
      ).toBe('STALE_DATA_SUPPRESSED');
      expect(
        readErrorDisplayText({ code: 'STALE_DATA_SUPPRESSED', message: grammar('FUTURE_OBSERVATION', 'EVIL_WAIT') }),
      ).toBe('STALE_DATA_SUPPRESSED');
    } finally {
      delete proto.EVIL_OBSERVATION;
      delete proto.EVIL_WAIT;
    }
  });
});

describe('readErrorDisplayText — code only, or code plus the safe label', () => {
  it('shows the code alone for null-safe absent messages and unrecognized text', () => {
    expect(readErrorDisplayText({ code: 'STALE_DATA_SUPPRESSED' })).toBe('STALE_DATA_SUPPRESSED');
    expect(readErrorDisplayText({ code: 'STALE_DATA_SUPPRESSED', message: undefined })).toBe('STALE_DATA_SUPPRESSED');
    expect(readErrorDisplayText({ code: 'STALE_DATA_SUPPRESSED', message: 'vendor said: something broke at /var/log/ipd' })).toBe('STALE_DATA_SUPPRESSED');
    expect(readErrorDisplayText({ code: 'RATE_LIMITED', message: 'local boundary stop' })).toBe('RATE_LIMITED');
    expect(readErrorDisplayText({ code: 'OBSERVATION_MISSING', message: 'no quote' })).toBe('OBSERVATION_MISSING');
  });

  it('appends the recognized label after the code', () => {
    expect(readErrorDisplayText({ code: 'STALE_DATA_SUPPRESSED', message: grammar('OUTSIDE_SESSION') })).toBe(
      'STALE_DATA_SUPPRESSED — quote was outside the trading session',
    );
    expect(
      readErrorDisplayText({ code: 'STALE_DATA_SUPPRESSED', message: grammar('CLOSED_SESSION_DAY') }),
    ).toBe('STALE_DATA_SUPPRESSED — market was closed on the observation day');
  });

  it('never echoes secret-like or identifier-like message text', () => {
    const hostile = 'Dhan quote freshness unavailable: INVALID_OBSERVATION (FUTURE_OBSERVATION); execution suppressed; token=sk-live-1234567890';
    const text = readErrorDisplayText({ code: 'STALE_DATA_SUPPRESSED', message: hostile });
    expect(text).toBe('STALE_DATA_SUPPRESSED');
    expect(text).not.toContain('sk-live');
    expect(text).not.toContain('1234567890');
  });
});
