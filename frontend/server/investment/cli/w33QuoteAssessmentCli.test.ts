// @vitest-environment node
import { afterAll, describe, expect, it } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openDatabase, GovernedArtifactStore } from 'iips-np04-governed-persistence/persistence';

import { IDENTITY_FILE_NAMES, loadIdentitySourcesFromDir } from '../../../../iips-platform/src/investment/identity/sources';
import { syntheticFreshnessStatus, syntheticQuoteEnvelope } from '../../market-data/dhanSyntheticFixtures';
import { ASSESSMENT_REPORT_TYPE } from '../assessmentComposition';
import { createInvestmentArtifactService } from '../investmentArtifacts';
import { prepareM1Environment } from '../demo/m1Pipeline';
import { M1_ISSUER_ID, M1_SECURITY_ID } from '../demo/m1Data';
import { readDataset, writeDataset } from '../../../../iips-platform/src/investment/ingestion/writer';
import { parseArgs, runCli } from './generate-investment-artifacts';
import {
  DhanApiClient,
  DhanHistoricalCache,
  DhanInstrumentRegistry,
  DhanMarketDataService,
  DhanRateLimiter,
  MARKET_DATA_TRANSPORT_TOKEN_ENV,
  createMarketDataHttpServer,
  type DhanHttpRequest,
  type DhanHttpResponse,
  type DhanHttpTransport,
  type TradingCalendar,
} from 'iips-production-market-data/dhan-server';
import { SecurityMaster } from 'iips-production-market-data/portfolio-ui';
import { w33TradingCalendarDigest, W33_TRADING_CALENDAR_PATH_ENV } from '../w33SessionCalendar';

const env = prepareM1Environment();
const previousSessionCalendarPath = process.env[W33_TRADING_CALENDAR_PATH_ENV];
afterAll(() => {
  if (previousSessionCalendarPath === undefined) delete process.env[W33_TRADING_CALENDAR_PATH_ENV];
  else process.env[W33_TRADING_CALENDAR_PATH_ENV] = previousSessionCalendarPath;
  env.cleanup();
});

const syntheticSessionCalendar: TradingCalendar = {
  schemaVersion: 1,
  id: 'w33-offline-test-calendar',
  version: 'synthetic-session-calendar-v1',
  reviewedBy: 'W-33 offline regression fixture',
  days: (['NSE', 'BSE'] as const).map((exchange) => ({
    exchange,
    date: '2026-11-06',
    status: 'OPEN' as const,
    sessions: [{ opensAt: '2026-11-06T03:45:00.000Z', closesAt: '2026-11-06T10:00:00.000Z' }],
    source: 'synthetic fixture; no live market data',
  })),
};

function addSyntheticCoverageAttestation(
  coveredThrough = '2026-11-06',
  checkedAt = '2026-11-06T09:50:00.000Z',
): void {
  const path = join(env.identityDir, IDENTITY_FILE_NAMES.corporateActions);
  const table = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
  table.coverage = [{
    issuerId: M1_ISSUER_ID,
    securityId: M1_SECURITY_ID,
    coveredFrom: '1900-01-01',
    coveredThrough,
    checkedAt,
    sourceRef: 'synthetic-m1-corporate-action-coverage',
    status: 'COMPLETE',
  }];
  writeFileSync(path, `${JSON.stringify(table, null, 2)}\n`, 'utf8');
}

function datasetWithoutCorporateActions(): string {
  const source = readDataset(env.datasetV1Dir);
  const dir = join(env.root, 'w33-no-action-dataset');
  writeDataset({
    dir,
    content: { ...source.content, corporateActions: [] },
    provider: source.manifest.provider,
    licence: source.manifest.licence,
    now: source.manifest.lastImportAt,
    importRunId: 'w33-session-calendar-offline-test',
    sourceRights: source.manifest.sourceRights,
  });
  return dir;
}

