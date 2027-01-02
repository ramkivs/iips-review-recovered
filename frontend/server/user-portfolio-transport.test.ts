/** Direct P1 HTTP composition tests: read-only IPC calls and preserved write fences. */
import { describe, it, expect, vi } from 'vitest';
import http from 'node:http';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { G2Error } from './user-portfolio/userPortfolioContract.js';
import type { UserPortfolioPort } from './user-portfolio/userPortfolioPort.js';
import type { G2PortfolioView } from './user-portfolio/userPortfolioContract.js';
import { syntheticFreshnessStatus, syntheticQuoteEnvelope, SYNTHETIC_AS_OF } from './market-data/dhanSyntheticFixtures';
import type { W30PortfolioValuationDeps } from './user-portfolio/w30PortfolioValuation.js';
import type { CloseReferenceRequestDeps } from './user-portfolio/closeReferenceEndpoint.js';
import { handleUserPortfolioRequest, isUserPortfolioPath } from './user-portfolio-transport.js';

const BOUND = { IIPS_G3_IPC_BINDING_PROVISIONED: 'true' } as NodeJS.ProcessEnv;
const SUMMARY = {
  portfolioId: 'pf-1',
  portfolioName: 'Personal',
  revision: 1,
  totalMarketValue: 0,
  totalHoldingsCount: 0,
  weightSumPercentage: 0,
  lastUpdated: '2026-11-01T00:00:00.000Z',
  provenanceDigest: '',
  isSaved: false,
};
const VIEW = {
  ...SUMMARY,
  holdings: [],
  contributions: [],
};
const REVISION = {
  revision: 1,
  operation: 'INITIAL',
  totalMarketValue: 0,
  provenanceDigest: '',
  holdingsCount: 0,
  createdAt: '2026-11-01T00:00:00.000Z',
};

