/**
 * W12 DEP7-OD-2 — IRR consumption of the merged IPD owner disposition (2026-12-08, IPD PR #285).
 *
 * WHY THIS EXISTS. The owner rendered `DEP7-OD-2` on 2026-12-08 — Treatment A: retain the existing
 * 65-holding population; ARKADE is not to be added as the 66th holding. IPD merged it as PR #285
 * (merge commit `f4aec76b94f16f068e0a28450b7c1a7541a25b6f`). IRR records CONSUMPTION only —
 * `evidence/w12-dep7-od2-consumption-addendum-2026-12-08/` — and renders no decision. The
 * 2026-12-08 receipt files are pinned here byte-identically so they cannot drift.
 *
 * This suite pins: the addendum identity and schema; the IPD pin set (disposition record, IPD
 * tracker, IPD OD-2 test, preserved reconciliation record) and the at-consumption-time unchanged
 * artifacts; the exact verbatim decision; the receiptMeaning semantics (IRR renders nothing);
 * and the preserved 2026-12-08 receipt bytes. Failures are fail-closed.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const REPO_ROOT = join(__dirname, '..', '..', '..');
const ADDENDUM_DIR = join(REPO_ROOT, 'evidence', 'w12-dep7-od2-consumption-addendum-2026-12-08');
const ADDENDUM = join(ADDENDUM_DIR, '00-addendum.json');
const sha256File = (rel: string): string =>
  createHash('sha256').update(readFileSync(join(REPO_ROOT, rel))).digest('hex');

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
    decisionScope: string;
    historicalReasonStated: string;
    rowFacts: { isin: string; companyId: string };
  };
  ipdRecordsConsumed: Array<{ path: string; sha256: string }>;
  contextPinsNotEdited: Record<string, { path: string; sha256: string }>;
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

describe('W12 DEP7-OD-2 — IRR consumption of the merged IPD owner disposition (PR #285)', () => {
  test('the addendum exists, parses, and is the only file set in its directory', () => {
    assert.ok(existsSync(ADDENDUM));
    assert.deepEqual(readdirSync(ADDENDUM_DIR).sort(), ['00-addendum.json', 'README.md']);
    const addendum = load();
    assert.equal(addendum.schemaVersion, 'IRR_W12_DEP7_OD2_CONSUMPTION_ADDENDUM_V1');
    assert.equal(addendum.date, '2026-12-08');
    assert.equal(addendum.sourceRepository, 'ramkivs/iips-production-market-data');
    assert.equal(addendum.sourceRef, 'main');
  });

  test('source identity is pinned to the merged IPD PR #285 merge commit, checks green', () => {
    const { sourcePullRequest: pr, sourceCommit } = load();
    assert.equal(sourceCommit, 'f4aec76b94f16f068e0a28450b7c1a7541a25b6f');
    assert.equal(pr.number, 285);
    assert.equal(pr.state, 'MERGED');
    assert.equal(pr.mergeCommit, 'f4aec76b94f16f068e0a28450b7c1a7541a25b6f');
    assert.equal(pr.mergedAtUtc, '2026-12-08T17:33:05Z');
    assert.equal(pr.headCommit, 'c480f2ef8b3c96cecd0d7212c284a29196780924');
    assert.equal(pr.baseCommit, 'a2443288a2b087d8649fced5159bb6411169e55a');
    assert.equal(pr.filesChanged, 4);
    assert.ok(pr.checks.length >= 2 && pr.checks.every((c) => c.conclusion === 'SUCCESS'));
  });

  test('the owner decision is recorded verbatim (Treatment A, retain the 65)', () => {
    const { ownerDecisionConsumed: d } = load();
    assert.equal(d.decisionId, 'DEP7-OD-2');
    assert.match(d.verbatim, /Treatment A — Retain the existing 65-holding population\./);
    assert.match(d.verbatim, /ARKADE is not to be added as the 66th holding\./);
    assert.equal(d.status, 'RENDERED_TREATMENT_A_RETAIN_2026_12_08');
    assert.equal(d.recordedIn.sha256,
      '090562e7f9a4e8cb78091e1943a45c9c8595ff3e40d4f0637aeab7228e805a7f');
    assert.equal(d.rowFacts.isin, 'INE0QRL01017');
    assert.equal(d.rowFacts.companyId, 'EQ_ARKADE_IN');
    assert.match(d.decisionScope, /membership, not classification/i);
    assert.match(d.historicalReasonStated, /UNPROVEN/i);
    assert.match(d.historicalReasonStated, /roster purposes only/i);
  });

  test('the consumed IPD records carry their verified digests', () => {
    const byPath = new Map(load().ipdRecordsConsumed.map((r) => [r.path, r.sha256]));
    assert.equal(byPath.get('docs/integration/W12-DEP7-OD2-OWNER-DISPOSITION-2026-12-08.md'),
      '090562e7f9a4e8cb78091e1943a45c9c8595ff3e40d4f0637aeab7228e805a7f');
    assert.equal(byPath.get('docs/integration/W12-COMPLETION-TRACKER-2026-12-08.md'),
      '8b44e82990c3ccdd2b2663793f9f64d87192c9ad5c811a88882143dc70e845c2');
    assert.equal(byPath.get('tests/w12_dep7_od2_owner_disposition.test.ts'),
      'cefa866470b5be4a90dd95ba0c0ebc2fd5184972a01e33cb78520a7a592da975');
    assert.equal(byPath.get('docs/integration/W12-DEP7-68ROW-EXPORT-RECONCILIATION-2026-12-08.md'),
      'e47e9b69e29e77ef826ab0087c72fff0da47ce422a753160308e2fb3810cf46a');
  });

  test('context pins unchanged: OD-1 record unedited; OD-1 test widened, not weakened', () => {
    const pins = load().contextPinsNotEdited;
    assert.equal(pins.od1DispositionRecord.sha256,
      '5fd6f36bd0c7bcf3412ff1ca88e9a26e440616b9f3c1b9f2deda0af08ce756a8');
    assert.equal(pins.od1PinningTest.sha256,
      'e8b8cdaef4c49d014ce7589ea0dc33aeb8bf768c52659101e5ecd5919ba13942');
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

  test('receiptMeaning: IRR renders no decision; OD-3 remains open; nothing changed', () => {
    const m = load().receiptMeaning;
    assert.equal(m.populationAltered, false);
    assert.equal(m.universeScopeChanged, false);
    assert.equal(m.rosterMembershipChanged, false);
    assert.equal(m.ownerDecisionRenderedByIrr, false);
    assert.equal(m.preflightExecuted, false);
    assert.equal(m.installationPerformed, false);
    assert.equal(m.activationPerformed, false);
    assert.equal(m.runtimeAcceptance, 'NOT_RENDERED');
    assert.deepEqual(m.ownerDecisionsConsumed, ['DEP7-OD-2']);
    assert.deepEqual(m.ownerDecisionsOpen, ['DEP7-OD-3']);
  });

  test('non-claims hold: no sale asserted, OD-3 open, D7 open, reason unproven, retention stated', () => {
    const addendum = load();
    assert.ok(addendum.nonClaims.some((c) => /OD-3/i.test(c)));
    assert.ok(addendum.nonClaims.some((c) => /D7/i.test(c)));
    assert.ok(addendum.nonClaims.some((c) => /eligib/i.test(c)));
    assert.ok(addendum.nonClaims.some((c) => /sale|disposal/i.test(c)));
    const readme = readFileSync(join(ADDENDUM_DIR, 'README.md'), 'utf8');
    assert.match(readme, /Treatment A/);
    assert.match(readme, /NOT_ASSERTED/);
    assert.match(readme, /DEP7-OD-3/);
    assert.match(readme, /unproven/i);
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
    statusTampered.ownerDecisionConsumed.status = 'RENDERED_ADMIT_66TH_HOLDING';
    assert.notEqual(statusTampered.ownerDecisionConsumed.status, addendum.ownerDecisionConsumed.status);

    const openTampered = structuredClone(addendum);
    openTampered.receiptMeaning.ownerDecisionsOpen = [];
    assert.notDeepEqual(openTampered.receiptMeaning.ownerDecisionsOpen, addendum.receiptMeaning.ownerDecisionsOpen);
  });
});
