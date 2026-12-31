/**
 * Venue selection — a dual-listed security must not have its venue chosen by series matching.
 *
 * ASK Automotive (`INE491J01022`) is listed on both exchanges: NSE `ASKAUTOLTD` in series `EQ`, and
 * BSE scrip `544022` in group `B`. The broker row for the holding carries series `B` and no exchange.
 * Before this change the ISIN path narrowed by series first, so `B` could either select the wrong
 * venue or produce an `AMBIGUOUS_LISTING` that named no remedy.
 *
 * The rules pinned here:
 *   1. An observed `exchange` narrows the venue BEFORE series is consulted.
 *   2. An observed series that exists on exactly one venue identifies that venue (series are
 *      exchange-typed since W04 D4-c: `B` is a BSE group and is never an NSE series).
 *   3. A series that exists on more than one venue identifies nothing; the venue symbol breaks the
 *      tie, and without one the resolution fails closed and says how to disambiguate.
 *   4. Declared series variants keep working, but only inside their own listing's venue.
 *   5. A single-venue security resolves exactly as it did before, with or without an exchange.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { buildBinding, resolveIdentity, type ResolveContext } from '../../src/investment/identity/resolver';
import { loadIdentitySources, type IdentitySourceTexts } from '../../src/investment/identity/sources';
import type { IdentityInput, ListingMapEntry } from '../../src/investment/identity/types';

const AS_OF = '2026-11-27';
const ASK_ISIN = 'INE491J01022';
const ASK_NSE = 'IN:NSE:ASKAUTOLTD:EQ:EQUITY';
const ASK_BSE = 'IN:BSE:544022:B:EQUITY';

const DUAL_ISIN = 'INE002A01018';
const DUAL_NSE = 'IN:NSE:DUALCO:EQ:EQUITY';
const DUAL_BSE = 'IN:BSE:500001:EQ:EQUITY';

const SOLO_ISIN = 'INE009A01021';
const SOLO_NSE = 'IN:NSE:SOLOCO:EQ:EQUITY';

interface ListingSpec {
  readonly listingId: string;
  readonly securityId: string;
  readonly issuerId: string;
  readonly exchange: 'NSE' | 'BSE';
  readonly symbol: string;
  readonly series: string;
  readonly seriesVariants?: readonly string[];
}

function listing(spec: ListingSpec): ListingMapEntry {
  return {
    listingId: spec.listingId,
    securityId: spec.securityId,
    issuerId: spec.issuerId,
    exchange: spec.exchange,
    symbol: spec.symbol,
    series: spec.series,
    instrumentType: 'EQUITY',
    effectiveFrom: '2020-01-01',
    effectiveTo: null,
    sourceRef: 'venue-selection test source',
    ...(spec.exchange === 'BSE' ? { bseScripCode: spec.symbol } : {}),
    ...(spec.seriesVariants === undefined ? {} : { seriesVariants: spec.seriesVariants }),
  } as ListingMapEntry;
}

const ISSUERS = [
  { issuerId: `IN:EQISIN:${ASK_ISIN}`, equityIsin: ASK_ISIN, legalName: 'ASK Automotive Limited' },
  { issuerId: `IN:EQISIN:${DUAL_ISIN}`, equityIsin: DUAL_ISIN, legalName: 'Dual Listed Limited' },
  { issuerId: `IN:EQISIN:${SOLO_ISIN}`, equityIsin: SOLO_ISIN, legalName: 'Single Venue Limited' },
];

const SECURITIES = [ASK_ISIN, DUAL_ISIN, SOLO_ISIN].map((isin) => ({
  securityId: `IN:ISIN:${isin}`,
  issuerId: `IN:EQISIN:${isin}`,
  isin,
  instrumentType: 'EQUITY',
  status: 'ASSESSABLE',
  industryClassification: { taxonomy: 'NSE_INDUSTRY_CLASSIFICATION', classificationAsOf: '2026-01-01', macroEconomy: 'SYNTHETIC', sector: 'SYNTHETIC', industry: 'SYNTHETIC', basicIndustry: 'SYNTHETIC' },
}));

function sourcesWith(entries: readonly ListingSpec[]): ResolveContext['sources'] {
  const texts: IdentitySourceTexts = {
    roster: JSON.stringify({ schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1', rosterLabel: 'venue-selection', issuers: ISSUERS, securities: SECURITIES }),
    listingMap: JSON.stringify({
      schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1',
      entries: entries.map(listing),
    }),
    corporateActions: JSON.stringify({ schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1', actions: [] }),
  };
  const result = loadIdentitySources(texts);
  if (!result.available) throw new Error(`venue sources failed to load: ${JSON.stringify(result.issues, null, 2)}`);
  return result.sources;
}

/** The ASK shape as the evidence records it: NSE `EQ` (declaring the broker `B` variant) + BSE `B`. */
const ASK_LISTINGS: ListingSpec[] = [
  {
    listingId: ASK_NSE,
    securityId: `IN:ISIN:${ASK_ISIN}`,
    issuerId: `IN:EQISIN:${ASK_ISIN}`,
    exchange: 'NSE',
    symbol: 'ASKAUTOLTD',
    series: 'EQ',
    seriesVariants: ['B'],
  },
  {
    listingId: ASK_BSE,
    securityId: `IN:ISIN:${ASK_ISIN}`,
    issuerId: `IN:EQISIN:${ASK_ISIN}`,
    exchange: 'BSE',
    symbol: '544022',
    series: 'B',
  },
];

