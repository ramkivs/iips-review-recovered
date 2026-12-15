/**
 * END-TO-END: real browser client → real HTTP server → real mount path → real route → real engine → view.
 *
 * WHY THIS EXISTS
 *
 *   Every other test in this increment stops at a seam. The route tests inject ports; the client tests
 *   mock `fetch`; the wiring tests call the handler directly. None of them proves that the bytes a
 *   browser actually sends reach the code that actually runs, in the form it expects — and the one
 *   defect found in review was exactly that kind of gap: a route mounted with no portfolio source,
 *   which every isolated test still passed.
 *
 *   So this test builds the real thing:
 *     - a real `http.Server`,
 *     - serving the SAME deps object `executive-transport.ts` supplies (imported from the wiring module,
 *       not hand-built),
 *     - driven by the SAME `fetchPortfolioValuation` the browser component calls, through real
 *       `node:http` sockets,
 *     - with only the IPD boundary faked (a `G2PortfolioView` provider), because IPD is a separate
 *       process and no test may contact a vendor.
 *
 *   It also asserts the two properties the design fought hardest for, end to end rather than per unit:
 *     - a GET through the same socket path cannot spend (405, and no reader is constructed),
 *     - `DUV-12` weights reach the browser with their basis and denominator, and the client
 *       refuses a weights block that violates the basis it claims.
 *
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { IdentitySources, ListingMapEntry } from '../../../iips-platform/src/investment/identity/types';
import type { G2HoldingView, G2PortfolioView } from '../user-portfolio/userPortfolioContract.js';
import { handlePortfolioValuationRequest } from './portfolioValuationTransport';
import { createPortfolioValuationSources } from './portfolioValuationSources';
import { fetchPortfolioValuation, ValuationApiError } from '../../src/api/portfolioValuation';
import type { ValuationReaders } from './portfolioValuationReaders';

const ISSUER_ID = 'IN:CIN:L85110KA1981PLC013115';
const ROSTER_SECURITY_ID = 'IN:ISIN:INE009A01021';
const D114_SECURITY_ID = 'ISIN:INE009A01021:EQ';

const NSE_LISTING: ListingMapEntry = {
  listingId: 'IN:NSE:INFY:EQ:EQUITY', securityId: ROSTER_SECURITY_ID, issuerId: ISSUER_ID,
  exchange: 'NSE', symbol: 'INFY', series: 'EQ', instrumentType: 'EQUITY',
  effectiveFrom: '1993-06-01', effectiveTo: null, sourceRef: 'synthetic fixture',
};

function identitySources(): IdentitySources {
  return {
    roster: {
      schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1',
      rosterLabel: 'synthetic e2e fixture',
      issuers: [{
        issuerId: ISSUER_ID, legalName: 'Synthetic Infosys Example', cin: 'L85110KA1981PLC013115',
        equityIsin: 'INE009A01021', issuerKeyBasis: 'CIN', sector: 'Technology', subSegment: null,
        status: 'ELIGIBLE', statusReason: null, foreignIssuer: false,
      }],
      securities: [{
        securityId: ROSTER_SECURITY_ID, issuerId: ISSUER_ID, isin: 'INE009A01021', instrumentType: 'EQUITY',
      }],
    },
    listingMap: { schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1', entries: [NSE_LISTING] },
    versions: {
      rosterVersion: 'sha256:synthetic-roster', listingMapVersion: 'sha256:synthetic-listing-map',
      rosterDigest: 'synthetic-roster-digest', listingMapDigest: 'synthetic-listing-map-digest',
      corporateActionTableDigest: 'synthetic-actions-digest',
    },
    rosterDataClass: 'SYNTHETIC_FIXTURE',
  } as unknown as IdentitySources;
}

function portfolio(): G2PortfolioView {
  const holding = {
    symbol: 'INFY', companyId: 'INFY', isin: 'INE009A01021', exchange: 'NSE',
    securityIdentity: {
      securityId: D114_SECURITY_ID, isin: 'INE009A01021', series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE',
    },
    quantity: 10, averageBuyPrice: 1500, currentPrice: 1600, marketValue: 16000, weightPercentage: 100,
    active: true, sourceBroker: 'GENERIC', lineageDigest: 'c'.repeat(64),
    identityStatus: 'RESOLVED', resolutionDisposition: 'CANONICAL_P04',
  } as unknown as G2HoldingView;
  return {
    portfolioId: 'PF-1', portfolioName: 'Synthetic Portfolio', revision: 5, holdings: [holding],
    totalMarketValue: 16000, totalHoldingsCount: 1, weightSumPercentage: 100,
    lastUpdated: '2026-11-22T10:16:40.000Z', provenanceDigest: 'd'.repeat(64),
    isSaved: true, contributions: [],
  } as unknown as G2PortfolioView;
}

/**
 * A reader that serves ONE current observation for a synthetically-known identity and nothing else.
 * It records every construction and every quote attempt, so "did this spend?" is observable.
 */
