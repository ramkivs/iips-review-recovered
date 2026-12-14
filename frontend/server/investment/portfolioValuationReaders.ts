/**
 * Portfolio valuation — in-process readers (design §4.5, G1).
 *
 * WHY NOT THE EXISTING HTTP READERS
 *   `createHttpRevisionCoverageReaders` (`w06CoverageHandoff.ts:717-790`) exists and works, but
 *   it calls IRR's OWN routes over loopback: one HTTP round-trip per identity, 130 of them for
 *   a 65-holding portfolio. That is correct for an operator CLI and wrong for a screen, because
 *   the screen's request would then spawn a hundred sub-requests against its own server. Design
 *   G1 requires the UI path to compose IN PROCESS.
 *
 *   So this module calls the SAME functions the routes call, one layer below the HTTP surface:
 *
 *     POST /api/dhan/quotes     ->  consumeQuote(identity, deps)      [shared boundary]
 *     GET  /api/dhan/freshness  ->  readIpdFreshnessStatus(cfg, q)    [transport read]
 *
 *   Nothing here re-implements a transport, a validation, a projection or a retry. The
 *   boundary already owns bounded concurrency, the freshness join, the uniform outcome
 *   vocabulary and the "never a zero-filled placeholder" rule; this module only adapts its
 *   result to the `RevisionCoverageReaders` shape the valuation engine consumes.
 *
 * WHAT THIS MODULE DOES NOT DO
 *   - No retry, no refresh, no force. A `RATE_LIMITED` answer is returned as a refusal.
 *   - No cache. IRR may not add a quote cache (§8.2); the only cache in the path is IPD's.
 *   - No credential handling: it consumes an already-resolved env map, exactly as the routes do.
 *   - No invented success. An entry with `value === null` yields a null quote, never a stored
 *     or defaulted price.
 *
 * CONCURRENCY
 *   The valuation engine calls one identity at a time (`positionValuation.ts:225-234`,
 *   `readQuote` then `readFreshness` per resolved identity, memoised per identity tuple). Each
 *   call therefore dispatches a single-entry batch, and the engine's own identity memoisation
 *   is what prevents a second call for two lots of one security. That is deliberate: it keeps
 *   ONE concurrency policy in the boundary rather than introducing a second one here.
 */

import {
  consumeQuotes,
  type QuoteConsumptionDeps,
  type QuoteConsumptionEntry,
} from '../market-data/quoteConsumptionBoundary';
import {
  readIpdFreshnessStatus,
  resolveIpdMarketDataTransportConfig,
  type IpdMarketDataTransportConfig,
  type IpdTraceContext,
  type IpdTransportConfigResolution,
} from '../market-data/dhanMarketDataTransport';
import type {
  RevisionCoverageReaders,
  RevisionFreshnessReadOutcome,
  RevisionQuoteReadOutcome,
} from '../market-data/dhanRevisionCoverage';
import type { DhanQuoteView } from '../market-data/quoteConsumptionBoundary';

/** One processed identity, retained so callers can assert what actually happened. */
export interface ValuationReaderCall {
  readonly companyId: string;
  readonly securityId: string;
  readonly exchangeSegment: 'NSE_EQ' | 'BSE_EQ';
  /** The boundary's own outcome. Never inferred from the valuation status. */
  readonly quoteOutcome: QuoteConsumptionEntry['outcome'] | 'NOT_REQUESTED';
  /** The boundary's failure code, e.g. `RATE_LIMITED`. */
  readonly failureCode: string | null;
  /** Whether this identity was actually dispatched to the local IPD boundary. */
  readonly dispatched: boolean;
  /** True when the read-wide rate-limit stop prevented this identity from being dispatched. */
  readonly notAttempted: boolean;
  /** Whether the freshness read was issued. Cache-peek only; consumes no vendor token. */
  readonly freshnessRead: boolean;
}

export interface ValuationReaderDiagnostics {
  /**
   * Every distinct identity the engine asked about, in first-request order. Deduplicated by
   * identity tuple, so two lots of one security appear ONCE — which is the assertion that
   * proves the read is not paying twice for one security.
   */
  readonly calls: readonly ValuationReaderCall[];
  /** Number of unique identities actually dispatched; unstarted/refused identities are excluded. */
  readonly quoteDispatches: number;
  /** Whether any identity was refused by the vendor. */
  readonly rateLimited: boolean;
  /** Whether the market-data transport was configured at all. */
  readonly transportConfigured: boolean;
  /** The transport failure code when unconfigured, so the screen can say why. */
  readonly transportFailureCode: string | null;
}

