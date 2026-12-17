/**
 * NSE series transition — the evidence-backed current-listing input, and the fail-closed
 * request-identity decision it drives (IRR engineering handoff: NSE series transition).
 *
 * WHY THIS EXISTS
 *   The P04 identity export treats NSE universe records as EQ by construction and withholds
 *   an ISIN whose P7 vendor master records any other series (`P7_NSE_SERIES_CONFLICT` — an
 *   intentional refusal that is NOT removed here to make a position value). A broker-declared
 *   series variant is likewise not evidence that a series is currently tradeable. So when an
 *   ISIN's current NSE listing moves (for example EQ → BE), neither existing input can speak
 *   for it — and a stored `ISIN:<isin>:EQ` identity then requests an instrument the provider
 *   no longer answers with (`INSTRUMENT_NOT_IN_RESPONSE`). This module is the missing input:
 *   an owner-filed, evidence-backed statement of the current listing, and the rule that turns
 *   it into the EXACT identity the quote request carries.
 *
 * FILE (owner-local data domain; never committed, never echoed to a screen):
 *   <dataRoot>/investment/identity/current-listing-evidence.json
 *   dataRoot precedence: explicit > IIPS_DATA_DIR > <cwd>/.iips-data — the same convention
 *   as the identity directory and the limits policy. The file name is fixed.
 *
 * OUTCOMES — three, never a fourth:
 *   ABSENT     no file → no transition. Every stored identity is requested exactly as
 *              before; an optional input must not change reads that never mention it.
 *   USABLE     the file parses, is in force at `asOf`, and every entry is structurally
 *              valid → per-holding decisions may transition.
 *   UNUSABLE   a file exists and is malformed, empty, future-retrieved, stale (asOf past
 *              `validUntil`) or otherwise defective → fail closed: NO transition comes out
 *              of it. The read continues, the stored identity is never replaced by a
 *              guess, and the defect is reported to the caller only — never displayed.
 *
 * SELECTION RULE (`selectQuoteSecurityId`) — a transition fires ONLY on affirmative,
 * in-force evidence for the holding's own identity:
 *   - The stored D114 identity (`ISIN:<12 alnum>:<series>`) and the resolved segment are
 *     parsed exactly; nothing is defaulted. Evidence is consulted for the holding's own
 *     (ISIN, exchange) only — never by symbol, never across venues, never by same-ISIN
 *     alias, never by series inference.
 *   - Entries whose effective window covers the UTC calendar date of `asOf` are "in
 *     force". Zero in force → unchanged. Two or more DISTINCT series in force → ambiguous
 *     → unchanged: every side of a conflict is withheld and no side is chosen.
 *   - Exactly one series in force: equal to the stored series → unchanged; different →
 *     TRANSITIONED, and the request carries `ISIN:<isin>:<evidence series>` verbatim.
 *   - The transition changes only the REQUEST identity. The stored holding, its stored
 *     facts, its identity fields and every old observation remain exactly what the
 *     revision holds: nothing is rewritten, substituted or silently modified, and no
 *     venue is ever swapped for another.
 *
 * SCOPE: valuation quote requests only. This module is imported by the valuation route;
 * company-assessment (W-33) and every other surface are untouched by construction.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { isValidIsin, isListingSeriesForExchange } from '../../../iips-platform/src/investment/contracts/ids';
import { D114_SECURITY_ID_PATTERN } from '../market-data/dhanCanonicalIdentity';

export const CURRENT_LISTING_EVIDENCE_SCHEMA = 'iips.investment.current-listing-evidence/v1' as const;
export const CURRENT_LISTING_EVIDENCE_DATA_DIR_ENV = 'IIPS_DATA_DIR' as const;
export const CURRENT_LISTING_EVIDENCE_SUBDIR = Object.freeze(['investment', 'identity'] as const);
export const CURRENT_LISTING_EVIDENCE_FILE_NAME = 'current-listing-evidence.json' as const;

/** One evidence-backed current-listing claim. Dates are calendar dates (UTC), never instants. */
export interface CurrentListingEvidenceEntry {
  readonly isin: string;
  readonly exchange: 'NSE' | 'BSE';
  readonly series: string;
  /** First calendar date (YYYY-MM-DD, UTC) the listing is in force. Required. */
  readonly effectiveFrom: string;
  /** Last calendar date in force, or null for an open-ended claim. */
  readonly effectiveTo: string | null;
}

