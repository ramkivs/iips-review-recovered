/**
 * Safe display projection for a valuation row's read error.
 *
 * PRIVACY CONTRACT
 *
 *   The IPD message is arbitrary provider text and must NEVER be rendered or exported:
 *   it could carry identifiers, credentials, paths or other data outside the contract.
 *   Only the EXACT message grammar of the merged IPD implementation
 *   (`af45c8d09187054f7e5b4046428ec0684319d1f4`), carrying an allowlisted reason token
 *   under the public `STALE_DATA_SUPPRESSED` code, is recognized; a recognized token maps
 *   to a fixed short plain-English label. Absent, malformed, unexpected or unrecognized
 *   input shows the public code alone — the raw message is never displayed, exported, or
 *   used to infer a more specific cause than the allowlist states.
 *
 * EXACT GRAMMAR (IPD `dhan_normalizer.ts` + `dhan_market_data_source.ts`)
 *
 *   base:  `Dhan quote freshness unavailable: INVALID_OBSERVATION (TOKEN); execution suppressed`
 *   wait:  `${base} Wait: TOKEN.`
 *
 *   The `Wait:` suffix is appended only when IPD actually attempted the bounded
 *   future-time wait (the observation reason was `FUTURE_OBSERVATION`) and the wait
 *   failed. The observation reason and the optional wait reason are allowlisted
 *   SEPARATELY: a message carrying an unlisted token on either part matches nothing.
 *   Other `STALE_DATA_SUPPRESSED` variants (calendar, missing coverage, policy, age)
 *   and every other failure code stay on their established code-only path.
 */

/** Longest message this projection will even look at (the grammar is ~110 chars). */
const MAX_MESSAGE_LENGTH = 400;

/** Null-prototype dictionaries: a key added to `Object.prototype` can never satisfy a
 *  lookup, so an unlisted token cannot resolve to an inherited "label". */
const OBSERVATION_LABELS: Readonly<Record<string, string>> = Object.freeze(
  Object.assign(Object.create(null) as Record<string, string>, {
    FUTURE_OBSERVATION: 'trade time was ahead of the receipt clock',
    CLOSED_SESSION_DAY: 'market was closed on the observation day',
    OUTSIDE_SESSION: 'quote was outside the trading session',
    INVALID_INSTANT: 'observation instant was invalid',
    INVALID_CONTEXT: 'observation context was invalid',
    INVALID_DAILY_CLOSE: 'daily close was not complete',
  }),
);

/** IPD bounded-wait failure reasons, mapped to fixed labels (null-prototype as above). */
const WAIT_LABELS: Readonly<Record<string, string>> = Object.freeze(
  Object.assign(Object.create(null) as Record<string, string>, {
    FUTURE_LEAD_EXCEEDS_LIMIT: 'future lead exceeded the bounded wait',
    CLOCK_INVALID: 'clock read was invalid during the wait',
    CLOCK_REGRESSED: 'clock regressed during the wait',
    CLOCK_DISAGREEMENT: 'wall and monotonic clocks disagreed',
    WAIT_LIMIT_EXCEEDED: 'bounded wait limit was exceeded',
    CLOCK_NO_PROGRESS: 'clock made no progress during the wait',
    WAIT_ATTEMPT_LIMIT: 'wait attempt limit was reached',
    WAIT_FAILED: 'bounded wait failed',
    INVALID_INPUT: 'wait input was invalid',
  }),
);

/** The exact IPD grammar; no substring matching on arbitrary vendor text. */
const IPD_MESSAGE_GRAMMAR =
  /^Dhan quote freshness unavailable: INVALID_OBSERVATION \(([A-Z_]+)\); execution suppressed(?: Wait: ([A-Z_]+)\.)?$/;

/** The shape this projection reads. `message` is deliberately `unknown`: the transport
 *  validates only the code, and absent/malformed messages must never crash a surface. */
export interface ReadErrorLike {
  readonly code: string;
  readonly message?: unknown;
}

/**
 * Returns the fixed plain-English reason label for a recognized IPD message, or `null`
 * when nothing may be shown beyond the code (wrong code, non-string, over-long, or a
 * message outside the exact allowlisted grammar).
 */
export function readErrorReasonLabel(code: string, message: unknown): string | null {
  if (code !== 'STALE_DATA_SUPPRESSED') return null;
  if (typeof message !== 'string' || message.length > MAX_MESSAGE_LENGTH) return null;
  const match = IPD_MESSAGE_GRAMMAR.exec(message);
  if (match === null) return null;
  const observationToken = match[1];
  if (observationToken === undefined) return null;
  const observation = OBSERVATION_LABELS[observationToken];
  if (observation === undefined) return null;
  const waitToken = match[2];
  if (waitToken === undefined) return observation;
  // IPD appends a `Wait:` suffix ONLY to FUTURE_OBSERVATION messages (the bounded wait
  // is attempted exclusively for a future trade time). Any other observation+wait pair
  // is not the merged grammar — impossible combination, code alone.
  if (observationToken !== 'FUTURE_OBSERVATION') return null;
  // A wait token was supplied but is not on the allowlist: the message as a whole is
  // unrecognized, so nothing beyond the code may be shown.
  const wait = WAIT_LABELS[waitToken];
  if (wait === undefined) return null;
  return `${observation}; wait: ${wait}`;
}

/**
 * Display text for a read error: the public code alone, or the code plus the safe
 * label when — and only when — the message is the exact allowlisted IPD grammar.
 * This is the single projection used by the panel, the report model and therefore the
 * result page, PDF and XLSX exports.
 */
export function readErrorDisplayText(readError: ReadErrorLike): string {
  const label = readErrorReasonLabel(readError.code, readError.message);
  return label === null ? readError.code : `${readError.code} — ${label}`;
}
