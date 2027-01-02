import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { CloseReferenceValuationReport } from '../../../server/user-portfolio/closeReferenceValuation';
import { AfterHoursCloseReference } from './AfterHoursCloseReference';

afterEach(() => { vi.restoreAllMocks(); });

function report(): CloseReferenceValuationReport {
  const withheld = {
    rowId: 'fixture-row-2', securityId: 'ISIN:INE009A01021:EQ', listingId: 'SYNTH-LIST-B', status: 'BAR_UNAVAILABLE' as const,
    reason: 'No bar for the latest completed session; no previous date fallback.', quantity: 1,
    storedMarketValue: 50, closePrice: null, observedReferenceValue: null, currency: null,
    source: 'SYNTHETIC_FIXTURE_ONLY' as const, sessionDate: '2026-11-06', retrievedAt: null,
    datasetVersion: 'fixture-v1', contentDigest: 'a'.repeat(64), adjustmentBasis: null,
    corporateActionVersion: null, limitations: ['synthetic fixture'],
  };
  return {
    schema: 'iips.w30.completed-close-reference/v1',
    capture: { portfolioId: 'SYNTHETIC-PORTFOLIO', revision: 3, provenanceDigest: 'b'.repeat(64), capturedAt: '2026-11-06T09:00:00.000Z' },
    evaluatedAt: '2026-11-06T10:05:00.000Z', requestedThroughDate: '2026-11-06',
    source: 'SYNTHETIC_FIXTURE_ONLY', sourceVersion: 'fixture-v1', sourceDigest: 'a'.repeat(64),
    sourceLimitations: ['Synthetic fixture only; not official close evidence.'],
    calendar: { calendarId: 'fixture-calendar', version: 'calendar-v1', digest: 'c'.repeat(64), source: 'synthetic calendar' },
    listingMapBinding: { version: 'listing-v1', digest: 'd'.repeat(64) },
    closeClassification: 'DAILY_BAR_REFERENCE_NOT_INDEPENDENTLY_CERTIFIED_AS_OFFICIAL_EXCHANGE_CLOSE',
    positions: [
      {
        rowId: 'fixture-row-1', securityId: 'ISIN:INE002A01018:EQ', listingId: 'SYNTH-LIST-A', status: 'REFERENCE_VALUED',
        reason: 'Synthetic completed daily bar; reference only.', quantity: 2, storedMarketValue: 100,
        closePrice: 100, observedReferenceValue: 200, currency: 'INR', source: 'SYNTHETIC_FIXTURE_ONLY',
        sessionDate: '2026-11-06', retrievedAt: '2026-11-06T10:03:00.000Z', datasetVersion: 'fixture-v1',
        contentDigest: 'a'.repeat(64), adjustmentBasis: 'RAW_UNADJUSTED', corporateActionVersion: 'actions-v1', limitations: ['fictional'],
      },
      withheld,
    ],
    totals: {
      positions: 2, active: 2, inactive: 0, valued: 1, unvaluedActive: 1, observedReferenceTotal: 200,
      mixedCurrencies: false, mixedSessionDates: false, isPartial: true,
      groups: [{ currency: 'INR', sessionDate: '2026-11-06', positions: 1, value: 200 }],
    },
  };
}

describe('after-hours completed-close reference view', () => {
  it('does not request quotes or history when shown or when source details are expanded', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<AfterHoursCloseReference />);
    expect(screen.getByText(/Reference only — not live, not an execution price/i)).toBeInTheDocument();
    expect(screen.getByText(/No qualified close source is enabled/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Source choices and evidence still required'));
    expect(screen.getByText(/Dhan daily history: not enabled here/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows no load button without a portfolioId (inert default)', () => {
    render(<AfterHoursCloseReference />);
    expect(screen.queryByRole('button', { name: /load completed-close reference/i })).toBeNull();
  });

  it('fetches the retained-snapshot reference only after an explicit press', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ closeReference: report() }) }));
    vi.stubGlobal('fetch', fetchMock);
    render(<AfterHoursCloseReference portfolioId="pf-1" />);
    expect(screen.getByText(/No qualified close source is enabled/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /load completed-close reference/i }));
    expect(await screen.findByTestId('close-reference-capture')).toHaveTextContent('SYNTHETIC_FIXTURE_ONLY');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/user-portfolios/pf-1/close-reference', {
      headers: { Accept: 'application/json' },
    });
  });

  it('renders fictional source, revision, date, limitations, and withheld rows without implying official-close status', () => {
    render(<AfterHoursCloseReference report={report()} />);
    expect(screen.getByTestId('close-reference-capture')).toHaveTextContent('SYNTHETIC_FIXTURE_ONLY');
    expect(screen.getByTestId('close-reference-capture')).toHaveTextContent('2026-11-06');
    expect(screen.getByTestId('close-reference-total')).toHaveTextContent('Observed reference total (partial): 200');
    expect(screen.getByTestId('close-reference-fixture-row-2')).toHaveTextContent('BAR_UNAVAILABLE');
    expect(screen.getByTestId('after-hours-close-reference')).toHaveTextContent('not independently certified as an official exchange close');
  });
});
