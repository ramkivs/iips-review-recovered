/**
 * Portfolio valuation route — Unit 6 tests (`DUV-3`: POST, `DUV-11`: owner-context selection).
 *
 * WHAT THESE TESTS ESTABLISH
 *   1. Only POST is admitted. A GET answers 405 with `Allow: POST` and touches nothing —
 *      which is the point: a verb that implies a free read must not spend vendor budget.
 *   2. The precondition ORDER holds: owner context, then selection, then portfolio, then
 *      market data. Every earlier failure answers without issuing a vendor request.
 *   3. No portfolio is a disclosed state (409), not an empty portfolio and not a zero.
 *   4. The response is `no-store` and carries no credential, daemon URL, trace id or raw
 *      provider payload.
 *   5. The four A16 counters are populated distinctly and reconcile with the rows.
 *   6. A rung-2 (stored-row) segment reaches the engine as a real segment but stays labelled
 *      non-authoritative in the response.
 *
 * @vitest-environment node
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type httpTypes from 'node:http';

import {
  PORTFOLIO_VALUATION_PATH,
  handlePortfolioValuationRequest,
  storedRowSegmentFor,
  type PortfolioValuationRouteDeps,
  type ValuationHoldingInput,
} from './portfolioValuationTransport';
import type { ValuationReaders } from './portfolioValuationReaders';
import type { RevisionQuoteReadOutcome } from '../market-data/dhanRevisionCoverage';

const TOKEN = 'synthetic-transport-token';
const DAEMON = 'http://127.0.0.1:65535';

function holding(overrides: Partial<ValuationHoldingInput> = {}): ValuationHoldingInput {
  return {
    rowId: 'row-1',
    symbol: 'AGI',
    companyId: 'ISIN:INE415A01038',
    securityId: 'ISIN:INE415A01038:EQ',
    quantity: 10,
    storedCurrentPrice: 240,
    storedMarketValue: 2400,
    storedWeightPercentage: 100,
    active: true,
    governedSegment: 'NSE_EQ',
    ...overrides,
  };
}

/** A reader pair that never touches the network and records whether it was used. */
function fakeReaders(behaviour: 'GOOD' | 'RATE_LIMITED' | 'UNAVAILABLE' = 'GOOD'): ValuationReaders & { calls: number } {
  const state: { calls: number; records: ReturnType<ValuationReaders['diagnostics']>['calls'][number][] } = { calls: 0, records: [] };
  const readers: ValuationReaders = {
    readId: 'test-read',
    beginRead: () => {},
    entriesByIdentity: () =>
      new Map(
        [['a', behaviour] as const].map(([, value]) => [
          'k',
          {
            outcome: value === 'GOOD' ? 'CURRENT' : 'UNAVAILABLE',
            freshness: 'SNAPSHOT',
            qualityState: 'GOOD',
            asOf: '2026-11-23T09:30:00Z',
            receivedAt: null,
            evaluatedAt: null,
            value: value === 'GOOD'
              ? { companyId: 'ISIN:INE415A01038', symbol: 'AGI', exchange: 'NSE', currency: 'INR', ltp: 137.25, open: 137.25, high: 137.25, low: 137.25, previousClose: 137.25, volume: 0, change: 0, pctChange: 0, bid: null, ask: null }
              : null,
            securityId: 'ISIN:INE415A01038:EQ',
            provenance: null,
            providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
            freshnessStatus: null,
            freshnessStatusFailure: null,
            unavailable: value === 'GOOD' ? null : { code: value, message: 'synthetic', connectionAttempted: true, notAttempted: false },
            unmapped: null,
            malformedIdentity: null,
            request: { companyId: 'ISIN:INE415A01038', securityId: 'ISIN:INE415A01038:EQ', exchangeSegment: 'NSE_EQ' },
            freshnessVerdict: null,
            trace: {} as never,
          } as never,
        ]),
      ),
    readers: {
      now: () => new Date('2026-11-23T10:00:00Z'),
      readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => {
        state.calls += 1;
        state.records.push({
          companyId: scope.companyId, securityId: scope.securityId,
          exchangeSegment: scope.exchangeSegment as 'NSE_EQ' | 'BSE_EQ',
          quoteOutcome: behaviour === 'GOOD' ? 'CURRENT' : 'UNAVAILABLE',
          failureCode: behaviour === 'GOOD' ? null : behaviour === 'RATE_LIMITED' ? 'RATE_LIMITED' : 'TRANSPORT_ERROR',
          dispatched: true, notAttempted: false, freshnessRead: false,
        });
        if (behaviour === 'RATE_LIMITED') {
          return { ok: false, code: 'RATE_LIMITED', message: 'synthetic budget exhausted', identityFailure: false };
        }
        if (behaviour === 'UNAVAILABLE') {
          return { ok: false, code: 'TRANSPORT_ERROR', message: 'synthetic', identityFailure: false };
        }
        return {
          ok: true,
          view: {
            freshness: 'SNAPSHOT',
            qualityState: 'GOOD',
            asOf: '2026-11-23T09:30:00Z',
            receivedAt: '2026-11-23T09:30:01Z',
            evaluatedAt: '2026-11-23T09:30:02Z',
            quote: {
              companyId: 'ISIN:INE415A01038', symbol: 'AGI', exchange: 'NSE', currency: 'INR',
              ltp: 137.25, open: 137.25, high: 137.25, low: 137.25, previousClose: 137.25,
              volume: 0, change: 0, pctChange: 0, bid: null, ask: null,
            },
            securityId: scope.securityId,
            provenance: { sourceClassification: 'EXCHANGE', dataVersion: 'v1', lineageHash: 'abc', vendorTier: 'T1' },
            providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
            freshnessStatus: null,
            freshnessStatusFailure: null,
          },
        };
      },
      readFreshness: async () => ({
        ok: true,
        status: {
          domain: 'D01_QUOTES', cacheState: 'HIT', asOf: '2026-11-23T09:30:00Z',
          timestampEvidence: 'PROVIDER', receivedAt: null, evaluatedAt: '2026-11-23T09:30:02Z',
          observationEvaluatedAt: null, thresholdSeconds: 900, ageSeconds: 10, verdict: 'GOOD',
          staleConcessionActive: false, suppressExecution: false, eligibleForUse: true,
          lastRefresh: { outcome: 'SUCCESS', lastFailure: null },
        } as never,
      }),
    },
    diagnostics: () => ({
      calls: state.records.map((call) => ({ ...call })), quoteDispatches: state.records.filter((call) => call.dispatched).length, rateLimited: behaviour === 'RATE_LIMITED',
      transportConfigured: true, transportFailureCode: null,
    }),
  };
  return Object.assign(readers, { get calls() { return state.calls; } }) as never;
}