export interface ValuationReadersOptions {
  /** The server-side environment map, injected so the call is deterministic in tests. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** A pre-resolved transport configuration. Used verbatim when supplied. */
  readonly transport?: IpdTransportConfigResolution;
  /** An injected fetch implementation for the synthetic fixtures. */
  readonly fetchImpl?: typeof fetch;
  /** A pre-minted W-24 action context, so one screen read is one correlated action. */
  readonly traceContext?: IpdTraceContext;
  /** Clock injection for deterministic reports. */
  readonly now?: () => Date;
  /**
   * The read this reader instance serves. Required, non-empty.
   *
   * This exists so the per-read lifecycle is OBSERVABLE rather than merely intended. Each
   * screen read must construct its own readers (see `perReadReader` below and the lifecycle
   * regression test); the id makes two instances distinguishable, and `assertPerRead` makes
   * reusing one across two reads a testable error instead of a silent defect.
   */
  readonly readId: string;
}

/**
 * Thrown when a reader instance is used for a second, different read.
 *
 * B9b's guarantee rests on per-read instantiation: the instance is destroyed before it can
 * carry state — including a negative cache — from one read into the next. A module-level
 * singleton, or a cached instance reused across requests, would silently delete that
 * guarantee while every other test kept passing. This makes the violation loud.
 */
export class ReaderLifecycleViolation extends Error {
  public readonly code = 'READER_LIFECYCLE_VIOLATION';
  constructor(message: string) {
    super(message);
    this.name = 'ReaderLifecycleViolation';
  }
}

export interface ValuationReaders {
  /** The read this instance serves. Used to detect reuse. */
  readonly readId: string;
  /**
   * Binds this instance to one read cycle. Called once per read by the caller (the route, in
   * U6). Throws `ReaderLifecycleViolation` if the instance is then used for a DIFFERENT cycle.
   *
   * This is what makes the per-read lifecycle enforceable: a module-level singleton or a
   * cached instance would fail here the second time it was used, instead of silently carrying
   * state across reads.
   */
  readonly beginRead: (cycle: string) => void;
  readonly readers: RevisionCoverageReaders;
  /** Live, read-only view of what has been asked so far. Never mutated by the caller. */
  readonly diagnostics: () => ValuationReaderDiagnostics;
  /**
   * The boundary's own entries, keyed by identity tuple. SERVER-SIDE ONLY: these carry W-24
   * trace ids and the raw provider qualification, so they must never be projected to the
   * browser (design §4.3; `quoteConsumptionBoundary.test.ts` asserts the boundary's own
   * browser-bundle exclusion).
   */
  readonly entriesByIdentity: () => ReadonlyMap<string, QuoteConsumptionEntry>;
}

export function identityKeyOf(identity: {
  readonly companyId: string;
  readonly securityId: string;
  readonly exchangeSegment: string;
}): string {
  return `${identity.companyId}|${identity.exchangeSegment}|${identity.securityId}`;
}

/**
 * Translates a boundary entry into the reader outcome the valuation engine expects.
 *
 * The mapping is deliberately total and explicit, because the difference between "no quote
 * exists", "the read failed" and "the vendor refused" decides three different screen facts:
 *
 *   CURRENT / STALE with a value   -> ok, a real observation
 *   CURRENT / STALE with null      -> ok, with `quote: null` (OBSERVATION_MISSING upstream)
 *   UNMAPPED / MALFORMED_IDENTITY  -> not ok, `identityFailure: true`
 *   UNAVAILABLE                    -> not ok, `identityFailure: false`, code preserved
 *
 * `null` from the boundary (an empty batch, which cannot occur here) is treated as a failure
 * rather than as an absent quote, so it cannot silently become "no observation exists".
 */
