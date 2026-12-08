/**
 * W12 `DEP-6` — the ingestion handling of the two governed *absence* states of `sector`.
 *
 * WHAT DEP-6 DECIDED, AND WHAT THIS FILE PINS. Read §`VALUATION INGESTION` below with `DEP-9`
 * (Option B) in force: admission is defined in the DEP-9 suite; this file pins the vocabulary and
 * the identity seams, which DEP-9 did not touch. The approved IPD contract
 * `W12-W04-MAPPING-2-AND-DELIVERY-SCOPE-CONTRACT-2026-12-06` §2 serializes a holding's IRR sector
 * in exactly four states: a canonical sector (`D2a`–`D2e`, prior `REL-1`), an owner-ratified
 * explicit `"UNCLASSIFIED"` (`D3` — `ECOSMOBLTY`, `GATEWAY`, `GPPL`, `IGIL`), or JSON `null`
 * (`UNDECIDED_NULL`). The last two are governed absence, not a sector and not a typo.
 *
 * The two IRR seams treat them differently, deliberately, and this suite is the executable record
 * of that split — `DEP-6` asks for the handling to be *defined*, and a definition that is not
 * asserted is a comment:
 *
 * - IDENTITY INGESTION (`identity/sources.ts`) ACCEPTS both states with zero issues: the loader
 *   already defines `UNCLASSIFIED` as the sector-of-no-sector and defaults a `null` to it in
 *   memory, while the raw bytes keep the two states distinct. This is the seam the W12 handoff
 *   actually travels (`provision-identity`), and refusing there would refuse the governed roster.
 * - VALUATION INGESTION (`ingestion/sectorValidation.ts`, reached by the `ingest` CLI and by
 *   `lint-roster-sectors.ts`) REPORTS both as not-a-vocabulary-value — `null` as `NULL`,
 *   `"UNCLASSIFIED"` as `NOT_IN_VOCABULARY` — which is unchanged. What changed is the DECISION on
 *   top of it: `DEP-9` (Option B, owner decision 2026-12-08) decided the governance act DEP-6 §5
 *   named — the valuation dataset MAY carry issuers that cannot be measured, as an explicitly
 *   reported unmeasurable population. Admission, disclosure and the denominator are pinned in
 *   `tests/investment/w12Dep9UnmeasurablePopulation.test.ts`. The raw vocabulary guard itself is
 *   not relaxed here and never was: it refuses neither more nor less than it did.
 *
 * WHAT THIS FILE DOES NOT DO. It adds no vocabulary — `SECTOR_NAMES` stays exactly the thirteen and
 * is asserted to be exactly the thirteen; it never coerces an absence into a real sector; it never
 * conflates `null` with `"UNCLASSIFIED"`; and it adds no exception to any guard.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { SECTOR_NAMES, isSectorName } from '../../src/investment/contracts/operatingMetrics';
import {
  assertValidIssuerSectors,
  findInvalidIssuerSectors,
  type UnvalidatedIssuer,
} from '../../src/investment/ingestion/sectorValidation';
import { loadIdentitySources, validateRoster } from '../../src/investment/identity/sources';

/**
 * A three-issuer, three-file identity set shaped exactly like a Mapping-2 `PORTFOLIO_SUBSET`
 * export, reduced to one issuer per state so each state is independently observable. The ISINs and
 * CINs are the repository's existing synthetic fixture identifiers; no real issuer is represented
 * and no IPD handoff byte is vendored here (repository boundary).
 */
const GOVERNED_UNCLASSIFIED = 'IN:CIN:L72200KA1981PLC013115';
const UNDECIDED_NULL = 'IN:CIN:L65110MH1995PLC000002';
const CANONICAL_SECTOR = 'IN:CIN:U66010MH2000PLC000004';

const ROSTER_LABEL = 'W12 DEP-6 ingestion-handling fixture (synthetic): four-state sector export';

