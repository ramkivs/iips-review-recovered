/**
 * NSE series transition — the evidence-backed current-listing input, the fail-closed
 * request-identity decision it drives, and the dispatch-time enforcement that keeps the
 * decision true for the whole read (IRR engineering handoff; hardened per PR #848 review).
 *
 * WHY THIS EXISTS
 *   The P04 identity export treats NSE universe records as EQ by construction and withholds
 *   an ISIN whose P7 vendor master records any other series (`P7_NSE_SERIES_CONFLICT` — an
 *   intentional refusal that is NOT removed here to make a position value). A broker-declared
 *   series variant is likewise not evidence that a series is currently tradeable. So when an
 *   ISIN's current NSE listing moves (for example EQ → BE), neither existing input can speak
 *   for it — and a stored `ISIN:<isin>:EQ` identity then requests an instrument the provider
 *   no longer answers with (`INSTRUMENT_NOT_IN_RESPONSE`). This module is the missing input:
 *   an owner-filed, evidence-backed statement of the current listing, and the rules that turn
 *   it into the EXACT identity the quote request carries — or withhold the request entirely.
 *
 * FILE (owner-local data domain; never committed, never echoed to a screen):
 *   <dataRoot>/investment/identity/current-listing-evidence.json
 *   dataRoot precedence: explicit > IIPS_DATA_DIR > <cwd>/.iips-data — the same convention
 *   as the identity directory and the limits policy. The file name is fixed.
 *
 * EVIDENCE CONTRACT (owner-local and auditable)
 *   Every claim carries, in addition to the (ISIN, exchange, series, effective window):
 *     - `evidenceRef`   — the owner's reference to the RETAINED authoritative exchange
 *                         material the claim is read from (kept private; never leaves the
 *                         file, never appears in a response, issue or export), and
 *     - `evidenceDigest`— the sha256 of that retained material, so the owner can tie the
 *                         claim to the exact bytes they retained and re-check it.
 *   `retrievedAt`/`validUntil` bound the filing's freshness; the response discloses the
 *   sha256 of the FILE bytes (`digest`) so a decision is bound to a specific version of
 *   the control. The Dhan master, a P7 row or a declared series alone is NEVER exchange
 *   confirmation and is never a substitute for the retained material. To update: retrieve
 *   fresh exchange material, retain it, recompute the digest, rewrite the claim and its
 *   window, and re-file before `validUntil` lapses.
 *
 * OUTCOMES — four, and they are not interchangeable:
 *   ABSENT     no file → the optional feature has never been configured: no transition, no
 *              withholding, every stored identity requested exactly as before.
 *   USABLE     the file parses, is in force at `asOf`, and every entry is structurally
 *              valid → per-holding decisions may transition or withhold.
 *   STALE      the file parses but `asOf` is past `validUntil`: the entries are still known,
 *              so every IDENTITY THE FILE COVERES is WITHHELD (the old side must not be
 *              dispatched again behind an expired control); identities the file never
 *              spoke for continue unchanged.
 *   UNUSABLE   a structural defect (malformed, empty, unreadable, bad entry) makes the
 *              covered scope unidentifiable → EXPLICIT POLICY: every identity with a
 *              resolved segment is WITHHELD for this read. A defective control never
 *              degrades into no control. The read still serves; rows stay visible and
 *              unvalued with a safe reason in the response's `evidence` disclosure.
 *
 * SELECTION RULE (`selectQuoteSecurityId`) — a transition fires ONLY on affirmative,
 * in-force evidence for the holding's own (ISIN, exchange); a WITHHOLD fires whenever the
 * file governs that identity but cannot attest a single current series:
 *   - Zero entries for the identity → unchanged (`governed: false`, no constraint).
 *   - No window in force at the read date → WITHHELD `NO_ENTRY_IN_FORCE`.
 *   - Two or more distinct series in force → WITHHELD `AMBIGUOUS_CURRENT_ENTRIES`
 *     (every side of a conflict is withheld; no side is chosen).
 *   - Exactly one series in force: equal to the stored series → unchanged (governed);
 *     different → TRANSITIONED to `ISIN:<isin>:<evidence series>` (governed).
 *   - The transition changes only the REQUEST identity. The stored holding, its stored
 *     facts, its identity fields and every old observation remain exactly what the
 *     revision holds: nothing is rewritten, substituted or silently modified, and no
 *     venue is ever swapped for another.
 *   - Effective windows are exchange-local calendar dates: NSE and BSE both publish in
 *     Asia/Kolkata (UTC+05:30, no DST), so the read instant is converted to that date
 *     before any window is compared.
 *
 * DISPATCH-TIME ENFORCEMENT (`withEvidenceDispatchPolicy`)
 *   The route decides once per read, but dispatches are sequential and can outlive the
 *   instant the decision was made. The wrapper re-checks the evidence snapshot with a
 *   fresh clock at THREE points, because the admissibility rule is: evidence must hold
 *   when the observation is ADMITTED for valuation — not merely when it was requested.
 *   1. Before every quote dispatch (pre-dispatch): expired / date-flipped / build-time
 *      WITHHOLD → refused with a fixed plain phrase, `dispatched:false, notAttempted:true`,
 *      no boundary call, no freshness read, no valuation.
 *   2. After the quote reader returns (post-quote): a clock that crossed `validUntil` or
 *      flipped the exchange-local date discards the observation — `dispatched:true,
 *      notAttempted:false`, and the identity is marked so the engine's freshness read is
 *      SKIPPED (no pointless local read; the already-dispatched quote is never mislabelled
 *      as not attempted).
 *   3. After freshness returns, before valuation (final admission): the same re-check
 *      discards an observation whose evidence expired during the freshness read — the
 *      row lands NOT_VALUED with the refusal code and `ATTEMPTED_AND_ERROR` execution
 *      (the request really happened), and diagnostics record that the freshness read
 *      really happened (`freshnessRead: true`).
 *   ABSENT and identities the file does not govern are never constrained at any stage.
 *   A scope without a dispatch record fails closed at every stage.
 *
 * SCOPE: valuation quote requests only. This module is imported by the valuation route;
 * company-assessment (W-33) and every other surface are untouched by construction.
 */
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { isValidIsin, isListingSeriesForExchange } from '../../../iips-platform/src/investment/contracts/ids';
import { D114_SECURITY_ID_PATTERN } from '../market-data/dhanCanonicalIdentity';
import { identityKeyOf, type ValuationReaders } from './portfolioValuationReaders';

