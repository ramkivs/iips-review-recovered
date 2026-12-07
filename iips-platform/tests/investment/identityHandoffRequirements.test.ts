/**
 * Identity handoff requirements — the checklist a three-file set must pass, and the repository's position on
 * the 2026-12-06 handoff.
 *
 * WHY THIS EXISTS. The governed three-file identity handoff of 2026-12-06 (the set whose roster label names
 * `w12-order8-identity-handoff-2026-12-06`) is a **host artifact**: `eligible-roster.json`,
 * `listing-map.json` and `corporate-actions.json` are not committed anywhere in this repository. Its bytes
 * therefore cannot be verified from here. What CAN be pinned is the requirement set itself — the rules the
 * provisioner, the loader and the W04 D4-c contract impose on any three-file set — and that is what this
 * suite does, using the only committed 65-holding three-file set as the exercised subject.
 *
 * The subject here is the W15 successor's `identity-sources/`, which is explicitly a **stand-in**: it is a
 * reconstruction, it deliberately does not use the canonical file names, and passing this checklist says
 * nothing about the host handoff. The final test states that position as an assertion, so that depositing the
 * real bundle forces this suite to be updated rather than silently assumed verified.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { isListingSeriesForExchange } from '../../src/investment/contracts/ids';
import { IDENTITY_FILE_NAMES, loadIdentitySources } from '../../src/investment/identity/sources';

const REPO_ROOT = join(__dirname, '..', '..', '..');
const STAND_IN = join(REPO_ROOT, 'evidence', 'w15-candidate-o1-roster-impact-2026-12-07', 'identity-sources');
const EVIDENCE = join(REPO_ROOT, 'evidence');

interface HandoffTexts {
  readonly roster: string;
  readonly listingMap: string;
  readonly corporateActions: string;
}

/** Loads the stand-in under the three canonical roles, without renaming what is on disk. */
function standInTexts(): HandoffTexts {
  return {
    roster: readFileSync(join(STAND_IN, 'reconstructed-roster.json'), 'utf8'),
    listingMap: readFileSync(join(STAND_IN, 'reconstructed-listing-map.json'), 'utf8'),
    corporateActions: readFileSync(join(STAND_IN, 'reconstructed-corporate-actions.json'), 'utf8'),
  };
}

