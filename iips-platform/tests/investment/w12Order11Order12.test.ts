/**
 * W12 Order 11 decision and Order 12 acceptance — executable invariants.
 *
 * WHY THIS EXISTS. On 2026-12-07 the owner made the two acts that sit between the read-only preflight and any
 * installation:
 *
 *   1. Order 11 — selected Path A: `PORTFOLIO_SUBSET` (65 holdings) with the `replace-all` installation strategy,
 *      which also fixes the runtime governed identity source to the governed `C:` 65-holding set (O2 closed).
 *   2. Order 12 — the owner acceptance act on the governed 65-holding roster (`PROPOSED` -> accepted), which closes
 *      integration-contract D5. Order 12 is defined by the records, not by this suite: IPD
 *      `W12-ORDER7-SPECIAL-ISSUER-AND-LISTING-RECONCILIATION-2026-12-06.md` §4.5 ("... until owner acceptance
 *      (Order 12)") and IRR `W12-IPD-INTEGRATION-CONTRACT-2026-12-06.md` §5 item D5.
 *
 * The point of asserting these records is that they must not silently drift into claims they do not make:
 * acceptance is NOT installation, NOT publication, NOT activation. The tests below pin the decision, the accepted
 * artefact digests (against the receipt, not against a copy), the prerequisite results and their provenance class,
 * and every non-execution flag. They also pin the repository boundary: IRR records digests, never a vendored bundle.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO_ROOT = join(__dirname, '..', '..', '..');
const EVIDENCE_DIR = join(REPO_ROOT, 'evidence', 'w12-order11-12-2026-12-07');
const RECEIPT = join(REPO_ROOT, 'evidence', 'w12-order8-identity-handoff-receipt-2026-12-07', '00-receipt.json');

interface Order11 {
  schemaVersion: string;
  order: number;
  decisionAuthority: string;
  decision: {
    decisionId: string;
    deliveryScope: string;
    holdingCount: number;
    installStrategy: string;
    runtimeGovernedIdentityRoot: string;
    largerRuntimeRosterAdopted: boolean;
    rejectedAlternative: { deliveryScope: string; issuerCount: number };
  };
  basis: string[];
  notAuthorisedByThisRecord: string[];
  executionPerformed: { installation: boolean; publication: boolean; hostWrites: number; rosterRegeneration: boolean };
  governanceDocPath: string;
}

interface Order12 {
  schemaVersion: string;
  order: number;
  act: string;
  definitionBasis: { ipdStatement: string; irrStatement: string; sequence: string[] };
  acceptance: {
    population: { issuers: number; securities: number; issuerKeyBasis: Record<string, number> };
    deliveryScope: string;
    mappingVersion: string;
    installStrategy: string;
    statusTransition: { from: string; to: string; governingStatusValuesInAcceptedBytes: string[] };
    acceptedArtifact: {
      repository: string;
      ref: string;
      onIpdMainSince: string;
      ipdPullRequest: number;
      files: Record<string, { sha256: string; byteLength: number; issuerCount?: number; securityCount?: number; entryCount?: number; actionCount?: number; entriesWithSeriesVariants?: number }>;
      supporting: Record<string, { sha256: string; byteLength: number }>;
    };
    irrProposalOfRecord: { sha256: string; approvalState: string; rewrittenByThisRecord: boolean };
  };
  prerequisites: { id: string; result: string; provenance: string; detail: string; evidence: string }[];
  effects: string[];
  notEffects: Record<string, unknown>;
  limitations: string[];
  authorityBoundary: string;
}

interface Parity {
  schemaVersion: string;
  inputs: {
    ipdSide: { ref: string; bundlePath: string; files: Record<string, { sha256: string; byteLength: number }> };
    irrSide: { commit: string; path: string; sha256: string; approvalState: string; statusValues: string[] };
  };
  comparison: {
    issuerIdSetsEqual: boolean;
    securityIdSetsEqual: boolean;
    fieldsCompared: string[];
    diffCountPerField: Record<string, number>;
    totalCoreFieldDiffs: number;
  };
  result: string;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

const order11 = readJson<Order11>(join(EVIDENCE_DIR, '00-order11-decision.json'));
const order12 = readJson<Order12>(join(EVIDENCE_DIR, '01-order12-acceptance-record.json'));
const parity = readJson<Parity>(join(EVIDENCE_DIR, '02-order9-parity-check.json'));

describe('W12 Order 11 — Path A decision record', () => {
  test('records PORTFOLIO_SUBSET (65) with the replace-all strategy and the governed C: runtime root', () => {
    assert.equal(order11.schemaVersion, 'IRR_W12_ORDER11_DECISION_V1');
    assert.equal(order11.order, 11);
    assert.equal(order11.decision.decisionId, 'PATH_A');
    assert.equal(order11.decision.deliveryScope, 'PORTFOLIO_SUBSET');
    assert.equal(order11.decision.holdingCount, 65);
    assert.equal(order11.decision.installStrategy, 'REPLACE_ALL');
    assert.match(order11.decision.runtimeGovernedIdentityRoot, /iips-data/i, 'the governed runtime root is named');
    assert.equal(order11.decision.largerRuntimeRosterAdopted, false, 'the larger runtime roster is not adopted');
    assert.equal(order11.decision.rejectedAlternative.deliveryScope, 'FULL_UNIVERSE');
    assert.equal(order11.decision.rejectedAlternative.issuerCount, 2388);
  });

  test('is grounded in the IPD contract sequencing and the duplicate-refusal mechanism', () => {
    const basis = order11.basis.join('\n');
    assert.match(basis, /Order 11/, 'the contract names Order 11 as the selection point');
    assert.match(basis, /mergeIdentitySourceSets/, 'the merge refusal is the mechanical reason for replace-all');
    assert.match(basis, /REL-1/, 'the INFY overlap with the existing real-issuer bundle is stated');
  });

  test('records that nothing was executed, published or written', () => {
    assert.equal(order11.executionPerformed.installation, false);
    assert.equal(order11.executionPerformed.publication, false);
    assert.equal(order11.executionPerformed.hostWrites, 0);
    assert.equal(order11.executionPerformed.rosterRegeneration, false);
    const boundaries = order11.notAuthorisedByThisRecord.join('\n');
    assert.match(boundaries, /installation/i);
    assert.match(boundaries, /publication/i);
    assert.match(boundaries, /O4/, 'the label-provenance item stays unauthorised');
  });
});

describe('W12 Order 12 — owner acceptance act', () => {
  test('is defined by the repository records, not by this session', () => {
    assert.equal(order12.schemaVersion, 'IRR_W12_ORDER12_ROSTER_ACCEPTANCE_V1');
    assert.equal(order12.order, 12);
    assert.equal(order12.act, 'OWNER_ACCEPTANCE_OF_GOVERNED_ROSTER');
    assert.match(order12.definitionBasis.ipdStatement, /owner acceptance \(Order 12\)/);
    assert.match(order12.definitionBasis.irrStatement, /D5/);
    assert.deepEqual(order12.definitionBasis.sequence.slice(-2), [
      'D5 / Order 12 owner acceptance',
      'D6 runtime installation',
    ], 'acceptance precedes installation; the two are not conflated');
  });

  test('accepts the 65-holding roster and records the PROPOSED -> accepted transition', () => {
    assert.equal(order12.acceptance.population.issuers, 65);
    assert.equal(order12.acceptance.population.securities, 65);
    assert.equal(order12.acceptance.population.issuerKeyBasis['CIN'], 64);
    assert.equal(order12.acceptance.population.issuerKeyBasis['EQUITY_ISIN'], 1);
    assert.equal(order12.acceptance.deliveryScope, 'PORTFOLIO_SUBSET');
    assert.equal(order12.acceptance.mappingVersion, 'IPD-IRR-IDENTITY-EXPORT-MAPPING-2');
    assert.equal(order12.acceptance.installStrategy, 'REPLACE_ALL');
    assert.equal(order12.acceptance.statusTransition.from, 'PROPOSED');
    assert.equal(order12.acceptance.statusTransition.to, 'ACCEPTED');
    assert.deepEqual(order12.acceptance.statusTransition.governingStatusValuesInAcceptedBytes, ['ELIGIBLE']);
  });

  test('pins the accepted artefact to the same digests the receipt pins — no copy, no drift', () => {
    const receipt = readJson<{
      sourceCommit: string;
      handoffFiles: Record<string, { sha256: string; byteLength: number }>;
      supportingFiles: Record<string, { sha256: string; byteLength: number }>;
    }>(RECEIPT);
    const accepted = order12.acceptance.acceptedArtifact;
    assert.equal(accepted.repository, 'ramkivs/iips-production-market-data');
    assert.equal(accepted.ref, receipt.sourceCommit, 'the accepted commit is the receipted source commit');
    assert.equal(accepted.onIpdMainSince, 'ade54a3e5fae883103362b3bbcd49df27a8b9610');
    for (const name of ['identity/eligible-roster.json', 'identity/listing-map.json', 'identity/corporate-actions.json']) {
      assert.equal(accepted.files[name]?.sha256, receipt.handoffFiles[name]?.sha256, `${name} digest matches the receipt`);
      assert.equal(accepted.files[name]?.byteLength, receipt.handoffFiles[name]?.byteLength, `${name} length matches the receipt`);
    }
    assert.equal(accepted.files['identity/eligible-roster.json']?.issuerCount, 65);
    assert.equal(accepted.files['identity/eligible-roster.json']?.securityCount, 65);
    assert.equal(accepted.files['identity/listing-map.json']?.entryCount, 65, 'the accepted NSE listing set is 65');
    assert.equal(accepted.files['identity/listing-map.json']?.entriesWithSeriesVariants, 1, 'one listing carries seriesVariants (ASKAUTOLTD)');
    assert.equal(accepted.files['identity/corporate-actions.json']?.actionCount, 0, 'the action table is explicitly empty');
    assert.equal(accepted.files['identity/listing-map.json']?.sha256, '5bf86195bf3a17c230857e0af7e24a7d9db3078abaf07024bff5e3f53fa65cc2');
    assert.equal(accepted.supporting['scope-65-isins.txt']?.sha256, '0f9dd16cb545eba862b10dd7c9e28008b0d5e049664af7e7649f0e99411b80c1');
  });

  test('does not rewrite the PROPOSED proposal into an acceptance artefact', () => {
    const proposal = order12.acceptance.irrProposalOfRecord;
    assert.equal(proposal.sha256, 'bb06eead04e2dcdd3e5f17951b54ce76054ccb4e0b38884a0915bc8ddc822d0e');
    assert.equal(proposal.approvalState, 'PROPOSED_PENDING_OWNER_REVIEW', 'the proposal keeps its historical state');
    assert.equal(proposal.rewrittenByThisRecord, false);
  });

  test('records prerequisites with their provenance class, not as uniform PASS claims', () => {
    const byId = new Map(order12.prerequisites.map((p) => [p.id, p]));
    assert.equal(byId.get('P1_ORDER9_COMPARISON')?.result, 'PASS');
    assert.equal(byId.get('P1_ORDER9_COMPARISON')?.provenance, 'ARENA_OBSERVED_READ_ONLY');
    const preflight = byId.get('P2_ORDER10_PREFLIGHT');
    assert.equal(preflight?.result, 'PASS');
    assert.equal(preflight?.provenance, 'OWNER_REPORTED', 'the preflight is an owner-reported host act');
    assert.match(preflight?.detail ?? '', /stale provenance pins/, 'the stale wrapper pins are recorded');
    assert.match(preflight?.detail ?? '', /no script correction is requested/, 'and no correction is claimed');
    assert.equal(byId.get('P3_ORDER11_DECISION')?.result, 'DECIDED');
    assert.equal(byId.get('P4_HANDOFF_PINNED')?.result, 'PASS');
  });

  test('asserts that acceptance is not installation, publication or activation', () => {
    const n = order12.notEffects as Record<string, unknown>;
    assert.equal(n['installationPerformed'], false);
    assert.equal(n['installationAuthorisedByThisRecord'], false, 'Order 12 does not authorise installation');
    assert.equal(n['publicationPerformed'], false);
    assert.equal(n['republishPerformed'], false);
    assert.equal(n['hostWrites'], 0);
    assert.equal(n['bundleRegenerated'], false);
    assert.equal(n['bundleVendoredIntoIrr'], false);
    assert.equal(n['scopeWidened'], false);
    assert.equal(n['o4RosterLabelRestoration'], 'STILL_OPEN_UNAUTHORISED');
    assert.equal(n['d6Installation'], 'OPEN_UNAUTHORISED');
    assert.equal(n['w12ValuationD1D3'], 'UNDECIDED_UNCHANGED');
    assert.match(order12.authorityBoundary, /NOT executed/, 'the boundary states that execute/install/activation did not run');
  });

  test('keeps the sector limitation visible: acceptance is not sector acceptance', () => {
    const limitations = order12.limitations.join('\n');
    assert.match(limitations, /55 rows remain null/i, 'the undecided sector rows are stated');
    assert.match(limitations, /operator-reported/i, 'the runtime-root figures keep their provenance');
  });

  test('the repository still vendors no copy of the bundle', () => {
    assert.equal(
      existsSync(join(REPO_ROOT, 'evidence', 'integration', 'w12-order8-identity-handoff-2026-12-06')),
      false,
      'IRR records digests; the bundle lives in IPD only',
    );
  });
});

describe('W12 Order 9 parity — independent re-verification', () => {
  test('is 0 diffs across all 65 with identical identifier sets', () => {
    assert.equal(parity.schemaVersion, 'IRR_W12_ORDER9_PARITY_CHECK_V1');
    assert.equal(parity.result, 'PASS');
    assert.equal(parity.comparison.issuerIdSetsEqual, true);
    assert.equal(parity.comparison.securityIdSetsEqual, true);
    assert.equal(parity.comparison.totalCoreFieldDiffs, 0);
    for (const field of ['issuerId', 'legalName', 'cin', 'equityIsin', 'issuerKeyBasis', 'sector', 'subSegment', 'foreignIssuer']) {
      assert.equal(parity.comparison.diffCountPerField[field], 0, `${field} has zero differences`);
    }
  });

  test('compares against the same bytes the receipt pins, and names the status difference as the only divergence', () => {
    assert.equal(parity.inputs.ipdSide.ref, 'd3ed592e4fc74a15e77275f5a1703bc90b754aee');
    assert.equal(
      parity.inputs.ipdSide.files['identity/eligible-roster.json']?.sha256,
      '2274784bece6045a9b9ad943f09a616b0782c527dbae25afd578768ff21a136b',
    );
    assert.equal(parity.inputs.irrSide.sha256, 'bb06eead04e2dcdd3e5f17951b54ce76054ccb4e0b38884a0915bc8ddc822d0e');
    assert.deepEqual(parity.inputs.irrSide.statusValues, ['PROPOSED']);
    assert.equal(parity.inputs.irrSide.approvalState, 'PROPOSED_PENDING_OWNER_REVIEW');
  });
});

describe('W12 Order 11/12 evidence bundle integrity', () => {
  test('SHA256SUMS.txt matches every committed record', () => {
    const sums = readFileSync(join(EVIDENCE_DIR, 'SHA256SUMS.txt'), 'utf8').trim().split('\n');
    assert.equal(sums.length, 4, 'four committed files are covered');
    for (const line of sums) {
      const [expected, name] = line.split(/\s+/);
      const actual = createHash('sha256').update(readFileSync(join(EVIDENCE_DIR, name))).digest('hex');
      assert.equal(actual, expected, `${name} matches its recorded digest`);
    }
  });

  test('both narrative records exist where the evidence points', () => {
    assert.ok(existsSync(join(REPO_ROOT, order11.governanceDocPath)));
    assert.ok(existsSync(join(REPO_ROOT, order12.governanceDocPath)));
  });
});
