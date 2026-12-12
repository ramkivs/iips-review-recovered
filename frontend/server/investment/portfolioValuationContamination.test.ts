/**
 * B9b / B9c — cross-batch contamination and post-failure recovery (design §8.4.4, §8.4.5).
 *
 * THE TWO CLAIMS
 *
 *   B9b  A batch-level failure must not contaminate the NEXT read. The comparison that
 *        proves this is NOT "failed batch vs clean batch" — that compares produces a
 *        difference by construction. It is:
 *
 *            the next read AFTER a failure   vs   the same read in a clean control run
 *
 *        Both harnesses are constructed independently and seeded identically, so any
 *        difference is contamination and nothing else.
 *
 *   B9c  Failure is not sticky. A refused read must not mark identities unavailable, must
 *        not cache a failure, and must not suppress the retry. The next read must DISPATCH.
 *
 * WHY `pendingCount === 0` IS NOT THE PROOF, AND IS STILL ASSERTED
 *
 *   `DhanRequestCoalescer.pendingCount` returns to 0 both when a promise SETTLES and when a
 *   fresh execution BEGINS. So it cannot distinguish "the next read joined settled work" from
 *   "the next read ran anew". It is asserted here for what it does prove — that no coalesced
 *   entry leaked and no work is stranded — and never as the dispatch evidence. That comes from
 *   the ring, after integrity is established by §8.4.5's preconditions.
 *
 * DETERMINISM
 *
 *   Every harness gets its own clock, its own RNG stream and its own id minter, each seeded
 *   the same way. Two harnesses therefore produce identical ids without sharing any mutable
 *   state, which is what makes the comparison meaningful: a shared minter would make the
 *   comparison trivially equal, and a shared clock would hide a timing-dependent difference.
 *
 * @vitest-environment node
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { DhanDiagnosticRing, DhanRequestCoalescer } from 'iips-production-market-data/dhan-server';

import { createInProcessValuationReaders } from './portfolioValuationReaders';
import { measurePositionValuation, type PositionValuationInput } from './positionValuation';
import {
  assertRingObservationIntact,
  correlateEventsByActionId,
  evaluateDispatchEvidence,
  snapshotRingStats,
  type CorrelatableRingEvent,
} from '../market-data/dhanTraceObservation';
import type { CapturedRevisionRef } from '../market-data/dhanRevisionCoverage';
import { syntheticFreshnessStatus, syntheticQuoteEnvelope } from '../market-data/dhanSyntheticFixtures';

const CAPTURE: CapturedRevisionRef = {
  portfolioId: 'DHAN_PORTFOLIO',
  revision: 5,
  provenanceDigest: '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f',
  capturedAt: '2026-11-22T10:16:40Z',
};

const TOKEN = 'synthetic-transport-token';
const SEED = 0x5eed_1234;

const IDENTITY_A = {
  companyId: 'ISIN:INE415A01038',
  securityId: 'ISIN:INE415A01038:EQ',
  exchangeSegment: 'NSE_EQ' as const,
};
const IDENTITY_B = {
  companyId: 'ISIN:INE009A01021',
  securityId: 'ISIN:INE009A01021:EQ',
  exchangeSegment: 'NSE_EQ' as const,
};

/* ------------------------------------------------------------------------------------- *
 * Deterministic primitives — per harness, never shared
 * ------------------------------------------------------------------------------------- */

/** A seeded xorshift32. Deterministic, independent per harness, no global state. */
function makeRng(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5; state >>>= 0;
    return state / 0x1_0000_0000;
  };
}

/**
 * A seeded UUIDv4 minter. Deliberately NOT `generateTraceId()`: the point of the independent
 * harness is that two runs produce the same ids from the same seed without sharing a source.
 */
function makeIdMinter(seed: number): () => string {
  const rng = makeRng(seed);
  return () => {
    const hex = (n: number): string => Math.floor(rng() * 16 ** n).toString(16).padStart(n, '0');
    const variant = (8 + Math.floor(rng() * 4)).toString(16);
    return `${hex(8)}-${hex(4)}-4${hex(3)}-${variant}${hex(3)}-${hex(12)}`;
  };
}