async function request(
  path: string,
  method = 'GET',
  options: {
    readonly port?: UserPortfolioPort;
    readonly env?: NodeJS.ProcessEnv;
    readonly authorization?: string;
    readonly body?: string;
    readonly valuationDeps?: W30PortfolioValuationDeps;
    readonly closeReferenceDeps?: CloseReferenceRequestDeps;
  } = {},
): Promise<{ status: number; body: Record<string, unknown>; allow?: string | null }> {
  const server = http.createServer((req, res) => {
    void handleUserPortfolioRequest(req, res, {
      ...(options.port ? { portFactory: () => options.port! } : {}),
      ...(options.env ? { env: options.env } : {}),
      ...(options.valuationDeps ? { valuationDeps: options.valuationDeps } : {}),
      ...(options.closeReferenceDeps ? { closeReferenceDeps: options.closeReferenceDeps } : {}),
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  try {
    const headers: Record<string, string> = {};
    if (options.authorization !== undefined) headers.Authorization = options.authorization;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers,
      ...(options.body === undefined ? {} : { body: options.body }),
    });
    return {
      status: response.status,
      body: (await response.json().catch(() => ({}))) as Record<string, unknown>,
      allow: response.headers.get('allow'),
    };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function recordingPort() {
  return {
    listPortfolios: vi.fn(async () => []),
    getPortfolio: vi.fn(async () => VIEW),
    revisionHistory: vi.fn(async () => [REVISION]),
    createPortfolio: vi.fn(),
    saveHoldings: vi.fn(),
    resetPortfolio: vi.fn(),
    deletePortfolio: vi.fn(),
  } as unknown as UserPortfolioPort & Record<string, ReturnType<typeof vi.fn>>;
}

describe('Direct P1 user-portfolio HTTP composition', () => {
  it('fails closed without the server-owned binding precondition and never constructs a port', async () => {
    const factory = vi.fn(() => recordingPort());
    const server = http.createServer((req, res) => {
      void handleUserPortfolioRequest(req, res, { portFactory: factory, env: {} });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/user-portfolios`);
      expect(response.status).toBe(503);
      expect((await response.json()).error).toBe('owner-context-unavailable');
      expect(factory).not.toHaveBeenCalled();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('exposes W-30 valuation only through the owner-scoped portfolio path and binds it to the port revision', async () => {
    const port = recordingPort();
    const result = await request('/api/user-portfolios/pf-1/valuation', 'GET', { port, env: BOUND });
    expect(result.status).toBe(422); // empty digest fails W13 capture binding closed
    expect(result.body).toMatchObject({ error: 'portfolio-valuation-unavailable', code: 'CAPTURE_REF_INCOMPLETE' });
    expect(port.getPortfolio).toHaveBeenCalledWith({ scope: {}, portfolioId: 'pf-1' });
    const head = await request('/api/user-portfolios/pf-1/valuation', 'HEAD', { port, env: BOUND });
    expect(head.status).toBe(405);
    expect(port.getPortfolio).toHaveBeenCalledTimes(1);
    expect(isUserPortfolioPath('/api/user-portfolios/pf-1/valuation')).toBe(true);
  });


  it('serves a dated completed-close reference only from the retained EquiCore snapshot (default-off otherwise)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'close-ref-route-'));
    try {
      const holding = {
        symbol: 'SYNTH-A', companyId: 'SYNTH:COMPANY-A', isin: 'INE002A01018', exchange: 'NSE',
        securityIdentity: { securityId: 'ISIN:INE002A01018:EQ', isin: 'INE002A01018', series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE' as const },
        quantity: 2, averageBuyPrice: 40, currentPrice: 50, marketValue: 100, weightPercentage: 100,
        active: true, sourceBroker: 'fictional-fixture', lineageDigest: 'a'.repeat(64),
        identityStatus: 'RESOLVED', resolutionDisposition: 'CANONICAL_P04',
      };
      const view = {
        portfolioId: 'pf-1', portfolioName: 'Personal', revision: 1, holdings: [holding],
        totalMarketValue: 100, totalHoldingsCount: 1, weightSumPercentage: 100,
        lastUpdated: '2026-11-06T09:45:00.000Z', provenanceDigest: 'b'.repeat(64),
        isSaved: true, contributions: [],
      };
      const port = {
        listPortfolios: vi.fn(async () => []),
        getPortfolio: vi.fn(async () => view),
        revisionHistory: vi.fn(async () => []),
        createPortfolio: vi.fn(), saveHoldings: vi.fn(), resetPortfolio: vi.fn(), deletePortfolio: vi.fn(),
      } as unknown as UserPortfolioPort;
      const listingId = 'SYNTH-LISTING:SYNTH:COMPANY-A:NSE';
      const envelope = {
        snapshot: {
          source: 'EQUICORE_NSE_DAILY', datasetVersion: 'fixture-close-v1', contentDigest: 'b'.repeat(64),
          capturedAt: '2026-11-06T10:04:00.000Z', coveredFrom: '2026-11-04', coveredThrough: '2026-11-06',
          supportedExchanges: ['NSE'], limitations: ['fictional test data'],
          observations: [{
            source: 'EQUICORE_NSE_DAILY', companyId: 'SYNTH:COMPANY-A', securityId: 'ISIN:INE002A01018:EQ',
            listingId, exchange: 'NSE', sessionDate: '2026-11-06', closePrice: 100.6, currency: 'INR',
            datasetVersion: 'fixture-close-v1', contentDigest: 'a'.repeat(64), retrievedAt: '2026-11-06T10:03:00.000Z',
            publication: 'FINAL', freshness: 'CURRENT', adjustmentBasis: 'RAW_UNADJUSTED',
            corporateActionCoverage: 'COMPLETE', corporateActionVersion: 'fixture-actions-v1', limitations: ['fictional test data'],
          }],
        },
        calendar: {
          calendarId: 'synthetic-calendar', version: 'fixture-calendar-v1', digest: 'c'.repeat(64),
          source: 'fictional calendar fixture', coveredFrom: '2026-11-04', coveredThrough: '2026-11-08',
          days: [
            { exchange: 'NSE', date: '2026-11-04', status: 'OPEN', closesAt: '2026-11-04T10:00:00.000Z' },
            { exchange: 'NSE', date: '2026-11-05', status: 'OPEN', closesAt: '2026-11-05T10:00:00.000Z' },
            { exchange: 'NSE', date: '2026-11-06', status: 'OPEN', closesAt: '2026-11-06T10:00:00.000Z' },
            { exchange: 'NSE', date: '2026-11-07', status: 'CLOSED', closesAt: null },
            { exchange: 'NSE', date: '2026-11-08', status: 'CLOSED', closesAt: null },
          ],
        },
      };
      const snapshotPath = join(dir, 'envelope.json');
      await writeFile(snapshotPath, JSON.stringify(envelope), 'utf8');
      const closeReferenceDeps: CloseReferenceRequestDeps = {
        listingSelectionsFor: () => [{
          positionIndex: 0, listingId, listingMapVersion: 'fixture-listing-map-v1', listingMapDigest: 'd'.repeat(64),
        }],
        today: () => '2026-11-06',
        nowInstant: () => '2026-11-06T10:05:00.000Z',
      };
      const result = await request('/api/user-portfolios/pf-1/close-reference', 'GET', {
        port,
        env: { ...BOUND, IIPS_CLOSE_REFERENCE_SNAPSHOT_PATH: snapshotPath },
        closeReferenceDeps,
      });
      expect(result.status).toBe(200);
      expect(port.getPortfolio).toHaveBeenCalledWith({ scope: {}, portfolioId: 'pf-1' });
      const report = result.body.closeReference as {
        schema: string; source: string;
        positions: readonly { status: string; observedReferenceValue: number | null }[];
        totals: { valued: number; observedReferenceTotal: number | null };
      };
      expect(report.schema).toBe('iips.w30.completed-close-reference/v1');
      expect(report.source).toBe('EQUICORE_NSE_DAILY');
      expect(report.positions.map((position) => position.status)).toEqual(['REFERENCE_VALUED']);
      expect(report.totals).toMatchObject({ valued: 1, observedReferenceTotal: 201.2 });
      expect(isUserPortfolioPath('/api/user-portfolios/pf-1/close-reference')).toBe(true);

      const offline = await request('/api/user-portfolios/pf-1/close-reference', 'GET', {
        port, env: BOUND, closeReferenceDeps,
      });
      expect(offline.status).toBe(200);
      const offlineReport = offline.body.closeReference as { positions: readonly { status: string }[] };
      expect(offlineReport.positions.map((position) => position.status)).toEqual(['SOURCE_UNAVAILABLE']);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('carries a read-wide synthetic rate limit through W-30, W13, and response accounting', async () => {
    const identity = { securityId: 'ISIN:INE002A01018:EQ', isin: 'INE002A01018', series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE' as const };
    const baseHolding = {
      isin: identity.isin, exchange: 'NSE' as const, securityIdentity: identity,
      quantity: 1, averageBuyPrice: 20, currentPrice: 50, marketValue: 50, weightPercentage: 100,
      active: true, sourceBroker: 'fictional-fixture', identityStatus: 'RESOLVED' as const,
      resolutionDisposition: 'CANONICAL_P04' as const,
    };
    const holdings = [
      { ...baseHolding, symbol: 'SYN-A', companyId: 'SYNTH:A', lineageDigest: 'a'.repeat(64) },
      { ...baseHolding, symbol: 'SYN-A-DUP', companyId: 'SYNTH:A', lineageDigest: 'b'.repeat(64) },
      { ...baseHolding, symbol: 'SYN-B', companyId: 'SYNTH:B', lineageDigest: 'c'.repeat(64) },
      { ...baseHolding, symbol: 'SYN-C', companyId: 'SYNTH:C', lineageDigest: 'd'.repeat(64) },
    ];
    const portfolio = {
      ...VIEW, portfolioId: 'pf-1', revision: 4, provenanceDigest: 'e'.repeat(64), isSaved: true,
      holdings, totalMarketValue: 200, totalHoldingsCount: 4, weightSumPercentage: 400,
    } as G2PortfolioView;
    const port = { ...recordingPort(), getPortfolio: vi.fn(async () => portfolio) } as unknown as UserPortfolioPort & Record<string, ReturnType<typeof vi.fn>>;
    const quoteCompanies: string[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/v1/quotes') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { companyId: string };
        quoteCompanies.push(body.companyId);
        if (body.companyId === 'SYNTH:B') {
          return new Response(JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'synthetic rate limit' } }), { status: 429 });
        }
        return new Response(JSON.stringify({
          ok: true,
          envelope: syntheticQuoteEnvelope({ companyId: body.companyId, asOf: SYNTHETIC_AS_OF }),
          freshness: 'CURRENT',
        }), { status: 200 });
      }
      if (url.pathname === '/v1/freshness') {
        return new Response(JSON.stringify(syntheticFreshnessStatus({
          asOf: SYNTHETIC_AS_OF, receivedAt: SYNTHETIC_AS_OF, evaluatedAt: SYNTHETIC_AS_OF,
          ageSeconds: 0, cacheState: 'CURRENT', verdict: 'GOOD', eligibleForUse: true,
          staleConcessionActive: false, suppressExecution: false,
        })), { status: 200 });
      }
      throw new Error(`unexpected synthetic route ${url.pathname}`);
    };
    const result = await request('/api/user-portfolios/pf-1/valuation', 'GET', {
      port,
      env: BOUND,
      valuationDeps: {
        quoteDeps: {
          transport: { ok: true as const, config: { baseUrl: 'http://127.0.0.1:8791', token: 'fictional-token', timeoutMs: 1000, configured: true as const } },
          fetchImpl,
          concurrency: 1,
        },
      },
    });
    expect(result.status).toBe(200);
    expect(port.getPortfolio).toHaveBeenCalledWith({ scope: {}, portfolioId: 'pf-1' });
    expect(quoteCompanies).toEqual(['SYNTH:A', 'SYNTH:B']);
    const valuation = result.body.valuation as { positions: readonly { status: string; readError?: { code: string } | null }[]; totals: { valued: number; unvaluedActive: number; observedTotalIsPartial: boolean }; requestAccounting: Record<string, unknown> };
    expect(valuation.positions.map((entry) => entry.status)).toEqual(['VALUED', 'VALUED', 'OBSERVATION_UNREADABLE', 'OBSERVATION_UNREADABLE']);
    expect(valuation.positions[2]?.readError).toMatchObject({ code: 'RATE_LIMITED', dispatched: true, notAttempted: false });
    expect(valuation.positions[3]?.readError).toMatchObject({ code: 'RATE_LIMITED', dispatched: false, notAttempted: true });
    expect(valuation.totals).toMatchObject({ valued: 2, unvaluedActive: 2, observedTotalIsPartial: true });
    expect(valuation.requestAccounting).toMatchObject({
      positionsConsidered: 4, uniqueResolvedIdentitiesConsidered: 3, duplicateActivePositions: 1,
      requestsSubmittedToW29Boundary: 3, ipdQuoteRequestAttempts: 2,
      rateLimitedResponses: 1, notAttemptedAfterRateLimit: 1, vendorRequestCount: 'UNKNOWN',
    });
  });

  it('serves list, detail and revisions through the port with an empty, non-authoritative scope', async () => {
    const port = recordingPort();
    const list = await request('/api/user-portfolios', 'GET', { port, env: BOUND });
    expect(list).toMatchObject({ status: 200, body: { portfolios: [] } });
    expect(port.listPortfolios).toHaveBeenCalledWith({ scope: {} });

    const detail = await request('/api/user-portfolios/pf-1', 'GET', { port, env: BOUND });
    expect(detail).toMatchObject({ status: 200, body: { portfolio: VIEW } });
    expect(port.getPortfolio).toHaveBeenCalledWith({ scope: {}, portfolioId: 'pf-1' });

    const revisions = await request('/api/user-portfolios/pf-1/revisions', 'GET', { port, env: BOUND });
    expect(revisions).toMatchObject({ status: 200, body: { revisions: [REVISION] } });
    expect(port.revisionHistory).toHaveBeenCalledWith({ scope: {}, portfolioId: 'pf-1' });
  });

  it('ignores caller-supplied credentials and identity claims; no claim becomes an IPC scope', async () => {
    const port = recordingPort();
    const result = await request(
      '/api/user-portfolios?tenantId=hostile&ownerId=hostile',
      'GET',
      { port, env: BOUND, authorization: 'Bearer hostile' },
    );
    expect(result).toMatchObject({ status: 200, body: { portfolios: [] } });
    expect(port.listPortfolios).toHaveBeenCalledWith({ scope: {} });
  });

  it('does not create a port, parse a body or forward any write operation', async () => {
    const factory = vi.fn(() => recordingPort());
    const server = http.createServer((req, res) => {
      void handleUserPortfolioRequest(req, res, { portFactory: factory, env: BOUND });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      for (const [path, method] of [
        ['/api/user-portfolios', 'POST'],
        ['/api/user-portfolios/pf-1', 'DELETE'],
        ['/api/user-portfolios/pf-1/holdings', 'PUT'],
        ['/api/user-portfolios/pf-1/reset', 'POST'],
        ['/api/user-portfolios/context', 'GET'],
      ]) {
        const response = await fetch(`http://127.0.0.1:${port}${path}`, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: method === 'GET' ? undefined : JSON.stringify({ ownerId: 'hostile' }),
        });
        expect(response.status, `${method} ${path}`).toBe(503);
        expect((await response.json()).error).toBe('operation-not-admitted');
      }
      expect(factory).not.toHaveBeenCalled();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  describe('personal-use write mode (IIPS_LOCAL_PERSONAL_USE=1)', () => {
    const PERSONAL = { ...BOUND, IIPS_LOCAL_PERSONAL_USE: '1' } as NodeJS.ProcessEnv;
    const HOLDINGS = [{ symbol: 'RELIANCE', quantity: 10, averageBuyPrice: 2400, currentPrice: 2500 }];
    const RECEIPT = {
      success: true,
      isDuplicate: false,
      disposition: 'MERGED_INTO_EXISTING' as const,
      revision: 2,
      holdingsSavedCount: 1,
      totalMarketValue: 25000,
      weightSumPercentage: 100,
      savedAt: '2026-11-08T00:00:00.000Z',
      provenanceDigest: 'd'.repeat(64),
      portfolio: VIEW,
    };

    it('creates a portfolio with the first holdings batch (201) and forwards no identity', async () => {
      const port = recordingPort();
      port.createPortfolio.mockResolvedValue(VIEW);
      const result = await request('/api/user-portfolios', 'POST', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ portfolioName: 'Mine', holdings: HOLDINGS }),
      });
      expect(result).toMatchObject({ status: 201, body: { portfolio: VIEW } });
      expect(port.createPortfolio).toHaveBeenCalledWith({ scope: {}, portfolioName: 'Mine', holdings: expect.any(Array) });
      const sent = port.createPortfolio.mock.calls[0][0];
      expect(JSON.stringify(sent)).not.toContain('tenantHint');
      expect(JSON.stringify(sent)).not.toContain('companyId');
    });

    it('forwards a caller-proposed portfolioId to the port (multi-portfolio create)', async () => {
      const port = recordingPort();
      port.createPortfolio.mockResolvedValue(VIEW);
      const result = await request('/api/user-portfolios', 'POST', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ portfolioId: 'PERSONAL-abc-123', portfolioName: 'Mine', holdings: HOLDINGS }),
      });
      expect(result.status).toBe(201);
      expect(port.createPortfolio).toHaveBeenCalledWith({
        scope: {},
        portfolioId: 'PERSONAL-abc-123',
        portfolioName: 'Mine',
        holdings: expect.any(Array),
      });
    });

    it('still creates without a portfolioId (the provider decides the identifier)', async () => {
      const port = recordingPort();
      port.createPortfolio.mockResolvedValue(VIEW);
      await request('/api/user-portfolios', 'POST', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ portfolioName: 'Mine', holdings: HOLDINGS }),
      });
      const sent = port.createPortfolio.mock.calls[0][0] as Record<string, unknown>;
      expect(sent.portfolioId).toBeUndefined();
    });

    it('refuses an inadmissible portfolioId rather than creating a different portfolio', async () => {
      // The same shape check every other route applies (non-blank, trimmed, no path
      // segment) plus a type check. Anything that passes is forwarded verbatim and left
      // to the provider, which owns the authoritative identifier rules.
      const port = recordingPort();
      const bad: unknown[] = ['../escape', '', '   ', ' spaced ', 42, null, { id: 1 }, true];
      for (const portfolioId of bad) {
        port.createPortfolio.mockClear();
        const result = await request('/api/user-portfolios', 'POST', {
          port,
          env: PERSONAL,
          body: JSON.stringify({ portfolioId, portfolioName: 'Mine', holdings: HOLDINGS }),
        });
        expect(result.status).toBe(400);
        expect(port.createPortfolio).not.toHaveBeenCalled();
      }
    });

    it('create refuses an empty batch before reaching the port', async () => {
      const port = recordingPort();
      const result = await request('/api/user-portfolios', 'POST', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ holdings: [] }),
      });
      expect(result.status).toBe(400);
      expect(port.createPortfolio).not.toHaveBeenCalled();
    });

    it('saves holdings with the required optimistic-concurrency guard (200)', async () => {
      const port = recordingPort();
      port.saveHoldings.mockResolvedValue(RECEIPT);
      const result = await request('/api/user-portfolios/pf-1/holdings', 'PUT', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ holdings: HOLDINGS, expectedRevision: 1, options: { mode: 'REPLACE' } }),
      });
      expect(result).toMatchObject({ status: 200, body: { success: true, revision: 2, disposition: 'MERGED_INTO_EXISTING' } });
      expect(port.saveHoldings).toHaveBeenCalledWith({
        scope: {},
        portfolioId: 'pf-1',
        holdings: expect.any(Array),
        options: { mode: 'REPLACE' },
        expectedRevision: 1,
      });
    });

    it('refuses a save without expectedRevision before reaching the port (400)', async () => {
      const port = recordingPort();
      const result = await request('/api/user-portfolios/pf-1/holdings', 'PUT', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ holdings: HOLDINGS }),
      });
      expect(result.status).toBe(400);
      expect(port.saveHoldings).not.toHaveBeenCalled();
    });

    it('maps a REVISION_CONFLICT from the port onto 409', async () => {
      const port = recordingPort();
      port.saveHoldings.mockRejectedValue(new G2Error('REVISION_CONFLICT', 'detail not disclosed'));
      const result = await request('/api/user-portfolios/pf-1/holdings', 'PUT', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ holdings: HOLDINGS, expectedRevision: 99 }),
      });
      expect(result).toMatchObject({ status: 409, body: { error: 'revision-conflict' } });
    });

    it('accepts expectedRevision 0 — the IPD v1 guard admits a non-negative integer', async () => {
      // IPD v1 `requireExpectedRevision` refuses only a negative, fractional or
      // non-numeric guard. IRR must not be stricter than the canonical contract,
      // and must not be looser either: 0 is admissible, -1 is not.
      const port = recordingPort();
      port.saveHoldings.mockResolvedValue({ ...RECEIPT, revision: 1 });
      const accepted = await request('/api/user-portfolios/pf-1/holdings', 'PUT', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ holdings: HOLDINGS, expectedRevision: 0 }),
      });
      expect(accepted.status).toBe(200);
      expect(port.saveHoldings).toHaveBeenCalledWith(expect.objectContaining({ expectedRevision: 0 }));

      const refused = await request('/api/user-portfolios/pf-1/holdings', 'PUT', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ holdings: HOLDINGS, expectedRevision: -1 }),
      });
      expect(refused.status).toBe(400);
      expect(port.saveHoldings).toHaveBeenCalledTimes(1);
    });

    it('surfaces a duplicate/no-op save as 200 with the unchanged revision and the no-op disposition', async () => {
      // IPD v1 returns the CURRENT revision and ALREADY_IMPORTED_NO_OP for an
      // idempotent re-save; it is a success, not a conflict, and the revision
      // must NOT increment.
      const port = recordingPort();
      port.saveHoldings.mockResolvedValue({
        ...RECEIPT,
        isDuplicate: true,
        disposition: 'ALREADY_IMPORTED_NO_OP',
        revision: 2,
        holdingsSavedCount: 0,
      });
      const result = await request('/api/user-portfolios/pf-1/holdings', 'PUT', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ holdings: HOLDINGS, expectedRevision: 2, options: { mode: 'REPLACE' } }),
      });
      expect(result).toMatchObject({
        status: 200,
        body: { success: true, isDuplicate: true, disposition: 'ALREADY_IMPORTED_NO_OP', revision: 2 },
      });
      expect(port.saveHoldings).toHaveBeenCalledWith(expect.objectContaining({ expectedRevision: 2 }));
    });

    it('forwards the save mode unchanged so IPD owns the MERGE/REPLACE decision', async () => {
      for (const mode of ['MERGE', 'REPLACE'] as const) {
        const port = recordingPort();
        port.saveHoldings.mockResolvedValue(RECEIPT);
        const result = await request('/api/user-portfolios/pf-1/holdings', 'PUT', {
          port,
          env: PERSONAL,
          body: JSON.stringify({ holdings: HOLDINGS, expectedRevision: 1, options: { mode } }),
        });
        expect(result.status).toBe(200);
        expect(port.saveHoldings).toHaveBeenCalledWith(expect.objectContaining({ options: { mode } }));
      }
    });

    it('refuses a save mode outside the closed MERGE/REPLACE pair (400)', async () => {
      const port = recordingPort();
      const result = await request('/api/user-portfolios/pf-1/holdings', 'PUT', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ holdings: HOLDINGS, expectedRevision: 1, options: { mode: 'UPSERT' } }),
      });
      expect(result.status).toBe(400);
      expect(port.saveHoldings).not.toHaveBeenCalled();
    });

    it('deletes with the required guard (200)', async () => {
      const port = recordingPort();
      port.deletePortfolio.mockResolvedValue({ portfolioId: 'pf-1', deletedAt: '2026-11-08T00:00:00.000Z' });
      const result = await request('/api/user-portfolios/pf-1', 'DELETE', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ expectedRevision: 3 }),
      });
      expect(result).toMatchObject({ status: 200, body: { portfolioId: 'pf-1' } });
      expect(port.deletePortfolio).toHaveBeenCalledWith({ scope: {}, portfolioId: 'pf-1', expectedRevision: 3 });
    });

    it('refuses a delete without the guard (400) and with a stale guard (409)', async () => {
      const port = recordingPort();
      const missing = await request('/api/user-portfolios/pf-1', 'DELETE', {
        port,
        env: PERSONAL,
        body: JSON.stringify({}),
      });
      expect(missing.status).toBe(400);
      expect(port.deletePortfolio).not.toHaveBeenCalled();

      port.deletePortfolio.mockRejectedValue(new G2Error('REVISION_CONFLICT', 'not disclosed'));
      const stale = await request('/api/user-portfolios/pf-1', 'DELETE', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ expectedRevision: 1 }),
      });
      expect(stale).toMatchObject({ status: 409, body: { error: 'revision-conflict' } });
    });

    it('answers a read of a tombstoned portfolio with 404, indistinguishable from a foreign one', async () => {
      const port = recordingPort();
      port.deletePortfolio.mockResolvedValue({ portfolioId: 'pf-1', deletedAt: '2026-11-08T00:00:00.000Z' });
      await request('/api/user-portfolios/pf-1', 'DELETE', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ expectedRevision: 3 }),
      });

      // IPD folds missing, foreign, tenant-mismatched and tombstoned portfolios
      // into one RESOURCE_UNAVAILABLE outcome; IRR must not distinguish them.
      port.getPortfolio.mockRejectedValue(new G2Error('NOT_FOUND', 'not disclosed'));
      const afterDelete = await request('/api/user-portfolios/pf-1', 'GET', { port, env: PERSONAL });
      expect(afterDelete).toMatchObject({ status: 404, body: { error: 'not-found' } });

      port.getPortfolio.mockRejectedValue(new G2Error('NOT_FOUND', 'not disclosed'));
      const foreign = await request('/api/user-portfolios/no-such-portfolio', 'GET', { port, env: PERSONAL });
      expect(foreign).toMatchObject({ status: 404, body: { error: 'not-found' } });
    });

    it('under the gate, missing binding precondition still fails closed (503), port not constructed', async () => {
      const factory = vi.fn(() => recordingPort());
      const server = http.createServer((req, res) => {
        void handleUserPortfolioRequest(req, res, {
          portFactory: factory,
          env: { IIPS_LOCAL_PERSONAL_USE: '1' } as NodeJS.ProcessEnv,
        });
      });
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const serverPort = (server.address() as AddressInfo).port;
      try {
        const response = await fetch(`http://127.0.0.1:${serverPort}/api/user-portfolios`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ holdings: HOLDINGS }),
        });
        expect(response.status).toBe(503);
        expect(((await response.json()) as { error: string }).error).toBe('owner-context-unavailable');
        expect(factory).not.toHaveBeenCalled();
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it('reset stays refused in every mode (503)', async () => {
      const port = recordingPort();
      const result = await request('/api/user-portfolios/pf-1/reset', 'POST', {
        port,
        env: PERSONAL,
        body: JSON.stringify({ holdings: HOLDINGS, expectedRevision: 1 }),
      });
      expect(result.status).toBe(503);
      expect((result.body as { error?: string }).error).toBe('operation-not-admitted');
      expect(port.resetPortfolio).not.toHaveBeenCalled();
    });
  });

  it('maps closed port refusals to non-disclosing HTTP statuses', async () => {
    const port = {
      listPortfolios: vi.fn(async () => { throw new G2Error('UPSTREAM_UNAVAILABLE', 'private transport detail'); }),
      getPortfolio: vi.fn(async () => { throw new G2Error('NOT_FOUND', 'private owner detail'); }),
      revisionHistory: vi.fn(async () => []),
    } as unknown as UserPortfolioPort;
    const unavailable = await request('/api/user-portfolios', 'GET', { port, env: BOUND });
    expect(unavailable).toMatchObject({ status: 503, body: { error: 'upstream-unavailable' } });
    expect(JSON.stringify(unavailable.body)).not.toContain('private');
    const missing = await request('/api/user-portfolios/pf-1', 'GET', { port, env: BOUND });
    expect(missing).toMatchObject({ status: 404, body: { error: 'not-found' } });
    expect(JSON.stringify(missing.body)).not.toContain('private');
  });

  it('retains exact path/method validation and rejects malformed portfolio ids', async () => {
    expect((await request('/api/user-portfoliosEVIL')).status).toBe(404);
    expect((await request('/api/user-portfolios/pf-1/holdings', 'GET')).status).toBe(405);
    expect((await request('/api/user-portfolios/pf-1/holdings', 'GET')).allow).toBe('PUT');
    expect((await request('/api/user-portfolios/%2F', 'GET', { env: BOUND })).status).toBe(400);
    expect(isUserPortfolioPath('/api/user-portfolios?x=1')).toBe(true);
    expect(isUserPortfolioPath('/api/user-portfoliosEVIL')).toBe(false);
  });
});