export const CURRENT_LISTING_EVIDENCE_SCHEMA = 'iips.investment.current-listing-evidence/v1' as const;
export const CURRENT_LISTING_EVIDENCE_DATA_DIR_ENV = 'IIPS_DATA_DIR' as const;
export const CURRENT_LISTING_EVIDENCE_SUBDIR = Object.freeze(['investment', 'identity'] as const);
export const CURRENT_LISTING_EVIDENCE_FILE_NAME = 'current-listing-evidence.json' as const;
/**
 * The durable enablement marker, established next to the evidence file the first time a
 * regular evidence file is seen. Its EXISTENCE — not the evidence file's — says the
 * control has been configured: once it exists, a missing, unreadable, dangling or
 * inaccessible evidence file is UNUSABLE (fail closed), never the never-configured ABSENT
 * path. Establishment is NOT best-effort: a marker that cannot be written makes the load
 * UNUSABLE with `EVIDENCE_MARKER_WRITE_FAILED` (observable), so a controlled transition is
 * never authorized on an unproven enablement — there is no window in which a transition
 * could later masquerade as never-configured. A marker path occupied by a symlink or any
 * other non-regular file is refused WITHOUT writing through it (writeFileSync follows
 * links; the target must never be clobbered). Presence checks are error-aware (lstat):
 * access errors and dangling links fail closed, and only a genuine ENOENT with no marker
 * is ABSENT. Returning to never-configured requires the owner to delete BOTH files
 * (documented disable); normal rollback is rewriting the evidence back to EQ and leaves
 * the marker in place. The marker travels with its data domain — a data-root change must
 * carry both files (the marker does not attest the chosen root; that is a separate,
 * owner-controlled domain-selection decision).
 */
export const CURRENT_LISTING_EVIDENCE_MARKER_NAME = 'current-listing-evidence.enabled' as const;

/** NSE and BSE both publish listing dates in Asia/Kolkata (UTC+05:30, no DST). */
const EXCHANGE_LOCAL_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const EVIDENCE_DIGEST_PATTERN = /^[0-9a-f]{64}$/i;
const MAX_EVIDENCE_REF_LENGTH = 240;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
/**
 * Validity policy: an attestation may span at most 90 days from retrieval. A window that
 * long cannot be re-checked against fresh exchange material, so a longer `validUntil` is a
 * filing defect (UNUSABLE), not a standing authorization. The cap is a filing-horizon
 * POLICY, not proof that the material is current for that long — individual notices may
 * have shorter relevance, and re-filing against fresher material remains the owner's
 * procedure (see the evidence contract above).
 */
const MAX_ATTESTATION_SPAN_MS = 90 * 24 * 60 * 60 * 1000;

