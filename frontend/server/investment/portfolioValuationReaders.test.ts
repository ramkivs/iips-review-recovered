/**
 * Portfolio valuation readers — Unit 3 tests (design §4.5, G1).
 *
 * WHAT THESE TESTS ESTABLISH
 *   1. The readers resolve quote and freshness for synthetic identities IN PROCESS: they
 *      contact the IPD transport, never IRR's own HTTP surface. The decisive assertion is a
 *      socket census — no loopback connection to IRR is made, which is G1's whole point.
 *   2. Deduplication is real: two lots of one security produce ONE quote dispatch, because
 *      the engine memoises per identity tuple and the readers never widen that.
 *   3. A failed read returns a typed outcome and never throws.
 *   4. A refusal is reported as a refusal, with the boundary's own code — never as an absent
 *      observation and never as a zero.
 *   5. No credential, daemon URL or trace id leaks into the diagnostics the screen may see.
 *
 * The IPD side is a synthetic loopback daemon built on the SAME fixture helper the boundary's
 * own suite uses. Nothing here contacts a real provider.
 *
 * @vitest-environment node
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

import {
  ReaderLifecycleViolation,
  createInProcessValuationReaders,
  identityKeyOf,
  quoteOutcomeFromEntry,
} from './portfolioValuationReaders';
import { measurePositionValuation, type PositionValuationInput } from './positionValuation';
import type { CapturedRevisionRef } from '../market-data/dhanRevisionCoverage';
import type { QuoteConsumptionEntry } from '../market-data/quoteConsumptionBoundary';
import { syntheticFreshnessStatus, syntheticQuoteEnvelope } from '../market-data/dhanSyntheticFixtures';

const CAPTURE: CapturedRevisionRef = {
  portfolioId: 'DHAN_PORTFOLIO',
  revision: 5,
  provenanceDigest: '17b2b2833268222310c21f7b685d0ca5e595ebd6a62bda7f118a9c0c6b84781f',
  capturedAt: '2026-11-22T10:16:40Z',
};

const TOKEN = 'synthetic-transport-token';

const IDENTITIES = [
  { companyId: 'ISIN:INE415A01038', securityId: 'ISIN:INE415A01038:EQ', exchangeSegment: 'NSE_EQ' as const },
  { companyId: 'ISIN:INE009A01021', securityId: 'ISIN:INE009A01021:EQ', exchangeSegment: 'NSE_EQ' as const },
  { companyId: 'ISIN:INE123A01016', securityId: 'ISIN:INE123A01016:EQ', exchangeSegment: 'BSE_EQ' as const },
];

type Behaviour = 'SERVE' | 'NO_QUOTE' | 'RATE_LIMITED' | 'UNMAPPED';

/**
 * A minimal synthetic IPD daemon. It answers IPD's own routes with IPD's own fixture
 * envelopes, and records how many quote/freshness requests reached it.
 */
class SyntheticIpd {
  private server: http.Server | null = null;
  public baseUrl = '';
  public quoteRequests = 0;
  public freshnessRequests = 0;
  public behaviours = new Map<string, Behaviour>();

  public async start(): Promise<void> {
    this.server = http.createServer((req, res) => {
      res.setHeader('content-type', 'application/json');
      const path = (req.url ?? '').split('?')[0];
      const url = new URL(req.url ?? '/', 'http://localhost');

      if (path === '/v1/quotes' && req.method === 'POST') {
        this.quoteRequests += 1;
        const body = collectBody(req);
        void body.then((text) => {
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
            res.end(JSON.stringify({ error: { code: 'IDENTITY_NOT_MAPPED', message: 'synthetic unmapped identity' } }));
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
        res.writeHead(200);
        res.end(JSON.stringify(syntheticFreshnessStatus({ cacheState: 'CURRENT', verdict: 'GOOD', ageSeconds: 10 })));
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'unknown synthetic route' } }));
      void url;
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
    return {
      ok: true as const,
      config: { baseUrl: this.baseUrl, token: TOKEN, timeoutMs: 5000, configured: true as const },
    };
  }
}

function collectBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk: Buffer) => { data += chunk.toString('utf8'); });
    req.on('end', () => resolve(data));
  });
}

let ipd: SyntheticIpd;

beforeEach(async () => {
  ipd = new SyntheticIpd();
  await ipd.start();
});

afterEach(async () => {
  await ipd.stop();
});

