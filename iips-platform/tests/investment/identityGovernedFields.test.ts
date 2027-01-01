/**
 * Phase 1 governed identity fields — BSE scrip code and NSE 4-tier industry classification.
 *
 * Two contracts are pinned here:
 *  1. LOAD-TIME (fail-closed files): a malformed industry classification, a scrip code on a non-BSE
 *     listing, or a scrip code that differs from the governed BSE symbol refuses the whole file.
 *     Absent values load as UNVERIFIED — they are never repaired or inferred at load.
 *  2. RESOLVE-TIME (fail-closed assessability): identity can be established while assessability is
 *     refused by name — `INDUSTRY_CLASSIFICATION_UNVERIFIED` when the security carries no verified
 *     classification, `BSE_SCRIP_UNVERIFIED` when the chosen BSE listing declares no scrip code.
 *
 * The committed Phase 1 sector packs (evidence/real-issuer/PHASE1-IDENTITY-2026-12-31) are loaded
 * through the real loader and their digests.json pins verified byte-for-byte. The NSE taxonomy
 * structure document (July 2023) is pinned in the pack root and its sha256 asserted here; it defines
 * tiers only and contains no company assignments. The packs' company assignments are operator-supplied
 * and recorded in each roster, and the tests pin them per pack (classified securities: consumer 8,
 * technology 4, materials 6, auto 2 of 6, banking 4 of 4 — every ASSESSABLE security classified; auto's four
 * non-assessable securities carry `industryClassification: null` by design).
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';

import { loadIdentitySources, type IdentitySourceTexts } from '../../src/investment/identity/sources';
import { resolveIdentity } from '../../src/investment/identity/resolver';
import type { IdentityInput, IdentitySources } from '../../src/investment/identity/types';

const PACKS_ROOT = resolvePath(__dirname, '../../../evidence/real-issuer/PHASE1-IDENTITY-2026-12-31');
const SECTORS = ['banking','consumer', 'technology', 'materials', 'auto', 'capital-markets-intake', 'energy-pack', 'insurance-intake', 'telecom-intake', 'utilities-intake', 'healthcare', 'hospitality', 'industrials'] as const;
function packTexts(sector: string): IdentitySourceTexts {
  const dir = resolvePath(PACKS_ROOT, sector);
  return {
    roster: readFileSync(resolvePath(dir, 'eligible-roster.json'), 'utf8'),
    listingMap: readFileSync(resolvePath(dir, 'listing-map.json'), 'utf8'),
    corporateActions: readFileSync(resolvePath(dir, 'corporate-actions.json'), 'utf8'),
  };
}

function loadPack(sector: string): IdentitySources {
  const result = loadIdentitySources(packTexts(sector));
  assert.equal(result.available, true, `${sector} pack must load: ${JSON.stringify(result.available ? [] : result.issues, null, 2)}`);
  if (!result.available) throw new Error('unreachable');
  return result.sources;
}

const VALID_INDUSTRY = {
  taxonomy: 'NSE_INDUSTRY_CLASSIFICATION' as const,
  classificationAsOf: '2026-01-01',
  macroEconomy: 'TEST-MACRO',
  sector: 'TEST-SECTOR',
  industry: 'TEST-INDUSTRY',
  basicIndustry: 'TEST-BASIC',
};

function probe(over: Partial<IdentityInput>): IdentityInput {
  return {
    observationId: 'phase1-probe',
    source: 'HOLDING',
    isin: null,
    symbol: null,
    exchange: null,
    series: null,
    cin: null,
    companyIdHint: null,
    ...over,
  };
}

/* -------------------------------------------------------------------------------------- packs load */

