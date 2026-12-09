/**
 * Snapshot-to-Live W-06 — targeted offline tests for the Coverage-to-W-06 identity handoff
 * adapter, hardened measurement boundary, and read-only observation runner/CLI.
 *
 * Strictly offline: uses synthetic/stubbed `fetch` handlers and temporary directories only.
 * No live network, no Dhan credentials, and no daemon process are touched.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { luhnCheckDigit } from '../../../iips-platform/src/investment/contracts/ids';
import {
  DHAN_REVISION_COVERAGE_SCHEMA,
  measureDhanRevisionCoverage,
  type CapturedRevisionRef,
} from './dhanRevisionCoverage';
import { runW06Cli } from './runW06ObservationCli';
import {
  W06_MEASUREMENT_BOUNDARY,
  W06_OBSERVATION_SUMMARY_SCHEMA,
  parseCaptureDocumentToRevisionRef,
  projectCoverageReportToW06Rows,
  runW06CoverageObservation,
} from './w06CoverageHandoff';

const TARGET_PORTFOLIO_ID = 'DHAN_PORTFOLIO';
const PERSONAL_PORTFOLIO_ID = 'PERSONAL-fa8ad7bc-efec-5562-cfbd-de362b782fa2';
const AS_OF = '2026-11-27';
const FIXED_NOW = new Date('2026-11-27T09:30:00.000Z');

const CAPTURE_REF: CapturedRevisionRef = {
  portfolioId: TARGET_PORTFOLIO_ID,
  revision: 3,
  provenanceDigest: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  capturedAt: '2026-11-27T09:00:00.000Z',
};

function padIndex(index1Based: number): string {
  return String(index1Based).padStart(4, '0');
}

function syntheticIsinForIndex(index1Based: number): string {
  const body = `INE${String(100000 + index1Based).padStart(6, '0')}A1`;
  let digits = '';
  for (const ch of body) {
    digits += ch >= '0' && ch <= '9' ? ch : String(ch.charCodeAt(0) - 55);
  }
  return `${body}${luhnCheckDigit(digits)}`;
}

function makeResolvedHoldingItem(params: {
  readonly observationId: string;
  readonly portfolioId?: string;
  readonly companyId: string;
  readonly symbol: string;
  readonly isin: string;
  readonly exchange?: 'NSE' | 'BSE';
  readonly series?: string;
  readonly active?: boolean;
  readonly portfolioRevision?: number;
  /**
   * The listing's governed series, when the stored D114 series is an owner-accepted variant of it.
   * ASKAUTOLTD stores `ISIN:INE491J01022:B` while the governed listing is the NSE `EQ` listing
   * `IN:NSE:ASKAUTOLTD:EQ:EQUITY`; the resolver then reports `seriesVariantUsed: "B"`.
   */
  readonly listingSeries?: string;
  readonly seriesVariantUsed?: string;
}): Record<string, unknown> {
  const portfolioId = params.portfolioId ?? TARGET_PORTFOLIO_ID;
  const exchange = params.exchange ?? 'NSE';
  const series = params.series ?? 'EQ';
  const issuerId = `IN:EQISIN:${params.isin}`;
  const canonicalSecurityId = `IN:ISIN:${params.isin}`;
  const listingSeries = params.listingSeries ?? series;
  const listingId = `IN:${exchange}:${params.symbol}:${listingSeries}:EQUITY`;
  const d114SecurityId = `ISIN:${params.isin}:${series}`;

  return {
    observationId: params.observationId,
    source: 'HOLDING',
    portfolioId,
    state: 'RESOLVED',
    reason: null,
    reasonText: null,
    detail: null,
    outcomeClass: 'RESOLVED',
    binding: {
      observationId: params.observationId,
      source: 'HOLDING',
      portfolioId,
      status: 'RESOLVED',
      issuerId,
      securityId: canonicalSecurityId,
      listingId,
      reason: null,
      detail: null,
      assessable: true,
    },
    resolution: {
      observationId: params.observationId,
      source: 'HOLDING',
      state: 'RESOLVED',
      reason: null,
      issuerId,
      securityId: canonicalSecurityId,
      listingId,
      ...(params.seriesVariantUsed === undefined
        ? {}
        : { seriesVariantUsed: params.seriesVariantUsed }),
      candidates: [
        {
          issuerId,
          securityId: canonicalSecurityId,
          listingId,
          basis: 'ISIN+EXCHANGE+SYMBOL',
        },
      ],
      detail: null,
    },
    raw: {
      companyId: params.companyId,
      symbol: params.symbol,
      exchange,
      isin: params.isin,
      companyName: `${params.symbol} Ltd`,
      sector: null,
      portfolioRevision: params.portfolioRevision ?? CAPTURE_REF.revision,
      active: params.active ?? true,
      identityStatus: 'UNVERIFIED',
      resolutionDisposition: 'UNVERIFIED',
      'securityIdentity.securityId': d114SecurityId,
      'securityIdentity.isin': params.isin,
      'securityIdentity.series': series,
      'securityIdentity.isinAuthority': 'NON_AUTHORITATIVE',
    },
  };
}

function makeAgiCoverageItem(): Record<string, unknown> {
  return makeResolvedHoldingItem({
    observationId: 'holding:DHAN_PORTFOLIO:0001',
    companyId: 'EQ_AGI_IN',
    symbol: 'AGI',
    isin: 'INE415A01038',
    exchange: 'NSE',
    series: 'EQ',
  });
}

function makeAskAutoAmbiguousItem(): Record<string, unknown> {
  const observationId = 'holding:DHAN_PORTFOLIO:0006';
  const detail =
    'security IN:ISIN:INE491J01022 is listed in series EQ at 2026-11-27 across multiple exchanges (IN:BSE:544022:EQ:EQUITY, IN:NSE:ASKAUTOLTD:EQ:EQUITY); supply exchange or symbol to disambiguate';
  return {
    observationId,
    source: 'HOLDING',
    portfolioId: TARGET_PORTFOLIO_ID,
    state: 'AMBIGUOUS_LISTING',
    reason: 'MULTIPLE_SECURITIES_SHARE_LISTING',
    reasonText: 'Multiple registry entries share the observed exchange and symbol.',
    detail,
    outcomeClass: 'FAIL_CLOSED',
    binding: {
      observationId,
      source: 'HOLDING',
      portfolioId: TARGET_PORTFOLIO_ID,
      status: 'AMBIGUOUS_LISTING',
      issuerId: null,
      securityId: null,
      listingId: null,
      reason: 'MULTIPLE_SECURITIES_SHARE_LISTING',
      detail,
      assessable: false,
    },
    resolution: {
      observationId,
      source: 'HOLDING',
      state: 'AMBIGUOUS_LISTING',
      reason: 'MULTIPLE_SECURITIES_SHARE_LISTING',
      issuerId: null,
      securityId: null,
      listingId: null,
      candidates: [],
      detail,
    },
    raw: {
      companyId: 'EQ_ASKAUTOLTD_IN',
      symbol: 'ASKAUTOLTD',
      exchange: null,
      isin: 'INE491J01022',
      companyName: 'ASK Automotive Ltd',
      sector: null,
      portfolioRevision: CAPTURE_REF.revision,
      active: true,
      identityStatus: 'UNVERIFIED',
      resolutionDisposition: 'UNVERIFIED',
      'securityIdentity.securityId': 'ISIN:INE491J01022:B',
      'securityIdentity.isin': 'INE491J01022',
      'securityIdentity.series': 'B',
      'securityIdentity.isinAuthority': 'NON_AUTHORITATIVE',
    },
  };
}

