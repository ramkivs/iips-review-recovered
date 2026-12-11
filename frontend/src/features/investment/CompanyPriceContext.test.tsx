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
      outcome: 'CURRENT',
      value: { companyId: issuerId, symbol: 'INFY', exchange: 'NSE', currency: 'INR', ltp: 1450.25 },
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

const fetchContext = vi.mocked(fetchCompanyPriceContext);

beforeEach(() => fetchContext.mockReset());

describe('W-32 Company price context presentation', () => {
  it('does not display a price for ambiguous identity until an exact listed venue is selected', async () => {
    fetchContext
      .mockResolvedValueOnce(context({
        identityState: 'AMBIGUOUS', reason: 'VENUE_SELECTION_REQUIRED', selectedListing: null,
        listingChoices: [listing, { ...listing, listingId: 'IN:BSE:500209:EQ:EQUITY', exchange: 'BSE', symbol: '500209' }],
        quote: null, quoteCoverage: null, observationIdentityMatch: null,
        identityCoverage: { sourceClass: 'OPERATOR_SUPPLIED', rosterVersion: 'r', listingMapVersion: 'l', identityAsOf: '2026-12-11', candidateListings: 2, quoteRequested: false },
      }))
      .mockResolvedValueOnce(context());

    render(<CompanyPriceContext issuerId={issuerId} />);
    expect(await screen.findByText(/select an exact venue/i)).toBeTruthy();
    expect(screen.getByTestId('company-price-unrequested')).toBeTruthy();
    expect(fetchContext).toHaveBeenCalledTimes(1);
    expect(fetchContext).toHaveBeenLastCalledWith(issuerId, undefined);

    fireEvent.change(screen.getByLabelText('Listing venue'), { target: { value: listing.listingId } });
    await waitFor(() => expect(fetchContext).toHaveBeenCalledTimes(2));
    expect(fetchContext).toHaveBeenLastCalledWith(issuerId, { listingId: listing.listingId, exchange: 'NSE' });
    expect(await screen.findByText(/1450\.25 INR/)).toBeTruthy();
  });

  it('labels a stale observation, its source and asOf separately from provider qualification', async () => {
    fetchContext.mockResolvedValue(context({
      quote: {
        ...context().quote!, outcome: 'STALE', freshness: 'STALE', freshnessVerdict: 'STALE',
        asOf: '2026-12-10T10:00:00.000Z',
      },
    }));
    render(<CompanyPriceContext issuerId={issuerId} />);
    expect(await screen.findByText(/stale observation: 1450\.25 INR/i)).toBeTruthy();
    expect(screen.getByText('CANONICAL_MARKET_DATA')).toBeTruthy();
    expect(screen.getByText('2026-12-10T10:00:00.000Z')).toBeTruthy();
    expect(screen.getByTestId('company-price-qualification').textContent).toContain('Provider qualification (separate from this observation)');
  });

  it('labels a retained CURRENT outcome without implying currentness or eligibility when status is UNKNOWN', async () => {
    fetchContext.mockResolvedValue(context({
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
    render(<CompanyPriceContext issuerId={issuerId} />);
    expect(await screen.findByText(/retained observation \(freshness status does not establish current use\)/i)).toBeTruthy();
    expect(screen.getByTestId('company-price-freshness-status').textContent).toContain('UNKNOWN');
    expect(screen.getByTestId('company-price-freshness-status').textContent).toContain('suppress execution: true');
    expect(screen.getByTestId('company-price-freshness-status').textContent).toContain('eligible for use: false');
  });

  it('labels unreadable freshness status without promoting a CURRENT outcome', async () => {
    fetchContext.mockResolvedValue(context({
      quote: { ...context().quote!, freshnessStatus: null, freshnessStatusFailure: { code: 'STATUS_UNAVAILABLE', message: 'synthetic read failed' } },
    }));
    render(<CompanyPriceContext issuerId={issuerId} />);
    expect(await screen.findByText(/retained observation \(freshness status does not establish current use\)/i)).toBeTruthy();
    expect(screen.getByTestId('company-price-freshness-status').textContent).toContain('unreadable or unavailable (STATUS_UNAVAILABLE)');
  });

  it('keeps unresolved and wrong-venue states valueless and explicit', async () => {
    fetchContext.mockResolvedValue(context({
      identityState: 'WRONG_VENUE', reason: 'VENUE_NOT_LISTED_FOR_ISSUER', selectedListing: null,
      quote: null, quoteCoverage: null, observationIdentityMatch: null,
    }));
    render(<CompanyPriceContext issuerId={issuerId} />);
    expect(await screen.findByText(/that venue is not an active governed listing/i)).toBeTruthy();
    expect(screen.getByTestId('company-price-unrequested').textContent).toContain('No price observation');
  });
});