describe('Phase 1 committed packs — load, digest pins, counts', () => {
  const EXPECTED: Record<string, { issuers: number; securities: number; listings: number; bse: number }> = {
    consumer: { issuers: 8, securities: 8, listings: 16, bse: 8 },
    technology: { issuers: 4, securities: 4, listings: 8, bse: 4 },
    materials: { issuers: 6, securities: 6, listings: 12, bse: 6 },
    auto: { issuers: 7, securities: 6, listings: 8, bse: 2 },
	banking: { issuers: 4, securities: 4, listings: 8, bse: 4 },
    'capital-markets-intake': { issuers: 4, securities: 4, listings: 8, bse: 4 },
    'energy-pack': { issuers: 3, securities: 3, listings: 6, bse: 3 },
    'insurance-intake': { issuers: 2, securities: 2, listings: 4, bse: 2 },
    'telecom-intake': { issuers: 3, securities: 3, listings: 6, bse: 3 },
    'utilities-intake': { issuers: 3, securities: 3, listings: 6, bse: 3 },
	healthcare: { issuers: 5, securities: 5, listings: 10, bse: 5 },
	hospitality: { issuers: 6, securities: 6, listings: 12, bse: 6 },
	industrials: { issuers: 4, securities: 4, listings: 8, bse: 4 },
  };

  for (const sector of SECTORS) {
    test(`${sector}: digests.json pins match the committed bytes, and the pack loads clean`, () => {
      const dir = resolvePath(PACKS_ROOT, sector);
      const digests = JSON.parse(readFileSync(resolvePath(dir, 'digests.json'), 'utf8')) as {
        files: Record<string, { sha256: string; bytes: number }>;
      };
      for (const name of ['eligible-roster.json', 'listing-map.json', 'corporate-actions.json']) {
        const bytes = readFileSync(resolvePath(dir, name));
        const pin = digests.files[name]!;
        assert.equal(pin.bytes, bytes.length, `${sector}/${name} byte count drifted from its digest pin`);
        assert.equal(
          pin.sha256,
          createHash('sha256').update(bytes).digest('hex'),
          `${sector}/${name} sha256 drifted from its digest pin`,
        );
      }
      const taxonomyPin = (digests as { taxonomySource?: { sha256?: string } }).taxonomySource;
      assert.ok(taxonomyPin?.sha256, `${sector}: digests.json must pin the NSE taxonomy source`);
      const taxonomyBytes = readFileSync(resolvePath(PACKS_ROOT, 'nse-industry-classification-structure-2023-07.pdf'));
      assert.equal(
        taxonomyPin!.sha256,
        createHash('sha256').update(taxonomyBytes).digest('hex'),
        'pinned taxonomy PDF bytes drifted from digests.json',
      );
      const sources = loadPack(sector);
      const exp = EXPECTED[sector]!;
      assert.equal(sources.roster.issuers.length, exp.issuers, `${sector} issuer count`);
      assert.equal(sources.roster.securities.length, exp.securities, `${sector} security count`);
      assert.equal(sources.listingMap.entries.length, exp.listings, `${sector} listing count`);
      assert.equal(
        sources.listingMap.entries.filter((entry) => entry.exchange === 'BSE').length,
        exp.bse,
        `${sector} BSE listing count`,
      );
      // Every BSE row carries the governed scrip field, equal to its governed symbol.
      for (const entry of sources.listingMap.entries.filter((row) => row.exchange === 'BSE')) {
        assert.equal(entry.bseScripCode, entry.symbol, `${entry.listingId} scrip must equal symbol`);
      }
      // Industry coverage: operator mapping applied (classificationAsOf vintage 2026-12-31).
      // Every ASSESSABLE security carries a classification; non-assessable rows may stay null.
      const classified = sources.roster.securities.filter((sec) => sec.industryClassification != null).length;
      const expectedClassified = { healthcare: 5, hospitality: 6, industrials: 4, banking: 4, consumer: 8, technology: 4, materials: 6, auto: 2, 'capital-markets-intake': 4, 'energy-pack': 3, 'insurance-intake': 2, 'telecom-intake': 3, 'utilities-intake': 3 }[sector]!;
      assert.equal(classified, expectedClassified, `${sector}: classified security count`);
      assert.ok(
        sources.roster.securities.every((sec) => sec.status !== 'ASSESSABLE' || sec.industryClassification != null),
        `${sector}: every ASSESSABLE security must carry an industry classification`,
      );
    });
  }

  test('auto: pre-demerger Tata Motors issuer row is preserved without a security, successors staged EXCLUDED', () => {
    const sources = loadPack('auto');
    const tata = sources.roster.issuers.find((issuer) => issuer.issuerId === 'IN:CIN:L28920MH1945PLC004520')!;
    assert.equal(tata.status, 'EXCLUDED');
    assert.match(tata.statusReason ?? '', /demerger/);
    assert.equal(
      sources.roster.securities.some((security) => security.issuerId === tata.issuerId),
      false,
      'the pre-demerger line has no evidenced ISIN, so it carries no security row (P3A precedent)',
    );
    for (const isin of ['INE155A01022', 'INE1TAE01010']) {
      const successor = sources.roster.securities.find((security) => security.isin === isin)!;
      const issuer = sources.roster.issuers.find((entry) => entry.issuerId === successor.issuerId)!;
      assert.equal(issuer.status, 'EXCLUDED', `${isin} successor must stay excluded until CIN/legal name are evidenced`);
      assert.equal(issuer.issuerKeyBasis, 'EQUITY_ISIN');
    }
    // P3A exclusions preserved verbatim in kind: Atul (stale custody) and SML (no verified CIN).
    const atul = sources.roster.issuers.find((issuer) => issuer.issuerId === 'IN:CIN:L54100GJ1986PLC016999')!;
    assert.equal(atul.status, 'EXCLUDED');
    assert.match(atul.statusReason ?? '', /FY18/);
    const sml = sources.roster.issuers.find((issuer) => issuer.issuerId === 'IN:EQISIN:INE294B01019')!;
    assert.equal(sml.status, 'EXCLUDED');
    assert.equal(sml.cin, null);
  });
});