function makeInactiveAiilPersonalItem(): Record<string, unknown> {
  const observationId = `holding:${PERSONAL_PORTFOLIO_ID}:0001`;
  const detail = 'no active listing matched symbol AIIL at 2026-11-27';
  return {
    observationId,
    source: 'HOLDING',
    portfolioId: PERSONAL_PORTFOLIO_ID,
    state: 'UNMATCHED',
    reason: 'SYMBOL_NOT_IN_REGISTRY',
    reasonText: 'Symbol is not present in the canonical listing registry.',
    detail,
    outcomeClass: 'FAIL_CLOSED',
    binding: {
      observationId,
      source: 'HOLDING',
      portfolioId: PERSONAL_PORTFOLIO_ID,
      status: 'UNMATCHED',
      issuerId: null,
      securityId: null,
      listingId: null,
      reason: 'SYMBOL_NOT_IN_REGISTRY',
      detail,
      assessable: false,
    },
    resolution: {
      observationId,
      source: 'HOLDING',
      state: 'UNMATCHED',
      reason: 'SYMBOL_NOT_IN_REGISTRY',
      issuerId: null,
      securityId: null,
      listingId: null,
      candidates: [],
      detail,
    },
    raw: {
      companyId: 'EQ_AIIL_IN',
      symbol: 'AIIL',
      exchange: null,
      isin: null,
      companyName: 'Authum Investment & Infrastructure Limited',
      sector: null,
      portfolioRevision: 1,
      active: false,
      identityStatus: null,
      resolutionDisposition: null,
      'securityIdentity.securityId': null,
      'securityIdentity.isin': null,
      'securityIdentity.series': null,
      'securityIdentity.isinAuthority': null,
    },
  };
}

function build66ItemCoverageReport(): Record<string, unknown> {
  const items: Record<string, unknown>[] = [];
  for (let i = 1; i <= 65; i += 1) {
    if (i === 1) {
      items.push(makeAgiCoverageItem());
    } else if (i === 6) {
      items.push(makeAskAutoAmbiguousItem());
    } else {
      const symbol = `SYM${padIndex(i)}`;
      items.push(
        makeResolvedHoldingItem({
          observationId: `holding:DHAN_PORTFOLIO:${padIndex(i)}`,
          companyId: `EQ_${symbol}_IN`,
          symbol,
          isin: syntheticIsinForIndex(i),
          exchange: 'NSE',
          series: 'EQ',
        }),
      );
    }
  }
  items.push(makeInactiveAiilPersonalItem());

  return {
    reportVersion: 1,
    asOf: AS_OF,
    generatedAt: '2026-11-27T09:29:59.000Z',
    registry: {
      schemaVersion: 1,
      issuers: 100,
      securities: 100,
      listings: 100,
    },
    totals: {
      total: 66,
      resolved: 64,
      unresolved: 2,
      assessable: 64,
      blocked: 2,
      byState: {
        RESOLVED: 64,
        UNMATCHED: 1,
        AMBIGUOUS_ISSUER: 0,
        AMBIGUOUS_SECURITY: 0,
        AMBIGUOUS_LISTING: 1,
        CONFLICTING_IDENTIFIERS: 0,
        INACTIVE_OR_SUPERSEDED: 0,
        INSUFFICIENT_IDENTIFIER_QUALITY: 0,
      },
      byReason: {},
      bySource: {
        HOLDING: { total: 66, resolved: 64, unresolved: 2 },
      },
    },
    items,
  };
}

interface RecordedHttpRequest {
  readonly method: string;
  readonly url: string;
  readonly body: unknown;
}

