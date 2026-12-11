import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import type { IdentitySources, ListingMapEntry } from '../../../iips-platform/src/investment/identity/types';
import {
  SYNTHETIC_AS_OF,
  syntheticFreshnessStatus,
  syntheticQuoteEnvelope,
} from '../market-data/dhanSyntheticFixtures';
import { handleCompanyPriceContextRequest } from './companyPriceContext';

const ISSUER_ID = 'IN:CIN:L85110KA1981PLC013115';
const SECURITY_ID = 'IN:ISIN:INE009A01021';
const NSE_LISTING: ListingMapEntry = {
  listingId: 'IN:NSE:INFY:EQ:EQUITY', securityId: SECURITY_ID, issuerId: ISSUER_ID,
  exchange: 'NSE', symbol: 'INFY', series: 'EQ', instrumentType: 'EQUITY',
  effectiveFrom: '1993-06-01', effectiveTo: null, sourceRef: 'synthetic fixture',
};
const BSE_LISTING: ListingMapEntry = {
  listingId: 'IN:BSE:500209:EQ:EQUITY', securityId: SECURITY_ID, issuerId: ISSUER_ID,
  exchange: 'BSE', symbol: '500209', series: 'EQ', instrumentType: 'EQUITY',
  effectiveFrom: '1993-06-01', effectiveTo: null, sourceRef: 'synthetic fixture',
};
const OTHER_ISSUER_LISTING: ListingMapEntry = {
  ...NSE_LISTING,
  listingId: 'IN:NSE:OTHER:EQ:EQUITY', issuerId: 'IN:CIN:L65110KA1981PLC013116',
  securityId: 'IN:ISIN:INE002A01018', symbol: 'OTHER',
};

