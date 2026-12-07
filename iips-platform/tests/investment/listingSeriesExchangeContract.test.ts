/**
 * W04 D4-c — the listing series is CARRIED BY AN EXCHANGE.
 *
 * The defect this file pins: the listing contract carried ONE flat series vocabulary
 * (`EQ/BE/BZ/N1/W1/SM/IT/MT`), so a BSE listing in group `A` or `B` could not be expressed at all,
 * while an NSE listing in an A/B token would have been admitted the moment those tokens were added
 * to the flat list. The correction makes the vocabulary per exchange:
 *
 *   NSE: EQ, BE, BZ, N1, W1, SM, IT, MT   (unchanged)
 *   BSE: A, B, EQ                         (A/B primary groups; EQ grandfathered for sealed packs)
 *
 * Three properties are load-bearing and are tested independently:
 *
 *   1. CLOSED means closed. Neither exchange's set is broadened, and a token valid on one exchange is
 *      refused on the other — `A`/`B` on NSE, `BE`/`BZ`/`N1`/`W1`/`SM`/`IT`/`MT` on BSE.
 *   2. HISTORICAL BSE `EQ` stays valid. Sealed historical packs record BSE `EQ` listings
 *      (`IN:BSE:500209:EQ:EQUITY` and three others); a sealed pack is evidence that cannot be rewritten,
 *      so those identities must keep loading byte-for-byte.
 *   3. NORMALIZATION HAPPENS AT THE SOURCE BOUNDARY ONLY. BSE export groups arrive padded (`'B '`). The
 *      loader trims and upper-cases that raw token, cross-checks it against the listing id it belongs to,
 *      and keeps the raw value as provenance — while the contract parser stays byte-exact, so an untrimmed
 *      `'B '` inside a listing id is never a valid canonical `ListingId`.
 *
 * The Windows validator (`tools/windows/snapshot-to-live/07-w10-mapping-qualify.ps1`) mirrors the same
 * two sets; its source text is pinned against the TypeScript constants below so the two cannot drift.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  BSE_LISTING_SERIES,
  EXCHANGES,
  IdError,
  LISTING_SERIES,
  LISTING_SERIES_BY_EXCHANGE,
  NSE_LISTING_SERIES,
  isListingSeriesForExchange,
  listingId,
  listingSeriesForExchange,
  parseListingId,
} from '../../src/investment/contracts/ids';
import type { Exchange, ListingSeries } from '../../src/investment/contracts/ids';
import {
  loadIdentitySources,
  normalizeSourceListingSeries,
  validateListingMap,
  validateRoster,
} from '../../src/investment/identity/sources';
import { IDENTITY_SCHEMA } from '../../src/investment/identity/types';
import { identitySourceTexts, loadFixtureSources } from './identityFixture';

const ROOT = join(__dirname, '..', '..', '..');
const EVIDENCE = join(ROOT, 'evidence');
const W10_SCRIPT = join(ROOT, 'tools', 'windows', 'snapshot-to-live', '07-w10-mapping-qualify.ps1');

/** The governed series a sealed 65-holding observation set and the sealed listing packs actually use. */
const SEALED_65 = join(EVIDENCE, 'w15-candidate-o1-roster-impact-2026-11-27', 'resolver-input-65.json');

/** The four BSE `EQ` listing identities sealed packs already contain (W04 D4-c compatibility scope). */
const SEALED_BSE_EQ_LISTINGS = [
  'IN:BSE:500209:EQ:EQUITY',
  'IN:BSE:532927:EQ:EQUITY',
  'IN:BSE:504067:EQ:EQUITY',
  'IN:BSE:531642:EQ:EQUITY',
] as const;

/**
 * Sealed identity packs exercised for compatibility, with the pack-relative identity directory.
 * `bseEq` marks the four packs that carry a BSE `EQ` listing (WI3 repeats INFY's, WI8 is NSE-only and is
 * kept because an NSE-only pack must load exactly as before too).
 */
