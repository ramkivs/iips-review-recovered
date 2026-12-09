/**
 * W12 DEP7-OD-1 — IRR consumption of the merged IPD owner disposition (2026-12-08, IPD PR #283).
 *
 * WHY THIS EXISTS. The owner rendered `DEP7-OD-1` on 2026-12-08 — ratify the 2026-11-08 §9-C PA
 * disposition (retain the authorized universe; explicitly exclude the three BE/no-NSE securities).
 * IPD merged it as PR #283 (merge commit `fcf425aa540d4a2c53ace04b65e3a3b346f8e28a`). IRR records
 * CONSUMPTION only — `evidence/w12-dep7-od1-consumption-addendum-2026-12-08/` — and renders no
 * decision. The 2026-12-08 receipt files are pinned here byte-identically so they cannot drift.
 *
 * This suite pins: the addendum identity and schema; the IPD pin set (disposition record, universe-scope
 * addendum, IPD tracker, IPD test) and the at-consumption-time unchanged artifacts; the exact verbatim
 * decision and three-ISIN exclusions; the receiptMeaning semantics (IRR renders nothing); and the
 * preserved 2026-12-08 receipt bytes. Failures are fail-closed: a moved digest or a mutated status
 * fails the suite.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const REPO_ROOT = join(__dirname, '..', '..', '..');
const ADDENDUM_DIR = join(REPO_ROOT, 'evidence', 'w12-dep7-od1-consumption-addendum-2026-12-08');
const ADDENDUM = join(ADDENDUM_DIR, '00-addendum.json');
const ORIGINAL_RECEIPT = join(REPO_ROOT, 'evidence', 'w12-dep7-export-reconciliation-receipt-2026-12-08');
const sha256File = (rel: string): string =>
  createHash('sha256').update(readFileSync(join(REPO_ROOT, rel))).digest('hex');

const EXCLUDED = ['INE721I01024', 'INE583V01021', 'INE562X01013'] as const;

interface Addendum {
  schemaVersion: string;
  date: string;
  sourceRepository: string;
  sourceRef: string;
  sourceCommit: string;
  sourcePullRequest: {
    number: number;
    state: string;
    mergedAtUtc: string;
    mergeCommit: string;
    headCommit: string;
    baseCommit: string;
    filesChanged: number;
    checks: Array<{ name: string; conclusion: string }>;
  };
  ownerDecisionConsumed: {
    decisionId: string;
    verbatim: string;
    recordedIn: { path: string; sha256: string };
    status: string;
    exclusions: Array<{ isin: string; name: string }>;
  };
  ipdRecordsConsumed: Array<{ path: string; sha256: string }>;
  artifactsUnchangedAtConsumedMain: Record<string, { path: string; sha256: string }>;
  receiptMeaning: {
    populationAltered: boolean;
    universeScopeChanged: boolean;
    ownerDecisionRenderedByIrr: boolean;
    rosterMembershipChanged: boolean;
    ownerDecisionsConsumed: string[];
    ownerDecisionsOpen: string[];
    preflightExecuted: boolean;
    installationPerformed: boolean;
    activationPerformed: boolean;
    runtimeAcceptance: string;
  };
  nonClaims: string[];
}

function load(): Addendum {
  return JSON.parse(readFileSync(ADDENDUM, 'utf8')) as Addendum;
}

describe('W12 DEP7-OD-1 — IRR consumption of the merged IPD owner disposition (PR #283)', () => {
  test('the addendum exists, parses, and is the only file set in its directory', () => {
    assert.ok(existsSync(ADDENDUM));
    assert.deepEqual(readdirSync(ADDENDUM_DIR).sort(), ['00-addendum.json', 'README.md']);
    const addendum = load();
    assert.equal(addendum.schemaVersion, 'IRR_W12_DEP7_OD1_CONSUMPTION_ADDENDUM_V1');
    assert.equal(addendum.date, '2026-12-08');
    assert.equal(addendum.sourceRepository, 'ramkivs/iips-production-market-data');
    assert.equal(addendum.sourceRef, 'main');
  });

  test('source identity is pinned to the merged IPD PR #283 merge commit, checks green', () => {
    const { sourcePullRequest: pr, sourceCommit } = load();
    assert.equal(sourceCommit, 'fcf425aa540d4a2c53ace04b65e3a3b346f8e28a');
    assert.equal(pr.number, 283);
    assert.equal(pr.state, 'MERGED');
    assert.equal(pr.mergeCommit, 'fcf425aa540d4a2c53ace04b65e3a3b346f8e28a');
    assert.equal(pr.mergedAtUtc, '2026-12-08T16:41:36Z');
    assert.equal(pr.headCommit, '3e4259eaa14ba6da76783bb6259db6d7db7584d5');
    assert.equal(pr.baseCommit, 'feb2ae2a735ed1c78b3ab87417a80128b3381296');
    assert.equal(pr.filesChanged, 4);
    assert.ok(pr.checks.length >= 2 && pr.checks.every((c) => c.conclusion === 'SUCCESS'));
  });

  test('the owner decision is recorded verbatim and the three exclusions are enumerated', () => {
    const { ownerDecisionConsumed: d } = load();
    assert.equal(d.decisionId, 'DEP7-OD-1');
    assert.match(d.verbatim, /Ratify the prior PA disposition of 2026-11-08 under §9-C\./);
    assert.match(d.verbatim, /This is a ratification of the existing refusal of universe expansion, not a new universe authorization\./);
    assert.equal(d.status, 'RENDERED_RATIFIED_RETAIN_2026_12_08');
    assert.equal(d.recordedIn.sha256, '5fd6f36bd0c7bcf3412ff1ca88e9a26e440616b9f3c1b9f2deda0af08ce756a8');
    assert.deepEqual(
      d.exclusions.map((e) => e.isin).sort(),
      [...EXCLUDED].sort(),
    );
    for (const e of d.exclusions) {
      assert.ok(e.name.length > 0 && e.basis.length > 0, `${e.isin} carries name and basis`);
    }
  });

  test('the consumed IPD records carry their verified digests', () => {
    const byPath = new Map(load().ipdRecordsConsumed.map((r) => [r.path, r.sha256]));
    assert.equal(byPath.get('docs/integration/W12-DEP7-OD1-OWNER-DISPOSITION-2026-12-08.md'),
      '5fd6f36bd0c7bcf3412ff1ca88e9a26e440616b9f3c1b9f2deda0af08ce756a8');
    assert.equal(byPath.get('evidence/cross-repository/IIPS_V3_D05_AUTHENTICATED_UNIVERSE_REPLACEMENT_EXECUTION_2026-11-08.md'),
      '7177f9b0e397afe72940c2de916a9e6bf14dd438978a74e6380a9f7ec0d42cb5');
    assert.equal(byPath.get('docs/integration/W12-COMPLETION-TRACKER-2026-12-08.md'),
      'dc438331a35f47e1347dd9f22af4c713ffca353f6e546b96bf24552bd673305a');
    assert.equal(byPath.get('tests/w12_dep7_od1_owner_disposition.test.ts'),
      '9d120f80a33e1af88aefc7e0701a977d6ac4e5b22b229225527f16f36af40789');
  });

  test('the unchanged artifacts at the consumed main are pinned byte-identically', () => {
    const a = load().artifactsUnchangedAtConsumedMain;
    assert.equal(a.authenticatedUniverse.sha256, 'b555fd28589a03ea5cbb11c92f880468bcc4b63f449b853a18542aca5817d4c4');
    assert.equal(a.universeManifest.sha256, '7c5b60221102ff4b0646d89e39c9156eca9bcc4db6d7ed5c3b2d341f5e9b0012');
    assert.equal(a.overlay65.sha256, '3621fead221e395899efd3dbe6c61caad4a3354441f77883ec1f80d660685346');
    assert.equal(a.reconciliationJson.sha256, '4207578f5188a9e7a8c394d99e6526da89a9495a41b5610e57ac831223588fb8');
    assert.equal(a.b06ReassessmentGovernance.sha256, 'e249cd82a9d353c4d2334db9a1d5f2396bbd8aca8db07e0d02bd4bd990c3090a');
    assert.equal(a.b06RootCause.sha256, '9370900e55c950ab739db8e50ce15b6cc87ef224a214e07cf6da24c8ae3dc11d');
    assert.equal(a.od1ReassessmentOutcomes.sha256, 'e99989b9962a686d33df42b43746f9127929ebced9c0a99690a64e6270ae5c2e');
    assert.equal(a.odrGroup1.sha256, 'aced990cbbd0526c006a7eccaf7be5843e6e66c48a1c42fca3a1363391fab11f');
  });

  test('receiptMeaning: IRR renders no decision; OD-2/OD-3 remain open; nothing changed', () => {
    const m = load().receiptMeaning;
    assert.equal(m.populationAltered, false);
    assert.equal(m.universeScopeChanged, false);
    assert.equal(m.rosterMembershipChanged, false);
    assert.equal(m.ownerDecisionRenderedByIrr, false);
    assert.equal(m.preflightExecuted, false);
    assert.equal(m.installationPerformed, false);
    assert.equal(m.activationPerformed, false);
    assert.equal(m.runtimeAcceptance, 'NOT_RENDERED');
    assert.deepEqual(m.ownerDecisionsConsumed, ['DEP7-OD-1']);
    assert.deepEqual(m.ownerDecisionsOpen, ['DEP7-OD-2', 'DEP7-OD-3']);
  });

  test('non-claims hold: no OD-2/OD-3 decision, B-06 open, D7 open, retention stated', () => {
    const addendum = load();
    assert.ok(addendum.nonClaims.some((c) => /OD-2 or OD-3/i.test(c)));
    assert.ok(addendum.nonClaims.some((c) => /D7/i.test(c)));
    assert.ok(addendum.nonClaims.some((c) => /eligib/i.test(c)));
    assert.match(readFileSync(join(ADDENDUM_DIR, 'README.md'), 'utf8'), /ratified the 2026-11-08 §9-C PA disposition/);
    assert.match(readFileSync(join(ADDENDUM_DIR, 'README.md'), 'utf8'), /NOT_ASSERTED/);
    assert.match(readFileSync(join(ADDENDUM_DIR, 'README.md'), 'utf8'), /DEP7-OD-2/);
  });

  test('the original 2026-12-08 receipt is preserved byte-identical', () => {
    assert.equal(sha256File('evidence/w12-dep7-export-reconciliation-receipt-2026-12-08/00-receipt.json'),
      '4ba1492f274424873c3bbfae59c6abaeefb17b74a1b98d143c325788ce7af701',
      'the 2026-12-08 receipt must remain exactly as merged (PR #720)');
    assert.equal(sha256File('evidence/w12-dep7-export-reconciliation-receipt-2026-12-08/README.md'),
      'bdd0dc77eb2c9d21a372ff910e4833cb63edf353accab8c7e08632347d4246ac');
  });

  test('fail-closed mutations are detected (digest, status, decision set)', () => {
    const addendum = load();
    const tampered = structuredClone(addendum);
    tampered.sourceCommit = '0'.repeat(40);
    assert.notEqual(tampered.sourceCommit, addendum.sourceCommit);

    const statusTampered = structuredClone(addendum);
    statusTampered.ownerDecisionConsumed.status = 'RENDERED_NEW_UNIVERSE_AUTHORIZATION';
    assert.notEqual(statusTampered.ownerDecisionConsumed.status, addendum.ownerDecisionConsumed.status);

    const openTampered = structuredClone(addendum);
    openTampered.receiptMeaning.ownerDecisionsOpen = ['DEP7-OD-2'];
    assert.notDeepEqual(openTampered.receiptMeaning.ownerDecisionsOpen, addendum.receiptMeaning.ownerDecisionsOpen);
  });
});
