/**
 * Phase 4 CI lock (SS16.695) — committed Phase 1 bridge coverage may only grow by deliberate re-pin.
 *
 * The Phase 1 identity packs (`evidence/real-issuer/PHASE1-IDENTITY-2026-12-31/`) are the committed
 * bridge between operator data and assessability. This lock pins, per pack: the record universe
 * (issuer/security/listing totals, exact), the ELIGIBLE issuer ID set, the EXCLUDED issuer ID set,
 * and the non-ASSESSABLE security set (isin + status). Semantics:
 *   - any shrink of ELIGIBLE issuers or ASSESSABLE securities fails by name;
 *   - any other movement (growth, substitution, reclassification) fails the exact-set asserts —
 *     admitting coverage is a deliberate act: update the packs AND this pin in the same PR, with a
 *     tracker section. Silent coverage loss (or silent gain) is impossible.
 * Auto exclusions are pinned explicitly by ID (demerger successors TMPV/TMCV staged EXCLUDED;
 * stale-filing and renamed issuers EXCLUDED; their securities OUT_OF_SCOPE / INELIGIBLE).
 * banking admission note referencing SS16.695
 * * Byte-level integrity (SHA-256 digests) stays with the identity gates
 * (`identityGovernedFields.test.ts`); this lock covers the semantic coverage counts and sets.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PACKS_ROOT = resolve(__dirname, '../../../evidence/real-issuer/PHASE1-IDENTITY-2026-12-31');

interface PackPin {
  readonly issuersTotal: number;
  readonly securitiesTotal: number;
  readonly listings: number;
  readonly eligibleIssuers: readonly string[];
  readonly excludedIssuers: readonly string[];
  readonly nonAssessableSecurities: readonly { readonly isin: string; readonly status: string }[];
}

const PINS: Readonly<Record<string, PackPin>> = {
  banking: {
  issuersTotal: 4,
  securitiesTotal: 4,
  listings: 8,
  eligibleIssuers: [
    'IN:CIN:L36911RJ1996PLC011381',
    'IN:CIN:L65920MH1994PLC080618',
    'IN:CIN:L65190GJ1994PLC021012',
    'IN:EQISIN:INE062A01020',
  ],
  excludedIssuers: [],
  nonAssessableSecurities: [],
},

healthcare: {
    issuersTotal: 5,
    securitiesTotal: 5,
    listings: 10,
    eligibleIssuers: [
      'IN:CIN:L85110TN1979PLC008035',
      'IN:CIN:L24239MH1935PLC002380',
      'IN:CIN:L85195TG1984PLC004507',
      'IN:CIN:L74899DL1995PLC065388',
      'IN:CIN:L72200MH2001PLC322854',
    ],
    excludedIssuers: [],
    nonAssessableSecurities: [],
  },
  hospitality: {
    issuersTotal: 6,
    securitiesTotal: 6,
    listings: 12,
    eligibleIssuers: [
      'IN:CIN:L55101MH1986PLC038538',
      'IN:CIN:L55101WB1949PLC017981',
      'IN:CIN:L74999MH1902PLC000183',
      'IN:CIN:L74899HR1992PLC140546',
      'IN:CIN:L55101KA1986PLC007392',
      'IN:CIN:L55101WB1971PLC028152',
    ],
    excludedIssuers: [],
    nonAssessableSecurities: [],
  },
  industrials: {
    issuersTotal: 4,
    securitiesTotal: 4,
    listings: 8,
    eligibleIssuers: [
      'IN:CIN:L29112PN1962PLC012276',
      'IN:CIN:L28920MH1957PLC010839',
      'IN:CIN:L70109TG1995PLC019116',
      'IN:CIN:L45200MH2005PLC152061',
    ],
    excludedIssuers: [],
    nonAssessableSecurities: [],
  },
  
consumer: {
    issuersTotal: 8,
    securitiesTotal: 8,
    listings: 16,
    eligibleIssuers: [
      'IN:CIN:L15140MH1933PLC002030', 'IN:CIN:L24230DL1975PLC007908', 'IN:CIN:L24220MH1945PLC004598',
      'IN:CIN:L15202DL1959PLC003786', 'IN:CIN:L15412WB1918PLC002964', 'IN:CIN:L15140MH1988PLC049208',
      'IN:CIN:L51900MH2000PLC126473', 'IN:CIN:L74899UP1995PLC043677',
    ],
    excludedIssuers: [],
    nonAssessableSecurities: [],
  },
  technology: {
    issuersTotal: 4,
    securitiesTotal: 4,
    listings: 8,
    eligibleIssuers: [
      'IN:CIN:L85110KA1981PLC013115', 'IN:CIN:L72300PN1990PLC056696',
      'IN:CIN:L74140DL1991PLC046369', 'IN:CIN:L64200MH1986PLC041370',
    ],
    excludedIssuers: [],
    nonAssessableSecurities: [],
  },
  materials: {
    issuersTotal: 6,
    securitiesTotal: 6,
    listings: 12,
    eligibleIssuers: [
      'IN:CIN:L27100MH1907PLC000260', 'IN:CIN:L27109DL1973GOI006454', 'IN:CIN:L26940MH2000PLC128420',
      'IN:CIN:L26943RJ1979PLC001935', 'IN:CIN:L27203OR1981GOI000920', 'IN:CIN:L13209MH1965PLC291394',
    ],
    excludedIssuers: [],
    nonAssessableSecurities: [],
  },
  auto: {
    issuersTotal: 7,
    securitiesTotal: 6,
    listings: 8,
    eligibleIssuers: [
      'IN:CIN:L29309TN1996PLC035377', // Hyundai Motor India Limited
      'IN:CIN:L34103DL1981PLC011375', // Maruti Suzuki India Limited
    ],
    excludedIssuers: [
      'IN:CIN:L28920MH1945PLC004520', // TATAMOTORS — demerger policy pending (absent on 2026-12-24 Bhavcopy)
      'IN:CIN:L54100GJ1986PLC016999', // custody filings stale (FY18–FY20 only)
      'IN:EQISIN:INE294B01019', // renamed from SMLISUZU; disclosures/CIN pending
      'IN:EQISIN:INE155A01022', // TMPV demerger successor — staged EXCLUDED
      'IN:EQISIN:INE1TAE01010', // TMCV demerger successor — staged EXCLUDED
    ],
    nonAssessableSecurities: [
      { isin: 'INE951D01028', status: 'OUT_OF_SCOPE' },
      { isin: 'INE294B01019', status: 'OUT_OF_SCOPE' },
      { isin: 'INE155A01022', status: 'INELIGIBLE' },
      { isin: 'INE1TAE01010', status: 'INELIGIBLE' },
    ],
  },
};

const readJson = (path: string): any => JSON.parse(readFileSync(path, 'utf8'));

for (const [pack, pin] of Object.entries(PINS)) {
  test(`Phase 1 bridge lock (${pack}): coverage may only grow by deliberate re-pin`, () => {
    const dir = join(PACKS_ROOT, pack);
    const roster = readJson(join(dir, 'eligible-roster.json'));
    const listings = readJson(join(dir, 'listing-map.json')).entries as unknown[];

    assert.equal(roster.issuers.length, pin.issuersTotal, `${pack}: issuer universe changed (${roster.issuers.length} != pinned ${pin.issuersTotal}) — re-pin SS16.695 lock in the same PR as the pack change`);
    assert.equal(roster.securities.length, pin.securitiesTotal, `${pack}: security universe changed (${roster.securities.length} != pinned ${pin.securitiesTotal})`);
    assert.equal(listings.length, pin.listings, `${pack}: listing count changed (${listings.length} != pinned ${pin.listings})`);

    const eligible = (roster.issuers as any[]).filter((i) => i.status === 'ELIGIBLE').map((i) => String(i.issuerId));
    assert.ok(
      eligible.length >= pin.eligibleIssuers.length,
      `${pack}: ELIGIBLE issuer count shrank (${eligible.length} < pinned ${pin.eligibleIssuers.length}) — committed bridge coverage may only grow`,
    );
    assert.deepEqual([...eligible].sort(), [...pin.eligibleIssuers].sort(), `${pack}: ELIGIBLE issuer set differs from the SS16.695 pin`);

    const excluded = (roster.issuers as any[]).filter((i) => i.status === 'EXCLUDED').map((i) => String(i.issuerId));
    assert.deepEqual([...excluded].sort(), [...pin.excludedIssuers].sort(), `${pack}: EXCLUDED issuer set differs from the SS16.695 pin (Auto exclusions are pinned explicitly, not silently)`);

    const assessable = (roster.securities as any[]).filter((s) => s.status === 'ASSESSABLE');
    assert.ok(
      assessable.length >= pin.securitiesTotal - pin.nonAssessableSecurities.length,
      `${pack}: ASSESSABLE security count shrank (${assessable.length} < pinned ${pin.securitiesTotal - pin.nonAssessableSecurities.length})`,
    );
    const nonAssessable = (roster.securities as any[])
      .filter((s) => s.status !== 'ASSESSABLE')
      .map((s) => ({ isin: String(s.isin), status: String(s.status) }))
      .sort((a, b) => a.isin.localeCompare(b.isin));
    assert.deepEqual(
      nonAssessable,
      [...pin.nonAssessableSecurities].sort((a, b) => a.isin.localeCompare(b.isin)),
      `${pack}: non-ASSESSABLE security set (isin/status) differs from the SS16.695 pin`,
    );
  });
}
