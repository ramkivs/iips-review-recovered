/**
 * W-30 incident — real-route regression tests (`handlePortfolioValuationRequest`).
 *
 * These drive the ACTUAL handler end to end, over the real in-process readers and a synthetic
 * IPD daemon, so the on-the-wire JSON is what is asserted — not a mock envelope. They pin:
 *
 *   - A valued row reaches the browser with `readError: null` (the explicit-null fix), never
 *     `undefined` (the crash).
 *   - A read-wide rate-limit stop: exactly the identities BEFORE the stop are dispatched; the
 *     undispatched remainder are reported as skipped (NOT_ATTEMPTED), and no post-stop quote
 *     request leaves IRR (asserted against the daemon's own request counter).
 *   - Rate-limit refusal (attempted + RATE_LIMITED) and skipped identities stay distinct in the
 *     `read` counters, the counters reconcile, and the total is never a misleading zero.
 *   - A genuine P2-2 disagreement is served and rendered as a visible consistency error.
 *
 * @vitest-environment node
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

import {
  PORTFOLIO_VALUATION_PATH,
  handlePortfolioValuationRequest,
  type PortfolioValuationRouteDeps,
  type ValuationHoldingInput,
} from './portfolioValuationTransport';
import { createInProcessValuationReaders } from './portfolioValuationReaders';
import { syntheticFreshnessStatus, syntheticQuoteEnvelope } from '../market-data/dhanSyntheticFixtures';

const TOKEN = 'synthetic-transport-token';

const IDENTITIES = [
  { companyId: 'ISIN:INE415A01038', securityId: 'ISIN:INE415A01038:EQ', exchangeSegment: 'NSE_EQ' as const },
  { companyId: 'ISIN:INE009A01021', securityId: 'ISIN:INE009A01021:EQ', exchangeSegment: 'NSE_EQ' as const },
  { companyId: 'ISIN:INE123A01016', securityId: 'ISIN:INE123A01016:EQ', exchangeSegment: 'BSE_EQ' as const },
];

type Behaviour = 'SERVE' | 'NO_QUOTE' | 'RATE_LIMITED' | 'UNMAPPED';

/** Minimal synthetic IPD daemon that records exactly how many quote requests it received. */
class SyntheticIpd {
  private server: http.Server | null = null;
  public baseUrl = '';
  public quoteRequests = 0;
  public freshnessRequests = 0;
  /** The query string of every freshness request, so tests can see WHICH identity was read. */
  public freshnessUrls: string[] = [];
  public behaviours = new Map<string, Behaviour>();

  private collect(req: http.IncomingMessage): Promise<string> {
    return new Promise((resolve) => {
      let data = '';
      req.on('data', (chunk: Buffer) => {
        data += chunk.toString('utf8');
      });
      req.on('end', () => resolve(data));
    });
  }

  public async start(): Promise<void> {
    this.server = http.createServer((req, res) => {
      res.setHeader('content-type', 'application/json');
      const path = (req.url ?? '').split('?')[0];
      if (path === '/v1/quotes' && req.method === 'POST') {
        this.quoteRequests += 1;
        void this.collect(req).then((text) => {
          let companyId = '';
          try {
            companyId = (JSON.parse(text) as { companyId?: string }).companyId ?? '';
          } catch {
            companyId = '';
          }
          const behaviour = this.behaviours.get(companyId) ?? 'SERVE';
          if (behaviour === 'RATE_LIMITED') {
            res.writeHead(429);
            res.end(JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'synthetic budget exhausted' } }));
            return;
          }
          if (behaviour === 'UNMAPPED') {
            res.writeHead(502);
            res.end(JSON.stringify({ error: { code: 'IDENTITY_NOT_MAPPED', message: 'synthetic unmapped' } }));
            return;
          }
          const envelope = syntheticQuoteEnvelope({ qualityState: 'GOOD' });
          if (behaviour === 'NO_QUOTE') {
            res.writeHead(200);
            res.end(JSON.stringify({ ok: true, envelope: { ...envelope, payload: { ...(envelope.payload as object), ltp: undefined } }, freshness: 'CURRENT' }));
            return;
          }
          res.writeHead(200);
          res.end(JSON.stringify({ ok: true, envelope, freshness: 'CURRENT' }));
        });
        return;
      }
      if (path === '/v1/freshness' && req.method === 'GET') {
        this.freshnessRequests += 1;
        this.freshnessUrls.push(req.url ?? '');
        res.writeHead(200);
        res.end(JSON.stringify(syntheticFreshnessStatus({ cacheState: 'CURRENT', verdict: 'GOOD', ageSeconds: 10 })));
        return;
      }
      res.writeHead(404);
      res.end(JSON.stringify({ error: { code: 'NOT_FOUND' } }));
    });
    await new Promise<void>((done) => this.server!.listen(0, '127.0.0.1', done));
    this.baseUrl = `http://127.0.0.1:${(this.server!.address() as AddressInfo).port}`;
  }

  public async stop(): Promise<void> {
    if (this.server === null) return;
    await new Promise<void>((done) => this.server!.close(() => done()));
    this.server = null;
  }

  public transport() {
    return { ok: true as const, config: { baseUrl: this.baseUrl, token: TOKEN, timeoutMs: 5000, configured: true as const } };
  }
}

