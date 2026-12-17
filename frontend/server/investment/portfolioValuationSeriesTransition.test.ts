/**
 * NSE series transition — route-level identity and refusal behaviour.
 *
 * WHAT THIS FILE PROVES (fictional fixtures; no real holding identity appears here)
 *   1. Default path: with no evidence file, every stored identity is requested unchanged
 *      and the response's `evidence` block says ABSENT with a null digest.
 *   2. Verified BE-only: the request carries `ISIN:<isin>:BE` (exact ISIN, exchange,
 *      evidence series), the row's stored facts and holding key stay untouched (the view
 *      has no separate stored-identity field by design — the request identity is what the
 *      row reports), and the response discloses the transition against the evidence file's
 *      digest.
 *   3. Fail closed on a governed identity that cannot attest one current series —
 *      ambiguity, structural corruption and stale evidence all produce ZERO dispatches
 *      (the fake reader would have returned GOOD), a visible unvalued row with the
 *      refusal code, and a disclosure row. The old EQ side is never requested again.
 *   4. Never-configured (ABSENT) stays backward compatible; an identity the file does not
 *      speak for is dispatched as before.
 *   5. Dispatch-time enforcement: a read that outlives `validUntil`, or crosses an
 *      exchange-local (IST) date boundary between dispatches, refuses the LATER identity
 *      with EVIDENCE_EXPIRED / EVIDENCE_CHANGED — zero boundary call, zero spend — and
 *      discloses the refusal against the row ordinal.
 *   6. Missing segment still fails exactly as before, with no guess from the file.
 *
 * No `.iips-data` exists in the repository, so the default loader is ABSENT by
 * construction. No market request is made: the quote boundary is a fake that records the
 * identity it was asked for.
 *
 * @vitest-environment node
 */
import { afterEach, describe, expect, it } from 'vitest';
import type httpTypes from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import {
  PORTFOLIO_VALUATION_PATH,
  handlePortfolioValuationRequest,
  type PortfolioValuationRouteDeps,
  type ValuationHoldingInput,
} from './portfolioValuationTransport';
import type { ValuationReaders } from './portfolioValuationReaders';
import type { RevisionQuoteReadOutcome } from '../market-data/dhanRevisionCoverage';
import {
  CURRENT_LISTING_EVIDENCE_FILE_NAME,
  CURRENT_LISTING_EVIDENCE_SCHEMA,
  resolveCurrentListingEvidenceMarkerPath,
  type CurrentListingEvidenceEntry,
  type CurrentListingEvidenceLoad,
} from './currentListingEvidence';

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length > 0) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

const ISIN = 'INE415A01038';
const OTHER_ISIN = 'INE000000005';
const STORED_EQ = `ISIN:${ISIN}:EQ`;
const STORED_BE = `ISIN:${ISIN}:BE`;
const OTHER_STORED_EQ = `ISIN:${OTHER_ISIN}:EQ`;
const REQUEST_BE = STORED_BE;
/** The fixture capture instant (2026-12-17T04:20:16.522Z = 09:50 IST, a trading day). */
const READ_NOW = '2026-12-17T04:20:16.522Z';
const PORTFOLIO_DIGEST = '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f';

function holding(overrides: Partial<ValuationHoldingInput> = {}): ValuationHoldingInput {
  return {
    rowId: 'row-1',
    symbol: 'AGI',
    companyId: `ISIN:${ISIN}`,
    securityId: STORED_EQ,
    quantity: 10,
    storedCurrentPrice: 240,
    storedMarketValue: 2400,
    storedWeightPercentage: 100,
    active: true,
    governedSegment: 'NSE_EQ',
    ...overrides,
  };
}

interface RecordedScope {
  readonly companyId: string;
  readonly securityId: string;
  readonly exchangeSegment: 'NSE_EQ' | 'BSE_EQ';
}

/**
 * A fake reader that records every identity the engine asked about. `advance` runs on
 * each dispatch — the seam a mid-read clock (expiry, exchange-local date flip) is built
 * on. The GOOD outcome carries a full view so a served row actually values.
 */
function transitionReaders(
  advance?: () => void,
  beUnavailable = false,
  freshnessAdvance?: () => void,
): ValuationReaders & { readonly scopes: RecordedScope[]; readonly freshnessCalls: RecordedScope[] } {
  const scopes: RecordedScope[] = [];
  const freshnessCalls: RecordedScope[] = [];
  const readers: ValuationReaders = {
    readId: 'transition-test-read',
    beginRead: () => {},
    entriesByIdentity: () => new Map(),
    readers: {
      now: () => new Date(READ_NOW),
      readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => {
        scopes.push({
          companyId: scope.companyId,
          securityId: scope.securityId,
          exchangeSegment: scope.exchangeSegment as 'NSE_EQ' | 'BSE_EQ',
        });
        if (beUnavailable && scope.securityId === REQUEST_BE) {
          return { ok: false, code: 'TRANSPORT_ERROR', message: 'synthetic: no answer for this identity', identityFailure: false };
        }
        advance?.();
        return {
          ok: true,
          view: {
            freshness: 'SNAPSHOT',
            qualityState: 'GOOD',
            asOf: '2026-12-17T04:15:00Z',
            receivedAt: '2026-12-17T04:15:01Z',
            evaluatedAt: '2026-12-17T04:15:02Z',
            quote: {
              companyId: `ISIN:${ISIN}`, symbol: 'AGI', exchange: 'NSE', currency: 'INR',
              ltp: 137.25, open: 137.25, high: 137.25, low: 137.25, previousClose: 137.25,
              volume: 0, change: 0, pctChange: 0, bid: null, ask: null,
            },
            securityId: scope.securityId,
            provenance: { sourceClassification: 'EXCHANGE', dataVersion: 'v1', lineageHash: 'abc', vendorTier: 'T1' },
            providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
            freshnessStatus: null,
            freshnessStatusFailure: null,
          },
        } as never;
      },
      readFreshness: async (query) => {
        freshnessCalls.push({
          companyId: query.companyId,
          securityId: query.securityId,
          exchangeSegment: query.exchangeSegment as 'NSE_EQ' | 'BSE_EQ',
        });
        freshnessAdvance?.();
        return {
          ok: true,
          status: {
            domain: 'D01_QUOTES', cacheState: 'HIT', asOf: '2026-12-17T04:15:00Z',
            timestampEvidence: 'PROVIDER', receivedAt: null, evaluatedAt: '2026-12-17T04:15:02Z',
            observationEvaluatedAt: null, thresholdSeconds: 900, ageSeconds: 10, verdict: 'GOOD',
            staleConcessionActive: false, suppressExecution: false, eligibleForUse: true,
            lastRefresh: { outcome: 'SUCCESS', lastFailure: null },
          } as never,
        };
      },
    },
    diagnostics: () => ({
      calls: scopes.map((scope) => ({
        ...scope,
        quoteOutcome: (beUnavailable && scope.securityId === REQUEST_BE ? 'UNAVAILABLE' : 'CURRENT') as 'UNAVAILABLE' | 'CURRENT',
        failureCode: (beUnavailable && scope.securityId === REQUEST_BE ? 'TRANSPORT_ERROR' : null) as string | null,
        dispatched: true,
        notAttempted: false,
        freshnessRead: !(beUnavailable && scope.securityId === REQUEST_BE),
      })),
      quoteDispatches: scopes.length,
      rateLimited: false,
      transportConfigured: true,
      transportFailureCode: null,
    }),
  };
  return Object.assign(readers, { scopes, freshnessCalls });
}

