/**
 * W12 Order 7 — listing-declared broker series variants.
 *
 * The ASKAUTOLTD holding is observed by the broker with series `:B` (broker observation artifact) while the
 * governed NSE listing is `EQ` (owner decision ODR D5: governed series EQ; `:B` preserved verbatim in lineage and
 * flagged `BROKER_SERIES_B_VS_GOVERNED_EQ`). Since W04 D4-c the governed vocabulary is PER EXCHANGE: `B` is a
 * governed **BSE** series (`BSE_LISTING_SERIES`) and it is not — and must never become — a governed **NSE** series
 * (`NSE_LISTING_SERIES`). ASK's governed NSE `EQ` listing therefore admits the observed `B` only through the
 * declaration pinned here.
 *
 * The explicit, audited treatment is a LISTING-DECLARED variant: a listing may declare broker series codes that
 * differ from its own governed series, and admit observations carrying them. "Differs from its own governed
 * series" is the rule — NOT "absent from the governed vocabulary", which is false for `B` now that BSE governs it
 * and which must not be reintroduced as a loader check. Matching widens only along declared variants, never along
 * invented equivalences — and the usage is recorded on the resolution (`seriesVariantUsed`) so an audit can
 * distinguish an exact `EQ` observation from a broker `:B` observation admitted via declaration.
 *
 * Every case here fails closed: no declaration, no match.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildBinding,
  resolveIdentity,
  type ResolveContext,
} from '../../src/investment/identity/resolver';
import { loadIdentitySources } from '../../src/investment/identity/sources';
import { isListingSeriesForExchange } from '../../src/investment/contracts/ids';
import type { IdentityObservation, ListingMapEntry } from '../../src/investment/identity/types';
import { identitySourceTexts, loadFixtureSources, FIXTURE_AS_OF } from './identityFixture';

const SYNTHETIC_INDUSTRY = { taxonomy: 'NSE_INDUSTRY_CLASSIFICATION', classificationAsOf: '2026-01-01', macroEconomy: 'SYNTHETIC', sector: 'SYNTHETIC', industry: 'SYNTHETIC', basicIndustry: 'SYNTHETIC' };
const FIXTURE_ISIN = 'IN0000000029'; // BODHI fixture security (NSE EQ + NSE BE listings)
const EQ_LISTING = 'IN:NSE:BODHI:EQ:EQUITY';
const BE_LISTING = 'IN:NSE:BODHI:BE:EQUITY';

function sourcesWith(mutate: (entries: ListingMapEntry[]) => void): ResolveContext['sources'] {
  const texts = identitySourceTexts();
  const map = JSON.parse(texts.listingMap) as { entries: ListingMapEntry[] };
  mutate(map.entries as ListingMapEntry[]);
  const result = loadIdentitySources({ ...texts, listingMap: JSON.stringify(map) });
  if (!result.available) {
    throw new Error(`variant fixture failed to load: ${JSON.stringify(result.issues, null, 2)}`);
  }
  return result.sources;
}

function withVariants(ids: readonly string[], variants: readonly string[]): ResolveContext['sources'] {
  return sourcesWith((entries) => {
    for (const entry of entries) {
      if (ids.includes(entry.listingId)) {
        (entry as { seriesVariants?: readonly string[] }).seriesVariants = [...variants];
      }
    }
  });
}

const input = (over: Partial<IdentityObservation>): IdentityObservation => ({
  observationId: 'variant-probe',
  source: 'HOLDING',
  portfolioId: 'DHAN_PORTFOLIO',
  displayName: null,
  quantity: null,
  upstreamStatus: null,
  raw: {},
  isin: FIXTURE_ISIN,
  symbol: 'BODHI',
  exchange: 'NSE',
  series: null,
  cin: null,
  companyIdHint: null,
  ...over,
});

const plainSources = loadFixtureSources();

describe('loader — declared broker series variants are validated, not inferred', () => {
  test('a variant outside the listing own governed series is admitted when declared (B is BSE-governed, not NSE)', () => {
    const sources = withVariants([EQ_LISTING], ['B']);
    const entry = sources.listingMap.entries.find((e) => e.listingId === EQ_LISTING)!;
    assert.deepEqual(entry.seriesVariants, ['B']);
  });

  test('a variant member equal to the listing own series is rejected', () => {
    const result = (() => {
      const texts = identitySourceTexts();
      const map = JSON.parse(texts.listingMap) as { entries: ListingMapEntry[] };
      for (const entry of map.entries) {
        if (entry.listingId === EQ_LISTING) {
          (entry as { seriesVariants?: readonly string[] }).seriesVariants = ['EQ'];
        }
      }
      return loadIdentitySources({ ...texts, listingMap: JSON.stringify(map) });
    })();
    assert.equal(result.available, false);
    if (!result.available) {
      assert.ok(result.issues.some((i) => i.code === 'INVALID_SERIES_VARIANTS' && /own series/.test(i.detail)));
    }
  });

  test('duplicate variant members are rejected', () => {
    const result = (() => {
      const texts = identitySourceTexts();
      const map = JSON.parse(texts.listingMap) as { entries: ListingMapEntry[] };
      for (const entry of map.entries) {
        if (entry.listingId === EQ_LISTING) {
          (entry as { seriesVariants?: readonly string[] }).seriesVariants = ['B', 'B'];
        }
      }
      return loadIdentitySources({ ...texts, listingMap: JSON.stringify(map) });
    })();
    assert.equal(result.available, false);
  });

  test('a non-string variant member is rejected', () => {
    const result = (() => {
      const texts = identitySourceTexts();
      const raw = JSON.parse(texts.listingMap) as { entries: Record<string, unknown>[] };
      for (const entry of raw.entries) {
        if (entry['listingId'] === EQ_LISTING) entry['seriesVariants'] = [7];
      }
      return loadIdentitySources({ ...texts, listingMap: JSON.stringify(raw) });
    })();
    assert.equal(result.available, false);
  });
});

describe('ISIN path — broker :B observation vs governed NSE EQ (ASKAUTOLTD / ODR-D5 shape)', () => {
  const variantSources = withVariants([EQ_LISTING], ['B']);
  const variantContext: ResolveContext = { sources: variantSources, asOf: FIXTURE_AS_OF };
  const plainContext: ResolveContext = { sources: plainSources, asOf: FIXTURE_AS_OF };

  test('a declared broker variant resolves to the governed EQ listing and records the variant used', () => {
    const resolution = resolveIdentity(input({ series: 'B' }), variantContext);
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, EQ_LISTING);
    assert.equal(resolution.resolutionBasis, 'ISIN');
    assert.equal(resolution.seriesVariantUsed, 'B');
    assert.equal(resolution.failure, null);
  });

  test('an exact series observation is preferred over a variant match and is not marked as variant', () => {
    const resolution = resolveIdentity(input({ series: 'EQ' }), variantContext);
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, EQ_LISTING);
    assert.equal(resolution.seriesVariantUsed, null);
  });

  test('the same broker observation without a declared variant still fails closed', () => {
    const resolution = resolveIdentity(input({ series: 'B' }), plainContext);
    assert.equal(resolution.state, 'AMBIGUOUS_LISTING');
    assert.equal(resolution.failure?.reason, 'MULTIPLE_SECURITIES_SHARE_LISTING');
    assert.match(resolution.failure?.detail ?? '', /not in the series B/);
    assert.equal(resolution.seriesVariantUsed, null);
  });

  test('a variant declared on EQUITY must never admit an observation of a DIFFERENT symbol/exchange', () => {
    // The observed symbol is not this security's symbol; the more specific finding is that the symbol
    // belongs to ANOTHER security (AARAV / IN:ISIN:IN0000000011). The variant match must not rescue it.
    const resolution = resolveIdentity(input({ series: 'B', symbol: 'AARAV', exchange: 'NSE' }), variantContext);
    assert.equal(resolution.state, 'AMBIGUOUS');
    assert.equal(resolution.failure?.reason, 'SYMBOL_REUSED_BY_OTHER_SECURITY');
    assert.equal(resolution.seriesVariantUsed, null);
  });

  test('when two listings both declare the variant, the documented EQ tie-break applies deterministically', () => {
    const both = withVariants([EQ_LISTING, BE_LISTING], ['B']);
    const resolution = resolveIdentity(
      input({ series: 'B', symbol: 'BODHI', exchange: 'NSE' }),
      { sources: both, asOf: FIXTURE_AS_OF },
    );
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, EQ_LISTING); // EQ preference among otherwise-equal declared variants
    assert.equal(resolution.seriesVariantUsed, 'B');
  });

  test('the recorded variant flows into the binding so the audit trail survives', () => {
    const resolution = resolveIdentity(input({ series: 'B' }), variantContext);
    const binding = buildBinding(input({ series: 'B' }), resolution, variantContext);
    assert.equal(binding.status, 'RESOLVED');
    assert.equal(binding.seriesVariantUsed, 'B');
    assert.equal(binding.assessable, true);
    assert.equal(binding.listingId, EQ_LISTING);
  });
});

describe('symbol path — declared variants narrow before the legacy permissive fallback', () => {
  const variantSources = withVariants([EQ_LISTING], ['B']);
  const context: ResolveContext = { sources: variantSources, asOf: FIXTURE_AS_OF };

  test('broker :B observation via symbol+exchange resolves to the governed EQ listing with the variant recorded', () => {
    const resolution = resolveIdentity(input({ isin: null, series: 'B' }), context);
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.resolutionBasis, 'EXCHANGE_SYMBOL');
    assert.equal(resolution.listingId, EQ_LISTING);
    assert.equal(resolution.seriesVariantUsed, 'B');
  });

  test('exact series still narrows first on the symbol path', () => {
    const resolution = resolveIdentity(input({ isin: null, series: 'EQ' }), context);
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, EQ_LISTING);
    assert.equal(resolution.seriesVariantUsed, null);
  });

  test('a variant observation for a symbol NO listing declares is treated as before (legacy fallback, documented)', () => {
    // The symbol path historically fell back to all listings of the symbol when the series narrowed to nothing;
    // that fallback is retained unchanged (tightening it is out of scope for Order 7). The ISIN path never did
    // this, and with no declared variant it continues to fail closed — pinned above.
    const plainContext: ResolveContext = { sources: plainSources, asOf: FIXTURE_AS_OF };
    const resolution = resolveIdentity(input({ isin: null, series: 'B' }), plainContext);
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, EQ_LISTING);
    assert.equal(resolution.seriesVariantUsed, null);
  });
});

/* ---------------------------------------------------------------------------------------------
 * ASK Automotive Limited — the sealed identity, not a fixture shape.
 *
 * The restored Order 7 suite above proves the mechanism on the synthetic BODHI fixture. This block
 * proves it on ASK's ACTUAL identity: the real equity ISIN `INE491J01022`, the real CIN
 * `L34300DL1988PLC030342`, the governed NSE `EQ` listing `IN:NSE:ASKAUTOLTD:EQ:EQUITY` carrying the
 * ODR-D5 declaration `seriesVariants: ["B"]`, and the broker's sealed `ISIN:INE491J01022:B` form
 * (`evidence/w15-candidate-o1-roster-impact-2026-11-27`, holdingIndex 5).
 *
 * The issuer and security are synthesized INTO the synthetic fixture roster in memory — no evidence
 * file is read, rewritten or re-sealed here, and nothing is written to disk.
 * ------------------------------------------------------------------------------------------- */