function holding(identity: (typeof IDENTITIES)[number], overrides: Partial<ValuationHoldingInput> = {}): ValuationHoldingInput {
  return {
    rowId: `row-${identity.companyId}`,
    symbol: 'AGI',
    companyId: identity.companyId,
    securityId: identity.securityId,
    quantity: 10,
    storedCurrentPrice: 240,
    storedMarketValue: 2400,
    storedWeightPercentage: 100 / 3,
    active: true,
    governedSegment: identity.exchangeSegment,
    ...overrides,
  };
}

let ipd: SyntheticIpd;

beforeEach(async () => {
  ipd = new SyntheticIpd();
  await ipd.start();
});

afterEach(async () => {
  await ipd.stop();
});

interface Result {
  readonly status: number;
  readonly json: () => Record<string, unknown>;
  readonly body: string;
}

function deps(behaviours: Record<string, Behaviour>, overrides: Partial<PortfolioValuationRouteDeps> = {}): PortfolioValuationRouteDeps {
  return {
    env: {},
    isOwnerContextEstablished: () => true,
    listPortfolios: async () => [{ portfolioId: 'PF-1', lastUpdated: '2026-11-22T10:00:00.000Z', revision: 5 }],
    readPortfolio: async () => ({
      revision: 5,
      provenanceDigest: '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f',
      capturedAt: '2026-11-22T10:16:40Z',
      holdings: IDENTITIES.map((id) => holding(id)),
    }),
    createReaders: ({ readId }) => createInProcessValuationReaders({ readId, transport: ipd.transport() }),
    ...overrides,
  };
}

async function call(behaviours: Record<string, Behaviour>, overrides: Partial<PortfolioValuationRouteDeps> = {}): Promise<Result> {
  const state = { status: 0, body: '' };
  const res = {
    headersSent: false,
    destroyed: false,
    setHeader(name: string, value: string) {
      (state as Record<string, unknown>)[`h:${name}`] = value;
    },
    writeHead(status: number) {
      state.status = status;
    },
    end(payload?: string) {
      state.body = payload ?? '';
    },
  } as unknown as http.ServerResponse;

  for (const [companyId, behaviour] of Object.entries(behaviours)) {
    ipd.behaviours.set(companyId, behaviour);
  }

  // The handler reads the request body via `req.on('data'|'end')`; an empty body means "no
  // portfolioId supplied", so the route resolves the default — exactly what the panel sends.
  const req = {
    method: 'POST',
    url: PORTFOLIO_VALUATION_PATH,
    on(event: string, handler: (arg?: unknown) => void) {
      if (event === 'end') handler();
      return this;
    },
    destroy() {},
  } as unknown as http.IncomingMessage;

  await handlePortfolioValuationRequest(req, res, deps(behaviours, overrides));
  return {
    status: state.status,
    body: state.body,
    json: () => JSON.parse(state.body) as Record<string, unknown>,
  };
}