/** A pinned clock. Every harness starts at the same instant and advances by a fixed step. */
function makeClock(startIso: string, stepMs = 1000): { now: () => Date; advance: () => void } {
  let t = Date.parse(startIso);
  return {
    now: () => new Date(t),
    advance: () => { t += stepMs; },
  };
}

/* ------------------------------------------------------------------------------------- *
 * One harness = one IPD, one ring, one coalescer, one clock, one minter
 * ------------------------------------------------------------------------------------- */

type ProviderBehaviour = 'SERVE' | 'RATE_LIMITED';

interface Harness {
  readonly baseUrl: string;
  readonly ring: DhanDiagnosticRing;
  readonly coalescer: DhanRequestCoalescer;
  readonly clock: { now: () => Date; advance: () => void };
  readonly mintId: () => string;
  readonly quoteRequests: () => number;
  readonly freshnessRequests: () => number;
  readonly behaviours: Map<string, ProviderBehaviour>;
  readonly close: () => Promise<void>;
}

let openHarnesses: Harness[] = [];

async function createHarness(seed: number): Promise<Harness> {
  const ring = new DhanDiagnosticRing(1024);
  const coalescer = new DhanRequestCoalescer();
  const clock = makeClock('2026-11-23T09:30:00Z');
  const mintId = makeIdMinter(seed);
  const behaviours = new Map<string, ProviderBehaviour>();
  let quoteRequests = 0;
  let freshnessRequests = 0;

  const server = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    const path = (req.url ?? '').split('?')[0];

    if (path === '/v1/quotes' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk: Buffer) => { body += chunk.toString('utf8'); });
      req.on('end', () => {
        quoteRequests += 1;
        let companyId = '';
        try {
          companyId = (JSON.parse(body) as { companyId?: string }).companyId ?? '';
        } catch {
          companyId = '';
        }
        const behaviour = behaviours.get(companyId) ?? 'SERVE';

        // The IPD-side W-24 evidence for this attempt, recorded on IPD's OWN ring.
        const actionId = mintId();
        const workId = mintId();
        const attemptId = mintId();
        const record = (event: string, outcome: string, failureCategory: string | null = null): void => {
          ring.record({
            schemaVersion: 1,
            timestampUtc: clock.now().toISOString(),
            component: 'IPD',
            operation: 'QUOTE',
            event: event as never,
            actionId,
            workId,
            attemptId,
            outcome: outcome as never,
            failureCategory: failureCategory as never,
            durationMs: 1,
            // `sequence` is NOT an input field: IPD's ring assigns it on insert. Passing it
            // is a type error and would be ignored, so it is omitted deliberately.
          } as Parameters<typeof ring.record>[0]);
          clock.advance();
        };

        record('REQUEST_ADMITTED', 'UNKNOWN');
        record('WORK_START', 'UNKNOWN');

        if (behaviour === 'RATE_LIMITED') {
          // An attempt that began and ended without reaching the provider.
          record('ATTEMPT_START', 'UNKNOWN');
          record('ATTEMPT_END', 'FAILURE', 'RATE_LIMITED');
          res.writeHead(429);
          res.end(JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'synthetic budget exhausted' } }));
          return;
        }

        record('ATTEMPT_START', 'UNKNOWN');
        record('ATTEMPT_END', 'SUCCESS');
        res.writeHead(200);
        res.end(JSON.stringify({ ok: true, envelope: syntheticQuoteEnvelope({ qualityState: 'GOOD' }), freshness: 'CURRENT' }));
      });
      return;
    }

    if (path === '/v1/freshness' && req.method === 'GET') {
      freshnessRequests += 1;
      res.writeHead(200);
      res.end(JSON.stringify(syntheticFreshnessStatus({ cacheState: 'CURRENT', verdict: 'GOOD', ageSeconds: 10 })));
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'unknown synthetic route' } }));
  });

  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const harness: Harness = {
    baseUrl,
    ring,
    coalescer,
    clock,
    mintId,
    quoteRequests: () => quoteRequests,
    freshnessRequests: () => freshnessRequests,
    behaviours,
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
  openHarnesses.push(harness);
  return harness;
}