/** A controllable clock shared by the route (asOf) and the dispatch guard. */
function sharedClock(initialIso: string) {
  const state = { tick: Date.parse(initialIso) };
  return {
    now: () => new Date(state.tick),
    advanceTo: (iso: string) => {
      state.tick = Date.parse(iso);
    },
  };
}

interface EvidenceOverrides {
  readonly isins?: readonly string[];
  readonly series?: string;
  readonly retrievedAt?: string;
  readonly validUntil?: string;
  readonly asOfDate?: string;
  readonly entries?: CurrentListingEvidenceEntry[];
}

function evidence(overrides: EvidenceOverrides = {}): CurrentListingEvidenceLoad {
  const isins = overrides.isins ?? [ISIN];
  const entries: CurrentListingEvidenceEntry[] =
    overrides.entries ??
    isins.map((isin) => ({
      isin,
      exchange: 'NSE' as const,
      series: overrides.series ?? 'EQ',
      effectiveFrom: '2026-01-01',
      effectiveTo: null as string | null,
      evidenceRef: 'exchange-notice/fixture',
      evidenceDigest: 'a'.repeat(64),
    }));
  return {
    state: 'USABLE',
    path: '/fictional/current-listing-evidence.json',
    digest: 'b'.repeat(64),
    retrievedAt: overrides.retrievedAt ?? '2026-12-16T10:00:00.000Z',
    validUntil: overrides.validUntil ?? '2026-12-31T23:59:59.000Z',
    asOfDate: overrides.asOfDate ?? READ_NOW.slice(0, 10),
    entries,
  };
}

function unusableEvidence(): CurrentListingEvidenceLoad {
  return {
    state: 'UNUSABLE',
    path: '/fictional/current-listing-evidence.json',
    digest: 'f'.repeat(64),
    issues: [{ code: 'NOT_JSON', subject: 'FILE', detail: 'the evidence file is not valid JSON.' }],
  };
}

function depsWith(overrides: Partial<PortfolioValuationRouteDeps> = {}): PortfolioValuationRouteDeps {
  const readers = transitionReaders();
  return {
    env: {},
    isOwnerContextEstablished: () => true,
    listPortfolios: async () => [{ portfolioId: 'PF-1', lastUpdated: '2026-11-22T10:00:00.000Z', revision: 5 }],
    readPortfolio: async () => ({
      revision: 5,
      provenanceDigest: PORTFOLIO_DIGEST,
      capturedAt: '2026-11-22T10:16:40Z',
      holdings: [holding()],
    }),
    createReaders: () => readers,
    now: () => new Date(READ_NOW),
    ...overrides,
  };
}

interface Result {
  readonly status: number;
  readonly json: () => Record<string, any>;
  readonly scopes: readonly RecordedScope[];
}

async function callWith(depsOverride: PortfolioValuationRouteDeps): Promise<Result> {
  const readers = (depsOverride.createReaders ?? (() => transitionReaders()))() as ValuationReaders & {
    scopes: RecordedScope[];
  };
  const deps: PortfolioValuationRouteDeps = { ...depsOverride, createReaders: () => readers };
  const state = { status: 0, body: '' };
  const res = {
    headersSent: false,
    destroyed: false,
    setHeader() {},
    writeHead(status: number) { state.status = status; return this; },
    end(payload?: string) {
      state.body = payload ?? '';
      (this as unknown as { headersSent: boolean }).headersSent = true;
    },
  } as unknown as httpTypes.ServerResponse;
  const chunks = [Buffer.from('{}')];
  const req = {
    method: 'POST',
    url: PORTFOLIO_VALUATION_PATH,
    on(event: string, handler: (arg?: unknown) => void) {
      if (event === 'data') { for (const chunk of chunks) handler(chunk); }
      if (event === 'end') handler();
      return this;
    },
    destroy() {},
  } as unknown as httpTypes.IncomingMessage;
  await handlePortfolioValuationRequest(req, res, deps);
  return {
    status: state.status,
    json: () => JSON.parse(state.body) as Record<string, any>,
    scopes: readers.scopes,
  };
}