function identitySources(entries: readonly ListingMapEntry[] = [NSE_LISTING, BSE_LISTING]): IdentitySources {
  const otherListings = entries.filter((entry) => entry.issuerId !== ISSUER_ID);
  const otherIssuerIds = [...new Set(otherListings.map((entry) => entry.issuerId))];
  const otherSecurityIds = [...new Set(otherListings.map((entry) => entry.securityId))];
  return {
    roster: {
      schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1',
      rosterLabel: 'synthetic W-32 identity fixture',
      issuers: [
        {
          issuerId: ISSUER_ID, legalName: 'Synthetic Infosys Example', cin: 'L85110KA1981PLC013115',
          equityIsin: 'INE009A01021', issuerKeyBasis: 'CIN', sector: 'Technology', subSegment: null,
          status: 'ELIGIBLE', statusReason: null, foreignIssuer: false,
        },
        ...otherIssuerIds.map((issuerId) => ({
          issuerId, legalName: 'Synthetic Other Issuer', cin: 'L65110KA1981PLC013116',
          equityIsin: 'INE002A01018', issuerKeyBasis: 'CIN' as const, sector: 'Technology', subSegment: null,
          status: 'ELIGIBLE' as const, statusReason: null, foreignIssuer: false,
        })),
      ],
      securities: [
        {
          securityId: SECURITY_ID, issuerId: ISSUER_ID, isin: 'INE009A01021', instrumentType: 'EQUITY',
          status: 'ASSESSABLE', statusReason: null,
        },
        ...otherSecurityIds.map((securityId) => ({
          securityId, issuerId: otherListings.find((entry) => entry.securityId === securityId)!.issuerId,
          isin: securityId.split(':')[2]!, instrumentType: 'EQUITY', status: 'ASSESSABLE' as const, statusReason: null,
        })),
      ],
    },
    listingMap: { schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1', entries },
    corporateActionTable: { schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1', actions: [] },
    versions: {
      rosterVersion: 'sha256:synthetic-roster', listingMapVersion: 'sha256:synthetic-listing-map',
      corporateActionTableVersion: 'sha256:synthetic-actions', rosterDigest: 'synthetic-roster-digest',
      listingMapDigest: 'synthetic-listing-map-digest', corporateActionTableDigest: 'synthetic-actions-digest',
    },
    rosterDataClass: 'SYNTHETIC_FIXTURE',
    sourceSummary: { issuerCount: 1 + otherIssuerIds.length, securityCount: 1 + otherSecurityIds.length, listingCount: entries.length, corporateActionCount: 0, corporateActionsEmpty: true },
  };
}

type Scenario = 'CURRENT' | 'STALE' | 'UNAVAILABLE' | 'MALFORMED' | 'SUPPRESSED';

function quoteDeps(scenario: Scenario, observations: { readonly path: string; readonly body: unknown }[]): {
  readonly transport: {
    readonly ok: true;
    readonly config: { readonly baseUrl: string; readonly token: string; readonly timeoutMs: number; readonly configured: true };
  };
  readonly fetchImpl: typeof fetch;
} {
  const token = 'synthetic-server-only-token';
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const body = init?.body === undefined ? null : JSON.parse(String(init.body)) as unknown;
    observations.push({ path: url.pathname, body });
    if (url.pathname.endsWith('/freshness')) {
      return new Response(JSON.stringify(syntheticFreshnessStatus({
        cacheState: scenario === 'STALE' ? 'STALE' : 'CURRENT',
        verdict: scenario === 'STALE' ? 'STALE' : 'GOOD',
        staleConcessionActive: scenario === 'STALE',
      })), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (scenario === 'UNAVAILABLE') {
      return new Response(JSON.stringify({ error: { code: 'PROVIDER_STATUS_FAILURE', message: 'synthetic provider unavailable' } }), { status: 502 });
    }
    if (scenario === 'SUPPRESSED') {
      return new Response(JSON.stringify({ error: { code: 'STALE_DATA_SUPPRESSED', message: 'synthetic stale observation suppressed' } }), { status: 502 });
    }
    if (scenario === 'MALFORMED') {
      return new Response(JSON.stringify({ ok: true, envelope: {}, freshness: 'CURRENT' }), { status: 200 });
    }
    const rawEnvelope = syntheticQuoteEnvelope({
      qualityState: scenario === 'STALE' ? 'STALE' : 'GOOD',
      asOf: scenario === 'STALE' ? '2026-11-06T06:00:00.000Z' : SYNTHETIC_AS_OF,
      companyId: ISSUER_ID,
    });
    const envelope = {
      ...rawEnvelope,
      payload: { ...(rawEnvelope.payload as Record<string, unknown>), symbol: 'INFY' },
    };
    return new Response(JSON.stringify({
      ok: true,
      envelope,
      freshness: scenario === 'STALE' ? 'STALE' : 'CURRENT',
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  return {
    transport: { ok: true, config: { baseUrl: 'http://127.0.0.1:8791', token, timeoutMs: 1000, configured: true } },
    fetchImpl,
  };
}

const servers: Array<ReturnType<typeof createServer>> = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

async function serve(deps: Parameters<typeof handleCompanyPriceContextRequest>[2]) {
  const server = createServer((req, res) => { void handleCompanyPriceContextRequest(req, res, deps); });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return async (path: string) => {
    const response = await fetch(`${url}${path}`);
    return { status: response.status, body: await response.json() as Record<string, any> };
  };
}

describe('W-32 issuer-scoped company price context', () => {
  it('rejects sector references and unresolved issuers without any D01 request', async () => {
    const observations: { path: string; body: unknown }[] = [];
    const call = await serve({
      loadSources: () => ({ available: true, sources: identitySources() }),
      quoteDeps: quoteDeps('CURRENT', observations),
      today: () => '2026-12-11',
    });
    const sector = await call('/api/investment/company/Technology-H1/price-context');
    expect(sector.body.identityState).toBe('UNRESOLVED');
    expect(sector.body.identityCoverage.quoteRequested).toBe(false);
    expect(sector.body.quote).toBeNull();
    expect(observations).toEqual([]);

    const unknown = await call('/api/investment/company/IN%3ACIN%3AL65110KA1981PLC013116/price-context');
    expect(unknown.body.identityState).toBe('UNRESOLVED');
    expect(observations).toEqual([]);
  });

  it('returns ambiguous NSE/BSE choices without a quote, then accepts only the exact selected listing', async () => {
    const observations: { path: string; body: unknown }[] = [];
    const call = await serve({
      loadSources: () => ({ available: true, sources: identitySources() }),
      quoteDeps: quoteDeps('CURRENT', observations),
      today: () => '2026-12-11',
    });
    const ambiguous = await call(`/api/investment/company/${encodeURIComponent(ISSUER_ID)}/price-context`);
    expect(ambiguous.body.identityState).toBe('AMBIGUOUS');
    expect(ambiguous.body.reason).toBe('VENUE_SELECTION_REQUIRED');
    expect(ambiguous.body.listingChoices).toHaveLength(2);
    expect(ambiguous.body.identityCoverage.quoteRequested).toBe(false);
    expect(ambiguous.body.quote).toBeNull();
    expect(observations).toEqual([]);

    const selected = await call(`/api/investment/company/${encodeURIComponent(ISSUER_ID)}/price-context?listingId=${encodeURIComponent(BSE_LISTING.listingId)}&exchange=BSE`);
    expect(selected.body.identityState).toBe('RESOLVED');
    expect(selected.body.selectedListing.exchange).toBe('BSE');
    expect(selected.body.observationIdentityMatch).toBe('MISMATCHED');
    expect(selected.body.quote.value).toBeNull();
    expect(selected.body.quote.unavailable.code).toBe('OBSERVATION_IDENTITY_MISMATCH');
    expect(selected.body.quoteCoverage).toMatchObject({ providerPricedCount: 1, displayedPriceCount: 0 });
    expect(observations.filter((entry) => entry.path.endsWith('/quotes'))).toHaveLength(1);
    expect(observations.find((entry) => entry.path.endsWith('/quotes'))?.body).toMatchObject({
      companyId: ISSUER_ID, securityId: 'ISIN:INE009A01021:EQ', exchangeSegment: 'BSE_EQ',
    });
  });

  it('refuses wrong-venue and cross-issuer listing selections before W-29', async () => {
    const observations: { path: string; body: unknown }[] = [];
    const call = await serve({
      loadSources: () => ({ available: true, sources: identitySources([NSE_LISTING, BSE_LISTING, OTHER_ISSUER_LISTING]) }),
      quoteDeps: quoteDeps('CURRENT', observations),
      today: () => '2026-12-11',
    });
    const wrongVenue = await call(`/api/investment/company/${encodeURIComponent(ISSUER_ID)}/price-context?listingId=${encodeURIComponent(NSE_LISTING.listingId)}&exchange=BSE`);
    expect(wrongVenue.body.identityState).toBe('WRONG_VENUE');
    expect(wrongVenue.body.quote).toBeNull();
    const otherIssuer = await call(`/api/investment/company/${encodeURIComponent(ISSUER_ID)}/price-context?listingId=${encodeURIComponent(OTHER_ISSUER_LISTING.listingId)}&exchange=NSE`);
    expect(otherIssuer.body.identityState).toBe('WRONG_VENUE');
    expect(observations).toEqual([]);
  });

  it('carries observation source, asOf, freshness, exact identity coverage and separate provider qualification', async () => {
    const observations: { path: string; body: unknown }[] = [];
    const call = await serve({
      loadSources: () => ({ available: true, sources: identitySources([NSE_LISTING]) }),
      quoteDeps: quoteDeps('CURRENT', observations),
      today: () => '2026-12-11',
    });
    const result = await call(`/api/investment/company/${encodeURIComponent(ISSUER_ID)}/price-context`);
    expect(result.body.identityState).toBe('RESOLVED');
    expect(result.body.quote.provenance.sourceClassification).toBe('CANONICAL_MARKET_DATA');
    expect(result.body.quote.asOf).toBe(SYNTHETIC_AS_OF);
    expect(result.body.quote.freshness).toBe('SNAPSHOT');
    expect(result.body.identityCoverage).toMatchObject({
      sourceClass: 'SYNTHETIC_FIXTURE', rosterVersion: 'sha256:synthetic-roster',
      listingMapVersion: 'sha256:synthetic-listing-map', candidateListings: 1, quoteRequested: true,
    });
    expect(result.body.quoteCoverage).toMatchObject({ requestedCount: 1, providerPricedCount: 1, displayedPriceCount: 1 });
    expect(result.body.observationIdentityMatch).toBe('MATCHED');
    expect(result.body.providerQualification).toBe('SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED');
    expect(result.body.quote.provenance.sourceClassification).not.toBe(result.body.providerQualification);
    expect(JSON.stringify(result.body)).not.toContain('synthetic-server-only-token');
    expect(JSON.stringify(result.body)).not.toMatch(/traceId|correlationId|actionId/);
  });

  it.each([
    ['STALE', 'STALE', 'STALE'],
    ['UNAVAILABLE', 'UNAVAILABLE', 'PROVIDER_STATUS_FAILURE'],
    ['MALFORMED', 'UNAVAILABLE', 'MALFORMED_RESPONSE'],
    ['SUPPRESSED', 'UNAVAILABLE', 'STALE_DATA_SUPPRESSED'],
  ] as const)('preserves %s as a distinct quote outcome', async (scenario, outcome, code) => {
    const observations: { path: string; body: unknown }[] = [];
    const call = await serve({
      loadSources: () => ({ available: true, sources: identitySources([NSE_LISTING]) }),
      quoteDeps: quoteDeps(scenario, observations),
      today: () => '2026-12-11',
    });
    const result = await call(`/api/investment/company/${encodeURIComponent(ISSUER_ID)}/price-context`);
    expect(result.body.identityState).toBe('RESOLVED');
    expect(result.body.quote.outcome).toBe(outcome);
    expect(result.body.quote.freshness).toBe(scenario === 'STALE' ? 'STALE' : 'UNAVAILABLE');
    if (scenario === 'STALE') {
      expect(result.body.quote.value.ltp).toBe(100.6);
      expect(result.body.quote.asOf).toBe('2026-11-06T06:00:00.000Z');
    } else if (scenario === 'MALFORMED') {
      expect(result.body.quote.unavailable.code).toBe(code);
    } else if (scenario === 'SUPPRESSED') {
      expect(result.body.quote.unavailable.code).toBe(code);
    } else {
      expect(result.body.quote.unavailable.code).toBe(code);
    }
  });

  it('uses no direct IPD route or credential-bearing browser code', () => {
    const api = readFileSync(resolve(process.cwd(), 'src/api/companyPriceContext.ts'), 'utf8');
    const component = readFileSync(resolve(process.cwd(), 'src/features/investment/CompanyPriceContext.tsx'), 'utf8');
    expect(api).toContain('noAuthFetch');
    expect(api).not.toMatch(/Authorization|Bearer|process\.env|127\.0\.0\.1|localhost/);
    expect(component).not.toMatch(/Authorization|Bearer|process\.env|127\.0\.0\.1|localhost/);
  });

  it('is mounted before the broader IID-3 company dispatcher and retains the sector-reference client path', async () => {
    const dispatcher = readFileSync(resolve(process.cwd(), 'server/executive-transport.ts'), 'utf8');
    expect(dispatcher.indexOf('// W-32 — issuer-specific price context')).toBeGreaterThanOrEqual(0);
    expect(dispatcher.indexOf('// W-32 — issuer-specific price context')).toBeLessThan(dispatcher.indexOf('// IID-3 — investment assessment read transport'));
    const route = await import('../../src/api/company');
    expect(route.fetchCompanyData).toBeTypeOf('function');
    expect(route.fetchCompanyData.toString()).toContain('/api/company/');
  });
});