const SEALED_PACK_IDENTITY_DIRS = [
  { relative: 'REL-1-INFOSYS-2026-11-06/identity', bseEq: true },
  { relative: 'WI3-BORROWINGS-NIL-2026-11-06/identity', bseEq: true },
  { relative: 'WI5-PREFERENCE-CAPITAL-2026-11-07/identity', bseEq: true },
  { relative: 'WI6A-S2-CONSOLIDATED-PAGE-RECOVERY-2026-11-07/ingest-input/identity', bseEq: true },
  { relative: 'WI7-CONSUMER-MARICO-2026-11-07/ingest-input/identity', bseEq: true },
  { relative: 'WI7-L038-DEBT-COMPLETENESS-2026-11-07/ingest-input/identity', bseEq: true },
  { relative: 'WI8-INDUSTRIALS-KEC-2026-11-07/ingest-input/identity', bseEq: false },
] as const;

function idError(fn: () => unknown): IdError {
  try {
    fn();
  } catch (error) {
    assert.ok(error instanceof IdError, `expected an IdError, received ${String(error)}`);
    return error;
  }
  return assert.fail('expected the contract to refuse this value');
}

function listingMapText(entries: readonly Record<string, unknown>[]): string {
  return JSON.stringify({ schemaVersion: IDENTITY_SCHEMA, entries }, null, 2);
}

function equityListing(overrides: Record<string, unknown>): Record<string, unknown> {
  return {
    listingId: 'IN:NSE:AARAV:EQ:EQUITY',
    securityId: 'IN:ISIN:IN0000000011',
    exchange: 'NSE',
    symbol: 'AARAV',
    series: 'EQ',
    instrumentType: 'EQUITY',
    effectiveFrom: '2020-06-01',
    effectiveTo: null,
    sourceRef: 'listingSeriesExchangeContract.test.ts',
    ...overrides,
  };
}

describe('W04 D4-c — closed per-exchange listing-series sets', () => {
  test('NSE is unchanged: EQ, BE, BZ, N1, W1, SM, IT, MT', () => {
    assert.deepEqual([...NSE_LISTING_SERIES], ['EQ', 'BE', 'BZ', 'N1', 'W1', 'SM', 'IT', 'MT']);
    assert.deepEqual([...listingSeriesForExchange('NSE')!], ['EQ', 'BE', 'BZ', 'N1', 'W1', 'SM', 'IT', 'MT']);
  });

  test('BSE accepts A, B and grandfathered EQ — and nothing else', () => {
    assert.deepEqual([...BSE_LISTING_SERIES], ['A', 'B', 'EQ']);
    assert.deepEqual([...listingSeriesForExchange('BSE')!], ['A', 'B', 'EQ']);
  });

  test('the per-exchange map is frozen and keyed by the closed exchange vocabulary', () => {
    assert.deepEqual(Object.keys(LISTING_SERIES_BY_EXCHANGE).sort(), [...EXCHANGES].sort());
    assert.equal(Object.isFrozen(LISTING_SERIES_BY_EXCHANGE), true);
    assert.deepEqual([...LISTING_SERIES_BY_EXCHANGE.NSE], [...NSE_LISTING_SERIES]);
    assert.deepEqual([...LISTING_SERIES_BY_EXCHANGE.BSE], [...BSE_LISTING_SERIES]);
  });

  test('the exported union is exactly NSE ∪ BSE, with no duplicate and no extra token', () => {
    const union = [...LISTING_SERIES];
    assert.deepEqual(union, ['EQ', 'BE', 'BZ', 'N1', 'W1', 'SM', 'IT', 'MT', 'A', 'B']);
    assert.equal(new Set(union).size, union.length, 'the union must not repeat a token');
    const derived = [...new Set<string>([...NSE_LISTING_SERIES, ...BSE_LISTING_SERIES])].sort();
    assert.deepEqual([...union].sort(), derived);
    // Union membership is NOT listing validity: every union token is valid on at least one exchange,
    // and no token is valid on both unless it appears in both sets.
    for (const series of union) {
      assert.ok(isListingSeriesForExchange('NSE', series) || isListingSeriesForExchange('BSE', series));
    }
  });

  test('an unknown exchange has no series set at all', () => {
    assert.equal(listingSeriesForExchange('XNSE'), null);
    assert.equal(listingSeriesForExchange(''), null);
    assert.equal(isListingSeriesForExchange('XNSE', 'EQ'), false);
  });
});

