/** @vitest-environment node */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { syntheticFreshnessStatus, syntheticQuoteEnvelope, SYNTHETIC_AS_OF } from '../market-data/dhanSyntheticFixtures';
import { measureW30PortfolioValuation } from './w30PortfolioValuation';
import type { G2PortfolioView } from './userPortfolioContract.js';

const CAPTURED = '2026-12-10T10:00:00.000Z';
const GOOD_IDENTITY = {
  securityId: 'ISIN:INE002A01018:EQ', isin: 'INE002A01018', series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE' as const,
};

function portfolio(overrides: Partial<G2PortfolioView> = {}): G2PortfolioView {
  return {
    portfolioId: 'PERSONAL-SYNTH', portfolioName: 'Synthetic', revision: 7,
    holdings: [{
      symbol: 'SYNTH', companyId: 'SYNTH:COMPANY', isin: 'INE002A01018', exchange: 'NSE', securityIdentity: GOOD_IDENTITY,
      quantity: 2, averageBuyPrice: 40, currentPrice: 50, marketValue: 100, weightPercentage: 100,
      active: true, sourceBroker: 'manual-personal', lineageDigest: 'a'.repeat(64), identityStatus: 'RESOLVED', resolutionDisposition: 'CANONICAL_P04',
    }],
    totalMarketValue: 100, totalHoldingsCount: 1, weightSumPercentage: 100, lastUpdated: CAPTURED,
    provenanceDigest: 'b'.repeat(64), isSaved: true, contributions: [], ...overrides,
  } as G2PortfolioView;
}

let server: http.Server;
let baseUrl = '';
let quoteCalls = 0;
let quoteQuality: 'GOOD' | 'STALE' = 'GOOD';
let freshnessAsOf = SYNTHETIC_AS_OF;
let freshnessEligible = true;

beforeAll(async () => {
  server = http.createServer(async (req, res) => {
    const path = (req.url ?? '').split('?')[0];
    const send = (status: number, body: unknown) => {
      const data = JSON.stringify(body);
      res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) });
      res.end(data);
    };
    if (path === '/v1/quotes') {
      quoteCalls += 1;
      let raw = '';
      for await (const chunk of req) raw += String(chunk);
      const request = JSON.parse(raw) as { companyId: string };
      send(200, { ok: true, envelope: syntheticQuoteEnvelope({ companyId: request.companyId, qualityState: quoteQuality }), freshness: quoteQuality === 'GOOD' ? 'CURRENT' : 'STALE' });
      return;
    }
    if (path === '/v1/freshness') {
      send(200, syntheticFreshnessStatus({
        asOf: freshnessAsOf,
        verdict: freshnessEligible ? 'GOOD' : 'UNAVAILABLE',
        eligibleForUse: freshnessEligible,
        suppressExecution: !freshnessEligible,
      }));
      return;
    }
    send(404, { error: { code: 'NOT_FOUND', message: 'not found' } });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => new Promise<void>((resolve) => server.close(() => resolve())));

function deps() {
  return {
    quoteDeps: {
      transport: { ok: true as const, config: { baseUrl, token: 'synthetic-token', timeoutMs: 3000, configured: true as const } },
    },
    now: () => new Date('2026-12-11T00:00:00.000Z'),
  };
}

describe('W-30 exact revision and W13 sourced valuation', () => {
  it('values only a coherent, exact-identity GOOD eligible observation; stored reference stays separate', async () => {
    quoteCalls = 0; freshnessAsOf = SYNTHETIC_AS_OF; freshnessEligible = true;
    const result = await measureW30PortfolioValuation(portfolio(), deps());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.report.capture).toEqual({ portfolioId: 'PERSONAL-SYNTH', revision: 7, provenanceDigest: 'b'.repeat(64), capturedAt: CAPTURED });
    expect(result.report.positions[0]).toMatchObject({ status: 'VALUED', observedMarketValue: 201.2, currency: 'INR', storedMarketValue: 100, observation: { ltp: 100.6, freshnessVerdict: 'GOOD' } });
    expect(quoteCalls).toBe(1);
  });

  it('keeps valid unavailable and ineligible observations unvalued', async () => {
    quoteCalls = 0; freshnessAsOf = SYNTHETIC_AS_OF; freshnessEligible = false;
    const result = await measureW30PortfolioValuation(portfolio(), deps());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.report.positions[0]?.status).toBe('NOT_VALUED_UNAVAILABLE');
  });

  it('does not promote a stale quote outcome when the joined freshness status says GOOD', async () => {
    quoteCalls = 0; quoteQuality = 'STALE'; freshnessAsOf = SYNTHETIC_AS_OF; freshnessEligible = true;
    const result = await measureW30PortfolioValuation(portfolio(), deps());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.report.positions[0]?.status).toBe('NOT_VALUED_STATUS_UNREADABLE');
  });

  it('rejects incoherent and malformed quote/freshness as-of evidence', async () => {
    quoteCalls = 0; quoteQuality = 'GOOD'; freshnessAsOf = '2026-11-06T10:16:00.000Z'; freshnessEligible = true;
    const mismatch = await measureW30PortfolioValuation(portfolio(), deps());
    expect(mismatch.ok).toBe(true);
    if (mismatch.ok) expect(mismatch.report.positions[0]?.status).toBe('NOT_VALUED_STATUS_UNREADABLE');

    freshnessAsOf = 'not-a-timestamp';
    const malformed = await measureW30PortfolioValuation(portfolio(), deps());
    expect(malformed.ok).toBe(true);
    if (malformed.ok) expect(malformed.report.positions[0]?.status).toBe('NOT_VALUED_STATUS_UNREADABLE');
  });

  it('does not request quotes for manual/unresolved, missing-venue, or inactive identities', async () => {
    quoteCalls = 0; freshnessAsOf = SYNTHETIC_AS_OF; freshnessEligible = true;
    const source = portfolio();
    const manualUnresolved = { ...source.holdings[0]!, identityStatus: 'UNRESOLVED' as const, resolutionDisposition: 'MANUAL_PERSONAL_ENTRY' as const };
    const result = await measureW30PortfolioValuation(portfolio({ holdings: [
      manualUnresolved,
      { ...source.holdings[0]!, symbol: 'NO-VENUE', exchange: undefined, active: true },
      { ...source.holdings[0]!, symbol: 'INACTIVE', active: false },
    ] }), deps());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.report.positions.map((position) => position.status)).toEqual(['IDENTITY_UNRESOLVED', 'IDENTITY_UNRESOLVED', 'POSITION_INACTIVE']);
    expect(quoteCalls).toBe(0);
  });

  it('fails closed on incomplete revision binding before any W29 request', async () => {
    quoteCalls = 0;
    const result = await measureW30PortfolioValuation(portfolio({ provenanceDigest: '' }), deps());
    expect(result).toMatchObject({ ok: false, code: 'CAPTURE_REF_INCOMPLETE' });
    expect(quoteCalls).toBe(0);
  });
});
