/**
 * Portfolio valuation source wiring — the two dependencies the U6 route needs.
 *
 * WHAT THESE ESTABLISH
 *   1. The route is no longer inert: supplying the real wiring makes the handler able to read a
 *      portfolio and reach the engine. The "inert" regression is caught by a negative control that
 *      reproduces the pre-wiring dependency set and proves the handler answers 503.
 *   2. Rung 1 (`GOVERNED_LISTING`) is produced from the GOVERNED ROSTER, not from the stored row.
 *      A roster that resolves INFY to an NSE listing yields `NSE_EQ` even when the stored row says
 *      BSE — proving the ladder's authority is singular and that the stored row cannot override it.
 *   3. When rung 1 yields nothing, the stored row supplies rung 2, unchanged and non-authoritative;
 *      when neither exists the row is `UNRESOLVED`. Nothing defaults an exchange.
 *   4. A roster that will not load degrades to rung 2/3 rather than aborting the read.
 *   5. `listPortfolios` narrows to the three fields selection needs, so it cannot become a second
 *      summary source.
 *
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { IdentitySources, ListingMapEntry } from '../../../iips-platform/src/investment/identity/types';
import type { G2HoldingView, G2PortfolioView } from '../user-portfolio/userPortfolioContract.js';

import {
  createPortfolioValuationSources,
  governedSegmentForExchange,
  governedSegmentsFor,
  storedRowSegmentOf,
  toValuationHoldings,
} from './portfolioValuationSources';
import { handlePortfolioValuationRequest } from './portfolioValuationTransport';
import type { ValuationReaders } from './portfolioValuationReaders';

const ISSUER_ID = 'IN:CIN:L85110KA1981PLC013115';
/** Roster security id (`IN:ISIN:<isin>`). */
const SECURITY_ID = 'IN:ISIN:INE009A01021';
/**
 * D114 envelope security id (`ISIN:<isin>:<series>`) — a DIFFERENT vocabulary from the roster's.
 * `validateD114SecurityIdentity` requires exactly this form; supplying the roster form is rejected
 * as SECURITY_IDENTITY_MALFORMED, which is why the fixture states both explicitly.
 */
const D114_SECURITY_ID = 'ISIN:INE009A01021:EQ';

const NSE_LISTING: ListingMapEntry = {
  listingId: 'IN:NSE:INFY:EQ:EQUITY', securityId: SECURITY_ID, issuerId: ISSUER_ID,
  exchange: 'NSE', symbol: 'INFY', series: 'EQ', instrumentType: 'EQUITY',
  effectiveFrom: '1993-06-01', effectiveTo: null, sourceRef: 'synthetic fixture',
};

/**
 * A second, BSE-ONLY security in the same roster. It exists so the governed segment differs BY ROW:
 * a test that hardcoded `NSE_EQ` for every row would pass a single-venue fixture and fail this one.
 */
const BSE_ISSUER_ID = 'IN:CIN:L22220MH1990PLC000099';
const BSE_ROSTER_SECURITY_ID = 'IN:ISIN:INE002A01018';
const BSE_D114_SECURITY_ID = 'ISIN:INE002A01018:EQ';
const BSE_LISTING: ListingMapEntry = {
  listingId: 'IN:BSE:500209:EQ:EQUITY', securityId: BSE_ROSTER_SECURITY_ID, issuerId: BSE_ISSUER_ID,
  exchange: 'BSE', symbol: '500209', series: 'EQ', instrumentType: 'EQUITY',
  effectiveFrom: '1993-06-01', effectiveTo: null, sourceRef: 'synthetic fixture',
};

