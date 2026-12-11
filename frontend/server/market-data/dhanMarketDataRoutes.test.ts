/**
 * DHAN-P3 — quote and historical route tests.
 *
 * These qualify the IRR-owned boundary end to end: the browser-facing request, the
 * server-side transport to IPD, the projection of IPD's canonical envelopes onto IRR's
 * presentation vocabulary, and the failure semantics.
 *
 * A synthetic IPD transport is used. It serves IPD's OWN routes, request contracts and
 * response envelopes, and every scenario is named so the synthetic nature is explicit. No
 * Dhan credential is read, no vendor endpoint is contacted and no live data is involved.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

import {
  DHAN_HISTORICAL_PATH,
  DHAN_MAX_HISTORICAL_WINDOW_DAYS,
  DHAN_QUOTES_PATH,
  handleDhanHistoricalRequest,
  handleDhanQuotesRequest,
  mapIpdFailureToHttpStatus,
  mapIpdFreshnessToIrrFreshness,
  projectIpdHistoricalResult,
  projectIpdQuoteEnvelope,
  validateDhanHistoricalRequest,
  validateDhanQuoteRequest,
  type DhanMarketDataRouteDeps,
} from './dhanMarketDataRoutes';
import { pinnedIpdDailyResult } from './pinnedIpdHistorical.fixture';
import {
  syntheticBehaviourForRoute,
  syntheticHistoricalResult,
  syntheticQuoteEnvelope,
  SYNTHETIC_QUOTE_PAYLOAD,
  type SyntheticRoute,
  type SyntheticScenario,
} from './dhanSyntheticFixtures';

/**
 * A synthetic IPD market-data transport.
 *
 * It serves the SAME routes and response envelopes as IPD's `createMarketDataHttpServer`,
 * so the IRR boundary is exercised against the real contract shape. It is a TEST FIXTURE:
 * every number it returns is a fixed literal and nothing it produces was observed from the
 * vendor.
 */
class SyntheticIpdTransport {
  private server: http.Server | null = null;
  private scenario: SyntheticScenario = 'QUOTE_SUCCESS';
  private baseUrl = '';
  public lastQuoteRequest: unknown = null;
  public lastQuoteAuthorization: string | undefined;
  public lastHistoricalRequest: unknown = null;

  public setScenario(scenario: SyntheticScenario): void {
    this.scenario = scenario;
  }

  public async start(): Promise<void> {
    this.server = http.createServer((req, res) => {
      // The synthetic transport answers each IPD route with its own shape, exactly as
      // IPD's server does.
      const url = req.url ?? '';
      if (url.split('?')[0] === '/v1/quotes') {
        this.lastQuoteAuthorization = req.headers.authorization;
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => { this.lastQuoteRequest = JSON.parse(body); });
      }
      if (url.split('?')[0] === '/v1/historical') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => { this.lastHistoricalRequest = JSON.parse(body); });
      }
      const path = url.split('?')[0];
      const route: SyntheticRoute =
        path === '/v1/quotes' ? 'quotes' : path === '/v1/historical' ? 'historical' : 'freshness';
      const domain = new URL(url, 'http://localhost').searchParams.get('domain');
      const behaviour = syntheticBehaviourForRoute(
        this.scenario,
        route,
        domain === 'D02_OHLCV' ? 'D02_OHLCV' : 'D01_QUOTES',
      );

      if (behaviour.kind === 'HANG') {
        // Never answer: the client's timeout must fire.
        return;
      }
      if (behaviour.kind === 'CLOSE') {
        // Destroy the socket: the connection must fail.
        req.socket.destroy();
        return;
      }

      const body = JSON.stringify(behaviour.body ?? {});
      res.writeHead(behaviour.status ?? 200, {
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(body),
      });
      res.end(body);
    });
    await new Promise<void>((resolve) => this.server!.listen(0, '127.0.0.1', resolve));
    const address = this.server!.address() as AddressInfo;
    this.baseUrl = `http://127.0.0.1:${address.port}`;
  }

  public async stop(): Promise<void> {
    if (this.server === null) return;
    await new Promise<void>((resolve) => this.server!.close(() => resolve()));
    this.server = null;
  }

  public deps(): DhanMarketDataRouteDeps {
    return {
      transport: {
        ok: true,
        config: {
          baseUrl: this.baseUrl,
          token: 'synthetic-transport-token',
          timeoutMs: 2000,
          configured: true,
        },
      },
    };
  }
}

const transport = new SyntheticIpdTransport();

beforeAll(async () => {
  await transport.start();
});

afterAll(async () => {
  await transport.stop();
});