function syntheticCalendarEnv(): NodeJS.ProcessEnv {
  const path = join(env.root, 'w33-session-calendar.json');
  writeFileSync(path, `${JSON.stringify(syntheticSessionCalendar, null, 2)}\n`, 'utf8');
  process.env[W33_TRADING_CALENDAR_PATH_ENV] = path;
  return process.env;
}

function serviceAt(dbPath: string) {
  const database = openDatabase({ path: dbPath, createDirectory: false, migrate: false });
  const store = new GovernedArtifactStore(database);
  const service = createInvestmentArtifactService({
    port: {
      createInstance: store.createInstance.bind(store),
      appendVersion: store.appendVersion.bind(store),
      resolveById: store.resolveById.bind(store),
      queryByOwner: store.queryByOwner.bind(store),
      listSupersededBy: store.listSupersededBy.bind(store),
    },
    owner: { tenantId: 'irr-reports-personal', userId: 'owner-irr-reports-personal' },
  });
  return { service, close: () => (database as { close?: () => void }).close?.() };
}

const IPD_TEST_TOKEN = 'w33-real-ipd-http-synthetic-token';
const IPD_TEST_COMPANY_ID = 'EQ_W33_SYNTHETIC';

class W33SyntheticVendor implements DhanHttpTransport {
  public async send(request: DhanHttpRequest): Promise<DhanHttpResponse> {
    if (request.url.endsWith('/charts/historical')) {
      return { status: 500, bodyText: '{}' };
    }
    const requestBody = JSON.parse(request.body ?? '{}') as Record<string, string[]>;
    const segment = Object.keys(requestBody)[0] ?? 'NSE_EQ';
    const securityId = requestBody[segment]?.[0] ?? '1594';
    return {
      status: 200,
      bodyText: JSON.stringify({
        status: 'success',
        data: {
          [segment]: {
            [securityId]: {
              last_price: 1180.65,
              ohlc: { open: 1178, close: 1175, high: 1182, low: 1170 },
              volume: 1200,
              net_change: 5.65,
              last_trade_time: '20/11/2026 11:29:00',
            },
          },
        },
      }),
    };
  }
}

async function startCalendarBoundIpd(calendar: TradingCalendar, selected: {
  readonly isin: string;
  readonly series: string;
  readonly symbol: string;
  readonly exchange: 'NSE' | 'BSE';
}): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  let nowMs = Date.parse('2026-11-20T06:00:00.000Z');
  const exchangeSegment = selected.exchange === 'NSE' ? 'NSE_EQ' : 'BSE_EQ';
  const securityId = `ISIN:${selected.isin}:${selected.series}`;
  const vendor = new W33SyntheticVendor();
  const registry = new DhanInstrumentRegistry();
  registry.register({
    companyId: IPD_TEST_COMPANY_ID,
    isin: selected.isin,
    securityId,
    exchange: selected.exchange,
    exchangeSegment,
    symbol: selected.symbol,
    dhanSecurityId: '1594',
    mappingProvenance: 'SYNTHETIC_PRE_ACCESS_FIXTURE',
    instrumentType: 'EQUITY',
    active: true,
  });
  const securityMaster = new SecurityMaster();
  securityMaster.registerEntity({
    companyId: IPD_TEST_COMPANY_ID,
    isin: selected.isin,
    companyName: 'Synthetic W-33 issuer',
    industry: 'Technology',
    sector: 'Technology',
    effectiveFrom: '1900-01-01',
    listings: [{
      exchange: selected.exchange,
      symbol: selected.symbol,
      status: 'ACTIVE',
      lotSize: 1,
      tickSize: 0.05,
      ...(selected.exchange === 'BSE' ? { scripCode: selected.symbol } : {}),
    }],
  });
  const client = new DhanApiClient({
    config: {
      providerId: 'DHAN_PROVIDER',
      baseUrl: 'https://synthetic.invalid',
      timeoutMs: 1000,
      readiness: 'PRE_ACCESS_CREDENTIALS_UNAVAILABLE',
    } as never,
    credentialResolver: {
      resolve: async () => ({ accessToken: 'synthetic-dhan-token', clientId: 'synthetic-client' }),
    } as never,
    transport: vendor,
    now: () => nowMs,
  });
  const service = new DhanMarketDataService({
    tradingCalendar: calendar,
    client,
    securityMaster,
    instrumentRegistry: registry,
    historicalCache: new DhanHistoricalCache(16),
    limiter: new DhanRateLimiter({ maxRequests: 100, windowMs: 1000, now: () => nowMs }),
    now: () => new Date(nowMs),
  });
  service.start();
  const server = createMarketDataHttpServer({ service, token: IPD_TEST_TOKEN, env: {} });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  // Mutating this test's caller-owned object after construction must not alter IPD's detached snapshot.
  const callerMutation = calendar as unknown as { days: Array<{ sessions: Array<{ closesAt: string }> }> };
  callerMutation.days[0]!.sessions[0]!.closesAt = '2026-11-20T09:00:00.000Z';
  return {
    baseUrl,
    close: async () => {
      service.stop();
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    },
  };
}