export function quoteOutcomeFromEntry(entry: QuoteConsumptionEntry | null): RevisionQuoteReadOutcome {
  if (entry === null) {
    return {
      ok: false,
      code: 'INVALID_REQUEST',
      message: 'the quote boundary produced no entry for this identity',
      identityFailure: false,
      dispatched: false,
      notAttempted: true,
    };
  }

  switch (entry.outcome) {
    case 'CURRENT':
    case 'STALE': {
      const view: DhanQuoteView = {
        freshness: entry.freshness,
        qualityState: entry.qualityState ?? '',
        asOf: entry.asOf,
        receivedAt: entry.receivedAt,
        evaluatedAt: entry.evaluatedAt,
        // The value is carried verbatim: a null stays null and never becomes a zero, and a
        // served quote is never replaced by anything the caller holds.
        quote: entry.value,
        securityId: entry.securityId,
        // W-24 trace ids live on `provenance` and are marked server-side only. They are
        // carried here because the engine is server-side, and the view never republishes them.
        provenance: entry.provenance,
        providerQualification: entry.providerQualification,
        freshnessStatus: entry.freshnessStatus,
        freshnessStatusFailure: entry.freshnessStatusFailure,
      };
      return { ok: true, view };
    }
    case 'UNMAPPED':
      return {
        ok: false,
        code: entry.unmapped?.code ?? 'IDENTITY_UNMAPPED',
        message: entry.unmapped?.message ?? 'the identity could not be mapped',
        identityFailure: true,
        dispatched: true,
        notAttempted: false,
      };
    case 'MALFORMED_IDENTITY':
      return {
        ok: false,
        code: entry.malformedIdentity?.code ?? 'MALFORMED_REQUEST',
        message: entry.malformedIdentity?.reason ?? 'the identity is malformed',
        identityFailure: true,
        dispatched: false,
        notAttempted: false,
      };
    case 'UNAVAILABLE':
      return {
        ok: false,
        code: entry.unavailable?.code ?? 'UNAVAILABLE',
        message: entry.unavailable?.message ?? 'the quote is unavailable',
        identityFailure: false,
        dispatched: entry.unavailable?.connectionAttempted ?? false,
        notAttempted: entry.unavailable?.notAttempted ?? false,
      };
    default: {
      const unreachable: never = entry.outcome;
      return {
        ok: false,
        code: 'UNRECOGNISED_OUTCOME',
        message: `unrecognised boundary outcome: ${String(unreachable)}`,
        identityFailure: false,
        dispatched: false,
        notAttempted: true,
      };
    }
  }
}

/**
 * Builds readers that call the shared quote boundary and the IPD freshness read in process.
 *
 * One instance per screen read: it owns the diagnostics for that read and nothing else. It is
 * not a singleton and holds no state beyond the call log, so two reads cannot contaminate each
 * other — which is what B9b will assert later.
 */