describe('ASK Automotive (sealed identity) — the declared `B` variant resolves against the governed NSE `EQ` listing', () => {
  const ASK_ISIN = 'INE491J01022';
  const ASK_CIN = 'L34300DL1988PLC030342';
  const ASK_LISTING = 'IN:NSE:ASKAUTOLTD:EQ:EQUITY';
  const ASK_BROKER_SECURITY_ID = 'ISIN:INE491J01022:B';

  function askSources(declareVariant: boolean): ResolveContext['sources'] {
    const texts = identitySourceTexts();
    const roster = JSON.parse(texts.roster) as {
      issuers: Record<string, unknown>[];
      securities: Record<string, unknown>[];
    };
    roster.issuers.push({
      issuerId: `IN:CIN:${ASK_CIN}`,
      legalName: 'ASK Automotive Limited',
      cin: ASK_CIN,
      equityIsin: ASK_ISIN,
      issuerKeyBasis: 'CIN',
      sector: null,
      subSegment: null,
      status: 'ELIGIBLE',
      statusReason: null,
      foreignIssuer: false,
    });
    roster.securities.push({
      securityId: `IN:ISIN:${ASK_ISIN}`,
      issuerId: `IN:CIN:${ASK_CIN}`,
      isin: ASK_ISIN,
      instrumentType: 'EQUITY',
      status: 'ASSESSABLE',
      statusReason: null,
      industryClassification: SYNTHETIC_INDUSTRY,
    });

    const map = JSON.parse(texts.listingMap) as { entries: Record<string, unknown>[] };
    map.entries.push({
      listingId: ASK_LISTING,
      securityId: `IN:ISIN:${ASK_ISIN}`,
      exchange: 'NSE',
      symbol: 'ASKAUTOLTD',
      series: 'EQ',
      instrumentType: 'EQUITY',
      effectiveFrom: '2023-10-01',
      effectiveTo: null,
      sourceRef: 'ODR D5 — governed NSE EQ; broker-reported :B preserved in lineage and declared here',
      ...(declareVariant ? { seriesVariants: ['B'] } : {}),
    });

    const result = loadIdentitySources({
      roster: JSON.stringify(roster),
      listingMap: JSON.stringify(map),
      corporateActions: texts.corporateActions,
    });
    if (!result.available) {
      throw new Error(`ASK identity fixture failed to load: ${JSON.stringify(result.issues, null, 2)}`);
    }
    return result.sources;
  }

  const askObservation = (series: string): IdentityObservation =>
    input({
      observationId: 'ask-broker-row',
      isin: ASK_ISIN,
      symbol: 'ASKAUTOLTD',
      exchange: 'NSE',
      series,
    });

  const declared = { sources: askSources(true), asOf: FIXTURE_AS_OF };
  const undeclared = { sources: askSources(false), asOf: FIXTURE_AS_OF };

  test('the declaration survives loading even though `B` is a governed BSE series', () => {
    const entry = declared.sources.listingMap.entries.find((row) => row.listingId === ASK_LISTING)!;
    assert.equal(entry.series, 'EQ', 'the governed NSE series stays EQ — a variant never rewrites it');
    assert.deepEqual(entry.seriesVariants, ['B']);
    // The vocabulary fact this declaration lives beside: B is governed on BSE, never on NSE.
    assert.equal(isListingSeriesForExchange('BSE', 'B'), true);
    assert.equal(isListingSeriesForExchange('NSE', 'B'), false);
  });

  test('the sealed broker row `ISIN:INE491J01022:B` resolves to IN:NSE:ASKAUTOLTD:EQ:EQUITY via the declared variant', () => {
    const resolution = resolveIdentity(askObservation('B'), declared);
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.resolutionBasis, 'ISIN');
    assert.equal(resolution.issuerId, `IN:CIN:${ASK_CIN}`);
    assert.equal(resolution.securityId, `IN:ISIN:${ASK_ISIN}`);
    assert.equal(resolution.listingId, ASK_LISTING);
    assert.equal(resolution.seriesVariantUsed, 'B');
    assert.equal(resolution.failure, null);
    // The sealed securityId the broker reported is the B-series form; it never becomes a ListingId.
    assert.equal(ASK_BROKER_SECURITY_ID, `ISIN:${ASK_ISIN}:B`);
  });

  test('the same row WITHOUT the declaration reproduces the sealed W15 outcome (AMBIGUOUS_LISTING)', () => {
    const resolution = resolveIdentity(askObservation('B'), undeclared);
    assert.equal(resolution.state, 'AMBIGUOUS_LISTING');
    assert.equal(resolution.failure?.reason, 'MULTIPLE_SECURITIES_SHARE_LISTING');
    assert.equal(resolution.listingId, null);
    assert.equal(resolution.seriesVariantUsed, null, 'no declaration means no variant is recorded either');
  });

  test('an exact `EQ` observation on the declared listing is not marked as a variant', () => {
    const resolution = resolveIdentity(askObservation('EQ'), declared);
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, ASK_LISTING);
    assert.equal(resolution.seriesVariantUsed, null);
  });

  test('the binding records the variant used, so the ASK audit trail survives into the binding', () => {
    const observation = askObservation('B');
    const resolution = resolveIdentity(observation, declared);
    const binding = buildBinding(observation, resolution, declared);
    assert.equal(binding.status, 'RESOLVED');
    assert.equal(binding.listingId, ASK_LISTING);
    assert.equal(binding.securityId, `IN:ISIN:${ASK_ISIN}`);
    assert.equal(binding.seriesVariantUsed, 'B');
    assert.equal(binding.assessable, true);

    const exact = resolveIdentity(askObservation('EQ'), declared);
    assert.equal(buildBinding(askObservation('EQ'), exact, declared).seriesVariantUsed, null);
  });

  test('the declaration admits only `B` — another undeclared broker series still fails closed', () => {
    const resolution = resolveIdentity(askObservation('BE'), declared);
    assert.equal(resolution.state, 'AMBIGUOUS_LISTING');
    assert.equal(resolution.seriesVariantUsed, null);
  });
});