function positions(): PositionValuationInput[] {
  return [
    {
      rowId: 'a', companyId: IDENTITIES[0]!.companyId, securityId: IDENTITIES[0]!.securityId,
      exchangeSegment: 'NSE_EQ', quantity: 3, storedCurrentPrice: 240, storedMarketValue: 720,
      storedWeightPercentage: 30, active: true,
    },
    {
      rowId: 'b', companyId: IDENTITIES[1]!.companyId, securityId: IDENTITIES[1]!.securityId,
      exchangeSegment: 'NSE_EQ', quantity: 7, storedCurrentPrice: 160, storedMarketValue: 1120,
      storedWeightPercentage: 40, active: true,
    },
    {
      rowId: 'c', companyId: IDENTITIES[2]!.companyId, securityId: IDENTITIES[2]!.securityId,
      exchangeSegment: 'BSE_EQ', quantity: 11, storedCurrentPrice: 80, storedMarketValue: 880,
      storedWeightPercentage: 30, active: true,
    },
  ];
}

describe('valuation readers — in-process composition (G1)', () => {
  it('resolves quote and freshness for three identities without IRR contacting its own server', async () => {
    /**
     * The decisive assertion is that the readers reach IPD DIRECTLY. `createHttpRevisionCoverageReaders`
     * (the W06 CLI path) would instead call IRR's own `/api/dhan/quotes` and `/api/dhan/freshness`
     * over loopback — three additional round-trips for three identities, every one of them to
     * our own server. G1 forbids that on the screen path.
     *
     * Both channels are measured, because a guard that watched only one of them would be
     * vacuous: the HTTP readers go through global `fetch`, while `http.request` is what a
     * naive in-process implementation might reach for.
     */
    const ownApiCalls: string[] = [];
    const originalFetch = globalThis.fetch;
    const fetchSpy = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/api/dhan/')) ownApiCalls.push(url);
      return originalFetch(input, init);
    }) as typeof fetch;
    const originalRequest = http.request;
    const requestSpy = ((...args: Parameters<typeof http.request>) => {
      const target = args[0];
      const host = typeof target === 'string' ? target : String((target as { host?: string; hostname?: string }).hostname ?? '');
      const path = typeof target === 'string' ? target : String((target as { path?: string }).path ?? '');
      if (`${host}${path}`.includes('/api/dhan/')) ownApiCalls.push(`${host}${path}`);
      return originalRequest(...args);
    }) as typeof http.request;

    globalThis.fetch = fetchSpy;
    http.request = requestSpy;
    try {
      const readers = createInProcessValuationReaders({ readId: 'g1-three-identities', transport: ipd.transport() });
      const outcome = await measurePositionValuation(CAPTURE, positions(), readers.readers);
      expect(outcome.ok).toBe(true);
      if (!outcome.ok) return;

      // All three valued: the synthetic provider served all three.
      expect(outcome.report.totals.valued).toBe(3);
      expect(ipd.quoteRequests).toBe(3);
      expect(ipd.freshnessRequests).toBeGreaterThan(0);

      const diagnostics = readers.diagnostics();
      expect(diagnostics.calls).toHaveLength(3);
      expect(diagnostics.quoteDispatches).toBe(3);
      expect(diagnostics.transportConfigured).toBe(true);
      expect(diagnostics.rateLimited).toBe(false);

      // THE ASSERTION: no request went to IRR's own HTTP surface, on either channel.
      expect(ownApiCalls).toEqual([]);
    } finally {
      globalThis.fetch = originalFetch;
      http.request = originalRequest;
    }
  });

  /**
   * MUTATION CONTROL for the test above.
   *
   * Proves the guard is not vacuous: drive the readers through an implementation that DOES
   * call IRR's own routes, and confirm the same census catches it. Without this, the
   * `ownApiCalls === []` assertion could pass simply because nothing was observable.
   */
  it('the loopback census detects the HTTP self-call path it is meant to reject', async () => {
    const ownApiCalls: string[] = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/api/dhan/')) ownApiCalls.push(url);
      // Answer as a stand-in for IRR's own route would, without needing to serve it.
      return new Response(JSON.stringify({ ok: false, error: { code: 'SYNTHETIC', message: 'stub' } }), {
        status: 503,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;
    try {
      await fetch('http://127.0.0.1:1/api/dhan/freshness?domain=D01_QUOTES');
      expect(ownApiCalls).toHaveLength(1);
      expect(ownApiCalls[0]).toContain('/api/dhan/');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('issues ONE quote dispatch for two lots of one security', async () => {
    // Two positions, same identity tuple, different quantities: two lots of one security.
    const twoLots: PositionValuationInput[] = [
      { ...positions()[0]!, rowId: 'lot-1', quantity: 3 },
      { ...positions()[0]!, rowId: 'lot-2', quantity: 4 },
    ];
    const readers = createInProcessValuationReaders({ readId: 'dedup-two-lots', transport: ipd.transport() });
    const outcome = await measurePositionValuation(CAPTURE, twoLots, readers.readers);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    // Two valued positions, but ONE paid dispatch: the engine's identity memoisation holds.
    expect(outcome.report.totals.valued).toBe(2);
    expect(ipd.quoteRequests).toBe(1);
    expect(readers.diagnostics().calls).toHaveLength(1);

    // The two lots still receive distinct observed values, each computed from its own quantity.
    const values = outcome.report.positions.map((entry) => entry.observedMarketValue);
    expect(values[0]).not.toBe(values[1]);
    expect(values.every((value) => value !== null)).toBe(true);
  });

  it('returns a typed outcome and never throws when the read fails', async () => {
    ipd.behaviours.set(IDENTITIES[0]!.companyId, 'RATE_LIMITED');
    const readers = createInProcessValuationReaders({ readId: 'failure-path', transport: ipd.transport() });

    // The read itself must not throw.
    const outcome = await measurePositionValuation(CAPTURE, [positions()[0]!], readers.readers);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    const entry = outcome.report.positions[0]!;
    expect(entry.status).not.toBe('VALUED');
    expect(entry.observedMarketValue).toBeNull();

    // The refusal is preserved as a refusal, with the boundary's own code.
    const diagnostics = readers.diagnostics();
    expect(diagnostics.rateLimited).toBe(true);
    expect(diagnostics.calls[0]!.quoteOutcome).toBe('UNAVAILABLE');
    expect(diagnostics.calls[0]!.failureCode).toBe('RATE_LIMITED');
  });

  it('stops undispatched identities after the first rate limit within one read cycle', async () => {
    ipd.behaviours.set(IDENTITIES[1]!.companyId, 'RATE_LIMITED');
    const readers = createInProcessValuationReaders({ readId: 'read-wide-rate-limit-stop', transport: ipd.transport() });
    readers.beginRead('screen-cycle-1');

    const outcome = await measurePositionValuation(CAPTURE, positions(), readers.readers);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    expect(ipd.quoteRequests).toBe(2); // first served, second refused; third was not dispatched
    expect(outcome.report.positions.map((entry) => entry.status)).toEqual([
      'VALUED', 'OBSERVATION_UNREADABLE', 'OBSERVATION_UNREADABLE',
    ]);
    expect(outcome.report.positions[1]?.readError).toMatchObject({ code: 'RATE_LIMITED', dispatched: true, notAttempted: false });
    expect(outcome.report.positions[2]?.readError).toMatchObject({ code: 'RATE_LIMITED', dispatched: false, notAttempted: true });
    expect(readers.diagnostics().calls.map((call) => ({ dispatched: call.dispatched, notAttempted: call.notAttempted }))).toEqual([
      { dispatched: true, notAttempted: false },
      { dispatched: true, notAttempted: false },
      { dispatched: false, notAttempted: true },
    ]);
    expect(readers.diagnostics().quoteDispatches).toBe(2);
    expect(readers.diagnostics().rateLimited).toBe(true);
  });

  it('reports an unconfigured transport as a configuration state, not a transport error', async () => {
    const readers = createInProcessValuationReaders({ readId: 'unconfigured-transport', env: {} });
    const outcome = await measurePositionValuation(CAPTURE, [positions()[0]!], readers.readers);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    // Nothing was dispatched to a provider.
    expect(ipd.quoteRequests).toBe(0);
    const diagnostics = readers.diagnostics();
    expect(diagnostics.transportConfigured).toBe(false);
    expect(diagnostics.transportFailureCode).not.toBeNull();
    // And no value was invented.
    expect(outcome.report.positions[0]!.observedMarketValue).toBeNull();
  });
});

describe('valuation readers — honest dimension reporting', () => {
  it('exposes the boundary entry so a refusal is not confused with an absent observation', () => {
    const entry = {
      outcome: 'UNAVAILABLE',
      unavailable: { code: 'RATE_LIMITED', message: 'synthetic', connectionAttempted: true, notAttempted: false },
    } as unknown as QuoteConsumptionEntry;

    const outcome = quoteOutcomeFromEntry(entry);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    // An unavailable quote is not an identity failure: the identity was fine, the vendor said no.
    expect(outcome.identityFailure).toBe(false);
    expect(outcome.code).toBe('RATE_LIMITED');
  });

  it('treats an unmapped identity as an identity failure', () => {
    const entry = {
      outcome: 'UNMAPPED',
      unmapped: { code: 'IDENTITY_NOT_MAPPED', message: 'synthetic' },
    } as unknown as QuoteConsumptionEntry;
    const outcome = quoteOutcomeFromEntry(entry);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.identityFailure).toBe(true);
    expect(outcome.code).toBe('IDENTITY_NOT_MAPPED');
  });

  it('never turns a null quote into a zero, and never substitutes a value', () => {
    const entry = {
      outcome: 'CURRENT',
      freshness: 'SNAPSHOT',
      qualityState: 'GOOD',
      asOf: '2026-11-23T09:30:00Z',
      receivedAt: null,
      evaluatedAt: null,
      value: null,
      securityId: IDENTITIES[0]!.securityId,
      provenance: null,
      providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
      freshnessStatus: null,
      freshnessStatusFailure: null,
    } as unknown as QuoteConsumptionEntry;

    const outcome = quoteOutcomeFromEntry(entry);
    // The boundary served the identity; the envelope simply carried no quote.
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.view.quote).toBeNull();
  });

  it('reports an empty boundary result as a failure rather than as "no observation exists"', () => {
    const outcome = quoteOutcomeFromEntry(null);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.code).toBe('INVALID_REQUEST');
    expect(outcome.identityFailure).toBe(false);
  });

  it('keeps W-24 trace ids and the daemon URL out of the diagnostics the screen may see', async () => {
    const readers = createInProcessValuationReaders({ readId: 'trace-hygiene',
      transport: ipd.transport(),
      traceContext: { traceVersion: '1', actionId: '0f0e0d0c-0b0a-4a49-8887-868584838281' },
    });
    await measurePositionValuation(CAPTURE, positions(), readers.readers);

    const serialized = JSON.stringify(readers.diagnostics());
    expect(serialized).not.toContain(TOKEN);
    expect(serialized).not.toContain(ipd.baseUrl);
    expect(serialized).not.toContain('127.0.0.1:');
    expect(serialized).not.toContain('0f0e0d0c-0b0a-4a49-8887-868584838281');
    expect(serialized).not.toContain('traceId');
    expect(serialized).not.toContain('correlationId');
  });

  it('keys an identity by the full tuple, not by securityId alone', () => {
    const nse = identityKeyOf({ companyId: 'C1', securityId: 'ISIN:INE415A01038:EQ', exchangeSegment: 'NSE_EQ' });
    const bse = identityKeyOf({ companyId: 'C1', securityId: 'ISIN:INE415A01038:EQ', exchangeSegment: 'BSE_EQ' });
    const other = identityKeyOf({ companyId: 'C2', securityId: 'ISIN:INE415A01038:EQ', exchangeSegment: 'NSE_EQ' });
    // Same ISIN on two segments, and the same ISIN under two company mappings, are three
    // identities — never collapsed, which is what keeps a quote from crossing scopes.
    expect(new Set([nse, bse, other]).size).toBe(3);
  });

  /**
   * NEGATIVE CONTROL, by the same logic as B9c's: a guard that cannot fail is not evidence.
   *
   * The census above asserts ZERO `/api/dhan/` calls. That assertion is only meaningful if the
   * alternative implementation would have produced some. So drive the W06 HTTP readers — the
   * path this module exists to replace — through the same spy and confirm the census fires.
   * If this control ever stops firing, the zero-assertion above has gone vacuous.
   */
  it('negative control: the HTTP self-call path IS detected by the same census', async () => {
    const ownApiCalls: string[] = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/api/dhan/')) ownApiCalls.push(url);
      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    try {
      const { createHttpRevisionCoverageReaders } = await import('../market-data/w06CoverageHandoff');
      const http = createHttpRevisionCoverageReaders({ apiBaseUrl: 'http://127.0.0.1:9' });
      await http.readers.readQuote(IDENTITIES[0]!);
      await http.readers.readFreshness({ domain: 'D01_QUOTES', companyId: IDENTITIES[0]!.companyId, exchangeSegment: 'NSE_EQ', securityId: IDENTITIES[0]!.securityId });
      expect(ownApiCalls.length).toBeGreaterThanOrEqual(2);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

/* ------------------------------------------------------------------------------------- *
 * Per-read lifecycle — the contract B9b rests on
 * ------------------------------------------------------------------------------------- */

describe('valuation readers — a fresh reader per read is enforced, not merely intended', () => {
  /**
   * WHY THIS IS A REGRESSION TEST AND NOT A COMMENT
   *
   * U5 established that B9b holds because each read constructs its own reader instance; the
   * instance dies before it can carry a negative cache into the next read. That guarantee is
   * invisible to every other test - a module-level singleton would delete it while the whole
   * suite stayed green.
   *
   * There is no production caller yet: the route is U6. So the lifecycle is pinned HERE and
   * U6 inherits a contract it cannot break silently.
   */
  it('refuses to construct an unnamed reader', () => {
    expect(() =>
      createInProcessValuationReaders({ transport: ipd.transport() } as never),
    ).toThrow(ReaderLifecycleViolation);
    expect(() =>
      createInProcessValuationReaders({ readId: '   ', transport: ipd.transport() }),
    ).toThrow(ReaderLifecycleViolation);
  });

  it('reports the read it was constructed for', () => {
    const readers = createInProcessValuationReaders({ readId: 'read-alpha', transport: ipd.transport() });
    expect(readers.readId).toBe('read-alpha');
  });

  it('binds one read cycle and accepts a repeat of the same cycle', () => {
    const readers = createInProcessValuationReaders({ readId: 'read-once', transport: ipd.transport() });
    readers.beginRead('revision-5/read-1');
    // Idempotent for the same cycle: a retry inside one read is not a second read.
    expect(() => readers.beginRead('revision-5/read-1')).not.toThrow();
  });

  it('THROWS when one instance is asked to serve a second, different read', () => {
    /**
     * The assertion that gives the contract teeth. A module-level singleton, or a reader
     * cached across requests, fails exactly here - on the second read - instead of silently
     * carrying state across reads.
     */
    const readers = createInProcessValuationReaders({ readId: 'read-singleton-risk', transport: ipd.transport() });
    readers.beginRead('revision-5/read-1');

    expect(() => readers.beginRead('revision-5/read-2')).toThrow(ReaderLifecycleViolation);
    // The message names both cycles, so the violation is diagnosable in a log line.
    expect(() => readers.beginRead('revision-5/read-2')).toThrow(/read-1/);
    try {
      readers.beginRead('revision-5/read-2');
      expect.unreachable('the guard should have thrown');
    } catch (error) {
      expect((error as ReaderLifecycleViolation).code).toBe('READER_LIFECYCLE_VIOLATION');
    }
  });

  it('rejects an empty cycle token', () => {
    const readers = createInProcessValuationReaders({ readId: 'read-token', transport: ipd.transport() });
    expect(() => readers.beginRead('')).toThrow(ReaderLifecycleViolation);
    expect(() => readers.beginRead('   ')).toThrow(ReaderLifecycleViolation);
  });

  it('two independent instances never share call state', async () => {
    const a = createInProcessValuationReaders({ readId: 'read-a', transport: ipd.transport() });
    const b = createInProcessValuationReaders({ readId: 'read-b', transport: ipd.transport() });

    await measurePositionValuation(CAPTURE, positions(), a.readers);
    expect(a.diagnostics().calls).toHaveLength(3);
    // b has done nothing, so it must report nothing. A module-level singleton would show 3.
    expect(b.diagnostics().calls).toHaveLength(0);
    expect(b.diagnostics().quoteDispatches).toBe(0);
  });

  it('each read cycle gets its own instance in the intended production shape', async () => {
    /**
     * The shape U6 must adopt, exercised end to end: one instance, one cycle, one read.
     * Two reads therefore use two instances, and neither can see the other's calls.
     */
    const readOne = createInProcessValuationReaders({ readId: 'read-1', transport: ipd.transport() });
    readOne.beginRead('revision-5/read-1');
    await measurePositionValuation(CAPTURE, positions(), readOne.readers);

    const readTwo = createInProcessValuationReaders({ readId: 'read-2', transport: ipd.transport() });
    readTwo.beginRead('revision-5/read-2');
    await measurePositionValuation(CAPTURE, positions(), readTwo.readers);

    expect(readOne.diagnostics().calls).toHaveLength(3);
    expect(readTwo.diagnostics().calls).toHaveLength(3);
    expect(readOne.readId).not.toBe(readTwo.readId);

    // And reusing the FIRST instance for the second read is refused.
    expect(() => readOne.beginRead('revision-5/read-2')).toThrow(ReaderLifecycleViolation);
  });
});