/** A minimal roster that resolves INFY (by ISIN) to the NSE listing above. */
function identitySources(): IdentitySources {
  return {
    roster: {
      schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1',
      rosterLabel: 'synthetic valuation-wiring fixture',
      issuers: [{
        issuerId: ISSUER_ID, legalName: 'Synthetic Infosys Example', cin: 'L85110KA1981PLC013115',
        equityIsin: 'INE009A01021', issuerKeyBasis: 'CIN', sector: 'Technology', subSegment: null,
        status: 'ELIGIBLE', statusReason: null, foreignIssuer: false,
      }, {
        issuerId: BSE_ISSUER_ID, legalName: 'Synthetic BSE-Only Example', cin: 'L22220MH1990PLC000099',
        equityIsin: 'INE002A01018', issuerKeyBasis: 'CIN', sector: 'Technology', subSegment: null,
        status: 'ELIGIBLE', statusReason: null, foreignIssuer: false,
      }],
      securities: [{
        securityId: SECURITY_ID, issuerId: ISSUER_ID, isin: 'INE009A01021',
        instrumentType: 'EQUITY',
      }, {
        securityId: BSE_ROSTER_SECURITY_ID, issuerId: BSE_ISSUER_ID, isin: 'INE002A01018',
        instrumentType: 'EQUITY',
      }],
    },
    // The resolver reads listings from `listingMap.entries`, NOT from `roster.listings`.
    listingMap: { schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1', entries: [NSE_LISTING, BSE_LISTING] },
    versions: {
      rosterVersion: 'sha256:synthetic-roster',
      listingMapVersion: 'sha256:synthetic-listing-map',
      rosterDigest: 'synthetic-roster-digest',
      listingMapDigest: 'synthetic-listing-map-digest',
      corporateActionTableDigest: 'synthetic-actions-digest',
    },
    rosterDataClass: 'SYNTHETIC_FIXTURE',
  } as unknown as IdentitySources;
}

function holding(overrides: Partial<G2HoldingView> = {}): G2HoldingView {
  return {
    symbol: 'INFY',
    companyId: 'INFY',
    isin: 'INE009A01021',
    exchange: 'NSE',
    securityIdentity: {
      securityId: D114_SECURITY_ID,
      isin: 'INE009A01021',
      series: 'EQ',
      isinAuthority: 'NON_AUTHORITATIVE',
    },
    quantity: 10,
    averageBuyPrice: 1500,
    currentPrice: 1600,
    marketValue: 16000,
    weightPercentage: 100,
    active: true,
    sourceBroker: 'GENERIC',
    lineageDigest: 'c'.repeat(64),
    identityStatus: 'RESOLVED',
    resolutionDisposition: 'CANONICAL_P04',
    ...overrides,
  } as G2HoldingView;
}

function portfolio(holdings: readonly G2HoldingView[]): G2PortfolioView {
  return {
    portfolioId: 'PF-1',
    portfolioName: 'Synthetic Portfolio',
    revision: 5,
    holdings: [...holdings],
    totalMarketValue: 16000,
    totalHoldingsCount: holdings.length,
    weightSumPercentage: 100,
    lastUpdated: '2026-11-22T10:16:40.000Z',
    provenanceDigest: 'd'.repeat(64),
    isSaved: true,
    contributions: [],
  } as unknown as G2PortfolioView;
}

/** Readers that never touch the network. */
function readers(): ValuationReaders {
  return {
    readId: 'wiring-test',
    beginRead: () => {},
    entriesByIdentity: () => new Map(),
    readers: {
      now: () => new Date('2026-11-22T10:20:00Z'),
      readQuote: async () => ({ ok: false, code: 'TRANSPORT_ERROR', message: 'synthetic', identityFailure: false }),
      readFreshness: async () => ({ ok: false, code: 'TRANSPORT_ERROR', message: 'synthetic' }),
    },
    diagnostics: () => ({
      calls: [], quoteDispatches: 0, rateLimited: false,
      transportConfigured: true, transportFailureCode: null,
    }),
  } as unknown as ValuationReaders;
}

describe('governed segment mapping — never a default', () => {
  it('maps only the two addressable venues and returns null otherwise', () => {
    expect(governedSegmentForExchange('NSE')).toBe('NSE_EQ');
    expect(governedSegmentForExchange('BSE')).toBe('BSE_EQ');
    // A third venue is not coerced onto NSE; the row must fall to rung 3.
    expect(governedSegmentForExchange('MCX')).toBeNull();
    expect(governedSegmentForExchange(undefined)).toBeNull();
  });

  it('maps a stored row exchange independently of the governed mapping', () => {
    expect(storedRowSegmentOf(holding({ exchange: 'NSE' }))).toBe('NSE_EQ');
    expect(storedRowSegmentOf(holding({ exchange: 'BSE' }))).toBe('BSE_EQ');
    expect(storedRowSegmentOf(holding({ exchange: undefined }))).toBeNull();
  });
});

describe('rung 1 comes from the governed roster', () => {
  it('produces a governed segment from the roster listing, not from the stored row', () => {
    const segments = governedSegmentsFor('PF-1', [holding()], () => ({
      available: true, sources: identitySources(),
    }), () => '2026-12-11');
    // Derived from `listingId` → `listingParts().exchange`, i.e. the governed roster.
    expect(segments.get(0)).toBe('NSE_EQ');
  });

  it('gives each row the segment of ITS OWN governed venue', () => {
    // Two securities, two venues, one portfolio. A hardcoded or single-venue default cannot pass this.
    const bseHolding = holding({
      symbol: '500209', companyId: '500209', isin: 'INE002A01018', exchange: 'BSE',
      securityIdentity: {
        securityId: BSE_D114_SECURITY_ID, isin: 'INE002A01018', series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE',
      },
    });
    const segments = governedSegmentsFor('PF-1', [holding(), bseHolding], () => ({
      available: true, sources: identitySources(),
    }), () => '2026-12-11');
    expect(segments.get(0)).toBe('NSE_EQ');
    expect(segments.get(1)).toBe('BSE_EQ');
  });

  it('does NOT hand a BSE row an NSE segment when the roster only knows the NSE listing', () => {
    // The resolver narrows by the observation's own venue. With an NSE-only roster and a BSE row it
    // fails closed (AMBIGUOUS_LISTING) rather than pinning the row to the wrong venue. The
    // consequence here is what matters: rung 1 yields nothing, so the ladder falls to rung 2 and the
    // row is labelled non-authoritative. A governed segment is never borrowed across venues.
    const segments = governedSegmentsFor('PF-1', [holding({ exchange: 'BSE' })], () => ({
      available: true, sources: identitySources(),
    }), () => '2026-12-11');
    expect(segments.has(0)).toBe(false);
  });

  it('yields no governed segment when the roster will not load', () => {
    const segments = governedSegmentsFor('PF-1', [holding()], () => ({
      available: false, issues: [],
    }), () => '2026-12-11');
    // Degrades, never aborts, never defaults.
    expect(segments.size).toBe(0);
  });

  it('yields no governed segment when the loader throws', () => {
    const segments = governedSegmentsFor('PF-1', [holding()], () => {
      throw new Error('roster unreadable');
    }, () => '2026-12-11');
    expect(segments.size).toBe(0);
  });

  it('leaves an unresolvable holding without rung 1', () => {
    const segments = governedSegmentsFor('PF-1', [holding({ isin: 'INE999Z01010', securityIdentity: null })], () => ({
      available: true, sources: identitySources(),
    }), () => '2026-12-11');
    expect(segments.has(0)).toBe(false);
  });
});

describe('holding projection', () => {
  it('states both exchange facts separately and copies stored values verbatim', () => {
    const view = portfolio([holding({ exchange: 'BSE' })]);
    const [projected] = toValuationHoldings(view, new Map([[0, 'NSE_EQ' as const]]));
    expect(projected).toMatchObject({
      governedSegment: 'NSE_EQ',
      storedRowExchange: 'BSE',
      storedMarketValue: 16000,
      storedCurrentPrice: 1600,
      quantity: 10,
      active: true,
      securityId: D114_SECURITY_ID,
    });
  });

  it('does not derive a segment when none was supplied', () => {
    const [projected] = toValuationHoldings(portfolio([holding({ exchange: undefined })]), new Map());
    expect(projected!.governedSegment).toBeNull();
    expect(projected!.storedRowExchange).toBeNull();
  });
});

describe('the route is no longer inert', () => {
  async function call(deps: Parameters<typeof handlePortfolioValuationRequest>[2]): Promise<{ status: number; body: string }> {
    const server = http.createServer((req, res) => {
      void handlePortfolioValuationRequest(req, res, deps);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const port = (server.address() as AddressInfo).port;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/investment/valuation`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        // No portfolioId: the server resolves the default. Required by the NO_PORTFOLIOS case,
        // which must be reachable — a caller-supplied id against an empty list is a different
        // (and correct) 409, "requested but not on this binding".
        body: JSON.stringify({}),
      });
      return { status: res.status, body: await res.text() };
    } finally {
      await new Promise<void>((done) => server.close(() => done()));
    }
  }

  it('NEGATIVE CONTROL: the pre-wiring dependency set still answers 503', async () => {
    // This is exactly what the executive-transport mount supplied before this change. If the wiring
    // below were removed, this is what a real browser request would receive.
    const result = await call({ env: {}, isOwnerContextEstablished: () => true });
    expect(result.status).toBe(503);
    expect(result.body).toContain('PORTFOLIO_SOURCE_UNAVAILABLE');
  });

  it('with the wiring supplied, a real request reaches the engine and is served', async () => {
    const sources = createPortfolioValuationSources({
      viewProvider: async () => portfolio([holding()]),
      listProvider: async () => [{ portfolioId: 'PF-1', lastUpdated: '2026-11-22T10:16:40.000Z', revision: 5 }],
      loadSources: () => ({ available: true, sources: identitySources() }),
      today: () => '2026-12-11',
    });
    const result = await call({
      env: {},
      isOwnerContextEstablished: () => true,
      listPortfolios: sources.listPortfolios,
      readPortfolio: sources.readPortfolio,
      createReaders: () => readers(),
    });
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body) as {
      view: { rows: { identity: { exchangeSource: string; exchangeSourceAuthoritative: boolean; exchangeSegment: string } }[]; rowsByExchangeSource: { exchangeSource: string; rows: number }[] };
      selection: { portfolioId: string; reason: string };
    };
    // Rung 1 was used, from the roster, and is labelled authoritative.
    expect(body.view.rows[0]!.identity.exchangeSource).toBe('GOVERNED_LISTING');
    expect(body.view.rows[0]!.identity.exchangeSourceAuthoritative).toBe(true);
    expect(body.view.rows[0]!.identity.exchangeSegment).toBe('NSE_EQ');
    expect(body.selection.portfolioId).toBe('PF-1');
    // No id was sent, so this is the server's own default over the wired owner-scoped list — one
    // portfolio, hence ONLY_PORTFOLIO. It is NOT reported as REQUESTED, because nothing was asked
    // for: the reason must describe what actually happened (DUV-11).
    expect(body.selection.reason).toBe('ONLY_PORTFOLIO');
  });

  it('falls to rung 2 when the roster cannot resolve, and still serves', async () => {
    const sources = createPortfolioValuationSources({
      viewProvider: async () => portfolio([holding({ isin: 'INE999Z01010', securityIdentity: null })]),
      listProvider: async () => [{ portfolioId: 'PF-1', lastUpdated: '2026-11-22T10:16:40.000Z', revision: 5 }],
      loadSources: () => ({ available: false, issues: [] }),
      today: () => '2026-12-11',
    });
    const result = await call({
      env: {},
      isOwnerContextEstablished: () => true,
      listPortfolios: sources.listPortfolios,
      readPortfolio: sources.readPortfolio,
      createReaders: () => readers(),
    });
    expect(result.status).toBe(200);
    const body = JSON.parse(result.body) as {
      view: { rows: { identity: { exchangeSource: string; exchangeSourceAuthoritative: boolean } }[] };
    };
    expect(body.view.rows[0]!.identity.exchangeSource).toBe('STORED_HOLDING_ROW');
    expect(body.view.rows[0]!.identity.exchangeSourceAuthoritative).toBe(false);
  });

  it('answers 409 NO_PORTFOLIOS through the wired list rather than an empty portfolio', async () => {
    const sources = createPortfolioValuationSources({
      viewProvider: async () => portfolio([]),
      listProvider: async () => [],
      loadSources: () => ({ available: true, sources: identitySources() }),
      today: () => '2026-12-11',
    });
    const result = await call({
      env: {},
      isOwnerContextEstablished: () => true,
      listPortfolios: sources.listPortfolios,
      readPortfolio: sources.readPortfolio,
      createReaders: () => readers(),
    });
    expect(result.status).toBe(409);
    expect(result.body).toContain('NO_PORTFOLIOS');
    expect(result.body).not.toContain('"rows":[]');
  });

  it('narrows the summary list to what selection needs', async () => {
    const sources = createPortfolioValuationSources({
      viewProvider: async () => portfolio([holding()]),
      listProvider: async () => [{ portfolioId: 'PF-1', lastUpdated: '2026-11-22T10:16:40.000Z', revision: 5 }],
    });
    const listed = await sources.listPortfolios();
    expect(Object.keys(listed[0]!).sort()).toEqual(['lastUpdated', 'portfolioId', 'revision']);
  });
});
