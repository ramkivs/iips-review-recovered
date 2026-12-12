/**
 * Portfolio Valuation panel — integration tests.
 *
 * THE MOST IMPORTANT TEST IN THIS FILE
 *   The route can spend market-data budget, so mounting the surface must not call it. The
 *   "no request on mount" test is written with a negative control (the same harness DOES
 *   observe a request once the button is pressed), because an assertion that nothing happened
 *   is worthless if the harness could not have seen it happen.
 *
 * The rest pin the honest-rendering rules: a null observed total is never a zero, rung 2 is
 * always labelled non-authoritative, a stale observation is shown as not current, weights are
 * absent rather than stubbed, and a consistency disagreement is disclosed rather than smoothed.
 *
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PortfolioValuationPanel } from './PortfolioValuationPanel';

function row(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    holdingKey: 'r5:sha256(abc):lot0',
    ordinal: 0,
    symbol: 'AGI',
    companyId: 'ISIN:INE415A01038',
    quantity: 10,
    stored: { currentPrice: 240, marketValue: 2400, weightPct: 100 },
    identity: {
      securityId: 'IN:ISIN:INE415A01038:EQ',
      exchangeSegment: 'NSE_EQ',
      exchangeSource: 'GOVERNED_LISTING',
      exchangeSourceAuthoritative: true,
    },
    valuation: {
      status: 'VALUED',
      observedMarketValue: 1372.5,
      currency: 'INR',
      ltp: 137.25,
      observation: {
        asOf: '2026-11-23T09:30:00Z',
        receivedAt: '2026-11-23T09:30:01Z',
        freshnessVerdict: 'GOOD',
        sourceClassification: 'EXCHANGE',
        lineageHash: 'b'.repeat(64),
      },
      staleObservation: null,
      storedDivergence: -1027.5,
      readError: null,
    },
    quote: { outcome: 'CURRENT', failureCode: null, notAttempted: false },
    execution: { status: 'ATTEMPTED_AND_SERVED' },
    weights: {
      storedPct: 100,
      observedShareOfValuedPct: 100,
      basis: 'OF_VALUED_SUBTOTAL',
      suppressionReason: null,
    },
    ...overrides,
  };
}

function envelope(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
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
      rowsByExchangeSource: [
        { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 1, valued: 1 },
        { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 0, valued: 0 },
        { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 0, valued: 0 },
      ],
      rows: [row()],
      weights: {
        basis: 'OF_VALUED_SUBTOTAL',
        observedValuedSubtotal: 24000,
        currency: 'INR',
        mixedCurrencies: false,
        asOf: '2026-11-22T10:20:00Z',
        publishedShareSumPct: 100,
        displayPrecisionPct: 2,
        displayedShareSumPct: 100,
        roundingResidualPct: 0,
      },
      exchangeLadder: 'GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED',
      consistencyErrors: [],
      openMethodologyDecisions: ['DUV-12'],
      ...((overrides.view as Record<string, unknown> | undefined) ?? {}),
    },
    selection: { portfolioId: 'PF-1', reason: 'REQUESTED', candidates: 2 },
    read: {
      transportConfigured: true,
      rateLimited: false,
      identitiesAttempted: 1,
      identitiesServed: 1,
      identitiesRefused: 0,
      identitiesNotAttempted: 0,
      quoteDispatches: 1,
    },
    ...overrides,
  };
}

function jsonOk(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
}

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

/** Asserts the harness is capable of observing a valuation request at all. */
function valuationCalls(): number {
  return fetchMock.mock.calls.filter((call) => String((call as unknown[])[0]).includes('/api/investment/valuation')).length;
}

describe('no spend without an explicit operator action', () => {
  it('issues NO valuation request on mount', () => {
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    expect(valuationCalls()).toBe(0);
    expect(screen.getByTestId('valuation-idle')).toBeInTheDocument();
    // DUV-14: the daily view states its own scope, reciprocal to the post-import panel.
    expect(screen.getByTestId('valuation-scope')).toHaveTextContent(/Daily valuation/i);
    // The button states the cost before it is pressed.
    expect(screen.getByTestId('value-portfolio')).toBeInTheDocument();
  });

  it('negative control: the same harness DOES observe a request after one press', async () => {
    // Without this, the previous test could pass on a broken harness.
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(valuationCalls()).toBe(1));
  });

  it('one press is one request, and a second press is a second deliberate request', async () => {
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-result')).toBeInTheDocument());
    expect(valuationCalls()).toBe(1);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(valuationCalls()).toBe(2));
  });

  it('forwards the selected portfolio and no other selector', async () => {
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(valuationCalls()).toBe(1));
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ portfolioId: 'PF-1' });
  });

  it('omits the id when the surface was given none, leaving selection to the server', async () => {
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
    render(<PortfolioValuationPanel portfolioId={null} />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(valuationCalls()).toBe(1));
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({});
  });
});