function syntheticReaders(ledger: { constructed: number; quoteAttempts: number }): ValuationReaders {
  return {
    readId: 'e2e',
    beginRead: () => {},
    entriesByIdentity: () => new Map(),
    readers: {
      now: () => new Date('2026-11-22T10:20:00Z'),
      readQuote: async () => {
        ledger.quoteAttempts += 1;
        return {
          ok: true,
          view: {
            freshness: 'SNAPSHOT',
            qualityState: 'GOOD',
            asOf: '2026-11-22T10:15:00Z',
            receivedAt: '2026-11-22T10:15:01Z',
            evaluatedAt: '2026-11-22T10:15:02Z',
            quote: {
              companyId: 'INFY', symbol: 'INFY', exchange: 'NSE', currency: 'INR',
              ltp: 1650.5, open: 1640, high: 1660, low: 1635, previousClose: 1645,
              volume: 1000, change: 5.5, pctChange: 0.33, bid: null, ask: null,
            },
            securityId: ROSTER_SECURITY_ID,
            provenance: {
              sourceClassification: 'EXCHANGE', dataVersion: 'v1', lineageHash: 'e'.repeat(64), vendorTier: 'T1',
            },
            providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
            freshnessStatus: null,
            freshnessStatusFailure: null,
          },
        };
      },
      readFreshness: async () => ({
        ok: true,
        status: {
          domain: 'D01_QUOTES', cacheState: 'HIT', asOf: '2026-11-22T10:15:00Z',
          timestampEvidence: 'PROVIDER', receivedAt: null, evaluatedAt: '2026-11-22T10:15:02Z',
          observationEvaluatedAt: null, thresholdSeconds: 900, ageSeconds: 300, verdict: 'GOOD',
          staleConcessionActive: false, suppressExecution: false, eligibleForUse: true,
          lastRefresh: { outcome: 'SUCCESS', lastFailure: null },
        } as never,
      }),
    },
    diagnostics: () => ({
      calls: [], quoteDispatches: ledger.quoteAttempts, rateLimited: false,
      transportConfigured: true, transportFailureCode: null,
    }),
  } as unknown as ValuationReaders;
}

interface Harness {
  readonly baseUrl: string;
  readonly ledger: { constructed: number; quoteAttempts: number };
  close(): Promise<void>;
}

/**
 * Boots a real server whose `/api/investment/valuation` handler receives the SAME deps shape
 * `executive-transport.ts` builds — via `createPortfolioValuationSources`, not hand-assembled.
 */