/* ---------------------------------------------------------------------------------------------
 * DECLARED SYMBOL VARIANTS — the symbol counterpart of `seriesVariants`, and the 65th holding.
 *
 * W06 `STL-04-W06-20261210T081944Z` resolved 64 of 65 DHAN holdings. The one refusal was
 * `holding:DHAN_PORTFOLIO:0006` (ASKAUTOLTD, exchange BSE, series B, ISIN INE491J01022), failing as
 * `AMBIGUOUS_LISTING` / `MULTIPLE_SECURITIES_SHARE_LISTING` with
 *
 *   security IN:ISIN:INE491J01022 is listed under BSE:544022:B at 2026-12-09,
 *   not under the observed BSE:ASKAUTOLTD
 *
 * NOTHING about that holding is ambiguous. The ISIN identified exactly one security and that
 * security has exactly one BSE listing. The observation's `exchange` (B, from the D114
 * `securityIdentity`) narrowed the venue to BSE, the accepted BSE listing is the SCRIP listing
 * `IN:BSE:544022:B:EQUITY` whose governed symbol is BSE's own scrip code `544022`, and the strict
 * `symbol === observation.symbol` filter therefore rejected it because the broker reports the NSE
 * trading symbol `ASKAUTOLTD`. Only the SYMBOL SPELLING differed — the same shape `seriesVariants`
 * already solves for series.
 *
 * The governed symbol is never rewritten: `544022` is BSE's own record of the scrip. The treatment
 * is a listing-declared alias (`symbolVariants`), admitted under the same discipline as
 * `seriesVariants` and never inferred. This block pins the mechanism on ASK's real identity, and
 * pins every way it must still refuse.
 *
 * OPERATOR DATA STEP. Nothing here installs anything. For the host to reach 65/65 the installed
 * `listing-map.json` must carry `"symbolVariants": ["ASKAUTOLTD"]` on `IN:BSE:544022:B:EQUITY`,
 * which is a genuine governed-dataset change and therefore changes `rosterVersion`. See
 * `docs/integration/W06-1-OF-65-SYMBOL-VARIANT-CORRECTION-2026-12-10.md`.
 * ------------------------------------------------------------------------------------------- */