const rosterText = JSON.stringify(
  {
    schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1',
    rosterLabel: ROSTER_LABEL,
    issuers: [
      {
        // `D3` — owner-ratified explicit absence. The value the four NSE Services holdings emit.
        issuerId: GOVERNED_UNCLASSIFIED,
        legalName: 'Governed Unclassified Holdings Limited (synthetic)',
        cin: 'L72200KA1981PLC013115',
        equityIsin: 'IN0000000011',
        issuerKeyBasis: 'CIN',
        sector: 'UNCLASSIFIED',
        subSegment: null,
        status: 'ELIGIBLE',
        statusReason: null,
        foreignIssuer: false,
      },
      {
        // `UNDECIDED_NULL` — no decision yet. Distinct from the state above, and kept so.
        issuerId: UNDECIDED_NULL,
        legalName: 'Undecided Null Holdings Limited (synthetic)',
        cin: 'L65110MH1995PLC000002',
        equityIsin: 'IN0000000037',
        issuerKeyBasis: 'CIN',
        sector: null,
        subSegment: null,
        status: 'ELIGIBLE',
        statusReason: null,
        foreignIssuer: false,
      },
      {
        // A canonical sector, carried untouched — the control case for non-coercion.
        issuerId: CANONICAL_SECTOR,
        legalName: 'Canonical Sector Holdings Limited (synthetic)',
        cin: 'U66010MH2000PLC000004',
        equityIsin: 'IN0000000052',
        issuerKeyBasis: 'CIN',
        sector: 'Consumer',
        subSegment: null,
        status: 'ELIGIBLE',
        statusReason: null,
        foreignIssuer: false,
      },
    ],
    securities: [
      { securityId: 'IN:ISIN:IN0000000011', issuerId: GOVERNED_UNCLASSIFIED, isin: 'IN0000000011', instrumentType: 'EQUITY', status: 'ASSESSABLE', statusReason: null },
      { securityId: 'IN:ISIN:IN0000000037', issuerId: UNDECIDED_NULL, isin: 'IN0000000037', instrumentType: 'EQUITY', status: 'ASSESSABLE', statusReason: null },
      { securityId: 'IN:ISIN:IN0000000052', issuerId: CANONICAL_SECTOR, isin: 'IN0000000052', instrumentType: 'EQUITY', status: 'ASSESSABLE', statusReason: null },
    ],
  },
  null,
  2,
);

const listingMapText = JSON.stringify(
  {
    schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1',
    entries: [
      { listingId: 'IN:NSE:GOVUNC:EQ:EQUITY', securityId: 'IN:ISIN:IN0000000011', exchange: 'NSE', symbol: 'GOVUNC', series: 'EQ', instrumentType: 'EQUITY', effectiveFrom: '2020-06-01', effectiveTo: null, sourceRef: 'DEP-6 fixture listing' },
      { listingId: 'IN:NSE:UNDNULL:EQ:EQUITY', securityId: 'IN:ISIN:IN0000000037', exchange: 'NSE', symbol: 'UNDNULL', series: 'EQ', instrumentType: 'EQUITY', effectiveFrom: '2018-04-02', effectiveTo: null, sourceRef: 'DEP-6 fixture listing' },
      { listingId: 'IN:NSE:CANSEC:EQ:EQUITY', securityId: 'IN:ISIN:IN0000000052', exchange: 'NSE', symbol: 'CANSEC', series: 'EQ', instrumentType: 'EQUITY', effectiveFrom: '2022-01-10', effectiveTo: null, sourceRef: 'DEP-6 fixture listing' },
    ],
  },
  null,
  2,
);

