/**
 * G-2 Durable User Portfolios — detail consumer tests.
 *
 * Covers the G-2 UI consumer scenarios for the detail surface:
 * render from the transport (metrics, holdings, contributions, opaque
 * digests), loading, generic HTTP failures, 404 (indistinguishable-absence hiding),
 * 503 owner-context unavailability, empty contributions, identifier encoding, and the
 * read-only guarantee (no mutation controls).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UserPortfolioDetail } from './UserPortfolioDetail';
import { PortfolioValuationResultPage } from './valuation/PortfolioValuationResultPage';
import { resetValuationResultHandoff } from './valuation/valuationResultHandoff';
import type { UserPortfolioView } from '../../api/userPortfolios';

const VIEW: UserPortfolioView = {
  portfolioId: 'pf-alpha',
  portfolioName: 'Primary Portfolio',
  revision: 3,
  holdings: [
    {
      symbol: 'TCS',
      companyId: 'TCS',
      isin: 'INE467B01029',
      exchange: 'NSE',
      quantity: 10,
      averageBuyPrice: 3800,
      currentPrice: 4010.25,
      marketValue: 40102.5,
      weightPercentage: 75.5,
      active: true,
      sourceBroker: 'GENERIC',
      lineageDigest: 'c'.repeat(64),
      identityStatus: 'RESOLVED',
      resolutionDisposition: 'CANONICAL_P04',
    },
    {
      symbol: 'INFY',
      companyId: 'INFY',
      quantity: 5,
      averageBuyPrice: 1500,
      currentPrice: 1600,
      marketValue: 8000,
      weightPercentage: 24.3,
      active: true,
      sourceBroker: 'GENERIC',
      lineageDigest: 'd'.repeat(64),
    },
  ],
  totalMarketValue: 48102.5,
  totalHoldingsCount: 2,
  weightSumPercentage: 99.8,
  lastUpdated: '2026-10-01T10:00:00.000Z',
  provenanceDigest: 'e'.repeat(64),
  isSaved: true,
  contributions: [
    {
      sourceBroker: 'GENERIC',
      fileName: 'holdings.csv',
      contentDigest: 'f'.repeat(64),
      lineageDigest: '0'.repeat(64),
      importedAt: '2026-09-28T09:00:00.000Z',
      holdingsCount: 2,
      totalMarketValue: 48102.5,
    },
  ],
};

function jsonOk(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
}

function valuationEnvelope(
  view: UserPortfolioView,
  overrides: {
    readonly valued?: number;
    readonly coverage?: Partial<Record<string, number>>;
    readonly consistencyErrors?: readonly Record<string, unknown>[];
  } = {},
): Record<string, unknown> {
  const active = view.totalHoldingsCount;
  const valued = overrides.valued ?? 1;
  const unvaluedActive = Math.max(0, active - valued);
  const coverage = overrides.coverage
    ? {
        activePositions: active,
        valuedPositions: valued,
        unresolvedIdentity: 0,
        staleObservations: 0,
        unavailableObservations: 0,
        unknownObservations: 0,
        unreadableStatus: 0,
        missingObservations: 0,
        unreadableObservations: 0,
        notAttemptedObservations: 0,
        ...overrides.coverage,
      }
    : {
        activePositions: active,
        valuedPositions: valued,
        unresolvedIdentity: 0,
        staleObservations: 0,
        unavailableObservations: unvaluedActive,
        unknownObservations: 0,
        unreadableStatus: 0,
        missingObservations: 0,
        unreadableObservations: 0,
        notAttemptedObservations: 0,
      };
  return {
    ok: true,
    view: {
      schema: 'iips.portfolio-valuation-view/v1',
      capture: {
        portfolioId: view.portfolioId,
        revision: view.revision,
        provenanceDigest: view.provenanceDigest,
        capturedAt: '2026-12-10T10:00:00.000Z',
      },
      evaluatedAt: '2026-12-10T10:01:00.000Z',
      providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
      totals: {
        positions: view.totalHoldingsCount,
        active,
        inactive: 0,
        valued,
        unvaluedActive,
        identityUnresolved: coverage.unresolvedIdentity,
        observedMarketValue: valued > 0 ? 125 : null,
        observedTotalIsPartial: active > valued,
        partialMarker: active > valued ? 'PARTIAL' : null,
        perCurrency: valued > 0 ? [{ currency: 'INR', valuedPositions: valued, observedMarketValue: 125 }] : [],
        mixedCurrencies: false,
        storedActiveMarketValue: view.totalMarketValue,
        storedActiveWeightPct: 100,
        observedCoverageOfStoredPct: valued > 0 ? 1 : null,
        staleObservationCount: 0,
      },
      coverage,
      rowsByExchangeSource: [
        { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 0, valued: 0 },
        { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 0, valued: 0 },
        { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 0, valued: 0 },
      ],
      rows: [],
      weights: {
        basis: 'OF_VALUED_SUBTOTAL',
        observedValuedSubtotal: valued > 0 ? 125 : null,
        currency: valued > 0 ? 'INR' : null,
        mixedCurrencies: false,
        asOf: '2026-12-10T10:01:00.000Z',
        publishedShareSumPct: valued > 0 ? 100 : 0,
        displayPrecisionPct: 2,
        displayedShareSumPct: valued > 0 ? 100 : 0,
        roundingResidualPct: 0,
      },
      exchangeLadder: 'GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED',
      consistencyErrors: overrides.consistencyErrors ?? [],
      openMethodologyDecisions: [],
    },
    selection: { portfolioId: view.portfolioId, reason: 'REQUESTED', candidates: 1 },
    read: {
      transportConfigured: true,
      rateLimited: false,
      identitiesAttempted: 1,
      identitiesServed: 1,
      identitiesRefused: 0,
      // The wire contract carries the full A16 counter set plus the provider request count;
      // the envelope parser refuses a success payload that omits them.
      identitiesOtherUnavailable: 0,
      identitiesNotAttempted: 0,
      quoteDispatches: 1,
      providerRequestCount: 'UNKNOWN',
    },
  };
}

/** The stored revision entry behind VIEW, so the status summary reads a coherent pair. */
const REVISION = {
  revision: VIEW.revision,
  operation: 'MERGE',
  totalMarketValue: VIEW.totalMarketValue,
  provenanceDigest: VIEW.provenanceDigest,
  holdingsCount: VIEW.totalHoldingsCount,
  createdAt: VIEW.lastUpdated,
};