beforeEach(() => { openHarnesses = []; });
afterEach(async () => {
  for (const harness of openHarnesses) await harness.close();
  openHarnesses = [];
});

function positions(): PositionValuationInput[] {
  return [
    {
      rowId: 'a', companyId: IDENTITY_A.companyId, securityId: IDENTITY_A.securityId,
      exchangeSegment: 'NSE_EQ', quantity: 3, storedCurrentPrice: 240, storedMarketValue: 720,
      storedWeightPercentage: 50, active: true,
    },
    {
      rowId: 'b', companyId: IDENTITY_B.companyId, securityId: IDENTITY_B.securityId,
      exchangeSegment: 'NSE_EQ', quantity: 7, storedCurrentPrice: 160, storedMarketValue: 1120,
      storedWeightPercentage: 50, active: true,
    },
  ];
}

/** Monotonic ordinal so each read gets a distinguishable reader id. */
let readOrdinal = 0;
function nextReadOrdinal(): number {
  readOrdinal += 1;
  return readOrdinal;
}

/** Runs one read against one harness. Each read gets a FRESH reader instance. */
async function readOnce(harness: Harness) {
  // A NEW instance per call IS the per-read lifecycle; the id only has to distinguish it.
  const readers = createInProcessValuationReaders({ readId: `contamination-read-${nextReadOrdinal()}`,
    transport: {
      ok: true,
      config: { baseUrl: harness.baseUrl, token: TOKEN, timeoutMs: 5000, configured: true },
    },
    now: harness.clock.now,
  });
  const outcome = await measurePositionValuation(CAPTURE, positions(), readers.readers);
  if (!outcome.ok) throw new Error(`engine refused: ${outcome.code}`);
  return { outcome, readers };
}

/** The canonical, comparable form of one read's result. Every consumed field, no subset. */
function canonicalise(result: Awaited<ReturnType<typeof readOnce>>) {
  return {
    totals: result.outcome.report.totals,
    positions: result.outcome.report.positions.map((entry) => ({
      rowId: entry.rowId,
      status: entry.status,
      observedMarketValue: entry.observedMarketValue,
      currency: entry.currency,
      storedMarketValue: entry.storedMarketValue,
      observationAsOf: entry.observation?.asOf ?? null,
      freshnessVerdict: entry.observation?.freshnessVerdict ?? null,
      // `readError` exists only on the unvalued member of the union.
      readErrorCode: entry.status === 'VALUED' ? null : entry.readError?.code ?? null,
    })),
  };
}

/** Ring events, as the correlatable shape. */
function ringEvents(harness: Harness): CorrelatableRingEvent[] {
  return harness.ring.list().map((event) => ({
    actionId: event.actionId,
    workId: event.workId,
    attemptId: event.attemptId,
    event: event.event,
    sequence: event.sequence,
  }));
}

/* ------------------------------------------------------------------------------------- *

/* ------------------------------------------------------------------------------------- *
 * B9b — no cross-batch contamination
 * ------------------------------------------------------------------------------------- */

