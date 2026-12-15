/**
 * Portfolio valuation client — transport tests.
 *
 * The properties worth pinning are the ones a UI could quietly break:
 *   - the request is a POST to the exact route, with the selection forwarded and nothing else;
 *   - a response missing a ladder rung, or carrying a weights block that violates the basis it
 *     claims, is REFUSED
 *     rather than rendered (fail closed — otherwise a deferred field silently goes live);
 *   - statuses are classified so a disclosure is never rendered as a zero;
 *   - the error body's `code` survives, because the surface turns it into operator advice.
 *
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  classifyValuationStatus,
  fetchPortfolioValuation,
  parseValuationResponse,
  PORTFOLIO_VALUATION_METHOD,
  PORTFOLIO_VALUATION_PATH,
  ValuationApiError,
} from './portfolioValuation';

function envelope(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const base = {
    ok: true,
    view: {
      schema: 'iips.portfolio-valuation-view/v1',
      capture: {
        portfolioId: 'PF-1',
        revision: 5,
        provenanceDigest: 'a'.repeat(64),
        capturedAt: '2026-11-22T10:16:40Z',
      },
      evaluatedAt: '2026-11-22T10:20:00Z',
      providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
      totals: {
        positions: 1,
        active: 1,
        inactive: 0,
        valued: 1,
        unvaluedActive: 0,
        identityUnresolved: 0,
        observedMarketValue: 1372.5,
        observedTotalIsPartial: false,
        partialMarker: null,
        perCurrency: [{ currency: 'INR', valuedPositions: 1, observedMarketValue: 1372.5 }],
        mixedCurrencies: false,
        storedActiveMarketValue: 2400,
        storedActiveWeightPct: 100,
        observedCoverageOfStoredPct: 57.19,
        staleObservationCount: 0,
      },
      coverage: {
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
      },
      rowsByExchangeSource: [
        { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 1, valued: 1 },
        { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 0, valued: 0 },
        { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 0, valued: 0 },
      ],
      rows: [],
      weights: {
        basis: 'OF_VALUED_SUBTOTAL',
        observedValuedSubtotal: null,
        currency: null,
        mixedCurrencies: false,
        asOf: '2026-11-22T10:20:00Z',
        publishedShareSumPct: 0,
        displayPrecisionPct: 2,
        displayedShareSumPct: 0,
        roundingResidualPct: 0,
      },
      exchangeLadder: 'GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED',
      consistencyErrors: [],
      openMethodologyDecisions: ['DUV-12'],
    },
    selection: { portfolioId: 'PF-1', reason: 'REQUESTED', candidates: 2 },
    read: {
      transportConfigured: true,
      rateLimited: false,
      identitiesAttempted: 1,
      identitiesServed: 1,
      identitiesRefused: 0,
      identitiesOtherUnavailable: 0,
      identitiesNotAttempted: 0,
      quoteDispatches: 1,
      providerRequestCount: 'UNKNOWN',
    },
  };
  return { ...base, ...overrides };
}

function jsonOk(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('fetchPortfolioValuation — the request', () => {
  it('sends exactly one POST to the route, with the selected portfolio forwarded', async () => {
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
    await fetchPortfolioValuation({ portfolioId: 'PF-1' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(PORTFOLIO_VALUATION_PATH);
    expect(init.method).toBe('POST');
    expect(init.method).toBe(PORTFOLIO_VALUATION_METHOD);
    expect(JSON.parse(String(init.body))).toEqual({ portfolioId: 'PF-1' });
  });

  it('omits portfolioId entirely when the caller has none, so the server resolves the default', async () => {
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
    await fetchPortfolioValuation();
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    // An explicit `null` would be a malformed body; absence is the documented "you decide".
    expect(JSON.parse(String(init.body))).toEqual({});
  });

  it('never retries: one call is one request, so one press is one spend', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    await expect(fetchPortfolioValuation()).rejects.toBeInstanceOf(ValuationApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends no credential', async () => {
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
    await fetchPortfolioValuation();
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('authorization')).toBeNull();
    expect(init.credentials).toBe('omit');
  });
});

describe('fetchPortfolioValuation — failure classification', () => {
  it('classifies 409 as USER_VISIBLE and keeps the server code', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 'NO_PORTFOLIOS', message: 'none' } }), { status: 409 }),
    );
    const error = await fetchPortfolioValuation().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValuationApiError);
    const typed = error as ValuationApiError;
    expect(typed.status).toBe(409);
    expect(typed.code).toBe('NO_PORTFOLIOS');
    expect(typed.kind).toBe('USER_VISIBLE');
  });

  it('classifies 503 as UNAVAILABLE', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 'OWNER_CONTEXT_UNAVAILABLE', message: 'no binding' } }), {
        status: 503,
      }),
    );
    const error = (await fetchPortfolioValuation().catch((e: unknown) => e)) as ValuationApiError;
    expect(error.kind).toBe('UNAVAILABLE');
    expect(error.code).toBe('OWNER_CONTEXT_UNAVAILABLE');
  });

  it('treats a 405 as a wiring fault, not an operator outcome', async () => {
    // A 405 means a GET reached the route. That is a bug in the client, and it must not be
    // presented to the operator as "no portfolio" or "unavailable".
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 'METHOD_NOT_ALLOWED', message: 'POST only' } }), {
        status: 405,
      }),
    );
    const error = (await fetchPortfolioValuation().catch((e: unknown) => e)) as ValuationApiError;
    expect(error.kind).toBe('FAILED');
  });

  it('classifies a network error as FAILED with status 0', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    const error = (await fetchPortfolioValuation().catch((e: unknown) => e)) as ValuationApiError;
    expect(error.status).toBe(0);
    expect(error.kind).toBe('FAILED');
  });

  it('exposes the classification as a testable function', () => {
    expect(classifyValuationStatus(409, 'NO_PORTFOLIOS')).toBe('USER_VISIBLE');
    expect(classifyValuationStatus(503, 'OWNER_CONTEXT_UNAVAILABLE')).toBe('UNAVAILABLE');
    expect(classifyValuationStatus(400, 'MALFORMED_REQUEST')).toBe('FAILED');
    expect(classifyValuationStatus(405, 'METHOD_NOT_ALLOWED')).toBe('FAILED');
    expect(classifyValuationStatus(0, null)).toBe('FAILED');
  });
});

describe('parseValuationResponse — fail closed, never coerce', () => {
  it('accepts a coherent envelope and keeps the A16 counters distinct', () => {
    const parsed = parseValuationResponse(envelope());
    expect(parsed.read.identitiesAttempted).toBe(1);
    expect(parsed.read.identitiesServed).toBe(1);
    expect(parsed.read).not.toHaveProperty('calls');
  });

  it('refuses an envelope that dropped an exchange ladder rung', () => {
    const broken = envelope();
    (broken.view as Record<string, unknown>).rowsByExchangeSource = [
      { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 1, valued: 1 },
      { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 0, valued: 0 },
    ];
    // A two-rung payload would render as a two-outcome ladder without any visible fault.
    expect(() => parseValuationResponse(broken)).toThrow(ValuationApiError);
    expect(() => parseValuationResponse(broken)).toThrow(/ladder rung/);
  });

  it('refuses a weights block that is not an object, rather than trusting its shape', () => {
    const broken = envelope();
    (broken.view as Record<string, unknown>).weights = [{ symbol: 'AGI', weightPct: 100 }];
    expect(() => parseValuationResponse(broken)).toThrow(/invalid weights block/);
  });

  it('refuses an envelope with no rows array rather than rendering an empty valuation', () => {
    const broken = envelope();
    (broken.view as Record<string, unknown>).rows = null;
    expect(() => parseValuationResponse(broken)).toThrow(/invalid envelope/);
  });

  it('refuses an envelope with no selection portfolioId', () => {
    const broken = envelope({ selection: { reason: 'ONLY_PORTFOLIO', candidates: 1 } });
    expect(() => parseValuationResponse(broken)).toThrow(/invalid envelope/);
  });

  it('refuses a non-object body', () => {
    expect(() => parseValuationResponse(null)).toThrow(/invalid envelope/);
    expect(() => parseValuationResponse([])).toThrow(/invalid envelope/);
  });

  it('refuses a missing, malformed, or inconsistent coverage block', () => {
    const missing = envelope();
    delete (missing.view as Record<string, unknown>).coverage;
    expect(() => parseValuationResponse(missing)).toThrow(/invalid coverage block/);

    const negative = envelope();
    ((negative.view as Record<string, unknown>).coverage as Record<string, unknown>).staleObservations = -1;
    expect(() => parseValuationResponse(negative)).toThrow(/invalid coverage counter/);

    const fractional = envelope();
    ((fractional.view as Record<string, unknown>).coverage as Record<string, unknown>).valuedPositions = 0.5;
    expect(() => parseValuationResponse(fractional)).toThrow(/invalid coverage counter/);

    const mismatchTotals = envelope();
    ((mismatchTotals.view as Record<string, unknown>).coverage as Record<string, unknown>).valuedPositions = 0;
    ((mismatchTotals.view as Record<string, unknown>).coverage as Record<string, unknown>).staleObservations = 1;
    expect(() => parseValuationResponse(mismatchTotals)).toThrow(/inconsistent with totals/);

    const badPartition = envelope();
    ((badPartition.view as Record<string, unknown>).coverage as Record<string, unknown>).staleObservations = 1;
    expect(() => parseValuationResponse(badPartition)).toThrow(/do not partition active positions/);
  });
});
