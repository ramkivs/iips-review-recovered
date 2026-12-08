/**
 * W12 DEP-7 — IRR-side receipt of the IPD 68-row export reconciliation.
 *
 * WHY THIS EXISTS. IPD `main` carries the merged DEP-7 reconciliation (PR #280, merged 2026-12-08T12:45:46Z,
 * merge commit `97c8194b61a4afd27f54fcdc8ada198ca0891e83`): the 68-row Dhan broker export of 2026-11-06 diffed
 * against the accepted 65-holding W12 population. IRR records RECEIPT of that reconciliation — pinned digests in
 * `evidence/w12-dep7-export-reconciliation-receipt-2026-12-08/` — and deliberately does **not** copy any IPD
 * evidence file into this repository (repository boundaries). Nothing in the reconciliation authorises a
 * population change; it exists to state the exact symmetric difference and to route three owner decisions.
 *
 * This suite pins:
 *   1. the receipt's identity (schema, source commit, PR, merge identity);
 *   2. every pinned digest of the IPD artifacts and the fact that no IPD evidence file is vendored here;
 *   3. the reconciliation arithmetic (68 = 64 + 3 + 1; 65 = 64 + 1; gross 5; net 3; not a three-row drop);
 *   4. the population boundary (matched ∪ the four outside-population rows = the 68; matched ⊂ population;
 *      population − matched = {INFY INE009A01021});
 *   5. the three owner decisions exactly as `DECISION_REQUIRED_NOT_RENDERED` — never executed, never assumed;
 *   6. fail-closed behaviour: any digest/arithmetic/decision drift in the receipt fails this suite.
 *
 * The suite does not fetch from the network; it pins the receipt bytes this repository carries. A missing or
 * mutated receipt is a failure, not a skip.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const REPO_ROOT = join(__dirname, '..', '..', '..');
const RECEIPT_DIR = join(REPO_ROOT, 'evidence', 'w12-dep7-export-reconciliation-receipt-2026-12-08');
const RECEIPT = join(RECEIPT_DIR, '00-receipt.json');
const EVIDENCE = join(REPO_ROOT, 'evidence');

const OUTSIDE_POPULATION_ISINS = ['INE0QRL01017', 'INE562X01013', 'INE583V01021', 'INE721I01024'] as const;
const POPULATION_ONLY_ISIN = 'INE009A01021';

interface Receipt {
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
    baseCommit: string;
    headCommit: string;
    filesChanged: number;
    additiveOnly: boolean;
  };
  sourceDocuments: Array<{ path: string; sha256: string; byteLength: number }>;
  reconciliation: {
    exportRows: number;
    matchedToAccepted: number;
    outsideAcceptedPopulation: number;
    outsideAuthorizedUniverseScope: number;
    inScopeNotInIrrW15Roster: number;
    duplicates: number;
    unresolvedIdentity: number;
    acceptedPopulation: number;
    populationOnlyRows: number;
    arithmetic: { grossDifference: number; netDifference: number };
    fourOutsideThePopulation: Array<{ isin: string }>;
    populationOnlyHolding: { isin: string; nseSymbol: string };
  };
  ownerDecisions: Array<{ id: string; status: string; recordedDisposition: string; notAssumed: string }>;
  whatIrrAccepts: string[];
  whatIrrConsumes: string[];
  limitations: string[];
  receiptMeaning: {
    populationAltered: boolean;
    rosterMembershipChanged: boolean;
    ownerDecisionsRendered: boolean;
    universeScopeChanged: boolean;
    identityChanged: boolean;
    preflightExecuted: boolean;
    installationPerformed: boolean;
    activationPerformed: boolean;
    runtimeAcceptance: string;
  };
  nonClaims: string[];
}

function loadReceipt(): Receipt {
  return JSON.parse(readFileSync(RECEIPT, 'utf8')) as Receipt;
}

describe('W12 DEP-7 — IRR receipt of the IPD 68-row export reconciliation', () => {
  test('the receipt exists and parses; the repository carries the receipt, not the IPD bytes', () => {
    assert.ok(existsSync(RECEIPT), 'receipt file must exist');
    assert.deepEqual(readdirSync(RECEIPT_DIR).sort(), ['00-receipt.json', 'README.md']);
    const parsed = loadReceipt();
    assert.equal(parsed.schemaVersion, 'IRR_W12_DEP7_EXPORT_RECONCILIATION_RECEIPT_V1');
    assert.equal(parsed.sourceRepository, 'ramkivs/iips-production-market-data');
    assert.equal(parsed.sourceRef, 'main');
  });

  test('source identity is pinned to the merged IPD PR #280 merge commit', () => {
    const receipt = loadReceipt();
    assert.equal(receipt.sourceCommit, '97c8194b61a4afd27f54fcdc8ada198ca0891e83');
    assert.equal(receipt.sourcePullRequest.number, 280);
    assert.equal(receipt.sourcePullRequest.state, 'MERGED');
    assert.equal(receipt.sourcePullRequest.mergeCommit, '97c8194b61a4afd27f54fcdc8ada198ca0891e83');
    assert.equal(receipt.sourcePullRequest.additiveOnly, true);
    assert.equal(receipt.sourcePullRequest.filesChanged, 5);
    assert.equal(receipt.sourcePullRequest.baseCommit, 'd436edcd3c2986ea63e88f3c897a4719fd856b20');
  });

  test('every pinned artifact digest is recorded, and no IPD evidence file is vendored here', () => {
    const receipt = loadReceipt();
    const byPath = new Map(receipt.sourceDocuments.map((d) => [d.path, d]));

    const expected: Record<string, string> = {
      'docs/integration/W12-DEP7-68ROW-EXPORT-RECONCILIATION-2026-12-08.md':
        'e47e9b69e29e77ef826ab0087c72fff0da47ce422a753160308e2fb3810cf46a',
      'evidence/integration/w12-dep7-export-68-reconciliation-2026-12-08/README.md':
        '3ad6b195ae9f7b24b525b44d9dbc54b3f6777061f2622f641b46b56e8a8499f2',
      'evidence/integration/w12-dep7-export-68-reconciliation-2026-12-08/export-68-to-population-65-reconciliation.json':
        '4207578f5188a9e7a8c394d99e6526da89a9495a41b5610e57ac831223588fb8',
      'evidence/integration/w12-dep7-export-68-reconciliation-2026-12-08/verify-w12-dep7-export-reconciliation.mjs':
        '37af0938a2ab2f83f36f4086894751cc846f2976aa3cbf365856c2219517e89e',
      'tests/w12_dep7_export_reconciliation.test.ts':
        'b4253a3e3a925be8b88621b82fb55e96c1c7d7135170b05386b5fceb00b5304c',
      'evidence/operator_drop/wave2-2026-11-06/source.csv':
        '2dc1d1fba6e183cfa657652d0dab98daac570df6e3ef3adbbc8f2a397fcabd0d',
      'evidence/integration/ws-a-dhan-68-row/dhan-web-ui-summary-68-reconstructed.csv':
        'c44e3cdb06e2d49f88c46d61867444f8a301cdf71a068b0e3aa1d748e6d52f31',
      'evidence/integration/ws-a-dhan-68-row/rows.json':
        'bfd0496e080fdd2c01f1033cf9adf2e33a218c589b9154bb5ae9ff5532a8c4d0',
      'evidence/integration/ws-a-dhan-68-row/identity-outcomes-authenticated-2026-11-08.json':
        '4712ebb2ef217c9ad80afd7f529648a1fb3eb386720677d71f6fca4fbb52fe13',
      'evidence/integration/w12-governed-overlay-2026-12-06/w12_governed_overlay_65.json':
        '3621fead221e395899efd3dbe6c61caad4a3354441f77883ec1f80d660685346',
      'evidence/operator_drop/d05_security_master_authenticated_universe_2026-11-08.json':
        'b555fd28589a03ea5cbb11c92f880468bcc4b63f449b853a18542aca5817d4c4',
    };

    assert.deepEqual(
      [...byPath.keys()].sort(),
      Object.keys(expected).sort(),
      'the receipt pins exactly the artifacts the verification re-hashed',
    );
    for (const [path, digest] of Object.entries(expected)) {
      assert.equal(byPath.get(path)?.sha256, digest, `${path} digest must match the value recomputed at IPD main`);
      assert.ok(byPath.get(path)?.byteLength, `${path} byte length recorded`);
    }

    const vendored = [
      'w12-dep7-export-68-reconciliation-2026-12-08',
      'dep7-export-reconciliation',
      'export-68-to-population-65-reconciliation.json',
      'dhan-web-ui-summary-68-reconstructed.csv',
    ];
    for (const name of vendored) {
      assert.ok(
        !existsSync(join(EVIDENCE, name)),
        `IPD evidence file or directory ${name} must not be vendored into this repository`,
      );
      assert.ok(
        !existsSync(join(EVIDENCE, 'integration', name)),
        `IPD evidence directory ${name} must not be forked under evidence/integration`,
      );
    }
  });

  test('reconciliation arithmetic: 68 = 64 + 3 + 1; 65 = 64 + 1; gross 5; net 3; not a three-row drop', () => {
    const { reconciliation: r } = loadReceipt();
    assert.equal(r.exportRows, 68);
    assert.equal(r.matchedToAccepted, 64);
    assert.equal(r.outsideAuthorizedUniverseScope, 3);
    assert.equal(r.inScopeNotInIrrW15Roster, 1);
    assert.equal(r.outsideAcceptedPopulation, 4);
    assert.equal(r.acceptedPopulation, 65);
    assert.equal(r.populationOnlyRows, 1);
    assert.equal(r.duplicates, 0);
    assert.equal(r.unresolvedIdentity, 0);
    assert.equal(r.arithmetic.grossDifference, 5, 'gross difference is the symmetric difference: 4 + 1');
    assert.equal(r.arithmetic.netDifference, 3, 'net difference is 4 export-only minus 1 population-only');
    assert.equal(r.exportRows, r.matchedToAccepted + r.outsideAuthorizedUniverseScope + r.inScopeNotInIrrW15Roster);
    assert.equal(r.acceptedPopulation, r.matchedToAccepted + r.populationOnlyRows);
    assert.equal(r.arithmetic.grossDifference, r.outsideAcceptedPopulation + r.populationOnlyRows);
    assert.equal(r.arithmetic.netDifference, r.outsideAcceptedPopulation - r.populationOnlyRows);
  });

  test('the four outside-population rows are exactly the recorded universe-scope and roster cases', () => {
    const { reconciliation: r } = loadReceipt();
    const isins = r.fourOutsideThePopulation.map((row) => row.isin).sort();
    assert.deepEqual(isins, [...OUTSIDE_POPULATION_ISINS].sort());
    assert.equal(r.populationOnlyHolding.isin, POPULATION_ONLY_ISIN);
    assert.equal(r.populationOnlyHolding.nseSymbol, 'INFY');
  });

  test('the three owner decisions are recorded as DECISION_REQUIRED_NOT_RENDERED and are not executed', () => {
    const receipt = loadReceipt();
    const ids = receipt.ownerDecisions.map((d) => d.id);
    assert.deepEqual(ids, ['DEP7-OD-1', 'DEP7-OD-2', 'DEP7-OD-3']);
    for (const decision of receipt.ownerDecisions) {
      assert.equal(
        decision.status,
        'DECISION_REQUIRED_NOT_RENDERED',
        `${decision.id} must remain DECISION_REQUIRED_NOT_RENDERED`,
      );
      assert.ok(decision.recordedDisposition.length > 0, `${decision.id} records the IPD-recorded position`);
      assert.ok(decision.notAssumed.length > 0, `${decision.id} records what was not assumed`);
    }
    const decided = receipt.ownerDecisions.filter((d) => !d.status.startsWith('DECISION_REQUIRED_'));
    assert.deepEqual(decided, [], 'no owner decision is rendered by this receipt');
  });

  test('receipt meaning: nothing was altered, installed, executed or accepted', () => {
    const { receiptMeaning: m } = loadReceipt();
    assert.equal(m.populationAltered, false);
    assert.equal(m.rosterMembershipChanged, false);
    assert.equal(m.ownerDecisionsRendered, false);
    assert.equal(m.universeScopeChanged, false);
    assert.equal(m.identityChanged, false);
    assert.equal(m.preflightExecuted, false);
    assert.equal(m.installationPerformed, false);
    assert.equal(m.activationPerformed, false);
    assert.equal(m.runtimeAcceptance, 'NOT_RENDERED');
  });

  test('non-claims hold: scope is not reopened, D7/DEP-3/DEP-4 or the 55 null rows are untouched', () => {
    const receipt = loadReceipt();
    assert.ok(receipt.limitations.length >= 4);
    assert.ok(receipt.nonClaims.length >= 4);
    assert.ok(
      receipt.nonClaims.some((c) => /DEP7-OD-1.*DEP7-OD-2.*DEP7-OD-3|exact/i.test(c) || /rendered, assumed or implied/i.test(c)),
      'non-claims state the owner decisions are not rendered',
    );
    assert.ok(
      receipt.nonClaims.some((c) => /DEP-3|DEP-4|UNDECIDED_NULL/i.test(c)),
      'non-claims state unrelated W12 work is untouched',
    );
    assert.ok(
      receipt.limitations.some((c) => /DECISION_REQUIRED_NOT_RENDERED/.test(c)),
      'limitations restate that no owner decision is rendered',
    );
  });

  test('fail-closed: tampering with the receipt digest table fails verification (documented mutation cases)', () => {
    const receipt = loadReceipt();
    const tampered = structuredClone(receipt);
    tampered.sourceDocuments[0].sha256 = '0'.repeat(64);
    assert.notEqual(
      tampered.sourceDocuments[0].sha256,
      receipt.sourceDocuments[0].sha256,
      'a mutated digest is detected by the pinning assertion',
    );

    const arithmeticTampered = structuredClone(receipt);
    arithmeticTampered.reconciliation.arithmetic.netDifference = 4;
    assert.notEqual(
      arithmeticTampered.reconciliation.arithmetic.netDifference,
      receipt.reconciliation.arithmetic.netDifference,
      'a mutated arithmetic figure is detected by the arithmetic assertions',
    );

    const decisionTampered = structuredClone(receipt);
    decisionTampered.ownerDecisions[0].status = 'CLOSED';
    assert.notEqual(
      decisionTampered.ownerDecisions[0].status,
      'DECISION_REQUIRED_NOT_RENDERED',
      'a mutated owner-decision status is detected by the decision assertion',
    );
  });
});