/**
 * WS-A diagnosis — the fail-closed read now names WHICH server-owned precondition is absent.
 *
 * These pin the property that makes the 503 diagnosable without weakening it: the status stays 503,
 * the port is still never constructed for a binding refusal, and no value a caller can influence
 * (owner, tenant, principal, path, stack) appears in the body. Only setting NAMES are disclosed.
 */
describe('fail-closed read diagnosis (readable unavailable vs genuinely empty)', () => {
  const SETTINGS = ['IIPS_G3_IPC_BINDING_PROVISIONED', 'IIPS_G2_IPC_ENDPOINT'];

  it('names the absent binding precondition, keeps 503, and never constructs a port', async () => {
    const factory = vi.fn(() => recordingPort());
    const body = await requestWithFactory({}, factory);
    expect(body.status).toBe(503);
    expect(body.body).toMatchObject({
      error: 'owner-context-unavailable',
      detail: { unavailableReason: 'binding-precondition-absent', requiredSettings: SETTINGS },
    });
    // The original fixed reason is preserved verbatim.
    expect((body.body.detail as { reason: string }).reason).toContain('No non-authentication ownership source');
    expect(factory).not.toHaveBeenCalled();
  });

  it('only an affirmative binding value passes the gate; anything else names the precondition', async () => {
    // Non-affirmative: the gate refuses and the diagnosis names the precondition.
    for (const value of ['', '0', 'false', 'no', 'provisioned']) {
      const body = await requestWithFactory({ IIPS_G3_IPC_BINDING_PROVISIONED: value }, vi.fn(() => recordingPort()));
      expect(body.status).toBe(503);
      expect(body.body).toMatchObject({ detail: { unavailableReason: 'binding-precondition-absent' } });
    }
    // Affirmative (case-insensitive, trimmed): the gate opens, so no binding diagnosis is emitted.
    for (const value of ['true', '1', 'yes', ' TRUE ']) {
      const body = await requestWithFactory({ IIPS_G3_IPC_BINDING_PROVISIONED: value }, vi.fn(() => recordingPort()));
      expect(body.status).toBe(200);
      expect(JSON.stringify(body.body)).not.toContain('binding-precondition-absent');
    }
  });

  it('distinguishes a missing/unusable endpoint from an unreachable one', async () => {
    // The endpoint failure surfaces INSIDE the call (the adapter resolves the target per call), so the
    // port is what faults here — that is the real shape, not a throwing factory.
    for (const endpoint of [undefined, 'http://ipd.invalid/socket', '127.0.0.1:9999']) {
      const env: NodeJS.ProcessEnv = { IIPS_G3_IPC_BINDING_PROVISIONED: 'true' };
      if (endpoint !== undefined) env.IIPS_G2_IPC_ENDPOINT = endpoint;
      const body = await requestWithFactory(env, () => unavailablePort());
      expect(body.status).toBe(503);
      expect(body.body).toMatchObject({ detail: { unavailableReason: 'ipc-endpoint-not-configured' } });
    }
    // A configured absolute socket path that does not answer is NOT a configuration error.
    const unreachable = await requestWithFactory(
      { IIPS_G3_IPC_BINDING_PROVISIONED: 'true', IIPS_G2_IPC_ENDPOINT: '/tmp/does-not-exist-ipd.sock' },
      () => unavailablePort(),
    );
    expect(unreachable.body).toMatchObject({ detail: { unavailableReason: 'ipc-endpoint-unreachable' } });
  });

  it('discloses no identity value, path or stack — only the setting names', async () => {
    for (const env of [
      {},
      { IIPS_G3_IPC_BINDING_PROVISIONED: 'true' },
      { IIPS_G3_IPC_BINDING_PROVISIONED: 'true', IIPS_G2_IPC_ENDPOINT: '/private/secret/ipd.sock' },
    ]) {
      const body = await requestWithFactory(env, () => unavailablePort('/srv/app/secret.ts:1 boom'));
      const serialized = JSON.stringify(body.body).toLowerCase();
      // No transport fault, source path, socket path or credential material may appear.
      for (const forbidden of ['/private', '/srv', 'secret', 'boom', 'bearer', 'authorization', 'cookie']) {
        expect(serialized).not.toContain(forbidden);
      }
      // The disclosed diagnosis is exactly the closed vocabulary plus the two setting NAMES.
      const detail = (body.body as { detail?: Record<string, unknown> }).detail ?? {};
      expect(['binding-precondition-absent', 'ipc-endpoint-not-configured', 'ipc-endpoint-unreachable'])
        .toContain(detail.unavailableReason);
      expect(detail.requiredSettings).toEqual(SETTINGS);
    }
  });
});

