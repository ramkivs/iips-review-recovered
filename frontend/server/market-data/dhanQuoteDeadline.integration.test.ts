// @vitest-environment node
/** Offline integration of IRR's client and IPD's loopback server with synthetic delayed egress. */
import type { AddressInfo } from 'node:net';
import { describe, it, expect } from 'vitest';
import { DhanApiClient, DhanInstrumentRegistry, DhanMarketDataService, createMarketDataHttpServer } from 'iips-production-market-data/dhan-server';
import { getGovernedBroadSecurityMaster } from 'iips-production-market-data/portfolio-ui';
import { createIpdMarketDataTransportClient } from './dhanMarketDataTransport';


describe('IRR to IPD quote deadline', () => {
  it('sends the deadline and does not start queued vendor egress after caller timeout', async () => {
    let sends = 0;
    let queued = 0;
    // A synthetic cancellable queue models the scheduler's wait without vendor egress.
    const transport = { tracksRequestStart: true, send: (request: { signal?: AbortSignal; onRequestStart?: () => void }) => new Promise<{ status: number; bodyText: string }>((resolve, reject) => {
      queued++;
      const timer = setTimeout(() => { request.onRequestStart?.(); sends++; resolve({ status: 200, bodyText: '{}' }); }, 1100);
      const abort = () => { clearTimeout(timer); reject(new Error('synthetic cancellation')); };
      request.signal?.addEventListener('abort', abort, { once: true });
    }) };
    const registry = new DhanInstrumentRegistry();
    registry.register({ companyId: 'EQ_INFY_IN', isin: 'INE009A01021', securityId: 'ISIN:INE009A01021:EQ', exchange: 'NSE',
      exchangeSegment: 'NSE_EQ', symbol: 'INFY', dhanSecurityId: '1594', mappingProvenance: 'SYNTHETIC_PRE_ACCESS_FIXTURE', instrumentType: 'EQUITY', active: true });
    const api = new DhanApiClient({
      config: { providerId: 'DHAN_PROVIDER', baseUrl: 'https://api.dhan.co/v2', timeoutMs: 5000, readiness: 'PRE_ACCESS_CREDENTIALS_UNAVAILABLE' } as never,
      credentialResolver: { resolve: async () => ({ accessToken: 'synthetic', clientId: 'synthetic' }) } as never,
      transport,
    });
    const service = new DhanMarketDataService({ client: api, securityMaster: getGovernedBroadSecurityMaster(), instrumentRegistry: registry });
    service.start();
    let calls = 0;
    const original = service.getQuote.bind(service);
    service.getQuote = (...args) => { calls++; return original(...args); };
    const server = createMarketDataHttpServer({ service, token: 'synthetic-transport-token', env: {} });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    let header: string | null = null;
    const client = createIpdMarketDataTransportClient({ baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, token: 'synthetic-transport-token', timeoutMs: 250, configured: true }, {
      fetchImpl: async (url, init) => { header = new Headers(init?.headers).get('x-ipd-deadline-ms'); return fetch(url, init); },
    });
    try {
      const before = Date.now();
      const result = await client.getQuote({ companyId: 'EQ_INFY_IN', exchangeSegment: 'NSE_EQ', securityIdentity: {
        securityId: 'ISIN:INE009A01021:EQ', isin: 'INE009A01021', series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE',
      } });
      expect(calls).toBe(1);
      expect(header).toMatch(/^\d+$/);
      expect(Number(header)).toBeGreaterThanOrEqual(before + 250);
      expect(Number(header)).toBeLessThanOrEqual(Date.now() + 250);
      expect(result.ok).toBe(false);
      expect(queued).toBe(1);
      await new Promise(resolve => setTimeout(resolve, 1300));
      expect(sends).toBe(0);
    } finally {
      service.stop(); server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
  }, 10000);
});
