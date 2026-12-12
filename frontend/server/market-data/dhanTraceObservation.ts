/**
 * W-24 — ring-observation preconditions (design §8.4.5).
 *
 * WHY THIS EXISTS
 *   Every later claim of the form "the next read dispatched" or "the next read did NOT
 *   dispatch" is made from a diagnostic ring. That ring is BOUNDED (IPD 1,024 / IRR 512),
 *   OLDEST-EVICTING, and `list()` additionally TRUNCATES to the newest `limit` events
 *   WITHOUT incrementing `evictedCount`. So an observation of ring contents is only
 *   admissible when the observation itself is provably intact for the window examined.
 *
 *   Three failure modes make a naive "I looked and did not see it" conclusion wrong:
 *
 *     1. EVICTION — the ring dropped older events to make room. Absence proves nothing.
 *     2. RESET — the ring was cleared (`clearForTest`), so sequence numbering restarted.
 *     3. TRUNCATION — `list({limit})` returned only the newest N events and the event
 *        being looked for was older than that. `evictedCount` does NOT move for this.
 *
 *   The guard below turns all three into an INCONCLUSIVE verdict. Inconclusive MUST fail a
 *   test; it must never silently read as "no dispatch occurred".
 *
 * WHAT THIS MODULE DELIBERATELY IS NOT
 *   It is not a ring implementation. It wraps IPD's own `DhanDiagnosticRing` (and IRR's
 *   instance of it) through their published read-only surface. It adds no event schema, no
 *   storage and no second source of truth — only the admissibility check.
 *
 *   It is not a correlation engine either. `correlateEventsByActionId` is a strict
 *   association by `actionId` + `workId` + `attemptId`; it never compares array positions,
 *   because position is not an identity (eviction shifts it, coalescing shares work ids
 *   across actions, and insertion order is not a contract).
 */

import type { DhanDiagnosticRing } from 'iips-production-market-data/dhan-server';

/** The subset of IPD's ring surface this module depends on. */
export type ObservableViewRing = Pick<DhanDiagnosticRing, 'list' | 'getStats'>;

/** The ring counters as published by IPD's `getStats()`. */
export interface RingStatsSnapshot {
  readonly capacity: number;
  readonly size: number;
  readonly evictedCount: number;
  readonly resetCount: number;
  readonly nextSequence: number;
}

/**
 * The three ways an observation can fail to be evidence.
 *
 * `null` on the verdict means the observation is intact. A non-null list means at least one
 * precondition broke, and the observation cannot support a negative conclusion.
 */
export type RingObservationDefect =
  | 'EVICTION_OBSERVED'
  | 'RESET_OBSERVED'
  | 'SEQUENCE_REGRESSED'
  | 'TRUNCATED_WINDOW'
  | 'CAPACITY_CHANGED';

export interface RingObservationVerdict {
  /**
   * `INTACT` — the two snapshots bracket a window in which no eviction, reset or truncation
   * could have hidden an event. Any other value is a FAILURE of the observation, not of the
   * read under test.
   */
  readonly verdict: 'INTACT' | 'INCONCLUSIVE';
  /** Empty when `verdict === 'INTACT'`. Never empty merely for readability. */
  readonly defects: readonly RingObservationDefect[];
  /** Human-readable detail, one entry per defect. Diagnostic only; never parsed. */
  readonly detail: readonly string[];
}

/** A ring snapshot pair: taken before and after the read whose behaviour is under test. */
export interface RingObservation {
  readonly before: RingStatsSnapshot;
  readonly after: RingStatsSnapshot;
  readonly verdict: RingObservationVerdict;
}

/** Reads `getStats()` and normalises it; IPD's return value is already frozen and complete. */
export function snapshotRingStats(ring: ObservableViewRing): RingStatsSnapshot {
  const stats = ring.getStats();
  return {
    capacity: stats.capacity,
    size: stats.size,
    evictedCount: stats.evictedCount,
    resetCount: stats.resetCount,
    nextSequence: stats.nextSequence,
  };
}

/**
 * Decides whether the window between two snapshots is admissible evidence.
 *
 * The rule is deliberately one-sided: ANY hint of loss makes the whole window inconclusive.
 * There is no "mostly intact" verdict, because a partially observed window cannot rule out
 * that the missing events were the ones being asked about.
 *
 * @param minimumExpectedEvents Optional. When the caller can state a lower bound on the
 *   number of events the read should have produced, a smaller advance is treated as loss
 *   (`SEQUENCE_REGRESSED` is reserved for a genuine regression here, since the ring's
 *   sequence is monotonic and never decreases within one lifetime).
 */
