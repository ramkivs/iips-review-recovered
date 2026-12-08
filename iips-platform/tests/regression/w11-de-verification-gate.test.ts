/**
 * W11-DE — the `PA-W11-VER-01` verification gate must be *hard to pass dishonestly*.
 *
 * Two kinds of assertion live here:
 *
 *   1. **The gate is what it says it is** — the published specification reproduces, every one of the 33
 *      acceptance criteria is consumed by an exit criterion, and the document, the state of record and the
 *      tracker all agree with it.
 *   2. **The gate resists being talked past** — doctored states (`VERIFIED` with no observations, a signed
 *      disposition with no bound, a filled role with no holder, estimated observations counted toward the
 *      floor, the Gate Owner's slot renamed) must each produce a violation. A gate whose checks only ever
 *      pass is a decoration; these are the tests that make it a gate.
 *
 * Nothing here certifies, registers, routes, qualifies or releases anything.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPinManifestRev3 } from '../../scripts/lib/w11dcEvidence';
import { resolve } from 'node:path';
import { test } from 'node:test';

import {
  buildAcceptanceEvidence,
  buildPinManifest,
  buildScoreLadder,
  SCORE_INSTRUMENT,
  stableStringify,
} from '../../scripts/lib/w11dcEvidence';
import {
  buildVerificationGate,
  buildVerificationRecordTemplate,
  ENTRY_CRITERIA,
  EXIT_CRITERIA,
  GATE_ARTIFACT,
  GATE_FILE,
  GATE_ID,
  GATE_REVISION,
  GATE_ROLES,
  OBSERVATION_FLOORS,
  RESIDUAL_TREATMENTS,
  STATE_ARTIFACT,
  TEMPLATE_ARTIFACT,
  stateViolations,
} from '../../scripts/lib/w11deGate';

const REPO = resolve(__dirname, '../../..');
const read = (path: string): string => readFileSync(resolve(REPO, path), 'utf8');

const gate = JSON.parse(read(GATE_ARTIFACT));
const state = JSON.parse(read(STATE_ARTIFACT));
const template = JSON.parse(read(TEMPLATE_ARTIFACT));

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/* ------------------------------------------------------------------ */
/* 1. The specification                                                */
/* ------------------------------------------------------------------ */

test('W11-DE — the published gate reproduces from the code that describes it', () => {
  const fresh = buildVerificationGate();
  assert.equal(gate.digest, fresh.digest, 're-run `npx tsx scripts/w11-de-gate.ts`');
  assert.equal(stableStringify(gate), stableStringify(fresh), 'the artifact and the builder have drifted');
  assert.equal(gate.gateId, GATE_ID);
  assert.equal(gate.revision, GATE_REVISION);
  assert.match(gate.classification, /SPECIFICATION ONLY/);
});

test('W11-DE — the record template reproduces', () => {
  const fresh = buildVerificationRecordTemplate();
  assert.equal(template.digest, fresh.digest, 're-run `npx tsx scripts/w11-de-gate.ts`');
  assert.equal(stableStringify(template), stableStringify(fresh));
  assert.equal(template.engineId, '', 'the template must ship empty');
  assert.equal(template.outcome.verdict, 'NOT VERIFIED', 'the default verdict may not flatter anyone');
  assert.equal(template.entry.length, ENTRY_CRITERIA.length);
  assert.equal(template.exit.length, EXIT_CRITERIA.length);
  for (const criterion of template.exit) assert.equal(criterion.status, 'NOT ADJUDICATED');
});

test('W11-DE — the gate consumes all 33 acceptance criteria', () => {
  const acceptance = buildAcceptanceEvidence();
  const ids = acceptance.engines.flatMap((engine) => engine.criteria.map((criterion) => criterion.id));
  assert.equal(ids.length, 33);
  const covered = new Set(EXIT_CRITERIA.flatMap((criterion) => criterion.covers));
  const uncovered = [...new Set(ids)].filter((id) => !covered.has(id));
  assert.deepEqual(uncovered, [], `uncovered acceptance criteria: ${uncovered.join(', ')}`);
  assert.deepEqual(gate.acceptanceCoverage.uncovered, []);
  assert.equal(gate.acceptanceCoverage.coveredByExitCriteria, 11);
});