describe('W-30 incident — valued row reaches the browser with explicit-null readError', () => {
  it('emits readError: null on the wire for a valued row', async () => {
    const result = await call({ [IDENTITIES[0].companyId]: 'SERVE', [IDENTITIES[1].companyId]: 'SERVE', [IDENTITIES[2].companyId]: 'SERVE' });
    expect(result.status).toBe(200);
    const body = result.json();
    expect(body.ok).toBe(true);
    const rows = ((body.view as Record<string, unknown>).rows as { valuation: { status: string; readError: unknown } }[]);
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(row.valuation.status).toBe('VALUED');
      // The crash was `reading 'code'` on an undefined readError; the wire must carry null.
      expect(row.valuation.readError).toBeNull();
    }
  });
});

describe('W-30 incident — read-wide rate-limit stop does not dispatch post-stop requests', () => {
  it('dispatches only the identities before the stop and reports the rest as skipped', async () => {
    // Rate-limit the SECOND identity. The first is served; the boundary then stops, so the
    // third must NOT be dispatched.
    const result = await call({
      [IDENTITIES[0].companyId]: 'SERVE',
      [IDENTITIES[1].companyId]: 'RATE_LIMITED',
      [IDENTITIES[2].companyId]: 'SERVE',
    });
    expect(result.status).toBe(200);
    const body = result.json();
    expect(body.ok).toBe(true);

    // The daemon saw exactly TWO quote requests: the served one and the rate-limited one. The
    // third was skipped by the read-wide stop and never reached the boundary.
    expect(ipd.quoteRequests).toBe(2);

    // Freshness requests are counted too (they are requests, even cache-peeks). The baseline
    // issues two freshness reads per ATTEMPTED identity; the skipped third issued NEITHER a
    // quote nor a freshness request — nothing of any kind leaves IRR after the stop. The
    // identity-level check below proves it is specifically the skipped identity that is absent.
    expect(ipd.freshnessRequests).toBe(4);
    const freshnessRead = (companyId: string): boolean =>
      ipd.freshnessUrls.some((url) => url.includes(companyId) || url.includes(encodeURIComponent(companyId)));
    expect(freshnessRead(IDENTITIES[0]!.companyId)).toBe(true);
    expect(freshnessRead(IDENTITIES[1]!.companyId)).toBe(true);
    expect(freshnessRead(IDENTITIES[2]!.companyId)).toBe(false);

    const view = body.view as Record<string, unknown>;
    const rows = view.rows as { valuation: { status: string }; execution: { status: string }; quote: { outcome: unknown; failureCode: unknown; notAttempted: boolean } }[];
    expect(rows[0]!.valuation.status).toBe('VALUED');
    expect(rows[1]!.execution.status).toBe('ATTEMPTED_AND_REFUSED');
    expect(rows[1]!.quote.failureCode).toBe('RATE_LIMITED');
    expect(rows[2]!.execution.status).toBe('NOT_ATTEMPTED');
    expect(rows[2]!.quote.failureCode).toBe('RATE_LIMITED');
    expect(rows[2]!.quote.notAttempted).toBe(true);

    // Honest, reconciling counters.
    const read = body.read as Record<string, unknown>;
    expect(read.rateLimited).toBe(true);
    // quoteDispatches == identitiesAttempted == the two identities actually dispatched.
    expect(read.quoteDispatches).toBe(2);
    expect(read.identitiesAttempted).toBe(2);
    expect(read.identitiesServed).toBe(1);
    expect(read.identitiesRefused).toBe(1);
    expect(read.identitiesNotAttempted).toBe(1);
    expect(read.providerRequestCount).toBe('UNKNOWN');
    expect(read.identitiesServed + read.identitiesRefused + read.identitiesOtherUnavailable + read.identitiesNotAttempted).toBe(3);

    // An expected rate-limit stop is not an incoherent envelope: the skipped row's own
    // readError records the non-attempt, so no consistency disagreement may be surfaced.
    expect((view.consistencyErrors as unknown[]).length).toBe(0);

    // No misleading total: one of three rows is valued, so the observed total is PARTIAL —
    // the sum over valued rows (never a fabricated zero, never presented as complete).
    const totals = view.totals as Record<string, unknown>;
    expect(totals.valued).toBe(1);
    expect(typeof totals.observedMarketValue).toBe('number');
    expect(totals.observedMarketValue as number).toBeGreaterThan(0);
    expect(totals.observedTotalIsPartial).toBe(true);
    expect(totals.partialMarker).toBe('PARTIAL');
  });

  it('keeps an attempted refusal distinct from a skipped identity in the counters', async () => {
    // Rate-limit the FIRST identity: it becomes a refused (attempted) refusal, the rest skipped.
    const result = await call({
      [IDENTITIES[0].companyId]: 'RATE_LIMITED',
      [IDENTITIES[1].companyId]: 'SERVE',
      [IDENTITIES[2].companyId]: 'SERVE',
    });
    expect(result.status).toBe(200);
    const body = result.json();
    const read = body.read as Record<string, unknown>;
    // One attempt (refused), two skipped — only ONE quote left IRR, and freshness was read
    // only for the attempted identity: the two skipped identities issued NOTHING.
    expect(ipd.quoteRequests).toBe(1);
    expect(ipd.freshnessRequests).toBe(2);
    const freshnessRead = (companyId: string): boolean =>
      ipd.freshnessUrls.some((url) => url.includes(companyId) || url.includes(encodeURIComponent(companyId)));
    expect(freshnessRead(IDENTITIES[0]!.companyId)).toBe(true);
    expect(freshnessRead(IDENTITIES[1]!.companyId)).toBe(false);
    expect(freshnessRead(IDENTITIES[2]!.companyId)).toBe(false);
    expect(read.identitiesRefused).toBe(1);
    expect(read.identitiesNotAttempted).toBe(2);
    expect(read.identitiesServed).toBe(0);
    expect(read.identitiesAttempted).toBe(1);
    // Neither the refusal nor the two expected skips is reported as a disagreement.
    expect((body.view as Record<string, unknown>).consistencyErrors).toEqual([]);
  });
});