describe('portfolio valuation — request identity selection across the read', () => {
  it('defaults to ABSENT (never configured): every stored identity is requested unchanged and the disclosure says so', async () => {
    const result = await callWith(depsWith());
    expect(result.status).toBe(200);
    const response = result.json();
    const body = response.view;
    expect(body.rows).toHaveLength(1);
    expect(body.rows[0].identity.securityId).toBe(STORED_EQ);
    expect(result.scopes.map((scope) => [scope.securityId, scope.exchangeSegment])).toEqual([[STORED_EQ, 'NSE_EQ']]);
    expect(response.evidence).toEqual({ state: 'ABSENT', digest: null, decidedAt: READ_NOW, issues: [], rows: [] });
  });

  it('verified BE-only: the request carries the evidence series, the row keeps its stored identity, and the transition is disclosed', async () => {
    const readers = transitionReaders();
    const result = await callWith(depsWith({ createReaders: () => readers, loadCurrentListingEvidence: () => evidence({ series: 'BE' }) }));
    expect(result.status).toBe(200);
    const response = result.json();
    const body = response.view;
    expect(body.rows).toHaveLength(1);
    expect(body.rows[0].identity.securityId).toBe(STORED_BE);
    // The stored revision facts are untouched — a transition never rewrites the holding.
    expect(body.rows[0].stored).toEqual({ currentPrice: 240, marketValue: 2400, weightPct: 100 });
    expect(result.scopes.map((scope) => [scope.securityId, scope.exchangeSegment])).toEqual([[STORED_BE, 'NSE_EQ']]);
    // The disclosure binds the decision to one version of the control — and nothing else.
    expect(response.evidence).toEqual({
      state: 'USABLE',
      digest: 'b'.repeat(64),
      decidedAt: READ_NOW,
      issues: [],
      rows: [
        {
          ordinal: 0,
          decision: 'TRANSITIONED',
          reason: 'CURRENT_SERIES_DIFFERS',
          detail: 'in-force evidence names a different current series, so the request used the evidence series',
          securityId: STORED_BE,
        },
      ],
    });
    expect(JSON.stringify(response.evidence)).not.toContain('/fictional');
    expect(readers.freshnessCalls).toHaveLength(1); // the normal path still reads freshness
  });

  it('current price unavailable for the transitioned identity: the row stays visible and unvalued with the exact reason', async () => {
    const readers = transitionReaders(undefined, true);
    const result = await callWith(
      depsWith({ createReaders: () => readers, loadCurrentListingEvidence: () => evidence({ series: 'BE' }) }),
    );
    expect(result.status).toBe(200);
    const response = result.json();
    const body = response.view;
    // The evidence was fine, so the BE side WAS dispatched — it just could not be served.
    expect(result.scopes.map((scope) => scope.securityId)).toEqual([STORED_BE]);
    const row = body.rows[0];
    expect(row.identity.securityId).toBe(STORED_BE);
    expect(row.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(row.valuation.readError.code).toBe('TRANSPORT_ERROR');
    expect(response.read.identitiesAttempted).toBe(1);
    expect(response.read.identitiesServed).toBe(0);
    expect(response.read.identitiesOtherUnavailable).toBe(1);
    expect(response.evidence.rows[0].decision).toBe('TRANSITIONED');
    // A base-reader failure is not an evidence discard: freshness still runs.
    expect(readers.freshnessCalls).toHaveLength(1);
  });

  it('an identity the file does not speak for is dispatched exactly as before', async () => {
    const result = await callWith(depsWith({ loadCurrentListingEvidence: () => evidence({ isins: [OTHER_ISIN] }) }));
    expect(result.status).toBe(200);
    const response = result.json();
    const body = response.view;
    expect(body.rows[0].identity.securityId).toBe(STORED_EQ);
    expect(result.scopes.map((scope) => scope.securityId)).toEqual([STORED_EQ]);
    expect(response.evidence.rows).toEqual([]);
  });

  it('ambiguity withholds BOTH sides: zero dispatches even though the fake reader would have returned GOOD', async () => {
    const conflicting = evidence({
      entries: [
        { isin: ISIN, exchange: 'NSE', series: 'EQ', effectiveFrom: '2026-01-01', effectiveTo: null, evidenceRef: 'r1', evidenceDigest: 'a'.repeat(64) },
        { isin: ISIN, exchange: 'NSE', series: 'BE', effectiveFrom: '2026-01-01', effectiveTo: null, evidenceRef: 'r2', evidenceDigest: 'c'.repeat(64) },
      ] as CurrentListingEvidenceEntry[],
    });
    const result = await callWith(depsWith({ loadCurrentListingEvidence: () => conflicting }));
    expect(result.status).toBe(200);
    const response = result.json();
    const body = response.view;
    // The old identity must not be dispatched: no boundary scope at all.
    expect(result.scopes).toEqual([]);
    const row = body.rows[0];
    expect(row.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(row.valuation.readError.code).toBe('EVIDENCE_AMBIGUOUS');
    expect(response.read.identitiesAttempted).toBe(0);
    expect(response.read.identitiesNotAttempted).toBe(1);
    expect(response.evidence.rows).toEqual([
      {
        ordinal: 0,
        decision: 'WITHHELD',
        reason: 'AMBIGUOUS_CURRENT_ENTRIES',
        detail: 'conflicting current-listing evidence covers this identity, so both sides were withheld',
        securityId: STORED_EQ,
      },
    ]);
  });

  it('structurally unusable evidence withholds every identity: zero dispatches, visible refusal, safe disclosure', async () => {
    const result = await callWith(
      depsWith({
        loadCurrentListingEvidence: () => ({
          state: 'UNUSABLE' as const,
          path: '/fictional/current-listing-evidence.json',
          digest: 'f'.repeat(64),
          issues: [{ code: 'NOT_JSON' as const, subject: 'FILE', detail: 'the evidence file is not valid JSON.' }],
        }),
      }),
    );
    expect(result.status).toBe(200);
    const response = result.json();
    const body = response.view;
    expect(result.scopes).toEqual([]);
    const row = body.rows[0];
    expect(row.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(row.valuation.readError.code).toBe('EVIDENCE_UNUSABLE');
    expect(response.read.identitiesNotAttempted).toBe(1);
    expect(response.evidence.state).toBe('UNUSABLE');
    expect(response.evidence.digest).toBe('f'.repeat(64));
    expect(response.evidence.issues).toEqual([{ code: 'NOT_JSON', subject: 'FILE', detail: 'the evidence file is not valid JSON.' }]);
    expect(JSON.stringify(response.evidence)).not.toContain('/fictional');
  });

  it('stale evidence withholds the covered identity instead of re-dispatching the old EQ side', async () => {
    const staleLoad: CurrentListingEvidenceLoad = {
      ...evidence(),
      state: 'STALE',
      validUntil: '2026-12-16T12:00:00.000Z',
      issues: [{ code: 'EVIDENCE_STALE', subject: 'FILE', detail: 'past validUntil' }],
    };
    const result = await callWith(depsWith({ loadCurrentListingEvidence: () => staleLoad }));
    expect(result.status).toBe(200);
    const response = result.json();
    const body = response.view;
    expect(result.scopes).toEqual([]);
    expect(body.rows[0].valuation.readError.code).toBe('EVIDENCE_STALE');
    expect(response.evidence.state).toBe('STALE');
    expect(response.evidence.rows[0].decision).toBe('WITHHELD');
    expect(response.evidence.rows[0].reason).toBe('EVIDENCE_STALE');
  });

  it('an unresolved segment is never filled in from the file, and nothing is dispatched', async () => {
    const result = await callWith(
      depsWith({
        loadCurrentListingEvidence: () => evidence({ series: 'BE' }),
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: PORTFOLIO_DIGEST,
          capturedAt: '2026-11-22T10:16:40Z',
          holdings: [holding({ governedSegment: null, securityId: null, storedRowExchange: null })],
        }),
      }),
    );
    expect(result.status).toBe(200);
    const response = result.json();
    const body = response.view;
    expect(body.rows).toHaveLength(1);
    // The segment hole stays a segment hole, exactly as the engine reports it.
    expect(body.rows[0].valuation.status).toBe('IDENTITY_UNRESOLVED');
    // And the file's BE claim is never used to fill the identity hole.
    expect(body.rows[0].identity.securityId).toBeNull();
  });

  it('evidence updated back to EQ rolls the request back to the stored identity, with the holding untouched', async () => {
    const beReaders = transitionReaders();
    const first = await callWith(
      depsWith({ createReaders: () => beReaders, loadCurrentListingEvidence: () => evidence({ series: 'BE' }) }),
    );
    expect(first.json().view.rows[0].identity.securityId).toBe(STORED_BE);

    const eqReaders = transitionReaders();
    const second = await callWith(
      depsWith({ createReaders: () => eqReaders, loadCurrentListingEvidence: () => evidence({ series: 'EQ' }) }),
    );
    const body = second.json().view;
    expect(body.rows[0].identity.securityId).toBe(STORED_EQ);
    // The row key is derived from the STORED identity, so it is identical across the
    // transition and the rollback: the revision's row identity is never rewritten.
    expect(body.rows[0].holdingKey).toBe(first.json().view.rows[0].holdingKey);
    expect(body.rows[0].stored).toEqual({ currentPrice: 240, marketValue: 2400, weightPct: 100 });
    expect(eqReaders.scopes.map((scope) => scope.securityId)).toEqual([STORED_EQ]);
    expect(beReaders.scopes.map((scope) => scope.securityId)).toEqual([STORED_BE]);
  });

  it('a clock crossing validUntil DURING the later quote discards it: dispatched, then refused', async () => {
    const clock = sharedClock(READ_NOW);
    // The clock advances only once the SECOND identity is inside its quote call — the
    // first quote completes under a valid control, the second outlives it mid-read.
    let baseCalls = 0;
    const readers = transitionReaders(() => {
      baseCalls += 1;
      if (baseCalls >= 2) clock.advanceTo('2026-12-17T04:20:26.522Z');
    });
    const expiring = evidence({
      isins: [ISIN, OTHER_ISIN],
      retrievedAt: '2026-12-17T04:00:00.000Z',
      validUntil: '2026-12-17T04:20:21.522Z', // five seconds after the read instant
    });
    const first = holding({ rowId: 'row-1', storedWeightPercentage: 60 });
    const second = holding({
      rowId: 'row-2',
      symbol: 'OTH',
      companyId: `ISIN:${OTHER_ISIN}`,
      securityId: OTHER_STORED_EQ,
      storedWeightPercentage: 40,
    });

    const result = await callWith(
      depsWith({
        createReaders: () => readers,
        loadCurrentListingEvidence: () => expiring,
        now: clock.now,
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: PORTFOLIO_DIGEST,
          capturedAt: '2026-11-22T10:16:40Z',
          holdings: [first, second],
        }),
      }),
    );

    expect(result.status).toBe(200);
    const response = result.json();
    const body = response.view;
    // Both identities reached the boundary (the second raced expiry inside its own call
    // and was discarded on the way back — never valued, never hidden).
    expect(result.scopes.map((scope) => scope.securityId)).toEqual([STORED_EQ, OTHER_STORED_EQ]);
    // The discarded identity never reads freshness; the served one still does.
    expect(readers.freshnessCalls).toHaveLength(1);
    expect(body.rows[0].valuation.status).toBe('VALUED');
    const refused = body.rows[1];
    expect(refused.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(refused.valuation.readError.code).toBe('EVIDENCE_EXPIRED');
    expect(refused.valuation.readError.dispatched).toBe(true);
    expect(refused.valuation.readError.notAttempted).toBe(false);
    expect(response.read.identitiesAttempted).toBe(2);
    expect(response.read.identitiesServed).toBe(1);
    expect(response.read.identitiesNotAttempted).toBe(0);
    expect(response.read.identitiesOtherUnavailable).toBe(1);
    expect(response.read.quoteDispatches).toBe(2);
    // The refusal is disclosed against the row ordinal that never built a disclosure row.
    expect(response.evidence.state).toBe('USABLE');
    expect(response.evidence.rows).toEqual([
      {
        ordinal: 1,
        decision: 'WITHHELD',
        reason: 'EVIDENCE_EXPIRED',
        detail: 'the current-listing evidence expired during this read, so the request was withheld',
        securityId: OTHER_STORED_EQ,
      },
    ]);
  });

  it('an exchange-local date flip inside the later quote discards it with EVIDENCE_CHANGED', async () => {
    const clock = sharedClock('2026-12-16T12:00:00.000Z'); // 17:30 IST on the 16th
    // Flip the exchange-local date only once the SECOND identity is inside its quote.
    let baseCalls = 0;
    const readers = transitionReaders(() => {
      baseCalls += 1;
      if (baseCalls >= 2) clock.advanceTo('2026-12-17T04:00:00.000Z');
    });
    // EQ was in force through the 16th (IST); BE opens on the 17th (IST).
    const flipping = evidence({
      isins: [ISIN, OTHER_ISIN],
      asOfDate: '2026-12-16',
      retrievedAt: '2026-12-15T10:00:00.000Z',
      entries: [ISIN, OTHER_ISIN].flatMap((isin) => [
        { isin, exchange: 'NSE' as const, series: 'EQ', effectiveFrom: '2026-01-01', effectiveTo: '2026-12-16', evidenceRef: 'r1', evidenceDigest: 'a'.repeat(64) },
        { isin, exchange: 'NSE' as const, series: 'BE', effectiveFrom: '2026-12-17', effectiveTo: null, evidenceRef: 'r2', evidenceDigest: 'c'.repeat(64) },
      ]) as CurrentListingEvidenceEntry[],
    });
    const first = holding({ rowId: 'row-1', storedWeightPercentage: 60 });
    const second = holding({
      rowId: 'row-2',
      symbol: 'OTH',
      companyId: `ISIN:${OTHER_ISIN}`,
      securityId: OTHER_STORED_EQ,
      storedWeightPercentage: 40,
    });

    const result = await callWith(
      depsWith({
        createReaders: () => readers,
        loadCurrentListingEvidence: () => flipping,
        now: clock.now,
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: PORTFOLIO_DIGEST,
          capturedAt: '2026-11-22T10:16:40Z',
          holdings: [first, second],
        }),
      }),
    );

    expect(result.status).toBe(200);
    const response = result.json();
    const body = response.view;
    // Both dispatched; the second was discarded when the exchange-local date flipped
    // inside its quote call.
    expect(result.scopes.map((scope) => scope.securityId)).toEqual([STORED_EQ, OTHER_STORED_EQ]);
    expect(readers.freshnessCalls).toHaveLength(1);
    expect(body.rows[0].valuation.status).toBe('VALUED');
    const refused = body.rows[1];
    expect(refused.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(refused.valuation.readError.code).toBe('EVIDENCE_CHANGED');
    expect(refused.valuation.readError.dispatched).toBe(true);
    expect(response.read.identitiesAttempted).toBe(2);
    expect(response.read.identitiesServed).toBe(1);
    expect(response.read.identitiesNotAttempted).toBe(0);
    expect(response.read.quoteDispatches).toBe(2);
    expect(response.evidence.rows).toEqual([
      {
        ordinal: 1,
        decision: 'WITHHELD',
        reason: 'EVIDENCE_CHANGED',
        detail: 'the current-listing decision changed during this read, so the request was withheld',
        securityId: OTHER_STORED_EQ,
      },
    ]);
  });

  it('guard lookup survives WHITESPACE IN THE COMPANY ID: corrupt evidence still withholds', async () => {
    const result = await callWith(
      depsWith({
        loadCurrentListingEvidence: () => unusableEvidence(),
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: PORTFOLIO_DIGEST,
          capturedAt: '2026-11-22T10:16:40Z',
          holdings: [holding({ companyId: `  ISIN:${ISIN}  ` })],
        }),
      }),
    );
    expect(result.status).toBe(200);
    // The engine accepts a trimmed company id — and so must the guard: zero dispatch.
    expect(result.scopes).toEqual([]);
    const response = result.json();
    expect(response.view.rows[0].valuation.readError.code).toBe('EVIDENCE_UNUSABLE');
    expect(response.read.identitiesAttempted).toBe(0);
    expect(response.evidence.rows[0]).toMatchObject({ ordinal: 0, decision: 'WITHHELD', reason: 'EVIDENCE_UNUSABLE' });
  });

  it('guard lookup survives WHITESPACE IN THE SECURITY ID: corrupt evidence still withholds', async () => {
    const result = await callWith(
      depsWith({
        loadCurrentListingEvidence: () => unusableEvidence(),
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: PORTFOLIO_DIGEST,
          capturedAt: '2026-11-22T10:16:40Z',
          holdings: [holding({ securityId: `   ${STORED_EQ}   ` })],
        }),
      }),
    );
    expect(result.status).toBe(200);
    expect(result.scopes).toEqual([]);
    const row = result.json().view.rows[0];
    expect(row.valuation.readError.code).toBe('EVIDENCE_UNUSABLE');
    // The row reports the trimmed identity the engine validated, not the raw padding.
    expect(row.identity.securityId).toBe(STORED_EQ);
  });

  it('guard lookup survives a LOWERCASE ISIN: corrupt evidence still withholds', async () => {
    const lowerStored = `ISIN:${ISIN.toLowerCase()}:EQ`;
    const result = await callWith(
      depsWith({
        loadCurrentListingEvidence: () => unusableEvidence(),
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: PORTFOLIO_DIGEST,
          capturedAt: '2026-11-22T10:16:40Z',
          holdings: [holding({ securityId: lowerStored })],
        }),
      }),
    );
    expect(result.status).toBe(200);
    expect(result.scopes).toEqual([]);
    const row = result.json().view.rows[0];
    expect(row.valuation.readError.code).toBe('EVIDENCE_UNUSABLE');
    expect(row.identity.securityId).toBe(lowerStored); // the engine preserves the letter case
  });

  it('once configured, a MISSING evidence file withholds instead of reverting to the stored EQ identity', async () => {
    const root = mkdtempSync(join(tmpdir(), 'iips-evidence-route-'));
    tempDirs.push(root);
    const dir = join(resolve(root), 'investment', 'identity');
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, CURRENT_LISTING_EVIDENCE_FILE_NAME),
      JSON.stringify({
        schema: CURRENT_LISTING_EVIDENCE_SCHEMA,
        retrievedAt: '2026-12-16T10:00:00.000Z',
        validUntil: '2026-12-31T23:59:59.000Z',
        entries: [
          {
            isin: ISIN,
            exchange: 'NSE',
            series: 'BE',
            effectiveFrom: '2026-01-01',
            effectiveTo: null,
            evidenceRef: 'exchange-notice/fixture',
            evidenceDigest: 'a'.repeat(64),
          },
        ],
      }),
      'utf8',
    );
    const env = { IIPS_DATA_DIR: root };

    // Read 1 through the REAL loader: the BE transition applies and the marker is written.
    const firstReaders = transitionReaders();
    const first = await callWith(depsWith({ env, createReaders: () => firstReaders }));
    expect(first.status).toBe(200);
    expect(first.scopes.map((scope) => scope.securityId)).toEqual([STORED_BE]);
    expect(first.json().evidence.state).toBe('USABLE');
    expect(existsSync(resolveCurrentListingEvidenceMarkerPath(root, {}))).toBe(true);

    // The evidence file disappears (deleted or mislaid) before the next read.
    rmSync(join(dir, CURRENT_LISTING_EVIDENCE_FILE_NAME));

    const secondReaders = transitionReaders();
    const second = await callWith(depsWith({ env, createReaders: () => secondReaders }));
    expect(second.status).toBe(200);
    // NOT the never-configured path: nothing at all is dispatched for the stored identity.
    expect(second.scopes).toEqual([]);
    const response = second.json();
    const row = response.view.rows[0];
    expect(row.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(row.valuation.readError.code).toBe('EVIDENCE_UNUSABLE');
    expect(row.identity.securityId).toBe(STORED_EQ);
    expect(response.evidence.state).toBe('UNUSABLE');
    expect(response.evidence.issues.some((issue) => issue.code === 'EVIDENCE_FILE_MISSING')).toBe(true);
    expect(response.evidence.rows).toEqual([
      {
        ordinal: 0,
        decision: 'WITHHELD',
        reason: 'EVIDENCE_UNUSABLE',
        detail: 'the current-listing evidence file is defective, so the identity was withheld',
        securityId: STORED_EQ,
      },
    ]);
  });

  it('a planned TRANSITION withheld at dispatch discloses the FINAL result with the plan preserved', async () => {
    const clock = sharedClock(READ_NOW);
    // Expire the control during the FIRST quote, so the second (planned BE) identity is
    // refused at dispatch — never sent, and never described as if it had been.
    let baseCalls = 0;
    const readers = transitionReaders(() => {
      baseCalls += 1;
      if (baseCalls >= 1) clock.advanceTo('2026-12-17T04:20:26.522Z');
    });
    const expiring = evidence({
      retrievedAt: '2026-12-17T04:00:00.000Z',
      validUntil: '2026-12-17T04:20:21.522Z',
      entries: [
        { isin: OTHER_ISIN, exchange: 'NSE', series: 'EQ', effectiveFrom: '2026-01-01', effectiveTo: null, evidenceRef: 'r1', evidenceDigest: 'a'.repeat(64) },
        { isin: ISIN, exchange: 'NSE', series: 'BE', effectiveFrom: '2026-01-01', effectiveTo: null, evidenceRef: 'r2', evidenceDigest: 'b'.repeat(64) },
      ] as CurrentListingEvidenceEntry[],
    });
    const matches = holding({ rowId: 'row-1', companyId: `ISIN:${OTHER_ISIN}`, securityId: OTHER_STORED_EQ, storedWeightPercentage: 60 });
    const planned = holding({ rowId: 'row-2', storedWeightPercentage: 40 });

    const result = await callWith(
      depsWith({
        createReaders: () => readers,
        loadCurrentListingEvidence: () => expiring,
        now: clock.now,
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: PORTFOLIO_DIGEST,
          capturedAt: '2026-11-22T10:16:40Z',
          holdings: [matches, planned],
        }),
      }),
    );

    expect(result.status).toBe(200);
    const response = result.json();
    const body = response.view;
    // Only the first identity reached the boundary; the planned BE request never left.
    expect(result.scopes.map((scope) => scope.securityId)).toEqual([OTHER_STORED_EQ]);
    // The planned row never dispatched (engine skips freshness); the discarded first row
    // skips it too — zero freshness work for identities with no usable quote.
    expect(readers.freshnessCalls).toHaveLength(0);
    expect(body.rows[1].identity.securityId).toBe(STORED_BE);
    expect(body.rows[1].valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(body.rows[1].valuation.readError.code).toBe('EVIDENCE_EXPIRED');
    expect(body.rows[1].valuation.readError.notAttempted).toBe(true);
    expect(response.read.identitiesAttempted).toBe(1);
    expect(response.read.identitiesNotAttempted).toBe(1);
    expect(response.read.quoteDispatches).toBe(1);
    // The disclosure states the FINAL result for the planned row, with the discarded plan.
    expect(response.evidence.rows).toEqual([
      {
        ordinal: 0,
        decision: 'WITHHELD',
        reason: 'EVIDENCE_EXPIRED',
        detail: 'the current-listing evidence expired during this read, so the request was withheld',
        securityId: OTHER_STORED_EQ,
      },
      {
        ordinal: 1,
        decision: 'WITHHELD',
        reason: 'EVIDENCE_EXPIRED',
        detail: 'the current-listing evidence expired during this read, so the request was withheld',
        securityId: STORED_BE,
        planned: {
          decision: 'TRANSITIONED',
          reason: 'CURRENT_SERIES_DIFFERS',
          securityId: STORED_BE,
        },
      },
    ]);
  });

  it('a clock crossing validUntil inside the ONLY quote discloses the discard instead of a valuation', async () => {
    const clock = sharedClock(READ_NOW);
    const readers = transitionReaders(() => clock.advanceTo('2026-12-17T04:20:26.522Z'));
    const expiring = evidence({
      isins: [ISIN],
      retrievedAt: '2026-12-17T04:00:00.000Z',
      validUntil: '2026-12-17T04:20:21.522Z',
    });
    const result = await callWith(
      depsWith({
        createReaders: () => readers,
        loadCurrentListingEvidence: () => expiring,
        now: clock.now,
      }),
    );
    expect(result.status).toBe(200);
    const response = result.json();
    const row = response.view.rows[0];
    // The request WAS sent (truthful provenance) but the observation is discarded.
    expect(result.scopes.map((scope) => scope.securityId)).toEqual([STORED_EQ]);
    expect(readers.freshnessCalls).toHaveLength(0);
    expect(row.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(row.valuation.readError.code).toBe('EVIDENCE_EXPIRED');
    expect(row.valuation.readError.dispatched).toBe(true);
    expect(response.read.identitiesAttempted).toBe(1);
    expect(response.read.identitiesServed).toBe(0);
    expect(response.read.identitiesNotAttempted).toBe(0);
    expect(response.read.identitiesOtherUnavailable).toBe(1);
    expect(response.read.quoteDispatches).toBe(1);
    expect(response.evidence.rows).toEqual([
      {
        ordinal: 0,
        decision: 'WITHHELD',
        reason: 'EVIDENCE_EXPIRED',
        detail: 'the current-listing evidence expired during this read, so the request was withheld',
        securityId: STORED_EQ,
      },
    ]);
  });

  it('duplicate holdings sharing one identity: ONE dispatch serves both rows, both disclosed', async () => {
    const result = await callWith(
      depsWith({
        loadCurrentListingEvidence: () => evidence({ series: 'BE' }),
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: PORTFOLIO_DIGEST,
          capturedAt: '2026-11-22T10:16:40Z',
          holdings: [holding({ rowId: 'row-1', storedWeightPercentage: 60 }), holding({ rowId: 'row-2', storedWeightPercentage: 40 })],
        }),
      }),
    );
    expect(result.status).toBe(200);
    const response = result.json();
    expect(result.scopes.map((scope) => scope.securityId)).toEqual([STORED_BE]);
    expect(response.view.rows.map((row) => row.valuation.status)).toEqual(['VALUED', 'VALUED']);
    expect(response.read.quoteDispatches).toBe(1);
    expect(response.evidence.rows.map((row) => [row.ordinal, row.decision])).toEqual([
      [0, 'TRANSITIONED'],
      [1, 'TRANSITIONED'],
    ]);
  });

  it('duplicate holdings under corrupt evidence: ONE refusal covers both rows, both disclosed', async () => {
    const result = await callWith(
      depsWith({
        loadCurrentListingEvidence: () => unusableEvidence(),
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: PORTFOLIO_DIGEST,
          capturedAt: '2026-11-22T10:16:40Z',
          holdings: [holding({ rowId: 'row-1', storedWeightPercentage: 60 }), holding({ rowId: 'row-2', storedWeightPercentage: 40 })],
        }),
      }),
    );
    expect(result.status).toBe(200);
    const response = result.json();
    expect(result.scopes).toEqual([]);
    expect(response.view.rows.map((row) => row.valuation.readError.code)).toEqual(['EVIDENCE_UNUSABLE', 'EVIDENCE_UNUSABLE']);
    expect(response.read.identitiesAttempted).toBe(0);
    expect(response.evidence.rows.map((row) => [row.ordinal, row.decision])).toEqual([
      [0, 'WITHHELD'],
      [1, 'WITHHELD'],
    ]);
  });

  it('rows reaching ONE identity with DIFFERENT decisions are refused conservatively (conflict)', async () => {
    const result = await callWith(
      depsWith({
        loadCurrentListingEvidence: () => evidence({ series: 'BE' }),
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: PORTFOLIO_DIGEST,
          capturedAt: '2026-11-22T10:16:40Z',
          // row-1 stores EQ (would transition to BE); row-2 already stores BE (matches).
          // Both resolve to the same dispatch identity but disagree about the decision.
          holdings: [holding({ rowId: 'row-1', storedWeightPercentage: 60 }), holding({ rowId: 'row-2', securityId: STORED_BE, storedWeightPercentage: 40 })],
        }),
      }),
    );
    expect(result.status).toBe(200);
    const response = result.json();
    expect(result.scopes).toEqual([]);
    expect(response.view.rows.map((row) => row.valuation.readError.code)).toEqual([
      'EVIDENCE_RECORD_CONFLICT',
      'EVIDENCE_RECORD_CONFLICT',
    ]);
    const rows = response.evidence.rows;
    expect(rows.map((row) => [row.ordinal, row.decision])).toEqual([
      [0, 'WITHHELD'],
      [1, 'WITHHELD'],
    ]);
    expect(rows[0]!.planned).toEqual({ decision: 'TRANSITIONED', reason: 'CURRENT_SERIES_DIFFERS', securityId: STORED_BE });
  });

  it('evidence expiring DURING the freshness read is discarded before valuation', async () => {
    const clock = sharedClock(READ_NOW);
    const readers = transitionReaders(undefined, false, () => clock.advanceTo('2026-12-17T04:20:26.522Z'));
    const expiring = evidence({
      isins: [ISIN],
      retrievedAt: '2026-12-17T04:00:00.000Z',
      validUntil: '2026-12-17T04:20:21.522Z',
    });
    const result = await callWith(
      depsWith({
        createReaders: () => readers,
        loadCurrentListingEvidence: () => expiring,
        now: clock.now,
      }),
    );
    expect(result.status).toBe(200);
    const response = result.json();
    const row = response.view.rows[0];
    // The quote was admissible; the observation died at the final admission point.
    expect(result.scopes.map((scope) => scope.securityId)).toEqual([STORED_EQ]);
    expect(readers.freshnessCalls).toHaveLength(1); // it really happened
    expect(row.valuation.status).toBe('NOT_VALUED_STATUS_UNREADABLE');
    expect(row.valuation.readError.code).toBe('EVIDENCE_EXPIRED');
    expect(row.quote.outcome).toBe('UNAVAILABLE');
    expect(row.execution.status).toBe('ATTEMPTED_AND_ERROR'); // dispatched is the truth
    expect(response.read.identitiesAttempted).toBe(1);
    expect(response.read.identitiesServed).toBe(0);
    expect(response.read.identitiesNotAttempted).toBe(0);
    expect(response.read.quoteDispatches).toBe(1);
    expect(response.evidence.rows).toEqual([
      {
        ordinal: 0,
        decision: 'WITHHELD',
        reason: 'EVIDENCE_EXPIRED',
        detail: 'the current-listing evidence expired during this read, so the request was withheld',
        securityId: STORED_EQ,
      },
    ]);
  });

  it('an exchange-local date flip DURING the freshness read discards with EVIDENCE_CHANGED', async () => {
    const clock = sharedClock('2026-12-16T12:00:00.000Z'); // 17:30 IST on the 16th
    const readers = transitionReaders(undefined, false, () => clock.advanceTo('2026-12-17T04:00:00.000Z'));
    const flipping = evidence({
      isins: [ISIN],
      asOfDate: '2026-12-16',
      retrievedAt: '2026-12-15T10:00:00.000Z',
      entries: [
        { isin: ISIN, exchange: 'NSE', series: 'EQ', effectiveFrom: '2026-01-01', effectiveTo: '2026-12-16', evidenceRef: 'r1', evidenceDigest: 'a'.repeat(64) },
        { isin: ISIN, exchange: 'NSE', series: 'BE', effectiveFrom: '2026-12-17', effectiveTo: null, evidenceRef: 'r2', evidenceDigest: 'b'.repeat(64) },
      ] as CurrentListingEvidenceEntry[],
    });
    const result = await callWith(
      depsWith({
        createReaders: () => readers,
        loadCurrentListingEvidence: () => flipping,
        now: clock.now,
      }),
    );
    expect(result.status).toBe(200);
    const response = result.json();
    const row = response.view.rows[0];
    expect(result.scopes.map((scope) => scope.securityId)).toEqual([STORED_EQ]);
    expect(readers.freshnessCalls).toHaveLength(1);
    expect(row.valuation.status).toBe('NOT_VALUED_STATUS_UNREADABLE');
    expect(row.valuation.readError.code).toBe('EVIDENCE_CHANGED');
    expect(row.execution.status).toBe('ATTEMPTED_AND_ERROR');
    expect(response.evidence.rows[0]).toMatchObject({ ordinal: 0, decision: 'WITHHELD', reason: 'EVIDENCE_CHANGED' });
  });

  it('duplicate identities read freshness ONCE (memoized) and both rows are discarded together', async () => {
    const clock = sharedClock(READ_NOW);
    const readers = transitionReaders(undefined, false, () => clock.advanceTo('2026-12-17T04:20:26.522Z'));
    const expiring = evidence({
      isins: [ISIN],
      retrievedAt: '2026-12-17T04:00:00.000Z',
      validUntil: '2026-12-17T04:20:21.522Z',
    });
    const result = await callWith(
      depsWith({
        createReaders: () => readers,
        loadCurrentListingEvidence: () => expiring,
        now: clock.now,
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: PORTFOLIO_DIGEST,
          capturedAt: '2026-11-22T10:16:40Z',
          holdings: [holding({ rowId: 'row-1', storedWeightPercentage: 60 }), holding({ rowId: 'row-2', storedWeightPercentage: 40 })],
        }),
      }),
    );
    expect(result.status).toBe(200);
    const response = result.json();
    expect(result.scopes).toHaveLength(1);
    expect(readers.freshnessCalls).toHaveLength(1); // one identity, one freshness read
    expect(response.view.rows.map((row) => row.valuation.status)).toEqual([
      'NOT_VALUED_STATUS_UNREADABLE',
      'NOT_VALUED_STATUS_UNREADABLE',
    ]);
    expect(response.read.quoteDispatches).toBe(1);
    expect(response.evidence.rows.map((row) => [row.ordinal, row.reason])).toEqual([
      [0, 'EVIDENCE_EXPIRED'],
      [1, 'EVIDENCE_EXPIRED'],
    ]);
  });

  it('a marker that cannot be written refuses the transition, and the later absence is still not ABSENT', async () => {
    const root = mkdtempSync(join(tmpdir(), 'iips-evidence-route-'));
    tempDirs.push(root);
    const dir = join(resolve(root), 'investment', 'identity');
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, CURRENT_LISTING_EVIDENCE_FILE_NAME),
      JSON.stringify({
        schema: CURRENT_LISTING_EVIDENCE_SCHEMA,
        retrievedAt: '2026-12-16T10:00:00.000Z',
        validUntil: '2026-12-31T23:59:59.000Z',
        entries: [
          {
            isin: ISIN,
            exchange: 'NSE',
            series: 'BE',
            effectiveFrom: '2026-01-01',
            effectiveTo: null,
            evidenceRef: 'exchange-notice/fixture',
            evidenceDigest: 'a'.repeat(64),
          },
        ],
      }),
      'utf8',
    );
    // Occupy the marker path: durable enablement cannot be established.
    mkdirSync(resolveCurrentListingEvidenceMarkerPath(root, {}));
    const env = { IIPS_DATA_DIR: root };

    const firstReaders = transitionReaders();
    const first = await callWith(depsWith({ env, createReaders: () => firstReaders }));
    expect(first.status).toBe(200);
    // No transition is authorized on an unproven enablement — nothing dispatched.
    expect(first.scopes).toEqual([]);
    const firstResponse = first.json();
    expect(firstResponse.evidence.state).toBe('UNUSABLE');
    expect(firstResponse.evidence.issues.some((issue) => issue.code === 'EVIDENCE_MARKER_WRITE_FAILED')).toBe(true);
    expect(firstResponse.view.rows[0].valuation.readError.code).toBe('EVIDENCE_UNUSABLE');

    // The evidence file then disappears: still not the never-configured path.
    rmSync(join(dir, CURRENT_LISTING_EVIDENCE_FILE_NAME));
    const secondReaders = transitionReaders();
    const second = await callWith(depsWith({ env, createReaders: () => secondReaders }));
    expect(second.scopes).toEqual([]);
    const secondResponse = second.json();
    expect(secondResponse.evidence.state).toBe('UNUSABLE');
    expect(secondResponse.evidence.issues.some((issue) => issue.code === 'EVIDENCE_FILE_MISSING')).toBe(true);
    expect(secondResponse.view.rows[0].valuation.readError.code).toBe('EVIDENCE_UNUSABLE');
  });
});
