/**
 * W16 — host-runner evidence projection (pure, deterministic, no I/O beyond hashing supplied paths).
 *
 * Implements the corrections identified by the W16 host-run investigation:
 *
 *   1. W09 cycle projection reads the NESTED detail envelope (`{ portfolio: { provenanceDigest,
 *      revision, holdings[], totalHoldingsCount, lastUpdated } }`) — never a top-level digest.
 *      Identical valid cycle digests classify UNCHANGED; missing/invalid (absent, empty or
 *      whitespace) digests on either side remain INCOMPARABLE (classifyPair contract,
 *      precedence steps 3/4). Digest VALUES are never exposed on the returned inputs — only
 *      presence booleans and equality.
 *   2. W06 freshness observations unwrap the IRR route envelope `{ data: <view> }` (a bare
 *      freshness view or `{ query: <view> }` is tolerated for older captures; an `{ error: ... }`
 *      envelope stays an error). The producer's recorded verdict, asOf, producer-recorded age
 *      and governed threshold are preserved VERBATIM as `recorded`. Read-time status is
 *      evaluated INDEPENDENTLY: it is computed only from VALIDATED timestamp evidence
 *      (timestampEvidence === 'VALID' and a parseable, non-future `asOf`) compared with
 *      `thresholdSeconds` at the W16 evaluation time. Anything less keeps readTimeStatus
 *      UNKNOWN — never fresh by default, never silently stale either.
 *   3. Attribution: every selected source input is recorded with its resolved path, SHA-256
 *      hash, byte count and the originating execution package/id inferred from the
 *      `snapshot-to-live/<seq-workstream>/<executionId>/...` layout (null when out of layout —
 *      never fabricated). The runner's own source hash and the calling PowerShell version are
 *      recorded by the runner/caller pair.
 *
 * This module never mutates producer artifacts, never opens a socket, and never invents a
 * provenance fact: absent values stay null and are reported, not defaulted.
 */
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';

import {
  assessStaleness,
  classifyPair,
  mapCaptureRefToEnvelope,
  type W16PairAssessment,
  type W16ProvenanceEnvelope,
  type W16StalenessAssessment,
} from './provenanceEnvelope';
import type { CapturedRevisionRef } from '../../market-data/dhanRevisionCoverage';

function isPlainObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function nonNegativeFiniteNumber(value: unknown): number | null {
  const n = finiteNumber(value);
  if (n === null || n < 0) return null;
  return n;
}

/* ----------------------------------------------------------- W09 cycles */

export interface W09CycleProjection {
  readonly envelope: W16ProvenanceEnvelope;
  readonly revision: number | null;
  readonly digestPresent: boolean;
  readonly holdingsCount: number | null;
  readonly portfolioId: string | null;
  readonly lastUpdated: string | null;
}

function cyclePortfolio(cycleJson: unknown): Record<string, unknown> | null {
  if (!isPlainObjectRecord(cycleJson)) return null;
  return isPlainObjectRecord(cycleJson['portfolio']) ? cycleJson['portfolio'] : null;
}

/**
 * Projects one W09 read-cycle `detail.json` body (the nested `{ portfolio: {...} }` envelope)
 * into a capture-ref envelope. The cycle's own `portfolio.lastUpdated` (when present) is the
 * envelope createdAt — the exact capture's capturedAt is never reused as if it were the cycle's.
 */
export function projectW09Cycle(
  cycleJson: unknown,
  opts: { readonly portfolioId: string },
): W09CycleProjection {
  const portfolio = cyclePortfolio(cycleJson);
  const revisionRaw = portfolio === null ? null : portfolio['revision'];
  const revision = typeof revisionRaw === 'number' && Number.isInteger(revisionRaw) ? revisionRaw : null;
  const digestRaw = portfolio === null ? null : portfolio['provenanceDigest'];
  const digest = typeof digestRaw === 'string' && digestRaw.trim() !== '' ? digestRaw.trim() : null;
  const holdingsRaw = portfolio === null ? null : portfolio['holdings'];
  const holdingsCount = Array.isArray(holdingsRaw) ? holdingsRaw.length : null;
  const lastUpdated = portfolio === null ? null : nonEmptyString(portfolio['lastUpdated']);
  const cyclePortfolioId = portfolio === null ? null : nonEmptyString(portfolio['portfolioId']);

  const ref: CapturedRevisionRef = {
    portfolioId: opts.portfolioId,
    // mapCaptureRefToEnvelope expects number; NaN keeps revision null in the envelope
    // (Number.isInteger(NaN) === false) instead of fabricating one.
    revision: revision ?? Number.NaN,
    provenanceDigest: digest ?? '',
    capturedAt: lastUpdated ?? '',
  };
  return {
    envelope: mapCaptureRefToEnvelope(ref),
    revision,
    digestPresent: digest !== null,
    holdingsCount,
    portfolioId: cyclePortfolioId,
    lastUpdated,
  };
}