const corporateActionsText = JSON.stringify(
  { schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1', actions: [] },
  null,
  2,
);

const rawIssuers = (): readonly UnvalidatedIssuer[] =>
  (JSON.parse(rosterText) as { issuers: UnvalidatedIssuer[] }).issuers;

describe('DEP-6 — the thirteen-sector vocabulary is untouched by the absence states', () => {
  test('SECTOR_NAMES is exactly the thirteen canonical sectors', () => {
    assert.equal(SECTOR_NAMES.length, 13, `expected exactly 13 sectors, found ${SECTOR_NAMES.length}`);
    assert.deepEqual(
      [...SECTOR_NAMES].sort(),
      [
        'Auto', 'Banking', 'Capital Markets', 'Consumer', 'Energy', 'Healthcare', 'Hospitality',
        'Industrials', 'Insurance', 'Materials', 'Technology', 'Telecom', 'Utilities',
      ],
    );
  });

  test('neither absence state is a sector, and neither NSE tier label joined the vocabulary', () => {
    // `UNCLASSIFIED` is a governed absence, not a fourteenth sector.
    assert.equal(isSectorName('UNCLASSIFIED'), false, 'UNCLASSIFIED must never be a sector name');
    assert.equal((SECTOR_NAMES as readonly string[]).includes('UNCLASSIFIED'), false);
    // `Services` is the NSE L1/L2 label of the four D3 holdings; admitting it would be DEP-9, not DEP-6.
    assert.equal(isSectorName('Services'), false, 'the NSE tier label must not enter the IRR vocabulary');
    assert.equal((SECTOR_NAMES as readonly string[]).includes('Services'), false);
    // Absence is not a name under any spelling.
    assert.equal(isSectorName(null), false);
    assert.equal(isSectorName(undefined), false);
  });
});

describe('DEP-6 — the raw vocabulary guards report governed absence distinctly (DEP-9 admits it at the gate, not here)', () => {
  test('"UNCLASSIFIED" is refused as NOT_IN_VOCABULARY and null as NULL — two different reasons', () => {
    const found = findInvalidIssuerSectors(rawIssuers());
    assert.equal(found.length, 2, 'exactly the two absence states are refused; the canonical sector is not');

    const unclassified = found.find((entry) => entry.issuerId === GOVERNED_UNCLASSIFIED)!;
    const undecided = found.find((entry) => entry.issuerId === UNDECIDED_NULL)!;
    assert.equal(unclassified.reason, 'NOT_IN_VOCABULARY');
    assert.equal(undecided.reason, 'NULL');
    assert.notEqual(unclassified.reason, undecided.reason, 'the two states must never be conflated');
    assert.equal(found.some((entry) => entry.issuerId === CANONICAL_SECTOR), false, 'a canonical sector is not refused');
  });

  test('the refusal proposes no replacement sector — absence is reported, not repaired', () => {
    for (const entry of findInvalidIssuerSectors(rawIssuers())) {
      assert.equal(entry.suggestion, null, `${entry.issuerId}: no sector may be suggested for an absence state`);
    }
  });

  test('the two states are rendered distinguishably, so an operator can tell them apart', () => {
    const found = findInvalidIssuerSectors(rawIssuers());
    const received = new Map(found.map((entry) => [entry.issuerId, entry.received]));
    assert.equal(received.get(UNDECIDED_NULL), 'null', 'a null must render as null, not as a word');
    assert.equal(received.get(GOVERNED_UNCLASSIFIED), JSON.stringify('UNCLASSIFIED'));
    assert.notEqual(received.get(UNDECIDED_NULL), received.get(GOVERNED_UNCLASSIFIED));
  });

  test('assertValidIssuerSectors refuses the roster before anything is written, naming both issuers', () => {
    // The raw guard is unchanged and still strict: it is the vocabulary authority that the lint
    // and the classifier share. The ingest CLI no longer calls it for admission decisions (DEP-9),
    // and possibly defective rosters are refused there by the same authority before anything is
    // written; this pin keeps the raw guard's behaviour fixed for every other caller.
    let message = '';
    try {
      assertValidIssuerSectors(rawIssuers(), 'roster.json');
      assert.fail('a roster carrying governed absence must be refused by the raw ingestion guard');
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    assert.match(message, /invalid sector in roster\.json/);
    assert.match(message, /IN:CIN:L72200KA1981PLC013115/, 'the D3 issuer must be named');
    assert.match(message, /IN:CIN:L65110MH1995PLC000002/, 'the undecided issuer must be named');
    assert.match(message, /NOT_IN_VOCABULARY/);
    assert.match(message, /NULL/);
    assert.match(message, /No dataset was written/);
  });
});

describe('DEP-6 — identity ingestion accepts governed absence and keeps the states distinct', () => {
  test('the governed three-file set loads with zero issues', () => {
    const loaded = loadIdentitySources({
      roster: rosterText,
      listingMap: listingMapText,
      corporateActions: corporateActionsText,
    });
    assert.equal(loaded.available, true, JSON.stringify(loaded.available ? [] : loaded.issues, null, 2));
    const raw = validateRoster(rosterText);
    assert.notEqual(raw.roster, null);
    assert.deepEqual(raw.issues, [], 'the identity loader must not raise an issue for either absence state');
    if (loaded.available) {
      assert.equal(loaded.sources.roster.issuers.length, 3);
      assert.equal(loaded.sources.sourceSummary.corporateActionCount, 0);
    }
  });

  test('the raw bytes keep null and "UNCLASSIFIED" apart; only the in-memory default unifies them', () => {
    // On disk the distinction survives — this is what makes the states auditable.
    const onDisk = JSON.parse(rosterText) as { issuers: Record<string, unknown>[] };
    const undecidedRow = onDisk.issuers.find((row) => row.issuerId === UNDECIDED_NULL)!;
    const unclassifiedRow = onDisk.issuers.find((row) => row.issuerId === GOVERNED_UNCLASSIFIED)!;
    assert.equal('sector' in undecidedRow, true, 'the null must be an explicit null, not an omitted key');
    assert.equal(undecidedRow.sector, null);
    assert.equal(unclassifiedRow.sector, 'UNCLASSIFIED');
    assert.notEqual(undecidedRow.sector, unclassifiedRow.sector);

    // In memory the loader's documented default applies to the null only; the explicit value is unchanged.
    const loaded = validateRoster(rosterText).roster!;
    const byId = new Map(loaded.issuers.map((issuer) => [issuer.issuerId, issuer.sector]));
    assert.equal(byId.get(GOVERNED_UNCLASSIFIED), 'UNCLASSIFIED');
    assert.equal(byId.get(UNDECIDED_NULL), 'UNCLASSIFIED', 'the documented loader default, applied in memory only');
    assert.equal(byId.get(CANONICAL_SECTOR), 'Consumer', 'a canonical sector is carried through untouched');
  });

  test('the loader default is never mistaken for a sector by the ingestion classifier', () => {
    // Even after the in-memory default, both absence states remain non-sectors to the guard: the
    // loader is not a back door that makes an unclassified issuer measurable.
    const loaded = validateRoster(rosterText).roster!;
    const found = findInvalidIssuerSectors(
      loaded.issuers.map((issuer) => ({ issuerId: issuer.issuerId, legalName: issuer.legalName, sector: issuer.sector })),
    );
    assert.deepEqual(found.map((entry) => entry.issuerId).sort(), [UNDECIDED_NULL, GOVERNED_UNCLASSIFIED].sort());
    for (const entry of found) assert.equal(entry.reason, 'NOT_IN_VOCABULARY');
    assert.equal(found.some((entry) => entry.issuerId === CANONICAL_SECTOR), false);
  });

  test('a real sector is never coerced into an absence state', () => {
    const loaded = validateRoster(rosterText).roster!;
    const canonical = loaded.issuers.find((issuer) => issuer.issuerId === CANONICAL_SECTOR)!;
    assert.equal(canonical.sector, 'Consumer');
    assert.equal(isSectorName(canonical.sector), true);
  });
});
