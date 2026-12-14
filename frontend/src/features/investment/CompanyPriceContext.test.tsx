import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCompanyPriceContext, type CompanyPriceContextView } from '../../api/companyPriceContext';
import CompanyPriceContext from './CompanyPriceContext';

vi.mock('../../api/companyPriceContext', () => ({ fetchCompanyPriceContext: vi.fn() }));

const listing = {
  listingId: 'IN:NSE:INFY:EQ:EQUITY', exchange: 'NSE' as const, symbol: 'INFY', series: 'EQ',
  securityId: 'ISIN:INE009A01021:EQ', sourceRef: 'synthetic identity fixture',
};
const issuerId = 'IN:CIN:L85110KA1981PLC013115';

function context(overrides: Partial<CompanyPriceContextView> = {}): CompanyPriceContextView {
  return {
    status: 'OK', issuerId, identityState: 'RESOLVED', reason: null,
    selectedListing: listing, listingChoices: [listing],
    identityCoverage: {
      sourceClass: 'OPERATOR_SUPPLIED', rosterVersion: 'sha256:roster', listingMapVersion: 'sha256:listings',
      identityAsOf: '2026-12-11', candidateListings: 1, quoteRequested: true,
    },
    quote: {
      outcome: 'CURRENT', securityId: 'ISIN:INE009A01021:EQ',
      value: { companyId: 'EQ_INFY_IN', symbol: 'INFOSYS LIMITED', exchange: 'NSE', currency: 'INR', ltp: 1450.25 },
      asOf: '2026-12-11T10:30:00.000Z', freshness: 'SNAPSHOT', freshnessVerdict: 'GOOD',
      freshnessStatus: {
        domain: 'D01_QUOTES', freshness: 'SNAPSHOT', verdict: 'GOOD', cacheState: 'CURRENT',
        asOf: '2026-12-11T10:30:00.000Z', receivedAt: '2026-12-11T10:30:01.000Z', evaluatedAt: '2026-12-11T10:30:02.000Z',
        timestampEvidence: 'VALID', thresholdSeconds: 900, ageSeconds: 120, staleConcessionActive: false,
        suppressExecution: false, eligibleForUse: true, evidenceAvailable: true, explanation: 'Synthetic status supports eligible use.',
      },
      providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
      provenance: { sourceClassification: 'CANONICAL_MARKET_DATA', dataVersion: 'obs-version', lineageHash: null, vendorTier: 'tier' },
      unavailable: null, unmapped: null, malformedIdentity: null, freshnessStatusFailure: null,
    },
    quoteCoverage: { requestedCount: 1, providerPricedCount: 1, displayedPriceCount: 1, counts: { CURRENT: 1 } },
    observationIdentityMatch: 'MATCHED',
    providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
    ...overrides,
  };
}

function identityContext(overrides: Partial<CompanyPriceContextView> = {}): CompanyPriceContextView {
  const base = context();
  return {
    ...base,
    ...overrides,
    identityCoverage: { ...base.identityCoverage!, ...overrides.identityCoverage, quoteRequested: false },
    quote: null,
    quoteCoverage: null,
    observationIdentityMatch: null,
  };
}

const fetchContext = vi.mocked(fetchCompanyPriceContext);

beforeEach(() => fetchContext.mockReset());

async function renderAndRequestQuote(value: CompanyPriceContextView): Promise<void> {
  fetchContext.mockResolvedValueOnce(identityContext()).mockResolvedValueOnce(value);
  render(<CompanyPriceContext issuerId={issuerId} />);
  expect(fetchContext).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Resolve issuer and listing identity' }));
  await waitFor(() => expect(fetchContext).toHaveBeenCalledTimes(1));
  fireEvent.click(await screen.findByRole('button', { name: 'Request price observation' }));
  await screen.findByRole('button', { name: 'Request updated price observation' });
  expect(fetchContext).toHaveBeenLastCalledWith(issuerId, { listingId: listing.listingId, exchange: 'NSE' }, true);
}