describe('B9b — a failed batch does not contaminate the next read', () => {
  it('the next read after a failure is identical to the same read in a clean control run', async () => {
    /**
     * TWO INDEPENDENT HARNESSES, IDENTICALLY SEEDED.
     *
     *   contaminated: read -> failure -> read
     *   control:      read ->            read
     *
     * The comparison is the SECOND read of each. If a failure leaked into any cache, flag or
     * memo, the contaminated harness's second read would differ. Nothing else can make them
     * differ, because the clock, the id minter and the provider behaviour are all equal by
     * construction.
     */
    const contaminated = await createHarness(SEED);
    const control = await createHarness(SEED);

    // --- contaminated harness: a successful read, then a refusal, then the read under test.
    const contaminatedFirst = await readOnce(contaminated);
    expect(contaminatedFirst.outcome.report.totals.valued).toBe(2);

    for (const identity of [IDENTITY_A, IDENTITY_B]) {
      contaminated.behaviours.set(identity.companyId, 'RATE_LIMITED');
    }
    const failed = await readOnce(contaminated);
    // The failed read is a real failure: nothing valued, nothing invented.
    expect(failed.outcome.report.totals.valued).toBe(0);
    expect(failed.outcome.report.totals.observedMarketValueTotal).toBeNull();

    // --- control harness: the same successful read, then NO failure.
    const controlFirst = await readOnce(control);
    expect(canonicalise(controlFirst)).toEqual(canonicalise(contaminatedFirst));

    // --- now the read under test, on both.
    for (const identity of [IDENTITY_A, IDENTITY_B]) {
      contaminated.behaviours.set(identity.companyId, 'SERVE');
    }
    const contaminatedNext = await readOnce(contaminated);
    const controlNext = await readOnce(control);

    // THE ASSERTION: byte-for-byte identical canonical results.
    expect(canonicalise(contaminatedNext)).toEqual(canonicalise(controlNext));

    // And both recovered fully — the comparison is not between two equally-broken reads.
    expect(contaminatedNext.outcome.report.totals.valued).toBe(2);
    expect(controlNext.outcome.report.totals.valued).toBe(2);
  });

  it('both reads dispatch identically — the control proves the harness is sound', async () => {
    const contaminated = await createHarness(SEED);
    const control = await createHarness(SEED);

    await readOnce(contaminated);
    for (const identity of [IDENTITY_A, IDENTITY_B]) {
      contaminated.behaviours.set(identity.companyId, 'RATE_LIMITED');
    }
    await readOnce(contaminated);
    for (const identity of [IDENTITY_A, IDENTITY_B]) {
      contaminated.behaviours.set(identity.companyId, 'SERVE');
    }

    await readOnce(control);

    const contaminatedBefore = contaminated.quoteRequests();
    const controlBefore = control.quoteRequests();

    await readOnce(contaminated);
    await readOnce(control);

    // Each read issued exactly one quote dispatch per identity, and the failed read did not
    // depress the next read's dispatch count.
    expect(contaminated.quoteRequests() - contaminatedBefore).toBe(2);
    expect(control.quoteRequests() - controlBefore).toBe(2);
  });
});

/* ------------------------------------------------------------------------------------- *
 * B9c — failure is not sticky, and the next read recovers
 * ------------------------------------------------------------------------------------- */