test('W11-DE — the gate rests on the live acceptance evidence and manifest, not on a transcript', () => {
  const acceptance = buildAcceptanceEvidence();
  const manifest = buildPinManifestRev3();  // W11-DL: the gate's live basis is Revision 3
  assert.equal(gate.basis.acceptance.digest, acceptance.digest);
  assert.equal(gate.basis.manifest.digest, manifest.digest);
  assert.equal(gate.basis.acceptance.criteria, 33);
  assert.equal(gate.basis.acceptance.open, 0);
  assert.equal(gate.basis.ratification.instrument, SCORE_INSTRUMENT);
  assert.equal(gate.basis.ratification.laddersMatchEmitted, true);
});

test('W11-DE — every entry and exit criterion carries a verifiable obligation', () => {
  assert.equal(ENTRY_CRITERIA.length, 8);
  assert.equal(EXIT_CRITERIA.length, 13);
  for (const criterion of ENTRY_CRITERIA) {
    assert.ok(criterion.requirement.length > 40, `${criterion.id} has no requirement text`);
    assert.ok(criterion.evidenceRequired.length > 10, `${criterion.id} names no evidence`);
  }
  for (const criterion of EXIT_CRITERIA) {
    assert.ok(criterion.procedure.length > 40, `${criterion.id} has no procedure`);
    assert.ok(criterion.passCondition.length > 20, `${criterion.id} has no pass condition`);
    assert.ok(criterion.evidenceRequired.length > 10, `${criterion.id} names no evidence`);
  }
  assert.equal(new Set(EXIT_CRITERIA.map((criterion) => criterion.id)).size, 13, 'duplicate exit id');
});

test('W11-DE — the observation floors rise with the sector and never fall below a usable set', () => {
  assert.equal(OBSERVATION_FLOORS.length, 3);
  for (const floor of OBSERVATION_FLOORS) {
    assert.ok(floor.minimumRealIssuerObservations >= 8, `${floor.engineId} floor too low`);
    assert.ok(floor.minimumFiscalYears >= 2, `${floor.engineId} spans one year`);
    assert.ok(floor.sectorSpecific.length >= 2, `${floor.engineId} has no sector requirements`);
  }
  const healthcare = OBSERVATION_FLOORS.find((floor) => floor.engineId === 'sector.healthcare');
  assert.equal(healthcare?.minimumRealIssuerObservations, 8);
});

/* ------------------------------------------------------------------ */
/* 2. The state of record, as it stands                                */
/* ------------------------------------------------------------------ */

test('W11-DE — no engine can enter the gate today, and the reasons are named', () => {
  assert.equal(gate.enginesEntered, 0);
  assert.equal(gate.enginesVerified, 0);
  assert.equal(gate.registryEligible, 0);
  assert.equal(gate.routingEligible, 0);
  assert.match(gate.gateOutcome, /NOT PASSED/);
  for (const engine of gate.engines) {
    assert.equal(engine.entered, false, `${engine.engineId} claims entry`);
    assert.equal(engine.outcome, 'NOT ENTERED');
    assert.equal(engine.registryEligible, false);
    assert.equal(engine.routingEligible, false);
    assert.equal(engine.certified, false);
    /* The blockers are the human ones: unfilled roles, an unfrozen candidate, no observations, unsigned dispositions. */
    assert.ok(engine.blocking.includes('E-04'), `${engine.engineId} does not require a frozen candidate`);
    assert.ok(engine.blocking.includes('E-05'), `${engine.engineId} does not require filled roles`);
    assert.ok(engine.blocking.includes('E-06'), `${engine.engineId} does not require real observations`);
    assert.ok(engine.blocking.includes('E-07'), `${engine.engineId} does not require signed dispositions`);
    for (const criterion of engine.exitCriteria) assert.equal(criterion.status, 'NOT REACHED');
  }
});