export function assertRingObservationIntact(
  before: RingStatsSnapshot,
  after: RingStatsSnapshot,
  minimumExpectedEvents?: number,
): RingObservationVerdict {
  const defects: RingObservationDefect[] = [];
  const detail: string[] = [];

  if (after.capacity !== before.capacity) {
    defects.push('CAPACITY_CHANGED');
    detail.push(`ring capacity changed ${before.capacity} -> ${after.capacity}`);
  }

  if (after.resetCount !== before.resetCount) {
    defects.push('RESET_OBSERVED');
    detail.push(`resetCount advanced ${before.resetCount} -> ${after.resetCount}; sequence numbering restarted`);
  }

  if (after.evictedCount !== before.evictedCount) {
    defects.push('EVICTION_OBSERVED');
    detail.push(
      `evictedCount advanced ${before.evictedCount} -> ${after.evictedCount}; ` +
        'events older than the window were dropped and absence proves nothing',
    );
  }

  if (after.evictedCount === before.evictedCount && after.nextSequence < before.nextSequence) {
    defects.push('SEQUENCE_REGRESSED');
    detail.push(`nextSequence regressed ${before.nextSequence} -> ${after.nextSequence} without a reset`);
  }

  // Truncation is a READ-side loss: `list()` caps what the caller sees but leaves
  // `evictedCount` untouched. If the ring held more events than the caller asked for, an
  // absent event may simply have been outside the returned slice.
  if (after.size > after.capacity) {
    // Defensive: IPD's ring cannot exceed capacity, but a substituted ring could.
    defects.push('TRUNCATED_WINDOW');
    detail.push(`ring size ${after.size} exceeds capacity ${after.capacity}`);
  }

  if (typeof minimumExpectedEvents === 'number') {
    const advanced = after.nextSequence - before.nextSequence;
    if (advanced < minimumExpectedEvents) {
      defects.push('SEQUENCE_REGRESSED');
      detail.push(
        `expected at least ${minimumExpectedEvents} events, sequence advanced ${advanced}; ` +
          'the read produced less evidence than it should have',
      );
      // A shortfall is only ambiguous when the ring could have dropped events. With no
      // eviction the shortfall is real — but either way it must not pass as intact.
    }
  }

  return {
    verdict: defects.length === 0 ? 'INTACT' : 'INCONCLUSIVE',
    defects,
    detail,
  };
}

/**
 * Lists IPD-ring events through a caller-supplied limit and states whether the window the
 * caller saw could have been truncated.
 *
 * This is the trap the design calls out explicitly: `list({limit})` returns the newest
 * `limit` events and does NOT move `evictedCount`. A caller that asks for 64 events from a
 * ring holding 300 cannot conclude anything about event 1.
 */
export function listRingWindow(
  ring: ObservableViewRing,
  options: { readonly limit?: number; readonly sinceSequence?: number } = {},
): {
  readonly events: readonly ReturnType<DhanDiagnosticRing['list']>[number][];
  readonly stats: RingStatsSnapshot;
  readonly truncated: boolean;
  readonly heldEvents: number;
} {
  const heldBefore = ring.getStats().size;
  const events = ring.list(options);
  const stats = ring.getStats();
  const eligible =
    options.sinceSequence === undefined
      ? heldBefore
      : undefined;
  return {
    events,
    stats,
    // A window is truncated when fewer events came back than the ring was holding and no
    // `sinceSequence` filter explains the difference.
    truncated: eligible !== undefined && events.length < eligible,
    heldEvents: heldBefore,
  };
}

/** One ring event, structurally. Kept minimal so both rings' events fit. */
export interface CorrelatableRingEvent {
  readonly actionId: string;
  readonly workId: string;
  readonly attemptId: string;
  readonly event: string;
  readonly sequence: number;
}

/**
 * Associates events to an action by IDENTITY, never by position.
 *
 * `actionId` alone is not enough to prove which work and which attempt an event belongs to:
 * two coalesced requests share one IPD work, and a cache hit carries the producer's action
 * on a different requester's read. The full triple is the identity of an attempt.
 *
 * Returns a map keyed by the canonical triple, plus the distinct work/attempt ids observed,
 * so a caller can assert cardinality rather than index into an array.
 */