beforeEach(() => {
  // The valuation handoff is take-once module state; isolate every test from any
  // payload a previous test published (downloads-only retention, no history).
  resetValuationResultHandoff();
  globalThis.fetch = vi.fn(async (input: string) => {
    const url = String(input);
    if (url.endsWith('/revisions')) return jsonOk({ revisions: [REVISION] });
    if (url.endsWith('/identities')) {
      return jsonOk({ status: 'OK', portfolioId: VIEW.portfolioId, count: 0, identities: [] });
    }
    if (url.endsWith('/dispositions')) {
      return jsonOk({ status: 'OK', portfolioId: VIEW.portfolioId, count: 0, dispositions: [], limitations: [] });
    }
    return jsonOk({ portfolio: VIEW });
  }) as never;
});

afterEach(() => {
  vi.restoreAllMocks();
});

function mockStatus(status: number, body: unknown): void {
  globalThis.fetch = vi.fn(async () => new Response(JSON.stringify(body), { status })) as never;
}

function renderDetail(portfolioId = 'pf-alpha') {
  return render(
    <MemoryRouter initialEntries={[`/user-portfolios/${portfolioId}`]}>
      <Routes>
        {/* The owner's flow: a successful valuation opens the dedicated result page at
            this route; the harness mounts both so navigation is observable here. */}
        <Route path="/user-portfolios/:portfolioId/valuation" element={<PortfolioValuationResultPage />} />
        <Route path="/user-portfolios/:portfolioId" element={<UserPortfolioDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** Opens the dedicated result page via an explicit valuation press (the owner's flow). */
async function openValuationResult(): Promise<void> {
  await userEvent.click(screen.getByTestId('value-portfolio'));
  await screen.findByTestId('valuation-result');
}

/** Returns from the result page to the detail surface (browser back equivalent). */
async function backToDetail(): Promise<void> {
  await userEvent.click(screen.getByText('← Back to portfolio'));
  await waitFor(() => expect(screen.getByTestId('value-portfolio')).toBeEnabled());
}

describe('User Portfolio detail (G-2 read-only consumer)', () => {
  it('renders the portfolio view served by the transport', async () => {
    renderDetail();
    expect(await screen.findByRole('heading', { name: 'Primary Portfolio' })).toBeInTheDocument();
    // Metrics render transport values verbatim (no recomputation).
    // Persistence is derived from the stored operation of the current revision, not from
    // `isSaved`: revision 3 is a MERGE, so the portfolio was updated.
    await waitFor(() => expect(screen.getByTestId('summary-persistence-status')).toHaveTextContent('UPDATED'));
    expect(screen.getByTestId('summary-total-value')).toHaveTextContent('₹48,102.50');
    expect(screen.getByTestId('summary-weight-sum')).toHaveTextContent('99.8000%');
    expect(screen.getByTestId('summary-digest')).toHaveTextContent('eeeeeeeeeeee…');
    // Holdings table renders every holding symbol (symbol and company share the text here).
    expect(screen.getAllByText('TCS').length).toBeGreaterThan(0);
    expect(screen.getAllByText('INFY').length).toBeGreaterThan(0);
    // Contributions render with their source and file.
    expect(screen.getByText('holdings.csv')).toBeInTheDocument();
  });

  it('shows the loading state before the transport answers', async () => {
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation(
      () => new Promise(() => {}), // never resolves
    );
    renderDetail();
    expect(screen.getByTestId('state-loading')).toBeInTheDocument();
  });

  it('renders a generic error on 401 without an authentication prompt', async () => {
    mockStatus(401, { error: 'request rejected' });
    renderDetail();
    expect(await screen.findByTestId('state-error')).toBeInTheDocument();
    expect(screen.queryByTestId('state-authentication-required')).not.toBeInTheDocument();
    expect(screen.queryByText(/sign in|authentication required/i)).not.toBeInTheDocument();
  });

  it('renders the not-found state on 404 (absence is never distinguished)', async () => {
    mockStatus(404, { error: 'not found' });
    renderDetail();
    expect(await screen.findByTestId('state-not-found')).toBeInTheDocument();
  });

  it('renders owner-context unavailability on 503', async () => {
    mockStatus(503, {
      error: 'owner-context-unavailable',
      detail: { reason: 'No non-authentication ownership source has been established.' },
    });
    renderDetail();
    expect(await screen.findByTestId('state-unavailable')).toBeInTheDocument();
    expect(screen.getByTestId('g2-boundary-detail')).toHaveTextContent('No non-authentication ownership source');
  });

  it('renders the empty-contribution state when there are no import contributions', async () => {
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ portfolio: { ...VIEW, contributions: [] } }),
    });
    renderDetail();
    expect(await screen.findByTestId('state-empty')).toBeInTheDocument();
  });

  it('renders digests as opaque, truncated values carrying the full value in title', async () => {
    renderDetail();
    expect(await screen.findByRole('heading', { name: 'Primary Portfolio' })).toBeInTheDocument();
    const full = 'e'.repeat(64);
    const truncated = screen.getByTitle(full);
    expect(truncated).toHaveTextContent(`${'e'.repeat(12)}…`);
  });

  it('requests the detail route with the identifier encoded as a single path segment', async () => {
    renderDetail('pf alpha');
    await screen.findByRole('heading', { name: 'Primary Portfolio' });
    const call = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls
      .find(([url]) => url === '/api/user-portfolios/pf%20alpha');
    expect(call).toBeDefined();
    expect((call?.[1] as RequestInit).credentials).toBe('omit');
    expect(new Headers((call?.[1] as RequestInit).headers).has('authorization')).toBe(false);
  });

  it('clears a displayed valuation at the real detail refresh boundary without issuing another valuation POST', async () => {
    const oldView = { ...VIEW, revision: 5, provenanceDigest: 'a'.repeat(64) };
    let latestView: UserPortfolioView = oldView;
    let deferPortfolioRead = false;
    let resolveUpdatedRead!: (response: Response) => void;
    const fetch = vi.fn(async (input: string) => {
      const url = String(input);
      if (url.endsWith('/api/investment/valuation')) {
        return jsonOk(valuationEnvelope(oldView));
      }
      if (url.endsWith('/revisions')) {
        return jsonOk({ revisions: [{ ...REVISION, revision: latestView.revision, provenanceDigest: latestView.provenanceDigest }] });
      }
      if (url.endsWith('/identities')) {
        return jsonOk({ status: 'OK', portfolioId: latestView.portfolioId, count: 0, identities: [] });
      }
      if (url.endsWith('/dispositions')) {
        return jsonOk({ status: 'OK', portfolioId: latestView.portfolioId, count: 0, dispositions: [], limitations: [] });
      }
      if (deferPortfolioRead) {
        deferPortfolioRead = false;
        return new Promise<Response>((resolve) => { resolveUpdatedRead = resolve; });
      }
      return jsonOk({ portfolio: latestView });
    });
    globalThis.fetch = fetch as never;

    renderDetail();
    await screen.findByRole('heading', { name: 'Primary Portfolio' });
    await waitFor(() => expect(screen.getByTestId('value-portfolio')).toBeEnabled());
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/api/investment/valuation'))).toHaveLength(0);

    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-result')).toBeInTheDocument());
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/api/investment/valuation'))).toHaveLength(1);

    // The result opens on its DEDICATED page (the owner's flow); it rendered the held
    // response without issuing a second valuation POST. Returning to the detail surface
    // must not carry the result with it — take-once retention, never shown as current.
    await userEvent.click(screen.getByText('← Back to portfolio'));
    await waitFor(() => expect(screen.getByTestId('value-portfolio')).toBeEnabled());
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/api/investment/valuation'))).toHaveLength(1);

    latestView = {
      ...oldView,
      revision: 6,
      provenanceDigest: 'b'.repeat(64),
      totalMarketValue: 60000,
      lastUpdated: '2026-12-11T10:00:00.000Z',
    };
    deferPortfolioRead = true;
    await userEvent.click(screen.getByTestId('summary-refresh'));
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(screen.getByTestId('valuation-facts-loading')).toBeInTheDocument();
    await act(async () => { resolveUpdatedRead(jsonOk({ portfolio: latestView })); });
    await waitFor(() => expect(screen.getByTestId('summary-total-value')).toHaveTextContent('₹60,000.00'));
    expect(screen.queryByTestId('valuation-result')).toBeNull();

    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(screen.queryByTestId('valuation-identity-mismatch')).toBeNull();
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/api/investment/valuation'))).toHaveLength(1);
  });

  it('opens the valuation result in a NEW window and keeps the detail page in place (owner requirement)', async () => {
    const fetch = vi.fn(async (input: string) => {
      const url = String(input);
      if (url.endsWith('/api/investment/valuation')) return jsonOk(valuationEnvelope(VIEW));
      if (url.endsWith('/revisions')) return jsonOk({ revisions: [REVISION] });
      if (url.endsWith('/identities')) {
        return jsonOk({ status: 'OK', portfolioId: VIEW.portfolioId, count: 0, identities: [] });
      }
      if (url.endsWith('/dispositions')) {
        return jsonOk({ status: 'OK', portfolioId: VIEW.portfolioId, count: 0, dispositions: [], limitations: [] });
      }
      return jsonOk({ portfolio: VIEW });
    });
    globalThis.fetch = fetch as never;
    const child = { closed: false, location: { href: '' }, close: vi.fn() };
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(child as unknown as Window);

    renderDetail();
    await waitFor(() => expect(screen.getByTestId('value-portfolio')).toBeEnabled());
    await userEvent.click(screen.getByTestId('value-portfolio'));

    // The placeholder was opened inside the click (user activation) and, on success,
    // pointed at the dedicated result route — absolutely, since it is about:blank.
    await waitFor(() =>
      expect(child.location.href).toBe(new URL('/user-portfolios/pf-alpha/valuation', window.location.href).href),
    );
    expect(openSpy).toHaveBeenCalledWith('about:blank', '_blank');
    // The detail page stays put: no in-window result takeover, same surface still shown.
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(screen.getByTestId('value-portfolio')).toBeInTheDocument();
    expect(fetch.mock.calls.filter(([url]) => String(url).endsWith('/api/investment/valuation'))).toHaveLength(1);
  });

  it('mounts the inert close reference on stored detail without requesting close data', async () => {
    renderDetail();
    await screen.findByRole('heading', { name: 'Primary Portfolio' });

    expect(screen.getByTestId('after-hours-close-reference')).toBeInTheDocument();
    expect(screen.getByText(/No qualified close source is enabled/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Source choices and evidence still required'));
    expect(screen.getByText(/Dhan daily history: not enabled here/i)).toBeInTheDocument();

    const calls = (globalThis.fetch as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    expect(calls.some(([url]) => /close|daily|history|quotes/i.test(String(url)))).toBe(false);
  });

  it('is read-only: exposes no mutation control of any kind', async () => {
    renderDetail();
    await screen.findByRole('heading', { name: 'Primary Portfolio' });
    // No save/edit/delete/reset/import/upload/revision control; no form/input surface.
    // Two controls exist, and neither mutates:
    //   - the status summary's Refresh, which re-issues the same read-only reads;
    //   - the valuation panel's "Value this portfolio", which is an explicit, operator-
    //     pressed market-data READ. It is NOT a mutation: it writes no portfolio, changes
    //     no revision and sends no data-entry surface. It is listed here so that adding it
    //     stays a deliberate, reviewed act rather than something that slips in under a
    //     test that only counted buttons.
    const controls = screen.queryAllByRole('button');
    expect(controls.map((node) => node.getAttribute('data-testid'))).toEqual([
      'summary-refresh',
      'value-portfolio',
    ]);
    for (const control of controls) {
      expect(control.getAttribute('type')).toBe('button');
    }
    // The valuation control spends nothing until pressed: this surface has just mounted and
    // must not have issued a valuation request.
    const valuationCalls = (globalThis.fetch as unknown as { mock: { calls: unknown[][] } }).mock.calls.filter(
      (call) => String(call[0]).includes('/api/investment/valuation'),
    );
    expect(valuationCalls).toHaveLength(0);
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText(/import more/i)).toBeNull();
    expect(screen.queryByText(/upload/i)).toBeNull();
    expect(screen.queryByText(/delete/i)).toBeNull();
    expect(screen.queryByText(/reset/i)).toBeNull();
  });

  it('renders the error state on a generic transport failure (500)', async () => {
    mockStatus(500, { error: 'user-portfolio transport error' });
    renderDetail();
    expect(await screen.findByTestId('state-error')).toBeInTheDocument();
  });
});

describe('User Portfolio detail — W17 real-coverage mode wiring', () => {
  it('starts REFERENCE with zero valuation POSTs, reflects ACTUAL/DEGRADED on explicit valuation, and clears on refresh, error, and mismatch', async () => {
    let nextValuation: () => Promise<Response> | Response = () =>
      jsonOk(valuationEnvelope(VIEW, { valued: 1, coverage: { staleObservations: 1 } }));
    const fetchSpy = vi.fn(async (input: string) => {
      const url = String(input);
      if (url.includes('/api/investment/valuation')) return nextValuation();
      if (url.endsWith('/revisions')) return jsonOk({ revisions: [REVISION] });
      if (url.endsWith('/identities')) {
        return jsonOk({ status: 'OK', portfolioId: VIEW.portfolioId, count: 0, identities: [] });
      }
      if (url.endsWith('/dispositions')) {
        return jsonOk({ status: 'OK', portfolioId: VIEW.portfolioId, count: 0, dispositions: [], limitations: [] });
      }
      return jsonOk({ portfolio: VIEW });
    });
    globalThis.fetch = fetchSpy as never;
    const valuationCalls = () =>
      fetchSpy.mock.calls.filter(([url]) => String(url).includes('/api/investment/valuation')).length;

    renderDetail();
    await waitFor(() => expect(screen.getByTestId('summary-persistence-status')).toHaveTextContent('UPDATED'));
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('REFERENCE');
    expect(screen.getByTestId('portfolio-mode-details')).toHaveTextContent('coverage unavailable');
    expect(valuationCalls()).toBe(0);

    // Partial/stale coverage -> DEGRADED. The owner's flow opens the dedicated result
    // page; the same mode indicator computes from the same response there.
    await openValuationResult();
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('DEGRADED');
    expect(screen.getByTestId('portfolio-mode-details')).toHaveTextContent('coverage 1/2 valued');
    expect(screen.getByTestId('portfolio-mode-details')).toHaveTextContent('1 stale observation(s)');
    expect(valuationCalls()).toBe(1);
    await backToDetail();

    // Rate-limited not-attempted row -> DEGRADED without calling it unavailable.
    nextValuation = () =>
      jsonOk(valuationEnvelope(VIEW, { valued: 1, coverage: { notAttemptedObservations: 1 } }));
    await openValuationResult();
    expect(screen.getByTestId('portfolio-mode-details')).toHaveTextContent('1 observation(s) not attempted');
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('DEGRADED');
    expect(screen.getByTestId('portfolio-mode-details').textContent).not.toContain('unavailable');
    expect(valuationCalls()).toBe(2);
    await backToDetail();

    // Full coverage with a P2-2 consistency error -> DEGRADED, never ACTUAL.
    nextValuation = () =>
      jsonOk(
        valuationEnvelope(VIEW, {
          valued: 2,
          coverage: {},
          consistencyErrors: [
            { code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE', holdingKey: 'k0', ordinal: 0, detail: 'disagreement' },
          ],
        }),
      );
    await openValuationResult();
    expect(screen.getByTestId('portfolio-mode-details')).toHaveTextContent(
      '1 read/valuation consistency disagreement(s)',
    );
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('DEGRADED');
    expect(valuationCalls()).toBe(3);
    await backToDetail();

    // Full clean qualified coverage -> ACTUAL.
    nextValuation = () => jsonOk(valuationEnvelope(VIEW, { valued: 2, coverage: {} }));
    await openValuationResult();
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('ACTUAL');
    expect(screen.getByTestId('portfolio-mode-details')).toHaveTextContent('coverage 2/2 valued');
    expect(screen.getByTestId('portfolio-mode-details')).not.toHaveTextContent('missing:');
    expect(valuationCalls()).toBe(4);
    await backToDetail();

    // Refresh on the detail surface keeps mode at REFERENCE (coverage never lingers as
    // current once the result page is left), with zero extra valuation POSTs.
    await userEvent.click(screen.getByTestId('summary-refresh'));
    await waitFor(() => expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('REFERENCE'));
    expect(screen.getByTestId('portfolio-mode-details')).toHaveTextContent('coverage unavailable');
    await waitFor(() => expect(screen.getByTestId('value-portfolio')).toBeEnabled());
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('REFERENCE');
    expect(valuationCalls()).toBe(4);

    // Identity mismatch (response captured a newer revision) keeps mode at REFERENCE.
    nextValuation = () =>
      jsonOk(valuationEnvelope({ ...VIEW, revision: VIEW.revision + 1 }, { valued: 2, coverage: {} }));
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-identity-mismatch')).toBeInTheDocument());
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('REFERENCE');
    expect(screen.getByTestId('portfolio-mode-details')).toHaveTextContent('coverage unavailable');
    expect(valuationCalls()).toBe(5);

    // Return to ACTUAL on the result page, then go back and fail a re-valuation:
    // the detail surface stays REFERENCE (never lingers as ACTUAL).
    nextValuation = () => jsonOk(valuationEnvelope(VIEW, { valued: 2, coverage: {} }));
    await openValuationResult();
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('ACTUAL');
    await backToDetail();
    nextValuation = () =>
      new Response(JSON.stringify({ error: { code: 'TRANSPORT_UNAVAILABLE', message: 'down' } }), { status: 503 });
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-error')).toBeInTheDocument());
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('REFERENCE');
    expect(screen.getByTestId('portfolio-mode-details')).toHaveTextContent('coverage unavailable');
    expect(valuationCalls()).toBe(7);
  });

  it('never carries coverage back from the result page, and a pending refresh stays REFERENCE without another POST', async () => {
    let resolvePendingRead: ((res: Response) => void) | null = null;
    let deferNextDetailRead = false;
    let valuationPosts = 0;
    globalThis.fetch = vi.fn((input: string) => {
      const url = String(input);
      if (url.includes('/api/investment/valuation')) {
        valuationPosts += 1;
        return Promise.resolve(jsonOk(valuationEnvelope(VIEW, { valued: 2, coverage: {} })));
      }
      if (url.endsWith('/revisions')) return Promise.resolve(jsonOk({ revisions: [REVISION] }));
      if (url.endsWith('/identities')) {
        return Promise.resolve(jsonOk({ status: 'OK', portfolioId: VIEW.portfolioId, count: 0, identities: [] }));
      }
      if (url.endsWith('/dispositions')) {
        return Promise.resolve(jsonOk({ status: 'OK', portfolioId: VIEW.portfolioId, count: 0, dispositions: [], limitations: [] }));
      }
      if (deferNextDetailRead) {
        deferNextDetailRead = false;
        return new Promise<Response>((resolve) => {
          resolvePendingRead = resolve;
        });
      }
      return Promise.resolve(jsonOk({ portfolio: VIEW }));
    }) as never;

    renderDetail();
    await waitFor(() => expect(screen.getByTestId('value-portfolio')).toBeEnabled());
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('REFERENCE');
    expect(valuationPosts).toBe(0);

    // The explicit valuation opens the dedicated result page; THIS pass is ACTUAL there.
    await openValuationResult();
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('ACTUAL');
    expect(valuationPosts).toBe(1);

    // Leaving the result never carries coverage back: the detail surface is REFERENCE
    // again — an old observation is never presented as current.
    await backToDetail();
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('REFERENCE');
    expect(screen.getByTestId('portfolio-mode-details')).toHaveTextContent('coverage unavailable');

    // A refresh that starts before the refreshed read resolves stays REFERENCE.
    deferNextDetailRead = true;
    fireEvent.click(screen.getByTestId('summary-refresh'));
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('REFERENCE');
    expect(screen.getByTestId('portfolio-mode-details')).toHaveTextContent('coverage unavailable');

    await act(async () => {
      resolvePendingRead?.(jsonOk({ portfolio: VIEW }));
    });
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('REFERENCE');
    // The whole flow issued exactly one valuation POST — the explicit press.
    expect(valuationPosts).toBe(1);
  });
});