describe('W-30 incident — a genuine P2-2 disagreement is served and visible', () => {
  it('serves the envelope with a visible consistency error rather than crashing', async () => {
    // Force a P2-2 disagreement by making the boundary report NOT_ATTEMPTED for a valued identity.
    const result = await call({ [IDENTITIES[0].companyId]: 'SERVE', [IDENTITIES[1].companyId]: 'SERVE', [IDENTITIES[2].companyId]: 'SERVE' }, {
      createReaders: ({ readId }) => {
        const readers = createInProcessValuationReaders({ readId, transport: ipd.transport() });
        // Corrupt the BOUNDARY's own account for one identity: the quote is served (the engine
        // classifies the row VALUED), but the boundary call record claims it was never
        // attempted. The route wires that record as `boundaryEntry`, so the view sees the
        // exact disagreement P2-2 guards — and must surface it, not smooth it over.
        return {
          ...readers,
          diagnostics: () => {
            const diag = readers.diagnostics();
            return {
              ...diag,
              calls: diag.calls.map((call) =>
                call.securityId === IDENTITIES[0].securityId
                  ? { ...call, quoteOutcome: 'NOT_REQUESTED' as const, dispatched: false, notAttempted: true }
                  : call,
              ),
            };
          },
        };
      },
    });
    expect(result.status).toBe(200);
    const body = result.json();
    const view = body.view as Record<string, unknown>;
    const errors = view.consistencyErrors as { code: string; detail: string; holdingKey: string }[];
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]!.code).toBe('NOT_ATTEMPTED_WITH_KNOWLEDGE');
    // Server wire contract: `detail`, not `message`.
    expect(typeof errors[0]!.detail).toBe('string');
    expect((errors[0] as unknown as { message?: unknown }).message).toBeUndefined();
    // The row is still present and the valuation was served.
    expect((view.rows as unknown[]).length).toBe(3);
  });
});