describe('B9c — failure is not sticky: the next read dispatches and recovers', () => {
  it('pendingCount is 0 after a failed batch — a leak check, not dispatch evidence', async () => {
    const harness = await createHarness(SEED);
    for (const identity of [IDENTITY_A, IDENTITY_B]) {
      harness.behaviours.set(identity.companyId, 'RATE_LIMITED');
    }

    await readOnce(harness);
    // Isolated assertion, for exactly what it proves: no coalesced entry leaked and no work
    // was left stranded after the failed batch.
    expect(harness.coalescer.pendingCount).toBe(0);

    /**
     * THE LIMIT, DEMONSTRATED RATHER THAN ASSERTED IN PROSE.
     *
     * `pendingCount` returns to 0 both when a promise SETTLES and when a fresh execution
     * BEGINS. The trap is that a caller watching the counter from outside can never see the
     * difference: by the time `run()` resolves for the joiner, the entry may already be gone.
     *
     * To observe the ambiguity the execution itself has to hold the entry open. It then shows
     * `pendingCount === 1` BOTH while running fresh and while a second caller joins — the same
     * value, from two different situations. That is why this counter is never the dispatch
     * proof; the ring is, below.
     */
    let releaseFresh: (() => void) | null = null;
    const freshGate = new Promise<void>((resolve) => { releaseFresh = resolve; });

    const fresh = harness.coalescer.run('probe', async () => {
      // Open the entry and hold it.
      await freshGate;
      return 'fresh-execution';
    });
    expect(harness.coalescer.pendingCount).toBe(1); // 1 because an execution is RUNNING

    // A second caller for the same key joins the in-flight execution and pays nothing.
    const joined = harness.coalescer.run('probe', async () => 'should-never-run');
    expect(harness.coalescer.pendingCount).toBe(1); // ALSO 1, but this is a JOIN

    releaseFresh!();
    // Both callers receive the ORIGINAL execution's value: the joiner did not run its own.
    expect(await fresh).toBe('fresh-execution');
    expect(await joined).toBe('fresh-execution');
    // And the entry is released exactly once.
    expect(harness.coalescer.pendingCount).toBe(0);
  });

  it('the next read after a rate-limited batch performs a real vendor round-trip', async () => {
    const harness = await createHarness(SEED);
    for (const identity of [IDENTITY_A, IDENTITY_B]) {
      harness.behaviours.set(identity.companyId, 'RATE_LIMITED');
    }

    const beforeFailure = snapshotRingStats(harness.ring);
    await readOnce(harness);
    const afterFailure = snapshotRingStats(harness.ring);

    // §8.4.5 precondition: the window is admissible before anything is concluded from it.
    expect(assertRingObservationIntact(beforeFailure, afterFailure).verdict).toBe('INTACT');
    expect(afterFailure.evictedCount).toBe(beforeFailure.evictedCount);
    expect(afterFailure.resetCount).toBe(beforeFailure.resetCount);

    // The failure read reached ATTEMPT_END with RATE_LIMITED — an attempt that never reached
    // the provider. That is the correct shape for a refusal.
    const failureEvents = ringEvents(harness);
    const failureAction = failureEvents[0]?.actionId;
    expect(failureAction).toBeDefined();
    const failureTrace = correlateEventsByActionId(failureEvents, failureAction!);
    const failureEvidence = evaluateDispatchEvidence(
      failureTrace.events,
      // The synthetic daemon records the category on ATTEMPT_END.
      (event) => (event.event === 'ATTEMPT_END' ? 'RATE_LIMITED' : null),
    );
    expect(failureEvidence.rateLimited).toBe(true);
    expect(failureEvidence.provesVendorRoundTrip).toBe(false);

    // --- recovery: the provider is healthy again.
    for (const identity of [IDENTITY_A, IDENTITY_B]) {
      harness.behaviours.set(identity.companyId, 'SERVE');
    }
    const beforeRecovery = snapshotRingStats(harness.ring);
    const quotesBefore = harness.quoteRequests();

    const recovered = await readOnce(harness);
    const afterRecovery = snapshotRingStats(harness.ring);

    // 1. The next read DISPATCHED: the provider saw the requests.
    expect(harness.quoteRequests() - quotesBefore).toBe(2);

    // 2. Ring integrity held across the recovery read too.
    expect(assertRingObservationIntact(beforeRecovery, afterRecovery).verdict).toBe('INTACT');

    // 3. The recovery read's evidence reaches the STRONG rung: an attempt that began and
    //    ended without a rate limit is the only shape that proves a vendor round-trip.
    const recoveryEvents = ringEvents(harness).filter((event) => event.sequence >= beforeRecovery.nextSequence);
    const recoveryAction = recoveryEvents[0]?.actionId;
    expect(recoveryAction).toBeDefined();
    const recoveryTrace = correlateEventsByActionId(recoveryEvents, recoveryAction!);
    const recoveryEvidence = evaluateDispatchEvidence(recoveryTrace.events, () => null);
    expect(recoveryEvidence.rung).toBe('VENDOR_ROUND_TRIP');
    expect(recoveryEvidence.provesVendorRoundTrip).toBe(true);
    // And it is NOT a join: a join would mean the read attached to settled work.
    expect(recoveryEvidence.joinedExistingWork).toBe(false);

    // 4. And it recovered the values.
    expect(recovered.outcome.report.totals.valued).toBe(2);
    expect(recovered.outcome.report.totals.observedMarketValueTotal).not.toBeNull();
  });

  it('a refusal is not cached as a failure — the identity retries normally', async () => {
    const harness = await createHarness(SEED);
    harness.behaviours.set(IDENTITY_A.companyId, 'RATE_LIMITED');

    const first = await readOnce(harness);
    const firstEntry = first.outcome.report.positions.find((entry) => entry.rowId === 'a')!;
    expect(firstEntry.status).not.toBe('VALUED');
    expect(firstEntry.observedMarketValue).toBeNull();

    // Health returns; a new reader instance and a new read.
    harness.behaviours.set(IDENTITY_A.companyId, 'SERVE');
    const second = await readOnce(harness);
    const secondEntry = second.outcome.report.positions.find((entry) => entry.rowId === 'a')!;

    // The identity was re-asked and served. A cached failure would have kept it unavailable.
    expect(secondEntry.status).toBe('VALUED');
    expect(secondEntry.observedMarketValue).not.toBeNull();
  });

  it('the recovery read never joins settled work — WORK_JOIN would be the B9c violation', async () => {
    const harness = await createHarness(SEED);
    for (const identity of [IDENTITY_A, IDENTITY_B]) {
      harness.behaviours.set(identity.companyId, 'RATE_LIMITED');
    }
    await readOnce(harness);

    for (const identity of [IDENTITY_A, IDENTITY_B]) {
      harness.behaviours.set(identity.companyId, 'SERVE');
    }
    const boundary = snapshotRingStats(harness.ring);
    const coalescerBefore = harness.coalescer.pendingCount;
    expect(coalescerBefore).toBe(0);

    await readOnce(harness);

    const recoveryEvents = ringEvents(harness).filter((event) => event.sequence >= boundary.nextSequence);
    // No WORK_JOIN appears anywhere in the recovery window.
    expect(recoveryEvents.some((event) => event.event === 'WORK_JOIN')).toBe(false);
    // WORK_START does appear: new work items were created.
    expect(recoveryEvents.some((event) => event.event === 'WORK_START')).toBe(true);
  });
});