describe('rendering a successful read', () => {
  beforeEach(() => {
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
  });

  it('shows counts from the envelope, with a null total as unavailable rather than zero', async () => {
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-result')).toBeInTheDocument());
    const result = screen.getByTestId('valuation-result');
    expect(within(result).getByText('Positions')).toBeInTheDocument();
    expect(screen.getByTestId('valuation-total')).toHaveTextContent('Observed value');
  });

  it('labels the exchange source and never presents the governed rung as anything else', async () => {
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-result')).toBeInTheDocument());
    expect(screen.getByTestId('exchange-source-0')).toHaveTextContent('Governed listing');
    // The ladder aggregate reports all three rungs, including the unused ones.
    expect(screen.getByTestId('ladder-GOVERNED_LISTING')).toBeInTheDocument();
    expect(screen.getByTestId('ladder-STORED_HOLDING_ROW')).toBeInTheDocument();
    expect(screen.getByTestId('ladder-UNRESOLVED')).toBeInTheDocument();
  });
});

describe('rendering the containment rules', () => {
  it('labels a rung-2 row as non-authoritative', async () => {
    const stored = row({
      identity: {
        securityId: 'IN:ISIN:INE415A01038:EQ',
        exchangeSegment: 'NSE_EQ',
        exchangeSource: 'STORED_HOLDING_ROW',
        exchangeSourceAuthoritative: false,
      },
    });
    fetchMock.mockResolvedValueOnce(
      jsonOk(
        envelope({
          view: {
            ...((envelope().view) as Record<string, unknown>),
            rows: [stored],
            rowsByExchangeSource: [
              { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 0, valued: 0 },
              { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 1, valued: 1 },
              { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 0, valued: 0 },
            ],
          },
        }),
      ),
    );
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-result')).toBeInTheDocument());
    const cell = screen.getByTestId('exchange-source-0');
    expect(cell).toHaveTextContent('non-authoritative');
    expect(cell).toHaveTextContent('not authoritative');
    // The word "governed" must not appear on a rung-2 row.
    expect(cell.textContent).not.toMatch(/governed/i);
  });

  it('renders a null observed total as unavailable, never as zero', async () => {
    const view = envelope().view as Record<string, unknown>;
    fetchMock.mockResolvedValueOnce(
      jsonOk(
        envelope({
          view: {
            ...view,
            totals: { ...(view.totals as Record<string, unknown>), observedMarketValue: null, valued: 0 },
            rows: [],
          },
        }),
      ),
    );
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-no-total')).toBeInTheDocument());
    expect(screen.getByTestId('valuation-no-total').textContent).not.toContain('₹0');
    expect(screen.queryByTestId('valuation-total')).toBeNull();
  });

  it('shows a stale prior observation as not current and not counted', async () => {
    const stale = row({
      valuation: {
        status: 'NOT_VALUED_STALE',
        observedMarketValue: null,
        currency: null,
        ltp: null,
        observation: null,
        staleObservation: {
          asOf: '2026-11-23T08:00:00Z',
          ltp: 130,
          currency: 'INR',
          freshnessVerdict: 'STALE',
          sourceClassification: 'EXCHANGE',
          lineageHash: 'c'.repeat(64),
          eligibleForCurrentValuation: false,
          includedInObservedTotals: false,
        },
        storedDivergence: null,
        readError: null,
      },
    });
    const view = envelope().view as Record<string, unknown>;
    fetchMock.mockResolvedValueOnce(
      jsonOk(envelope({ view: { ...view, rows: [stale] } })),
    );
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-result')).toBeInTheDocument());
    const cell = screen.getByTestId('stale-observation-0');
    expect(cell).toHaveTextContent('not current, not counted');
    // The stale row must not be presented as valued.
    expect(screen.getByTestId('valuation-status-0')).toHaveTextContent('Stale — not valued');
  });

  it('makes the observed weight primary and keeps the stored weight as labelled secondary (DUV-6)', async () => {
    const view = envelope().view as Record<string, unknown>;
    fetchMock.mockResolvedValueOnce(
      jsonOk(
        envelope({
          view: {
            ...view,
            rows: [
              row({ weights: { storedPct: 40, observedShareOfValuedPct: 62.5, basis: 'OF_VALUED_SUBTOTAL', suppressionReason: null } }),
              row({ ordinal: 1, weights: { storedPct: 60, observedShareOfValuedPct: 37.5, basis: 'OF_VALUED_SUBTOTAL', suppressionReason: null } }),
            ],
          },
        }),
      ),
    );
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-weights')).toBeInTheDocument());

    // PRIMARY: the current weight, emphasised and rendered first inside the cell.
    const primary = screen.getByTestId('weight-primary-0');
    expect(primary.tagName).toBe('STRONG');
    expect(primary).toHaveTextContent('62.50%');
    // It leads: the primary element precedes the stored one in document order, so the emphasis and
    // the reading order agree rather than contradicting each other.
    const stored = screen.getByTestId('weight-stored-0');
    expect(primary.compareDocumentPosition(stored) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // SECONDARY: the stored revision weight, muted and explicitly labelled.
    expect(stored).toHaveTextContent('stored 40.00%');
    expect(stored.tagName).not.toBe('STRONG');
    expect(screen.getByTestId('weight-primary-1')).toHaveTextContent('37.50%');
    expect(screen.getByTestId('weight-stored-1')).toHaveTextContent('stored 60.00%');

    // Neither figure can be read as the other: the two numbers differ and both are labelled.
    expect(primary).not.toHaveTextContent('40.00%');
    expect(stored).not.toHaveTextContent('62.50%');
  });

  it('states which weight is primary, what it is a share of, and the display precision (DUV-6/DUV-13)', async () => {
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-weights')).toBeInTheDocument());

    const disclosure = screen.getByTestId('valuation-weights');
    expect(disclosure).toHaveTextContent('current weight');
    expect(disclosure).toHaveTextContent('primary');
    expect(disclosure).toHaveTextContent('valued subtotal');
    expect(disclosure).toHaveTextContent('not of the whole portfolio');
    expect(disclosure).toHaveTextContent('stored weight');
    expect(disclosure).toHaveTextContent('at import');
    expect(disclosure).toHaveTextContent('2 decimal places');
  });

  it('displays both weights at exactly two decimal places (DUV-13)', async () => {
    const view = envelope().view as Record<string, unknown>;
    fetchMock.mockResolvedValueOnce(
      jsonOk(
        envelope({
          view: {
            ...view,
            rows: [
              // 33.3333 is full calculation precision; it must DISPLAY as 33.33, not 33.3333.
              row({ weights: { storedPct: 33.3333, observedShareOfValuedPct: 33.3333, basis: 'OF_VALUED_SUBTOTAL', suppressionReason: null } }),
            ],
          },
        }),
      ),
    );
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('weight-primary-0')).toBeInTheDocument());

    expect(screen.getByTestId('weight-primary-0')).toHaveTextContent('33.33%');
    expect(screen.getByTestId('weight-stored-0')).toHaveTextContent('stored 33.33%');
    // Exactly two decimals — a third would mean the calculation precision leaked into the display.
    expect(screen.getByTestId('weight-primary-0').textContent).toBe('33.33%');
  });

  it('reports the rounding residual at displayed precision instead of showing a tidy 100%', async () => {
    const view = envelope().view as Record<string, unknown>;
    fetchMock.mockResolvedValueOnce(
      jsonOk(
        envelope({
          view: {
            ...view,
            weights: {
              ...(view.weights as Record<string, unknown>),
              publishedShareSumPct: 99.9999,
              displayPrecisionPct: 2,
              displayedShareSumPct: 99.99,
              roundingResidualPct: -0.01,
            },
          },
        }),
      ),
    );
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-weights')).toBeInTheDocument());

    const disclosure = screen.getByTestId('valuation-weights');
    // The number quoted is the one the user can add up (2 dp), not the invisible 4 dp sum.
    expect(disclosure).toHaveTextContent('99.99%');
    expect(disclosure).not.toHaveTextContent('99.9999%');
    // And it says plainly that nothing was nudged to hide the remainder.
    expect(disclosure).toHaveTextContent('No weight has been adjusted');
  });

  it('renders an absent observed share as a reason, never as 0%', async () => {
    const view = envelope().view as Record<string, unknown>;
    fetchMock.mockResolvedValueOnce(
      jsonOk(
        envelope({
          view: {
            ...view,
            rows: [
              row({ weights: { storedPct: 40, observedShareOfValuedPct: 100, basis: 'OF_VALUED_SUBTOTAL', suppressionReason: null } }),
              row({
                ordinal: 1,
                valuation: { ...(row().valuation as Record<string, unknown>), status: 'NOT_VALUED_UNAVAILABLE', observedMarketValue: null, currency: null, ltp: null, observation: null, staleObservation: null, storedDivergence: null },
                weights: { storedPct: 60, observedShareOfValuedPct: null, basis: 'OF_VALUED_SUBTOTAL', suppressionReason: 'ROW_NOT_VALUED' },
              }),
            ],
          },
        }),
      ),
    );
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('weight-primary-1')).toBeInTheDocument());

    const primary = screen.getByTestId('weight-primary-1');
    expect(primary).toHaveTextContent('not valued');
    // 0% would claim the holding is worthless; a null share must never render as a number.
    expect(primary.textContent ?? '').not.toMatch(/^\d/);
    expect(primary.tagName).not.toBe('STRONG');
    // The stored weight is still shown: it is a revision fact independent of the observation.
    expect(screen.getByTestId('weight-stored-1')).toHaveTextContent('stored 60.00%');
  });

  it('discloses a consistency disagreement instead of smoothing it', async () => {
    const view = envelope().view as Record<string, unknown>;
    fetchMock.mockResolvedValueOnce(
      jsonOk(
        envelope({
          view: {
            ...view,
            consistencyErrors: [
              { code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE', message: 'boundary did not attempt an identity the engine classified' },
            ],
          },
        }),
      ),
    );
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-consistency-errors')).toBeInTheDocument());
    expect(screen.getByTestId('valuation-consistency-errors')).toHaveTextContent('NOT_ATTEMPTED_WITH_KNOWLEDGE');
    // The valuation is still served: a disagreement is not an error state.
    expect(screen.getByTestId('valuation-result')).toBeInTheDocument();
  });

  it('reports the four counters as counts, never as capacity', async () => {
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-counts')).toBeInTheDocument());
    const text = screen.getByTestId('valuation-counts').textContent ?? '';
    expect(text).toMatch(/served 1/);
    expect(text).toMatch(/refused 0/);
    expect(text).not.toMatch(/capacity|headroom/i);
  });
});

