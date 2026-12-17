/**
 * NSE series transition — the full IRR → IPD request-identity path (route level).
 *
 * WHAT THESE TESTS ESTABLISH
 *   1. Affirmative BE evidence retires the stored EQ identity FOR THE REQUEST ONLY: the
 *      quote scope the engine dispatches carries `ISIN:<isin>:BE` verbatim, the view row
 *      reports that exact identity, the company/ISIN/venue and every stored fact are
 *      untouched, and the row key is byte-identical to a read without evidence.
 *   2. ABSENT, UNUSABLE, ambiguous and wrong-ISIN evidence leave the stored identity
 *      requested exactly as before, and the read still succeeds — a defective optional
 *      input never takes the valuation down and never guesses an identity.
 *   3. An unavailable price under the transitioned identity keeps the row visible and
 *      unvalued (never a stored price, never a fallback identity).
 *   4. There is no IRR-side identity cache: evidence rolled back to EQ between two reads
 *      makes the second read request EQ again.
 *
 * Fictional fixtures only. The default evidence loader is exercised against a cwd with no
 * `.iips-data`, so it is ABSENT by construction. No market request is made: the quote
 * boundary is a fake that records the identity it was asked for.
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
const STORED_EQ = `ISIN:${ISIN}:EQ`;
const REQUEST_BE = `ISIN:${ISIN}:BE`;
const READ_NOW = '2026-12-17T04:20:16.522Z';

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
 * A fake reader pair that records every identity the engine asked about. `beUnavailable`
 * makes a BE-scoped quote fail like an unanswerable instrument — the "current price is
 * unavailable" case.
 */
function transitionReaders(beUnavailable = false): ValuationReaders & { readonly scopes: RecordedScope[] } {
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
        quoteOutcome: beUnavailable && scope.securityId === REQUEST_BE ? ('UNAVAILABLE' as const) : ('CURRENT' as const),
        failureCode: beUnavailable && scope.securityId === REQUEST_BE ? ('TRANSPORT_ERROR' as string) : null,
        dispatched: true,
        notAttempted: false,
        freshnessRead: true,
      })),
      quoteDispatches: scopes.length,
      rateLimited: false,
      transportConfigured: true,
      transportFailureCode: null,
    }),
  };
  return Object.assign(readers, { scopes });
}

function evidence(entries: readonly CurrentListingEvidenceEntry[]): CurrentListingEvidenceLoad {
  return {
    state: 'USABLE',
    path: '/fictional/current-listing-evidence.json',
    retrievedAt: '2026-12-16T10:00:00.000Z',
    validUntil: '2026-12-31T23:59:59.000Z',
    asOfDate: READ_NOW.slice(0, 10),
    entries,
  };
}

const BE_ENTRY = {
  isin: ISIN,
  exchange: 'NSE' as const,
  series: 'BE',
  effectiveFrom: '2026-12-01',
  effectiveTo: null,
};

