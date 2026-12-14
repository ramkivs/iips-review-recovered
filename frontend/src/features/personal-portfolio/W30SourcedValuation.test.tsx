/**
 * W-30 sourced valuation panel — behaviour after `DUV-15` (decided 2026-12-12).
 *
 * THE POINT OF THIS FILE
 *   The panel used to read on mount. A mount-time read can dispatch vendor quote requests, so it
 *   spent market-data budget merely by opening a portfolio. `DUV-15` made the read
 *   operator-initiated. The first test below is the one that matters most, and it carries a
 *   negative control proving the harness would have caught the old behaviour.
 *
 * Everything about revision binding is unchanged and is re-asserted here, because a change to the
 * trigger must not weaken the binding: a report from another revision is still withheld, whether
 * it was fetched or supplied.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { W30SourcedValuation } from './W30SourcedValuation';

const REPORT = {
  schema: 'iips.w13.position-valuation/v1',
  requestAccounting: {
    positionsConsidered: 1, activePositionsConsidered: 1, uniqueResolvedIdentitiesConsidered: 1,
    duplicateActivePositions: 0, requestsSubmittedToW29Boundary: 1, ipdQuoteRequestAttempts: 1,
    rateLimitedResponses: 0, notAttemptedAfterRateLimit: 0, otherUnavailableOutcomes: 0,
    quoteObservationsReturned: 1, w13EligibleUniqueObservations: 1, valuedPositions: 1,
    unvaluedActivePositions: 0, transportConfigured: true, transportFailureCode: null,
    vendorRequestCount: 'UNKNOWN', rateLimitDisclosure: null,
  },
  capture: { portfolioId: 'P-1', revision: 4, provenanceDigest: 'a'.repeat(64), capturedAt: '2026-12-10T00:00:00.000Z' },
  evaluatedAt: '2026-12-11T00:00:00.000Z',
  positions: [{ rowId: 'opaque-row', securityId: 'ISIN:INE002A01018:EQ', status: 'VALUED', quantity: 2, observedMarketValue: 201.2, currency: 'INR', storedCurrentPrice: 50, storedMarketValue: 100, observation: { ltp: 100.6, quoteCurrency: 'INR', asOf: '2026-11-06T10:15:00.000Z', receivedAt: '2026-11-06T10:15:00.100Z', evaluatedAt: '2026-11-06T10:15:00.121Z', freshnessVerdict: 'GOOD', sourceClassification: 'FIXTURE_SOURCE_CLASS', providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED' } }],
  totals: { positions: 1, active: 1, inactive: 0, valued: 1, unvaluedActive: 0, identityUnresolved: 0, observedMarketValueTotal: 201.2, perCurrency: [{ currency: 'INR', valuedPositions: 1, observedMarketValue: 201.2 }], mixedCurrencies: false, storedActiveMarketValue: 100, observedCoverageOfStored: 2.012, observedTotalIsPartial: false },
};

const fetchMock = vi.fn();

function ok(report: unknown) {
  return { ok: true, status: 200, json: () => Promise.resolve({ valuation: report }) } as Response;
}

/** How many valuation reads this harness has seen. Lets "did not spend" be asserted. */
function valuationCalls(): number {
  return fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/valuation')).length;
}

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); });

describe('DUV-15 — the read is operator-initiated', () => {
  it('issues NO valuation request on mount', () => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(() => Promise.resolve(ok(REPORT)));
    vi.stubGlobal('fetch', fetchMock);

    render(<W30SourcedValuation portfolioId="P-1" revision={4} provenanceDigest={'a'.repeat(64)} />);

    expect(valuationCalls()).toBe(0);
    expect(screen.getByTestId('w30-request-valuation')).toBeInTheDocument();
    // The cost is stated before the button is pressed.
    expect(screen.getByTestId('w30-idle')).toHaveTextContent(/spend market-data budget/i);
  });

  it('NEGATIVE CONTROL: the same harness DOES observe a request after one press', async () => {
    // Without this, the mount test would also pass on a broken harness that could never fetch.
    fetchMock.mockReset();
    fetchMock.mockImplementation(() => Promise.resolve(ok(REPORT)));
    vi.stubGlobal('fetch', fetchMock);

    render(<W30SourcedValuation portfolioId="P-1" revision={4} provenanceDigest={'a'.repeat(64)} />);
    await userEvent.click(screen.getByTestId('w30-request-valuation'));
    await waitFor(() => expect(valuationCalls()).toBe(1));
  });

  it('one press is one request; a second press is a second deliberate request', async () => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(() => Promise.resolve(ok(REPORT)));
    vi.stubGlobal('fetch', fetchMock);

    render(<W30SourcedValuation portfolioId="P-1" revision={4} provenanceDigest={'a'.repeat(64)} />);
    await userEvent.click(screen.getByTestId('w30-request-valuation'));
    await waitFor(() => expect(valuationCalls()).toBe(1));
    await waitFor(() => expect(screen.getByTestId('w30-position-opaque-row')).toBeInTheDocument());
    await userEvent.click(screen.getByTestId('w30-request-valuation'));
    // The second press must RE-ISSUE. Asserting only that the row is still on screen would pass
    // even if the press did nothing, because the first result is still rendered.
    await waitFor(() => expect(valuationCalls()).toBe(2));
  });

  it('a revision change withdraws the request: the new revision needs its own press', async () => {
    // A different revision is a different, separately-priced read. Carrying the press across would
    // spend on a revision the operator never asked about.
    fetchMock.mockReset();
    fetchMock.mockImplementation(() => Promise.resolve(ok(REPORT)));
    vi.stubGlobal('fetch', fetchMock);

    const { rerender } = render(
      <W30SourcedValuation portfolioId="P-1" revision={4} provenanceDigest={'a'.repeat(64)} />,
    );
    await userEvent.click(screen.getByTestId('w30-request-valuation'));
    await waitFor(() => expect(valuationCalls()).toBe(1));

    rerender(<W30SourcedValuation portfolioId="P-1" revision={5} provenanceDigest={'b'.repeat(64)} />);
    // No new read was issued for revision 5 without a press.
    expect(valuationCalls()).toBe(1);
    expect(screen.getByTestId('w30-request-valuation')).toBeInTheDocument();
  });

  it('never fetches when a report is supplied, pressed or not (post-import confirmation path)', () => {
    // This is the Broker Import mount: the parent already did an independent readback and hands the
    // report in. There is no button and no request.
    fetchMock.mockReset();
    fetchMock.mockImplementation(() => Promise.resolve(ok(REPORT)));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <W30SourcedValuation
        portfolioId="P-1"
        revision={4}
        provenanceDigest={'a'.repeat(64)}
        report={REPORT as never}
      />,
    );
    expect(valuationCalls()).toBe(0);
    expect(screen.queryByTestId('w30-request-valuation')).not.toBeInTheDocument();
    expect(screen.getByTestId('w30-position-opaque-row')).toBeInTheDocument();
  });
});