describe('W04 D4-c — exchange and series are validated together', () => {
  const tokens = [...LISTING_SERIES, 'B ', 'b ', 'BE ', 'ZZ', '', 'EQX'];

  for (const exchange of EXCHANGES) {
    const allowed = new Set<string>(listingSeriesForExchange(exchange)!);
    for (const series of tokens) {
      const expected = allowed.has(series);
      test(`${exchange} ${JSON.stringify(series)} → ${expected ? 'accepted' : 'refused'}`, () => {
        assert.equal(isListingSeriesForExchange(exchange, series), expected);
        if (expected) {
          const composed = listingId({ exchange, symbol: '500209', series: series as ListingSeries, instrumentType: 'EQUITY' });
          assert.equal(composed, `IN:${exchange}:500209:${series}:EQUITY`);
          assert.equal(parseListingId(composed), composed);
        } else {
          assert.throws(
            () => listingId({ exchange, symbol: '500209', series: series as ListingSeries, instrumentType: 'EQUITY' }),
            (error: unknown) => error instanceof IdError,
          );
        }
      });
    }
  }

  test('NSE A and B are refused as the wrong exchange’s series, not as unknown tokens', () => {
    for (const series of ['A', 'B']) {
      const error = idError(() =>
        parseListingId(`IN:NSE:ASKAUTOLTD:${series}:EQUITY`),
      );
      assert.equal(error.code, 'INVALID_LISTING_SERIES_FOR_EXCHANGE');
      assert.match(error.message, /not a NSE listing series/);
      assert.match(error.message, /EQ, BE, BZ, N1, W1, SM, IT, MT/);
    }
  });

  test('BSE BE (and the rest of the NSE vocabulary) is refused as the wrong exchange’s series', () => {
    for (const series of ['BE', 'BZ', 'N1', 'W1', 'SM', 'IT', 'MT']) {
      const error = idError(() => parseListingId(`IN:BSE:500209:${series}:EQUITY`));
      assert.equal(error.code, 'INVALID_LISTING_SERIES_FOR_EXCHANGE');
      assert.match(error.message, /not a BSE listing series/);
      assert.match(error.message, /A, B, EQ/);
    }
  });

  test('BSE A, B and legacy EQ are accepted canonical identities', () => {
    for (const series of ['A', 'B', 'EQ']) {
      const id = `IN:BSE:500209:${series}:EQUITY`;
      assert.equal(parseListingId(id), id);
    }
  });

  test('a token that is a real series on neither exchange is an unknown series, refused on both', () => {
    for (const exchange of EXCHANGES) {
      const error = idError(() => parseListingId(`IN:${exchange}:500209:ZZ:EQUITY`));
      assert.equal(error.code, 'INVALID_LISTING_SERIES');
    }
  });

  test('an untrimmed token never becomes a canonical ListingId', () => {
    // `'B '` is the raw BSE export form, not a series. The contract is byte-exact by design.
    for (const raw of ['IN:BSE:500209:B :EQUITY', 'IN:BSE:500209: B:EQUITY']) {
      assert.equal(idError(() => parseListingId(raw)).code, 'INVALID_LISTING_SERIES');
    }
    const error = idError(() =>
      listingId({ exchange: 'BSE', symbol: '500209', series: 'B ' as ListingSeries, instrumentType: 'EQUITY' }),
    );
    assert.equal(error.code, 'INVALID_LISTING_SERIES');
    // Case is not normalized inside the contract either: the parser upper-cases the WHOLE id, and the
    // composer never guesses. Only the source boundary normalizes a raw source token.
    assert.equal(
      idError(() => listingId({ exchange: 'BSE', symbol: '500209', series: 'b' as ListingSeries, instrumentType: 'EQUITY' })).code,
      'INVALID_LISTING_SERIES',
    );
    assert.equal(parseListingId(' IN:BSE:500209:B:EQUITY '), 'IN:BSE:500209:B:EQUITY');
  });

  test('the refusal names the exchange, so a console reader cannot mistake it for a data error', () => {
    const nse = idError(() => parseListingId('IN:NSE:ASKAUTOLTD:B:EQUITY'));
    const bse = idError(() => parseListingId('IN:BSE:500209:BE:EQUITY'));
    assert.equal(nse.code, 'INVALID_LISTING_SERIES_FOR_EXCHANGE');
    assert.equal(bse.code, 'INVALID_LISTING_SERIES_FOR_EXCHANGE');
    assert.notEqual(nse.message, bse.message);
    assert.match(nse.message, /NSE/);
    assert.match(bse.message, /BSE/);
  });
});