export interface W09PairInputs {
  readonly digestAPresent: boolean;
  readonly digestBPresent: boolean;
  readonly contentDigestsEqual: boolean;
  readonly positionDelta: number | undefined;
  readonly revisionA: number | null;
  readonly revisionB: number | null;
  readonly holdingsA: number | null;
  readonly holdingsB: number | null;
  readonly portfolioIdsConsistent: boolean;
  readonly createdAtBasis: string;
}

export interface W09CapturePair {
  readonly pair: string;
  readonly assessment: W16PairAssessment;
  /** Comparison facts only — never digest values. */
  readonly inputs: W09PairInputs;
}

/**
 * Builds the W09 cycle A vs cycle B pair assessment from the two nested detail envelopes.
 * Identical valid digests -> UNCHANGED (content-identical non-write). A missing/invalid digest
 * on either side -> INCOMPARABLE. Different portfolioIds on the two cycles are INCOMPARABLE,
 * never compared.
 */
export function buildW09CapturePair(
  cycleAJson: unknown,
  cycleBJson: unknown,
  opts: { readonly portfolioId: string },
): W09CapturePair {
  const a = projectW09Cycle(cycleAJson, opts);
  const b = projectW09Cycle(cycleBJson, opts);
  const portfolioIdsConsistent =
    a.portfolioId === null || b.portfolioId === null || a.portfolioId === b.portfolioId;
  const digestA = a.envelope.digest;
  const digestB = b.envelope.digest;
  const contentDigestsEqual =
    portfolioIdsConsistent && digestA !== null && digestB !== null && digestA === digestB;
  const positionDelta =
    a.holdingsCount !== null && b.holdingsCount !== null
      ? Math.abs(a.holdingsCount - b.holdingsCount)
      : undefined;
  const assessment: W16PairAssessment = !portfolioIdsConsistent
    ? {
        classification: 'INCOMPARABLE',
        reasons: ['cycle A and cycle B read different portfolioIds'],
        delta: 'UNKNOWN',
      }
    : classifyPair(a.envelope, b.envelope, {
        contentDigestsEqual,
        ...(positionDelta === undefined ? {} : { positionDelta }),
      });
  return {
    pair: 'W09 capture cycle A vs cycle B',
    assessment,
    inputs: {
      digestAPresent: a.digestPresent,
      digestBPresent: b.digestPresent,
      contentDigestsEqual,
      positionDelta,
      revisionA: a.revision,
      revisionB: b.revision,
      holdingsA: a.holdingsCount,
      holdingsB: b.holdingsCount,
      portfolioIdsConsistent,
      createdAtBasis:
        a.lastUpdated !== null && b.lastUpdated !== null
          ? 'portfolio.lastUpdated'
          : 'portfolio.lastUpdated absent on at least one cycle',
    },
  };
}

/* -------------------------------------------------- W06 freshness reads */

export interface W06FreshnessRecorded {
  /** Producer verdict, echoed verbatim. Null when absent/non-string. Never rewritten. */
  readonly verdict: string | null;
  readonly asOf: string | null;
  readonly receivedAt: string | null;
  readonly evaluatedAt: string | null;
  readonly observationEvaluatedAt: string | null;
  /** Producer-recorded age, verbatim. NOT used for the read-time determination. */
  readonly ageSeconds: number | null;
  /** Producer-governed threshold in seconds; finite and >= 0 required (else null). */
  readonly thresholdSeconds: number | null;
  /** IPD timestamp-evidence classification, verbatim (VALID | MISSING | INVALID | NOT_AVAILABLE | ...). */
  readonly timestampEvidence: string | null;
  readonly cacheState: string | null;
  readonly domain: string | null;
  readonly eligibleForUse: boolean | null;
}

export type W06FreshnessRead =
  | { readonly kind: 'ok'; readonly recorded: W06FreshnessRecorded }
  | { readonly kind: 'error'; readonly code: string | null; readonly message: string | null }
  | { readonly kind: 'missing'; readonly message: string }
  | { readonly kind: 'malformed'; readonly message: string };

function projectFreshnessRecorded(view: Record<string, unknown>): W06FreshnessRecorded {
  return {
    verdict: nonEmptyString(view['verdict']),
    asOf: nonEmptyString(view['asOf']),
    receivedAt: nonEmptyString(view['receivedAt']),
    evaluatedAt: nonEmptyString(view['evaluatedAt']),
    observationEvaluatedAt: nonEmptyString(view['observationEvaluatedAt']),
    ageSeconds: finiteNumber(view['ageSeconds']),
    thresholdSeconds: nonNegativeFiniteNumber(view['thresholdSeconds']),
    timestampEvidence: nonEmptyString(view['timestampEvidence']),
    cacheState: nonEmptyString(view['cacheState']),
    domain: nonEmptyString(view['domain']),
    eligibleForUse: typeof view['eligibleForUse'] === 'boolean' ? view['eligibleForUse'] : null,
  };
}