export function createInProcessValuationReaders(options: ValuationReadersOptions): ValuationReaders {
  // Guarded at construction: an unnamed instance cannot be checked for reuse, so it is
  // refused rather than silently excused from the lifecycle contract.
  if (typeof options.readId !== 'string' || options.readId.trim() === '') {
    throw new ReaderLifecycleViolation('a valuation reader requires a non-empty readId so its per-read lifecycle can be enforced');
  }
  const readId = options.readId;

  const calls: ValuationReaderCall[] = [];
  const entries: QuoteConsumptionEntry[] = [];
  const entryByIdentity = new Map<string, QuoteConsumptionEntry>();
  let rateLimited = false;
  let transportConfigured = true;
  let transportFailureCode: string | null = null;

  const quoteDeps = (): QuoteConsumptionDeps => ({
    ...(options.env !== undefined ? { env: options.env } : {}),
    ...(options.transport !== undefined ? { transport: options.transport } : {}),
    ...(options.fetchImpl !== undefined ? { fetchImpl: options.fetchImpl } : {}),
    ...(options.traceContext !== undefined ? { traceContext: options.traceContext } : {}),
    // One identity per call: the engine already memoises per identity tuple, so a wider batch
    // here would add a second concurrency policy without reducing dispatches.
    concurrency: 1,
  });

  /**
   * Resolves the transport once per read, mirroring the freshness route's own precondition
   * (`dhanFreshnessRoutes.ts:416`). A missing configuration is reported as such instead of
   * being attempted and failing later as a transport error.
   */
  const resolveConfig = (): IpdMarketDataTransportConfig | null => {
    const resolution = options.transport ?? resolveIpdMarketDataTransportConfig(options.env ?? {});
    if (!resolution.ok) {
      transportConfigured = false;
      transportFailureCode = resolution.code;
      return null;
    }
    return resolution.config;
  };

  /**
   * Which read cycle this instance has served. `null` until `beginRead` is called.
   *
   * The route (U6) calls `beginRead` exactly once per screen read. A second call with a
   * DIFFERENT cycle means one instance is serving two reads — the B9b violation — and throws.
   * A second call with the SAME cycle is idempotent, because a retry inside one read cycle is
   * not a second read.
   *
   * This is a method rather than a constructor option because a constructor option could
   * never differ from itself: the guard would be unreachable. That is the whole reason it
   * exists in this shape.
   */
  let boundReadCycle: string | null = null;

  const readers: RevisionCoverageReaders = {
    ...(options.now !== undefined ? { now: options.now } : {}),

    readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => {
      const key = identityKeyOf({
        companyId: scope.companyId,
        securityId: scope.securityId,
        exchangeSegment: scope.exchangeSegment ?? '',
      });

      // An identity with no exchange segment never reaches the boundary: the engine already
      // refuses it as IDENTITY_UNRESOLVED, and defaulting a segment here would be the exact
      // silent repair the design forbids (G1, §5.1).
      if (scope.exchangeSegment === undefined || scope.exchangeSegment === null) {
        return {
          ok: false,
          code: 'IDENTITY_UNRESOLVED',
          message: 'no exchange segment is available for this identity',
          identityFailure: true,
          dispatched: false,
          notAttempted: false,
        };
      }

      if (rateLimited) {
        const message = 'The read-wide quote cycle stopped after the local IPD boundary reported RATE_LIMITED; this identity was not dispatched.';
        calls.push({
          companyId: scope.companyId,
          securityId: scope.securityId,
          exchangeSegment: scope.exchangeSegment,
          quoteOutcome: 'UNAVAILABLE',
          failureCode: 'RATE_LIMITED',
          dispatched: false,
          notAttempted: true,
          freshnessRead: false,
        });
        return {
          ok: false,
          code: 'RATE_LIMITED',
          message,
          identityFailure: false,
          dispatched: false,
          notAttempted: true,
        };
      }

      const batch = await consumeQuotes(
        [{
          companyId: scope.companyId,
          securityId: scope.securityId,
          exchangeSegment: scope.exchangeSegment,
        }],
        quoteDeps(),
      );

      const entry = batch.entries[0] ?? null;
      if (entry === null) {
        return quoteOutcomeFromEntry(null);
      }

      entries.push(entry);
      entryByIdentity.set(key, entry);
      if (batch.rateLimited) rateLimited = true;
      if (!batch.transportConfigured) {
        transportConfigured = false;
        transportFailureCode = batch.transportFailureCode;
      }

      calls.push({
        companyId: scope.companyId,
        securityId: scope.securityId,
        exchangeSegment: scope.exchangeSegment,
        quoteOutcome: entry.outcome,
        failureCode: entry.unavailable?.code ?? entry.unmapped?.code ?? entry.malformedIdentity?.code ?? null,
        dispatched: entry.unavailable === null
          ? entry.malformedIdentity === null
          : entry.unavailable.connectionAttempted,
        notAttempted: entry.unavailable?.notAttempted === true,
        // Filled in by readFreshness for the same identity; the engine always calls both.
        freshnessRead: false,
      });

      return quoteOutcomeFromEntry(entry);
    },

    readFreshness: async (query): Promise<RevisionFreshnessReadOutcome> => {
      const config = resolveConfig();
      if (config === null) {
        return {
          ok: false,
          code: transportFailureCode ?? 'TRANSPORT_NOT_CONFIGURED',
          message: 'the market-data transport is not configured; no freshness read was issued',
        };
      }

      const key = identityKeyOf({
        companyId: query.companyId,
        securityId: query.securityId,
        exchangeSegment: query.exchangeSegment,
      });

      // Cache-peek only: this issues no vendor budget token (§8.1, Q2 resolved).
      const outcome = await readIpdFreshnessStatus(
        config,
        {
          domain: query.domain,
          companyId: query.companyId,
          exchangeSegment: query.exchangeSegment,
          securityId: query.securityId,
        },
        options.fetchImpl,
        options.traceContext,
      );

      // Mark the call as having had its freshness read, so diagnostics describe the whole
      // identity rather than half of it.
      const index = calls.findIndex(
        (call) =>
          identityKeyOf({ companyId: call.companyId, securityId: call.securityId, exchangeSegment: call.exchangeSegment }) === key,
      );
      if (index >= 0) {
        calls[index] = { ...calls[index]!, freshnessRead: true };
      }

      if (!outcome.ok) {
        return { ok: false, code: outcome.code, message: outcome.message };
      }
      return { ok: true, status: outcome.status };
    },
  };

  return {
    readId,
    readers,
    beginRead: (cycle: string) => {
      if (typeof cycle !== 'string' || cycle.trim() === '') {
        throw new ReaderLifecycleViolation('a read cycle token is required');
      }
      if (boundReadCycle === null) {
        boundReadCycle = cycle;
        return;
      }
      if (boundReadCycle !== cycle) {
        throw new ReaderLifecycleViolation(
          `valuation reader ${readId} already served read cycle "${boundReadCycle}" and was then used for "${cycle}"; ` +
            'a fresh reader instance is required for every read (B9b depends on it)',
        );
      }
      // Same cycle: idempotent. A retry within one read is not a second read.
    },
    entriesByIdentity: () => new Map(entryByIdentity),
    diagnostics: () => ({
      calls: calls.map((call) => ({ ...call })),
      quoteDispatches: calls.filter((call) => call.dispatched).length,
      rateLimited,
      transportConfigured,
      transportFailureCode,
    }),
  };
}