describe('declared SYMBOL variants — the accepted BSE scrip listing for ASKAUTOLTD (W06 1-of-65)', () => {
  const ASK_ISIN = 'INE491J01022';
  const ASK_CIN = 'L34300DL1988PLC030342';
  const ASK_SECURITY = `IN:ISIN:${ASK_ISIN}`;
  const ASK_NSE = 'IN:NSE:ASKAUTOLTD:EQ:EQUITY';
  const ASK_BSE = 'IN:BSE:544022:B:EQUITY';
  const ASK_SCRIP_SYMBOL = '544022';
  const ASK_BROKER_SYMBOL = 'ASKAUTOLTD';

  type Entry = Record<string, unknown>;

  /**
   * ASK's real identity, synthesized in memory (no evidence file is read or written): the CIN-keyed
   * issuer, the equity security, the governed NSE `EQ` listing carrying ODR-D5 `seriesVariants:["B"]`,
   * and the owner-accepted BSE scrip listing. `bseVariants` is the symbol alias under test.
   */
  function askSources(options: {
    readonly bseSymbolVariants?: readonly string[] | 'invalid-duplicate' | 'invalid-self' | 'invalid-type';
    readonly extraBseListings?: readonly Entry[];
    readonly aliasOnForeignSecurity?: boolean;
  } = {}): ResolveContext['sources'] {
    const texts = identitySourceTexts();
    const roster = JSON.parse(texts.roster) as { issuers: Entry[]; securities: Entry[] };
    roster.issuers.push({
      issuerId: `IN:CIN:${ASK_CIN}`,
      legalName: 'ASK Automotive Limited',
      cin: ASK_CIN,
      equityIsin: ASK_ISIN,
      issuerKeyBasis: 'CIN',
      sector: null,
      subSegment: null,
      status: 'ELIGIBLE',
      statusReason: null,
      foreignIssuer: false,
    });
    roster.securities.push({
      securityId: ASK_SECURITY,
      issuerId: `IN:CIN:${ASK_CIN}`,
      isin: ASK_ISIN,
      instrumentType: 'EQUITY',
      status: 'ASSESSABLE',
      statusReason: null,
      industryClassification: SYNTHETIC_INDUSTRY,
    });

    const map = JSON.parse(texts.listingMap) as { entries: Entry[] };
    map.entries.push({
      listingId: ASK_NSE,
      securityId: ASK_SECURITY,
      exchange: 'NSE',
      symbol: ASK_BROKER_SYMBOL,
      series: 'EQ',
      instrumentType: 'EQUITY',
      effectiveFrom: '2023-11-15',
      effectiveTo: null,
      sourceRef: 'ODR D5 — governed NSE EQ; broker-reported :B declared as a series variant',
      seriesVariants: ['B'],
    });

    const bseEntry: Entry = {
      listingId: ASK_BSE,
      securityId: ASK_SECURITY,
      exchange: 'BSE',
      symbol: ASK_SCRIP_SYMBOL,
      bseScripCode: ASK_SCRIP_SYMBOL,
      series: 'B',
      instrumentType: 'EQUITY',
      effectiveFrom: '2023-11-15',
      effectiveTo: null,
      sourceRef: 'owner-confirmed BSE listing (scrip 544022, group B)',
    };
    if (options.bseSymbolVariants === 'invalid-duplicate') {
      bseEntry['symbolVariants'] = [ASK_BROKER_SYMBOL, ASK_BROKER_SYMBOL];
    } else if (options.bseSymbolVariants === 'invalid-self') {
      bseEntry['symbolVariants'] = [ASK_SCRIP_SYMBOL];
    } else if (options.bseSymbolVariants === 'invalid-type') {
      bseEntry['symbolVariants'] = [42];
    } else if (options.bseSymbolVariants !== undefined) {
      bseEntry['symbolVariants'] = [...options.bseSymbolVariants];
    }
    map.entries.push(bseEntry);
    for (const extra of options.extraBseListings ?? []) map.entries.push({ ...extra });

    if (options.aliasOnForeignSecurity === true) {
      // A DIFFERENT security's BSE listing declares the broker symbol: the alias belongs to that
      // security, so it must never authorize this one's observation.
      for (const entry of map.entries) {
        if (entry['listingId'] === BE_LISTING) {
          (entry as Entry)['exchange'] = 'BSE';
          (entry as Entry)['symbolVariants'] = [ASK_BROKER_SYMBOL];
        }
      }
    }

    const result = loadIdentitySources({
      roster: JSON.stringify(roster),
      listingMap: JSON.stringify(map),
      corporateActions: texts.corporateActions,
    });
    if (!result.available) {
      throw new Error(`ASK symbol-variant fixture failed to load: ${JSON.stringify(result.issues, null, 2)}`);
    }
    return result.sources;
  }

  /** The W06 row: the D114 identity says BSE and carries B; the broker export says ASKAUTOLTD. */
  const w06Holding = (over: Partial<IdentityObservation> = {}): IdentityObservation =>
    input({
      observationId: 'holding:DHAN_PORTFOLIO:0006',
      isin: ASK_ISIN,
      symbol: ASK_BROKER_SYMBOL,
      exchange: 'BSE',
      series: 'B',
      ...over,
    });

  const withAlias: ResolveContext = { sources: askSources({ bseSymbolVariants: [ASK_BROKER_SYMBOL] }), asOf: FIXTURE_AS_OF };
  const withoutAlias: ResolveContext = { sources: askSources(), asOf: FIXTURE_AS_OF };

  test('without the declaration the exact W06 failure reproduces, naming the scrip listing', () => {
    const resolution = resolveIdentity(w06Holding(), withoutAlias);
    assert.equal(resolution.state, 'AMBIGUOUS_LISTING');
    assert.equal(resolution.failure?.reason, 'MULTIPLE_SECURITIES_SHARE_LISTING');
    assert.match(
      resolution.failure?.detail ?? '',
      /security IN:ISIN:INE491J01022 is listed under BSE:544022:B at 2026-11-05, not under the observed BSE:ASKAUTOLTD/,
    );
    assert.equal(resolution.listingId, null);
    assert.equal(resolution.symbolVariantUsed, null);
  });

  test('with the declaration the holding resolves to the authoritative BSE scrip listing', () => {
    const resolution = resolveIdentity(w06Holding(), withAlias);
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.failure, null);
    assert.equal(resolution.resolutionBasis, 'ISIN');
    assert.equal(resolution.issuerId, `IN:CIN:${ASK_CIN}`);
    assert.equal(resolution.securityId, ASK_SECURITY);
    assert.equal(resolution.listingId, ASK_BSE);
    // The alias actually used is recorded, so an exact `BSE:544022` match stays distinguishable.
    assert.equal(resolution.symbolVariantUsed, ASK_BROKER_SYMBOL);
    // The BSE group `B` matched the listing's own series exactly; no series variant was consumed.
    assert.equal(resolution.seriesVariantUsed, null);
  });

  test('the governed symbol is never rewritten and the alias is loaded as declared data', () => {
    const bse = withAlias.sources.listingMap.entries.find((entry) => entry.listingId === ASK_BSE)!;
    assert.equal(bse.symbol, ASK_SCRIP_SYMBOL, 'BSE scrip 544022 is the venue record and must stay');
    assert.equal(bse.series, 'B');
    assert.deepEqual(bse.symbolVariants, [ASK_BROKER_SYMBOL]);
  });

  test('an exact scrip-symbol observation is preferred and is not marked as an alias match', () => {
    const resolution = resolveIdentity(w06Holding({ symbol: ASK_SCRIP_SYMBOL }), withAlias);
    assert.equal(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, ASK_BSE);
    assert.equal(resolution.symbolVariantUsed, null, 'an exact symbol match consumes no alias');
  });

  test('the other two venues are unchanged by the alias (no venue was silently re-routed)', () => {
    // NSE still resolves through ODR-D5 `seriesVariants:["B"]` to the NSE EQ listing, and consumes no
    // symbol alias while doing so.
    const nse = resolveIdentity(w06Holding({ exchange: 'NSE' }), withAlias);
    assert.equal(nse.state, 'RESOLVED');
    assert.equal(nse.listingId, ASK_NSE);
    assert.equal(nse.seriesVariantUsed, 'B');
    assert.equal(nse.symbolVariantUsed, null);
    // A venue-less ISIN probe keeps the pre-existing documented outcome. The broker symbol
    // `ASKAUTOLTD` matches the NSE EQ listing EXACTLY, so the alias fallback is not consulted at all
    // (it is only consulted when the exact filter is empty) and the exact-match venue logic applies
    // unchanged — the earliest-starting listing, which is the BSE scrip listing. This is the
    // resolved behaviour recorded for the same observation with no venue, and it must not move.
    const none = resolveIdentity(w06Holding({ exchange: null }), withAlias);
    assert.equal(none.state, 'RESOLVED');
    assert.equal(none.listingId, ASK_BSE);
    assert.equal(none.symbolVariantUsed, null);
    assert.equal(none.seriesVariantUsed, null);
    const bse = resolveIdentity(w06Holding(), withAlias);
    assert.equal(bse.listingId, ASK_BSE);
  });

  test('the alias cannot admit a series the security does not have (the series gate runs first)', () => {
    const resolution = resolveIdentity(w06Holding({ series: 'BE' }), withAlias);
    assert.equal(resolution.state, 'AMBIGUOUS_LISTING');
    assert.match(resolution.failure?.detail ?? '', /not in the series BE/);
    assert.equal(resolution.symbolVariantUsed, null);
  });

  test('an alias declared on ANOTHER security listing never authorizes this observation', () => {
    const context: ResolveContext = {
      sources: askSources({ aliasOnForeignSecurity: true, bseSymbolVariants: [] }),
      asOf: FIXTURE_AS_OF,
    };
    const resolution = resolveIdentity(w06Holding(), context);
    assert.equal(resolution.state, 'AMBIGUOUS_LISTING');
    assert.equal(resolution.symbolVariantUsed, null);
  });

  test('an undeclared alias is still refused — the fallback is never a general relaxation', () => {
    const context: ResolveContext = { sources: askSources({ bseSymbolVariants: ['SOMETHINGELSE'] }), asOf: FIXTURE_AS_OF };
    const resolution = resolveIdentity(w06Holding(), context);
    assert.equal(resolution.state, 'AMBIGUOUS_LISTING');
    assert.equal(resolution.listingId, null);
  });

  test('two listings declaring one alias is genuine ambiguity and fails closed, never by preference', () => {
    const context: ResolveContext = {
      sources: askSources({
        bseSymbolVariants: [ASK_BROKER_SYMBOL],
        // A second BSE listing of the SAME security (e.g. another series) declaring the same alias.
        extraBseListings: [
          {
            listingId: 'IN:BSE:544022:EQ:EQUITY',
            securityId: ASK_SECURITY,
            exchange: 'BSE',
            symbol: ASK_SCRIP_SYMBOL,
            series: 'EQ',
            instrumentType: 'EQUITY',
            effectiveFrom: '2023-11-15',
            effectiveTo: null,
            sourceRef: 'synthetic second BSE series for the ambiguity probe',
            symbolVariants: [ASK_BROKER_SYMBOL],
          },
        ],
      }),
      asOf: FIXTURE_AS_OF,
    };
    // `series: null` keeps both BSE listings in the candidate set; the alias then matches two.
    const resolution = resolveIdentity(w06Holding({ series: null }), context);
    assert.equal(resolution.state, 'AMBIGUOUS_LISTING');
    assert.equal(resolution.listingId, null);
    assert.equal(resolution.symbolVariantUsed, null, 'nothing is recorded when nothing was chosen');
  });

  test('the alias cannot pull in a SECOND security — a different ISIN stays unresolved', () => {
    const resolution = resolveIdentity(w06Holding({ isin: 'INE009A01021' }), withAlias);
    assert.notEqual(resolution.state, 'RESOLVED');
    assert.equal(resolution.listingId, null);
  });

  test('the binding carries the alias so the audit trail survives into the W06 handoff', () => {
    const observation = w06Holding();
    const resolution = resolveIdentity(observation, withAlias);
    const binding = buildBinding(observation, resolution, withAlias);
    assert.equal(binding.status, 'RESOLVED');
    assert.equal(binding.assessable, true);
    assert.equal(binding.listingId, ASK_BSE);
    assert.equal(binding.securityId, ASK_SECURITY);
    assert.equal(binding.symbolVariantUsed, ASK_BROKER_SYMBOL);
    assert.equal(binding.seriesVariantUsed, null);
    // and nothing is recorded for the exact-match case
    const exact = resolveIdentity(w06Holding({ symbol: ASK_SCRIP_SYMBOL }), withAlias);
    assert.equal(buildBinding(w06Holding({ symbol: ASK_SCRIP_SYMBOL }), exact, withAlias).symbolVariantUsed, null);
  });
});