describe('offline IPD candidate → IRR valuation error detail', () => {
  it.each([
    { name: 'future lead over limit', trade: '08/12/2026 14:55:46', session: 'OPEN', expected: 'FUTURE_LEAD_EXCEEDS_LIMIT' },
    { name: 'closed day', trade: '08/12/2026 14:55:44', session: 'CLOSED', expected: 'CLOSED_SESSION_DAY' },
    { name: 'outside session', trade: '08/12/2026 14:55:44', session: 'EARLY_CLOSE', expected: 'OUTSIDE_SESSION' },
    { name: 'frozen clock after early wake', trade: '08/12/2026 14:55:45', session: 'FROZEN', expected: 'CLOCK_NO_PROGRESS' },
  ])('$name reaches the actual report without a vendor request', async ({ trade, session, expected }) => {
    const { DhanInstrumentRegistry, DhanMarketDataService, createMarketDataHttpServer, parseTradingCalendar } =
      await import('iips-production-market-data/dhan-server');
    const id = IDENTITIES[1]!;
    const identity = { securityId: id.securityId, isin: 'INE009A01021', series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE' };
    const registry = new DhanInstrumentRegistry();
    registry.registerAll([{ companyId: id.companyId, exchange: 'NSE', symbol: 'SYNTHETIC', exchangeSegment: 'NSE_EQ',
      isin: identity.isin, securityId: identity.securityId, dhanSecurityId: '1333', mappingProvenance: 'SYNTHETIC_PRE_ACCESS_FIXTURE' }]);
    const day = session === 'CLOSED'
      ? { exchange: 'NSE', date: '2026-12-08', status: 'CLOSED', source: 'synthetic', sessions: [] }
      : { exchange: 'NSE', date: '2026-12-08', status: 'OPEN', source: 'synthetic', sessions: [{
        opensAt: '2026-12-08T03:45:00Z', closesAt: session === 'EARLY_CLOSE' ? '2026-12-08T09:25:43Z' : '2026-12-08T10:00:00Z',
      }] };
    const calendar = parseTradingCalendar({ schemaVersion: 1, id: 'synthetic', version: 'fixture', reviewedBy: 'fixture', days: [day] });
    let calls = 0;
    const recorder = { recordSuccess: () => {}, recordFailure: () => {}, restoreObservedState: () => ({ restored: true, priorAuthLatched: false }) };
    const client = { getConfig: () => ({ readiness: 'PRE_ACCESS_CREDENTIALS_UNAVAILABLE' }),
      getObservedState: () => ({ authLatched: false, lastFailure: null, lastSuccessAt: null, lastLatencyMs: null,
        lastAuthOutcome: 'UNKNOWN', consecutiveAuthFailures: 0 }), getStateRecorder: () => recorder,
      fetchMarketQuotes: async () => { calls++; return { ok: true, value: { metrics: { latencyMs: 0 }, dto: {
        status: 'success', data: { NSE_EQ: { '1333': { last_price: 100, ohlc: { open: 99, high: 101, low: 98, close: 100 },
          volume: 100, net_change: 1, last_trade_time: trade } } },
      } } }; },
    };
    const service = new DhanMarketDataService({ client: client as never, instrumentRegistry: registry,
      securityMaster: { getIdentity: () => identity, isEligible: () => true } as never, tradingCalendar: calendar,
      now: () => new Date('2026-12-08T09:25:44.527Z'), quoteTiming: { monotonicNow: () => 10000, sleep: async () => {} },
    });
    service.start();
    const server = createMarketDataHttpServer({ service, token: TOKEN, host: '127.0.0.1', env: {} });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const result = await call({}, {
        readPortfolio: async () => ({ revision: 5, provenanceDigest: '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f',
          capturedAt: '2026-11-22T10:16:40Z', holdings: [holding(id)] }),
        createReaders: ({ readId }) => createInProcessValuationReaders({ readId,
          transport: { ok: true, config: { baseUrl, token: TOKEN, timeoutMs: 5000, configured: true } } }),
      });
      expect(result.status).toBe(200);
      const body = result.json();
      const rows = (body.view as { rows: { valuation: { status: string; readError: { code: string; message: string } } }[] }).rows;
      expect(rows).toHaveLength(1);
      expect(rows[0]!.valuation.readError.code).toBe('STALE_DATA_SUPPRESSED');
      expect(rows[0]!.valuation.readError.message).toContain(expected);
      expect(calls).toBe(1);
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve())); service.stop();
    }
  });
});