/**
 * Unwraps a captured `freshness-response.json` body. The IRR freshness route serves
 * `{ data: <view> }`; older/bare captures (`{ verdict, ... }` or `{ query: { verdict, ... } }`)
 * are tolerated. An `{ error: { code, message } }` body stays an error. The recorded producer
 * verdict is preserved verbatim — it is never upgraded or rewritten here.
 */
export function unwrapW06FreshnessResponse(body: unknown): W06FreshnessRead {
  if (!isPlainObjectRecord(body)) {
    return { kind: 'malformed', message: 'freshness response body is not a JSON object' };
  }
  if (Object.prototype.hasOwnProperty.call(body, 'error')) {
    const errorValue = body['error'];
    if (isPlainObjectRecord(errorValue)) {
      return { kind: 'error', code: nonEmptyString(errorValue['code']), message: nonEmptyString(errorValue['message']) };
    }
    if (typeof errorValue === 'string') {
      return { kind: 'error', code: nonEmptyString(errorValue), message: null };
    }
    return { kind: 'error', code: null, message: null };
  }
  let view: Record<string, unknown> | null = null;
  if (Object.prototype.hasOwnProperty.call(body, 'data')) {
    const data = body['data'];
    if (data === null || data === undefined) {
      return { kind: 'missing', message: 'freshness response carries "data": null' };
    }
    if (!isPlainObjectRecord(data)) {
      return { kind: 'malformed', message: 'freshness response "data" is not an object' };
    }
    view = data;
  }
  if (view === null && typeof body['verdict'] === 'string') {
    view = body;
  }
  if (view === null && isPlainObjectRecord(body['query']) && typeof body['query']['verdict'] === 'string') {
    view = body['query'];
  }
  if (view === null) {
    return { kind: 'missing', message: 'freshness response has no freshness view (no "data", bare "verdict" or "query")' };
  }
  return { kind: 'ok', recorded: projectFreshnessRecorded(view) };
}

export interface W06ReadTimeEvaluation {
  readonly assessment: W16StalenessAssessment;
  readonly readTime: {
    readonly evaluationTimeUtc: string;
    readonly basis: string;
    readonly validatedTimestamp: string | null;
    readonly ageSecondsAtRead: number | null;
    /** Machine-readable reason the read-time status stayed UNKNOWN (null when computed). */
    readonly insufficientEvidenceReason: string | null;
  };
}

/**
 * Computes the W16 read-time staleness status INDEPENDENTLY of the recorded producer verdict.
 * The read-time age is `evaluationTime - asOf` and is computed ONLY when the timestamp evidence
 * is VALID, the `asOf` parses to a finite time not in the future relative to the evaluation
 * time, and the governed threshold is a finite number >= 0. Anything less yields readTimeStatus
 * UNKNOWN (never fresh by default). The producer's recorded verdict is passed verbatim into the
 * assessment and is never overwritten by the read-time result.
 */
export function assessFreshnessAtReadTime(
  recorded: W06FreshnessRecorded,
  evaluationTime: Date,
): W06ReadTimeEvaluation {
  const reasons: string[] = [];
  const evalMs = evaluationTime.getTime();
  const evaluationTimeUtc = Number.isFinite(evalMs) ? evaluationTime.toISOString() : 'invalid-evaluation-time';
  const asOfMs = recorded.asOf !== null ? Date.parse(recorded.asOf) : Number.NaN;
  const asOfUsable = Number.isFinite(asOfMs);

  if (recorded.timestampEvidence !== 'VALID') reasons.push('TIMESTAMP_EVIDENCE_NOT_VALID');
  if (!Number.isFinite(evalMs)) reasons.push('EVALUATION_TIME_INVALID');
  if (!asOfUsable) reasons.push('AS_OF_MISSING_OR_UNPARSEABLE');
  const rawAge = Number.isFinite(evalMs) && asOfUsable ? (evalMs - asOfMs) / 1000 : null;
  if (rawAge !== null && rawAge < 0) reasons.push('AS_OF_IN_THE_FUTURE');
  if (recorded.thresholdSeconds === null) reasons.push('THRESHOLD_MISSING_OR_INVALID');

  const ageSecondsAtRead = reasons.length === 0 ? rawAge : null;
  const assessment = assessStaleness({
    recordedVerdict: recorded.verdict,
    ageSeconds: ageSecondsAtRead,
    thresholdSeconds: recorded.thresholdSeconds,
  });
  return {
    assessment,
    readTime: {
      evaluationTimeUtc,
      basis:
        ageSecondsAtRead !== null
          ? 'W16 evaluation time minus producer asOf (timestampEvidence=VALID), compared against thresholdSeconds'
          : 'insufficient validated timestamp evidence - read-time status stays UNKNOWN',
      validatedTimestamp: ageSecondsAtRead !== null ? recorded.asOf : null,
      ageSecondsAtRead,
      insufficientEvidenceReason: ageSecondsAtRead !== null ? null : reasons.join('+'),
    },
  };
}

