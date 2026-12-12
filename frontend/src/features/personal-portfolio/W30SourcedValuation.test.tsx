import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { W30SourcedValuation } from './W30SourcedValuation';

const REPORT = {
  schema: 'iips.w13.position-valuation/v1',
  capture: { portfolioId: 'P-1', revision: 4, provenanceDigest: 'a'.repeat(64), capturedAt: '2026-12-10T00:00:00.000Z' },
  evaluatedAt: '2026-12-11T00:00:00.000Z',
  positions: [{ rowId: 'opaque-row', securityId: 'ISIN:INE002A01018:EQ', status: 'VALUED', quantity: 2, observedMarketValue: 201.2, currency: 'INR', storedCurrentPrice: 50, storedMarketValue: 100, observation: { ltp: 100.6, quoteCurrency: 'INR', asOf: '2026-11-06T10:15:00.000Z', receivedAt: '2026-11-06T10:15:00.100Z', evaluatedAt: '2026-11-06T10:15:00.121Z', freshnessVerdict: 'GOOD', sourceClassification: 'FIXTURE_SOURCE_CLASS', providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED' } }],
  totals: { positions: 1, active: 1, inactive: 0, valued: 1, unvaluedActive: 0, identityUnresolved: 0, observedMarketValueTotal: 201.2, perCurrency: [{ currency: 'INR', valuedPositions: 1, observedMarketValue: 201.2 }], mixedCurrencies: false, storedActiveMarketValue: 100, observedCoverageOfStored: 2.012, observedTotalIsPartial: false },
};

afterEach(() => { vi.restoreAllMocks(); });

describe('W-30 sourced valuation panel', () => {
  it('shows sourced observations and stored revision values as distinct, revision-bound fields', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ valuation: REPORT }) } as Response)));
    render(<W30SourcedValuation portfolioId="P-1" revision={4} provenanceDigest={'a'.repeat(64)} />);
    await waitFor(() => expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('201.2'));
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('W13 eligible · GOOD');
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('FIXTURE_SOURCE_CLASS');
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('2026-11-06T10:15:00.000Z');
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('2026-11-06T10:15:00.100Z');
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('2026-11-06T10:15:00.121Z');
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('Not established (legacy marker: SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED)');
    expect(screen.getByTestId('w30-revision-binding')).toHaveTextContent(`revision 4`);
    expect(screen.getByText(/100 \(revision reference\)/)).toBeInTheDocument();
    expect(screen.getByTestId('w30-currency-INR')).toHaveTextContent('1 valued position');
    expect(screen.getByText(/stored\/manual prices above remain revision references/i)).toBeInTheDocument();
  });

  it('refuses to display a fetched response bound to another revision', async () => {
    const wrong = { ...REPORT, capture: { ...REPORT.capture, revision: 3 } };
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ valuation: wrong }) } as Response)));
    render(<W30SourcedValuation portfolioId="P-1" revision={4} provenanceDigest={'a'.repeat(64)} />);
    await waitFor(() => expect(screen.getByText(/belongs to a different persisted revision/)).toBeInTheDocument());
    expect(screen.queryByText('201.2')).not.toBeInTheDocument();
  });

  it('withholds a supplied report completely when its revision binding differs', async () => {
    const wrong = { ...REPORT, capture: { ...REPORT.capture, revision: 3 } };
    render(<W30SourcedValuation portfolioId="P-1" revision={4} provenanceDigest={'a'.repeat(64)} report={wrong} />);
    expect(screen.getByText(/belongs to a different persisted revision/)).toBeInTheDocument();
    expect(screen.queryByText('201.2')).not.toBeInTheDocument();
    expect(screen.queryByTestId('w30-total-summary')).not.toBeInTheDocument();
    expect(screen.queryByTestId('w30-position-opaque-row')).not.toBeInTheDocument();
  });
});
