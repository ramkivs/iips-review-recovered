/**
 * UI07 — Watchlists surface component tests.
 *
 * Verifies list/membership rendering, baseline-vs-current delta presentation, trigger display,
 * the frozen-baseline disclosure, Company Research navigation link, and that the client
 * sends only identifiers — never governed values or tenant/owner identity.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Watchlists } from './Watchlists';

const PROVENANCE = {
  dataSource: 'governed:certified-v2.0-reference-universe',
  asOf: '2026-08-09T00:00:00.000Z',
  dataVersion: 'v1.1-replay-baseline',
  mode: 'SNAPSHOT',
  freshness: 'SNAPSHOT',
  authority: 'PLATFORM',
  transportSemantics:
    'owner-scoped watchlists (append-only journal). Deltas compare each item PERSISTED BASELINE against the CURRENT governed value. Values derive from the frozen v1.1 replay baseline — this is NOT a live feed and NOT a time series.',
};

function item(overrides: Record<string, unknown> = {}) {
  return {
    canonicalSecurityId: 'Banking',
    baseline: { composite: 72 },
    baselineAsOf: '2026-08-09T00:00:00.000Z',
    addedAt: '2026-08-09T00:00:00.000Z',
    triggers: [],
    deltas: [{ field: 'composite', baselineValue: 72, currentValue: 72, delta: 0, changed: false }],
    current: { composite: 72 },
    currentAsOf: '2026-08-09T00:00:00.000Z',
    _quality: 'good',
    ...overrides,
  };
}

function envelope(items: Record<string, unknown>[] = [item()]) {
  return {
    data: [{
      surfaceName: 'UI07', disposition: 'NEW', watchlistId: 'wl-1', name: 'Core banks',
      createdAt: '2026-08-09T00:00:00.000Z', totalItems: items.length, items,
    }],
    provenance: PROVENANCE,
  };
}

function mockFetch(body: unknown) {
  // W-31: watchlist quotes are fetched via GET /api/watchlists/:id/quotes (bounded batch,
  // sourced through W-29). The existing tests exercise the governed list surface, not the
  // market-data enrichment, so a quotes request should return an empty but valid batch rather
  // than failing the whole surface. Keep the existing envelope for the list route and return
  // a minimal quotes view for the quotes route.
  return vi.fn((url: string, _init?: { method?: string; body?: string }) => {
    if (url.includes('/quotes')) {
      const quotesBody = {
        data: {
          watchlistId: 'wl-1',
          name: 'Core banks',
          createdAt: '2026-08-09T00:00:00.000Z',
          totalItems: 0,
          quotes: [],
          summary: {
            requestedCount: 0,
            pricedCount: 0,
            counts: { CURRENT: 0, STALE: 0, UNAVAILABLE: 0, UNMAPPED: 0, MALFORMED_IDENTITY: 0 },
            worstFreshness: 'UNAVAILABLE',
            providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
            transportConfigured: true,
            transportFailureCode: null,
            rateLimited: false,
            concurrency: 4,
          },
        },
      };
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(quotesBody) } as Response);
    }
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) } as Response);
  });
}

afterEach(() => { vi.restoreAllMocks(); });

function renderComponent() {
  return render(
    <MemoryRouter>
      <Watchlists />
    </MemoryRouter>,
  );
}

describe('UI07 — Watchlists surface', () => {
  it('renders a persistent list with its members', async () => {
    vi.stubGlobal('fetch', mockFetch(envelope()));
    renderComponent();
    await waitFor(() => expect(screen.getByTestId('watchlists-surface')).toBeInTheDocument());
    expect(screen.getByTestId('watchlist-wl-1')).toHaveTextContent('Core banks');
    expect(screen.getByTestId('watchlist-item-Banking')).toBeInTheDocument();
  });

  it('shows baseline, current and a zero delta against the frozen baseline', async () => {
    vi.stubGlobal('fetch', mockFetch(envelope()));
    renderComponent();
    await waitFor(() => expect(screen.getByTestId('baseline-Banking')).toHaveTextContent('72'));
    expect(screen.getByTestId('current-Banking')).toHaveTextContent('72');
    expect(screen.getByTestId('delta-Banking')).toHaveTextContent('0');
  });

  it('associates reordered quote results by full request identity rather than array position', async () => {
    const items = [
      item({ canonicalSecurityId: 'SEC-A', baseline: { companyId: 'COMP-A', exchangeSegment: 'NSE_EQ' } }),
      item({ canonicalSecurityId: 'SEC-B', baseline: { companyId: 'COMP-B', exchangeSegment: 'BSE_EQ' } }),
    ];
    const quote = (companyId: string, securityId: string, exchangeSegment: 'NSE_EQ' | 'BSE_EQ', ltp: number) => ({
      outcome: 'CURRENT', request: { companyId, securityId, exchangeSegment }, securityId,
      value: { companyId, symbol: securityId, exchange: exchangeSegment, currency: 'INR', ltp, open: ltp, high: ltp, low: ltp, previousClose: ltp, volume: 1, change: 0, pctChange: 0 },
      asOf: '2026-08-09T00:00:00.000Z', receivedAt: null, evaluatedAt: null, qualityState: 'GOOD',
      freshness: 'SNAPSHOT', freshnessVerdict: null, providerQualification: 'SYNTHETIC', unmapped: null,
      unavailable: null, malformedIdentity: null, provenance: null, freshnessStatus: null, freshnessStatusFailure: null,
    });
    const response = {
      data: {
        watchlistId: 'wl-1', name: 'Core banks', createdAt: '2026-08-09T00:00:00.000Z', totalItems: 2,
        quotes: [quote('COMP-B', 'SEC-B', 'BSE_EQ', 202), quote('COMP-A', 'SEC-A', 'NSE_EQ', 101)],
        summary: { requestedCount: 2, pricedCount: 2, counts: { CURRENT: 2, STALE: 0, UNAVAILABLE: 0, UNMAPPED: 0, MALFORMED_IDENTITY: 0 }, worstFreshness: 'SNAPSHOT', providerQualification: 'SYNTHETIC', transportConfigured: true, transportFailureCode: null, rateLimited: false, concurrency: 4 },
      },
    };
    const f = vi.fn((url: string) => Promise.resolve({
      ok: true, status: 200, json: () => Promise.resolve(url.includes('/quotes') ? response : envelope(items)),
    } as Response));
    vi.stubGlobal('fetch', f);
    renderComponent();
    await waitFor(() => expect(screen.getByTestId('quote-ltp-SEC-A')).toHaveTextContent('101'));
    expect(screen.getByTestId('quote-ltp-SEC-B')).toHaveTextContent('202');
  });

  it('shows a signed delta when the governed value has moved', async () => {
    vi.stubGlobal('fetch', mockFetch(envelope([item({
      deltas: [{ field: 'composite', baselineValue: 72, currentValue: 80, delta: 8, changed: true }],
      current: { composite: 80 },
    })])));
    renderComponent();
    await waitFor(() => expect(screen.getByTestId('delta-Banking')).toHaveTextContent('+8'));
  });

  it('renders "unavailable" rather than 0 when a governed value is missing', async () => {
    vi.stubGlobal('fetch', mockFetch(envelope([item({
      deltas: [{ field: 'composite', baselineValue: 72, currentValue: null, delta: null, changed: false }],
      current: null,
    })])));
    renderComponent();
    await waitFor(() => expect(screen.getByTestId('current-Banking')).toHaveTextContent('unavailable'));
    expect(screen.getByTestId('delta-Banking')).toHaveTextContent('unavailable');
  });

  it('shows trigger state, including not-evaluated on unavailable data', async () => {
    vi.stubGlobal('fetch', mockFetch(envelope([item({
      triggers: [
        { field: 'composite', op: 'gt', value: 50, fired: true, reason: 'evaluated' },
        { field: 'valuation', op: 'gt', value: 1, fired: null, reason: 'governed value unavailable' },
      ],
    })])));
    renderComponent();
    await waitFor(() => expect(screen.getByTestId('triggers-Banking')).toHaveTextContent('FIRED'));
    expect(screen.getByTestId('triggers-Banking')).toHaveTextContent('not evaluated');
  });

  it('discloses that values derive from the frozen baseline and are not a time series', async () => {
    vi.stubGlobal('fetch', mockFetch(envelope()));
    renderComponent();
    await waitFor(() => expect(screen.getByTestId('watchlists-provenance')).toBeInTheDocument());
    const text = screen.getByTestId('watchlists-provenance').textContent ?? '';
    expect(text).toMatch(/frozen v1\.1 replay baseline/);
    expect(text).toMatch(/NOT a live feed and NOT a time series/);
  });

  it('renders a Company Research navigation link for watchlist items', async () => {
    vi.stubGlobal('fetch', mockFetch(envelope()));
    renderComponent();
    await waitFor(() => expect(screen.getByTestId('watchlist-research-Banking')).toBeInTheDocument());
    const link = screen.getByTestId('watchlist-research-Banking');
    expect(link.getAttribute('href')).toBe('/research/company/Banking');
    expect(link).toHaveTextContent('Company Research');
  });

  it('sends only an identifier when adding a security — never governed values or identity', async () => {
    const f = mockFetch(envelope());
    vi.stubGlobal('fetch', f);
    renderComponent();
    await waitFor(() => expect(screen.getByTestId('watchlist-add-wl-1')).toBeInTheDocument());

    fireEvent.change(screen.getByTestId('watchlist-add-id-wl-1'), { target: { value: 'Telecom' } });
    fireEvent.click(screen.getByTestId('watchlist-add-wl-1'));

    await waitFor(() => {
      const post = f.mock.calls.find((c) => c[1]?.method === 'POST');
      expect(post).toBeDefined();
      const sent = JSON.parse(post![1]!.body!) as Record<string, unknown>;
      expect(Object.keys(sent).sort()).toEqual(['canonicalSecurityId', 'triggers']);
      expect(sent.canonicalSecurityId).toBe('Telecom');
      expect(JSON.stringify(sent)).not.toMatch(/tenant|owner|composite|verdict/i);
    });
  });

  it('shows an empty state when the principal has no watchlists', async () => {
    vi.stubGlobal('fetch', mockFetch({ data: [], provenance: PROVENANCE }));
    renderComponent();
    await waitFor(() => expect(screen.getByText(/No watchlists yet/)).toBeInTheDocument());
  });

  it('surfaces a load failure rather than inventing lists', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({}) } as Response)));
    renderComponent();
    await waitFor(() => expect(screen.getByText(/watchlists request failed: 401/)).toBeInTheDocument());
    expect(screen.queryByTestId('watchlists-surface')).not.toBeInTheDocument();
  });
});

/**
 * The reported security-addition failure (2026-11-10): an issuer identifier refused with
 * `governed-row-not-found` must surface the server-authored explanation, and the add row must
 * disclose the served identifier space — the owner should never have to guess between a
 * ticker and a certified reference identifier.
 */