/* -------------------------------------------------------------------------------- resolver gates */

describe('Phase 1 governed gates at resolve time', () => {
  test('consumer Dabur: identity established and assessable with verified industry classification', () => {
    const sources = loadPack('consumer');
    const resolution = resolveIdentity(
      probe({ isin: 'INE016A01026', symbol: 'DABUR', exchange: 'NSE', series: 'EQ' }),
      { sources, asOf: '2026-12-24' },
    );
    assert.equal(resolution.state, 'RESOLVED', JSON.stringify(resolution.failure));
    assert.equal(resolution.failure, null);
    assert.equal(resolution.issuerId, 'IN:CIN:L24230DL1975PLC007908');
    assert.equal(resolution.listingId, 'IN:NSE:DABUR:EQ:EQUITY');
    assert.equal(resolution.resolutionBasis, 'ISIN');
  });

  test('BSE scrip gate: with industry stamped, a BSE listing without bseScripCode refuses by name', () => {
    const base = loadPack('consumer');
    const stamped = structuredClone(base) as IdentitySources;
    for (const security of stamped.roster.securities) security.industryClassification = VALID_INDUSTRY;

    const withScrip = resolveIdentity(
      probe({ isin: 'INE016A01026', symbol: '500096', exchange: 'BSE', series: 'EQ' }),
      { sources: stamped, asOf: '2026-12-24' },
    );
    assert.equal(withScrip.state, 'RESOLVED', JSON.stringify(withScrip.failure));
    assert.equal(withScrip.listingId, 'IN:BSE:500096:EQ:EQUITY');

    for (const entry of stamped.listingMap.entries) {
      if (entry.exchange === 'BSE') delete entry.bseScripCode;
    }
    const withoutScrip = resolveIdentity(
      probe({ isin: 'INE016A01026', symbol: '500096', exchange: 'BSE', series: 'EQ' }),
      { sources: stamped, asOf: '2026-12-24' },
    );
    assert.equal(withoutScrip.state, 'INELIGIBLE');
    assert.equal(withoutScrip.failure?.reason, 'BSE_SCRIP_UNVERIFIED');
  });

  test('auto: successor ISIN refuses as excluded issuer; Hyundai assessable with verified industry classification', () => {
    const sources = loadPack('auto');
    const successor = resolveIdentity(probe({ isin: 'INE155A01022' }), { sources, asOf: '2026-12-24' });
    assert.equal(successor.state, 'INELIGIBLE');
    assert.equal(successor.failure?.reason, 'ISSUER_NOT_ELIGIBLE');

    const hyundai = resolveIdentity(probe({ isin: 'INE0V6F01027' }), { sources, asOf: '2026-12-24' });
    assert.equal(hyundai.state, 'RESOLVED', JSON.stringify(hyundai.failure));
    assert.equal(hyundai.failure, null);
    assert.equal(hyundai.issuerId, 'IN:CIN:L29309TN1996PLC035377');
  });
});