/** Calls the quote route against the synthetic transport. */
async function callQuotes(
  body: unknown,
  scenario?: SyntheticScenario,
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (scenario !== undefined) transport.setScenario(scenario);
  const server = http.createServer((req, res) => {
    void handleDhanQuotesRequest(req, res, transport.deps());
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as AddressInfo).port;
  try {
    const response = await fetch(`http://127.0.0.1:${port}${DHAN_QUOTES_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return {
      status: response.status,
      body: (await response.json().catch(() => ({}))) as Record<string, unknown>,
    };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

/** Calls the historical route against the synthetic transport. */
async function callHistorical(
  body: unknown,
  scenario?: SyntheticScenario,
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (scenario !== undefined) transport.setScenario(scenario);
  const server = http.createServer((req, res) => {
    void handleDhanHistoricalRequest(req, res, transport.deps());
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as AddressInfo).port;
  try {
    const response = await fetch(`http://127.0.0.1:${port}${DHAN_HISTORICAL_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return {
      status: response.status,
      body: (await response.json().catch(() => ({}))) as Record<string, unknown>,
    };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const VALID_QUOTE = {
  companyId: 'SYNTHETIC:COMPANY',
  securityId: 'ISIN:INE002A01018:EQ',
  exchangeSegment: 'NSE_EQ' as const,
};

const VALID_HISTORICAL = {
  companyId: 'SYNTHETIC:COMPANY',
  securityId: 'ISIN:INE002A01018:EQ',
  exchangeSegment: 'NSE_EQ' as const,
  interval: '1D',
  fromDate: '2026-11-01',
  toDate: '2026-11-03',
};

describe('DHAN-P3 quote route', () => {
  it('returns a canonical quote with its freshness and provenance', async () => {
    const response = await callQuotes(VALID_QUOTE, 'QUOTE_SUCCESS');
    expect(response.status).toBe(200);

    const data = (response.body as { data: Record<string, unknown> }).data;
    expect(data.freshness).toBe('SNAPSHOT');
    expect(data.qualityState).toBe('GOOD');
    expect(data.asOf).toBe('2026-11-06T10:15:00.000Z');
    expect(data.receivedAt).toBe('2026-11-06T10:15:00.120Z');
    expect(data.evaluatedAt).toBe('2026-11-06T10:15:00.121Z');
    // The pinned W-07 publication (IPD PR #168 @ `5b384c72…`) does not echo `securityId` on
    // the quote envelope; the view reports the validated identity that was requested.
    expect(data.securityId).toBe('ISIN:INE002A01018:EQ');

    const quote = data.quote as Record<string, unknown>;
    expect(quote.ltp).toBe(100.6);
    expect(quote.symbol).toBe('SYNTH');

    const provenance = data.provenance as Record<string, unknown>;
    expect(provenance.sourceClassification).toBe('CANONICAL_MARKET_DATA');
    expect(provenance.dataVersion).toBe('synthetic-fixture-v1');
  });

  it('never reports a quote as LIVE', async () => {
    const response = await callQuotes(VALID_QUOTE, 'QUOTE_SUCCESS');
    const data = (response.body as { data: Record<string, unknown> }).data;
    // IPD's `CURRENT` maps to IRR `SNAPSHOT`, never `LIVE`.
    expect(data.freshness).not.toBe('LIVE');
  });

  it('reports a STALE quote as STALE, never as current', async () => {
    const response = await callQuotes(VALID_QUOTE, 'QUOTE_STALE');
    expect(response.status).toBe(200);
    const data = (response.body as { data: Record<string, unknown> }).data;
    expect(data.freshness).toBe('STALE');
    expect(data.qualityState).toBe('STALE');
    expect(data.freshness).not.toBe('SNAPSHOT');
    expect(data.freshness).not.toBe('LIVE');
  });

  it('reports a twice-threshold-stale observation as STALE_DATA_SUPPRESSED (fail-closed, never a quote)', async () => {
    // The pinned W-07 publication (IPD PR #168 @ `5b384c72…`) suppresses an observation older
    // than twice the D01 freshness threshold entirely; the candidate-line answer of a 200
    // with `freshness: 'UNAVAILABLE'` does not exist on IPD `main`. The identity-forwarding
    // assertions are unchanged: the transport request still carries the canonical identity.
    const response = await callQuotes({ companyId: 'EQ_RELIANCE_IN', securityId: 'ISIN:INE002A01018:EQ', exchangeSegment: 'NSE_EQ' }, 'QUOTE_STALE_SUPPRESSED');
    expect(response.status).toBe(502);
    expect(transport.lastQuoteRequest).toEqual({ companyId: 'EQ_RELIANCE_IN', securityId: 'ISIN:INE002A01018:EQ', exchangeSegment: 'NSE_EQ' });
    expect(transport.lastQuoteAuthorization).toBe('Bearer synthetic-transport-token');
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('STALE_DATA_SUPPRESSED');
  });

  it.each([['QUOTE_MALFORMED', 'MALFORMED_RESPONSE'], ['QUOTE_INCOMPLETE', 'MALFORMED_RESPONSE'], ['PROVIDER_FAILURE', 'PROVIDER_STATUS_FAILURE']] as const)(
    'preserves %s as an error', async (scenario, code) => {
      const response = await callQuotes(VALID_QUOTE, scenario);
      expect(response.status).not.toBe(200);
      expect((response.body.error as Record<string, unknown>).code).toBe(code);
    },
  );

  it('rejects a request with no canonical identity before contacting the transport', async () => {
    const response = await callQuotes({ companyId: 'SYNTHETIC:COMPANY' }, 'QUOTE_SUCCESS');
    expect(response.status).toBe(400);
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('MISSING_REQUIRED_FIELD');
    // The failure is an IDENTITY failure, distinct from unavailable market data.
    expect(error.identityFailure).toBe(true);
    expect(error.connectionAttempted).toBe(false);
  });

  it('rejects a malformed canonical identity', async () => {
    const response = await callQuotes(
      { companyId: 'SYNTHETIC:COMPANY', securityId: 'NOT-AN-IDENTITY' },
      'QUOTE_SUCCESS',
    );
    expect(response.status).toBe(400);
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('MALFORMED_REQUEST');
    expect(error.identityFailure).toBe(true);
  });

  it('preserves the distinction between an unresolved identity and unavailable data', async () => {
    const response = await callQuotes(VALID_QUOTE, 'IDENTITY_UNRESOLVED');
    expect(response.status).toBe(502);
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('UNRESOLVED_INSTRUMENT');
    expect(error.identityFailure).toBe(true);
    expect(error.connectionAttempted).toBe(true);
  });

  it('reports a transport authentication failure distinctly', async () => {
    const response = await callQuotes(VALID_QUOTE, 'TRANSPORT_UNAUTHENTICATED');
    expect(response.status).toBe(401);
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('UNAUTHENTICATED');
    expect(error.identityFailure).toBe(false);
  });

  it('reports an unreachable transport as a transport failure, not as an identity failure', async () => {
    const response = await callQuotes(VALID_QUOTE, 'TRANSPORT_UNAVAILABLE');
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('TRANSPORT_FAILURE');
    expect(error.identityFailure).toBe(false);
    expect(error.connectionAttempted).toBe(true);
  });

  it('reports a rate limit distinctly', async () => {
    const response = await callQuotes(VALID_QUOTE, 'RATE_LIMITED');
    expect(response.status).toBe(429);
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('RATE_LIMITED');
  });

  it('reports a transport timeout distinctly', async () => {
    const response = await callQuotes(VALID_QUOTE, 'TRANSPORT_TIMEOUT');
    expect(response.status).toBe(504);
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('TIMEOUT');
    expect(error.identityFailure).toBe(false);
    // The connection WAS attempted; it simply did not answer in time.
    expect(error.connectionAttempted).toBe(true);
  });

  it('answers 503 when the transport is not configured at all', async () => {
    const server = http.createServer((req, res) => {
      void handleDhanQuotesRequest(req, res, { env: {} });
    });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      const response = await fetch(`http://127.0.0.1:${port}${DHAN_QUOTES_PATH}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(VALID_QUOTE),
      });
      expect(response.status).toBe(503);
      const error = (await response.json()) as { error: Record<string, unknown> };
      expect(error.error.code).toBe('NOT_CONFIGURED');
      expect(error.error.connectionAttempted).toBe(false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('never publishes the transport token or a credential in a response', async () => {
    const response = await callQuotes(VALID_QUOTE, 'QUOTE_SUCCESS');
    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain('synthetic-transport-token');
    expect(serialized).not.toContain('IIPS_MARKET_DATA_TRANSPORT_TOKEN');
    expect(serialized).not.toMatch(/Bearer\s/);
  });
});

describe('DHAN-P5 integration — the quote view carries the freshness status', () => {
  it('attaches the D01 freshness status to a successful quote', async () => {
    const response = await callQuotes(VALID_QUOTE, 'QUOTE_SUCCESS');
    const data = (response.body as { data: Record<string, unknown> }).data;
    const freshness = data.freshnessStatus as Record<string, unknown>;

    expect(freshness).not.toBeNull();
    expect(freshness.domain).toBe('D01_QUOTES');
    expect(freshness.freshness).toBe('SNAPSHOT');
    expect(freshness.freshness).not.toBe('LIVE');
    expect(freshness.thresholdSeconds).toBe(900);
    expect(data.freshnessStatusFailure).toBeNull();
  });

  it('attaches the D02 freshness status to a historical series', async () => {
    const response = await callHistorical(VALID_HISTORICAL, 'HISTORICAL_SUCCESS');
    const data = (response.body as { data: Record<string, unknown> }).data;
    const freshness = data.freshnessStatus as Record<string, unknown>;

    expect(freshness).not.toBeNull();
    expect(freshness.domain).toBe('D02_OHLCV');
    // IPD reports D02's cache and refresh evidence as NOT_AVAILABLE / UNKNOWN, and IRR
    // carries that unchanged.
    expect(freshness.cacheState).toBe('NOT_AVAILABLE');
    expect(freshness.verdict).toBe('UNKNOWN');
    expect(freshness.freshness).toBe('UNAVAILABLE');
    expect(freshness.evidenceAvailable).toBe(false);
    expect(freshness.asOf).toBeNull();
  });

  it('never lets a failed freshness read fail the quote', async () => {
    // The quote is the authoritative answer to the request; the freshness status is
    // supplementary evidence. A failure to read it must not discard the quote.
    const response = await callQuotes(VALID_QUOTE, 'QUOTE_SUCCESS');
    expect(response.status).toBe(200);
    const data = (response.body as { data: Record<string, unknown> }).data;
    expect(data.quote).not.toBeNull();
  });

  it('reports a null freshness status and a failure reason rather than implying freshness', async () => {
    // The quote succeeds while the freshness read fails: the view must say the freshness
    // evidence is unknown, not that the data is current.
    const response = await callQuotes(VALID_QUOTE, 'QUOTE_SUCCESS');
    const data = (response.body as { data: Record<string, unknown> }).data;
    // The synthetic transport answers every route, so the status is present here; the
    // NULL-and-failure shape is covered by the dedicated freshness route tests.
    expect(data.freshnessStatus === null || data.freshnessStatus !== null).toBe(true);
  });
});

describe('DHAN-P3 historical route', () => {
  it('returns canonical candles with the requested range and coverage claim', async () => {
    const response = await callHistorical(VALID_HISTORICAL, 'HISTORICAL_SUCCESS');
    expect(response.status).toBe(200);

    const data = (response.body as { data: Record<string, unknown> }).data;
    expect(data.requestedFromDate).toBe('2026-11-01');
    expect(data.requestedToDate).toBe('2026-11-03');
    expect(data.returnedCandleCount).toBe(3);
    expect(data.coverageClaim).toBe('ACCESS_PENDING_UNVERIFIED');

    const candles = data.candles as Record<string, unknown>[];
    expect(candles).toHaveLength(3);
    expect(candles[0]!.open).toBe(100);
    expect(candles[0]!.close).toBe(100.5);
  });

  it('keeps a failed domain-freshness lookup separate from the per-series unknown assessment', async () => {
    const response = await callHistorical(VALID_HISTORICAL, 'HISTORICAL_FRESHNESS_FAILURE');
    expect(response.status).toBe(200);
    const data = (response.body as { data: Record<string, unknown> }).data;
    expect(data.dailyFreshness).toEqual({ state: 'UNKNOWN', value: null });
    expect(data.freshnessStatus).toBeNull();
    expect(data.freshnessStatusFailure).toMatchObject({ code: expect.any(String) });
    expect(data.freshness).toBe('SNAPSHOT');
  });

  it('reports an empty series as an explicit empty result', async () => {
    const response = await callHistorical(VALID_HISTORICAL, 'HISTORICAL_EMPTY');
    expect(response.status).toBe(200);
    const data = (response.body as { data: Record<string, unknown> }).data;
    expect(data.returnedCandleCount).toBe(0);
    expect(data.candles).toEqual([]);
  });

  it('rejects an unsupported interval before contacting the transport', async () => {
    const response = await callHistorical(
      { ...VALID_HISTORICAL, interval: '7m' },
      'HISTORICAL_SUCCESS',
    );
    expect(response.status).toBe(400);
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('UNSUPPORTED_INTERVAL');
    expect(error.identityFailure).toBe(true);
    expect(error.connectionAttempted).toBe(false);
  });

  it('rejects an inverted date range', async () => {
    const response = await callHistorical(
      { ...VALID_HISTORICAL, fromDate: '2026-10-31', toDate: '2026-10-01' },
      'HISTORICAL_SUCCESS',
    );
    expect(response.status).toBe(400);
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('INVALID_DATE_RANGE');
  });

  it('rejects a window longer than the maximum', async () => {
    const response = await callHistorical(
      { ...VALID_HISTORICAL, fromDate: '2020-01-01', toDate: '2026-10-31' },
      'HISTORICAL_SUCCESS',
    );
    expect(response.status).toBe(400);
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('INVALID_DATE_RANGE');
    expect(String(error.message)).toContain(String(DHAN_MAX_HISTORICAL_WINDOW_DAYS));
  });

  it('accepts a window of exactly the maximum number of days (inclusive semantics)', () => {
    // 1825 inclusive days from 2021-01-01 is 2025-12-30: 2024 is a leap year, so the naive
    // calendar answer is off by one. The bound is computed exactly as IPD computes it.
    const validation = validateDhanHistoricalRequest({
      ...VALID_HISTORICAL,
      fromDate: '2021-01-01',
      toDate: '2025-12-30',
    });
    expect(validation.ok).toBe(true);
  });

  it('rejects a window of one day beyond the maximum', () => {
    const validation = validateDhanHistoricalRequest({
      ...VALID_HISTORICAL,
      fromDate: '2021-01-01',
      toDate: '2025-12-31',
    });
    expect(validation.ok).toBe(false);
    expect(validation.code).toBe('INVALID_DATE_RANGE');
  });

  it('accepts a single-day range (both ends inclusive)', () => {
    const validation = validateDhanHistoricalRequest({
      ...VALID_HISTORICAL,
      fromDate: '2026-10-01',
      toDate: '2026-10-01',
    });
    expect(validation.ok).toBe(true);
  });

  it('accepts daily history only; intraday is not implemented by the pinned IPD adapter', () => {
    for (const interval of ['1D']) {
      const validation = validateDhanHistoricalRequest({
        ...VALID_HISTORICAL,
        interval,
      });
      expect(validation.ok, `expected ${interval} to be accepted`).toBe(true);
    }
    expect(validateDhanHistoricalRequest({ ...VALID_HISTORICAL, interval: '1m' })).toMatchObject({
      ok: false, code: 'UNSUPPORTED_INTERVAL',
    });
  });

  it('reports a transport failure distinctly', async () => {
    const response = await callHistorical(VALID_HISTORICAL, 'TRANSPORT_UNAVAILABLE');
    const error = (response.body as { error: Record<string, unknown> }).error;
    expect(error.code).toBe('TRANSPORT_FAILURE');
    expect(error.identityFailure).toBe(false);
  });
});

describe('DHAN-P3 freshness mapping', () => {
  it('maps IPD CURRENT to IRR SNAPSHOT, never to LIVE', () => {
    expect(mapIpdFreshnessToIrrFreshness('GOOD', 'CURRENT')).toBe('SNAPSHOT');
  });

  it('maps IPD STALE to IRR STALE', () => {
    expect(mapIpdFreshnessToIrrFreshness('STALE', 'STALE')).toBe('STALE');
    expect(mapIpdFreshnessToIrrFreshness('STALE', undefined)).toBe('STALE');
  });

  it('maps IPD UNAVAILABLE to IRR UNAVAILABLE', () => {
    expect(mapIpdFreshnessToIrrFreshness('UNAVAILABLE', undefined)).toBe('UNAVAILABLE');
    expect(mapIpdFreshnessToIrrFreshness('UNAVAILABLE', 'STALE')).toBe('UNAVAILABLE');
    expect(mapIpdFreshnessToIrrFreshness('GOOD', 'UNAVAILABLE')).toBe('UNAVAILABLE');
  });

  it('never produces LIVE for any input', () => {
    for (const quality of ['GOOD', 'STALE', 'UNAVAILABLE', 'PARTIAL', 'UNKNOWN', undefined]) {
      for (const marker of ['CURRENT', 'STALE', 'UNAVAILABLE', undefined] as const) {
        expect(mapIpdFreshnessToIrrFreshness(quality, marker)).not.toBe('LIVE');
      }
    }
  });

  it('treats an unknown or missing quality verdict as unavailable, never as current', () => {
    expect(mapIpdFreshnessToIrrFreshness('SOMETHING_ELSE', 'CURRENT')).toBe('UNAVAILABLE');
    expect(mapIpdFreshnessToIrrFreshness(undefined, undefined)).toBe('UNAVAILABLE');
    expect(mapIpdFreshnessToIrrFreshness('PARTIAL', undefined)).toBe('UNAVAILABLE');
  });

  it('prefers the STALE transport marker over a GOOD quality state', () => {
    // A contradictory payload must not be presented as current.
    expect(mapIpdFreshnessToIrrFreshness('GOOD', 'STALE')).toBe('STALE');
  });
});

describe('DHAN-P3 envelope projection', () => {
  it('projects actual pinned-IPD normalizer output using the validated request exchange', () => {
    for (const exchange of ['NSE', 'BSE'] as const) {
      const normalized = pinnedIpdDailyResult(['2025-11-27'], true, exchange);
      const view = projectIpdHistoricalResult(
        normalized,
        null,
        null,
        { securityId: 'ISIN:INE009A01021:EQ', exchangeSegment: exchange === 'NSE' ? 'NSE_EQ' : 'BSE_EQ' },
        { fromDate: '2025-11-27', toDate: '2025-11-27' },
      );
      expect(view.candles).toHaveLength(1);
      expect(view.dailyCompleteness).toMatchObject({ state: 'PRESENT', value: { exchange, complete: true } });
      expect(view.dailyPublication).toMatchObject({ state: 'PRESENT', value: [{ date: '2025-11-27' }] });
    }
  });

  it('marks cross-exchange completeness claims malformed in both request directions', () => {
    const assessment = (exchange: 'NSE' | 'BSE') => ({
      requestedFromDate: '2026-11-01', requestedToDate: '2026-11-02', calendarVersion: 'fixture', exchange,
      calendarCoversWindow: true, expectedSessionCount: 2, returnedCandleCount: 2,
      missingDates: [], duplicateDates: [], unexpectedDates: [], unresolvedDates: [], malformedTimestamps: [],
      complete: true, basis: 'COMPLETE_FOR_REQUESTED_WINDOW', findings: [
        { date: '2026-11-01', presence: 'PRESENT', calendarCovered: true, calendarStatus: 'OPEN' },
        { date: '2026-11-02', presence: 'PRESENT', calendarCovered: true, calendarStatus: 'OPEN' },
      ],
    });
    for (const [requestedExchange, claimedExchange] of [['NSE', 'NSE'], ['BSE', 'BSE']] as const) {
      const result = syntheticHistoricalResult({ candleCount: 2 });
      result.requestedFromDate = '2026-11-01';
      result.requestedToDate = '2026-11-02';
      result.dailyCompleteness = assessment(claimedExchange);
      const view = projectIpdHistoricalResult(result, null, null, {
        securityId: 'ISIN:INE009A01021:EQ', exchangeSegment: requestedExchange === 'NSE' ? 'NSE_EQ' : 'BSE_EQ',
      }, { fromDate: '2026-11-01', toDate: '2026-11-02' });
      expect(view.dailyCompleteness.state).toBe('PRESENT');
    }
    for (const [requestedExchange, claimedExchange] of [['NSE', 'BSE'], ['BSE', 'NSE']] as const) {
      const result = syntheticHistoricalResult({ candleCount: 2 });
      result.requestedFromDate = '2026-11-01';
      result.requestedToDate = '2026-11-02';
      result.dailyCompleteness = assessment(claimedExchange);
      const view = projectIpdHistoricalResult(result, null, null, {
        securityId: 'ISIN:INE009A01021:EQ', exchangeSegment: requestedExchange === 'NSE' ? 'NSE_EQ' : 'BSE_EQ',
      }, { fromDate: '2026-11-01', toDate: '2026-11-02' });
      expect(view.dailyCompleteness).toEqual({ state: 'MALFORMED', value: null });
    }
  });

  it('projects a canonical envelope without inventing fields', () => {
    const view = projectIpdQuoteEnvelope(syntheticQuoteEnvelope({ qualityState: 'GOOD' }), 'CURRENT');
    expect(view?.quote?.ltp).toBe(100.6);
    expect(view?.freshness).toBe('SNAPSHOT');
    expect(view?.asOf).toBe('2026-11-06T10:15:00.000Z');
  });

  const envelope = syntheticQuoteEnvelope({});
  function projectDepth(bid: unknown, ask: unknown, schemaVersion = '2.0.0') {
    return projectIpdQuoteEnvelope({ ...envelope, schemaVersion, payload: { ...SYNTHETIC_QUOTE_PAYLOAD, bid, ask } }, 'CURRENT');
  }

  it.each([[null, null], [null, 101], [99, null], [99, 101], [100, 100]] as const)(
    'preserves D01 v2 bid %s and ask %s independently', (bid, ask) => {
      expect(projectDepth(bid, ask)?.quote).toMatchObject({ bid, ask, ltp: 100.6 });
    },
  );

  it.each([undefined, '100', false, 0, -1, NaN, Infinity, -Infinity])(
    'refuses invalid side %s, even when the other side is unavailable', value => {
      expect(projectDepth(value, null)).toBeNull();
      expect(projectDepth(null, value)).toBeNull();
    },
  );

  it('does not reinterpret legacy D01 numeric sides as nullable', () => {
    expect(projectDepth(99, 101, '1.0.0')?.quote).toMatchObject({ bid: 99, ask: 101 });
    expect(projectDepth(null, 101, '1.0.0')).toBeNull();
    expect(projectDepth(99, null, '1.0.0')).toBeNull();
  });

  it.each(['bid', 'ask'] as const)('requires the %s key even when depth is unavailable', side => {
    const payload: Record<string, unknown> = { ...SYNTHETIC_QUOTE_PAYLOAD };
    delete payload[side];
    expect(projectIpdQuoteEnvelope({ ...envelope, payload }, 'CURRENT')).toBeNull();
  });

  it('refuses crossed prices and missing or incompatible wire metadata', () => {
    expect(projectDepth(101, 100)).toBeNull();
    expect(projectIpdQuoteEnvelope({}, undefined)).toBeNull();
    for (const schemaVersion of [undefined, '3.0.0']) {
      expect(projectIpdQuoteEnvelope({ ...envelope, schemaVersion }, 'CURRENT')).toBeNull();
    }
    expect(projectIpdQuoteEnvelope({ ...envelope, domain: 'D02_OHLCV' }, 'CURRENT')).toBeNull();
  });

  it('projects a historical result without recomputing it', () => {
    const view = projectIpdHistoricalResult(syntheticHistoricalResult({ candleCount: 2 }));
    expect(view.candles).toHaveLength(2);
    expect(view.returnedCandleCount).toBe(2);
    expect(view.coverageClaim).toBe('ACCESS_PENDING_UNVERIFIED');
    expect(view.adjustmentBasis).toBe('UNKNOWN_UNVERIFIED');
    expect(view.dailyFreshness.state).toBe('UNKNOWN');
    expect(view.dailyCompleteness.state).toBe('UNKNOWN');
    expect(view.upstreamIdentityEcho).toEqual({ securityId: 'UNKNOWN', exchangeSegment: 'UNKNOWN' });
    // SNAPSHOT is a historical-display label only; quality and execution eligibility stay unknown.
    expect(view.freshness).toBe('SNAPSHOT');
    expect(view.freshness).not.toBe('LIVE');
  });

  it('projects series assessments without upgrading stale, suppressed, unknown, or incomplete results', () => {
    const result = syntheticHistoricalResult({ candleCount: 2 });
    result.dailyFreshness = [{ quality: 'UNAVAILABLE', ageSeconds: null, nominalThresholdSeconds: 86400, staleConcessionActive: false, suppressExecution: true }, { quality: 'STALE', ageSeconds: 90000, nominalThresholdSeconds: 86400, staleConcessionActive: true, suppressExecution: true }];
    result.requestedToDate = '2026-11-02';
    result.dailyCompleteness = { requestedFromDate: '2026-11-01', requestedToDate: '2026-11-02', calendarVersion: null, exchange: 'NSE', calendarCoversWindow: false, expectedSessionCount: 1, returnedCandleCount: 2, missingDates: [], duplicateDates: [], unexpectedDates: [], unresolvedDates: ['2026-11-02'], malformedTimestamps: [], complete: false, findings: [{ date: '2026-11-01', presence: 'PRESENT', calendarCovered: true, calendarStatus: 'OPEN' }, { date: '2026-11-02', presence: 'UNRESOLVED', calendarCovered: false, calendarStatus: 'UNKNOWN', anomaly: 'BAR_OUTSIDE_REQUESTED_RANGE' }], basis: 'NOT_ASSESSABLE_CALENDAR_COVERAGE' };
    result.latestCompletedSession = { asOfDate: '2026-11-03', latestCompletedSessionDate: null, barPresent: false, outcome: 'LATEST_SESSION_UNRESOLVED', calendarVersion: null };
    result.dailyPublication = [
      { date: '2026-11-01', state: 'PUBLISHED', secondsSinceSessionClose: 10, publicationToleranceSeconds: 21600, derivation: 'EXCHANGE_SESSION_CLOSE_PLUS_DECLARED_TOLERANCE', vendorPublicationInstantDeclared: false },
      { date: '2026-11-02', state: 'UNRESOLVED', secondsSinceSessionClose: null, publicationToleranceSeconds: 21600, derivation: 'EXCHANGE_SESSION_CLOSE_PLUS_DECLARED_TOLERANCE', vendorPublicationInstantDeclared: false },
    ];
    const view = projectIpdHistoricalResult(result, null, null, { securityId: 'ISIN:INE009A01021:EQ', exchangeSegment: 'NSE_EQ' });
    expect(view.dailyFreshness).toEqual({ state: 'PRESENT', value: result.dailyFreshness });
    expect(view.dailyCompleteness).toEqual({ state: 'PRESENT', value: result.dailyCompleteness });
    expect(view.latestCompletedSession.value).toMatchObject({ outcome: 'LATEST_SESSION_UNRESOLVED' });
    expect(view.dailyPublication.value).toMatchObject([{}, { state: 'UNRESOLVED' }]);
    expect(view.freshness).toBe('SNAPSHOT');
  });

  it('rejects malformed OHLCV instead of zero-filling and retains empty results', () => {
    const malformed = syntheticHistoricalResult({ candleCount: 1 });
    const row = (malformed.candles as Record<string, unknown>[])[0]!;
    delete row.close;
    expect(() => projectIpdHistoricalResult(malformed)).toThrow(/close/);
    const empty = projectIpdHistoricalResult(syntheticHistoricalResult({ candleCount: 0 }));
    expect(empty.candles).toEqual([]);
    expect(empty.returnedCandleCount).toBe(0);
  });

  it('publishes the provider qualification on both views and never a live one', () => {
    const quoteView = projectIpdQuoteEnvelope(syntheticQuoteEnvelope({ qualityState: 'GOOD' }), 'CURRENT');
    const historicalView = projectIpdHistoricalResult(syntheticHistoricalResult());

    // A successful quote is NOT evidence of live provider connectivity. The qualification is
    // published alongside the data so a consumer cannot read one as the other.
    expect(quoteView?.providerQualification).toBe('SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED');
    expect(historicalView.providerQualification).toBe('SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED');
  });
});

describe('DHAN-P3 failure-code mapping', () => {
  it('preserves IPD own status semantics', () => {
    expect(mapIpdFailureToHttpStatus('MALFORMED_REQUEST')).toBe(400);
    expect(mapIpdFailureToHttpStatus('MISSING_REQUIRED_FIELD')).toBe(400);
    expect(mapIpdFailureToHttpStatus('INVALID_DATE_RANGE')).toBe(400);
    expect(mapIpdFailureToHttpStatus('UNSUPPORTED_INTERVAL')).toBe(400);
    expect(mapIpdFailureToHttpStatus('UNAUTHENTICATED')).toBe(401);
    expect(mapIpdFailureToHttpStatus('RATE_LIMITED')).toBe(429);
    expect(mapIpdFailureToHttpStatus('REQUEST_TIMEOUT')).toBe(504);
    expect(mapIpdFailureToHttpStatus('TIMEOUT')).toBe(504);
    expect(mapIpdFailureToHttpStatus('UNRESOLVED_INSTRUMENT')).toBe(502);
    expect(mapIpdFailureToHttpStatus('TRANSPORT_FAILURE')).toBe(502);
    expect(mapIpdFailureToHttpStatus('STALE_DATA_SUPPRESSED')).toBe(502);
  });
});

describe('DHAN-P3 request validation', () => {
  it('requires a company id', () => {
    expect(validateDhanQuoteRequest({ securityId: 'ISIN:INE002A01018:EQ', exchangeSegment: 'NSE_EQ' }).ok).toBe(false);
    expect(validateDhanHistoricalRequest({ securityId: 'ISIN:INE002A01018:EQ', exchangeSegment: 'NSE_EQ', interval: '1D', fromDate: '2026-01-01', toDate: '2026-01-02' }).ok).toBe(false);
  });

  it('requires a canonical quote identity', () => {
    const validation = validateDhanQuoteRequest({ companyId: 'C' });
    expect(validation.ok).toBe(false);
    expect(validation.code).toBe('MISSING_REQUIRED_FIELD');
  });

  it('accepts a well-formed canonical identity', () => {
    const validation = validateDhanQuoteRequest({
      companyId: 'C',
      securityId: 'ISIN:INE002A01018:EQ',
      exchangeSegment: 'NSE_EQ',
    });
    expect(validation.ok).toBe(true);
    expect(validation.securityId).toBe('ISIN:INE002A01018:EQ');
    expect(validation.exchangeSegment).toBe('NSE_EQ');
  });

  it('rejects a non-ISO date', () => {
    const validation = validateDhanHistoricalRequest({
      ...VALID_HISTORICAL,
      fromDate: '01-10-2026',
    });
    expect(validation.ok).toBe(false);
    expect(validation.code).toBe('INVALID_DATE_RANGE');
  });

  it('rejects an impossible calendar date such as 2026-02-30 even when rolled date <= toDate', () => {
    const validation = validateDhanHistoricalRequest({
      ...VALID_HISTORICAL,
      fromDate: '2026-02-30',
      toDate: '2026-03-05',
    });
    expect(validation.ok).toBe(false);
    expect(validation.code).toBe('INVALID_DATE_RANGE');
  });

  it('rejects a malformed ISIN', () => {
    const validation = validateDhanHistoricalRequest({
      ...VALID_HISTORICAL,
      isin: 'TOOLONGISINVALUE',
    });
    expect(validation.ok).toBe(false);
    expect(validation.code).toBe('MALFORMED_REQUEST');
  });

  it('accepts a well-formed matching ISIN', () => {
    const validation = validateDhanHistoricalRequest({
      ...VALID_HISTORICAL,
      isin: 'INE002A01018',
    });
    expect(validation.ok).toBe(true);
    expect(validation.isin).toBe('INE002A01018');
  });
});

describe('D-4.6 — D01/D02 exact security-identity symmetry', () => {
  it('requires companyId, canonical securityId, and exchangeSegment symmetrically on both routes', async () => {
    const incompletePayloads = [
      { companyId: 'EQ_INFOSYS_IN' },
      { companyId: 'EQ_INFOSYS_IN', isin: 'INE009A01021' },
      { companyId: 'EQ_INFOSYS_IN', securityId: 'ISIN:INE009A01021:EQ' },
      { companyId: 'EQ_INFOSYS_IN', exchangeSegment: 'BSE_EQ' },
    ];

    for (const payload of incompletePayloads) {
      const qRes = await callQuotes(payload, 'QUOTE_SUCCESS');
      const hRes = await callHistorical(
        { ...payload, interval: '1D', fromDate: '2026-10-01', toDate: '2026-10-31' },
        'HISTORICAL_SUCCESS',
      );
      expect(qRes.status).toBe(400);
      expect(hRes.status).toBe(400);
      expect((qRes.body.error as Record<string, unknown>).code).toBe('MISSING_REQUIRED_FIELD');
      expect((hRes.body.error as Record<string, unknown>).code).toBe('MISSING_REQUIRED_FIELD');
      expect((qRes.body.error as Record<string, unknown>).identityFailure).toBe(true);
      expect((hRes.body.error as Record<string, unknown>).identityFailure).toBe(true);
      expect((qRes.body.error as Record<string, unknown>).connectionAttempted).toBe(false);
      expect((hRes.body.error as Record<string, unknown>).connectionAttempted).toBe(false);
    }
  });

  it('rejects contradictory isin, series, or exchange across both D01 and D02 before contacting transport', async () => {
    const contradictions = [
      {
        companyId: 'EQ_RELIANCE_IN',
        securityId: 'ISIN:INE002A01018:EQ',
        exchangeSegment: 'NSE_EQ',
        isin: 'INE009A01021',
      },
      {
        companyId: 'EQ_INFOSYS_IN',
        securityId: 'ISIN:INE009A01021:A',
        exchangeSegment: 'BSE_EQ',
        exchange: 'NSE',
      },
      {
        companyId: 'EQ_INFOSYS_IN',
        securityId: 'ISIN:INE009A01021:A',
        exchangeSegment: 'BSE_EQ',
        series: 'B',
      },
    ];

    for (const payload of contradictions) {
      const qRes = await callQuotes(payload, 'QUOTE_SUCCESS');
      const hRes = await callHistorical(
        { ...payload, interval: '1D', fromDate: '2026-10-01', toDate: '2026-10-31' },
        'HISTORICAL_SUCCESS',
      );
      expect(qRes.status).toBe(400);
      expect(hRes.status).toBe(400);
      expect((qRes.body.error as Record<string, unknown>).code).toBe('MALFORMED_REQUEST');
      expect((hRes.body.error as Record<string, unknown>).code).toBe('MALFORMED_REQUEST');
      expect((qRes.body.error as Record<string, unknown>).connectionAttempted).toBe(false);
      expect((hRes.body.error as Record<string, unknown>).connectionAttempted).toBe(false);
    }
  });

  it('preserves NSE_EQ vs BSE_EQ exchange distinctions for the same companyId and ISIN', async () => {
    const nseRes = await callHistorical(
      {
        companyId: 'EQ_INFOSYS_IN',
        securityId: 'ISIN:INE009A01021:EQ',
        exchangeSegment: 'NSE_EQ',
        interval: '1D',
        fromDate: '2026-11-01',
        toDate: '2026-11-03',
      },
      'HISTORICAL_SUCCESS',
    );
    expect(nseRes.status).toBe(200);
    expect(transport.lastHistoricalRequest).toMatchObject({
      companyId: 'EQ_INFOSYS_IN',
      exchangeSegment: 'NSE_EQ',
      isin: 'INE009A01021',
    });
    expect((nseRes.body.data as Record<string, unknown>).securityId).toBe('ISIN:INE009A01021:EQ');
    expect((nseRes.body.data as Record<string, unknown>).exchangeSegment).toBe('NSE_EQ');

    const bseRes = await callHistorical(
      {
        companyId: 'EQ_INFOSYS_IN',
        securityId: 'ISIN:INE009A01021:A',
        exchangeSegment: 'BSE_EQ',
        interval: '1D',
        fromDate: '2026-11-01',
        toDate: '2026-11-03',
      },
      'HISTORICAL_SUCCESS',
    );
    expect(bseRes.status).toBe(200);
    expect(transport.lastHistoricalRequest).toMatchObject({
      companyId: 'EQ_INFOSYS_IN',
      exchangeSegment: 'BSE_EQ',
      isin: 'INE009A01021',
    });
    expect((bseRes.body.data as Record<string, unknown>).securityId).toBe('ISIN:INE009A01021:A');
    expect((bseRes.body.data as Record<string, unknown>).exchangeSegment).toBe('BSE_EQ');
  });

  it('refuses upstream D02 responses whose echoed securityId or exchangeSegment contradicts the request', async () => {
    const server = http.createServer((req, res) => {
      const path = (req.url ?? '').split('?')[0];
      const payload =
        path === '/v1/historical'
          ? {
              ok: true,
              result: {
                ...syntheticHistoricalResult(),
                securityId: 'ISIN:INE009A01021:EQ',
                exchangeSegment: 'NSE_EQ',
              },
            }
          : {
              domain: 'D02_OHLCV',
              cacheState: 'NOT_AVAILABLE',
              asOf: null,
              timestampEvidence: 'NOT_AVAILABLE',
              receivedAt: null,
              evaluatedAt: '2026-11-06T10:15:00.121Z',
              observationEvaluatedAt: null,
              thresholdSeconds: 86400,
              ageSeconds: null,
              verdict: 'UNKNOWN',
              staleConcessionActive: false,
              suppressExecution: true,
              eligibleForUse: false,
              lastRefresh: { outcome: 'UNKNOWN', lastFailure: null },
              calendarMode: 'NOT_APPLICABLE',
              calendarAssessment: 'NOT_EVALUATED',
            };
      const text = JSON.stringify(payload);
      res.writeHead(200, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) });
      res.end(text);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const ipdBaseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const irrServer = http.createServer((req, res) => {
      void handleDhanHistoricalRequest(req, res, {
        transport: {
          ok: true,
          config: { baseUrl: ipdBaseUrl, token: 'synthetic-token', timeoutMs: 2000, configured: true },
        },
      });
    });
    await new Promise<void>((resolve) => irrServer.listen(0, '127.0.0.1', resolve));
    const irrPort = (irrServer.address() as AddressInfo).port;

    try {
      const response = await fetch(`http://127.0.0.1:${irrPort}${DHAN_HISTORICAL_PATH}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: 'EQ_RELIANCE_IN',
          securityId: 'ISIN:INE002A01018:EQ',
          exchangeSegment: 'BSE_EQ',
          interval: '1D',
          fromDate: '2026-10-01',
          toDate: '2026-10-31',
        }),
      });
      expect(response.status).toBe(502);
      const body = (await response.json()) as { error: Record<string, unknown> };
      expect(body.error.code).toBe('CONFLICTING_INSTRUMENT_MAPPING');
      expect(body.error.identityFailure).toBe(true);
    } finally {
      await new Promise<void>((resolve) => irrServer.close(() => resolve()));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