/** Everything the W16 runner records for one captured freshness observation. */
export interface W06StalenessEntry {
  readonly kind: 'ok' | 'error' | 'missing' | 'malformed' | 'unreadable';
  readonly recorded: W06FreshnessRecorded | null;
  readonly readTime: W06ReadTimeEvaluation['readTime'] | null;
  readonly assessment: W16StalenessAssessment;
  readonly error: { readonly code: string | null; readonly message: string | null } | null;
}

/**
 * Evaluates one parsed freshness-response body at the W16 evaluation time. A non-ok read (error
 * envelope, missing/malformed data, or unreadable JSON — the latter signalled by passing the
 * parse failure as `parseError`) yields an assessment with recordedVerdict null and readTimeStatus
 * UNKNOWN (never STALE, never LIVE).
 */
export function assessW06FreshnessObservation(
  body: unknown,
  evaluationTime: Date,
  parseError?: string,
): W06StalenessEntry {
  if (parseError !== undefined) {
    return {
      kind: 'unreadable',
      recorded: null,
      readTime: null,
      assessment: assessStaleness({ recordedVerdict: null, ageSeconds: null, thresholdSeconds: null }),
      error: { code: 'UNREADABLE_FRESHNESS_JSON', message: parseError },
    };
  }
  const read = unwrapW06FreshnessResponse(body);
  if (read.kind !== 'ok') {
    const error =
      read.kind === 'error'
        ? { code: read.code, message: read.message }
        : { code: read.kind === 'missing' ? 'MISSING_FRESHNESS_DATA' : 'MALFORMED_FRESHNESS_RESPONSE', message: read.message };
    return {
      kind: read.kind,
      recorded: null,
      readTime: null,
      assessment: assessStaleness({ recordedVerdict: null, ageSeconds: null, thresholdSeconds: null }),
      error,
    };
  }
  const evaluation = assessFreshnessAtReadTime(read.recorded, evaluationTime);
  return {
    kind: 'ok',
    recorded: read.recorded,
    readTime: evaluation.readTime,
    assessment: evaluation.assessment,
    error: null,
  };
}

/* ---------------------------------------------------------- attribution */

export interface W16InputAttribution {
  readonly role: string;
  readonly path: string;
  readonly sha256: string | null;
  readonly bytes: number | null;
  readonly exists: boolean;
  /** Absolute package directory inferred from the snapshot-to-live layout (null when out of layout). */
  readonly executionPackage: string | null;
  /** Execution id segment of the package (null when out of layout). Never fabricated. */
  readonly executionId: string | null;
}

/**
 * Infers the owning execution package from an evidence path laid out as
 * `.../snapshot-to-live/<seq-workstream>/<executionId>/<file...>`. Returns nulls when the
 * path does not follow the layout (a file directly in the package, or outside it).
 */
export function inferExecutionPackage(filePath: string): {
  readonly packageDir: string | null;
  readonly executionId: string | null;
} {
  const normalized = filePath.replace(/\\/g, '/');
  const match = /(?:^|\/)snapshot-to-live\/([^/]+)\/([^/]+)\//.exec(normalized);
  if (match === null) return { packageDir: null, executionId: null };
  const end = match.index + match[0].length - 1; // drop the trailing slash
  return { packageDir: normalized.slice(0, end), executionId: match[2] ?? null };
}

/** SHA-256 + byte size of a regular file; null when missing/unreadable/not a file. */
export function hashFileSha256(filePath: string): { readonly sha256: string; readonly bytes: number } | null {
  try {
    const stat = statSync(filePath);
    if (!stat.isFile()) return null;
    const content = readFileSync(filePath);
    return { sha256: createHash('sha256').update(content).digest('hex'), bytes: stat.size };
  } catch {
    return null;
  }
}

/** Attribution entry for one selected source input. Absent/unreadable files are recorded, never fabricated. */
export function inputAttribution(role: string, filePath: string): W16InputAttribution {
  const hash = hashFileSha256(filePath);
  const pkg = inferExecutionPackage(filePath);
  return {
    role,
    path: filePath,
    sha256: hash === null ? null : hash.sha256,
    bytes: hash === null ? null : hash.bytes,
    exists: hash !== null,
    executionPackage: pkg.packageDir,
    executionId: pkg.executionId,
  };
}