describe('W-30 sourced valuation — rendering unchanged', () => {
  it('shows sourced observations and stored revision values as distinct, revision-bound fields', async () => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(() => Promise.resolve(ok(REPORT)));
    vi.stubGlobal('fetch', fetchMock);

    render(<W30SourcedValuation portfolioId="P-1" revision={4} provenanceDigest={'a'.repeat(64)} />);
    await userEvent.click(screen.getByTestId('w30-request-valuation'));

    await waitFor(() => expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('201.2'));
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('W13 eligible observation · GOOD');
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('FIXTURE_SOURCE_CLASS');
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('2026-11-06T10:15:00.000Z');
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('2026-11-06T10:15:00.100Z');
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('2026-11-06T10:15:00.121Z');
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('Not established (legacy marker: SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED)');
    expect(screen.getByTestId('w30-revision-binding')).toHaveTextContent(`revision 4`);
    expect(screen.getByText(/100 \(revision reference\)/)).toBeInTheDocument();
    expect(screen.getByTestId('w30-currency-INR')).toHaveTextContent('1 valued position');
    // DUV-14: the surface states its own scope, so it is never mistaken for the daily view.
    expect(screen.getByTestId('w30-scope')).toHaveTextContent(/committed revision/i);
    expect(screen.getByText(/stored\/manual prices above remain revision references/i)).toBeInTheDocument();
  });

  it('refuses to display a fetched response bound to another revision', async () => {
    const wrong = { ...REPORT, capture: { ...REPORT.capture, revision: 3 } };
    fetchMock.mockReset();
    fetchMock.mockImplementation(() => Promise.resolve(ok(wrong)));
    vi.stubGlobal('fetch', fetchMock);

    render(<W30SourcedValuation portfolioId="P-1" revision={4} provenanceDigest={'a'.repeat(64)} />);
    await userEvent.click(screen.getByTestId('w30-request-valuation'));

    await waitFor(() => expect(screen.getByText(/belongs to a different persisted revision/)).toBeInTheDocument());
    expect(screen.queryByText('201.2')).not.toBeInTheDocument();
  });

  it('withholds a supplied report completely when its revision binding differs, and never falls back to fetching', () => {
    // A mismatched supplied report must NOT be quietly replaced by a fetch: that would turn a
    // readback mismatch into a spend, and would hide the mismatch behind a fresh read.
    fetchMock.mockReset();
    fetchMock.mockImplementation(() => Promise.resolve(ok(REPORT)));
    vi.stubGlobal('fetch', fetchMock);

    const wrong = { ...REPORT, capture: { ...REPORT.capture, revision: 3 } };
    render(<W30SourcedValuation portfolioId="P-1" revision={4} provenanceDigest={'a'.repeat(64)} report={wrong as never} />);
    expect(valuationCalls()).toBe(0);
    expect(screen.getByText(/belongs to a different persisted revision/)).toBeInTheDocument();
    expect(screen.queryByText('201.2')).not.toBeInTheDocument();
    expect(screen.queryByTestId('w30-total-summary')).not.toBeInTheDocument();
    expect(screen.queryByTestId('w30-position-opaque-row')).not.toBeInTheDocument();
  });

  it('surfaces a read failure without substituting a stored price', async () => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(() => Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve({}) } as Response));
    vi.stubGlobal('fetch', fetchMock);

    render(<W30SourcedValuation portfolioId="P-1" revision={4} provenanceDigest={'a'.repeat(64)} />);
    await userEvent.click(screen.getByTestId('w30-request-valuation'));

    await waitFor(() => expect(screen.getByText(/Sourced valuation unavailable/)).toBeInTheDocument());
    // The stored value is still shown only as a revision reference, never as an observed figure.
    expect(screen.queryByTestId('w30-position-opaque-row')).not.toBeInTheDocument();
  });
});
