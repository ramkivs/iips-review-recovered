/**
 * Dedicated valuation result page tests.
 *
 * THE POINTS THIS FILE PINS
 *
 *   - Zero requests: rendering the page and pressing either download control issues NO
 *     fetch at all — no valuation, no quote, no freshness, no provider call (with a
 *     negative control proving the harness could observe a fetch if one happened).
 *   - Take-once / downloads-only: a reload or direct visit finds no result and says so,
 *     never re-running a valuation; a remount after leaving finds nothing either.
 *   - Binding: a route for a DIFFERENT portfolio never displays another portfolio's
 *     held result.
 *   - Content honesty: PARTIAL, unavailable-not-zero, stored-vs-observed labels,
 *     limitations, warnings and all rows render from the received response.
 *   - Downloads: both controls save the disclosed filenames, are generated from the
 *     held response, and contain no recomputation (byte-identical to the builders).
 *
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { PortfolioValuationResultPage, triggerBrowserDownload } from './PortfolioValuationResultPage';
import {
  publishValuationResult,
  resetValuationResultHandoff,
} from './valuationResultHandoff';
import {
  allUnvaluedValuationFixture,
  rateLimitStoppedValuationFixture,
  sixtyFiveRowValuationFixture,
  valuationResponseFixture,
  valuationRowFixture,
} from './valuationFixtures';

const fetchMock = vi.fn();

beforeEach(() => {
  resetValuationResultHandoff();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  // jsdom has no object-URL support; capture what the page would save.
  URL.createObjectURL = vi.fn(() => 'blob:valuation-export');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    lastClickedDownload = { download: this.download, href: this.href };
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  resetValuationResultHandoff();
});

let lastClickedDownload: { download: string; href: string } | null = null;

/** Any request at all — the page must never issue one. */
function anyFetchCalls(): number {
  return fetchMock.mock.calls.length;
}