test('W11-DE — the state of record is empty in exactly the places that block entry', () => {
  assert.match(state.stateStatus, /NOT ENTERED/);
  assert.equal(state.candidate.frozen, false);
  assert.equal(state.observations.length, 3);
  for (const observation of state.observations) {
    assert.equal(observation.realIssuerObservations, 0);
    assert.equal(observation.datasetDigest, '');
    assert.equal(observation.estimatedObservations, 0);
  }
  assert.equal(state.residualDispositions.length, RESIDUAL_TREATMENTS.length);
  /*
   * W11-DL / PA-W11-DK-01: the PA closed CM-R1 and CM-R2 by decision (D-3 removal from the
   * scored path, D-4 dedicated valuation family). A blanket "nothing is signed" assertion
   * can no longer hold. The replacement pins the EXACT posture instead, which is stronger:
   * exactly the two consumer requirements are CLOSED; the four BOUNDED ones stay unsigned
   * and OPEN pending the Gate Owner countersignature the approving instruction preserved.
   */
  const signedDispositions = state.residualDispositions.filter((d: { signed: boolean }) => d.signed === true);
  assert.deepEqual(signedDispositions.map((d: { id: string }) => d.id).sort(), ['CM-R1', 'CM-R2']);
  assert.ok(signedDispositions.every((d: { disposition: string }) => d.disposition === 'CLOSED'));
  const unsignedDispositions = state.residualDispositions.filter((d: { signed: boolean }) => d.signed !== true);
  assert.equal(unsignedDispositions.length, 4);
  assert.ok(unsignedDispositions.every((d: { disposition: string; bound: number | null }) => d.disposition === 'OPEN' && d.bound === null));
  assert.ok(unsignedDispositions.every((d: Record<string, unknown>) => d.proposedDisposition === 'BOUNDED' && typeof d.proposedBound === 'number'));
  const holders = state.roles.filter((role: { holder: string }) => role.holder !== '');
  assert.equal(holders.length, 1, 'only the Gate Owner may be named before a verifier is appointed');
  assert.equal(holders[0].id, 'R-GATE');
  assert.equal(stateViolations(state).length, 0, 'the published state must be self-consistent');
});

test('W11-DE — the gate owner is the score ratifier, so authority does not fork', () => {
  const owner = GATE_ROLES.find((role) => role.id === 'R-GATE');
  const ladder = buildScoreLadder();
  assert.equal(owner?.holder, ladder.ratifier);
  assert.equal(owner?.filled, true);
  for (const role of GATE_ROLES.filter((candidate) => candidate.id !== 'R-GATE')) {
    assert.equal(role.filled, false, `${role.id} must be appointed, not assumed`);
    assert.equal(role.holder, null);
  }
});

/* ------------------------------------------------------------------ */
/* 3. Negative controls — the gate must refuse to be talked past        */
/* ------------------------------------------------------------------ */

test('W11-DE — a VERIFIED verdict with no observations is a violation', () => {
  const doctored = clone(state);
  doctored.verdict = 'VERIFIED';
  const violations = stateViolations(doctored);
  assert.ok(violations.some((violation) => /below the observation floor/.test(violation)), violations.join(' | '));
  assert.ok(violations.some((violation) => /remain unsigned/.test(violation)), violations.join(' | '));
  assert.ok(violations.some((violation) => /no frozen candidate/.test(violation)), violations.join(' | '));
});

test('W11-DE — a VERIFIED verdict with a frozen candidate but no data is still a violation', () => {
  const doctored = clone(state);
  doctored.verdict = 'VERIFIED WITH LIMITATIONS';
  doctored.candidate.frozen = true;
  doctored.candidate.sha = 'fab7d31';
  const violations = stateViolations(doctored);
  assert.ok(violations.some((violation) => /observation floor/.test(violation)));
});

test('W11-DE — a signed disposition with no bound, or no countersignature, is a violation', () => {
  const doctored = clone(state);
  const disposition = doctored.residualDispositions[0];
  disposition.signed = true;
  disposition.disposition = 'BOUNDED';
  disposition.acceptedBy = 'someone';
  assert.ok(stateViolations(doctored).some((violation) => /no numeric bound/.test(violation)));

  const withBound = clone(doctored);
  withBound.residualDispositions[0].bound = 3.5;
  // W11-DL: the prepared state already cites an evidence path for every requirement, so the
  // negative control must clear it explicitly to exercise the violation it is testing.
  withBound.residualDispositions[0].evidencePath = '';
  const violations = stateViolations(withBound);
  assert.ok(violations.some((violation) => /no evidence cited/.test(violation)));

  const withEvidence = clone(withBound);
  withEvidence.residualDispositions[0].evidencePath = 'docs/integration/x.md';
  assert.deepEqual(stateViolations(withEvidence), [], 'a properly signed disposition must pass');

  const unsignedButBounded = clone(state);
  unsignedButBounded.residualDispositions[0].bound = 3.5;
  assert.ok(stateViolations(unsignedButBounded).some((violation) => /unsigned but carries a bound/.test(violation)));
});