describe('Watchlists — the refused membership is explained, not opaque', () => {
  it('shows the server-authored reason when the identifier is refused', async () => {
    const f = vi.fn((url: string, init?: { method?: string; body?: string }) => {
      if (url.includes('/quotes')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              data: {
                watchlistId: 'wl-1',
                name: 'Core banks',
                createdAt: '2026-08-09T00:00:00.000Z',
                totalItems: 0,
                quotes: [],
                summary: {
                  requestedCount: 0,
                  pricedCount: 0,
                  counts: { CURRENT: 0, STALE: 0, UNAVAILABLE: 0, UNMAPPED: 0, MALFORMED_IDENTITY: 0 },
                  worstFreshness: 'UNAVAILABLE',
                  providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
                  transportConfigured: true,
                  transportFailureCode: null,
                  rateLimited: false,
                  concurrency: 4,
                },
              },
            }),
        } as Response);
      }
      if (init?.method === 'POST') {
        return Promise.resolve({
          ok: false,
          status: 404,
          json: () => Promise.resolve({
            error: 'governed-row-not-found',
            detail: {
              reason:
                "Not a member of the governed reference universe served by this host (certified-v2.0-reference-universe; sector reference identifiers such as 'Technology').",
            },
          }),
        } as Response);
      }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(envelope()) } as Response);
    });
    vi.stubGlobal('fetch', f);
    renderComponent();
    await waitFor(() => expect(screen.getByTestId('watchlist-add-wl-1')).toBeInTheDocument());

    fireEvent.change(screen.getByTestId('watchlist-add-id-wl-1'), { target: { value: 'TCS' } });
    fireEvent.click(screen.getByTestId('watchlist-add-wl-1'));

    await waitFor(() =>
      expect(screen.getByTestId('watchlists-error')).toHaveTextContent('certified-v2.0-reference-universe'),
    );
  });

  it('discloses the served identifier space next to the add control', async () => {
    vi.stubGlobal('fetch', mockFetch(envelope()));
    renderComponent();
    await waitFor(() => expect(screen.getByTestId('watchlist-add-help-wl-1')).toBeInTheDocument());
    expect(screen.getByTestId('watchlist-add-help-wl-1')).toHaveTextContent('certified reference universe');
    expect(screen.getByTestId('watchlist-add-id-wl-1')).toHaveAttribute(
      'placeholder',
      'certified reference identifier (e.g. Technology)',
    );
  });
});