describe('W-32 Company price context presentation', () => {
  it('requires explicit identity resolution and quote action; listing selection makes no request', async () => {
    fetchContext
      .mockResolvedValueOnce(identityContext({
        identityState: 'AMBIGUOUS', reason: 'VENUE_SELECTION_REQUIRED', selectedListing: null,
        listingChoices: [listing, { ...listing, listingId: 'IN:BSE:500209:EQ:EQUITY', exchange: 'BSE', symbol: '500209' }],
        identityCoverage: { sourceClass: 'OPERATOR_SUPPLIED', rosterVersion: 'r', listingMapVersion: 'l', identityAsOf: '2026-12-11', candidateListings: 2, quoteRequested: false },
      }))
      .mockResolvedValueOnce(context());

    render(<CompanyPriceContext issuerId={issuerId} />);
    expect(fetchContext).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Resolve issuer and listing identity' }));
    expect(await screen.findByText(/select an exact venue/i)).toBeTruthy();
    expect(screen.getByTestId('company-price-unrequested')).toBeTruthy();
    expect(fetchContext).toHaveBeenCalledTimes(1);
    expect(fetchContext).toHaveBeenLastCalledWith(issuerId);

    fireEvent.change(screen.getByLabelText('Listing venue'), { target: { value: listing.listingId } });
    expect(fetchContext).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: 'Request price observation' })).toBeTruthy();
    expect(screen.getByTestId('company-price-unrequested')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Request price observation' }));
    await waitFor(() => expect(fetchContext).toHaveBeenCalledTimes(2));
    expect(fetchContext).toHaveBeenLastCalledWith(issuerId, { listingId: listing.listingId, exchange: 'NSE' }, true);
    expect(await screen.findByText(/1450\.25 INR/)).toBeTruthy();
    expect(screen.getByTestId('company-price-value').textContent).toContain('Observation (freshness status supports eligible use)');
  });

  it('makes no identity or quote request on mount, issuer navigation, refresh, or remount', async () => {
    fetchContext.mockResolvedValue(identityContext());
    const view = render(<CompanyPriceContext issuerId={issuerId} />);
    expect(fetchContext).not.toHaveBeenCalled();

    view.rerender(<CompanyPriceContext issuerId={`${issuerId}-next`} />);
    expect(fetchContext).not.toHaveBeenCalled();
    view.unmount();
    render(<CompanyPriceContext issuerId={issuerId} />);
    expect(fetchContext).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Resolve issuer and listing identity' }));
    await waitFor(() => expect(fetchContext).toHaveBeenCalledTimes(1));
    expect(fetchContext).toHaveBeenLastCalledWith(issuerId);
  });

  it('labels a stale observation, its source and asOf separately from provider qualification', async () => {
    await renderAndRequestQuote(context({
      quote: {
        ...context().quote!, outcome: 'STALE', freshness: 'STALE', freshnessVerdict: 'STALE',
        asOf: '2026-12-10T10:00:00.000Z',
      },
    }));
    expect(await screen.findByText(/stale observation: 1450\.25 INR/i)).toBeTruthy();
    expect(screen.getByText('CANONICAL_MARKET_DATA')).toBeTruthy();
    expect(screen.getByText('2026-12-10T10:00:00.000Z')).toBeTruthy();
    expect(screen.getByTestId('company-price-qualification').textContent).toContain('Provider qualification (separate from this observation)');
  });

  it('labels a retained CURRENT outcome without implying currentness or eligibility when status is UNKNOWN', async () => {
    await renderAndRequestQuote(context({
      quote: {
        ...context().quote!,
        freshness: 'UNAVAILABLE', freshnessVerdict: 'UNKNOWN',
        freshnessStatus: {
          domain: 'D01_QUOTES', freshness: 'UNAVAILABLE', verdict: 'UNKNOWN', cacheState: 'NOT_AVAILABLE',
          asOf: null, receivedAt: null, evaluatedAt: '2026-12-11T10:30:02.000Z', timestampEvidence: 'NOT_AVAILABLE',
          thresholdSeconds: 900, ageSeconds: null, staleConcessionActive: false, suppressExecution: true,
          eligibleForUse: false, evidenceAvailable: false, explanation: 'Status evidence is unavailable; eligibility is not established.',
        },
      },
    }));
    expect(await screen.findByText(/retained observation \(freshness status does not establish current use\)/i)).toBeTruthy();
    expect(screen.getByTestId('company-price-freshness-status').textContent).toContain('UNKNOWN');
    expect(screen.getByTestId('company-price-freshness-status').textContent).toContain('suppress execution: true');
    expect(screen.getByTestId('company-price-freshness-status').textContent).toContain('eligible for use: false');
  });

  it('does not treat GOOD status for a different asOf as evidence about the displayed quote', async () => {
    await renderAndRequestQuote(context({
      quote: {
        ...context().quote!,
        asOf: '2026-12-11T10:30:00.000Z',
        freshnessStatus: {
          ...context().quote!.freshnessStatus!,
          asOf: '2026-12-11T10:29:59.000Z',
          verdict: 'GOOD', eligibleForUse: true, suppressExecution: false,
        },
      },
    }));
    expect((await screen.findByTestId('company-price-value')).textContent).toContain('Retained observation (freshness status does not establish current use)');
    expect(screen.getByTestId('company-price-freshness-status').textContent).toContain('GOOD');
    expect(screen.getByTestId('company-price-value').textContent).toContain('INFOSYS LIMITED (not the governed listing symbol)');
    expect(screen.getByTestId('company-price-value').textContent).toContain('EQ_INFY_IN / ISIN:INE009A01021:EQ');
  });

  it('labels unreadable freshness status without promoting a CURRENT outcome', async () => {
    await renderAndRequestQuote(context({
      quote: { ...context().quote!, freshnessStatus: null, freshnessStatusFailure: { code: 'STATUS_UNAVAILABLE', message: 'synthetic read failed' } },
    }));
    expect(await screen.findByText(/retained observation \(freshness status does not establish current use\)/i)).toBeTruthy();
    expect(screen.getByTestId('company-price-freshness-status').textContent).toContain('unreadable or unavailable (STATUS_UNAVAILABLE)');
  });

  it('keeps unresolved and wrong-venue states valueless and explicit', async () => {
    fetchContext.mockResolvedValue(identityContext({
      identityState: 'WRONG_VENUE', reason: 'VENUE_NOT_LISTED_FOR_ISSUER', selectedListing: null,
    }));
    render(<CompanyPriceContext issuerId={issuerId} />);
    fireEvent.click(screen.getByRole('button', { name: 'Resolve issuer and listing identity' }));
    expect(await screen.findByText(/that venue is not an active governed listing/i)).toBeTruthy();
    expect(screen.getByTestId('company-price-unrequested').textContent).toContain('No price observation');
    expect(screen.queryByRole('button', { name: /request .*price observation/i })).toBeNull();
  });
});
