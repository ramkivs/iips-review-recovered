/** @vitest-environment node */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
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
let rateLimitedCompanyId: string | null = null;
let slowCompanyId: string | null = null;
let failedCompanyId: string | null = null;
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
      if (request.companyId === slowCompanyId) await new Promise((resolve) => setTimeout(resolve, 30));
      if (request.companyId === failedCompanyId) {
        send(503, { error: { code: 'TRANSPORT_FAILURE', message: 'synthetic non-rate transport failure' } });
        return;
      }
      if (request.companyId === rateLimitedCompanyId) {
        send(429, { error: { code: 'RATE_LIMITED', message: 'synthetic IPD rate limit' } });
        return;
      }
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
afterEach(() => {
  rateLimitedCompanyId = null;
  slowCompanyId = null;
  failedCompanyId = null;
  quoteQuality = 'GOOD';
  freshnessAsOf = SYNTHETIC_AS_OF;
  freshnessEligible = true;
});

function deps(concurrency = 1) {
  return {
    quoteDeps: {
      transport: { ok: true as const, config: { baseUrl, token: 'synthetic-token', timeoutMs: 3000, configured: true as const } },
      concurrency,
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

  it('stops the read-wide batch after rate limit, preserves duplicate rows, and reports request accounting honestly', async () => {
    quoteCalls = 0;
    rateLimitedCompanyId = 'SYNTH:B';
    const base = portfolio().holdings[0]!;
    const holdings = [
      { ...base, companyId: 'SYNTH:A', symbol: 'A', lineageDigest: 'a'.repeat(64) },
      { ...base, companyId: 'SYNTH:A', symbol: 'A-DUPLICATE-BEFORE', lineageDigest: 'b'.repeat(64) },
      { ...base, companyId: 'SYNTH:B', symbol: 'B', lineageDigest: 'c'.repeat(64) },
      { ...base, companyId: 'SYNTH:C', symbol: 'C', lineageDigest: 'd'.repeat(64) },
      { ...base, companyId: 'SYNTH:B', symbol: 'B-DUPLICATE-AFTER', lineageDigest: 'e'.repeat(64) },
    ];
    const result = await measureW30PortfolioValuation(portfolio({ holdings }), deps());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(quoteCalls).toBe(2); // A succeeds, B is rate-limited; C is never dispatched.
    expect(result.report.positions.map((position) => position.status)).toEqual([
      'VALUED', 'VALUED', 'OBSERVATION_UNREADABLE', 'OBSERVATION_UNREADABLE', 'OBSERVATION_UNREADABLE',
    ]);
    expect(result.report.positions[2]?.readError).toMatchObject({ code: 'RATE_LIMITED', dispatched: true, notAttempted: false });
    expect(result.report.positions[3]?.readError).toMatchObject({ code: 'RATE_LIMITED', dispatched: false, notAttempted: true });
    expect(result.report.totals.observedMarketValueTotal).toBe(402.4);
    expect(result.report.totals.observedTotalIsPartial).toBe(true);
    expect(result.report.requestAccounting).toMatchObject({
      positionsConsidered: 5,
      activePositionsConsidered: 5,
      uniqueResolvedIdentitiesConsidered: 3,
      duplicateActivePositions: 2,
      requestsSubmittedToW29Boundary: 3,
      ipdQuoteRequestAttempts: 2,
      rateLimitedResponses: 1,
      notAttemptedAfterRateLimit: 1,
      quoteObservationsReturned: 1,
      w13EligibleUniqueObservations: 1,
      valuedPositions: 2,
      unvaluedActivePositions: 3,
      vendorRequestCount: 'UNKNOWN',
    });
    expect(result.report.requestAccounting.rateLimitDisclosure).toContain('cannot infer whether Dhan was contacted');
  });

  it('preserves already in-flight success when another worker receives a rate limit', async () => {
    quoteCalls = 0;
    slowCompanyId = 'SYNTH:A';
    rateLimitedCompanyId = 'SYNTH:B';
    const base = portfolio().holdings[0]!;
    const result = await measureW30PortfolioValuation(portfolio({ holdings: [
      { ...base, companyId: 'SYNTH:A', lineageDigest: 'a'.repeat(64) },
      { ...base, companyId: 'SYNTH:B', lineageDigest: 'b'.repeat(64) },
      { ...base, companyId: 'SYNTH:C', lineageDigest: 'c'.repeat(64) },
    ] }), deps(2));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(quoteCalls).toBe(2); // A and B were already in flight; C was never dispatched.
    expect(result.report.positions.map((position) => position.status)).toEqual([
      'VALUED', 'OBSERVATION_UNREADABLE', 'OBSERVATION_UNREADABLE',
    ]);
    expect(result.report.positions[0]?.observedMarketValue).toBe(201.2);
    expect(result.report.positions[2]?.readError).toMatchObject({ code: 'RATE_LIMITED', dispatched: false, notAttempted: true });
    expect(result.report.requestAccounting).toMatchObject({ ipdQuoteRequestAttempts: 2, notAttemptedAfterRateLimit: 1, valuedPositions: 1 });
  });

  it('keeps non-rate-limit failures distinct from rate-limit refusals', async () => {
    quoteCalls = 0;
    failedCompanyId = 'SYNTH:A';
    const base = portfolio().holdings[0]!;
    const result = await measureW30PortfolioValuation(portfolio({ holdings: [
      { ...base, companyId: 'SYNTH:A', lineageDigest: 'a'.repeat(64) },
      { ...base, companyId: 'SYNTH:B', lineageDigest: 'b'.repeat(64) },
    ] }), deps());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(quoteCalls).toBe(2);
    expect(result.report.positions[0]).toMatchObject({ status: 'OBSERVATION_UNREADABLE', readError: { code: 'TRANSPORT_FAILURE' } });
    expect(result.report.positions[1]?.status).toBe('VALUED');
    expect(result.report.requestAccounting).toMatchObject({ rateLimitedResponses: 0, notAttemptedAfterRateLimit: 0, otherUnavailableOutcomes: 1 });
  });

  it('starts a fresh stop scope for a new explicit read and preserves all-unvalued totals as null', async () => {
    quoteCalls = 0;
    rateLimitedCompanyId = 'SYNTH:COMPANY';
    const first = await measureW30PortfolioValuation(portfolio(), deps());
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.report.positions[0]).toMatchObject({ status: 'OBSERVATION_UNREADABLE', readError: { code: 'RATE_LIMITED', dispatched: true, notAttempted: false } });
    expect(first.report.totals.observedMarketValueTotal).toBeNull();
    expect(first.report.totals.observedTotalIsPartial).toBe(true);
    expect(quoteCalls).toBe(1);

    rateLimitedCompanyId = null;
    const second = await measureW30PortfolioValuation(portfolio(), deps());
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.report.positions[0]?.status).toBe('VALUED');
      expect(second.report.requestAccounting.rateLimitedResponses).toBe(0);
    }
    expect(quoteCalls).toBe(2);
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