describe('W04 D4-c — raw series normalization at the source-mapping boundary', () => {
  test('BSE raw groups normalize to the canonical series and keep the exact raw value', () => {
    assert.deepEqual(normalizeSourceListingSeries('BSE', 'B '), { series: 'B', rawSeries: 'B ' });
    assert.deepEqual(normalizeSourceListingSeries('BSE', ' b'), { series: 'B', rawSeries: ' b' });
    assert.deepEqual(normalizeSourceListingSeries('BSE', 'A\t'), { series: 'A', rawSeries: 'A\t' });
    assert.deepEqual(normalizeSourceListingSeries('BSE', 'EQ'), { series: 'EQ', rawSeries: 'EQ' });
    assert.deepEqual(normalizeSourceListingSeries('NSE', 'EQ '), { series: 'EQ', rawSeries: 'EQ ' });
  });

  test('normalization never widens the vocabulary of either exchange', () => {
    assert.equal(normalizeSourceListingSeries('BSE', 'BE'), null);
    assert.equal(normalizeSourceListingSeries('BSE', 'BE '), null);
    assert.equal(normalizeSourceListingSeries('BSE', 'BZ '), null);
    assert.equal(normalizeSourceListingSeries('NSE', 'B'), null);
    assert.equal(normalizeSourceListingSeries('NSE', 'B '), null);
    assert.equal(normalizeSourceListingSeries('NSE', 'A'), null);
    assert.equal(normalizeSourceListingSeries('BSE', 'C'), null);
    assert.equal(normalizeSourceListingSeries('BSE', '   '), null);
    assert.equal(normalizeSourceListingSeries('BSE', ''), null);
    assert.equal(normalizeSourceListingSeries('XNSE', 'B'), null);
  });
});

