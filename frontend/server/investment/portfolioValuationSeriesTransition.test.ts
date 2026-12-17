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
import { describe, expect, it } from 'vitest';
import type httpTypes from 'node:http';

import {
  PORTFOLIO_VALUATION_PATH,
  handlePortfolioValuationRequest,
  type PortfolioValuationRouteDeps,
  type ValuationHoldingInput,
} from './portfolioValuationTransport';
import type { ValuationReaders } from './portfolioValuationReaders';
import type { RevisionQuoteReadOutcome } from '../market-data/dhanRevisionCoverage';
import type { CurrentListingEvidenceEntry, CurrentListingEvidenceLoad } from './currentListingEvidence';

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
): ValuationReaders & { readonly scopes: RecordedScope[] } {
  const scopes: RecordedScope[] = [];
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
      readFreshness: async () => ({
        ok: true,
        status: {
          domain: 'D01_QUOTES', cacheState: 'HIT', asOf: '2026-12-17T04:15:00Z',
          timestampEvidence: 'PROVIDER', receivedAt: null, evaluatedAt: '2026-12-17T04:15:02Z',
          observationEvaluatedAt: null, thresholdSeconds: 900, ageSeconds: 10, verdict: 'GOOD',
          staleConcessionActive: false, suppressExecution: false, eligibleForUse: true,
          lastRefresh: { outcome: 'SUCCESS', lastFailure: null },
        } as never,
      }),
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
  return Object.assign(readers, { scopes });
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
    const result = await callWith(depsWith({ loadCurrentListingEvidence: () => evidence({ series: 'BE' }) }));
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

  it('a read that outlives validUntil refuses the LATER identity mid-read: zero spend, disclosed against the row', async () => {
    const clock = sharedClock(READ_NOW);
    const readers = transitionReaders(() => clock.advanceTo('2026-12-17T04:20:26.522Z'));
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
    // Only the first identity reached the boundary; the second was refused at dispatch time.
    expect(result.scopes.map((scope) => scope.securityId)).toEqual([STORED_EQ]);
    expect(body.rows[0].valuation.status).toBe('VALUED');
    const refused = body.rows[1];
    expect(refused.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(refused.valuation.readError.code).toBe('EVIDENCE_EXPIRED');
    expect(response.read.identitiesAttempted).toBe(1);
    expect(response.read.identitiesServed).toBe(1);
    expect(response.read.identitiesNotAttempted).toBe(1);
    expect(response.read.quoteDispatches).toBe(1);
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

  it('an exchange-local date flip between dispatches refuses the later identity with EVIDENCE_CHANGED', async () => {
    const clock = sharedClock('2026-12-16T12:00:00.000Z'); // 17:30 IST on the 16th
    const readers = transitionReaders(() => clock.advanceTo('2026-12-17T04:00:00.000Z'));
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
    expect(result.scopes.map((scope) => scope.securityId)).toEqual([STORED_EQ]);
    expect(body.rows[0].valuation.status).toBe('VALUED');
    const refused = body.rows[1];
    expect(refused.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(refused.valuation.readError.code).toBe('EVIDENCE_CHANGED');
    expect(response.read.identitiesNotAttempted).toBe(1);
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
});