/** A port whose list read fails exactly as a broken IPC transport does. */
function unavailablePort(privateDetail = 'connect failed'): UserPortfolioPort {
  return {
    listPortfolios: vi.fn(async () => { throw new G2Error('UPSTREAM_UNAVAILABLE', privateDetail); }),
    getPortfolio: vi.fn(async () => { throw new G2Error('UPSTREAM_UNAVAILABLE', privateDetail); }),
    revisionHistory: vi.fn(async () => { throw new G2Error('UPSTREAM_UNAVAILABLE', privateDetail); }),
  } as unknown as UserPortfolioPort;
}

/** Same harness as `request`, exposing the injected factory so the no-port assertion is possible. */
async function requestWithFactory(
  env: NodeJS.ProcessEnv,
  factory: () => UserPortfolioPort,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const server = http.createServer((req, res) => {
    // A throwing factory is a deliberate fault injection; surface it, never let it hang the request.
    void handleUserPortfolioRequest(req, res, { portFactory: factory, env }).catch(() => {
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'harness-fault' }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/user-portfolios`);
    return { status: response.status, body: (await response.json().catch(() => ({}))) as Record<string, unknown> };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

/* ------------------------------------------------------------------ *
 * 400 diagnostics (2026-11-10): a refused personal write must say WHY.
 * ------------------------------------------------------------------ */
describe('user-portfolio transport — 400 diagnostics', () => {
  const PERSONAL = { ...BOUND, IIPS_LOCAL_PERSONAL_USE: '1' } as NodeJS.ProcessEnv;
  const HOLDINGS = [{ symbol: 'INFY', quantity: 2, averageBuyPrice: 1000, currentPrice: 2500 }];

  it('an INVALID_REQUEST from the port is answered 400 with a bounded detail.reason', async () => {
    const port = recordingPort();
    port.saveHoldings.mockRejectedValue(new G2Error('INVALID_REQUEST', 'The upstream refused portfolio.save with outcome INVALID_REQUEST.'));
    const result = await request('/api/user-portfolios/pf-1/holdings', 'PUT', {
      port,
      env: PERSONAL,
      body: JSON.stringify({ holdings: HOLDINGS, expectedRevision: 2 }),
    });
    expect(result.status).toBe(400);
    expect(result.body.error).toBe('invalid-request');
    expect(result.body.detail).toEqual({
      reason: 'The upstream refused portfolio.save with outcome INVALID_REQUEST.',
    });
  });

  it('the reason is sanitized before it reaches the client: control characters collapse, length is capped', async () => {
    const port = recordingPort();
    const noisy = `holdings[0]\nquantity\rmust be\tfinite   number.${'X'.repeat(500)}`;
    port.saveHoldings.mockRejectedValue(new G2Error('INVALID_REQUEST', noisy));
    const result = await request('/api/user-portfolios/pf-1/holdings', 'PUT', {
      port,
      env: PERSONAL,
      body: JSON.stringify({ holdings: HOLDINGS, expectedRevision: 2 }),
    });
    expect(result.status).toBe(400);
    const reason = (result.body.detail as { reason: string }).reason;
    expect(reason).not.toMatch(/[\r\n\t]/);
    expect(reason).not.toMatch(/\s{2,}/);
    expect(reason.length).toBeLessThanOrEqual(200);
    expect(reason.startsWith('holdings[0] quantity must be finite number.')).toBe(true);
  });

  it('create-on-existing is the reproduced 400 and now names the refusing operation', async () => {
    const port = recordingPort();
    port.createPortfolio.mockRejectedValue(new G2Error('INVALID_REQUEST', 'The upstream refused portfolio.create with outcome INVALID_REQUEST.'));
    const result = await request('/api/user-portfolios', 'POST', {
      port,
      env: PERSONAL,
      body: JSON.stringify({ holdings: HOLDINGS }),
    });
    expect(result.status).toBe(400);
    expect(result.body).toEqual({
      error: 'invalid-request',
      detail: { reason: 'The upstream refused portfolio.create with outcome INVALID_REQUEST.' },
    });
  });

  it('a transport-internal failure that is NOT a G2Error does not leak internals onto the wire', async () => {
    const port = recordingPort();
    port.listPortfolios.mockRejectedValue(new Error('/home/user/iips-peer.sock boom'));
    const result = await request('/api/user-portfolios', 'GET', { port, env: BOUND });
    expect(result.status).toBe(503);
    expect(JSON.stringify(result.body)).not.toContain('iips-peer');
  });
});