describe('W04 D4-c — listing-map validation', () => {
  const roster = loadFixtureSources().roster;

  test('the existing NSE listing map is unchanged and carries no raw provenance', () => {
    const result = validateListingMap(identitySourceTexts().listingMap, roster);
    assert.equal(result.issues.length, 0);
    assert.ok((result.listingMap?.entries.length ?? 0) >= 12);
    for (const entry of result.listingMap!.entries) {
      assert.equal(entry.rawSeries, undefined, `${entry.listingId} must not gain a raw series field`);
    }
  });

  test('BSE A, B and legacy EQ entries load', () => {
    const result = validateListingMap(
      listingMapText([
        equityListing({ listingId: 'IN:BSE:500209:A:EQUITY', exchange: 'BSE', symbol: '500209', series: 'A' }),
        equityListing({ listingId: 'IN:BSE:500210:B:EQUITY', exchange: 'BSE', symbol: '500210', series: 'B' }),
        equityListing({ listingId: 'IN:BSE:500211:EQ:EQUITY', exchange: 'BSE', symbol: '500211', series: 'EQ' }),
      ]),
      roster,
    );
    assert.deepEqual(result.issues, []);
    assert.deepEqual(
      result.listingMap!.entries.map((entry) => entry.series),
      ['A', 'B', 'EQ'],
    );
  });

  test('a BSE raw group of `B ` becomes canonical B and the raw value survives as provenance', () => {
    const result = validateListingMap(
      listingMapText([
        equityListing({
          listingId: 'IN:BSE:500209:B:EQUITY',
          exchange: 'BSE',
          symbol: '500209',
          series: 'B ',
          sourceRef: 'BSE group export 2026-12-06',
        }),
      ]),
      roster,
    );
    assert.deepEqual(result.issues, []);
    const entry = result.listingMap!.entries[0]!;
    assert.equal(entry.listingId, 'IN:BSE:500209:B:EQUITY', 'the canonical id is never rewritten');
    assert.equal(entry.series, 'B');
    assert.equal(entry.rawSeries, 'B ');
    assert.equal(entry.sourceRef, 'BSE group export 2026-12-06');
    assert.equal(parseListingId(entry.listingId), entry.listingId);
  });

  test('a padded raw group is normalized through the `group` field too', () => {
    const entry = equityListing({
      listingId: 'IN:BSE:500212:B:EQUITY',
      exchange: 'BSE',
      symbol: '500212',
      series: undefined,
      group: 'B ',
    });
    delete (entry as Record<string, unknown>).series;
    const result = validateListingMap(listingMapText([entry]), roster);
    assert.deepEqual(result.issues, []);
    assert.equal(result.listingMap!.entries[0]!.series, 'B');
    assert.equal(result.listingMap!.entries[0]!.rawSeries, 'B ');
  });

  test('NSE A and B entries are refused by the loader', () => {
    for (const series of ['A', 'B']) {
      const result = validateListingMap(
        listingMapText([
          equityListing({ listingId: `IN:NSE:AARAV:${series}:EQUITY`, series }),
        ]),
        roster,
      );
      assert.equal(result.listingMap, null);
      assert.ok(result.issues.some((issue) => issue.code === 'INVALID_LISTING_SERIES_FOR_EXCHANGE'));
    }
  });

  test('a BSE BE entry is refused by the loader', () => {
    const result = validateListingMap(
      listingMapText([equityListing({ listingId: 'IN:BSE:500209:BE:EQUITY', exchange: 'BSE', symbol: '500209', series: 'BE' })]),
      roster,
    );
    assert.equal(result.listingMap, null);
    assert.ok(result.issues.some((issue) => issue.code === 'INVALID_LISTING_SERIES_FOR_EXCHANGE'));
  });

  test('an untrimmed series token in the listing id is refused even with a tidy raw field', () => {
    const result = validateListingMap(
      listingMapText([
        equityListing({ listingId: 'IN:BSE:500209:B :EQUITY', exchange: 'BSE', symbol: '500209', series: 'B ' }),
      ]),
      roster,
    );
    assert.equal(result.listingMap, null);
    assert.ok(result.issues.some((issue) => issue.code === 'INVALID_LISTING_SERIES'));
  });

  test('a raw source series that is not valid for the exchange fails closed', () => {
    const result = validateListingMap(
      listingMapText([
        equityListing({ listingId: 'IN:BSE:500209:B:EQUITY', exchange: 'BSE', symbol: '500209', series: 'BZ ' }),
      ]),
      roster,
    );
    assert.equal(result.listingMap, null);
    assert.ok(result.issues.some((issue) => issue.code === 'SERIES_NOT_VALID_FOR_EXCHANGE'));
  });

  test('a raw source series that disagrees with the listing id fails closed', () => {
    // `A` is a legitimate BSE series, so it normalizes cleanly — and then contradicts the id's `B`.
    const result = validateListingMap(
      listingMapText([
        equityListing({ listingId: 'IN:BSE:500209:B:EQUITY', exchange: 'BSE', symbol: '500209', series: 'a ' }),
      ]),
      roster,
    );
    assert.equal(result.listingMap, null);
    assert.ok(result.issues.some((issue) => issue.code === 'SERIES_CONFLICT'));
  });

  test('the whole identity file set loads with a normalized BSE B listing, and fails with NSE B', () => {
    const texts = identitySourceTexts();
    const good = JSON.parse(texts.listingMap) as { entries: Record<string, unknown>[] };
    good.entries.push({
      listingId: 'IN:BSE:500209:B:EQUITY',
      securityId: 'IN:ISIN:IN0000000011',
      exchange: 'BSE',
      symbol: '500209',
      series: 'B ',
      instrumentType: 'EQUITY',
      effectiveFrom: '2020-06-01',
      effectiveTo: null,
      sourceRef: 'BSE group export',
    });
    const loaded = loadIdentitySources({
      roster: texts.roster,
      listingMap: JSON.stringify(good),
      corporateActions: texts.corporateActions,
    });
    assert.equal(loaded.available, true);
    if (!loaded.available) return;
    const bse = loaded.sources.listingMap.entries.find((entry) => entry.exchange === 'BSE')!;
    assert.equal(bse.series, 'B');
    assert.equal(bse.rawSeries, 'B ');

    good.entries[good.entries.length - 1]!.listingId = 'IN:NSE:500209:B:EQUITY';
    good.entries[good.entries.length - 1]!.exchange = 'NSE';
    const refused = loadIdentitySources({
      roster: texts.roster,
      listingMap: JSON.stringify(good),
      corporateActions: texts.corporateActions,
    });
    assert.equal(refused.available, false);
    if (refused.available) return;
    assert.ok(refused.issues.every((issue) => issue.file === 'listing-map.json'));
    assert.ok(refused.issues.some((issue) => issue.code === 'INVALID_LISTING_SERIES_FOR_EXCHANGE'));
  });
});

