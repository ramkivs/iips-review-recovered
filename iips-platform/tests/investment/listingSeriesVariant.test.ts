/**
 * W12 Order 7 — listing-declared broker series variants.
 *
 * The ASKAUTOLTD holding is observed by the broker with series `:B` (broker observation artifact) while the
 * governed NSE listing is `EQ` (owner decision ODR D5: governed series EQ; `:B` preserved verbatim in lineage and
 * flagged `BROKER_SERIES_B_VS_GOVERNED_EQ`). `B` is deliberately NOT in the governed `LISTING_SERIES` vocabulary.
 *
 * The explicit, audited treatment is a LISTING-DECLARED variant: a listing may declare outside-vocabulary broker
 * series codes it admits as observations of its own governed series. Matching widens only along declared variants,
 * never along invented equivalences — and the usage is recorded on the resolution (`seriesVariantUsed`) so an
 * audit can distinguish an exact `EQ` observation from a broker `:B` observation admitted via declaration.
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
import type { IdentityObservation, ListingMapEntry } from '../../src/investment/identity/types';
import { identitySourceTexts, loadFixtureSources, FIXTURE_AS_OF } from './identityFixture';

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
  test('a variant outside the governed LISTING_SERIES vocabulary is admitted when declared', () => {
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