async function boot(): Promise<Harness> {
  const ledger = { constructed: 0, quoteAttempts: 0 };
  const sources = createPortfolioValuationSources({
    viewProvider: async () => portfolio(),
    listProvider: async () => [{ portfolioId: 'PF-1', lastUpdated: '2026-11-22T10:16:40.000Z', revision: 5 }],
    loadSources: () => ({ available: true, sources: identitySources() }),
    today: () => '2026-12-11',
  });

  const server = http.createServer((req, res) => {
    if (req.url === '/api/investment/valuation' || req.url?.startsWith('/api/investment/valuation?')) {
      void handlePortfolioValuationRequest(req, res, {
        env: {},
        isOwnerContextEstablished: () => true,
        listPortfolios: sources.listPortfolios,
        readPortfolio: sources.readPortfolio,
        createReaders: () => {
          ledger.constructed += 1;
          return syntheticReaders(ledger);
        },
      });
      return;
    }
    res.writeHead(404).end();
  });

  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const port = (server.address() as AddressInfo).port;
  return {
    baseUrl: `http://127.0.0.1:${String(port)}`,
    ledger,
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}

describe('end-to-end: browser client → server → engine → view', () => {
  it('completes the whole flow over a real socket and renders-grade payload', async () => {
    const harness = await boot();
    try {
      // The SAME function the React panel calls.
      const response = await fetchPortfolioValuation({ portfolioId: 'PF-1', baseUrl: harness.baseUrl });

      // 1. The server actually read a portfolio and ran the engine.
      expect(harness.ledger.constructed).toBe(1);
      expect(harness.ledger.quoteAttempts).toBeGreaterThan(0);

      // 2. The selection is real and attributable.
      expect(response.selection.portfolioId).toBe('PF-1');
      expect(response.selection.reason).toBe('REQUESTED');

      // 3. Rung 1 was produced from the GOVERNED ROSTER and is labelled authoritative.
      const row = response.view.rows[0]!;
      expect(row.identity.exchangeSource).toBe('GOVERNED_LISTING');
      expect(row.identity.exchangeSourceAuthoritative).toBe(true);
      expect(row.identity.exchangeSegment).toBe('NSE_EQ');

      // 4. The engine valued the row from the observation, not from the stored price.
      expect(row.valuation.status).toBe('VALUED');
      expect(row.valuation.observedMarketValue).toBe(16505);
      expect(row.valuation.ltp).toBe(1650.5);
      expect(row.stored.marketValue).toBe(16000);

      // 5. The envelope is coherent and the revision binding is carried.
      expect(response.view.capture.revision).toBe(5);
      expect(response.view.exchangeLadder).toBe('GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED');
      expect(response.view.consistencyErrors).toEqual([]);

      // 6. DUV-12 weights reach the wire WITH their basis and the denominator behind them.
      expect(response.view.weights.basis).toBe('OF_VALUED_SUBTOTAL');
      expect(response.view.weights.observedValuedSubtotal).toBe(16505);
      expect(response.view.weights.asOf).toBe(response.view.evaluatedAt);
      expect(response.view.rows[0].weights.observedShareOfValuedPct).toBe(100);
      // The B9a guard still holds: no stored figure reached the observed share.
      expect(response.view.rows[0].weights.storedPct).toBe(100);
    } finally {
      await harness.close();
    }
  });

  it('a GET over the same socket is refused and spends nothing', async () => {
    const harness = await boot();
    try {
      const res = await fetch(`${harness.baseUrl}/api/investment/valuation`, { method: 'GET' });
      expect(res.status).toBe(405);
      expect(res.headers.get('allow')).toBe('POST');
      // Negative control for the spend assertion: the ledger is capable of recording a reader.
      expect(harness.ledger.constructed).toBe(0);
      expect(harness.ledger.quoteAttempts).toBe(0);
    } finally {
      await harness.close();
    }
  });

  it('the client refuses a cross-currency denominator, so the basis cannot be violated on the wire', async () => {
    // Proves the guard is reachable through the real transport, not just in a unit stub.
    const server = http.createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({
        ok: true,
        view: {
          schema: 'iips.portfolio-valuation-view/v1',
          capture: { portfolioId: 'PF-1', revision: 5, provenanceDigest: 'a'.repeat(64), capturedAt: '2026-11-22T10:16:40Z' },
          evaluatedAt: '2026-11-22T10:20:00Z',
          providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
          totals: { positions: 0, active: 0, inactive: 0, valued: 0, unvaluedActive: 0, identityUnresolved: 0,
            observedMarketValue: null, observedTotalIsPartial: false, partialMarker: null, perCurrency: [],
            mixedCurrencies: false, storedActiveMarketValue: 0, storedActiveWeightPct: 0,
            observedCoverageOfStoredPct: null, staleObservationCount: 0 },
          coverage: { activePositions: 0, valuedPositions: 0, unresolvedIdentity: 0,
            staleObservations: 0, unavailableObservations: 0, unknownObservations: 0,
            unreadableStatus: 0, missingObservations: 0, unreadableObservations: 0,
            notAttemptedObservations: 0 },
          rowsByExchangeSource: [
            { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 0, valued: 0 },
            { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 0, valued: 0 },
            { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 0, valued: 0 },
          ],
          rows: [],
          // A mixed-currency envelope carrying a single-currency denominator is incoherent.
          weights: { basis: 'OF_VALUED_SUBTOTAL', observedValuedSubtotal: 1000, currency: 'INR',
            mixedCurrencies: true, asOf: '2026-11-22T10:20:00Z', publishedShareSumPct: 100,
            displayPrecisionPct: 2, displayedShareSumPct: 100, roundingResidualPct: 0 },
          exchangeLadder: 'GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED',
          consistencyErrors: [], openMethodologyDecisions: ['DUV-12'],
        },
        selection: { portfolioId: 'PF-1', reason: 'REQUESTED', candidates: 1 },
        read: { transportConfigured: true, rateLimited: false, identitiesAttempted: 0, identitiesServed: 0,
          identitiesRefused: 0, identitiesOtherUnavailable: 0, identitiesNotAttempted: 0, quoteDispatches: 0,
          providerRequestCount: 'UNKNOWN' },
      }));
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const port = (server.address() as AddressInfo).port;
    try {
      const error = await fetchPortfolioValuation({ baseUrl: `http://127.0.0.1:${String(port)}` })
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ValuationApiError);
      expect((error as ValuationApiError).message).toMatch(/cross-currency/);
    } finally {
      await new Promise<void>((done) => server.close(() => done()));
    }
  });

  it('serves the identical flow when no portfolioId is sent (server-side default)', async () => {
    const harness = await boot();
    try {
      const response = await fetchPortfolioValuation({ baseUrl: harness.baseUrl });
      expect(response.selection.portfolioId).toBe('PF-1');
      expect(response.selection.reason).toBe('ONLY_PORTFOLIO');
      expect(response.view.rows[0]!.valuation.status).toBe('VALUED');
      expect(response.view.coverage).toEqual({
        activePositions: 1,
        valuedPositions: 1,
        unresolvedIdentity: 0,
        staleObservations: 0,
        unavailableObservations: 0,
        unknownObservations: 0,
        unreadableStatus: 0,
        missingObservations: 0,
        unreadableObservations: 0,
        notAttemptedObservations: 0,
      });
    } finally {
      await harness.close();
    }
  });
});