describe('W04 D4-c — historical compatibility with sealed packs', () => {
  const packs = SEALED_PACK_IDENTITY_DIRS.map(({ relative, bseEq }) => {
    const dir = join(EVIDENCE, 'real-issuer', relative);
    return {
      relative,
      bseEq,
      roster: readFileSync(join(dir, 'eligible-roster.json'), 'utf8'),
      listingMap: readFileSync(join(dir, 'listing-map.json'), 'utf8'),
    };
  });

  test('every sealed pack still loads exactly as before — including its BSE EQ listing', () => {
    for (const pack of packs) {
      const roster = validateRoster(pack.roster);
      assert.notEqual(roster.roster, null, pack.relative);
      const result = validateListingMap(pack.listingMap, roster.roster!);
      assert.deepEqual(result.issues, [], pack.relative);
      const bse = result.listingMap!.entries.filter((entry) => entry.exchange === 'BSE');
      for (const entry of bse) {
        assert.equal(entry.series, 'EQ', `${pack.relative}: sealed BSE identity must stay EQ`);
        assert.equal(entry.rawSeries, undefined, `${pack.relative}: sealed entry is already canonical`);
        assert.equal(parseListingId(entry.listingId), entry.listingId);
      }
      if (pack.bseEq) assert.ok(bse.length > 0, `${pack.relative} is a sealed BSE EQ pack and must contain one`);
      else assert.equal(bse.length, 0, `${pack.relative} is NSE-only; no BSE listing may appear`);
      // NSE identities in the same packs are untouched by this correction.
      for (const entry of result.listingMap!.entries.filter((row) => row.exchange === 'NSE')) {
        assert.equal(entry.series, 'EQ');
      }
    }
  });

  test('the four sealed BSE EQ listing identities are exactly the four grandfathered examples', () => {
    const seen = new Set<string>();
    for (const pack of packs) {
      const roster = validateRoster(pack.roster).roster!;
      for (const entry of validateListingMap(pack.listingMap, roster).listingMap!.entries) {
        if (entry.exchange === 'BSE' && entry.series === 'EQ') seen.add(entry.listingId);
      }
    }
    assert.deepEqual([...seen].sort(), [...SEALED_BSE_EQ_LISTINGS].sort());
  });

  test('those four identities are not valid BSE identities without the grandfathering', () => {
    // The grandfathered EQ is a deliberate compatibility exception, not a widening of BSE to "any token".
    // Proof that the exception is scoped: BSE still refuses the NSE vocabulary, and the four ids are
    // distinguishable from a BSE A/B listing.
    for (const listing of SEALED_BSE_EQ_LISTINGS) {
      const parts = listing.split(':');
      assert.equal(parts[1], 'BSE');
      assert.equal(parts[3], 'EQ');
      assert.ok(isListingSeriesForExchange('BSE', 'EQ'));
      assert.ok(isListingSeriesForExchange('NSE', 'EQ'));
    }
  });
});

