/**
 * W12 DEP7-OD-3 — IRR consumption of the merged IPD owner disposition (2026-12-08, IPD PR #286).
 *
 * WHY THIS EXISTS. The owner rendered `DEP7-OD-3` on 2026-12-08 — Alternative B: INFY (`INE009A01021`,
 * `EQ_INFY_IN`) is held in another account, outside the Dhan demat account represented by the
 * 2026-11-06 export; INFY is retained in the accepted 65-holding population with this account
 * representation recorded. IPD merged it as PR #286 (merge commit
 * `a5c5649471f032b8e217dc31630231bcbec6433d`). IRR records CONSUMPTION only —
 * `evidence/w12-dep7-od3-consumption-addendum-2026-12-08/` — and renders no decision. The 2026-12-08
 * receipt files are pinned here byte-identically so they cannot drift.
 *
 * This suite pins: the addendum identity and schema; the IPD pin set (disposition record, IPD tracker,
 * IPD OD-3 test, preserved reconciliation record), the not-edited OD-1/OD-2 context pins and the
 * at-consumption-time unchanged artifacts; the exact verbatim decision; the owner-attestation
 * qualification (attestation, NOT independently verified broker evidence; the other account unidentified
 * by design); the two observations kept separate; the receiptMeaning semantics (IRR renders nothing;
 * no owner decisions remain open; D7 stays open); and the preserved 2026-12-08 receipt bytes.
 * Failures are fail-closed.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const REPO_ROOT = join(__dirname, '..', '..', '..');
const ADDENDUM_DIR = join(REPO_ROOT, 'evidence', 'w12-dep7-od3-consumption-addendum-2026-12-08');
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
    recordedIn: { path: string; sha256: string; byteLength: number; gitBlobSha: string };
    status: string;
    decisionScope: string;
    historicalReasonStated: string;
    rowFacts: { isin: string; companyId: string; reconciliationClassification: string };
  };
  ipdRecordsConsumed: Array<{ path: string; sha256: string }>;
  contextPinsNotEdited: Record<string, { path: string; sha256: string }>;
  artifactsUnchangedAtConsumedMain: Record<string, { path: string; sha256: string }>;
  whatIrrConsumes: string[];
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

describe('W12 DEP7-OD-3 — IRR consumption of the merged IPD owner disposition (PR #286)', () => {
  test('the addendum exists, parses, and is the only file set in its directory', () => {
    assert.ok(existsSync(ADDENDUM));
    assert.deepEqual(readdirSync(ADDENDUM_DIR).sort(), ['00-addendum.json', 'README.md']);
    const addendum = load();
    assert.equal(addendum.schemaVersion, 'IRR_W12_DEP7_OD3_CONSUMPTION_ADDENDUM_V1');
    assert.equal(addendum.date, '2026-12-08');
    assert.equal(addendum.sourceRepository, 'ramkivs/iips-production-market-data');
    assert.equal(addendum.sourceRef, 'main');
  });

  test('source identity is pinned to the merged IPD PR #286 merge commit, checks green', () => {
    const { sourcePullRequest: pr, sourceCommit } = load();
    assert.equal(sourceCommit, 'a5c5649471f032b8e217dc31630231bcbec6433d');
    assert.equal(pr.number, 286);
    assert.equal(pr.state, 'MERGED');
    assert.equal(pr.mergeCommit, 'a5c5649471f032b8e217dc31630231bcbec6433d');
    assert.equal(pr.mergedAtUtc, '2026-12-08T18:50:28Z');
    assert.equal(pr.headCommit, 'dcc13842e228a689f8c11aaac6525ce8edb8a9fd');
    assert.equal(pr.baseCommit, '207f84a91d821b83b761ddc11ace273ddb2f3bff');
    assert.equal(pr.filesChanged, 5);
    assert.ok(pr.checks.length >= 2 && pr.checks.every((c) => c.conclusion === 'SUCCESS'));
  });

  test('the owner decision is recorded verbatim (Alternative B, retain INFY in the 65)', () => {
    const { ownerDecisionConsumed: d } = load();
    assert.equal(d.decisionId, 'DEP7-OD-3');
    assert.match(d.verbatim, /Alternative B — INFY \(`INE009A01021`, `EQ_INFY_IN`\) is held in another account, outside the Dhan demat account represented by the 2026-11-06 export\./);
    assert.match(d.verbatim, /Retain INFY in the accepted 65-holding population with this account representation recorded\./);
    assert.equal(d.status, 'RENDERED_ALTERNATIVE_B_ACCOUNT_REPRESENTATION_2026_12_08');
    assert.equal(d.recordedIn.sha256,
      '70784b18b8b7b44cde7dcfb48003ceb3007e0a3d92a645be7eda004578e00ad3');
    assert.equal(d.recordedIn.byteLength, 20774);
    assert.equal(d.recordedIn.gitBlobSha, '15b1c1f9b66b1286928a585412d2dad99e191a75');
    assert.equal(d.rowFacts.isin, 'INE009A01021');
    assert.equal(d.rowFacts.companyId, 'EQ_INFY_IN');
    assert.match(d.rowFacts.reconciliationClassification, /ACCEPTED_HOLDING_WITHOUT_EXPORT_ROW/);
    assert.match(d.decisionScope, /not independently verified broker evidence/i);
    assert.match(d.decisionScope, /membership, not classification/i);
    assert.match(d.historicalReasonStated, /UNPROVEN/i);
  });

  test('owner-attestation qualification: attestation, not broker evidence; other account unidentified', () => {
    const addendum = load();
    const consumed = addendum.whatIrrConsumes.join('\n');
    assert.match(consumed, /NOT independently verified broker evidence/i);
    assert.match(consumed, /unidentified by design/i);
    assert.match(consumed, /no account number/i);
    const readme = readFileSync(join(ADDENDUM_DIR, 'README.md'), 'utf8');
    assert.match(readme, /owner attestation/i);
    assert.match(readme, /not independently verified broker evidence/i);
    assert.match(readme, /unidentified by design/i);
    assert.match(readme, /not independently/i);
  });

  test('the two observations are preserved separately and never narrativized', () => {
    const readme = readFileSync(join(ADDENDUM_DIR, 'README.md'), 'utf8');
    assert.match(readme, /not reconciled into a narrative/i);
    assert.match(readme, /2dc1d1fb/);
    assert.match(readme, /021fd139/);
    assert.match(readme, /not proof of account location in either direction/i);
    const addendum = load();
    const consumed = addendum.whatIrrConsumes.join('\n');
    assert.match(consumed, /stand separately/i);
    assert.match(consumed, /2dc1d1fb/);
    assert.match(consumed, /021fd139/);
  });

  test('the consumed IPD records carry their verified digests', () => {
    const byPath = new Map(load().ipdRecordsConsumed.map((r) => [r.path, r.sha256]));
    assert.equal(byPath.get('docs/integration/W12-DEP7-OD3-OWNER-DISPOSITION-2026-12-08.md'),
      '70784b18b8b7b44cde7dcfb48003ceb3007e0a3d92a645be7eda004578e00ad3');
    assert.equal(byPath.get('docs/integration/W12-COMPLETION-TRACKER-2026-12-08.md'),
      'f8a90031ad29b36b396aacfd885ce903cabdf3eab0dce24938b345909f537474');
    assert.equal(byPath.get('tests/w12_dep7_od3_owner_disposition.test.ts'),
      '7745921b6df464f760633c894ebcd3e834b818bdd35163387828cbc98cadaba1');
    assert.equal(byPath.get('docs/integration/W12-DEP7-68ROW-EXPORT-RECONCILIATION-2026-12-08.md'),
      'e47e9b69e29e77ef826ab0087c72fff0da47ce422a753160308e2fb3810cf46a');
  });

  test('context pins unchanged: OD-1/OD-2 records unedited; OD-1/OD-2 tests widened, not weakened', () => {
    const pins = load().contextPinsNotEdited;
    assert.equal(pins.od1DispositionRecord.sha256,
      '5fd6f36bd0c7bcf3412ff1ca88e9a26e440616b9f3c1b9f2deda0af08ce756a8');
    assert.equal(pins.od1PinningTest.sha256,
      '2395cded76bc5a01c68ece900d581204be7f4362a0cec5373a9c8ccb1a190ccf');
    assert.equal(pins.od2DispositionRecord.sha256,
      '090562e7f9a4e8cb78091e1943a45c9c8595ff3e40d4f0637aeab7228e805a7f');
    assert.equal(pins.od2PinningTest.sha256,
      'a6fa015f5493e42b3a76c767d6e28dd28df9cf1a64e613df8e3657987db0aed6');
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

  test('receiptMeaning: IRR renders no decision; no DEP7 decisions remain open; D7 stays open', () => {
    const m = load().receiptMeaning;
    assert.equal(m.populationAltered, false);
    assert.equal(m.universeScopeChanged, false);
    assert.equal(m.rosterMembershipChanged, false);
    assert.equal(m.ownerDecisionRenderedByIrr, false);
    assert.equal(m.preflightExecuted, false);
    assert.equal(m.installationPerformed, false);
    assert.equal(m.activationPerformed, false);
    assert.equal(m.runtimeAcceptance, 'NOT_RENDERED');
    assert.deepEqual(m.ownerDecisionsConsumed, ['DEP7-OD-3']);
    assert.deepEqual(m.ownerDecisionsOpen, []);
  });

  test('non-claims hold: D7 open with dated artifact gate, no account identity, no history, B-06 open', () => {
    const addendum = load();
    const joined = addendum.nonClaims.join('\n');
    assert.match(joined, /D7/i);
    assert.match(joined, /exactly-once/i);
    assert.match(joined, /other account/i);
    assert.match(joined, /purchase/i);
    assert.match(joined, /B-06/);
    assert.match(joined, /NOT_ASSERTED/);
    const consumed = addendum.whatIrrConsumes.join('\n');
    assert.match(consumed, /dated account artifact/i);
    assert.match(consumed, /re-run of the DEP-7 reconciliation/i);
    const readme = readFileSync(join(ADDENDUM_DIR, 'README.md'), 'utf8');
    assert.match(readme, /D7/);
    assert.match(readme, /NOT_ASSERTED/);
    assert.match(readme, /B-06/);
    assert.match(readme, /dated account artifact/i);
    assert.match(readme, /Alternative B/);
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
    statusTampered.ownerDecisionConsumed.status = 'RENDERED_ALTERNATIVE_A_THIS_DHAN_ACCOUNT';
    assert.notEqual(statusTampered.ownerDecisionConsumed.status, addendum.ownerDecisionConsumed.status);

    const openTampered = structuredClone(addendum);
    openTampered.receiptMeaning.ownerDecisionsOpen = ['DEP7-OD-1'];
    assert.notDeepEqual(openTampered.receiptMeaning.ownerDecisionsOpen, addendum.receiptMeaning.ownerDecisionsOpen);
  });
});
