/**
 * W12 — the committed 65-holding eligible-roster PROPOSAL, pinned as testable invariants.
 *
 * `docs/integration/W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json` is the PROPOSED consumer-side
 * roster for the 65 active holdings of DHAN_PORTFOLIO (W13 rev 4). It is not loadable as a runtime
 * eligible roster — statuses are `PROPOSED` and acceptance is an owner act — but its *content
 * invariants* are owner-approved on 2026-12-06 and are pinned here so an accidental edit or a
 * well-meaning "fix" cannot silently:
 *
 *   - drop or duplicate a holding (all 65 must remain, exactly once),
 *   - detach an issuer/security from its ISIN/companyId identity relationship,
 *   - lose an owner-approved special treatment (INFY REL-1 CIN retention, RATEGAIN owner-supplied
 *     CIN, GRAUWEIL owner-confirmed CIN, GEEKAYWIRE NSE-only listing, ASKAUTOLTD governed EQ
 *     series with broker `:B` preserved in lineage),
 *   - collapse the five ODR-approved sector mappings or the four explicit UNCLASSIFIED holdings,
 *   - reclassify the proposal as accepted, or flip a `PROPOSED` status,
 *   - or invent IPD master data (the three open IPD actions must stay flagged, not silently fixed).
 *
 * Only existing `SECTOR_NAMES` values are admitted by `isSectorName`; `UNCLASSIFIED` is the
 * identity loader's explicit label for unavailable sectors. No expectation here modifies valuation,
 * coverage or qualification logic.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { isValidCin, isValidIsin } from '../../src/investment/contracts/ids';
import { isSectorName } from '../../src/investment/contracts/operatingMetrics';

const ROOT = resolve(__dirname, '..', '..', '..');
const ARTIFACT = join(ROOT, 'docs', 'integration', 'W12-ELIGIBLE-ROSTER-PROPOSED-2026-12-06.json');

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyRec = any;
const doc: AnyRec = JSON.parse(readFileSync(ARTIFACT, 'utf8'));
const issuers: AnyRec[] = doc.issuers;
const securities: AnyRec[] = doc.securities;
const bySymbol = new Map<string, AnyRec>(issuers.map((i) => [i.verification?.brokerSymbol, i]));
const secByIsin = new Map<string, AnyRec>(securities.map((s) => [s.isin, s]));

describe('W12 eligible-roster proposal — structure and exactly-once', () => {
  test('declares the unaccepted proposal state', () => {
    assert.equal(doc.approvalState, 'PROPOSED_PENDING_OWNER_REVIEW');
    assert.equal(doc.proposal, true);
  });

  test('all 65 active holdings are represented exactly once', () => {
    assert.equal(issuers.length, 65);
    assert.equal(securities.length, 65);
    assert.equal(secByIsin.size, 65);
    assert.equal(new Set(issuers.map((i) => i.companyId)).size, 65);
    assert.equal(new Set(issuers.map((i) => i.issuerId)).size, 65);
    assert.equal(new Set(issuers.map((i) => i.equityIsin)).size, 65);
    assert.equal(new Set(securities.map((s) => s.securityId)).size, 65);
    const retains = issuers.filter((i) => i.rosterAction === 'RETAIN');
    assert.equal(retains.length, 1);
    assert.equal(retains[0].companyId, 'EQ_INFY_IN');
  });

  test('every ISIN is valid, and every CIN-keyed issuer is structurally valid and self-keyed', () => {
    for (const issuer of issuers) {
      assert.ok(isValidIsin(issuer.equityIsin), `issuer ${issuer.companyId} equityIsin`);
      if (issuer.issuerKeyBasis === 'CIN') {
        assert.ok(issuer.cin && isValidCin(issuer.cin), `issuer ${issuer.companyId} cin`);
        assert.equal(issuer.issuerId, `IN:CIN:${issuer.cin}`);
      } else {
        assert.equal(issuer.issuerKeyBasis, 'EQUITY_ISIN');
        assert.equal(issuer.cin, null);
        assert.equal(issuer.issuerId, `IN:EQISIN:${issuer.equityIsin}`);
      }
    }
    for (const security of securities) {
      assert.ok(isValidIsin(security.isin));
      assert.equal(security.securityId, `IN:ISIN:${security.isin}`);
      assert.ok(issuers.some((i) => i.issuerId === security.issuerId));
    }
  });

  test('statuses remain PROPOSED; no status is flipped by this work', () => {
    assert.ok(issuers.every((i) => i.status === 'PROPOSED'));
    assert.ok(securities.every((s) => s.status === 'PROPOSED'));
  });
});

describe('W12 eligible-roster proposal — owner-approved special treatments (2026-12-06)', () => {
  test('INFY retains the accepted REL-1 CIN; the IPD master divergence stays flagged', () => {
    const infy = bySymbol.get('INFY')!;
    assert.equal(infy.cin, 'L85110KA1981PLC013115');
    assert.ok(infy.verification.flags.includes('CIN_DIVERGENCE_REL1_VS_MASTER'));
    assert.ok(doc.ipdCorrectionsFlagged.some((f: string) => f.includes('EQ_INFY_IN')));
  });

  test('RATEGAIN records the owner-supplied CIN; master population stays flagged', () => {
    const rategain = bySymbol.get('RATEGAIN')!;
    assert.equal(rategain.cin, 'L72900DL2012PLC244966');
    assert.ok(doc.ipdCorrectionsFlagged.some((f: string) => f.includes('EQ_RATEGAIN_IN')));
  });

  test('GRAUWEIL records the owner-confirmed CIN; the master marker stays flagged', () => {
    const grauweil = bySymbol.get('GRAUWEIL')!;
    assert.equal(grauweil.cin, 'L74999MH1957PLC010975');
    assert.equal(grauweil.issuerId, 'IN:CIN:L74999MH1957PLC010975');
    assert.equal(grauweil.issuerKeyBasis, 'CIN');
    assert.equal(grauweil.masterRecordedCin, 'EXEMPT-STRUCT-GRAUWEIL');
    assert.ok(grauweil.verification.flags.includes('IPD_MASTER_CIN_MISSING_FLAGGED'));
    assert.ok(doc.ipdCorrectionsFlagged.some((f: string) => f.includes('EQ_GRAUWEIL_IN')));
  });

  test('GEEKAYWIRE remains valid NSE-only; no BSE listing is created', () => {
    const geek = bySymbol.get('GEEKAYWIRE')!;
    const listings = geek.verification.listings as AnyRec[];
    assert.ok(listings.some((l) => l.exchange === 'NSE' && l.status === 'ACTIVE'));
    assert.ok(!listings.some((l) => l.exchange === 'BSE'));
    assert.ok(geek.verification.flags.includes('NSE_ONLY_LISTING_RECORDED'));
    assert.equal(geek.verification.listingScope, 'NSE_ONLY');
    assert.equal(geek.verification.bseListing, 'ABSENT_DO_NOT_CREATE');
  });

  test('ASKAUTOLTD keeps governed NSE EQ with broker :B preserved in lineage', () => {
    const ask = bySymbol.get('ASKAUTOLTD')!;
    const nse = (ask.verification.listings as AnyRec[]).find((l) => l.exchange === 'NSE');
    assert.equal(nse.status, 'ACTIVE');
    assert.equal(nse.series, 'EQ');
    assert.equal(ask.verification.brokerSeries, 'B');
    assert.equal(ask.verification.symbolSeriesLineage.brokerReportedSecurityId, 'INE491J01022:B');
    assert.equal(ask.verification.symbolSeriesLineage.brokerReportedSeries, 'B');
    assert.equal(ask.verification.symbolSeriesLineage.governedSeries, 'EQ');
    assert.equal(ask.verification.symbolSeriesLineage.discrepancy, 'BROKER_SERIES_B_VS_GOVERNED_EQ');
    assert.ok(ask.verification.flags.includes('SERIES_EQ_SET_BY_OWNER_DECISION'));
    assert.ok(ask.verification.flags.includes('BROKER_SERIES_B'));
    assert.ok(ask.verification.flags.includes('SERIES_DISCREPANCY_FLAGGED'));
  });
});

describe('W12 eligible-roster proposal — ODR-approved sector mappings', () => {
  const MAPPINGS: Record<string, string> = {
    SIYSIL: 'Consumer',
    MATRIMONY: 'Consumer',
    MUFTI: 'Consumer',
    VMM: 'Consumer',
    LANDMARK: 'Auto',
  };

  test('the five approved mappings are recorded exactly', () => {
    assert.deepEqual(doc.ownerApprovedSectorMappings.irrSectorBySymbol, MAPPINGS);
    for (const [symbol, sector] of Object.entries(MAPPINGS)) {
      assert.ok(isSectorName(sector), `${sector} must remain a SECTOR_NAMES member`);
      assert.equal(bySymbol.get(symbol).sector, sector);
    }
  });

  test('the four Services holdings stay explicitly UNCLASSIFIED and in the denominator', () => {
    const unclassified = ['ECOSMOBLTY', 'GATEWAY', 'GPPL', 'IGIL'];
    assert.deepEqual(doc.ownerApprovedSectorMappings.explicitlyUnclassified, unclassified);
    for (const symbol of unclassified) {
      const issuer = bySymbol.get(symbol);
      assert.ok(issuer, `${symbol} must remain in the roster`);
      assert.equal(issuer.sector, 'UNCLASSIFIED');
    }
    // Unclassified holdings still occupy rows; the denominator stays 65.
    assert.equal(issuers.filter((i) => i.sector === 'UNCLASSIFIED').length >= 4, true);
    assert.equal(issuers.length, 65);
  });

  test('master sector evidence stays UNVERIFIED and separate from the IRR sector', () => {
    for (const issuer of issuers) {
      assert.equal(issuer.verification.masterSectorStatus, 'UNVERIFIED');
    }
    // Every non-null, non-UNCLASSIFIED sector must be a canonical SECTOR_NAMES value.
    for (const issuer of issuers) {
      if (issuer.sector !== null && issuer.sector !== 'UNCLASSIFIED') {
        assert.ok(isSectorName(issuer.sector), `${issuer.companyId} sector ${issuer.sector}`);
      }
    }
  });
});

describe('W12 eligible-roster proposal — IPD dependency flags stay open', () => {
  test('three open IPD actions are recorded, none silently resolved', () => {
    assert.equal(doc.ipdCorrectionsFlagged.length, 3);
    assert.equal(doc.counts.openIpdActions, 3);
    assert.ok(doc.ipdCorrectionsFlagged.some((f: string) => f.includes('EQ_INFY_IN')));
    assert.ok(doc.ipdCorrectionsFlagged.some((f: string) => f.includes('EQ_RATEGAIN_IN')));
    assert.ok(doc.ipdCorrectionsFlagged.some((f: string) => f.includes('EQ_GRAUWEIL_IN')));
  });

  test('no quantities, prices, weights or returns are present', () => {
    const text = readFileSync(ARTIFACT, 'utf8');
    for (const banned of ['"quantity"', '"marketValue"', '"averageBuyPrice"', '"currentPrice"', '"weightPercentage"']) {
      assert.ok(!text.includes(banned), `artifact must not carry ${banned}`);
    }
  });
});
describe('W12 eligible-roster proposal — IPD governed overlay reconciliation (2026-12-06)', () => {
  const OVERLAY_COMMIT = 'c9610856182cdff50a1d0d0b945947d33f7bfadb';
  const OVERLAY_SHA256 = '3621fead221e395899efd3dbe6c61caad4a3354441f77883ec1f80d660685346';
  const ODR_SHA256 = 'aced990cbbd0526c006a7eccaf7be5843e6e66c48a1c42fca3a1363391fab11f';
  const ODR_PATH = 'docs/integration/W12-ODR-GROUP1-2026-12-06.md';

  test('ipdGovernedOverlay block pins IPD commit, path, sha256 and version', () => {
    const pin = doc.ipdGovernedOverlay;
    assert.equal(pin.repository, 'ramkivs/iips-production-market-data');
    assert.equal(pin.commit, OVERLAY_COMMIT);
    assert.equal(
      pin.overlayPath,
      'evidence/integration/w12-governed-overlay-2026-12-06/w12_governed_overlay_65.json',
    );
    assert.equal(pin.overlaySha256, OVERLAY_SHA256);
    assert.equal(pin.overlayVersion, 'W12-OVERLAY-2026-12-06-V1');
    assert.equal(pin.correctedRows, 62);
    assert.deepEqual(pin.unchangedRows, ['INFY', 'RATEGAIN', 'GRAUWEIL']);
    assert.equal(pin.controllingOdr.commit, OVERLAY_COMMIT);
    assert.equal(pin.controllingOdr.path, ODR_PATH);
    assert.equal(pin.controllingOdr.sha256, ODR_SHA256);
  });

  test('all 65 issuers carry the overlay pin; 62 rows record the D05 supersession', () => {
    for (const issuer of issuers) {
      const ov = issuer.verification?.overlayCin;
      assert.ok(ov, `${issuer.companyId} missing overlay pin`);
      assert.equal(ov.overlayVersion, 'W12-OVERLAY-2026-12-06-V1');
      assert.ok(ov.verifiedAt, `${issuer.companyId} overlay verifiedAt`);
    }
    const superseded = issuers.filter((i) => i.verification.overlayCin.d05PriorValueSuperseded === true);
    assert.equal(superseded.length, 62);
    const corrected = issuers.filter((i) => i.verification.flags.includes('D05_CIN_CORRECTED_BY_IPD_GOVERNED_OVERLAY_2026-12-06'));
    assert.equal(corrected.length, 62);
    const unchanged = issuers.filter((i) => !i.verification.overlayCin.d05PriorValueSuperseded);
    assert.deepEqual(unchanged.map((i) => i.verification?.brokerSymbol).sort(), ['GRAUWEIL', 'INFY', 'RATEGAIN']);
  });

  test('BANKBARODA is cin:null keyed IN:EQISIN (statutory body, no MCA CIN)', () => {
    const bb = bySymbol.get('BANKBARODA');
    assert.equal(bb.cin, null);
    assert.equal(bb.issuerKeyBasis, 'EQUITY_ISIN');
    assert.equal(bb.issuerId, 'IN:EQISIN:INE028A01039');
    assert.ok(bb.verification.flags.includes('STATUTORY_BODY_NO_MCA_CIN'));
    assert.ok(bb.verification.flags.includes('D05_CIN_CORRECTED_BY_IPD_GOVERNED_OVERLAY_2026-12-06'));
    assert.equal(bb.verification.overlayCin.status, 'EXEMPT_STATUTORY_BODY_NO_MCA_CIN');
    assert.ok(bb.verification.overlayCin.statutoryAuthorityNote?.includes('Banking Companies'));
    const sec = secByIsin.get('INE028A01039');
    assert.equal(sec.issuerId, 'IN:EQISIN:INE028A01039');
  });

  test('JPL carries the pre-listing U-prefix CIN; no L-prefix is invented', () => {
    const jpl = bySymbol.get('JPL');
    assert.equal(jpl.cin, 'U72900GJ2019PLC110816');
    assert.equal(jpl.issuerKeyBasis, 'CIN');
    assert.equal(jpl.issuerId, 'IN:CIN:U72900GJ2019PLC110816');
    assert.ok(isValidCin(jpl.cin));
    assert.ok(jpl.verification.flags.includes('PRE_LISTING_U_PREFIX_CIN'));
    assert.ok(jpl.verification.flags.includes('D05_CIN_CORRECTED_BY_IPD_GOVERNED_OVERLAY_2026-12-06'));
    assert.equal(jpl.verification.overlayCin.status, 'VERIFIED_PRIMARY_FILING_PRE_LISTING_U_PREFIX');
    assert.equal(jpl.verification.overlayCin.preListingUPrefixPendingMcaUpdate, true);
  });

  test('INFY keeps the REL-1 accepted CIN and the REL-1 sector (Technology); D05 conflict stays flagged', () => {
    const infy = bySymbol.get('INFY');
    assert.equal(infy.cin, 'L85110KA1981PLC013115');
    assert.equal(infy.issuerId, 'IN:CIN:L85110KA1981PLC013115');
    assert.equal(infy.issuerKeyBasis, 'CIN');
    assert.equal(infy.sector, 'Technology');
    assert.ok(isSectorName(infy.sector));
    assert.equal(infy.verification.overlayCin.status, 'VERIFIED_REL1_ACCEPTED_AND_PRIMARY_FILING');
    assert.ok(infy.sectorNote.includes('REL-1'));
    assert.ok(infy.verification.flags.includes('CIN_DIVERGENCE_REL1_VS_MASTER'));
    // The overlay records INFY's IRR sector mapping as not decided in Group 1; IRR preserves Technology.
    assert.notEqual(infy.sector, null);
  });

  test('sector census: 10 non-null (INFY + 5 mappings + 4 UNCLASSIFIED), exactly 55 null', () => {
    const nonNull = issuers.filter((i) => i.sector !== null);
    const nulls = issuers.filter((i) => i.sector === null);
    assert.equal(nonNull.length, 10);
    assert.equal(nulls.length, 55);
    assert.equal(doc.counts.nullSectorUnverified, 55);
    for (const i of nonNull) {
      if (i.sector !== 'UNCLASSIFIED') assert.ok(isSectorName(i.sector), i.sector);
    }
  });

  test('exactly-once re-verified after overlay re-keying (65 unique ISINs / companyIds / issuerIds)', () => {
    assert.equal(doc.counts.cinCorrectedByIpdGovernedOverlay2026_12_06, 62);
    assert.equal(doc.counts.statutoryNoMcaCin, 1);
    assert.equal(doc.counts.preListingUPrefixPendingMcaUpdate, 1);
    assert.equal(new Set(issuers.map((i) => i.issuerId)).size, 65);
    assert.equal(new Set(securities.map((s) => s.issuerId)).size, 65);
    assert.ok(securities.every((s) => issuers.some((i) => i.issuerId === s.issuerId)));
    assert.ok(doc.exactlyOnceCheck.method.includes('overlay'));
  });
});

describe('W12 — IRR-side read-only ODR reference (cross-repository provenance)', () => {
  const REF_PATH = join(ROOT, 'docs', 'integration', 'W12-ODR-GROUP1-IPD-REFERENCE-2026-12-06.md');
  const ref = readFileSync(REF_PATH, 'utf8');

  test('records canonical IPD repository origin, commit, document path and exact sha256', () => {
    assert.ok(ref.includes('ramkivs/iips-production-market-data'));
    assert.ok(ref.includes('https://github.com/ramkivs/iips-production-market-data.git'));
    assert.ok(ref.includes('c9610856182cdff50a1d0d0b945947d33f7bfadb'));
    assert.ok(ref.includes('docs/integration/W12-ODR-GROUP1-2026-12-06.md'));
    assert.ok(ref.includes('aced990cbbd0526c006a7eccaf7be5843e6e66c48a1c42fca3a1363391fab11f'));
    assert.ok(ref.includes('RATIFIED — CONTROLLING RECORD'));
  });

  test('states the read-only boundary (no IPD write, no status flips, overlay null-INFY sector does not supersede REL-1)', () => {
    assert.ok(ref.includes('Read-only cross-repository pointer'));
    assert.ok(ref.includes('PROPOSED_PENDING_OWNER_REVIEW'));
    assert.ok(ref.includes('NOT_DECIDED_IN_GROUP1_ODR'));
    assert.ok(ref.includes('Technology'));
  });

  test('statuses and proposal state remain unchanged by the reconciliation', () => {
    assert.ok(issuers.every((i) => i.status === 'PROPOSED'));
    assert.ok(securities.every((s) => s.status === 'PROPOSED'));
    assert.equal(doc.approvalState, 'PROPOSED_PENDING_OWNER_REVIEW');
  });
});
