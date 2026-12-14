import { afterEach, describe, expect, it, vi } from 'vitest';
import { companyPriceContextPath, fetchCompanyPriceContext } from './companyPriceContext';

const issuerId = 'IN:CIN:L85110KA1981PLC013115';
const listing = { listingId: 'IN:NSE:INFY:EQ:EQUITY', exchange: 'NSE' as const };

afterEach(() => vi.unstubAllGlobals());

describe('W-32 company price context route intent', () => {
  it('uses identity-only GETs for mount, navigation, refresh, and selection reads', () => {
    expect(companyPriceContextPath(issuerId)).toBe('/api/investment/company/IN%3ACIN%3AL85110KA1981PLC013115/price-context');
    expect(companyPriceContextPath(issuerId, listing)).toBe(
      '/api/investment/company/IN%3ACIN%3AL85110KA1981PLC013115/price-context?listingId=IN%3ANSE%3AINFY%3AEQ%3AEQUITY&exchange=NSE',
    );
  });

  it('uses POST only for a deliberate request tied to an exact listing', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ status: 'OK' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await fetchCompanyPriceContext(issuerId);
    await fetchCompanyPriceContext(issuerId, listing, true);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/investment/company/IN%3ACIN%3AL85110KA1981PLC013115/price-context',
      expect.objectContaining({ method: 'GET', credentials: 'omit' }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/investment/company/IN%3ACIN%3AL85110KA1981PLC013115/price-context?listingId=IN%3ANSE%3AINFY%3AEQ%3AEQUITY&exchange=NSE',
      expect.objectContaining({ method: 'POST', credentials: 'omit' }),
    );
  });

  it('refuses an explicit quote request without an exact listing before issuing any request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchCompanyPriceContext(issuerId, undefined, true)).rejects.toThrow(/exact governed listing/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
