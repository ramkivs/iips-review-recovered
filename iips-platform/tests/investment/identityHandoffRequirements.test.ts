/**
 * Identity handoff requirements — the checklist a three-file set must pass, and the repository's position on
 * the 2026-12-06 handoff.
 *
 * WHY THIS EXISTS. The governed three-file identity handoff of 2026-12-06 (the set whose roster label names
 * `w12-order8-identity-handoff-2026-12-06`) is preserved in the IPD repository at commit
 * `d3ed592e4fc74a15e77275f5a1703bc90b754aee` (merged to IPD `main` at `ade54a3e5fae883103362b3bbcd49df27a8b9610`
 * on 2026-12-07T17:40:53Z via IPD PR #269). IRR records RECEIPT of it — pinned digests and a receipt evidence
 * directory — and deliberately does **not** copy the bundle into this repository (repository boundaries). The
 * requirement set itself — the rules the provisioner, the loader and the W04 D4-c contract impose on any
 * three-file set — is what this suite exercises, using the only committed 65-holding three-file set as the
 * subject.
 *
 * The subject here is the W15 successor's `identity-sources/`, which is explicitly a **stand-in**: it is a
 * reconstruction, it deliberately does not use the canonical file names, and passing this checklist says
 * nothing about the real handoff's behaviour. The handoff's bytes are pinned by
 * `evidence/w12-order8-identity-handoff-receipt-2026-12-07/` instead; the final tests assert that boundary and
 * that receipt.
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

  test('IRR records RECEIPT of the IPD handoff without vendoring its bytes (repository boundary)', () => {
    /* The bundle lives in IPD (ramkivs/iips-production-market-data @ d3ed592e4fc74a15e77275f5a1703bc90b754aee,
     * merged to IPD main as ade54a3e5fae883103362b3bbcd49df27a8b9610 on 2026-12-07T17:40:53Z). IRR must not
     * copy or recreate it; the receipt evidence pins the digests instead. */
    const candidates = ['w12-order8-identity-handoff-2026-12-06', 'w12-order8', 'order-8'];
    for (const name of candidates) {
      assert.equal(
        existsSync(join(EVIDENCE, name)),
        false,
        `the IPD handoff bundle must not be vendored into IRR (found evidence/${name}): the receipt records digests, not bytes`,
      );
    }
    for (const fileName of Object.values(IDENTITY_FILE_NAMES)) {
      assert.equal(
        existsSync(join(EVIDENCE, fileName)),
        false,
        `${fileName} at the evidence root would vendor the bundle or fork it: the receipt pins digests instead`,
      );
    }
    assert.equal(
      existsSync(join(EVIDENCE, 'integration', 'w12-order8-identity-handoff-2026-12-06')),
      false,
      'the IPD bundle path must not be copied under evidence/integration/ either',
    );
    const keyBasis = JSON.parse(
      readFileSync(join(EVIDENCE, 'governed-issuer-key-basis-2026-12-07', 'probe-isin-to-issuer-2026-12-07.json'), 'utf8'),
    ) as { provenance: { limitation: string; kind: string } };
    assert.match(keyBasis.provenance.kind, /operator-reported/i, 'the only committed handoff-derived artifact declares its provenance');
    assert.match(keyBasis.provenance.limitation, /transcribed/i, 'and states that it is transcribed, not captured');
  });

  test('the receipt evidence pins the exact source commit, manifest and three-file digests, and asserts non-execution', () => {
    const receipt = JSON.parse(
      readFileSync(join(EVIDENCE, 'w12-order8-identity-handoff-receipt-2026-12-07', '00-receipt.json'), 'utf8'),
    ) as {
      schemaVersion: string;
      sourceRepository: string;
      sourceCommit: string;
      deliveryScope: string;
      holdingCount: number;
      status: string;
      manifest: { sha256: string };
      handoffFiles: Record<string, { sha256: string }>;
      receiptMeaning: { preflightExecuted: boolean; installationPerformed: boolean; activationPerformed: boolean; runtimeAcceptance: string };
      authorityBoundary: string;
    };
    assert.equal(receipt.schemaVersion, 'IRR_W12_ORDER8_IDENTITY_HANDOFF_RECEIPT_V1');
    assert.equal(receipt.sourceRepository, 'ramkivs/iips-production-market-data');
    assert.equal(receipt.sourceCommit, 'd3ed592e4fc74a15e77275f5a1703bc90b754aee');
    assert.equal(receipt.deliveryScope, 'PORTFOLIO_SUBSET');
    assert.equal(receipt.holdingCount, 65);
    assert.equal(receipt.status, 'STAGED_FOR_IRR_PREFLIGHT_NOT_INSTALLED');
    assert.equal(receipt.manifest.sha256, 'e5c81b47079c203cbbd31c91d3f9479e4708c82980cb894dc500660d7d317c12');
    assert.equal(receipt.handoffFiles['identity/eligible-roster.json']?.sha256, '2274784bece6045a9b9ad943f09a616b0782c527dbae25afd578768ff21a136b');
    assert.equal(receipt.handoffFiles['identity/listing-map.json']?.sha256, '5bf86195bf3a17c230857e0af7e24a7d9db3078abaf07024bff5e3f53fa65cc2');
    assert.equal(receipt.handoffFiles['identity/corporate-actions.json']?.sha256, 'd6bc14d1b676260bb0f1c2280e62956d3f6a7e07b9b9265a73b49f821185ffcd');
    assert.equal(receipt.receiptMeaning.preflightExecuted, false, 'receipt is not a preflight');
    assert.equal(receipt.receiptMeaning.installationPerformed, false, 'receipt is not an installation');
    assert.equal(receipt.receiptMeaning.activationPerformed, false, 'receipt is not an activation');
    assert.equal(receipt.receiptMeaning.runtimeAcceptance, 'NOT_RENDERED');
    assert.match(receipt.authorityBoundary, /NOT executed/i, 'the boundary records that preflight/install were not executed');
  });
});