/** One evidence-backed current-listing claim, bound to the retained exchange material. */
export interface CurrentListingEvidenceEntry {
  readonly isin: string;
  readonly exchange: 'NSE' | 'BSE';
  readonly series: string;
  /** First exchange-local calendar date (YYYY-MM-DD) the listing is in force. Required. */
  readonly effectiveFrom: string;
  /** Last exchange-local calendar date in force, or null for an open-ended claim. */
  readonly effectiveTo: string | null;
  /** Owner reference to the retained authoritative material. Private to the file. */
  readonly evidenceRef: string;
  /** sha256 of that retained material (64 hex chars, lowercase). */
  readonly evidenceDigest: string;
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
  | 'VALID_WINDOW_EXCESSIVE'
  | 'EVIDENCE_FILE_MISSING'
  | 'EVIDENCE_LINK_DANGLING'
  | 'EVIDENCE_ACCESS_ERROR'
  | 'EVIDENCE_MARKER_WRITE_FAILED'
  | 'EVIDENCE_STALE'
  | 'ENTRIES_INVALID'
  | 'ENTRY_INVALID'
  | 'ENTRY_ISIN_INVALID'
  | 'ENTRY_EXCHANGE_INVALID'
  | 'ENTRY_SERIES_INVALID'
  | 'ENTRY_EFFECTIVE_FROM_INVALID'
  | 'ENTRY_EFFECTIVE_TO_INVALID'
  | 'ENTRY_WINDOW_INVERTED'
  | 'ENTRY_EVIDENCE_REF_INVALID'
  | 'ENTRY_EVIDENCE_DIGEST_INVALID'
  | 'DUPLICATE_ENTRY';

export interface CurrentListingEvidenceIssue {
  readonly code: CurrentListingEvidenceIssueCode;
  /** `FILE`, or `entry:<n>` — never the file's own text and never a private path. */
  readonly subject: string;
  /** A fixed phrase. Raw file content is never echoed. */
  readonly detail: string;
}

interface EvidenceFileFields {
  readonly path: string;
  /** sha256 of the file bytes — binds any decision to one version of the control. */
  readonly digest: string;
  readonly retrievedAt: string;
  readonly validUntil: string;
  readonly asOfDate: string;
}

export type CurrentListingEvidenceLoad =
  | { readonly state: 'ABSENT'; readonly path: string }
  | ({ readonly state: 'USABLE'; readonly entries: readonly CurrentListingEvidenceEntry[] } & EvidenceFileFields)
  | ({
      readonly state: 'STALE';
      readonly entries: readonly CurrentListingEvidenceEntry[];
      readonly issues: readonly CurrentListingEvidenceIssue[];
    } & EvidenceFileFields)
  | {
      readonly state: 'UNUSABLE';
      readonly path: string;
      readonly digest: string | null;
      readonly issues: readonly CurrentListingEvidenceIssue[];
    };

export type QuoteSecurityIdUnchangedReason =
  | 'EVIDENCE_ABSENT'
  | 'NO_EVIDENCE_ENTRY'
  | 'CURRENT_SERIES_MATCHES_STORED'
  | 'SEGMENT_UNRESOLVED'
  | 'STORED_IDENTITY_UNPARSEABLE';

export type QuoteSecurityIdWithheldReason =
  | 'EVIDENCE_UNUSABLE'
  | 'EVIDENCE_STALE'
  | 'AMBIGUOUS_CURRENT_ENTRIES'
  | 'NO_ENTRY_IN_FORCE';

export type QuoteSecurityIdDecision =
  | {
      readonly kind: 'TRANSITIONED';
      readonly reason: 'CURRENT_SERIES_DIFFERS';
      /** `ISIN:<isin>:<evidence series>` — the exact identity the request must carry. */
      readonly securityId: string;
      readonly storedSeries: string;
      readonly currentSeries: string;
      /** True when the evidence file governs this (ISIN, exchange) — dispatch is constrained. */
      readonly governed: true;
    }
  | {
      readonly kind: 'UNCHANGED';
      readonly reason: QuoteSecurityIdUnchangedReason;
      /** The stored D114 identity verbatim (string | null exactly as supplied). */
      readonly securityId: string | null;
      readonly governed: boolean;
    }
  | {
      readonly kind: 'WITHHELD';
      readonly reason: QuoteSecurityIdWithheldReason;
      /** The stored identity, for display only — no request carries it. */
      readonly securityId: string | null;
      readonly governed: true;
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

/** The durable enablement marker's path — same fixed directory, fixed name, never configurable. */
export function resolveCurrentListingEvidenceMarkerPath(
  dataRoot?: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return join(resolveCurrentListingEvidenceDir(dataRoot, env), CURRENT_LISTING_EVIDENCE_MARKER_NAME);
}

function issue(code: CurrentListingEvidenceIssueCode, subject: string, detail: string): CurrentListingEvidenceIssue {
  return Object.freeze({ code, subject, detail });
}

function instantMs(value: unknown): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** The exchange-local (Asia/Kolkata) calendar date of an instant — NSE and BSE listing dates. */
export function exchangeLocalDate(ms: number): string {
  return new Date(ms + EXCHANGE_LOCAL_OFFSET_MS).toISOString().slice(0, 10);
}

function validCalendarDate(value: string): boolean {
  if (!ISO_CALENDAR_DATE_PATTERN.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

type EvidencePathProbe =
  | { readonly kind: 'PRESENT' }
  | { readonly kind: 'NON_FILE' }
  | { readonly kind: 'ABSENT' }
  | { readonly kind: 'DANGLING' }
  | { readonly kind: 'ERROR' };

/**
 * Error-aware presence probe (lstat, no silent symlink following): ABSENT only for a
 * genuine ENOENT/ENOTDIR; ERROR for anything that cannot be told apart from absence
 * (EACCES, EPERM, invalid arguments) so access failures fail closed, never ABSENT.
 */
function probeEvidencePath(path: string): EvidencePathProbe {
  let stats;
  try {
    stats = lstatSync(path);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === 'ENOENT' || code === 'ENOTDIR' ? { kind: 'ABSENT' } : { kind: 'ERROR' };
  }
  if (stats.isSymbolicLink()) {
    try {
      statSync(path); // follow once: a resolvable link is PRESENT, a dead one is DANGLING
      return { kind: 'PRESENT' };
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      return code === 'ENOENT' ? { kind: 'DANGLING' } : { kind: 'ERROR' };
    }
  }
  return stats.isFile() ? { kind: 'PRESENT' } : { kind: 'NON_FILE' };
}

type MarkerProbe = 'PRESENT' | 'ABSENT' | 'NON_FILE' | 'ERROR';

/** The marker's presence is the durable enablement state; only a regular file counts. */
function probeMarker(path: string): MarkerProbe {
  try {
    const stats = lstatSync(path);
    return stats.isFile() ? 'PRESENT' : 'NON_FILE';
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === 'ENOENT' || code === 'ENOTDIR' ? 'ABSENT' : 'ERROR';
  }
}

/**
 * Load the evidence-backed current-listing input from its documented path.
 *
 * ABSENT, USABLE and STALE are returned with the entries they know; every structural
 * defect in an existing file yields UNUSABLE with the defect's codes. The defaults are
 * never substituted for a defective file: a bad evidence document must not become a
 * different identity decision.
 */
export function loadCurrentListingEvidence(options: LoadCurrentListingEvidenceOptions): CurrentListingEvidenceLoad {
  const path = resolveCurrentListingEvidencePath(options.dataRoot, options.env ?? process.env);
  const markerPath = resolveCurrentListingEvidenceMarkerPath(options.dataRoot, options.env ?? process.env);

  const asOfMs = instantMs(options.asOf);
  if (asOfMs === null) {
    return Object.freeze({
      state: 'UNUSABLE' as const,
      path,
      digest: null,
      issues: Object.freeze([issue('AS_OF_INVALID', 'FILE', 'asOf is not a parseable ISO 8601 instant.')]),
    });
  }

  // Error-aware probes: "cannot tell" (access errors, dangling links) must never be
  // collapsed into "not there" — only a genuine ENOENT with no enablement marker may
  // take the never-configured path.
  const evidenceProbe = probeEvidencePath(path);
  const marker = probeMarker(markerPath);
  const unusableWith = (code: CurrentListingEvidenceIssueCode, subject: string, detail: string): CurrentListingEvidenceLoad =>
    Object.freeze({ state: 'UNUSABLE' as const, path, digest: null, issues: Object.freeze([issue(code, subject, detail)]) });

  if (evidenceProbe.kind === 'ERROR' || marker === 'ERROR') {
    return unusableWith(
      'EVIDENCE_ACCESS_ERROR',
      evidenceProbe.kind === 'ERROR' ? 'FILE' : 'MARKER',
      'the control path could not be accessed; access errors are never treated as absence, so the identity was withheld.',
    );
  }
  if (evidenceProbe.kind === 'DANGLING') {
    return unusableWith(
      'EVIDENCE_LINK_DANGLING',
      'FILE',
      'the evidence path is a symlink whose target does not exist; a configured-looking path is never treated as never-configured.',
    );
  }
  if (evidenceProbe.kind === 'NON_FILE') {
    return unusableWith('NOT_A_FILE', 'FILE', 'the evidence path exists but is not a regular file.');
  }
  if (evidenceProbe.kind === 'ABSENT') {
    // Once the control has ever been enabled — or anything non-ENOENT sits at the marker
    // path — a missing evidence file is a defect to withhold on, never ABSENT.
    if (marker === 'PRESENT' || marker === 'NON_FILE') {
      return unusableWith(
        'EVIDENCE_FILE_MISSING',
        'FILE',
        'the current-listing control is enabled but its evidence file is missing; the identity was withheld rather than dispatched without evidence.',
      );
    }
    return Object.freeze({ state: 'ABSENT' as const, path });
  }

  // evidenceProbe.kind === 'PRESENT': the durable enablement state must be successfully
  // established BEFORE this read may authorize anything. A marker that cannot be written
  // is observable and fail-closed — a transition is never authorized on an unproven
  // enablement, so a later deletion can never silently revert to the stored identity.
  if (marker !== 'PRESENT') {
    if (marker === 'NON_FILE') {
      // Never write through a symlink or into any other non-regular file: writeFileSync
      // follows links, so an occupied marker path could clobber an arbitrary target (or
      // block on a FIFO). Refuse safely instead — no write is attempted.
      return unusableWith(
        'EVIDENCE_MARKER_WRITE_FAILED',
        'MARKER',
        'the enablement marker path is occupied by a non-regular file; nothing was written through it, so this read did not authorize the current-listing control.',
      );
    }
    try {
      mkdirSync(resolveCurrentListingEvidenceDir(options.dataRoot, options.env ?? process.env), { recursive: true });
      writeFileSync(
        markerPath,
        `${JSON.stringify({ schema: 'iips.investment.current-listing-evidence-marker/v1', enabledAt: options.asOf })}\n`,
        'utf8',
      );
    } catch {
      return unusableWith(
        'EVIDENCE_MARKER_WRITE_FAILED',
        'MARKER',
        'the enablement marker could not be written, so this read did not authorize the current-listing control; check the data directory permissions.',
      );
    }
  }

  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      return unusableWith(
        'EVIDENCE_FILE_MISSING',
        'FILE',
        'the current-listing control is enabled but its evidence file is missing; the identity was withheld rather than dispatched without evidence.',
      );
    }
    if (code === 'EACCES' || code === 'EPERM') {
      return unusableWith(
        'EVIDENCE_ACCESS_ERROR',
        'FILE',
        'the control path could not be accessed; access errors are never treated as absence, so the identity was withheld.',
      );
    }
    return unusableWith('UNREADABLE', 'FILE', 'the evidence file could not be read.');
  }

  const digest = createHash('sha256').update(text).digest('hex');
  const unusable = (first: CurrentListingEvidenceIssue): CurrentListingEvidenceLoad =>
    Object.freeze({ state: 'UNUSABLE' as const, path, digest, issues: Object.freeze([first]) });

  if (text.trim().length === 0) {
    return unusable(issue('EMPTY', 'FILE', 'the evidence file is empty; an empty document is not evidence.'));
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return unusable(issue('NOT_JSON', 'FILE', 'the evidence file is not valid JSON.'));
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return unusable(issue('NOT_AN_OBJECT', 'FILE', 'the evidence file must be a JSON object.'));
  }
  const doc = parsed as Record<string, unknown>;

  if (doc.schema !== CURRENT_LISTING_EVIDENCE_SCHEMA) {
    return unusable(issue('SCHEMA_UNSUPPORTED', 'FILE', `schema must be ${CURRENT_LISTING_EVIDENCE_SCHEMA}.`));
  }

  const retrievedAtMs = instantMs(doc.retrievedAt);
  if (retrievedAtMs === null) {
    const code = doc.retrievedAt === undefined ? 'RETRIEVED_AT_MISSING' : 'RETRIEVED_AT_INVALID';
    return unusable(issue(code, 'FILE', 'retrievedAt is required and must be a parseable ISO 8601 instant.'));
  }
  if (retrievedAtMs > asOfMs) {
    return unusable(
      issue('RETRIEVED_AT_IN_FUTURE', 'FILE', 'retrievedAt is later than the read instant; the retrieval cannot be attested.'),
    );
  }

  const validUntilMs = instantMs(doc.validUntil);
  if (validUntilMs === null) {
    const code = doc.validUntil === undefined ? 'VALID_UNTIL_MISSING' : 'VALID_UNTIL_INVALID';
    return unusable(issue(code, 'FILE', 'validUntil is required and must be a parseable ISO 8601 instant.'));
  }
  if (validUntilMs <= retrievedAtMs) {
    return unusable(issue('VALID_WINDOW_INVERTED', 'FILE', 'validUntil must be later than retrievedAt.'));
  }
  if (validUntilMs - retrievedAtMs > MAX_ATTESTATION_SPAN_MS) {
    return unusable(
      issue('VALID_WINDOW_EXCESSIVE', 'FILE', 'validUntil spans more than 90 days after retrievedAt; re-file against fresher exchange material.'),
    );
  }

  if (!Array.isArray(doc.entries)) {
    return unusable(issue('ENTRIES_INVALID', 'FILE', 'entries must be an array.'));
  }

  const entries: CurrentListingEvidenceEntry[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < doc.entries.length; index += 1) {
    const subject = `entry:${index}`;
    const raw = doc.entries[index];
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      return unusable(issue('ENTRY_INVALID', subject, 'each entry must be a JSON object.'));
    }
    const entry = raw as Record<string, unknown>;

    const isin = entry.isin;
    if (typeof isin !== 'string' || !isValidIsin(isin)) {
      return unusable(issue('ENTRY_ISIN_INVALID', subject, 'isin must be a valid 12-character Indian ISIN.'));
    }
    const exchange = entry.exchange;
    if (typeof exchange !== 'string' || !(ISO_EXCHANGE_VALUES as readonly string[]).includes(exchange)) {
      return unusable(issue('ENTRY_EXCHANGE_INVALID', subject, 'exchange must be NSE or BSE.'));
    }
    const series = entry.series;
    if (typeof series !== 'string' || !isListingSeriesForExchange(exchange, series)) {
      return unusable(issue('ENTRY_SERIES_INVALID', subject, 'series is not a listing series published for this exchange.'));
    }
    const effectiveFrom = entry.effectiveFrom;
    if (typeof effectiveFrom !== 'string' || !validCalendarDate(effectiveFrom)) {
      return unusable(issue('ENTRY_EFFECTIVE_FROM_INVALID', subject, 'effectiveFrom must be a valid YYYY-MM-DD calendar date.'));
    }
    const effectiveToRaw = entry.effectiveTo;
    let effectiveTo: string | null;
    if (effectiveToRaw === null || effectiveToRaw === undefined) {
      effectiveTo = null;
    } else if (typeof effectiveToRaw === 'string' && validCalendarDate(effectiveToRaw)) {
      effectiveTo = effectiveToRaw;
    } else {
      return unusable(issue('ENTRY_EFFECTIVE_TO_INVALID', subject, 'effectiveTo must be a YYYY-MM-DD calendar date or null.'));
    }
    if (effectiveTo !== null && effectiveTo < effectiveFrom) {
      return unusable(issue('ENTRY_WINDOW_INVERTED', subject, 'effectiveTo must not be earlier than effectiveFrom.'));
    }

    const evidenceRef = entry.evidenceRef;
    if (
      typeof evidenceRef !== 'string' ||
      evidenceRef.trim().length === 0 ||
      evidenceRef.length > MAX_EVIDENCE_REF_LENGTH ||
      CONTROL_CHARACTERS.test(evidenceRef)
    ) {
      return unusable(
        issue('ENTRY_EVIDENCE_REF_INVALID', subject, 'evidenceRef must be a non-empty reference of at most 240 characters without control characters.'),
      );
    }
    const evidenceDigest = entry.evidenceDigest;
    if (typeof evidenceDigest !== 'string' || !EVIDENCE_DIGEST_PATTERN.test(evidenceDigest)) {
      return unusable(issue('ENTRY_EVIDENCE_DIGEST_INVALID', subject, 'evidenceDigest must be the 64-character sha256 hex digest of the retained material.'));
    }

    const fingerprint = `${isin}|${exchange}|${series}|${effectiveFrom}|${effectiveTo ?? ''}`;
    if (seen.has(fingerprint)) {
      return unusable(issue('DUPLICATE_ENTRY', subject, 'an identical entry already exists; duplicates are a file defect, not two claims.'));
    }
    seen.add(fingerprint);

    entries.push(
      Object.freeze({
        isin: isin.toUpperCase(),
        exchange: exchange as 'NSE' | 'BSE',
        series,
        effectiveFrom,
        effectiveTo,
        evidenceRef,
        evidenceDigest: evidenceDigest.toLowerCase(),
      }),
    );
  }

  const fileFields = Object.freeze({
    path,
    digest,
    retrievedAt: typeof doc.retrievedAt === 'string' ? doc.retrievedAt : '',
    validUntil: typeof doc.validUntil === 'string' ? doc.validUntil : '',
    asOfDate: exchangeLocalDate(asOfMs),
  });

  if (asOfMs > validUntilMs) {
    // STALE, but the entries are known: every identity this file covers is withheld.
    return Object.freeze({
      state: 'STALE' as const,
      ...fileFields,
      entries: Object.freeze(entries),
      issues: Object.freeze([
        issue('EVIDENCE_STALE', 'FILE', 'the read instant is past validUntil; the evidence is no longer attested as current.'),
      ]),
    });
  }

  return Object.freeze({ state: 'USABLE' as const, ...fileFields, entries: Object.freeze(entries) });
}

export interface SelectQuoteSecurityIdParams {
  /** The stored D114 identity of the holding, exactly as the revision holds it. */
  readonly storedSecurityId: string | null;
  /** The resolved exchange segment for this holding; never defaulted by this function. */
  readonly exchangeSegment: 'NSE_EQ' | 'BSE_EQ' | null | undefined;
  readonly evidence: CurrentListingEvidenceLoad;
}

function unchanged(reason: QuoteSecurityIdUnchangedReason, securityId: string | null, governed: boolean): QuoteSecurityIdDecision {
  return Object.freeze({ kind: 'UNCHANGED' as const, reason, securityId, governed });
}


function withheld(reason: QuoteSecurityIdWithheldReason, securityId: string | null): QuoteSecurityIdDecision {
  return Object.freeze({ kind: 'WITHHELD' as const, reason, securityId, governed: true as const });
}

/**
 * Decide what the quote request for one holding may carry.
 *
 * TRANSITIONED → the evidence series, verbatim. WITHHELD → nothing may be dispatched for
 * a governed identity that cannot attest a single current series. UNCHANGED → the stored
 * identity, constrained by dispatch-time enforcement only when `governed` is true.
 */
export function selectQuoteSecurityId(params: SelectQuoteSecurityIdParams): QuoteSecurityIdDecision {
  const stored = typeof params.storedSecurityId === 'string' ? params.storedSecurityId : null;
  const evidence = params.evidence;

  if (evidence.state === 'ABSENT') return unchanged('EVIDENCE_ABSENT', stored, false);

  const segment = params.exchangeSegment;
  if (segment !== 'NSE_EQ' && segment !== 'BSE_EQ') return unchanged('SEGMENT_UNRESOLVED', stored, false);
  if (stored === null) return unchanged('STORED_IDENTITY_UNPARSEABLE', stored, false);

  const match = D114_SECURITY_ID_PATTERN.exec(stored);
  if (match === null) return unchanged('STORED_IDENTITY_UNPARSEABLE', stored, false);
  const storedIsin = match[1]!.toUpperCase();
  const storedSeries = match[2]!;
  const exchange = segment === 'NSE_EQ' ? 'NSE' : 'BSE';

  if (evidence.state === 'UNUSABLE') {
    // Structural defect: the covered scope is unidentifiable, so the explicit policy is
    // to withhold every otherwise-dispatchable identity rather than degrade to no control.
    return withheld('EVIDENCE_UNUSABLE', stored);
  }

  const forHolding = evidence.entries.filter((entry) => entry.isin === storedIsin && entry.exchange === exchange);
  if (forHolding.length === 0) return unchanged('NO_EVIDENCE_ENTRY', stored, false);
  if (evidence.state === 'STALE') return withheld('EVIDENCE_STALE', stored);

  // USABLE and governed from here on: bound before the closures below (a property path
  // would revert to the full union inside a callback).
  const asOfDate = evidence.asOfDate;
  const inForce = forHolding.filter(
    (entry) => entry.effectiveFrom <= asOfDate && (entry.effectiveTo === null || asOfDate <= entry.effectiveTo),
  );
  if (inForce.length === 0) return withheld('NO_ENTRY_IN_FORCE', stored);

  const distinctSeries = [...new Set(inForce.map((entry) => entry.series))];
  if (distinctSeries.length > 1) return withheld('AMBIGUOUS_CURRENT_ENTRIES', stored);

  const currentSeries = distinctSeries[0]!;
  if (currentSeries === storedSeries) return unchanged('CURRENT_SERIES_MATCHES_STORED', stored, true);

  return Object.freeze({
    kind: 'TRANSITIONED' as const,
    reason: 'CURRENT_SERIES_DIFFERS' as const,
    securityId: `ISIN:${storedIsin}:${currentSeries}`,
    storedSeries,
    currentSeries,
    governed: true as const,
  });
}

/* ------------------------------------------------------------------ dispatch-time enforcement */

/** Everything the guard needs to re-decide one identity at dispatch time. */
export interface EvidenceDispatchRecord {
  readonly decision: QuoteSecurityIdDecision;
  readonly evidence: CurrentListingEvidenceLoad;
  readonly storedSecurityId: string | null;
  readonly exchangeSegment: 'NSE_EQ' | 'BSE_EQ' | null;
  /**
   * Every row ordinal that resolves to this exact dispatch identity (duplicate holdings
   * share one record), so a refusal is disclosed truthfully against each of them.
   */
  readonly ordinals: readonly number[];
  /**
   * Two rows reached this record with DIFFERENT decisions (they would dispatch the same
   * identity but disagree about why). Conservative handling: refuse both.
   */
  readonly conflict?: true;
}

export type EvidenceRefusalCode =
  | 'EVIDENCE_UNUSABLE'
  | 'EVIDENCE_STALE'
  | 'EVIDENCE_AMBIGUOUS'
  | 'EVIDENCE_NOT_IN_FORCE'
  | 'EVIDENCE_EXPIRED'
  | 'EVIDENCE_CHANGED'
  | 'EVIDENCE_RECORD_MISSING'
  | 'EVIDENCE_RECORD_CONFLICT';

/** Fixed plain phrases — the only text a refusal ever carries. */
export const EVIDENCE_REFUSAL_TEXT: Readonly<Record<EvidenceRefusalCode, string>> = Object.freeze(
  Object.assign(Object.create(null), {
    EVIDENCE_UNUSABLE: 'The current-listing evidence is defective; the identity was withheld rather than guessed.',
    EVIDENCE_STALE: 'The current-listing evidence is past its attested validity; the identity was withheld.',
    EVIDENCE_AMBIGUOUS: 'Conflicting current-listing evidence covers this identity; both sides were withheld.',
    EVIDENCE_NOT_IN_FORCE: 'The current-listing evidence has no claim in force for this identity; the request was withheld.',
    EVIDENCE_EXPIRED: 'The current-listing evidence expired during this read; the request was withheld.',
    EVIDENCE_CHANGED: 'The current-listing decision changed during this read; the request was withheld.',
    EVIDENCE_RECORD_MISSING: 'The current-listing dispatch record is missing; the request was withheld.',
    EVIDENCE_RECORD_CONFLICT: 'Duplicate holdings disagree about the current-listing decision; the request was withheld.',
  }) as Record<EvidenceRefusalCode, string>,
);

function refusalCodeFor(reason: QuoteSecurityIdWithheldReason): EvidenceRefusalCode {
  switch (reason) {
    case 'EVIDENCE_UNUSABLE':
      return 'EVIDENCE_UNUSABLE';
    case 'EVIDENCE_STALE':
      return 'EVIDENCE_STALE';
    case 'AMBIGUOUS_CURRENT_ENTRIES':
      return 'EVIDENCE_AMBIGUOUS';
    case 'NO_ENTRY_IN_FORCE':
      return 'EVIDENCE_NOT_IN_FORCE';
  }
}

/**
 * Re-decide one identity against a fresh clock, at the moment it would be dispatched.
 *
 * `allow: true` means the build-time decision still holds for this instant; otherwise the
 * refusal code names why nothing may be sent. ABSENT evidence and identities the file does
 * not govern are never constrained (backward compatibility for an unconfigured feature).
 */
export function evaluateEvidenceDispatch(params: {
  readonly record: EvidenceDispatchRecord;
  readonly nowMs: number;
}): { readonly allow: true } | { readonly allow: false; readonly code: EvidenceRefusalCode } {
  const { record, nowMs } = params;
  const evidence = record.evidence;

  if (evidence.state === 'ABSENT') return { allow: true };
  // Duplicate rows that disagree about the decision for one identity: refuse both, always.
  if (record.conflict === true) return { allow: false, code: 'EVIDENCE_RECORD_CONFLICT' };
  if (evidence.state === 'UNUSABLE') return { allow: false, code: 'EVIDENCE_UNUSABLE' };
  if (record.decision.kind === 'WITHHELD') return { allow: false, code: refusalCodeFor(record.decision.reason) };
  if (!record.decision.governed) return { allow: true };

  // Governed and currently allowed: the decision must survive until this very dispatch.
  const validUntilMs = instantMs(evidence.validUntil);
  if (validUntilMs !== null && nowMs > validUntilMs) return { allow: false, code: 'EVIDENCE_EXPIRED' };

  const freshDate = exchangeLocalDate(nowMs);
  if (freshDate !== evidence.asOfDate) {
    const fresh = selectQuoteSecurityId({
      storedSecurityId: record.storedSecurityId,
      exchangeSegment: record.exchangeSegment,
      evidence: { ...evidence, asOfDate: freshDate },
    });
    if (fresh.kind === 'WITHHELD') return { allow: false, code: refusalCodeFor(fresh.reason) };
    if (fresh.securityId !== record.decision.securityId) return { allow: false, code: 'EVIDENCE_CHANGED' };
  }

  return { allow: true };
}

/**
 * Wrap the readers so NO quote request reaches the boundary without passing
 * `evaluateEvidenceDispatch` at that instant. Refusals are synthetic `notAttempted`
 * failures: no boundary call, no freshness read, recorded in diagnostics like any other
 * deliberate non-dispatch so the read counters and the row's boundary account stay true.
 */
export function withEvidenceDispatchPolicy(
  readers: ValuationReaders,
  records: ReadonlyMap<string, EvidenceDispatchRecord>,
  options: { readonly now?: () => Date } = {},
): ValuationReaders {
  const now = options.now ?? readers.readers.now ?? (() => new Date());
  interface RefusalRecord {
    readonly scope: { companyId: string; securityId: string; exchangeSegment: 'NSE_EQ' | 'BSE_EQ' };
    readonly code: EvidenceRefusalCode;
    /** false = never left the process; true = dispatched, then refused at admission. */
    readonly dispatched: boolean;
    /** Whether a freshness read actually happened for this identity (exact provenance). */
    readonly freshnessRead: boolean;
  }
  const preRefusals: RefusalRecord[] = [];
  const postRefusals: (RefusalRecord & { readonly key: string })[] = [];
  /** Quote-stage discards: the engine would still ask for freshness — it must not. */
  const quoteDiscarded = new Map<string, EvidenceRefusalCode>();

  const wrappedReadQuote: ValuationReaders['readers']['readQuote'] = async (scope) => {
    const segment = scope.exchangeSegment as 'NSE_EQ' | 'BSE_EQ';
    const key = identityKeyOf({ companyId: scope.companyId, securityId: scope.securityId, exchangeSegment: segment });
    const refusalScope = { companyId: scope.companyId, securityId: scope.securityId, exchangeSegment: segment };
    const record = records.get(key);
    // Fail closed: the route builds a record for every identity the engine can accept, so
    // a scope without one is an invariant breach — never a fall-through to the base reader.
    if (record === undefined) {
      preRefusals.push({ scope: refusalScope, code: 'EVIDENCE_RECORD_MISSING', dispatched: false, freshnessRead: false });
      return {
        ok: false,
        code: 'EVIDENCE_RECORD_MISSING',
        message: EVIDENCE_REFUSAL_TEXT.EVIDENCE_RECORD_MISSING,
        identityFailure: false,
        dispatched: false,
        notAttempted: true,
      };
    }
    const verdict = evaluateEvidenceDispatch({ record, nowMs: now().getTime() });
    if (!verdict.allow) {
      preRefusals.push({ scope: refusalScope, code: verdict.code, dispatched: false, freshnessRead: false });
      return {
        ok: false,
        code: verdict.code,
        message: EVIDENCE_REFUSAL_TEXT[verdict.code],
        identityFailure: false,
        dispatched: false,
        notAttempted: true,
      };
    }

    const outcome = await readers.readers.readQuote(scope);
    if (outcome.ok) {
      // Stage 1 of the admissibility rule: evidence must still hold when the quote is
      // ACCEPTED, not only when it was requested. A clock that crossed validUntil (or
      // flipped the exchange-local date) during the call discards the observation —
      // truthfully recorded as dispatched, then refused.
      const after = evaluateEvidenceDispatch({ record, nowMs: now().getTime() });
      if (!after.allow) {
        quoteDiscarded.set(key, after.code);
        postRefusals.push({ scope: refusalScope, code: after.code, dispatched: true, freshnessRead: false, key });
        return {
          ok: false,
          code: after.code,
          message: EVIDENCE_REFUSAL_TEXT[after.code],
          identityFailure: false,
          dispatched: true,
          notAttempted: false,
        };
      }
    }
    return outcome;
  };

  const wrappedReadFreshness: ValuationReaders['readers']['readFreshness'] = async (scope) => {
    const segment = scope.exchangeSegment as 'NSE_EQ' | 'BSE_EQ';
    const key = identityKeyOf({ companyId: scope.companyId, securityId: scope.securityId, exchangeSegment: segment });
    const refusalScope = { companyId: scope.companyId, securityId: scope.securityId, exchangeSegment: segment };
    const discardedCode = quoteDiscarded.get(key);
    if (discardedCode !== undefined) {
      // No quote can be used for this identity: the freshness read is skipped entirely —
      // without marking the already-dispatched quote as not attempted.
      return { ok: false, code: discardedCode, message: EVIDENCE_REFUSAL_TEXT[discardedCode] };
    }
    const record = records.get(key);
    if (record === undefined) {
      return { ok: false, code: 'EVIDENCE_RECORD_MISSING', message: EVIDENCE_REFUSAL_TEXT.EVIDENCE_RECORD_MISSING };
    }
    const outcome = await readers.readers.readFreshness(scope);
    if (outcome.ok) {
      // Stage 2 — the FINAL observation-admission point: freshness reads take time, and
      // the clock can cross validUntil (or flip the exchange-local date) during them.
      // Evidence must hold when the observation is ADMITTED for valuation.
      const after = evaluateEvidenceDispatch({ record, nowMs: now().getTime() });
      if (!after.allow) {
        postRefusals.push({ scope: refusalScope, code: after.code, dispatched: true, freshnessRead: true, key });
        return { ok: false, code: after.code, message: EVIDENCE_REFUSAL_TEXT[after.code] };
      }
    }
    return outcome;
  };

  return {
    readId: readers.readId,
    beginRead: (id) => readers.beginRead(id),
    entriesByIdentity: () => readers.entriesByIdentity(),
    readers: { ...readers.readers, readQuote: wrappedReadQuote, readFreshness: wrappedReadFreshness },
    diagnostics: () => {
      const base = readers.diagnostics();
      const discardedKeys = new Set(postRefusals.map((refusal) => refusal.key));
      const baseCalls =
        discardedKeys.size === 0
          ? base.calls
          : base.calls.filter(
              (call) =>
                !discardedKeys.has(
                  identityKeyOf({ companyId: call.companyId, securityId: call.securityId, exchangeSegment: call.exchangeSegment }),
                ),
            );
      const synthetic = [
        ...preRefusals.map((refusal) => ({
          ...refusal.scope,
          quoteOutcome: 'UNAVAILABLE' as const,
          failureCode: refusal.code as string,
          dispatched: false,
          notAttempted: true,
          freshnessRead: false,
        })),
        ...postRefusals.map((refusal) => ({
          ...refusal.scope,
          quoteOutcome: 'UNAVAILABLE' as const,
          failureCode: refusal.code as string,
          dispatched: true,
          notAttempted: false,
          freshnessRead: refusal.freshnessRead,
        })),
      ];
      if (synthetic.length === 0 && baseCalls === base.calls) return base;
      return {
        ...base,
        calls: [...baseCalls, ...synthetic],
        quoteDispatches: base.quoteDispatches,
      };
    },
  };
}

/* ------------------------------------------------------------------ response disclosure */

export interface EvidenceDisclosureIssue {
  readonly code: string;
  readonly subject: string;
  readonly detail: string;
}

export interface EvidenceDisclosureRow {
  readonly ordinal: number;
  /** The FINAL result: what actually happened to this row's request. */
  readonly decision: 'TRANSITIONED' | 'WITHHELD';
  readonly reason: string;
  readonly detail: string;
  /** The identity the request carried (transitioned) or the identity that was withheld. */
  readonly securityId: string | null;
  /**
   * Present ONLY when the build-time plan and the final result differ (a planned
   * transition was withheld at dispatch): the plan that was discarded, so the disclosure
   * never claims a request was used when it was not.
   */
  readonly planned?: {
    readonly decision: 'TRANSITIONED';
    readonly reason: string;
    readonly securityId: string;
  };
}

/** The safe, owner-appropriate control disclosure carried by the valuation response. */
export interface EvidenceDisclosure {
  readonly state: 'ABSENT' | 'USABLE' | 'STALE' | 'UNUSABLE';
  /** sha256 of the evidence file bytes; null only when ABSENT. Binds the decision to one version. */
  readonly digest: string | null;
  /** The read instant the decisions were made on. */
  readonly decidedAt: string;
  /** Codes and fixed phrases only — never a path, never file content, never a reference. */
  readonly issues: readonly EvidenceDisclosureIssue[];
  /** Only the rows that transitioned or were withheld; everything else is the default path. */
  readonly rows: readonly EvidenceDisclosureRow[];
}

/** Plain-language phrases for the disclosure. Fixed text only. */
const DISCLOSURE_REASON_TEXT: Readonly<Record<string, string>> = Object.freeze(
  Object.assign(Object.create(null), {
    CURRENT_SERIES_DIFFERS: 'in-force evidence names a different current series, so the request used the evidence series',
    EVIDENCE_UNUSABLE: 'the current-listing evidence file is defective, so the identity was withheld',
    EVIDENCE_STALE: 'the current-listing evidence is past its attested validity, so the identity was withheld',
    AMBIGUOUS_CURRENT_ENTRIES: 'conflicting current-listing evidence covers this identity, so both sides were withheld',
    NO_ENTRY_IN_FORCE: 'the current-listing evidence has no claim in force for this identity, so the request was withheld',
    EVIDENCE_AMBIGUOUS: 'conflicting current-listing evidence covers this identity, so both sides were withheld',
    EVIDENCE_NOT_IN_FORCE: 'the current-listing evidence has no claim in force for this identity, so the request was withheld',
    EVIDENCE_EXPIRED: 'the current-listing evidence expired during this read, so the request was withheld',
    EVIDENCE_CHANGED: 'the current-listing decision changed during this read, so the request was withheld',
    EVIDENCE_RECORD_MISSING: 'the current-listing dispatch record is missing, so the request was withheld',
    EVIDENCE_RECORD_CONFLICT: 'duplicate holdings disagree about the current-listing decision, so the request was withheld',
  }),
);

/**
 * Build the response disclosure. Deliberately copies NO path and NO evidence reference:
 * only state, file digest, decision time, issue codes and per-row decisions leave here.
 */
export function buildEvidenceDisclosure(params: {
  readonly evidence: CurrentListingEvidenceLoad;
  readonly decidedAt: string;
  readonly rows: readonly EvidenceDisclosureRow[];
}): EvidenceDisclosure {
  const { evidence, decidedAt, rows } = params;
  // Sorted by row ordinal so the disclosure reads in table order regardless of when a
  // dispatch-time refusal replaced or appended the row.
  const sorted = [...rows].sort((a, b) => a.ordinal - b.ordinal);
  if (evidence.state === 'ABSENT') {
    return Object.freeze({ state: 'ABSENT', digest: null, decidedAt, issues: Object.freeze([]), rows: Object.freeze(sorted) });
  }
  const issues: EvidenceDisclosureIssue[] =
    evidence.state === 'USABLE'
      ? []
      : evidence.issues.map((item) => Object.freeze({ code: item.code, subject: item.subject, detail: item.detail }));
  return Object.freeze({
    state: evidence.state,
    digest: evidence.digest,
    decidedAt,
    issues: Object.freeze(issues),
    rows: Object.freeze(sorted),
  });
}

/** The disclosure phrase for one row decision; a fixed fallback if a reason is ever added. */
export function evidenceDisclosureReasonText(reason: string): string {
  return DISCLOSURE_REASON_TEXT[reason] ?? 'the current-listing decision withheld this request';
}