export type CurrentListingEvidenceIssueCode =
  | 'NOT_A_FILE'
  | 'UNREADABLE'
  | 'EMPTY'
  | 'NOT_JSON'
  | 'NOT_AN_OBJECT'
  | 'SCHEMA_UNSUPPORTED'
  | 'AS_OF_INVALID'
  | 'RETRIEVED_AT_MISSING'
  | 'RETRIEVED_AT_INVALID'
  | 'RETRIEVED_AT_IN_FUTURE'
  | 'VALID_UNTIL_MISSING'
  | 'VALID_UNTIL_INVALID'
  | 'VALID_WINDOW_INVERTED'
  | 'EVIDENCE_STALE'
  | 'ENTRIES_INVALID'
  | 'ENTRY_INVALID'
  | 'ENTRY_ISIN_INVALID'
  | 'ENTRY_EXCHANGE_INVALID'
  | 'ENTRY_SERIES_INVALID'
  | 'ENTRY_EFFECTIVE_FROM_INVALID'
  | 'ENTRY_EFFECTIVE_TO_INVALID'
  | 'ENTRY_WINDOW_INVERTED'
  | 'DUPLICATE_ENTRY';

export interface CurrentListingEvidenceIssue {
  readonly code: CurrentListingEvidenceIssueCode;
  /** `FILE`, or `entry:<n>` — never the file's own text and never a private path. */
  readonly subject: string;
  /** A fixed phrase. Raw file content is never echoed. */
  readonly detail: string;
}

export type CurrentListingEvidenceLoad =
  | { readonly state: 'ABSENT'; readonly path: string }
  | { readonly state: 'UNUSABLE'; readonly path: string; readonly issues: readonly CurrentListingEvidenceIssue[] }
  | {
      readonly state: 'USABLE';
      readonly path: string;
      readonly retrievedAt: string;
      readonly validUntil: string;
      /** The UTC calendar date of `asOf` that effectiveness is decided against. */
      readonly asOfDate: string;
      readonly entries: readonly CurrentListingEvidenceEntry[];
    };

export type QuoteSecurityIdUnchangedReason =
  | 'EVIDENCE_ABSENT'
  | 'EVIDENCE_UNUSABLE'
  | 'SEGMENT_UNRESOLVED'
  | 'STORED_IDENTITY_UNPARSEABLE'
  | 'NO_EVIDENCE_ENTRY'
  | 'NO_ENTRY_IN_FORCE'
  | 'AMBIGUOUS_CURRENT_ENTRIES'
  | 'CURRENT_SERIES_MATCHES_STORED';

export type QuoteSecurityIdDecision =
  | {
      readonly kind: 'UNCHANGED';
      readonly reason: QuoteSecurityIdUnchangedReason;
      /** The stored D114 identity verbatim (string | null exactly as supplied). */
      readonly securityId: string | null;
    }
  | {
      readonly kind: 'TRANSITIONED';
      readonly reason: 'CURRENT_SERIES_DIFFERS';
      /** `ISIN:<isin>:<evidence series>` — the exact identity the request must carry. */
      readonly securityId: string;
      readonly storedSeries: string;
      readonly currentSeries: string;
    };