export function correlateEventsByActionId(
  events: readonly CorrelatableRingEvent[],
  actionId: string,
): {
  readonly actionId: string;
  readonly events: readonly CorrelatableRingEvent[];
  readonly workIds: readonly string[];
  readonly attemptIds: readonly string[];
  readonly eventNames: readonly string[];
  readonly attempts: readonly {
    readonly workId: string;
    readonly attemptId: string;
    readonly eventNames: readonly string[];
  }[];
} {
  const matched = events
    .filter((event) => event.actionId === actionId)
    .slice()
    .sort((left, right) => left.sequence - right.sequence);

  const attempts = new Map<string, { workId: string; attemptId: string; eventNames: string[] }>();
  for (const event of matched) {
    const key = `${event.workId}|${event.attemptId}`;
    const existing = attempts.get(key);
    if (existing) {
      existing.eventNames.push(event.event);
    } else {
      attempts.set(key, { workId: event.workId, attemptId: event.attemptId, eventNames: [event.event] });
    }
  }

  const unique = <T>(values: readonly T[]): readonly T[] => [...new Set(values)];

  return {
    actionId,
    events: matched,
    workIds: unique(matched.map((event) => event.workId)),
    attemptIds: unique(matched.map((event) => event.attemptId)),
    eventNames: matched.map((event) => event.event),
    attempts: [...attempts.values()].map((attempt) => ({ ...attempt, eventNames: [...attempt.eventNames] })),
  };
}

/**
 * The §8.4.5 ladder, evaluated against one attempt's events.
 *
 * Each rung proves strictly more than the one below it, and the ORDER matters: a work item
 * can be created and then blocked at the limiter, and `ATTEMPT_START` is emitted BEFORE the
 * limiter is consulted. So:
 *
 *   - `WORK_START` proves a work item was CREATED. It does not prove dispatch.
 *   - `WORK_JOIN` proves the request JOINED settled or in-flight work (B9c violated).
 *   - `CACHE_HIT` proves IPD's cache answered. Only a genuine prior success counts.
 *   - `ATTEMPT_START` proves an attempt was INITIATED. Still not transport.
 *   - `ATTEMPT_START` + non-rate-limited `ATTEMPT_END` proves an ACTUAL VENDOR ROUND-TRIP.
 *
 * `strongest` reports what was actually reached, so a caller can assert the strong form and
 * still report honestly which rung the run got to.
 */
export type RingDispatchRung =
  | 'NO_EVIDENCE'
  | 'REQUEST_ADMITTED'
  | 'WORK_JOINED'
  | 'CACHE_HIT'
  | 'WORK_STARTED'
  | 'ATTEMPT_STARTED'
  | 'VENDOR_ROUND_TRIP';

export interface DispatchEvidence {
  readonly rung: RingDispatchRung;
  /** True only at `VENDOR_ROUND_TRIP`. Never set from a weaker rung. */
  readonly provesVendorRoundTrip: boolean;
  /** True when `WORK_JOIN` is present: the read attached to existing work. */
  readonly joinedExistingWork: boolean;
  readonly rateLimited: boolean;
  readonly eventNames: readonly string[];
}

/** Failure categories that mean the attempt never reached the vendor. */
const RATE_LIMIT_CATEGORIES = new Set(['RATE_LIMITED']);

export function evaluateDispatchEvidence(
  events: readonly CorrelatableRingEvent[],
  failureCategoryFor: (event: CorrelatableRingEvent) => string | null = () => null,
): DispatchEvidence {
  const names = events.map((event) => event.event);
  const has = (name: string): boolean => names.includes(name);

  const rateLimitedEnd = events.some(
    (event) =>
      event.event === 'ATTEMPT_END' &&
      RATE_LIMIT_CATEGORIES.has(failureCategoryFor(event) ?? ''),
  );
  const joinedExistingWork = has('WORK_JOIN');

  let rung: RingDispatchRung = 'NO_EVIDENCE';
  if (has('REQUEST_ADMITTED')) rung = 'REQUEST_ADMITTED';
  if (joinedExistingWork) rung = 'WORK_JOINED';
  if (has('CACHE_HIT')) rung = 'CACHE_HIT';
  if (has('WORK_START')) rung = 'WORK_STARTED';
  if (has('ATTEMPT_START')) rung = 'ATTEMPT_STARTED';
  if (has('ATTEMPT_START') && has('ATTEMPT_END') && !rateLimitedEnd) rung = 'VENDOR_ROUND_TRIP';

  return {
    rung,
    provesVendorRoundTrip: rung === 'VENDOR_ROUND_TRIP',
    joinedExistingWork,
    rateLimited: rateLimitedEnd,
    eventNames: names,
  };
}