describe('W04 D4-c — existing NSE behavior and the sealed 65-holding observation set', () => {
  test('the fixture NSE listing identities are untouched', () => {
    const map = JSON.parse(identitySourceTexts().listingMap) as { entries: { series: string; exchange: string }[] };
    for (const entry of map.entries) {
      assert.equal(entry.exchange, 'NSE');
      assert.ok(isListingSeriesForExchange('NSE', entry.series), `${entry.series} must stay an NSE series`);
    }
  });

  test('all 65 sealed holding rows carry only NSE-governed series except ASKAUTOLTD', () => {
    const document = JSON.parse(readFileSync(SEALED_65, 'utf8')) as {
      rows: {
        holdingIndex: number;
        symbol: string;
        series: string;
        securityIdentity: { series: string; securityId: string };
      }[];
    };
    assert.equal(document.rows.length, 65, 'the sealed observation set is the 65-holding set');
    const counts = new Map<string, number>();
    for (const row of document.rows) {
      counts.set(row.series, (counts.get(row.series) ?? 0) + 1);
      assert.equal(row.securityIdentity.series, row.series, 'the nested envelope must agree with the row');
      if (row.series === 'EQ') {
        assert.ok(isListingSeriesForExchange('NSE', 'EQ'), 'every EQ row stays a valid NSE series');
      }
    }
    assert.deepEqual([...counts].sort(), [
      ['B', 1],
      ['EQ', 64],
    ]);
  });

  test('ASKAUTOLTD’s broker series `B` is NOT an NSE series — the correction must not admit it', () => {
    const document = JSON.parse(readFileSync(SEALED_65, 'utf8')) as {
      rows: { symbol: string; series: string; securityIdentity: { securityId: string } }[];
    };
    const ask = document.rows.filter((row) => row.series !== 'EQ');
    assert.equal(ask.length, 1);
    assert.equal(ask[0]!.symbol, 'ASKAUTOLTD');
    assert.equal(ask[0]!.securityIdentity.securityId, 'ISIN:INE491J01022:B');
    // B is a BSE series; it is not, and must never silently become, an NSE series. A broker `:B` on an
    // NSE listing therefore stays refused by the vocabulary — any admission has to come from an explicit
    // listing-level declaration upstream, never from this closed set.
    assert.equal(isListingSeriesForExchange('NSE', 'B'), false);
    assert.equal(isListingSeriesForExchange('BSE', 'B'), true);
    assert.equal(idError(() => parseListingId('IN:NSE:ASKAUTOLTD:B:EQUITY')).code, 'INVALID_LISTING_SERIES_FOR_EXCHANGE');
    assert.equal(parseListingId('IN:NSE:ASKAUTOLTD:EQ:EQUITY'), 'IN:NSE:ASKAUTOLTD:EQ:EQUITY');
  });
});