/* ----------------------------------------------------------------------------------- loader rejects */

describe('Phase 1 governed fields at load time (fail-closed files)', () => {
  test('a malformed industry classification refuses the roster file', () => {
    const texts = packTexts('consumer');
    const roster = JSON.parse(texts.roster) as { securities: Record<string, unknown>[] };
    roster.securities[0]!.industryClassification = { taxonomy: 'NSE_INDUSTRY_CLASSIFICATION', classificationAsOf: '2026-01-01', macroEconomy: 'X' };
    const result = loadIdentitySources({ ...texts, roster: JSON.stringify(roster) });
    assert.equal(result.available, false);
    if (!result.available) {
      assert.ok(result.issues.some((issue) => issue.code === 'INDUSTRY_CLASSIFICATION_INVALID'), JSON.stringify(result.issues));
    }
  });

  test('a scrip code on an NSE listing refuses the listing map', () => {
    const texts = packTexts('consumer');
    const map = JSON.parse(texts.listingMap) as { entries: Record<string, unknown>[] };
    map.entries.find((entry) => entry.exchange === 'NSE')!.bseScripCode = '500096';
    const result = loadIdentitySources({ ...texts, listingMap: JSON.stringify(map) });
    assert.equal(result.available, false);
    if (!result.available) {
      assert.ok(result.issues.some((issue) => issue.code === 'BSE_SCRIP_ON_NON_BSE'), JSON.stringify(result.issues));
    }
  });

  test('a scrip code that differs from the governed BSE symbol refuses the listing map', () => {
    const texts = packTexts('consumer');
    const map = JSON.parse(texts.listingMap) as { entries: Record<string, unknown>[] };
    map.entries.find((entry) => entry.exchange === 'BSE')!.bseScripCode = '999999';
    const result = loadIdentitySources({ ...texts, listingMap: JSON.stringify(map) });
    assert.equal(result.available, false);
    if (!result.available) {
      assert.ok(result.issues.some((issue) => issue.code === 'BSE_SCRIP_SYMBOL_MISMATCH'), JSON.stringify(result.issues));
    }
  });

  test('a well-formed classification loads and satisfies the gate (technology Infosys, both venues)', () => {
    const texts = packTexts('technology');
    const roster = JSON.parse(texts.roster) as { securities: Record<string, unknown>[] };
    for (const security of roster.securities) security.industryClassification = VALID_INDUSTRY;
    const result = loadIdentitySources({ ...texts, roster: JSON.stringify(roster) });
    assert.equal(result.available, true, JSON.stringify(result.available ? [] : result.issues));
    if (!result.available) return;
    const bse = resolveIdentity(
      probe({ isin: 'INE009A01021', symbol: '500209', exchange: 'BSE', series: 'EQ' }),
      { sources: result.sources, asOf: '2026-12-24' },
    );
    assert.equal(bse.state, 'RESOLVED', JSON.stringify(bse.failure));
    assert.equal(bse.listingId, 'IN:BSE:500209:EQ:EQUITY');
  });
});