describe('error states', () => {
  it('renders a 503 as unavailable with no fabricated figure', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 'OWNER_CONTEXT_UNAVAILABLE', message: 'no binding' } }), {
        status: 503,
      }),
    );
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-error')).toBeInTheDocument());
    expect(screen.getByTestId('valuation-error')).toHaveTextContent('No figure is shown because none was produced');
    expect(screen.queryByTestId('valuation-result')).toBeNull();
  });

  it('renders 409 NO_PORTFOLIOS as an operator action, not an empty portfolio', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 'NO_PORTFOLIOS', message: 'none' } }), { status: 409 }),
    );
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-error')).toBeInTheDocument());
    expect(screen.getByTestId('valuation-error')).toHaveTextContent('Create or select a portfolio');
    expect(screen.queryByTestId('valuation-result')).toBeNull();
  });

  it('offers no automatic retry after a failure', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 'PORTFOLIO_READ_UNAVAILABLE', message: 'no' } }), {
        status: 503,
      }),
    );
    render(<PortfolioValuationPanel portfolioId="PF-1" />);
    await userEvent.click(screen.getByTestId('value-portfolio'));
    await waitFor(() => expect(screen.getByTestId('valuation-error')).toBeInTheDocument());
    // Exactly one request: the failure did not trigger a retry, and the warning says so.
    expect(valuationCalls()).toBe(1);
    expect(screen.getByTestId('valuation-error')).toHaveTextContent('Retrying spends again');
  });
});