describe('Identity handoff requirements', () => {
  test('the contract names exactly three files, and a governed deposition must use those names', () => {
    assert.deepEqual(
      { ...IDENTITY_FILE_NAMES },
      { roster: 'eligible-roster.json', listingMap: 'listing-map.json', corporateActions: 'corporate-actions.json' },
      'the three-file handoff is the three files the loader reads by name',
    );
    const onDisk = readdirSync(STAND_IN).sort();
    assert.deepEqual(
      onDisk,
      ['reconstructed-corporate-actions.json', 'reconstructed-listing-map.json', 'reconstructed-roster.json'],
      'the stand-in deliberately does not use the canonical names, which is why it is not installable as a handoff',
    );
  });

  test('the three files load through the production loader with zero issues', () => {
    const loaded = loadIdentitySources(standInTexts());
    assert.equal(
      loaded.available,
      true,
      loaded.available ? '' : `the stand-in must satisfy the loader, issues: ${JSON.stringify(loaded.issues, null, 2)}`,
    );
    if (!loaded.available) return;
    const { sources } = loaded;
    assert.equal(sources.rosterDataClass, 'OPERATOR_SUPPLIED', 'a handoff may never classify as a synthetic fixture');
    assert.equal(sources.roster.issuers.length, 65);
    assert.equal(sources.roster.securities.length, 65);
    assert.equal(sources.listingMap.entries.length, 66, '65 NSE listings plus the corrected ASK BSE listing');
    assert.equal(sources.corporateActionTable.actions.length, 0, 'an empty action table is valid: no action is claimed');
  });

  test('every listing exchange/series pair is admitted by the closed W04 D4-c sets', () => {
    const loaded = loadIdentitySources(standInTexts());
    assert.equal(loaded.available, true);
    if (!loaded.available) return;
    for (const entry of loaded.sources.listingMap.entries) {
      assert.equal(
        isListingSeriesForExchange(entry.exchange, entry.series),
        true,
        `${entry.listingId}: ${entry.exchange} does not admit series "${entry.series}"`,
      );
    }
  });

  test('referential integrity holds: every security and listing names an issuer the roster carries', () => {
    const loaded = loadIdentitySources(standInTexts());
    assert.equal(loaded.available, true);
    if (!loaded.available) return;
    const issuers = new Set(loaded.sources.roster.issuers.map((issuer) => issuer.issuerId));
    const securities = new Set(loaded.sources.roster.securities.map((security) => security.securityId));
    for (const security of loaded.sources.roster.securities) {
      assert.ok(issuers.has(security.issuerId), `${security.securityId} names missing issuer ${security.issuerId}`);
    }
    for (const entry of loaded.sources.listingMap.entries) {
      assert.ok(issuers.has(entry.issuerId), `${entry.listingId} names missing issuer ${entry.issuerId}`);
      assert.ok(securities.has(entry.securityId), `${entry.listingId} names missing security ${entry.securityId}`);
    }
  });

  test('no identifier is duplicated: one security per ISIN, one listing per key', () => {
    const loaded = loadIdentitySources(standInTexts());
    assert.equal(loaded.available, true);
    if (!loaded.available) return;
    const isins = loaded.sources.roster.securities.map((security) => security.isin);
    assert.equal(new Set(isins).size, isins.length, 'one security per ISIN');
    const listingIds = loaded.sources.listingMap.entries.map((entry) => entry.listingId);
    assert.equal(new Set(listingIds).size, listingIds.length, 'one entry per listing id');
    const keys = loaded.sources.listingMap.entries.map((entry) => `${entry.securityId}|${entry.exchange}|${entry.series}`);
    assert.equal(new Set(keys).size, keys.length, 'one listing per security/exchange/series');
  });

  test('the roster label carries lineage and never classifies the set as a synthetic fixture', () => {
    const loaded = loadIdentitySources(standInTexts());
    assert.equal(loaded.available, true);
    if (!loaded.available) return;
    const label = loaded.sources.roster.rosterLabel;
    assert.match(label, /w12-order8-identity-handoff-2026-12-06/, 'the handoff lineage is named');
    assert.doesNotMatch(label, /synthetic/i, 'a synthetic classification is refused by the provisioner and must never appear');
  });

  test('the 2026-12-06 handoff bundle itself is NOT in the repository, so its bytes are unverified here', () => {
    /* This assertion is deliberate and is meant to break when the bundle is deposited. Until then, no claim
     * about the host handoff's bytes, names, sector data or corporate actions may rest on this repository. */
    const candidates = ['w12-order8-identity-handoff-2026-12-06', 'w12-order8', 'order-8'];
    for (const name of candidates) {
      assert.equal(existsSync(join(EVIDENCE, name)), false, `unexpected handoff bundle ${name}: deposit it and update the W12 record`);
    }
    for (const fileName of Object.values(IDENTITY_FILE_NAMES)) {
      assert.equal(
        existsSync(join(EVIDENCE, fileName)),
        false,
        `${fileName} at the evidence root would be a second, uncoordinated handoff: deposit it under a dated bundle instead`,
      );
    }
    const keyBasis = JSON.parse(
      readFileSync(join(EVIDENCE, 'governed-issuer-key-basis-2026-12-07', 'probe-isin-to-issuer-2026-12-07.json'), 'utf8'),
    ) as { provenance: { limitation: string; kind: string } };
    assert.match(keyBasis.provenance.kind, /operator-reported/i, 'the only committed handoff-derived artifact declares its provenance');
    assert.match(keyBasis.provenance.limitation, /transcribed/i, 'and states that it is transcribed, not captured');
  });
});