function observation(overrides: Partial<IdentityInput>): IdentityInput {
  return {
    observationId: 'venue-probe',
    source: 'HOLDING',
    isin: ASK_ISIN,
    symbol: null,
    exchange: null,
    series: null,
    cin: null,
    companyIdHint: null,
    ...overrides,
  } as IdentityInput;
}

function context(entries: readonly ListingSpec[] = ASK_LISTINGS): ResolveContext {
  return { sources: sourcesWith(entries), asOf: AS_OF };
}

describe('venue selection — ASK Automotive dual listing (NSE EQ + BSE B)', () => {
  test('BSE evidence resolves to the BSE listing', () => {
    const resolution = resolveIdentity(observation({ exchange: 'BSE', series: 'B' }), context());
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, ASK_BSE);
    assert.equal(resolution.seriesVariantUsed, null);
  });

  test('NSE evidence resolves to the genuine NSE listing through the declared variant', () => {
    const resolution = resolveIdentity(observation({ exchange: 'NSE', series: 'B' }), context());
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, ASK_NSE);
    assert.equal(resolution.seriesVariantUsed, 'B');
  });

  test('a broker series that only BSE publishes identifies the BSE listing without an exchange', () => {
    const resolution = resolveIdentity(observation({ series: 'B' }), context());
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, ASK_BSE, 'series B is a BSE group; it must not select an NSE listing');
    assert.equal(resolution.seriesVariantUsed, null, 'the BSE listing is an exact series match, not a variant');
  });

  test('BSE evidence never resolves to the NSE listing, and NSE evidence never resolves to BSE', () => {
    const bse = resolveIdentity(observation({ exchange: 'BSE', series: 'B' }), context());
    const nse = resolveIdentity(observation({ exchange: 'NSE', series: 'B' }), context());
    assert.notEqual(bse.listingId, ASK_NSE);
    assert.notEqual(nse.listingId, ASK_BSE);
  });

  test('conflicting venue evidence fails closed: BSE with an NSE-only series', () => {
    const resolution = resolveIdentity(observation({ exchange: 'BSE', series: 'EQ' }), context());
    assert.equal(resolution.state, 'AMBIGUOUS_LISTING');
    assert.equal(resolution.listingId, null);
    assert.match(resolution.failure?.detail ?? '', /not in the series EQ/);
  });

  test('the recorded variant survives into the binding', () => {
    const input = observation({ exchange: 'NSE', series: 'B' });
    const resolution = resolveIdentity(input, context());
    const binding = buildBinding(input, resolution, context());
    assert.equal(binding.seriesVariantUsed, 'B');
    assert.equal(binding.listingId, ASK_NSE);
  });
});