function depsWith(overrides: Partial<PortfolioValuationRouteDeps> = {}): PortfolioValuationRouteDeps {
  const readers = transitionReaders();
  return {
    env: {},
    isOwnerContextEstablished: () => true,
    listPortfolios: async () => [{ portfolioId: 'PF-1', lastUpdated: '2026-11-22T10:00:00.000Z', revision: 5 }],
    readPortfolio: async () => ({
      revision: 5,
      provenanceDigest: '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f',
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
}

async function callWith(depsOverride: PortfolioValuationRouteDeps): Promise<Result & { readonly readers: ValuationReaders & { readonly scopes: RecordedScope[] } }> {
  const readers = (depsOverride.createReaders ?? (() => transitionReaders()))() as ValuationReaders & { scopes: RecordedScope[] };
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
    readers,
  };
}

describe('NSE series transition — request identity end to end', () => {
  it('retires the stored EQ identity for the request only, on affirmative BE evidence', async () => {
    const { status, json, readers } = await callWith(
      depsWith({ loadCurrentListingEvidence: () => evidence([BE_ENTRY]) }),
    );
    expect(status).toBe(200);

    // The exact identity the engine dispatched to the quote boundary — the IPD request.
    expect(readers.scopes).toEqual([{ companyId: `ISIN:${ISIN}`, securityId: REQUEST_BE, exchangeSegment: 'NSE_EQ' }]);

    const body = json();
    const row = body.view.rows[0];
    // The view reports the identity that was actually requested (exact quote provenance).
    expect(row.identity.securityId).toBe(REQUEST_BE);
    expect(row.companyId).toBe(`ISIN:${ISIN}`);
    expect(row.valuation.status).toBe('VALUED');
    expect(row.valuation.ltp).toBe(137.25);
    expect(row.valuation.observedMarketValue).toBe(1372.5);
    // Every stored revision fact is untouched.
    expect(row.stored).toEqual({ currentPrice: 240, marketValue: 2400, weightPct: 100 });
    expect(row.symbol).toBe('AGI');
    expect(body.read.quoteDispatches).toBe(1);
    expect(body.view.totals.valued).toBe(1);
  });

  it('keeps the row key byte-identical whether or not the transition fires', async () => {
    const withoutEvidence = await callWith(depsWith({ loadCurrentListingEvidence: () => ({ state: 'ABSENT', path: '/x' }) }));
    const withEvidence = await callWith(depsWith({ loadCurrentListingEvidence: () => evidence([BE_ENTRY]) }));
    expect(withEvidence.json().view.rows[0].holdingKey).toBe(withoutEvidence.json().view.rows[0].holdingKey);
    expect(withoutEvidence.json().view.rows[0].identity.securityId).toBe(STORED_EQ);
    expect(withEvidence.json().view.rows[0].identity.securityId).toBe(REQUEST_BE);
  });

  it('requests the stored EQ identity when the evidence file is ABSENT', async () => {
    const { status, json, readers } = await callWith(
      depsWith({ loadCurrentListingEvidence: () => ({ state: 'ABSENT', path: '/x' }) }),
    );
    expect(status).toBe(200);
    expect(readers.scopes.map((s) => s.securityId)).toEqual([STORED_EQ]);
    expect(json().view.rows[0].identity.securityId).toBe(STORED_EQ);
  });

  it('requests the stored EQ identity through the DEFAULT loader when no evidence file exists', async () => {
    // No loadCurrentListingEvidence injection: the route reads the documented path under a
    // cwd with no `.iips-data`, so the default outcome is ABSENT and behaviour is as before.
    const { status, json, readers } = await callWith(depsWith({ env: {} }));
    expect(status).toBe(200);
    expect(readers.scopes.map((s) => s.securityId)).toEqual([STORED_EQ]);
    expect(json().view.rows[0].identity.securityId).toBe(STORED_EQ);
  });

  it('fails closed on UNUSABLE evidence: the stored identity is requested and the read still succeeds', async () => {
    const { status, json, readers } = await callWith(
      depsWith({
        loadCurrentListingEvidence: () => ({
          state: 'UNUSABLE',
          path: '/x',
          issues: [{ code: 'EVIDENCE_STALE', subject: 'FILE', detail: 'the read instant is past validUntil; the evidence is no longer attested as current.' }],
        }),
      }),
    );
    expect(status).toBe(200);
    expect(readers.scopes.map((s) => s.securityId)).toEqual([STORED_EQ]);
    expect(json().view.rows[0].identity.securityId).toBe(STORED_EQ);
  });

  it('withholds both sides of an ambiguous (EQ + BE) claim: the stored identity is requested', async () => {
    const { readers, json } = await callWith(
      depsWith({
        loadCurrentListingEvidence: () =>
          evidence([
            { ...BE_ENTRY, series: 'EQ' },
            BE_ENTRY,
          ]),
      }),
    );
    expect(readers.scopes.map((s) => s.securityId)).toEqual([STORED_EQ]);
    expect(json().view.rows[0].identity.securityId).toBe(STORED_EQ);
  });

  it('ignores evidence filed against another ISIN', async () => {
    const { readers } = await callWith(
      depsWith({ loadCurrentListingEvidence: () => evidence([{ ...BE_ENTRY, isin: 'INE000000005' }]) }),
    );
    expect(readers.scopes.map((s) => s.securityId)).toEqual([STORED_EQ]);
  });

  it('keeps an unresolved segment unresolved: no dispatch, no guess, row visible', async () => {
    const { status, json, readers } = await callWith(
      depsWith({
        loadCurrentListingEvidence: () => evidence([BE_ENTRY]),
        readPortfolio: async () => ({
          revision: 5,
          provenanceDigest: '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f',
          capturedAt: '2026-11-22T10:16:40Z',
          holdings: [holding({ governedSegment: null, storedRowExchange: null })],
        }),
      }),
    );
    expect(status).toBe(200);
    expect(readers.scopes).toHaveLength(0);
    const row = json().view.rows[0];
    expect(row.valuation.status).toBe('IDENTITY_UNRESOLVED');
    expect(row.identity.securityId).toBe(STORED_EQ);
  });

  it('an unavailable price under the transitioned identity leaves the row visible and unvalued', async () => {
    const readers = transitionReaders(true);
    const { status, json } = await callWith(
      depsWith({ loadCurrentListingEvidence: () => evidence([BE_ENTRY]), createReaders: () => readers }),
    );
    expect(status).toBe(200);
    expect(readers.scopes.map((s) => s.securityId)).toEqual([REQUEST_BE]);

    const body = json();
    const row = body.view.rows[0];
    expect(row.valuation.status).toBe('OBSERVATION_UNREADABLE');
    expect(row.valuation.readError.code).toBe('TRANSPORT_ERROR');
    expect(row.valuation.observedMarketValue).toBeNull();
    expect(row.quote.outcome).toBe('UNAVAILABLE');
    // Never substituted: no stored price promotion, no fallback identity, row still listed.
    expect(body.view.totals.valued).toBe(0);
    expect(body.view.totals.unvaluedActive).toBe(1);
    expect(body.view.totals.observedMarketValue).toBeNull();
    expect(body.view.totals.observedTotalIsPartial).toBe(true);
    expect(body.view.rows).toHaveLength(1);
  });

  it('carries no IRR-side identity cache: evidence rolled back to EQ makes the next read request EQ', async () => {
    const beFirst = await callWith(depsWith({ loadCurrentListingEvidence: () => evidence([BE_ENTRY]) }));
    expect(beFirst.readers.scopes.map((s) => s.securityId)).toEqual([REQUEST_BE]);

    const eqSecond = await callWith(
      depsWith({ loadCurrentListingEvidence: () => evidence([{ ...BE_ENTRY, series: 'EQ' }]) }),
    );
    expect(eqSecond.readers.scopes.map((s) => s.securityId)).toEqual([STORED_EQ]);
    expect(eqSecond.json().view.rows[0].identity.securityId).toBe(STORED_EQ);
  });
});