function makeStubServerFetch(coverageReport: Record<string, unknown>): {
  readonly fetchImpl: typeof fetch;
  readonly requests: RecordedHttpRequest[];
} {
  const requests: RecordedHttpRequest[] = [];

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method ?? 'GET').toUpperCase();
    const rawBody = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : null;
    requests.push({ method, url, body: rawBody });

    const parsedUrl = new URL(url);
    if (method === 'GET' && parsedUrl.pathname === '/api/investment/coverage') {
      return new Response(JSON.stringify(coverageReport), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (method === 'GET' && parsedUrl.pathname === `/api/user-portfolios/${TARGET_PORTFOLIO_ID}`) {
      return new Response(
        JSON.stringify({
          portfolio: {
            portfolioId: TARGET_PORTFOLIO_ID,
            revision: CAPTURE_REF.revision,
            provenanceDigest: CAPTURE_REF.provenanceDigest,
            totalHoldingsCount: 65,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (method === 'POST' && parsedUrl.pathname === '/api/dhan/quotes') {
      const payload = rawBody as { companyId: string; exchangeSegment: string; securityId: string };
      return new Response(
        JSON.stringify({
          data: {
            freshness: 'SNAPSHOT',
            qualityState: 'GOOD',
            asOf: '2026-11-27T09:29:45.000Z',
            receivedAt: '2026-11-27T09:29:46.000Z',
            evaluatedAt: '2026-11-27T09:29:47.000Z',
            quote: {
              companyId: payload.companyId,
              symbol: payload.companyId.replace(/^EQ_|_IN$/g, ''),
              exchange: payload.exchangeSegment === 'BSE_EQ' ? 'BSE' : 'NSE',
              currency: 'INR',
              ltp: 850.25,
              open: 840,
              high: 855,
              low: 838,
              previousClose: 842,
              volume: 12000,
              change: 8.25,
              pctChange: 0.98,
              bid: 850.1,
              ask: 850.4,
            },
            securityId: payload.securityId,
            provenance: {
              sourceClassification: 'SYNTHETIC',
              dataVersion: 'synthetic/v1',
              lineageHash: null,
              vendorTier: null,
            },
            providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
            freshnessStatus: null,
            freshnessStatusFailure: null,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (method === 'GET' && parsedUrl.pathname === '/api/dhan/freshness') {
      return new Response(
        JSON.stringify({
          data: {
            domain: 'D01_QUOTES',
            cacheState: 'CURRENT',
            asOf: '2026-11-27T09:29:45.000Z',
            timestampEvidence: 'VALID',
            receivedAt: '2026-11-27T09:29:46.000Z',
            evaluatedAt: '2026-11-27T09:29:47.000Z',
            observationEvaluatedAt: null,
            thresholdSeconds: 300,
            ageSeconds: 15,
            verdict: 'GOOD',
            staleConcessionActive: false,
            suppressExecution: false,
            eligibleForUse: true,
            lastRefresh: { outcome: 'OK', lastFailure: null },
            irrFreshness: 'SNAPSHOT',
            irrQualityState: 'GOOD',
            providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: parsedUrl.pathname } }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  return { fetchImpl, requests };
}

describe('W-06 Coverage-to-W-06 identity handoff and observation runner', () => {
  it('1. propagates AGI Greenpac canonical Dhan 3-tuple verbatim and issues 1 quote POST + 1 freshness GET (plus BSE derivation)', async () => {
    const agiNse = makeAgiCoverageItem();
    const agiBse = makeResolvedHoldingItem({
      observationId: 'holding:DHAN_PORTFOLIO:0002',
      companyId: 'EQ_AGI_BSE_IN',
      symbol: '500187',
      isin: 'INE415A01038',
      exchange: 'BSE',
      series: 'EQ',
    });

    const report = { reportVersion: 1, items: [agiNse, agiBse] };
    const projected = projectCoverageReportToW06Rows(report, TARGET_PORTFOLIO_ID);
    expect(projected.ok).toBe(true);
    if (!projected.ok) return;

    expect(projected.rows).toHaveLength(2);
    expect(projected.rows[0]).toMatchObject({
      rowId: 'holding:DHAN_PORTFOLIO:0001',
      companyId: 'EQ_AGI_IN',
      exchangeSegment: 'NSE_EQ',
      securityId: 'ISIN:INE415A01038:EQ',
      identityResolved: true,
    });
    expect(projected.rows[1]).toMatchObject({
      rowId: 'holding:DHAN_PORTFOLIO:0002',
      companyId: 'EQ_AGI_BSE_IN',
      exchangeSegment: 'BSE_EQ',
      securityId: 'ISIN:INE415A01038:EQ',
      identityResolved: true,
    });

    // Run single-item AGI observation and verify exact 1 quote + 1 freshness wire payload.
    const { fetchImpl, requests } = makeStubServerFetch({ reportVersion: 1, items: [agiNse] });
    const outcome = await runW06CoverageObservation({
      apiBaseUrl: 'http://127.0.0.1:8787',
      portfolioId: TARGET_PORTFOLIO_ID,
      asOf: AS_OF,
      capture: CAPTURE_REF,
      fetchImpl,
      now: () => FIXED_NOW,
    });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    const quoteReqs = requests.filter((r) => r.method === 'POST' && r.url.endsWith('/api/dhan/quotes'));
    const freshReqs = requests.filter((r) => r.method === 'GET' && r.url.includes('/api/dhan/freshness?'));
    expect(quoteReqs).toHaveLength(1);
    expect(freshReqs).toHaveLength(1);
    expect(quoteReqs[0]?.body).toEqual({
      companyId: 'EQ_AGI_IN',
      exchangeSegment: 'NSE_EQ',
      securityId: 'ISIN:INE415A01038:EQ',
    });
    const freshParams = new URL(freshReqs[0]!.url).searchParams;
    expect({
      domain: freshParams.get('domain'),
      companyId: freshParams.get('companyId'),
      exchangeSegment: freshParams.get('exchangeSegment'),
      securityId: freshParams.get('securityId'),
    }).toEqual({
      domain: 'D01_QUOTES',
      companyId: 'EQ_AGI_IN',
      exchangeSegment: 'NSE_EQ',
      securityId: 'ISIN:INE415A01038:EQ',
    });
    expect(outcome.report.identities[0]?.category).toBe('COVERAGE_CURRENT');
    expect(outcome.summary.totalDataCalls).toBe(2);
  });

  it('derives BSE_EQ from a validated BSE listing when raw.exchange is absent', () => {
    const item = makeResolvedHoldingItem({
      observationId: 'holding:DHAN_PORTFOLIO:0031',
      companyId: 'EQ_INFY_IN',
      symbol: '500209',
      isin: 'INE009A01021',
      exchange: 'BSE',
      series: 'EQ',
    });
    delete (item.raw as Record<string, unknown>).exchange;

    const projected = projectCoverageReportToW06Rows({ items: [item] }, TARGET_PORTFOLIO_ID);

    expect(projected.ok).toBe(true);
    if (!projected.ok) return;
    expect(projected.rows[0]).toMatchObject({
      rowId: 'holding:DHAN_PORTFOLIO:0031',
      companyId: 'EQ_INFY_IN',
      exchangeSegment: 'BSE_EQ',
      securityId: 'ISIN:INE009A01021:EQ',
      identityResolved: true,
      diagnostics: { listingId: 'IN:BSE:500209:EQ:EQUITY' },
    });
  });

  it('2. reads only the literal flat dotted key raw["securityIdentity.securityId"] and rejects nested or malformed shapes', async () => {
    const flatItem = makeAgiCoverageItem();

    // Mutate a clone to replace the flat dotted key with a nested `raw.securityIdentity` object.
    const nestedOnlyItem = structuredClone(flatItem) as {
      observationId: string;
      binding: Record<string, unknown>;
      resolution: Record<string, unknown>;
      raw: Record<string, unknown>;
    };
    nestedOnlyItem.observationId = 'holding:DHAN_PORTFOLIO:0002';
    nestedOnlyItem.binding.observationId = 'holding:DHAN_PORTFOLIO:0002';
    nestedOnlyItem.resolution.observationId = 'holding:DHAN_PORTFOLIO:0002';
    delete nestedOnlyItem.raw['securityIdentity.securityId'];
    nestedOnlyItem.raw.securityIdentity = {
      securityId: 'ISIN:INE415A01038:EQ',
      isin: 'INE415A01038',
      series: 'EQ',
      isinAuthority: 'NON_AUTHORITATIVE',
    };

    // Mutate a clone to flag `securityIdentityMalformed: true`.
    const malformedFlagItem = structuredClone(flatItem) as {
      observationId: string;
      binding: Record<string, unknown>;
      resolution: Record<string, unknown>;
      raw: Record<string, unknown>;
    };
    malformedFlagItem.observationId = 'holding:DHAN_PORTFOLIO:0003';
    malformedFlagItem.binding.observationId = 'holding:DHAN_PORTFOLIO:0003';
    malformedFlagItem.resolution.observationId = 'holding:DHAN_PORTFOLIO:0003';
    malformedFlagItem.raw.securityIdentityMalformed = true;

    const projected = projectCoverageReportToW06Rows(
      { reportVersion: 1, items: [flatItem, nestedOnlyItem, malformedFlagItem] },
      TARGET_PORTFOLIO_ID,
    );
    expect(projected.ok).toBe(true);
    if (!projected.ok) return;

    expect(projected.rows[0]?.identityResolved).toBe(true);
    expect(projected.rows[0]?.securityId).toBe('ISIN:INE415A01038:EQ');

    expect(projected.rows[1]?.identityResolved).toBe(false);
    expect(projected.rows[1]?.securityId).toBeNull();
    expect(projected.rows[1]?.diagnostics?.storedSecurityId).toBeNull();

    expect(projected.rows[2]?.identityResolved).toBe(false);
    expect(projected.rows[2]?.securityId).toBeNull();

    // Verify only the flat-keyed row triggers calls when passed into measureDhanRevisionCoverage.
    let calls = 0;
    const measured = await measureDhanRevisionCoverage(CAPTURE_REF, projected.rows, {
      now: () => FIXED_NOW,
      readQuote: async () => {
        calls += 1;
        return { ok: false, code: 'TRANSPORT_FAILURE', message: 'stub', identityFailure: false };
      },
      readFreshness: async () => {
        calls += 1;
        return { ok: false, code: 'TRANSPORT_FAILURE', message: 'stub' };
      },
    });
    expect(measured.ok).toBe(true);
    expect(calls).toBe(2); // 1 quote + 1 freshness for flatItem; 0 for nestedOnlyItem and malformedFlagItem
  });

  it('3. keeps ASKAUTOLTD (AMBIGUOUS_LISTING with stored ISIN:INE491J01022:B) unresolved with 0 quote/freshness calls', async () => {
    const askItem = makeAskAutoAmbiguousItem();
    const { fetchImpl, requests } = makeStubServerFetch({ reportVersion: 1, items: [askItem] });

    const outcome = await runW06CoverageObservation({
      apiBaseUrl: 'http://127.0.0.1:8787',
      portfolioId: TARGET_PORTFOLIO_ID,
      asOf: AS_OF,
      capture: CAPTURE_REF,
      fetchImpl,
      now: () => FIXED_NOW,
    });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    // Only the single GET /api/investment/coverage read was issued — zero quote or freshness calls.
    expect(requests).toHaveLength(1);
    expect(requests[0]?.method).toBe('GET');
    expect(new URL(requests[0]!.url).pathname).toBe('/api/investment/coverage');

    expect(outcome.report.totals.rows).toBe(1);
    expect(outcome.report.totals.identityResolved).toBe(0);
    expect(outcome.report.totals.identityUnresolved).toBe(1);
    expect(outcome.summary.quoteCalls).toBe(0);
    expect(outcome.summary.freshnessCalls).toBe(0);
    expect(outcome.summary.totalDataCalls).toBe(0);

    const row = outcome.summary.rows[0]!;
    expect(row).toEqual({
      rowId: 'holding:DHAN_PORTFOLIO:0006',
      companyId: 'EQ_ASKAUTOLTD_IN',
      exchangeSegment: null,
      storedSecurityId: 'ISIN:INE491J01022:B',
      securityId: null,
      identityState: 'AMBIGUOUS_LISTING',
      identityReason: 'MULTIPLE_SECURITIES_SHARE_LISTING',
      calls: [],
      category: 'IDENTITY_UNRESOLVED',
    });
  });

  it('4. excludes out-of-scope inactive AIIL into excludedItems and blocks inactive in-portfolio rows from calls', async () => {
    const aiilPersonal = makeInactiveAiilPersonalItem();
    const inactiveInScope = makeResolvedHoldingItem({
      observationId: 'holding:DHAN_PORTFOLIO:0099',
      companyId: 'EQ_INACTIVE_IN',
      symbol: 'INACT',
      isin: 'INE999999A10',
      active: false,
    });
    const watchlistItem = {
      ...makeAgiCoverageItem(),
      observationId: 'watchlist:DEFAULT:0001',
      source: 'WATCHLIST',
      portfolioId: null,
    };

    const projected = projectCoverageReportToW06Rows(
      { reportVersion: 1, items: [aiilPersonal, watchlistItem, inactiveInScope] },
      TARGET_PORTFOLIO_ID,
    );
    expect(projected.ok).toBe(true);
    if (!projected.ok) return;

    expect(projected.excludedItems).toEqual([
      {
        observationId: `holding:${PERSONAL_PORTFOLIO_ID}:0001`,
        source: 'HOLDING',
        portfolioId: PERSONAL_PORTFOLIO_ID,
        symbol: 'AIIL',
        active: false,
        state: 'UNMATCHED',
        exclusionReason: 'OUT_OF_SCOPE_PORTFOLIO',
      },
      {
        observationId: 'watchlist:DEFAULT:0001',
        source: 'WATCHLIST',
        portfolioId: null,
        symbol: 'AGI',
        active: true,
        state: 'RESOLVED',
        exclusionReason: 'NON_HOLDING_SOURCE',
      },
    ]);

    expect(projected.rows).toHaveLength(1);
    expect(projected.rows[0]?.rowId).toBe('holding:DHAN_PORTFOLIO:0099');
    expect(projected.rows[0]?.identityResolved).toBe(false);
    expect(projected.rows[0]?.securityId).toBeNull();
  });

  it('5. reconciles the 66-item host fixture end-to-end: 64 resolved, 1 unresolved, 1 excluded, 128 total data calls, BOM-free artifacts', async () => {
    const coverage66 = build66ItemCoverageReport();
    const { fetchImpl, requests } = makeStubServerFetch(coverage66);
    const tempDir = mkdtempSync(join(tmpdir(), 'w06-handoff-test-'));

    try {
      const exactCapturePath = join(tempDir, 'exact-owner-bound-portfolio-capture.json');
      writeFileSync(
        exactCapturePath,
        JSON.stringify({
          schema: 'iips.w11-dep1.owner-bound-portfolio-capture.exact/v1',
          irrMirror: {
            firstView: {
              portfolioId: TARGET_PORTFOLIO_ID,
              revision: CAPTURE_REF.revision,
              provenanceDigest: CAPTURE_REF.provenanceDigest,
              holdings: Array.from({ length: 65 }, (_, idx) => ({ row: idx + 1 })),
            },
          },
          consumerObservation: {
            finalReadCompletedAtUtc: CAPTURE_REF.capturedAt,
          },
        }),
        'utf8',
      );

      const outDir = join(tempDir, 'out');
      const stdoutLines: string[] = [];
      const stderrLines: string[] = [];

      const cliRes = await runW06Cli(
        [
          '--api-base-url',
          'http://127.0.0.1:8787',
          '--portfolio-id',
          TARGET_PORTFOLIO_ID,
          '--as-of',
          AS_OF,
          '--capture-file',
          exactCapturePath,
          '--out-dir',
          outDir,
        ],
        {
          fetchImpl,
          now: () => FIXED_NOW,
          stdout: (line) => stdoutLines.push(line),
          stderr: (line) => stderrLines.push(line),
        },
      );

      expect(stderrLines).toEqual([]);
      expect(cliRes.exitCode).toBe(0);
      expect(cliRes.outcome?.ok).toBe(true);
      if (!cliRes.outcome || !cliRes.outcome.ok) return;

      // Exact HTTP call boundary: 1 coverage GET + 64 quote POSTs + 64 freshness GETs = 129 HTTP calls.
      const coverageCalls = requests.filter((r) => new URL(r.url).pathname === '/api/investment/coverage');
      const quoteCalls = requests.filter((r) => new URL(r.url).pathname === '/api/dhan/quotes');
      const freshnessCalls = requests.filter((r) => new URL(r.url).pathname === '/api/dhan/freshness');
      expect(coverageCalls).toHaveLength(1);
      expect(quoteCalls).toHaveLength(64);
      expect(freshnessCalls).toHaveLength(64);
      expect(requests).toHaveLength(129);

      // Verify ASKAUTOLTD and AIIL were never passed to quote or freshness endpoints.
      expect(quoteCalls.some((q) => JSON.stringify(q.body).includes('ASKAUTOLTD'))).toBe(false);
      expect(quoteCalls.some((q) => JSON.stringify(q.body).includes('INE491J01022'))).toBe(false);
      expect(quoteCalls.some((q) => JSON.stringify(q.body).includes('AIIL'))).toBe(false);

      // Verify written JSON artifacts are UTF-8 without BOM and match exact schema/totals.
      const reportPath = join(outDir, 'w06-revision-coverage-report.json');
      const summaryPath = join(outDir, 'w06-observation-summary.json');
      const retainedCovPath = join(outDir, 'identities-route-response.json');

      for (const filePath of [reportPath, summaryPath, retainedCovPath]) {
        const bytes = readFileSync(filePath);
        expect(bytes[0]).not.toBe(0xef); // no UTF-8 BOM
      }

      const writtenReport = JSON.parse(readFileSync(reportPath, 'utf8'));
      const writtenSummary = JSON.parse(readFileSync(summaryPath, 'utf8'));

      expect(writtenReport.schema).toBe(DHAN_REVISION_COVERAGE_SCHEMA);
      expect(writtenReport.totals).toEqual({
        rows: 65,
        identityResolved: 64,
        identityUnresolved: 1,
        quotePresent: 64,
        quoteAbsent: 1,
        coverageCurrent: 64,
        coverageStale: 0,
        coverageUnavailable: 0,
        coverageUnknown: 0,
        statusUnreadable: 0,
      });

      expect(writtenSummary.schema).toBe(W06_OBSERVATION_SUMMARY_SCHEMA);
      expect(writtenSummary.boundary).toBe(W06_MEASUREMENT_BOUNDARY);
      expect(writtenSummary.observedCoverageItems).toBe(66);
      expect(writtenSummary.excludedItems).toHaveLength(1);
      expect(writtenSummary.excludedItems[0]?.observationId).toBe(
        `holding:${PERSONAL_PORTFOLIO_ID}:0001`,
      );
      expect(writtenSummary.quoteCalls).toBe(64);
      expect(writtenSummary.freshnessCalls).toBe(64);
      expect(writtenSummary.totalDataCalls).toBe(128);

      const agiSummaryRow = writtenSummary.rows.find(
        (r: { rowId: string }) => r.rowId === 'holding:DHAN_PORTFOLIO:0001',
      );
      expect(agiSummaryRow?.companyId).toBe('EQ_AGI_IN');
      expect(agiSummaryRow?.exchangeSegment).toBe('NSE_EQ');
      expect(agiSummaryRow?.securityId).toBe('ISIN:INE415A01038:EQ');
      expect(agiSummaryRow?.calls).toHaveLength(2);

      const askSummaryRow = writtenSummary.rows.find(
        (r: { rowId: string }) => r.rowId === 'holding:DHAN_PORTFOLIO:0006',
      );
      expect(askSummaryRow?.category).toBe('IDENTITY_UNRESOLVED');
      expect(askSummaryRow?.storedSecurityId).toBe('ISIN:INE491J01022:B');
      expect(askSummaryRow?.securityId).toBeNull();
      expect(askSummaryRow?.calls).toEqual([]);
      expect(stdoutLines.join('\n')).toContain('dataCalls=128 (quotes=64, freshness=64)');
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('6. fails closed on missing companyId, missing/non-equity listingId (no NSE_EQ default), non-loopback URL, sanitized summary capture, and revision drift', async () => {
    // (a) Missing raw.companyId on an otherwise resolved item -> ineligible, 0 calls.
    const missingCompanyItem = structuredClone(makeAgiCoverageItem()) as {
      observationId: string;
      binding: Record<string, unknown>;
      resolution: Record<string, unknown>;
      raw: Record<string, unknown>;
    };
    missingCompanyItem.raw.companyId = '';

    // (b) Missing binding.listingId on an item claiming RESOLVED -> exchangeSegment remains null (never NSE_EQ).
    const missingListingItem = structuredClone(makeAgiCoverageItem()) as {
      observationId: string;
      binding: Record<string, unknown>;
      resolution: Record<string, unknown>;
      raw: Record<string, unknown>;
    };
    missingListingItem.observationId = 'holding:DHAN_PORTFOLIO:0002';
    missingListingItem.binding.observationId = 'holding:DHAN_PORTFOLIO:0002';
    missingListingItem.resolution.observationId = 'holding:DHAN_PORTFOLIO:0002';
    missingListingItem.binding.listingId = null;
    missingListingItem.resolution.listingId = null;

    const projected = projectCoverageReportToW06Rows(
      { reportVersion: 1, items: [missingCompanyItem, missingListingItem] },
      TARGET_PORTFOLIO_ID,
    );
    expect(projected.ok).toBe(true);
    if (!projected.ok) return;
    expect(projected.rows).toHaveLength(2);
    expect(projected.rows.every((r) => r.identityResolved === false)).toBe(true);
    expect(projected.rows.every((r) => r.exchangeSegment === null)).toBe(true);
    expect(projected.rows.every((r) => r.securityId === null)).toBe(true);

    // (c) Non-loopback URL rejected before any HTTP call is made.
    let externalFetchCalled = false;
    const nonLoopback = await runW06CoverageObservation({
      apiBaseUrl: 'https://example.com:8787',
      portfolioId: TARGET_PORTFOLIO_ID,
      asOf: AS_OF,
      capture: CAPTURE_REF,
      fetchImpl: async () => {
        externalFetchCalled = true;
        throw new Error('must not be called');
      },
    });
    expect(nonLoopback.ok).toBe(false);
    if (!nonLoopback.ok) expect(nonLoopback.code).toBe('NON_LOOPBACK_API_BASE_URL');
    expect(externalFetchCalled).toBe(false);

    // (d) Sanitized W11-DEP1 summary capture is rejected fail-closed.
    const sanitizedCheck = parseCaptureDocumentToRevisionRef(
      { schema: 'iips.w11-dep1.owner-bound-portfolio-capture.summary/v1', revision: 3 },
      TARGET_PORTFOLIO_ID,
    );
    expect(sanitizedCheck.ok).toBe(false);

    // (e) Revision drift between capture.revision and raw.portfolioRevision aborts before any quote/freshness calls.
    const driftedAgi = makeResolvedHoldingItem({
      observationId: 'holding:DHAN_PORTFOLIO:0001',
      companyId: 'EQ_AGI_IN',
      symbol: 'AGI',
      isin: 'INE415A01038',
      portfolioRevision: CAPTURE_REF.revision + 1,
    });
    const { fetchImpl, requests } = makeStubServerFetch({ reportVersion: 1, items: [driftedAgi] });
    const driftOutcome = await runW06CoverageObservation({
      apiBaseUrl: 'http://127.0.0.1:8787',
      portfolioId: TARGET_PORTFOLIO_ID,
      asOf: AS_OF,
      capture: CAPTURE_REF,
      fetchImpl,
      now: () => FIXED_NOW,
    });
    expect(driftOutcome.ok).toBe(false);
    if (!driftOutcome.ok) expect(driftOutcome.code).toBe('REVISION_DRIFT');
    expect(requests).toHaveLength(1); // only GET /api/investment/coverage; 0 quote or freshness calls
  });

  it('7. reproduces the 2026-11-30 served shape (STL-04-W06-20261130T041012Z): 66 observed items -> 65 in-scope DHAN rows, 1 RESOLVED (INFY), 64 ISIN_NOT_IN_ROSTER unresolved with stored ISINs preserved as diagnostics, 1 PERSONAL AIIL excluded, exactly 1 quote POST + 1 freshness GET', async () => {
    const CAPTURE_REF_REV4: CapturedRevisionRef = {
      portfolioId: TARGET_PORTFOLIO_ID,
      revision: 4,
      provenanceDigest: 'sha256:fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
      capturedAt: '2026-11-30T04:00:00.000Z',
    };

    // INFY: the single roster-resolved holding (binding via ISIN, BSE equity listing).
    const infyItem = makeResolvedHoldingItem({
      observationId: 'holding:DHAN_PORTFOLIO:0031',
      companyId: 'EQ_INFY_IN',
      symbol: '500209',
      isin: 'INE009A01021',
      exchange: 'BSE',
      series: 'EQ',
      portfolioRevision: CAPTURE_REF_REV4.revision,
    });

    // 64 UNMATCHED holdings: each carries a STORED D114 securityId and an upstream
    // identityStatus RESOLVED/CANONICAL_P04 - neither may make the row call-eligible.
    const items: Record<string, unknown>[] = [];
    for (let i = 1; i <= 65; i += 1) {
      if (i === 31) {
        items.push(infyItem);
        continue;
      }
      const isin = i === 1 ? 'INE415A01038' : syntheticIsinForIndex(i); // AGI first, as served
      const symbol = i === 1 ? 'AGI' : `SYM${padIndex(i)}`;
      const observationId = `holding:DHAN_PORTFOLIO:${padIndex(i)}`;
      const detail = `ISIN ${isin} is valid but is not in the eligible roster`;
      items.push({
        observationId,
        source: 'HOLDING',
        portfolioId: TARGET_PORTFOLIO_ID,
        state: 'UNMATCHED',
        reason: 'ISIN_NOT_IN_ROSTER',
        reasonText: 'The ISIN is valid but is not in the eligible roster. No symbol fallback is attempted.',
        detail,
        outcomeClass: 'FAIL_CLOSED',
        binding: {
          observationId,
          source: 'HOLDING',
          portfolioId: TARGET_PORTFOLIO_ID,
          status: 'UNMATCHED',
          issuerId: null,
          securityId: null,
          listingId: null,
          reason: 'ISIN_NOT_IN_ROSTER',
          detail,
          assessable: false,
        },
        resolution: {
          observationId,
          source: 'HOLDING',
          state: 'UNMATCHED',
          reason: 'ISIN_NOT_IN_ROSTER',
          issuerId: null,
          securityId: null,
          listingId: null,
          candidates: [],
          detail,
        },
        raw: {
          companyId: `EQ_${symbol}_IN`,
          symbol,
          isin,
          exchange: 'NSE',
          portfolioRevision: CAPTURE_REF_REV4.revision,
          active: true,
          identityStatus: 'RESOLVED',
          resolutionDisposition: 'CANONICAL_P04',
          'securityIdentity.securityId': `ISIN:${isin}:EQ`,
          'securityIdentity.isin': isin,
          'securityIdentity.series': 'EQ',
          'securityIdentity.isinAuthority': 'NON_AUTHORITATIVE',
        },
      });
    }
    // The 66th observation: out-of-scope PERSONAL portfolio, no identifier provided.
    const aiilPersonalId = `holding:${PERSONAL_PORTFOLIO_ID}:0001`;
    items.push({
      observationId: aiilPersonalId,
      source: 'HOLDING',
      portfolioId: PERSONAL_PORTFOLIO_ID,
      state: 'UNMATCHED',
      reason: 'NO_IDENTIFIER_PROVIDED',
      reasonText: 'The row carries neither a usable ISIN nor an exchange symbol.',
      detail: 'the row carries neither a usable ISIN nor an exchange symbol',
      outcomeClass: 'FAIL_CLOSED',
      binding: {
        observationId: aiilPersonalId,
        source: 'HOLDING',
        portfolioId: PERSONAL_PORTFOLIO_ID,
        status: 'UNMATCHED',
        issuerId: null,
        securityId: null,
        listingId: null,
        reason: 'NO_IDENTIFIER_PROVIDED',
        detail: 'the row carries neither a usable ISIN nor an exchange symbol',
        assessable: false,
      },
      resolution: {
        observationId: aiilPersonalId,
        source: 'HOLDING',
        state: 'UNMATCHED',
        reason: 'NO_IDENTIFIER_PROVIDED',
        issuerId: null,
        securityId: null,
        listingId: null,
        candidates: [],
        detail: 'the row carries neither a usable ISIN nor an exchange symbol',
      },
      raw: { companyId: '', symbol: 'AIIL', portfolioRevision: 4, active: false },
    });

    const coverage66 = {
      reportVersion: 1,
      asOf: '2026-11-30',
      generatedAt: '2026-11-30T00:00:00.000Z',
      items,
    };

    // --- projection: population and classification ---
    const projected = projectCoverageReportToW06Rows(coverage66, TARGET_PORTFOLIO_ID);
    expect(projected.ok).toBe(true);
    if (!projected.ok) return;
    expect(projected.observedItems).toBe(66);
    expect(projected.rows).toHaveLength(65);
    expect(projected.excludedItems).toHaveLength(1);
    expect(projected.excludedItems[0]?.exclusionReason).toBe('OUT_OF_SCOPE_PORTFOLIO');
    expect(projected.excludedItems[0]?.observationId).toBe(aiilPersonalId);

    const resolvedRows = projected.rows.filter((r) => r.identityResolved);
    expect(resolvedRows).toHaveLength(1);
    expect(resolvedRows[0]?.rowId).toBe('holding:DHAN_PORTFOLIO:0031');
    expect(resolvedRows[0]?.companyId).toBe('EQ_INFY_IN');
    expect(resolvedRows[0]?.exchangeSegment).toBe('BSE_EQ');
    expect(resolvedRows[0]?.securityId).toBe('ISIN:INE009A01021:EQ');

    const unresolvedRows = projected.rows.filter((r) => !r.identityResolved);
    expect(unresolvedRows).toHaveLength(64);
    expect(unresolvedRows.every((r) => r.diagnostics?.identityState === 'UNMATCHED')).toBe(true);
    expect(unresolvedRows.every((r) => r.diagnostics?.identityReason === 'ISIN_NOT_IN_ROSTER')).toBe(true);
    expect(unresolvedRows.every((r) => r.securityId === null && r.exchangeSegment === null)).toBe(true);
    // stored ISINs are preserved as diagnostics, never as eligibility
    const agiRow = projected.rows.find((r) => r.rowId === 'holding:DHAN_PORTFOLIO:0001');
    expect(agiRow?.identityResolved).toBe(false);
    expect(agiRow?.diagnostics?.storedSecurityId).toBe('ISIN:INE415A01038:EQ');

    // --- end-to-end measurement against the stub server: exactly 2 data calls, both for INFY ---
    const { fetchImpl, requests } = makeStubServerFetch(coverage66);
    const outcome = await runW06CoverageObservation({
      apiBaseUrl: 'http://127.0.0.1:8787',
      portfolioId: TARGET_PORTFOLIO_ID,
      asOf: '2026-11-30',
      capture: CAPTURE_REF_REV4,
      expectedHoldingsCount: 65,
      fetchImpl,
      now: () => new Date('2026-11-30T04:10:12.000Z'),
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    const quotePosts = requests.filter((r) => r.method === 'POST' && r.url.includes('/api/dhan/quotes'));
    const freshnessGets = requests.filter((r) => r.method === 'GET' && r.url.includes('/api/dhan/freshness'));
    expect(quotePosts).toHaveLength(1);
    expect(freshnessGets).toHaveLength(1);
    expect((quotePosts[0]?.body as { securityId: string; companyId: string }).securityId).toBe('ISIN:INE009A01021:EQ');
    expect((quotePosts[0]?.body as { companyId: string }).companyId).toBe('EQ_INFY_IN');
    expect(freshnessGets[0]?.url).toContain('securityId=ISIN%3AINE009A01021%3AEQ');
    // no call may reference any stored-but-unmatched ISIN (e.g. AGI INE415A01038)
    expect(requests.every((r) => !JSON.stringify(r.body ?? '').includes('INE415A01038') && !r.url.includes('INE415A01038'))).toBe(true);

    expect(outcome.report.totals.identityResolved).toBe(1);
    expect(outcome.report.totals.identityUnresolved).toBe(64);
    expect(outcome.summary.totalDataCalls).toBe(2);
    expect(outcome.summary.quoteCalls).toBe(1);
    expect(outcome.summary.freshnessCalls).toBe(1);
    expect(outcome.summary.rows).toHaveLength(65);
    expect(outcome.summary.rows.filter((r) => r.category === 'IDENTITY_UNRESOLVED')).toHaveLength(64);

    expect(outcome.summary.rows.find((r) => r.rowId === 'holding:DHAN_PORTFOLIO:0001')?.identityReason).toBe('ISIN_NOT_IN_ROSTER');
  });

  /*
   * REGRESSION (2026-12-09 observation run: 64/65 resolved, ASKAUTOLTD IDENTITY_UNRESOLVED).
   *
   * ASKAUTOLTD's broker capture stores the BSE group-B series, `ISIN:INE491J01022:B`, while the
   * governed listing the resolver binds is the NSE `EQ` listing `IN:NSE:ASKAUTOLTD:EQ:EQUITY`, reached
   * through the owner-accepted D5 treatment that declares `seriesVariants: ["B"]` on that listing.
   * The resolver reports the accepted match as `binding.seriesVariantUsed`.
   *
   * The adapter used to compare the stored series to `listing.series` alone and then pass
   * `listing.series` into the canonical D01 coherence check against the stored `securityId` — so a
   * row the governed identity model had explicitly RESOLVED collapsed to `identityResolved: false`.
   * That is the whole of the 64/65 signature; the resolver, the route and W-06's own gate were sound.
   */
  describe('accepted series variants (ASKAUTOLTD D5 treatment)', () => {
    function makeAskItem(overrides: { listingSeries?: string; seriesVariantUsed?: string } = {}) {
      return makeResolvedHoldingItem({
        observationId: 'holding:DHAN_PORTFOLIO:0006',
        companyId: 'EQ_ASKAUTOLTD_IN',
        symbol: 'ASKAUTOLTD',
        isin: 'INE491J01022',
        exchange: 'NSE',
        series: 'B',
        listingSeries: overrides.listingSeries ?? 'EQ',
        seriesVariantUsed: overrides.seriesVariantUsed ?? 'B',
      });
    }

    it('resolves ASKAUTOLTD when the stored :B series is the listing\'s accepted variant', () => {
      const projected = projectCoverageReportToW06Rows(
        { reportVersion: 1, items: [makeAskItem()] },
        TARGET_PORTFOLIO_ID,
      );
      expect(projected.ok).toBe(true);
      if (!projected.ok) return;

      expect(projected.rows).toHaveLength(1);
      const row = projected.rows[0]!;
      expect(row.identityResolved).toBe(true);
      // governed listing drives the venue; the stored D114 identity is never rewritten
      expect(row.exchangeSegment).toBe('NSE_EQ');
      expect(row.securityId).toBe('ISIN:INE491J01022:B');
      expect(row.diagnostics?.identityState).toBe('RESOLVED');
      expect(row.diagnostics?.identityDetail).toBeNull();
      expect(row.diagnostics?.listingId).toBe('IN:NSE:ASKAUTOLTD:EQ:EQUITY');
    });

    it('keeps the plain EQ path resolving unchanged (no variant reported)', () => {
      const projected = projectCoverageReportToW06Rows(
        { reportVersion: 1, items: [makeAgiCoverageItem()] },
        TARGET_PORTFOLIO_ID,
      );
      expect(projected.ok).toBe(true);
      if (!projected.ok) return;
      expect(projected.rows[0]?.identityResolved).toBe(true);
      expect(projected.rows[0]?.securityId).toBe('ISIN:INE415A01038:EQ');
      expect(projected.rows[0]?.exchangeSegment).toBe('NSE_EQ');
    });

    // --- fail-closed: a variant is only honoured when the resolver reports it AND it matches storage ---

    it('does NOT resolve a stored variant series when the resolver reported no accepted variant', () => {
      const projected = projectCoverageReportToW06Rows(
        { reportVersion: 1, items: [makeAskItem({ seriesVariantUsed: '' })] },
        TARGET_PORTFOLIO_ID,
      );
      expect(projected.ok).toBe(true);
      if (!projected.ok) return;
      const row = projected.rows[0]!;
      expect(row.identityResolved).toBe(false);
      expect(row.securityId).toBeNull();
      expect(row.exchangeSegment).toBeNull();
      expect(row.diagnostics?.identityDetail).toContain(
        'contradicts resolved binding.listingId series',
      );
    });

    it('does NOT resolve when the accepted variant disagrees with the stored series', () => {
      const projected = projectCoverageReportToW06Rows(
        { reportVersion: 1, items: [makeAskItem({ seriesVariantUsed: 'X' })] },
        TARGET_PORTFOLIO_ID,
      );
      expect(projected.ok).toBe(true);
      if (!projected.ok) return;
      const row = projected.rows[0]!;
      expect(row.identityResolved).toBe(false);
      expect(row.diagnostics?.identityDetail).toContain(
        'is neither the resolved listing series (EQ) nor the accepted series variant (X)',
      );
    });

    it('does NOT resolve an arbitrary unaccepted series (no wildcard variant admission)', () => {
      const item = makeAskItem();
      (item.raw as Record<string, unknown>)['securityIdentity.series'] = 'ZZ';
      const projected = projectCoverageReportToW06Rows(
        { reportVersion: 1, items: [item] },
        TARGET_PORTFOLIO_ID,
      );
      expect(projected.ok).toBe(true);
      if (!projected.ok) return;
      const row = projected.rows[0]!;
      expect(row.identityResolved).toBe(false);
      expect(row.diagnostics?.identityDetail).toContain(
        'is neither the resolved listing series (EQ) nor the accepted series variant (B)',
      );
    });

    it('still fails the canonical D01 coherence check when the stored ISIN contradicts the binding', () => {
      const item = makeAskItem();
      (item.raw as Record<string, unknown>)['securityIdentity.isin'] = 'INE999999A10';
      const projected = projectCoverageReportToW06Rows(
        { reportVersion: 1, items: [item] },
        TARGET_PORTFOLIO_ID,
      );
      expect(projected.ok).toBe(true);
      if (!projected.ok) return;
      const row = projected.rows[0]!;
      expect(row.identityResolved).toBe(false);
      expect(row.diagnostics?.identityDetail).toContain(
        'contradicts resolved binding.securityId',
      );
    });

    it('still fails when the stored securityId series is malformed (variant path is not a bypass)', () => {
      const item = makeAskItem();
      (item.raw as Record<string, unknown>)['securityIdentity.securityId'] = 'ISIN:INE491J01022';
      const projected = projectCoverageReportToW06Rows(
        { reportVersion: 1, items: [item] },
        TARGET_PORTFOLIO_ID,
      );
      expect(projected.ok).toBe(true);
      if (!projected.ok) return;
      const row = projected.rows[0]!;
      expect(row.identityResolved).toBe(false);
      expect(row.securityId).toBeNull();
    });

    it('still blocks an explicitly inactive variant row from any quote/freshness call', () => {
      const item = makeAskItem();
      (item.raw as Record<string, unknown>).active = false;
      const projected = projectCoverageReportToW06Rows(
        { reportVersion: 1, items: [item] },
        TARGET_PORTFOLIO_ID,
      );
      expect(projected.ok).toBe(true);
      if (!projected.ok) return;
      expect(projected.rows).toHaveLength(1);
      const row = projected.rows[0]!;
      expect(row.identityResolved).toBe(false);
      expect(row.securityId).toBeNull();
      expect(row.exchangeSegment).toBeNull();
      expect(row.diagnostics?.identityDetail).toContain('inactive');
    });
  });

  /*
   * REGRESSION (host run RUN-20261209-205348-07fa666b, 2026-12-09T20:53:48Z).
   *
   * The Windows host W06 resolved 1 of 65 identities and made exactly 2 data calls, then reported PASS because
   * its checks are execution-status only (`rows-recorded` is `rows > 0`; `boundary-respected` is `calls == 2 x
   * resolved`, which `0 == 0` and `2 == 2` both satisfy). The route response it served and W13 consumed therefore
   * carried 64 items in a non-RESOLVED state - and the corrected series-variant adapter, executing on that same
   * input, legitimately produced 64 unresolved rows because it was never handed anything to resolve.
   *
   * The cause was a served identity dataset that covered one issuer. These tests pin that shape so that a thin
   * dataset can never be mistaken for a coverage result, and so that the variant path can never manufacture a
   * resolution the coverage layer refused.
   */
  describe('served dataset coverage (host 1/65 reproduction)', () => {
    it('projects a 1-resolved / 64-ISIN_NOT_IN_ROSTER route response to exactly one resolved row', () => {
      const items: Record<string, unknown>[] = [];
      // row 1 is genuinely provided by the served roster; the other 64 are not in it
      items.push(makeAgiCoverageItem());
      for (let i = 2; i <= 65; i += 1) {
        const observationId = `holding:DHAN_PORTFOLIO:${String(i).padStart(4, '0')}`;
        items.push({
          observationId,
          source: 'HOLDING',
          portfolioId: TARGET_PORTFOLIO_ID,
          state: 'UNMATCHED',
          reason: 'ISIN_NOT_IN_ROSTER',
          reasonText: 'Observed ISIN is not present in the eligible roster.',
          detail: 'no issuer matched the observed ISIN in the loaded roster',
          outcomeClass: 'UNRESOLVED',
          binding: {
            observationId,
            source: 'HOLDING',
            portfolioId: TARGET_PORTFOLIO_ID,
            status: 'UNMATCHED',
            reason: 'ISIN_NOT_IN_ROSTER',
            issuerId: null,
            securityId: null,
            listingId: null,
            assessable: false,
          },
          resolution: {
            observationId,
            source: 'HOLDING',
            state: 'UNMATCHED',
            reason: 'ISIN_NOT_IN_ROSTER',
            issuerId: null,
            securityId: null,
            listingId: null,
            candidates: [],
            detail: 'no issuer matched the observed ISIN in the loaded roster',
          },
          raw: {
            companyId: `EQ_SYM${String(i).padStart(3, '0')}_IN`,
            symbol: `SYM${String(i).padStart(3, '0')}`,
            exchange: 'NSE',
            isin: syntheticIsinForIndex(i),
            portfolioRevision: CAPTURE_REF.revision,
            active: true,
            'securityIdentity.securityId': `ISIN:${syntheticIsinForIndex(i)}:EQ`,
            'securityIdentity.isin': syntheticIsinForIndex(i),
            'securityIdentity.series': 'EQ',
            'securityIdentity.isinAuthority': 'NON_AUTHORITATIVE',
          },
        });
      }

      const projected = projectCoverageReportToW06Rows(
        { reportVersion: 1, items },
        TARGET_PORTFOLIO_ID,
      );
      expect(projected.ok).toBe(true);
      if (!projected.ok) return;

      // EXACTLY the host signature: 1 resolved, 64 unresolved, 2 data calls
      expect(projected.rows).toHaveLength(65);
      expect(projected.rows.filter((r) => r.identityResolved)).toHaveLength(1);
      expect(projected.rows.filter((r) => !r.identityResolved)).toHaveLength(64);
      expect(projected.observedItems).toBe(65);

      // every unresolved row carries the single, uniform failure class - a thin dataset, not a defective one
      const unresolved = projected.rows.filter((r) => !r.identityResolved);
      expect(unresolved.every((r) => r.diagnostics?.identityReason === 'ISIN_NOT_IN_ROSTER')).toBe(true);
      expect(unresolved.every((r) => r.securityId === null && r.exchangeSegment === null)).toBe(true);
      // stored identity is preserved as a diagnostic only - never promoted to eligibility
      expect(unresolved.every((r) => typeof r.diagnostics?.storedSecurityId === 'string')).toBe(true);
    });

    it('cannot manufacture a resolution from an accepted series variant when the coverage layer did not resolve', () => {
      // ASKAUTOLTD-shaped row: the resolver WOULD report seriesVariantUsed "B" - but here the dataset lacks the
      // issuer, so the item state is UNMATCHED. The variant path is downstream of resolution and must stay inert.
      const observationId = 'holding:DHAN_PORTFOLIO:0006';
      const item = {
        observationId,
        source: 'HOLDING',
        portfolioId: TARGET_PORTFOLIO_ID,
        state: 'UNMATCHED',
        reason: 'ISIN_NOT_IN_ROSTER',
        reasonText: 'Observed ISIN is not present in the eligible roster.',
        detail: 'no issuer matched the observed ISIN in the loaded roster',
        outcomeClass: 'UNRESOLVED',
        binding: {
          observationId,
          source: 'HOLDING',
          portfolioId: TARGET_PORTFOLIO_ID,
          status: 'UNMATCHED',
          reason: 'ISIN_NOT_IN_ROSTER',
          issuerId: null,
          securityId: null,
          listingId: null,
          assessable: false,
          seriesVariantUsed: 'B',
        },
        resolution: {
          observationId,
          source: 'HOLDING',
          state: 'UNMATCHED',
          reason: 'ISIN_NOT_IN_ROSTER',
          issuerId: null,
          securityId: null,
          listingId: null,
          seriesVariantUsed: 'B',
          candidates: [],
          detail: 'no issuer matched the observed ISIN in the loaded roster',
        },
        raw: {
          companyId: 'EQ_ASKAUTOLTD_IN',
          symbol: 'ASKAUTOLTD',
          exchange: 'NSE',
          isin: 'INE491J01022',
          portfolioRevision: CAPTURE_REF.revision,
          active: true,
          'securityIdentity.securityId': 'ISIN:INE491J01022:B',
          'securityIdentity.isin': 'INE491J01022',
          'securityIdentity.series': 'B',
          'securityIdentity.isinAuthority': 'NON_AUTHORITATIVE',
        },
      };

      const projected = projectCoverageReportToW06Rows(
        { reportVersion: 1, items: [item] },
        TARGET_PORTFOLIO_ID,
      );
      expect(projected.ok).toBe(true);
      if (!projected.ok) return;

      const row = projected.rows[0]!;
      expect(row.identityResolved).toBe(false);
      expect(row.securityId).toBeNull();
      expect(row.exchangeSegment).toBeNull();
      expect(row.diagnostics?.identityState).toBe('UNMATCHED');
      expect(projected.rows.filter((r) => r.identityResolved)).toHaveLength(0);
    });
  });
});