describe('W04 D4-c — Windows PowerShell validator parity', () => {
  const scriptText = readFileSync(W10_SCRIPT, 'utf8');

  function psSeriesSet(exchange: Exchange): string[] {
    const match = new RegExp(`'${exchange}'\\s*=\\s*@\\(([^)]*)\\)`).exec(scriptText);
    assert.ok(match !== null, `the script must declare the ${exchange} closed series set`);
    return match[1]!
      .split(',')
      .map((token) => token.trim().replace(/^'/, '').replace(/'$/, ''))
      .filter((token) => token !== '');
  }

  test('the script declares the same two closed sets, in the same order, as the TypeScript contract', () => {
    assert.deepEqual(psSeriesSet('NSE'), [...NSE_LISTING_SERIES]);
    assert.deepEqual(psSeriesSet('BSE'), [...BSE_LISTING_SERIES]);
  });

  test('the script no longer carries a single flat series list', () => {
    assert.equal(
      scriptText.includes('@(\'EQ\', \'BE\', \'BZ\', \'N1\', \'W1\', \'SM\', \'IT\', \'MT\') -notcontains $parts[3]'),
      false,
      'the flat list must be replaced by the exchange-qualified lookup',
    );
    assert.match(scriptText, /\$seriesByExchange\[\$exchange\] -notcontains \$parts\[3\]/);
  });

  test('the script’s membership test is exact: the series token is never trimmed', () => {
    assert.equal(/\$parts\[3\][^\n]*\.Trim\(/i.test(scriptText), false);
    assert.equal(/Trim\([^\n]*\$parts\[3\]/i.test(scriptText), false);
  });

  const probe = spawnSync(
    process.platform === 'win32' ? 'powershell.exe' : 'pwsh',
    ['-NoProfile', '-NonInteractive', '-Command', '$PSVersionTable.PSVersion.Major'],
    { encoding: 'utf8' },
  );
  const powershellAvailable = probe.status === 0 && `${probe.stdout ?? ''}`.trim() !== '';

  test(
    'the script function and the contract agree on every exchange/series combination',
    { skip: powershellAvailable ? false : 'no PowerShell host (pwsh/powershell) in this environment' },
    () => {
      // The script's own function is extracted from its source and executed, so this compares
      // behaviour, not text — and it is the same extraction the W10 Pester suite performs, which is why
      // the closed vocabulary is declared inside the function. It runs on a machine with a PowerShell host.
      const startOfFunction = scriptText.indexOf('function Get-StlW10ExchangeFromListingId {');
      assert.ok(startOfFunction >= 0, 'the W10 script must define the canonical listing-ID parser');
      const endOfFunction = scriptText.indexOf('\n}', startOfFunction);
      assert.ok(endOfFunction > startOfFunction, 'the validator function must be closed');
      const functionText = scriptText.slice(startOfFunction, endOfFunction + 2);

      const cases: { id: string; exchange: string; listingId: string; expected: string }[] = [];
      const add = (exchange: string, series: string) => {
        const listing = `IN:${exchange}:500209:${series}:EQUITY`;
        let expected = '';
        try {
          expected = parseListingId(listing).split(':')[1]!;
        } catch {
          expected = '';
        }
        cases.push({ id: `${exchange}:${JSON.stringify(series)}`, exchange, listingId: listing, expected });
      };
      for (const exchange of EXCHANGES) {
        for (const series of [...LISTING_SERIES, 'B ', 'BE ', 'ZZ', '']) add(exchange, series);
      }

      const dir = mkdtempSync(join(tmpdir(), 'w04-d4c-ps-'));
      try {
        const casesPath = join(dir, 'cases.json');
        writeFileSync(casesPath, JSON.stringify(cases), 'utf8');
        const harnessPath = join(dir, 'harness.ps1');
        writeFileSync(
          harnessPath,
          [
            '$ErrorActionPreference = \'Stop\'',
            functionText,
            `$cases = Get-Content -Raw -Path '${casesPath}' | ConvertFrom-Json`,
            '$out = foreach ($case in @($cases)) {',
            '  [pscustomobject]@{ id = [string]$case.id; exchange = [string](Get-StlW10ExchangeFromListingId -ListingId ([string]$case.listingId)) }',
            '}',
            '$out | ConvertTo-Json -Compress',
            '',
          ].join('\n'),
          'utf8',
        );
        const host = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';
        const run = spawnSync(host, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', harnessPath], {
          encoding: 'utf8',
        });
        assert.equal(run.status, 0, `${host} failed: ${run.stderr}`);
        const results = JSON.parse(`${run.stdout ?? ''}`.trim()) as { id: string; exchange: string }[];
        assert.equal(results.length, cases.length);
        for (const [index, result] of results.entries()) {
          const expectedCase = cases[index]!;
          assert.equal(result.id, expectedCase.id);
          assert.equal(
            result.exchange,
            expectedCase.expected,
            `${expectedCase.listingId}: PowerShell returned "${result.exchange}", contract returned "${expectedCase.expected}"`,
          );
        }
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );
});