export interface LoadCurrentListingEvidenceOptions {
  /** The read's evaluation instant (ISO 8601). Effectiveness and staleness are decided on it. */
  readonly asOf: string;
  /** Overrides the data-domain root; otherwise `IIPS_DATA_DIR`, otherwise `<cwd>/.iips-data`. */
  readonly dataRoot?: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

const ISO_CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ISO_EXCHANGE_VALUES = Object.freeze(['NSE', 'BSE'] as const);

/** `<dataRoot>/investment/identity`, dataRoot = explicit > IIPS_DATA_DIR > `<cwd>/.iips-data`. */
export function resolveCurrentListingEvidenceDir(
  dataRoot?: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const configured = env[CURRENT_LISTING_EVIDENCE_DATA_DIR_ENV];
  const root =
    dataRoot ??
    (typeof configured === 'string' && configured.trim().length > 0 ? configured : resolve(process.cwd(), '.iips-data'));
  return join(resolve(root), ...CURRENT_LISTING_EVIDENCE_SUBDIR);
}

/** The documented evidence path. The file name is not configurable. */
export function resolveCurrentListingEvidencePath(
  dataRoot?: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return join(resolveCurrentListingEvidenceDir(dataRoot, env), CURRENT_LISTING_EVIDENCE_FILE_NAME);
}

function issue(code: CurrentListingEvidenceIssueCode, subject: string, detail: string): CurrentListingEvidenceIssue {
  return Object.freeze({ code, subject, detail });
}

function instantMs(value: unknown): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function calendarDateOf(instantMsValue: number): string {
  return new Date(instantMsValue).toISOString().slice(0, 10);
}

function validCalendarDate(value: string): boolean {
  if (!ISO_CALENDAR_DATE_PATTERN.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(ms) && calendarDateOf(ms) === value;
}

/**
 * Load the evidence-backed current-listing input from its documented path.
 *
 * ABSENT and USABLE are returned; every defect in an existing file yields UNUSABLE with
 * the defect's codes. The defaults are never substituted for a defective file: a bad
 * evidence document must not become a different identity decision.
 */
export function loadCurrentListingEvidence(
  options: LoadCurrentListingEvidenceOptions,
): CurrentListingEvidenceLoad {
  const path = resolveCurrentListingEvidencePath(options.dataRoot, options.env ?? process.env);

  const asOfMs = instantMs(options.asOf);
  if (asOfMs === null) {
    return Object.freeze({
      state: 'UNUSABLE' as const,
      path,
      issues: Object.freeze([issue('AS_OF_INVALID', 'FILE', 'asOf is not a parseable ISO 8601 instant.')]),
    });
  }

  if (!existsSync(path)) {
    return Object.freeze({ state: 'ABSENT' as const, path });
  }

  const fatal: CurrentListingEvidenceIssue[] = [];
  const fail = (code: CurrentListingEvidenceIssueCode, subject: string, detail: string): CurrentListingEvidenceLoad => {
    fatal.push(issue(code, subject, detail));
    return Object.freeze({ state: 'UNUSABLE' as const, path, issues: Object.freeze([...fatal]) });
  };

  let text: string;
  try {
    if (!statSync(path).isFile()) {
      return fail('NOT_A_FILE', 'FILE', 'the evidence path exists but is not a regular file.');
    }
    text = readFileSync(path, 'utf8');
  } catch {
    return fail('UNREADABLE', 'FILE', 'the evidence file could not be read.');
  }
  if (text.trim().length === 0) {
    return fail('EMPTY', 'FILE', 'the evidence file is empty; an empty document is not evidence.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail('NOT_JSON', 'FILE', 'the evidence file is not valid JSON.');
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return fail('NOT_AN_OBJECT', 'FILE', 'the evidence file must be a JSON object.');
  }
  const doc = parsed as Record<string, unknown>;

  if (doc.schema !== CURRENT_LISTING_EVIDENCE_SCHEMA) {
    return fail('SCHEMA_UNSUPPORTED', 'FILE', `schema must be ${CURRENT_LISTING_EVIDENCE_SCHEMA}.`);
  }

  const retrievedAtMs = instantMs(doc.retrievedAt);
  if (retrievedAtMs === null) {
    const code = doc.retrievedAt === undefined ? 'RETRIEVED_AT_MISSING' : 'RETRIEVED_AT_INVALID';
    return fail(code, 'FILE', 'retrievedAt is required and must be a parseable ISO 8601 instant.');
  }
  if (retrievedAtMs > asOfMs) {
    return fail('RETRIEVED_AT_IN_FUTURE', 'FILE', 'retrievedAt is later than the read instant; the retrieval cannot be attested.');
  }

  const validUntilMs = instantMs(doc.validUntil);
  if (validUntilMs === null) {
    const code = doc.validUntil === undefined ? 'VALID_UNTIL_MISSING' : 'VALID_UNTIL_INVALID';
    return fail(code, 'FILE', 'validUntil is required and must be a parseable ISO 8601 instant.');
  }
  if (validUntilMs <= retrievedAtMs) {
    return fail('VALID_WINDOW_INVERTED', 'FILE', 'validUntil must be later than retrievedAt.');
  }
  if (asOfMs > validUntilMs) {
    return fail('EVIDENCE_STALE', 'FILE', 'the read instant is past validUntil; the evidence is no longer attested as current.');
  }

  if (!Array.isArray(doc.entries)) {
    return fail('ENTRIES_INVALID', 'FILE', 'entries must be an array.');
  }

  const entries: CurrentListingEvidenceEntry[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < doc.entries.length; index += 1) {
    const subject = `entry:${index}`;
    const raw = doc.entries[index];
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      return fail('ENTRY_INVALID', subject, 'each entry must be a JSON object.');
    }
    const entry = raw as Record<string, unknown>;

    const isin = entry.isin;
    if (typeof isin !== 'string' || !isValidIsin(isin)) {
      return fail('ENTRY_ISIN_INVALID', subject, 'isin must be a valid 12-character Indian ISIN.');
    }
    const exchange = entry.exchange;
    if (typeof exchange !== 'string' || !(ISO_EXCHANGE_VALUES as readonly string[]).includes(exchange)) {
      return fail('ENTRY_EXCHANGE_INVALID', subject, 'exchange must be NSE or BSE.');
    }
    const series = entry.series;
    if (typeof series !== 'string' || !isListingSeriesForExchange(exchange, series)) {
      return fail('ENTRY_SERIES_INVALID', subject, 'series is not a listing series published for this exchange.');
    }
    const effectiveFrom = entry.effectiveFrom;
    if (typeof effectiveFrom !== 'string' || !validCalendarDate(effectiveFrom)) {
      return fail('ENTRY_EFFECTIVE_FROM_INVALID', subject, 'effectiveFrom must be a valid YYYY-MM-DD calendar date.');
    }
    const effectiveToRaw = entry.effectiveTo;
    let effectiveTo: string | null;
    if (effectiveToRaw === null || effectiveToRaw === undefined) {
      effectiveTo = null;
    } else if (typeof effectiveToRaw === 'string' && validCalendarDate(effectiveToRaw)) {
      effectiveTo = effectiveToRaw;
    } else {
      return fail('ENTRY_EFFECTIVE_TO_INVALID', subject, 'effectiveTo must be a YYYY-MM-DD calendar date or null.');
    }
    if (effectiveTo !== null && effectiveTo < effectiveFrom) {
      return fail('ENTRY_WINDOW_INVERTED', subject, 'effectiveTo must not be earlier than effectiveFrom.');
    }

    const fingerprint = `${isin}|${exchange}|${series}|${effectiveFrom}|${effectiveTo ?? ''}`;
    if (seen.has(fingerprint)) {
      return fail('DUPLICATE_ENTRY', subject, 'an identical entry already exists; duplicates are a file defect, not two claims.');
    }
    seen.add(fingerprint);

    entries.push(Object.freeze({ isin: isin.toUpperCase(), exchange: exchange as 'NSE' | 'BSE', series, effectiveFrom, effectiveTo }));
  }

  return Object.freeze({
    state: 'USABLE' as const,
    path,
    retrievedAt: typeof doc.retrievedAt === 'string' ? doc.retrievedAt : '',
    validUntil: typeof doc.validUntil === 'string' ? doc.validUntil : '',
    asOfDate: calendarDateOf(asOfMs),
    entries: Object.freeze(entries),
  });
}

export interface SelectQuoteSecurityIdParams {
  /** The stored D114 identity of the holding, exactly as the revision holds it. */
  readonly storedSecurityId: string | null;
  /** The resolved exchange segment for this holding; never defaulted by this function. */
  readonly exchangeSegment: 'NSE_EQ' | 'BSE_EQ' | null | undefined;
  readonly evidence: CurrentListingEvidenceLoad;
}

function unchanged(reason: QuoteSecurityIdUnchangedReason, securityId: string | null): QuoteSecurityIdDecision {
  return Object.freeze({ kind: 'UNCHANGED' as const, reason, securityId });
}

/**
 * Decide the exact D114 identity the quote request carries for one holding.
 *
 * A transition fires only when the evidence is USABLE and names exactly one in-force
 * series for this holding's own (ISIN, exchange) that differs from the stored series.
 * Every other state — absent, unusable, unresolved segment, unparseable stored identity,
 * no entry, nothing in force, ambiguity — returns the stored identity untouched.
 */
export function selectQuoteSecurityId(params: SelectQuoteSecurityIdParams): QuoteSecurityIdDecision {
  const stored = typeof params.storedSecurityId === 'string' ? params.storedSecurityId : null;

  if (params.evidence.state === 'ABSENT') return unchanged('EVIDENCE_ABSENT', stored);
  if (params.evidence.state === 'UNUSABLE') return unchanged('EVIDENCE_UNUSABLE', stored);

  // Bound after the narrowing so the USABLE shape survives inside the closures below
  // (a property path would revert to the full union inside a callback).
  const evidence = params.evidence;

  const segment = params.exchangeSegment;
  if (segment !== 'NSE_EQ' && segment !== 'BSE_EQ') return unchanged('SEGMENT_UNRESOLVED', stored);
  if (stored === null) return unchanged('STORED_IDENTITY_UNPARSEABLE', stored);

  const match = D114_SECURITY_ID_PATTERN.exec(stored);
  if (match === null) return unchanged('STORED_IDENTITY_UNPARSEABLE', stored);
  const storedIsin = match[1]!.toUpperCase();
  const storedSeries = match[2]!;
  const exchange = segment === 'NSE_EQ' ? 'NSE' : 'BSE';

  const forHolding = evidence.entries.filter(
    (entry) => entry.isin === storedIsin && entry.exchange === exchange,
  );
  if (forHolding.length === 0) return unchanged('NO_EVIDENCE_ENTRY', stored);

  const inForce = forHolding.filter(
    (entry) => entry.effectiveFrom <= evidence.asOfDate && (entry.effectiveTo === null || evidence.asOfDate <= entry.effectiveTo),
  );
  if (inForce.length === 0) return unchanged('NO_ENTRY_IN_FORCE', stored);

  const distinctSeries = [...new Set(inForce.map((entry) => entry.series))];
  if (distinctSeries.length > 1) return unchanged('AMBIGUOUS_CURRENT_ENTRIES', stored);

  const currentSeries = distinctSeries[0]!;
  if (currentSeries === storedSeries) return unchanged('CURRENT_SERIES_MATCHES_STORED', stored);

  return Object.freeze({
    kind: 'TRANSITIONED' as const,
    reason: 'CURRENT_SERIES_DIFFERS' as const,
    securityId: `ISIN:${storedIsin}:${currentSeries}`,
    storedSeries,
    currentSeries,
  });
}