function deps(overrides: Partial<PortfolioValuationRouteDeps> = {}): PortfolioValuationRouteDeps {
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
    createReaders: () => fakeReaders('GOOD'),
    ...overrides,
  };
}

interface Result {
  readonly status: number;
  readonly headers: http.OutgoingHttpHeaders;
  readonly body: string;
  readonly json: () => Record<string, unknown>;
}

async function call(
  method: string,
  body?: unknown,
  options: { readonly path?: string } = {},
): Promise<Result> {
  const server = http.createServer((req, res) => {
    void handlePortfolioValuationRequest(req, res, deps());
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const port = (server.address() as AddressInfo).port;
  try {
    const res = await fetch(`http://127.0.0.1:${port}${options.path ?? PORTFOLIO_VALUATION_PATH}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
    });
    const text = await res.text();
    return {
      status: res.status,
      headers: Object.fromEntries(res.headers.entries()),
      body: text,
      json: () => JSON.parse(text) as Record<string, unknown>,
    };
  } finally {
    await new Promise<void>((done) => server.close(() => done()));
  }
}

/** Calls the handler with an explicit deps object, so a test can vary the preconditions. */
async function callWith(
  method: string,
  body: unknown,
  depsOverride: PortfolioValuationRouteDeps,
): Promise<Result> {
  const state = { status: 0, body: '', headers: {} as http.OutgoingHttpHeaders };
  const res = {
    headersSent: false,
    destroyed: false,
    setHeader(name: string, value: string) { (state.headers as Record<string, string>)[name] = value; },
    writeHead(status: number, headers?: http.OutgoingHttpHeaders) {
      state.status = status;
      state.headers = { ...state.headers, ...(headers ?? {}) };
      return this;
    },
    end(payload?: string) {
      state.body = payload ?? '';
      (this as unknown as { headersSent: boolean }).headersSent = true;
    },
  } as unknown as httpTypes.ServerResponse;

  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
  const req = {
    method,
    url: PORTFOLIO_VALUATION_PATH,
    on(event: string, handler: (arg?: unknown) => void) {
      if (event === 'data') { for (const chunk of chunks) handler(chunk); }
      if (event === 'end') handler();
      return this;
    },
    destroy() {},
  } as unknown as httpTypes.IncomingMessage;

  await handlePortfolioValuationRequest(req, res, depsOverride);
  return {
    status: state.status,
    headers: state.headers,
    body: state.body,
    json: () => JSON.parse(state.body) as Record<string, unknown>,
  };
}

describe('portfolio valuation route — DUV-3: POST only', () => {
  it('admits POST and refuses GET, PUT and DELETE with Allow: POST', async () => {
    const ok = await call('POST', {});
    expect(ok.status).toBe(200);

    for (const method of ['GET', 'PUT', 'DELETE']) {
      const refused = await call(method);
      expect(refused.status, method).toBe(405);
      expect(refused.headers['allow'], method).toBe('POST');
      expect(refused.json()).toMatchObject({ error: { code: 'METHOD_NOT_ALLOWED' } });
    }
  });

  it('refuses a non-POST verb BEFORE any portfolio read or vendor call', async () => {
    let listed = 0;
    let read = 0;
    let readersBuilt = 0;
    const probe = deps({
      listPortfolios: async () => { listed += 1; return []; },
      readPortfolio: async () => { read += 1; throw new Error('should not be reached'); },
      createReaders: () => { readersBuilt += 1; return fakeReaders(); },
    });
    const result = await callWith('GET', undefined, probe);
    expect(result.status).toBe(405);
    expect(listed).toBe(0);
    expect(read).toBe(0);
    expect(readersBuilt).toBe(0);
  });

  it('answers no-store and never sets a cacheable header', async () => {
    const result = await call('POST', {});
    expect(result.headers['cache-control']).toBe('no-store');
  });
});

describe('portfolio valuation route — precondition order', () => {
  it('answers 503 when the owner context is not established, before any read', async () => {
    let listed = 0;
    const result = await callWith('POST', {}, deps({
      isOwnerContextEstablished: () => false,
      listPortfolios: async () => { listed += 1; return []; },
    }));
    expect(result.status).toBe(503);
    expect(result.json()).toMatchObject({ error: { code: 'OWNER_CONTEXT_UNAVAILABLE' } });
    expect(listed).toBe(0);
  });

  it('answers 409 when no portfolio exists, rather than an empty portfolio', async () => {
    const result = await callWith('POST', {}, deps({ listPortfolios: async () => [] }));
    expect(result.status).toBe(409);
    expect(result.json()).toMatchObject({ error: { code: 'NO_PORTFOLIOS' } });
    // The body carries no view: an empty portfolio would be a fabricated zero.
    expect(result.body).not.toContain('"rows":[]');
  });

  it('answers 400 for a malformed body and issues no market-data request', async () => {
    let readersBuilt = 0;
    const result = await callWith('POST', { portfolioId: 42 }, deps({
      createReaders: () => { readersBuilt += 1; return fakeReaders(); },
    }));
    expect(result.status).toBe(400);
    expect(result.json()).toMatchObject({ error: { code: 'MALFORMED_REQUEST' } });
    expect(readersBuilt).toBe(0);
  });

  it('answers 503 when the portfolio source is not configured', async () => {
    const result = await callWith('POST', {}, { isOwnerContextEstablished: () => true });
    expect(result.status).toBe(503);
    expect(result.json()).toMatchObject({ error: { code: 'PORTFOLIO_SOURCE_UNAVAILABLE' } });
  });

  it('answers 409 when a requested portfolio is not on this owner binding', async () => {
    const result = await callWith('POST', { portfolioId: 'PF-OTHER' }, deps());
    expect(result.status).toBe(409);
    expect(result.body).toContain('PF-OTHER');
  });

  it('honours a requested portfolioId and says it was requested', async () => {
    const result = await callWith('POST', { portfolioId: 'PF-1' }, deps());
    expect(result.status).toBe(200);
    expect(result.json()).toMatchObject({ selection: { portfolioId: 'PF-1', reason: 'REQUESTED' } });
  });
});

describe('portfolio valuation route — the served envelope', () => {
  it('serves rows and the three dimensions for a synthetic portfolio', async () => {
    const result = await call('POST', {});
    expect(result.status).toBe(200);
    const body = result.json() as {
      ok: boolean;
      view: { rows: unknown[]; rowsByExchangeSource: unknown[]; exchangeLadder: string };
      read: Record<string, unknown>;
    };
    expect(body.ok).toBe(true);
    expect(body.view.rows).toHaveLength(1);
    expect(body.view.exchangeLadder).toBe('GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED');
    expect(body.view.rows[0]).toMatchObject({
      valuation: { status: 'VALUED', observedMarketValue: 1372.5 },
      quote: { outcome: 'CURRENT' },
      execution: { status: 'ATTEMPTED_AND_SERVED' },
      identity: { exchangeSource: 'GOVERNED_LISTING', exchangeSourceAuthoritative: true },
    });
  });

  it('reports the four A16 counters distinctly', async () => {
    const result = await call('POST', {});
    const body = result.json() as { read: Record<string, unknown> };
    for (const key of [
      'identitiesAttempted', 'identitiesServed', 'identitiesRefused', 'identitiesNotAttempted',
    ]) {
      expect(body.read, key).toHaveProperty(key);
    }
    // The counters are separate fields: there is no single "calls" number to mistake for all of them.
    expect(body.read).not.toHaveProperty('calls');
  });

  it('projects an attempted rate limit and a later unattempted identity as separate outcomes and counts', async () => {
    const calls: Array<ReturnType<ValuationReaders['diagnostics']>['calls'][number]> = [];
    let quoteRead = 0;
    let freshnessRead = 0;
    const readers: ValuationReaders = {
      readId: 'read-wide-stop-route',
      beginRead: () => {},
      entriesByIdentity: () => new Map(),
      readers: {
        now: () => new Date('2026-11-23T10:00:00Z'),
        readQuote: async (scope): Promise<RevisionQuoteReadOutcome> => {
          quoteRead += 1;
          const notAttempted = quoteRead > 1;
          calls.push({
            companyId: scope.companyId,
            securityId: scope.securityId,
            exchangeSegment: scope.exchangeSegment as 'NSE_EQ' | 'BSE_EQ',
            quoteOutcome: 'UNAVAILABLE',
            failureCode: 'RATE_LIMITED',
            dispatched: !notAttempted,
            notAttempted,
            freshnessRead: false,
          });
          return {
            ok: false,
            code: 'RATE_LIMITED',
            message: notAttempted ? 'not dispatched after read-wide stop' : 'synthetic limit response',
            identityFailure: false,
            dispatched: !notAttempted,
            notAttempted,
          };
        },
        readFreshness: async () => {
          freshnessRead += 1;
          return { ok: false, code: 'FRESHNESS_UNAVAILABLE', message: 'synthetic' };
        },
      },
      diagnostics: () => ({
        calls: calls.map((call) => ({ ...call })),
        quoteDispatches: calls.filter((call) => call.dispatched).length,
        rateLimited: true,
        transportConfigured: true,
        transportFailureCode: null,
      }),
    };
    const result = await callWith('POST', { portfolioId: 'PF-1' }, deps({
      createReaders: () => readers,
      readPortfolio: async () => ({
        revision: 5,
        provenanceDigest: '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f',
        capturedAt: '2026-11-22T10:16:40Z',
        holdings: [holding(), holding({
          rowId: 'row-2', symbol: 'SYN-B', companyId: 'ISIN:INE009A01021',
          securityId: 'ISIN:INE009A01021:EQ',
        })],
      }),
    }));
    expect(result.status).toBe(200);
    const body = result.json() as {
      read: Record<string, unknown>;
      view: { rows: readonly { quote: { failureCode: string | null; notAttempted: boolean }; execution: { status: string } }[] };
    };
    expect(quoteRead).toBe(2);
    expect(freshnessRead).toBe(1); // freshness is still peeked for the refused identity, but not for the undispatched one
    expect(body.read).toMatchObject({
      identitiesAttempted: 1, identitiesServed: 0, identitiesRefused: 1,
      identitiesOtherUnavailable: 0, identitiesNotAttempted: 1, quoteDispatches: 1,
      providerRequestCount: 'UNKNOWN',
    });
    expect(body.view.rows.map((row) => [row.quote.failureCode, row.quote.notAttempted, row.execution.status])).toEqual([
      ['RATE_LIMITED', false, 'ATTEMPTED_AND_REFUSED'],
      ['RATE_LIMITED', true, 'NOT_ATTEMPTED'],
    ]);
  });

  it('keeps an attempted transport error distinct from both a refusal and a missing dispatch', async () => {
    const result = await callWith('POST', {}, deps({ createReaders: () => fakeReaders('UNAVAILABLE') }));
    expect(result.status).toBe(200);
    const body = result.json() as {
      read: Record<string, unknown>;
      view: { rows: readonly { quote: { failureCode: string | null; notAttempted: boolean }; execution: { status: string } }[] };
    };
    expect(body.read).toMatchObject({
      identitiesAttempted: 1, identitiesServed: 0, identitiesRefused: 0,
      identitiesOtherUnavailable: 1, identitiesNotAttempted: 0, quoteDispatches: 1,
      providerRequestCount: 'UNKNOWN',
    });
    expect(body.view.rows[0]).toMatchObject({
      quote: { outcome: 'UNAVAILABLE', failureCode: 'TRANSPORT_ERROR', notAttempted: false },
      execution: { status: 'ATTEMPTED_AND_ERROR' },
      valuation: { status: 'OBSERVATION_UNREADABLE', observedMarketValue: null },
    });
  });

  it('reports a rate-limited read as a refusal, not as zero', async () => {
    const result = await callWith('POST', {}, deps({ createReaders: () => fakeReaders('RATE_LIMITED') }));
    expect(result.status).toBe(200);
    const body = result.json() as {
      view: { rows: { valuation: { status: string; observedMarketValue: number | null }; execution: { status: string } }[] };
      read: { rateLimited: boolean };
    };
    expect(body.read.rateLimited).toBe(true);
    expect(body.view.rows[0]!.valuation.observedMarketValue).toBeNull();
    expect(body.view.rows[0]!.valuation.status).not.toBe('VALUED');
  });

  it('lets a rung-2 segment reach the engine while staying labelled non-authoritative', async () => {
    const result = await callWith('POST', {}, deps({
      readPortfolio: async () => ({
        revision: 5,
        provenanceDigest: '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f',
        capturedAt: '2026-11-22T10:16:40Z',
        holdings: [holding({ governedSegment: null, storedRowExchange: 'NSE' })],
      }),
    }));
    expect(result.status).toBe(200);
    const body = result.json() as {
      view: { rows: { identity: { exchangeSource: string; exchangeSourceAuthoritative: boolean; exchangeSegment: string | null }; valuation: { status: string } }[] };
    };
    const row = body.view.rows[0]!;
    // The segment was usable, so the row is valued...
    expect(row.valuation.status).toBe('VALUED');
    // ...but the source is stated and it is NOT authoritative.
    expect(row.identity.exchangeSource).toBe('STORED_HOLDING_ROW');
    expect(row.identity.exchangeSourceAuthoritative).toBe(false);
    expect(row.identity.exchangeSegment).toBe('NSE_EQ');
  });

  it('never leaks a credential, daemon URL, trace id or raw payload', async () => {
    const result = await call('POST', {});
    expect(result.body).not.toContain(TOKEN);
    expect(result.body).not.toContain(DAEMON);
    expect(result.body).not.toContain('127.0.0.1:');
    expect(result.body).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/);
    expect(result.body).not.toContain('traceId');
    expect(result.body).not.toContain('correlationId');
    expect(result.body).not.toContain('Authorization');
  });
});

describe('portfolio valuation route — stored-row segment mapping', () => {
  it('maps only the two known exchanges and never guesses a third', () => {
    expect(storedRowSegmentFor('NSE')).toBe('NSE_EQ');
    expect(storedRowSegmentFor('BSE')).toBe('BSE_EQ');
    // Unknown, absent or malformed: no segment. The ladder then falls to UNRESOLVED.
    expect(storedRowSegmentFor(undefined)).toBeNull();
    expect(storedRowSegmentFor('MCX')).toBeNull();
    expect(storedRowSegmentFor('')).toBeNull();
    expect(storedRowSegmentFor(42)).toBeNull();
  });
});