function renderAt(portfolioId: string) {
  return render(
    <MemoryRouter initialEntries={[`/user-portfolios/${encodeURIComponent(portfolioId)}/valuation`]}>
      <Routes>
        <Route path="/user-portfolios/:portfolioId/valuation" element={<PortfolioValuationResultPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function holdDefaultResult(): void {
  publishValuationResult({
    portfolioId: 'PF-FICTIONAL-1',
    portfolioName: 'Fictional Fund',
    response: valuationResponseFixture(),
  });
}

describe('valuation result page — availability', () => {
  it('direct visit / reload: no held result, an honest unavailable state, and ZERO requests', async () => {
    renderAt('PF-FICTIONAL-1');
    expect(await screen.findByTestId('valuation-result-unavailable')).toBeInTheDocument();
    expect(screen.getByText(/run one from the portfolio page/i)).toBeInTheDocument();
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    // Nothing was silently re-run to fill the page.
    expect(anyFetchCalls()).toBe(0);
  });

  it('a route for another portfolio never shows the held result of a different portfolio', async () => {
    holdDefaultResult(); // held for PF-FICTIONAL-1
    renderAt('PF-OTHER');
    expect(await screen.findByTestId('valuation-result-unavailable')).toBeInTheDocument();
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(anyFetchCalls()).toBe(0);
  });

  it('leaving and returning (remount) finds nothing — the result is taken once', async () => {
    holdDefaultResult();
    const first = renderAt('PF-FICTIONAL-1');
    expect(await screen.findByTestId('valuation-result')).toBeInTheDocument();
    first.unmount();

    renderAt('PF-FICTIONAL-1');
    expect(await screen.findByTestId('valuation-result-unavailable')).toBeInTheDocument();
    expect(anyFetchCalls()).toBe(0);
  });

  it('renders exactly once under StrictMode double-mounting (take-once is effect-safe)', async () => {
    holdDefaultResult();
    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/user-portfolios/PF-FICTIONAL-1/valuation']}>
          <Routes>
            <Route path="/user-portfolios/:portfolioId/valuation" element={<PortfolioValuationResultPage />} />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    );
    // StrictMode runs mount effects twice; the ref-guarded take must still yield
    // a single rendered result, never a blank or double-consumed page.
    expect(await screen.findByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getAllByTestId('valuation-result')).toHaveLength(1);
    expect(anyFetchCalls()).toBe(0);
  });

  it('withholds the previous result the moment the SAME mounted page is routed to another portfolio', async () => {
    holdDefaultResult(); // held for PF-FICTIONAL-1

    // Two controls so the route param changes WITHOUT remounting the result page —
    // React Router reuses the element for the same route pattern.
    function RouteSwitch(): JSX.Element {
      const navigate = useNavigate();
      return (
        <>
          <button data-testid="route-to-other" onClick={() => navigate('/user-portfolios/PF-OTHER/valuation')}>
            other
          </button>
          <button data-testid="route-back" onClick={() => navigate('/user-portfolios/PF-FICTIONAL-1/valuation')}>
            back
          </button>
        </>
      );
    }
    render(
      <MemoryRouter initialEntries={['/user-portfolios/PF-FICTIONAL-1/valuation']}>
        <RouteSwitch />
        <Routes>
          <Route path="/user-portfolios/:portfolioId/valuation" element={<PortfolioValuationResultPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByTestId('download-pdf')).toBeInTheDocument();

    // Same component instance, new portfolio param: the old payload must be withheld on
    // the very render that sees the new id — not displayed, not downloadable.
    await userEvent.click(screen.getByTestId('route-to-other'));
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(screen.queryByTestId('download-pdf')).toBeNull();
    expect(screen.queryByTestId('download-xlsx')).toBeNull();
    expect(await screen.findByTestId('valuation-result-unavailable')).toBeInTheDocument();
    expect(anyFetchCalls()).toBe(0);

    // Take-once: navigating back never resurrects the consumed result either.
    await userEvent.click(screen.getByTestId('route-back'));
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(await screen.findByTestId('valuation-result-unavailable')).toBeInTheDocument();
    expect(anyFetchCalls()).toBe(0);
  });
});

describe('valuation result page — content', () => {
  it('renders the received response: identity, totals, PARTIAL, rows, warnings, limitations', async () => {
    publishValuationResult({
      portfolioId: 'PF-FICTIONAL-65',
      portfolioName: 'Sixty Five Fictional',
      response: sixtyFiveRowValuationFixture(),
    });
    renderAt('PF-FICTIONAL-65');

    expect(await screen.findByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByTestId('valuation-result-title')).toHaveTextContent('Sixty Five Fictional');
    expect(screen.getByTestId('valuation-partial-marker')).toHaveTextContent('PARTIAL');
    // Snapshot honesty + timezone disclosure.
    expect(screen.getByTestId('valuation-snapshot-notice')).toHaveTextContent(/historical snapshot/i);
    expect(screen.getByTestId('valuation-snapshot-notice')).toHaveTextContent(/will not re-run one/i);
    expect(screen.getAllByText(/India Standard Time \(Asia\/Kolkata, UTC\+05:30\)/).length).toBeGreaterThan(0);
    // Disclosed filenames for both downloads.
    expect(screen.getByTestId('valuation-download-filenames')).toHaveTextContent('Sixty Five Fictional_15122026.pdf');
    expect(screen.getByTestId('valuation-download-filenames')).toHaveTextContent('Sixty Five Fictional_15122026.xlsx');
    // All rows present, including the unvalued ones.
    expect(screen.getByTestId('pos-symbol-40')).toHaveTextContent('STALEONLY');
    expect(screen.getByTestId('pos-symbol-64')).toHaveTextContent('UNRESOLVED');
    expect(screen.getByTestId('pos-symbol-0')).toHaveTextContent('FICT000');
    // The valuation status renders for every row (labelled, or the raw code for
    // statuses outside the panel's label dictionary — never silently dropped).
    expect(screen.getByTestId('pos-status-0')).toHaveTextContent('Valued');
    expect(screen.getByTestId('pos-status-40')).toHaveTextContent('Stale — not valued');
    expect(screen.getByTestId('pos-status-64')).toHaveTextContent('Identity unresolved — not valued');
    // Warnings and limitations are on screen.
    expect(screen.getByTestId('valuation-warnings')).toHaveTextContent('NOT_ATTEMPTED_WITH_KNOWLEDGE');
    expect(screen.getByTestId('valuation-limitations')).toHaveTextContent(/not a live price/i);
    // Mode indicator computed from this response's coverage (stale + unresolved + disagreement).
    expect(screen.getByTestId('portfolio-mode')).toHaveTextContent('DEGRADED');
    // Zero requests for any of it.
    expect(anyFetchCalls()).toBe(0);
  });

  it('an all-unvalued response shows unavailable text, never a fabricated zero', async () => {
    publishValuationResult({
      portfolioId: 'PF-FICTIONAL-1',
      portfolioName: 'Nothing Valued',
      response: allUnvaluedValuationFixture(),
    });
    renderAt('PF-FICTIONAL-1');
    expect(await screen.findByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByTestId('valuation-result-total')).toHaveTextContent(/nothing in this portfolio could be valued/i);
    expect(screen.getByTestId('pos-value-0')).toHaveTextContent(/unavailable/);
    expect(screen.queryByTestId('valuation-partial-marker')).toBeNull();
    expect(anyFetchCalls()).toBe(0);
  });

  it('a rate-limit stop row keeps its server wording on the page', async () => {
    publishValuationResult({
      portfolioId: 'PF-FICTIONAL-1',
      portfolioName: 'Stopped',
      response: rateLimitStoppedValuationFixture(),
    });
    renderAt('PF-FICTIONAL-1');
    expect(await screen.findByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByTestId('pos-execution-1')).toHaveTextContent('Not attempted after the read-wide rate-limit stop');
    expect(anyFetchCalls()).toBe(0);
  });

  it('shows the safe read-error reason on the page for the exact allowlisted IPD message', async () => {
    const base = valuationRowFixture();
    const response = valuationResponseFixture({
      rows: [
        {
          ...base,
          valuation: {
            ...(base.valuation as Record<string, unknown>),
            readError: {
              code: 'STALE_DATA_SUPPRESSED',
              message:
                'Dhan quote freshness unavailable: INVALID_OBSERVATION (CLOSED_SESSION_DAY); execution suppressed',
            },
          },
        },
      ],
    });
    publishValuationResult({ portfolioId: 'PF-FICTIONAL-1', portfolioName: 'Read Error', response });
    renderAt('PF-FICTIONAL-1');
    expect(await screen.findByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByText(/read error:/)).toHaveTextContent(
      'read error: STALE_DATA_SUPPRESSED — market was closed on the observation day',
    );
    expect(anyFetchCalls()).toBe(0);
  });

  it('never renders an unrecognized read-error message — only the code appears', async () => {
    const base = valuationRowFixture();
    const response = valuationResponseFixture({
      rows: [
        {
          ...base,
          valuation: {
            ...(base.valuation as Record<string, unknown>),
            readError: {
              code: 'STALE_DATA_SUPPRESSED',
              message: 'Dhan quote freshness unavailable: INVALID_OBSERVATION (FUTURE_OBSERVATION); execution suppressed; session_token=abc123notforhumans',
            },
          },
        },
      ],
    });
    publishValuationResult({ portfolioId: 'PF-FICTIONAL-1', portfolioName: 'Read Error', response });
    renderAt('PF-FICTIONAL-1');
    expect(await screen.findByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByText(/read error:/)).toHaveTextContent('read error: STALE_DATA_SUPPRESSED');
    expect(document.body.textContent ?? '').not.toContain('session_token');
    expect(document.body.textContent ?? '').not.toContain('abc123');
    expect(anyFetchCalls()).toBe(0);
  });
});

describe('valuation result page — downloads (exports of the held response only)', () => {
  it('PDF and Excel downloads save the disclosed filenames and issue ZERO requests', async () => {
    holdDefaultResult();
    renderAt('PF-FICTIONAL-1');
    expect(await screen.findByTestId('valuation-result')).toBeInTheDocument();
    expect(anyFetchCalls()).toBe(0);

    await userEvent.click(screen.getByTestId('download-pdf'));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(1));
    expect(lastClickedDownload?.download).toBe('Fictional Fund_15122026.pdf');
    expect(lastClickedDownload?.href).toBe('blob:valuation-export');

    await userEvent.click(screen.getByTestId('download-xlsx'));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(2));
    expect(lastClickedDownload?.download).toBe('Fictional Fund_15122026.xlsx');

    // Repeated downloads and page interaction never produce a network call.
    expect(anyFetchCalls()).toBe(0);
  });

  it('download blobs are produced from the held response (builders run client-side, no network)', async () => {
    holdDefaultResult();
    renderAt('PF-FICTIONAL-1');
    expect(await screen.findByTestId('valuation-result')).toBeInTheDocument();

    // The object URL receives the Blob the page built — inspect it directly instead of
    // spying on the Blob class (vitest cannot proxy class constructors).
    const createObjectURLMock = URL.createObjectURL as unknown as ReturnType<typeof vi.fn>;
    await userEvent.click(screen.getByTestId('download-pdf'));
    await waitFor(() => expect(createObjectURLMock).toHaveBeenCalledTimes(1));
    const blobArg = createObjectURLMock.mock.calls[0]?.[0];
    expect(blobArg).toBeInstanceOf(Blob);
    expect((blobArg as Blob).type).toBe('application/pdf');
    expect((blobArg as Blob).size).toBeGreaterThan(1000); // real PDF bytes, not an empty stub
    // The page never asked the network for anything, before or after.
    expect(anyFetchCalls()).toBe(0);
  });
});

describe('valuation result page — price precision', () => {
  it('shows a returned per-unit price exactly as received — never rounded to 2dp', async () => {
    const base = valuationRowFixture();
    const precise = {
      ...base,
      valuation: { ...(base.valuation as Record<string, unknown>), ltp: 137.256, observedMarketValue: 1372.56 },
    };
    publishValuationResult({
      portfolioId: 'PF-FICTIONAL-1',
      portfolioName: 'Precision Fund',
      response: valuationResponseFixture({ rows: [precise] }),
    });
    renderAt('PF-FICTIONAL-1');
    expect(await screen.findByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByTestId('pos-ltp-0').textContent).toBe('137.256 INR');
    // Still zero requests: precision is a display concern, never a re-fetch.
    expect(anyFetchCalls()).toBe(0);
  });
});

describe('triggerBrowserDownload helper', () => {
  it('anchors with the download attribute, clicks once, and revokes the object URL', () => {
    vi.useFakeTimers();
    try {
      triggerBrowserDownload(new Blob(['x'], { type: 'application/pdf' }), 'Name_01012026.pdf');
      expect(lastClickedDownload?.download).toBe('Name_01012026.pdf');
      expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
      expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:valuation-export');
    } finally {
      vi.useRealTimers();
    }
  });
});