/* ------------------------------------------------------------------------------------- *
 * The contract that makes B9b hold: readers are per-read, not a singleton
 * ------------------------------------------------------------------------------------- */

describe('B9b — the per-read reader contract (what actually makes contamination impossible)', () => {
  it('a reader instance accumulates no state across reads', async () => {
    const harness = await createHarness(SEED);

    const first = await readOnce(harness);
    // Two identities asked, two dispatches recorded on THIS instance.
    expect(first.readers.diagnostics().calls).toHaveLength(2);

    const second = await readOnce(harness);
    // A FRESH instance therefore starts empty. If the readers were a singleton, this would
    // read 4 and every downstream count would double with each read.
    expect(second.readers.diagnostics().calls).toHaveLength(2);
    expect(second.readers.diagnostics().quoteDispatches).toBe(2);
  });

  /**
   * THE MUTATION CONTROL FOR THE CONTRACT ABOVE, AND THE REASON IT IS STATED AS A CONTRACT.
   *
   * Running this suite against a deliberately defect-laden reader is what established the
   * finding, so the finding is recorded here rather than in a commit message where it would
   * be lost:
   *
   *   - With a fresh reader per read, a per-INSTANCE negative cache is harmless: the instance
   *     dies before it can contaminate anything. A sticky-failure mutation at that scope was
   *     therefore NOT caught, and correctly so — there is nothing wrong with it.
   *   - Reusing ONE reader across reads made the same defect fail FIVE tests.
   *
   * So B9b's guarantee rests on the per-read instantiation, not on the readers being
   * stateless by accident. This test pins the container that guarantee depends on.
   */
  it('shows that a SHARED reader is what would let contamination survive a read', async () => {
    const harness = await createHarness(SEED);

    // A shared instance, used for two reads — the shape the production code must never adopt.
    const shared = createInProcessValuationReaders({ readId: 'deliberately-shared-across-two-reads',
      transport: {
        ok: true,
        config: { baseUrl: harness.baseUrl, token: TOKEN, timeoutMs: 5000, configured: true },
      },
      now: harness.clock.now,
    });

    await measurePositionValuation(CAPTURE, positions(), shared.readers);
    expect(shared.diagnostics().calls).toHaveLength(2);

    await measurePositionValuation(CAPTURE, positions(), shared.readers);
    // The shared instance's call log grows across reads. This is harmless for diagnostics,
    // but it is precisely the container in which a hidden negative cache WOULD survive — and
    // that is why production constructs a reader per read and this test asserts the growth.
    expect(shared.diagnostics().calls).toHaveLength(4);
  });
});