test('W11-DE — a filled role with no holder, or a renamed Gate Owner, is a violation', () => {
  const noHolder = clone(state);
  noHolder.roles.find((role: { id: string }) => role.id === 'R-VERIFY').filled = true;
  assert.ok(stateViolations(noHolder).some((violation) => /marked filled with no holder/.test(violation)));

  const renamed = clone(state);
  renamed.roles.find((role: { id: string }) => role.id === 'R-GATE').holder = 'Another Approver';
  assert.ok(stateViolations(renamed).some((violation) => /not the ratification record/.test(violation)));
});

test('W11-DE — observations that are counted but not archived, or that are estimated, are violations', () => {
  const unarchived = clone(state);
  unarchived.observations[0].realIssuerObservations = 12;
  const violations = stateViolations(unarchived);
  assert.ok(violations.some((violation) => /no dataset digest/.test(violation)));
  assert.ok(violations.some((violation) => /no archived path/.test(violation)));

  const estimated = clone(state);
  estimated.observations[1].estimatedObservations = 3;
  assert.ok(stateViolations(estimated).some((violation) => /estimated observations counted/.test(violation)));

  const weakAudit = clone(state);
  weakAudit.observations[2].auditAgreementPercent = 94;
  assert.ok(stateViolations(weakAudit).some((violation) => /95|94%|below the required 100%/.test(violation)));
});

test('W11-DE — a disposition filed under the wrong engine is a violation', () => {
  const misfiled = clone(state);
  misfiled.residualDispositions.find((disposition: { id: string }) => disposition.id === 'HM-R2').engineId = 'sector.consumer';
  assert.ok(stateViolations(misfiled).some((violation) => /filed under sector.consumer/.test(violation)));
});

/* ------------------------------------------------------------------ */
/* 4. Prose, tracking and posture                                      */
/* ------------------------------------------------------------------ */

test('W11-DE — the document records the gate, its criteria, its roles and its limits', () => {
  const document = read(GATE_FILE);
  assert.ok(document.includes(gate.digest), 'the document must cite the specification digest');
  assert.ok(document.includes(template.digest), 'the document must cite the template digest');
  for (const criterion of [...ENTRY_CRITERIA, ...EXIT_CRITERIA]) assert.ok(document.includes(criterion.id), `missing ${criterion.id}`);
  for (const treatment of RESIDUAL_TREATMENTS) assert.ok(document.includes(treatment.id), `missing ${treatment.id}`);
  for (const role of GATE_ROLES) assert.ok(document.includes(role.id), `missing ${role.id}`);
  assert.match(document, /NOT ENTERED/);
  assert.match(document, /does not certify|cannot produce it|not a certification/i);
  assert.ok(document.includes('W-R2') && document.includes('W-R5'));
});

test('W11-DE — the gate is downstream of registry eligibility and upstream of routing', () => {
  const sequence = gate.downstream.sequence.map((step: string) => step.split(' ')[0]);
  assert.deepEqual(sequence, ['gate', 'registry', 'opt-in']);
  assert.ok(gate.downstream.rules.some((rule: string) => /not a certification/.test(rule)));
  assert.ok(gate.downstream.rules.some((rule: string) => /no silent/.test(rule)));
  assert.ok(gate.downstream.rules.some((rule: string) => /Revocation propagates/.test(rule)));
  assert.equal(gate.downstream.forbiddenShortcuts.length, 5);
});

test('W11-DE — authoring the gate moved no posture', () => {
  const registry = read('iips-platform/src/integration/EngineRegistry.ts');
  // W11-DL / D-2: the registry now KNOWS about v3 — but the posture must not have moved.
  // The original absence assertion is replaced by a presence-plus-posture assertion.
  assert.equal((registry.match(/^\s+engineVersion: '3\.0\.0',$/gm) ?? []).length, 3, 'three v3 entries exist');
  assert.equal(/verificationStatus: 'CERTIFIED'/.test(registry), false, 'nothing is CERTIFIED');
  assert.equal((registry.match(/^\s+routingEligible: false,$/gm) ?? []).length, 3, 'no v3 entry is routable');
  assert.equal((registry.match(/^\s+verificationStatus: 'PENDING_VERIFICATION',$/gm) ?? []).length, 11, '8 v2 + 3 v3');
  for (const path of [
    'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json',
    'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json',
    'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json',
  ]) {
    const calibration = JSON.parse(read(path));
    assert.equal(calibration.governance.status, 'PENDING_VERIFICATION');
    assert.equal(calibration.governance.liveQualificationAllowed, false);
    assert.equal(calibration.governance.certified, false);
  }
  assert.equal(gate.engines.every((engine: { certified: boolean }) => engine.certified === false), true);
});