describe('loader — declared symbol variants are validated like declared series variants', () => {
  const base = () => {
    const texts = identitySourceTexts();
    return { texts, map: JSON.parse(texts.listingMap) as { entries: Record<string, unknown>[] } };
  };
  const listing = (entries: Record<string, unknown>[]) => entries[0]!;

  test('an unknown top-level shape is rejected (not an array)', () => {
    const { texts, map } = base();
    listing(map.entries)['symbolVariants'] = 'ASKAUTOLTD';
    const result = loadIdentitySources({ ...texts, listingMap: JSON.stringify(map) });
    assert.equal(result.available, false);
    if (!result.available) {
      assert.ok(result.issues.some((i) => i.code === 'INVALID_SYMBOL_VARIANTS' && /array/.test(i.detail)));
    }
  });

  test('a non-string member is rejected', () => {
    const { texts, map } = base();
    listing(map.entries)['symbolVariants'] = [42];
    const result = loadIdentitySources({ ...texts, listingMap: JSON.stringify(map) });
    assert.equal(result.available, false);
    if (!result.available) {
      assert.ok(result.issues.some((i) => i.code === 'INVALID_SYMBOL_VARIANTS' && /string/.test(i.detail)));
    }
  });

  test('a member equal to the listing own symbol is a no-op declaration and is rejected', () => {
    const { texts, map } = base();
    const entry = listing(map.entries);
    entry['symbolVariants'] = [String(entry['symbol']).toUpperCase()];
    const result = loadIdentitySources({ ...texts, listingMap: JSON.stringify(map) });
    assert.equal(result.available, false);
    if (!result.available) {
      assert.ok(result.issues.some((i) => i.code === 'INVALID_SYMBOL_VARIANTS' && /own symbol/.test(i.detail)));
    }
  });

  test('duplicate members are rejected', () => {
    const { texts, map } = base();
    listing(map.entries)['symbolVariants'] = ['ALIAS1', 'ALIAS1'];
    const result = loadIdentitySources({ ...texts, listingMap: JSON.stringify(map) });
    assert.equal(result.available, false);
    if (!result.available) {
      assert.ok(result.issues.some((i) => i.code === 'INVALID_SYMBOL_VARIANTS' && /duplicate/.test(i.detail)));
    }
  });

  test('members are normalised to upper case and preserved on the loaded entry', () => {
    const { texts, map } = base();
    listing(map.entries)['symbolVariants'] = ['askautoltd'];
    const result = loadIdentitySources({ ...texts, listingMap: JSON.stringify(map) });
    assert.equal(result.available, true);
    if (result.available) {
      assert.deepEqual(result.sources.listingMap.entries[0]!.symbolVariants, ['ASKAUTOLTD']);
    }
  });

  test('no declaration means the field is absent, never defaulted to an empty list', () => {
    const { texts, map } = base();
    const result = loadIdentitySources({ ...texts, listingMap: JSON.stringify(map) });
    assert.equal(result.available, true);
    if (result.available) {
      assert.equal(result.sources.listingMap.entries[0]!.symbolVariants, undefined);
    }
  });
});