/* ------------------------------------------------------------------------------------- *
 * The negative control — the dispatch observer must detect a real dispatch
 * ------------------------------------------------------------------------------------- */

describe('dispatch observer — negative control (a guard that cannot fail is not evidence)', () => {
  it('detects a REAL dispatch, and the assertion FAILS on a joined read', async () => {
    const harness = await createHarness(SEED);

    const before = snapshotRingStats(harness.ring);
    await readOnce(harness);
    const after = snapshotRingStats(harness.ring);

    expect(assertRingObservationIntact(before, after).verdict).toBe('INTACT');

    const events = ringEvents(harness);
    const actionId = events[0]!.actionId;
    const trace = correlateEventsByActionId(events, actionId);

    // POSITIVE: a real dispatch reaches the strong rung.
    const real = evaluateDispatchEvidence(trace.events, () => null);
    expect(real.provesVendorRoundTrip).toBe(true);

    /**
     * NEGATIVE CONTROL.
     *
     * Feed the SAME observer a window that contains only a join, and confirm it does NOT
     * report a round-trip. If this ever passes, the observer is not discriminating and every
     * "it dispatched" claim in this file is worthless.
     */
    const joinedWindow: CorrelatableRingEvent[] = [
      { ...trace.events[0]!, event: 'REQUEST_ADMITTED', sequence: 0 },
      { ...trace.events[0]!, event: 'WORK_JOIN', sequence: 1 },
    ];
    const joined = evaluateDispatchEvidence(joinedWindow, () => null);
    expect(joined.provesVendorRoundTrip).toBe(false);
    expect(joined.joinedExistingWork).toBe(true);
    expect(joined.rung).not.toBe('VENDOR_ROUND_TRIP');
  });

  it('fails the dispatch assertion when the observation window was evicted', async () => {
    /**
     * The other way a dispatch claim goes wrong: the ring evicted the evidence. The observer
     * must then report INCONCLUSIVE, and a caller that treated INCONCLUSIVE as a pass would be
     * asserting something the evidence cannot support.
     */
    const tinyRing = new DhanDiagnosticRing(4);
    const mintId = makeIdMinter(SEED);
    const before = snapshotRingStats(tinyRing);
    for (let index = 0; index < 12; index += 1) {
      tinyRing.record({
        // IPD's ring validates `YYYY-MM-DDTHH:mm:ss.SSSZ` exactly; a timestamp without
        // milliseconds is REFUSED and returns null, which would silently leave the ring empty.
        schemaVersion: 1, timestampUtc: '2026-11-23T09:30:00.000Z', component: 'IPD', operation: 'QUOTE',
        event: 'ATTEMPT_START', actionId: mintId(), workId: mintId(), attemptId: mintId(),
        outcome: 'UNKNOWN', failureCategory: null, durationMs: 1,
      } as Parameters<typeof tinyRing.record>[0]);
    }
    const after = snapshotRingStats(tinyRing);
    const verdict = assertRingObservationIntact(before, after);
    expect(verdict.verdict).toBe('INCONCLUSIVE');
    expect(verdict.defects).toContain('EVICTION_OBSERVED');
  });
});