function priceContext(asOf: string, ltp: number) {
  const companyId = 'EQ_W33_SYNTHETIC';
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith('/freshness')) {
      return new Response(JSON.stringify(syntheticFreshnessStatus({
        asOf, receivedAt: new Date(Date.parse(asOf) + 100).toISOString(),
        evaluatedAt: new Date(Date.parse(asOf) + 1000).toISOString(), ageSeconds: 1,
        cacheState: 'CURRENT', verdict: 'GOOD', eligibleForUse: true,
        staleConcessionActive: false, suppressExecution: false,
        calendarMode: 'SESSION_CALENDAR_CONFIGURED', calendarAssessment: 'COVERED',
        sessionState: 'OPEN', calendarVersion: 'synthetic-session-calendar-v1',
      })), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    const request = JSON.parse(String(init?.body ?? '{}')) as { exchangeSegment?: string };
    const exchange = request.exchangeSegment === 'BSE_EQ' ? 'BSE' : 'NSE';
    const raw = syntheticQuoteEnvelope({ asOf, companyId });
    const rawProvenance = raw.provenance as Record<string, unknown>;
    raw.provenance = { ...rawProvenance, receivedAt: new Date(Date.parse(asOf) + 100).toISOString(), evaluatedAt: new Date(Date.parse(asOf) + 200).toISOString() };
    const payload = raw.payload as Record<string, unknown>;
    return new Response(JSON.stringify({
      ok: true,
      envelope: { ...raw, payload: { ...payload, companyId, exchange, ltp, symbol: exchange === 'BSE' ? '500209' : 'INFY' } },
      freshness: 'CURRENT',
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  return {
    quoteDeps: {
      transport: { ok: true as const, config: { baseUrl: 'http://127.0.0.1:8791', token: 'synthetic-only', timeoutMs: 1000, configured: true as const } },
      fetchImpl,
    },
    qualifyIpd: async (isin: string, exchange: 'NSE' | 'BSE') => ({
      ok: true as const,
      data: {
        status: 'QUALIFIED', companyId, exchange, isinAuthority: 'NON_AUTHORITATIVE',
        securityIdentity: { securityId: `ISIN:${isin}:${exchange === 'BSE' ? 'A' : 'EQ'}`, isin, series: exchange === 'BSE' ? 'A' : 'EQ', isinAuthority: 'NON_AUTHORITATIVE' },
      },
    }),
    resolveIpdIdentity: async (resolvedCompanyId: string, exchange: 'NSE' | 'BSE', securityId: string) => {
      const isin = securityId.split(':')[1] ?? '';
      const series = exchange === 'BSE' ? 'A' : 'EQ';
      return {
        ok: true as const,
        data: {
          status: 'QUALIFIED', companyId: resolvedCompanyId, exchange, isinAuthority: 'NON_AUTHORITATIVE',
          securityIdentity: { securityId: `ISIN:${isin}:${series}`, isin, series, isinAuthority: 'NON_AUTHORITATIVE' },
        },
      };
    },
    today: () => '2026-11-06',
  };
}

describe('W-33 quote-backed assessment persistence', () => {
  it('rejects quote mode unless exactly one listing and exchange are explicit', () => {
    const base = ['--issuer', M1_ISSUER_ID, '--data-dir', env.datasetV1Dir];
    expect(() => parseArgs([...base, '--quote-valuation'])).toThrow(/explicit --listing-id and --exchange/);
    expect(() => parseArgs([...base, '--quote-valuation', '--listing-id', 'IN:NSE:X:EQ:EQUITY', '--exchange', 'NSE', '--exchange', 'BSE']))
      .toThrow(/explicit --listing-id and --exchange/);
  });

  it('sets the default assessment clock after quote retrieval and freshness evaluation', async () => {
    addSyntheticCoverageAttestation();
    const loaded = loadIdentitySourcesFromDir(env.identityDir);
    expect(loaded.available).toBe(true);
    if (!loaded.available) return;
    const listing = loaded.sources.listingMap.entries.find((entry) => entry.issuerId === M1_ISSUER_ID)!;
    const times = ['2026-11-06T10:15:59.000Z', '2026-11-06T10:16:02.000Z'];
    let clockCalls = 0;
    const summary = await runCli([
      '--issuer', M1_ISSUER_ID, '--data-dir', env.datasetV1Dir, '--identity-dir', env.identityDir,
      '--dry-run', '--quote-valuation', '--listing-id', listing.listingId, '--exchange', listing.exchange,
    ], {
      now: () => new Date(times[Math.min(clockCalls++, times.length - 1)]!),
      priceContext: priceContext('2026-11-06T10:15:00.000Z', 1180.65),
    });
    expect(summary.summary.generatedAt).toBe('2026-11-06T10:16:02.000Z');
    expect(summary.summary.steps.find((step) => step.step === 'quote')?.status).toBe('OK');
  });

  it('forwards the CLI environment only as a quote-env fallback and preserves explicit quote dependencies', async () => {
    addSyntheticCoverageAttestation();
    const loaded = loadIdentitySourcesFromDir(env.identityDir);
    expect(loaded.available).toBe(true);
    if (!loaded.available) return;
    const listing = loaded.sources.listingMap.entries.find((entry) => entry.issuerId === M1_ISSUER_ID)!;
    const cliEnv = {
      ...syntheticCalendarEnv(),
      IIPS_MARKET_DATA_BASE_URL: 'http://127.0.0.1:8791',
      [MARKET_DATA_TRANSPORT_TOKEN_ENV]: 'synthetic-only-cli-env-token',
    };
    const args = [
      '--issuer', M1_ISSUER_ID, '--data-dir', env.datasetV1Dir, '--identity-dir', env.identityDir,
      '--generated-at', '2026-11-06T09:56:00.000Z', '--dry-run', '--quote-valuation',
      '--listing-id', listing.listingId, '--exchange', listing.exchange,
    ];
    const baseContext = priceContext('2026-11-06T09:55:00.000Z', 1180.65);
    const quoteDeps = baseContext.quoteDeps!;
    const originalFetch = quoteDeps.fetchImpl!;
    let fetchCalls = 0;
    const fetchImpl: typeof fetch = async (input, init) => {
      fetchCalls += 1;
      return originalFetch(input, init);
    };
    const quoteDepsWithoutTransport = { fetchImpl };

    // With no quote-specific env or transport, W-29 receives the CLI's selected environment.
    const fallback = await runCli(args, {
      env: cliEnv,
      priceContext: { ...baseContext, quoteDeps: quoteDepsWithoutTransport },
    });
    expect(fallback.exitCode, JSON.stringify(fallback.summary.failure)).toBe(0);
    expect(fallback.summary.steps.find((step) => step.step === 'quote')?.status).toBe('OK');
    const afterFallbackCalls = fetchCalls;
    expect(afterFallbackCalls).toBeGreaterThan(0);

    // Nullish fallback preserves an explicitly empty quote env instead of inheriting CLI settings.
    const emptyEnv = await runCli(args, {
      env: cliEnv,
      priceContext: { ...baseContext, quoteDeps: { ...quoteDepsWithoutTransport, env: {} } },
    });
    expect(emptyEnv.exitCode, JSON.stringify(emptyEnv.summary.failure)).toBe(0);
    expect(emptyEnv.summary.steps.find((step) => step.step === 'quote')?.detail).toContain('W-29 UNAVAILABLE');
    expect(fetchCalls).toBe(afterFallbackCalls);

    // An explicitly supplied transport still wins even when the quote env is empty.
    const explicitTransport = await runCli(args, {
      env: cliEnv,
      priceContext: { ...baseContext, quoteDeps: { ...quoteDeps, env: {}, fetchImpl } },
    });
    expect(explicitTransport.exitCode, JSON.stringify(explicitTransport.summary.failure)).toBe(0);
    expect(explicitTransport.summary.steps.find((step) => step.step === 'quote')?.status).toBe('OK');
    expect(fetchCalls).toBeGreaterThan(afterFallbackCalls);
  });

  it('persists eligible digest-bound quote evidence through the real IPD HTTP/client and assessment path', async () => {
    const loaded = loadIdentitySourcesFromDir(env.identityDir);
    expect(loaded.available).toBe(true);
    if (!loaded.available) return;
    const listing = loaded.sources.listingMap.entries.find((entry) =>
      entry.issuerId === M1_ISSUER_ID && entry.exchange === 'NSE',
    );
    expect(listing).toBeDefined();
    if (!listing) return;
    const isin = M1_SECURITY_ID.split(':')[2]!;
    const series = 'EQ';
    const calendar: TradingCalendar = {
      schemaVersion: 1,
      id: 'w33-real-ipd-http-calendar',
      version: 'w33-real-ipd-http-v1',
      reviewedBy: 'offline IPD server integration test',
      days: [{
        exchange: 'NSE',
        date: '2026-11-20',
        status: 'OPEN',
        sessions: [{ opensAt: '2026-11-20T03:45:00.000Z', closesAt: '2026-11-20T10:30:00.000Z' }],
        source: 'synthetic fixture; no live market data',
      }],
    };
    const expectedDigest = w33TradingCalendarDigest(calendar);
    const ipd = await startCalendarBoundIpd(calendar, {
      isin, series, symbol: listing.symbol, exchange: 'NSE',
    });
    addSyntheticCoverageAttestation('2026-11-20', '2026-11-20T06:00:00.000Z');
    const quoteDatasetDir = datasetWithoutCorporateActions();
    const calendarPath = join(env.root, 'w33-real-ipd-calendar.json');
    writeFileSync(calendarPath, `${JSON.stringify({
      ...calendar,
      days: [{ ...calendar.days[0]!, sessions: [{ ...calendar.days[0]!.sessions[0]!, closesAt: '2026-11-20T10:30:00.000Z' }] }],
    }, null, 2)}\n`, 'utf8');
    process.env[W33_TRADING_CALENDAR_PATH_ENV] = calendarPath;
    const sessionEnv = process.env;
    const dbPath = `${env.root}/w33-real-ipd-quote-assessment.db`;
    const args = [
      '--issuer', M1_ISSUER_ID, '--data-dir', quoteDatasetDir, '--identity-dir', env.identityDir,
      '--db', dbPath, '--owner-carrier', env.carrierPath, '--generated-at', '2026-11-20T06:01:00.000Z',
      '--quote-valuation', '--listing-id', listing.listingId, '--exchange', 'NSE',
    ];
    try {
      const result = await runCli(args, {
        env: sessionEnv,
        priceContext: {
          quoteDeps: {
            transport: { ok: true as const, config: { baseUrl: ipd.baseUrl, token: IPD_TEST_TOKEN, timeoutMs: 2000, configured: true as const } },
          },
          qualifyIpd: async (requestedIsin: string, exchange: 'NSE' | 'BSE') => ({
            ok: true as const,
            data: {
              status: 'QUALIFIED', companyId: IPD_TEST_COMPANY_ID, exchange, isinAuthority: 'NON_AUTHORITATIVE',
              securityIdentity: { securityId: `ISIN:${requestedIsin}:${series}`, isin: requestedIsin, series, isinAuthority: 'NON_AUTHORITATIVE' },
            },
          }),
          resolveIpdIdentity: async (companyId: string, exchange: 'NSE' | 'BSE', securityId: string) => {
            const requestedIsin = securityId.split(':')[1] ?? '';
            return {
              ok: true as const,
              data: {
                status: 'QUALIFIED', companyId, exchange, isinAuthority: 'NON_AUTHORITATIVE',
                securityIdentity: { securityId: `ISIN:${requestedIsin}:${series}`, isin: requestedIsin, series, isinAuthority: 'NON_AUTHORITATIVE' },
              },
            };
          },
          today: () => '2026-11-20',
        },
      });
      expect(result.exitCode, JSON.stringify(result.summary.failure)).toBe(0);
      expect(result.summary.steps.find((step) => step.step === 'quote')?.status).toBe('OK');
      expect(result.summary.artifact).toMatchObject({ outcome: 'CREATED', artifactVersion: 1, wrote: true });

      const opened = serviceAt(dbPath);
      try {
        const reportId = result.summary.artifact!.reportId!;
        const saved = opened.service.readVersionWithPayload(`co:${M1_ISSUER_ID}`, reportId, ASSESSMENT_REPORT_TYPE);
        const payload = JSON.parse(saved.payload) as {
          valuation: { runLabel: string; marginOfSafety: { price: { value: number | null }; priceBasis: string; quoteEvidence: Record<string, unknown> } };
        };
        expect(payload.valuation.runLabel).toBe('PERSONAL_QUOTE_BACKED_NON_PRODUCTION');
        expect(payload.valuation.marginOfSafety).toMatchObject({ price: { value: 1180.65 }, priceBasis: 'PERSONAL_W29_QUOTE' });
        expect(payload.valuation.marginOfSafety.quoteEvidence).toMatchObject({
          source: 'W29_D01_QUOTE', issuerId: M1_ISSUER_ID, securityId: M1_SECURITY_ID,
          listingId: listing.listingId, exchange: 'NSE', exchangeSegment: 'NSE_EQ',
          companyId: IPD_TEST_COMPANY_ID, returnedCompanyId: IPD_TEST_COMPANY_ID, returnedExchange: 'NSE',
          value: 1180.65, currency: 'INR', asOf: '2026-11-20T05:59:00.000Z',
          receivedAt: '2026-11-20T06:00:00.000Z', evaluatedAt: '2026-11-20T06:00:00.000Z',
          outcome: 'CURRENT', qualityState: 'GOOD', freshness: 'SNAPSHOT', freshnessVerdict: 'GOOD',
          providerSecurityId: `ISIN:${isin}:${series}`, providerSymbol: listing.symbol,
          freshnessStatus: {
            asOf: '2026-11-20T05:59:00.000Z', evaluatedAt: '2026-11-20T06:00:00.000Z',
            verdict: 'GOOD', eligibleForUse: true, timestampEvidence: 'VALID', ageSeconds: 60, thresholdSeconds: 900,
            calendarMode: 'SESSION_CALENDAR_CONFIGURED', calendarAssessment: 'COVERED', sessionState: 'OPEN',
            calendarVersion: 'w33-real-ipd-http-v1', calendarDigest: expectedDigest,
            sessionCalendarDigest: expectedDigest, sessionCalendarId: 'w33-real-ipd-http-calendar',
            sessionCalendarReviewedBy: 'offline IPD server integration test',
            sessionCalendarSource: 'synthetic fixture; no live market data',
            sessionOpenAt: '2026-11-20T03:45:00.000Z', sessionCloseAt: '2026-11-20T10:30:00.000Z',
          },
          corporateActionCoverage: {
            issuerId: M1_ISSUER_ID, securityId: M1_SECURITY_ID,
            status: 'COMPLETE', coveredFrom: '1900-01-01', coveredThrough: '2026-11-20',
          },
          eligibility: { eligible: true, refusal: null },
        });
        expect(result.summary.artifact?.inputDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
        expect(saved.payload).toContain(expectedDigest);
        expect(saved.payload).toContain('synthetic fixture; no live market data');
      } finally {
        opened.close();
      }
    } finally {
      await ipd.close();
    }
  });

  it('requires an explicit listing, stores quote evidence in a new version, and leaves the old version verbatim', async () => {
    addSyntheticCoverageAttestation();
    const loaded = loadIdentitySourcesFromDir(env.identityDir);
    expect(loaded.available).toBe(true);
    if (!loaded.available) return;
    const listing = loaded.sources.listingMap.entries.find((entry) => entry.issuerId === M1_ISSUER_ID)!;
    expect(listing).toBeDefined();
    const exchange = listing.exchange as 'NSE' | 'BSE';
    const quoteDatasetDir = datasetWithoutCorporateActions();
    const sessionEnv = syntheticCalendarEnv();
    const dbPath = `${env.root}/w33-quote-assessments.db`;
    const args = [
      '--issuer', M1_ISSUER_ID, '--data-dir', quoteDatasetDir, '--identity-dir', env.identityDir,
      '--db', dbPath, '--owner-carrier', env.carrierPath, '--generated-at', '2026-11-06T09:56:00.000Z',
      '--quote-valuation', '--listing-id', listing.listingId, '--exchange', exchange,
    ];
    const first = await runCli(args, {
      env: sessionEnv,
      priceContext: priceContext('2026-11-06T09:55:00.000Z', 1180.65),
    });
    expect(first.exitCode, JSON.stringify(first.summary.failure)).toBe(0);
    expect(first.summary.steps.find((step) => step.step === 'quote')?.status).toBe('OK');
    expect(first.summary.artifact).toMatchObject({ outcome: 'CREATED', artifactVersion: 1, wrote: true });

    const opened = serviceAt(dbPath);
    const firstReportId = first.summary.artifact!.reportId!;
    const firstRead = opened.service.readVersionWithPayload(`co:${M1_ISSUER_ID}`, firstReportId, ASSESSMENT_REPORT_TYPE);
    const firstPayload = JSON.parse(firstRead.payload) as {
      valuation: { runLabel: string; marginOfSafety: { price: { value: number }; priceBasis: string; quoteEvidence: { asOf: string; value: number; listingId: string; corporateActionCoverage: { coveredFrom: string; requiredFrom: string }; eligibility: { eligible: boolean } } } };
    };
    expect(firstPayload.valuation.runLabel).toBe('PERSONAL_QUOTE_BACKED_NON_PRODUCTION');
    const financialStart = readDataset(quoteDatasetDir).content.periods
      .filter((period) => period.issuerId === M1_ISSUER_ID)
      .map((period) => period.period.periodEnd)
      .sort()[0]!;
    expect(firstPayload.valuation.marginOfSafety.quoteEvidence.corporateActionCoverage.requiredFrom).toBe(financialStart);
    // This fixture models a legacy IPD daemon response without a content digest. Matching
    // version labels alone must not bind IRR's separately loaded calendar to IPD's in-memory
    // snapshot, so that response remains withheld even though the local file has a session.
    expect(firstPayload.valuation.marginOfSafety).toMatchObject({
      price: { value: null }, priceBasis: 'PERSONAL_W29_QUOTE', refusal: 'QUOTE_SESSION_NOT_OPEN_OR_COVERED',
      quoteEvidence: {
        asOf: '2026-11-06T09:55:00.000Z', value: 1180.65, listingId: listing.listingId,
        freshnessStatus: {
          calendarMode: 'SESSION_CALENDAR_CONFIGURED', calendarAssessment: 'COVERED',
          sessionState: 'OPEN', calendarVersion: 'synthetic-session-calendar-v1',
          calendarDigest: null, sessionCalendarDigest: null,
          sessionOpenAt: null, sessionCloseAt: null,
          sessionCalendarId: null, sessionCalendarReviewedBy: null, sessionCalendarSource: null,
        },
        corporateActionCoverage: {
          issuerId: M1_ISSUER_ID, securityId: loaded.sources.roster.securities.find((security) => security.issuerId === M1_ISSUER_ID)!.securityId,
          status: 'COMPLETE', sourceRef: 'synthetic-m1-corporate-action-coverage',
        },
        eligibility: { eligible: false, refusal: 'QUOTE_SESSION_NOT_OPEN_OR_COVERED' },
      },
    });

    const secondArgs = [...args];
    secondArgs[secondArgs.indexOf('--generated-at') + 1] = '2026-11-06T09:57:00.000Z';
    const second = await runCli(secondArgs, {
      env: sessionEnv,
      priceContext: priceContext('2026-11-06T09:56:00.000Z', 1181.25),
    });
    expect(second.exitCode).toBe(0);
    expect(second.summary.artifact).toMatchObject({ outcome: 'APPENDED', artifactVersion: 2, wrote: true });
    expect(second.summary.artifact?.inputDigest).not.toBe(first.summary.artifact?.inputDigest);

    const rereadOld = opened.service.readVersionWithPayload(`co:${M1_ISSUER_ID}`, firstReportId, ASSESSMENT_REPORT_TYPE);
    expect(rereadOld.payload).toBe(firstRead.payload);
    expect(JSON.parse(rereadOld.payload).valuation.marginOfSafety.quoteEvidence.asOf).toBe('2026-11-06T09:55:00.000Z');

    const afterCloseArgs = [...args];
    afterCloseArgs[afterCloseArgs.indexOf('--generated-at') + 1] = '2026-11-06T10:01:00.000Z';
    const afterClose = await runCli(afterCloseArgs, {
      env: sessionEnv,
      priceContext: priceContext('2026-11-06T09:55:00.000Z', 1182),
    });
    expect(afterClose.exitCode).toBe(0);
    expect(afterClose.summary.artifact).toMatchObject({ outcome: 'APPENDED', artifactVersion: 3, wrote: true });
    const afterClosePayload = JSON.parse(opened.service.readVersionWithPayload(
      `co:${M1_ISSUER_ID}`, afterClose.summary.artifact!.reportId!, ASSESSMENT_REPORT_TYPE,
    ).payload);
    expect(afterClosePayload.valuation.marginOfSafety).toMatchObject({
      price: { value: null }, refusal: 'QUOTE_SESSION_NOT_OPEN_OR_COVERED',
      quoteEvidence: { freshnessStatus: { calendarDigest: null, sessionCloseAt: null }, eligibility: { eligible: false, refusal: 'QUOTE_SESSION_NOT_OPEN_OR_COVERED' } },
    });

    const chain = opened.service.readChain(`co:${M1_ISSUER_ID}`, ASSESSMENT_REPORT_TYPE);
    expect(chain.versionCount).toBe(3);
    opened.close();
  });
});