describe('venue selection — same series on both venues is not disambiguated by preference', () => {
  const DUAL_EQ_LISTINGS: ListingSpec[] = [
    {
      listingId: DUAL_NSE,
      securityId: `IN:ISIN:${DUAL_ISIN}`,
      issuerId: `IN:EQISIN:${DUAL_ISIN}`,
      exchange: 'NSE',
      symbol: 'DUALCO',
      series: 'EQ',
    },
    {
      listingId: DUAL_BSE,
      securityId: `IN:ISIN:${DUAL_ISIN}`,
      issuerId: `IN:EQISIN:${DUAL_ISIN}`,
      exchange: 'BSE',
      symbol: '500001',
      series: 'EQ',
    },
  ];

  test('without a venue symbol the resolution fails closed and names the remedy', () => {
    const resolution = resolveIdentity(observation({ isin: DUAL_ISIN, series: 'EQ' }), context(DUAL_EQ_LISTINGS));
    assert.equal(resolution.state, 'AMBIGUOUS_LISTING');
    assert.equal(resolution.listingId, null);
    assert.match(resolution.failure?.detail ?? '', /supply exchange or the venue symbol to disambiguate/);
    assert.deepEqual([...(resolution.failure?.candidates ?? [])].sort(), [DUAL_BSE, DUAL_NSE]);
  });

  test('the venue symbol alone selects the venue', () => {
    const bse = resolveIdentity(observation({ isin: DUAL_ISIN, series: 'EQ', symbol: '500001' }), context(DUAL_EQ_LISTINGS));
    assert.equal(bse.state, 'RESOLVED');
    assert.equal(bse.listingId, DUAL_BSE);
    const nse = resolveIdentity(observation({ isin: DUAL_ISIN, series: 'EQ', symbol: 'DUALCO' }), context(DUAL_EQ_LISTINGS));
    assert.equal(nse.state, 'RESOLVED');
    assert.equal(nse.listingId, DUAL_NSE);
  });

  test('an exchange alone selects the venue', () => {
    const resolution = resolveIdentity(observation({ isin: DUAL_ISIN, series: 'EQ', exchange: 'BSE' }), context(DUAL_EQ_LISTINGS));
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, DUAL_BSE);
  });

  test('a symbol that matches no venue still fails closed', () => {
    const resolution = resolveIdentity(
      observation({ isin: DUAL_ISIN, series: 'EQ', symbol: 'NOTONANYVENUE' }),
      context(DUAL_EQ_LISTINGS),
    );
    assert.equal(resolution.state, 'AMBIGUOUS_LISTING');
  });
});

describe('venue selection — single-venue behaviour is unchanged', () => {
  const SOLO_LISTINGS: ListingSpec[] = [
    {
      listingId: SOLO_NSE,
      securityId: `IN:ISIN:${SOLO_ISIN}`,
      issuerId: `IN:EQISIN:${SOLO_ISIN}`,
      exchange: 'NSE',
      symbol: 'SOLOCO',
      series: 'EQ',
    },
  ];

  test('an NSE-only security still resolves by ISIN with the series present', () => {
    const resolution = resolveIdentity(observation({ isin: SOLO_ISIN, series: 'EQ' }), context(SOLO_LISTINGS));
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, SOLO_NSE);
    assert.equal(resolution.resolutionBasis, 'ISIN');
  });

  test('an NSE-only security still resolves when no series is declared', () => {
    const resolution = resolveIdentity(observation({ isin: SOLO_ISIN }), context(SOLO_LISTINGS));
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, SOLO_NSE);
  });

  test('an explicit NSE exchange does not disturb the single listing', () => {
    const resolution = resolveIdentity(observation({ isin: SOLO_ISIN, series: 'EQ', exchange: 'NSE' }), context(SOLO_LISTINGS));
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, SOLO_NSE);
  });
});
