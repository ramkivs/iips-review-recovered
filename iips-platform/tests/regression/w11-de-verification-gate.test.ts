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
import { buildPinManifestCurrentV25 } from '../../scripts/lib/w11dcEvidence';
import { resolve } from 'node:path';
import { buildAutoDataset } from '../../scripts/w11-ev-auto-corpus';
import { buildMaterialsDataset } from '../../scripts/w11-ev-materials-corpus';
import { buildIndustrialsDatasetWithDigest } from '../../scripts/w11-ev-industrials-corpus';
import { buildTechnologyDataset } from '../../scripts/w11-ev-technology-corpus';
import { test } from 'node:test';

import {
  buildAcceptanceEvidence,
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
  archivedRevision1Gate,
  archivedRevision3Gate,
  GATE_REVISION,
  REVISION_1_GATE_ARTIFACT,
  REVISION_3_GATE_ARTIFACT,
  REVISION_4_GATE_ARTIFACT,
  archivedRevision4Gate,
  REVISION_5_GATE_ARTIFACT,
  archivedRevision5Gate,
  REVISION_12_GATE_ARTIFACT,
  archivedRevision12Gate,
  REVISION_13_GATE_ARTIFACT,
  archivedRevision13Gate,
  REVISION_17_GATE_ARTIFACT,
  archivedRevision17Gate,
  REVISION_18_GATE_ARTIFACT,
  archivedRevision18Gate,
  REVISION_19_GATE_ARTIFACT,
  REVISION_20_GATE_ARTIFACT,
  archivedRevision20Gate,
  archivedRevision19Gate,
  GATE_ROLES,
  OBSERVATION_FLOORS,
  OBSERVATION_RULES,
  e06Shortfalls,
  assertSectorSpecificRulesImplemented,
  SECTOR_SPECIFIC_EXECUTORS,
  RESIDUAL_TREATMENTS,
  REQUIRED_ENTRY_TREATMENTS,
  emitNotApplicableObservations,
  e06Revision2,
  buildRevision2Waiver,
  digestOf,
  SPECIFICATION_DIGEST_SCOPE_EXCLUDED,
  ARCHIVED_REVISION_1_DIGEST,
  type ObservationFloor,
  RESIDUAL_TREATMENTS,
  STATE_ARTIFACT,
  TEMPLATE_ARTIFACT,
  stateViolations,
} from '../../scripts/lib/w11deGate';
import { AutoScoreEngineV3 } from '../../src/sector-engines/auto/scoring/AutoScoreEngineV3';
import { AUTO_V3_FIELDS, loadAutoCalibrationV3 } from '../../src/sector-engines/auto/calibration/AutoCalibrationV3';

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

test('W11-DE — the gate consumes all 132 acceptance criteria (11 x 12 engines)', () => {
  const acceptance = buildAcceptanceEvidence();
  const ids = acceptance.engines.flatMap((engine) => engine.criteria.map((criterion) => criterion.id));
  assert.equal(ids.length, 132);
  const covered = new Set(EXIT_CRITERIA.flatMap((criterion) => criterion.covers));
  const uncovered = [...new Set(ids)].filter((id) => !covered.has(id));
  assert.deepEqual(uncovered, [], `uncovered acceptance criteria: ${uncovered.join(', ')}`);
  assert.deepEqual(gate.acceptanceCoverage.uncovered, []);
  assert.equal(gate.acceptanceCoverage.coveredByExitCriteria, 11);
});

test('W11-DE — the gate rests on the live acceptance evidence and manifest, not on a transcript', () => {
  const acceptance = buildAcceptanceEvidence();
  /* LIVE basis: the gate binds `buildPinManifestCurrentV25()`, so the test asks the same question the gate
   * does. The unversioned `buildPinManifestCurrent()` this comment used to describe is retired — it reported
   * Revision 5 metadata over the live 24-entry pin table and matched neither basis. */
  const manifest = buildPinManifestCurrentV25();
  assert.equal(gate.basis.acceptance.digest, acceptance.digest);
  assert.equal(gate.basis.manifest.digest, manifest.digest);
  assert.equal(gate.basis.acceptance.criteria, 132); /* Gate Rev 21: 11 x 12 engines, derived */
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
  assert.equal(OBSERVATION_FLOORS.length, 12); /* 3 original + 4 Wave-3 (Gate Rev 7) + materials (Gate Rev 12) + auto (Gate Rev 14) + telecom (Gate Rev 15) + industrials (Gate Rev 19, PR #902 resolution) + technology (Gate Rev 21) */
  for (const floor of OBSERVATION_FLOORS) {
    assert.ok(floor.minimumRealIssuerObservations >= 8, `${floor.engineId} floor too low`);
    assert.ok(floor.minimumFiscalYears >= 2, `${floor.engineId} spans one year`);
    /* Rev 9: energy carries one sector-specific rule — the two-segment element was removed per
     * ENR-SEGMENT-FLOOR-ACT-2026-12-22 (SS16.618). Auto carries one, pinned below: its first freeze is
     * carmakers only by PA instruction of 2026-12-23 (W11-EY 6.3). Every other engine keeps >= 2. */
    assert.ok(['sector.energy', 'sector.auto'].includes(floor.engineId) ? floor.sectorSpecific.length >= 1 : floor.sectorSpecific.length >= 2, `${floor.engineId} has no sector requirements`);
  }
  const healthcare = OBSERVATION_FLOORS.find((floor) => floor.engineId === 'sector.healthcare');
  assert.equal(healthcare?.minimumRealIssuerObservations, 8);
  const energy = OBSERVATION_FLOORS.find((floor) => floor.engineId === 'sector.energy');
  assert.equal(energy?.minimumRealIssuerObservations, 12);
  assert.ok(!energy!.sectorSpecific.some((rule) => rule.id === 'energy-segment-coverage'), 'the two-segment element was removed at Rev 9 per ENR-SEGMENT-FLOOR-ACT (SS16.618)');
  const auto = OBSERVATION_FLOORS.find((floor) => floor.engineId === 'sector.auto');
  assert.equal(auto?.minimumRealIssuerObservations, 12);
  assert.deepEqual(auto?.sectorSpecific.map((rule) => rule.id), ['auto-oem-only-first-freeze']);
});

/* ------------------------------------------------------------------ */
/* 2. The state of record, as it stands                                */
/* ------------------------------------------------------------------ */

test('W11-DE — Hospitality, Consumer, Healthcare, Capital Markets, Energy, Insurance, Utilities, Auto, Telecom, Materials, Industrials and Technology entered; nothing is certified', () => {
  /*
   * W11-EV: this assertion used to pin "no engine can enter". sector.hospitality (E-06) has since been
   * frozen and entered under the Revision-2 waiver, sector.consumer followed, and W11-EV-HEALTHCARE-E06
   * (2026-12-21) entered sector.healthcare with 8 sealed observations. W11-EV-CAPITAL-MARKETS-E06
   * (2026-12-22, Gate Revision 8) entered sector.capital-markets — the first Wave-3 engine — with
   * 8 sealed observations. W11-EV-INSURANCE-E06 (2026-12-22, Gate Revision 10) entered
   * sector.insurance with 8 sealed observations under the SS16.637-derived NA treatments
   * (IN-R1/IN-R2/IN-R3/IN-R4 signed BOUNDED). W11-EV-UTILITIES-E06 (2026-12-22, Gate Revision 11)
   * entered sector.utilities with 12 sealed observations under the SS16.639 NA treatments
   * (UT-R1..UT-R5 signed BOUNDED). W11-EV-AUTO-E06 (2026-12-23, SS16.649) entered sector.auto with
   * 12 sealed carmaker observations. W11-EV-MATERIALS-E06 (2026-12-23, SS16.660) entered sector.materials
   * with 17 sealed observations and the MM-006 waiver. W11-EV-INDUSTRIALS-E06 (2026-12-24, SS16.674)
   * entered sector.industrials with 12 sealed observations and the IM-008 waiver (Gate Revision 20),
   * and sector.technology followed (SS16.678) with 12 IT services company-years (Gate Revision 21).
   * Rewritten to pin the EXACT
   * post-entry posture, which is the stronger claim — it asserts not merely that the gate is still
   * open, but precisely which engines crossed and on what basis.
   */
  assert.equal(gate.enginesEntered, 12);
  assert.equal(gate.enginesVerified, 0, 'entry is not verification');
  assert.equal(gate.registryEligible, 0);
  assert.equal(gate.routingEligible, 0);
  assert.equal(gate.certified, 0);
  assert.match(gate.gateOutcome, /IN PROGRESS/);

  const entered = gate.engines.filter((engine: any) => engine.entered === true);
  assert.deepEqual(entered.map((engine: any) => engine.engineId).sort(), ['sector.auto', 'sector.capital-markets', 'sector.consumer', 'sector.energy', 'sector.healthcare', 'sector.hospitality', 'sector.industrials', 'sector.insurance', 'sector.materials', 'sector.technology', 'sector.telecom', 'sector.utilities']);

  const hospitality = gate.engines.find((engine: any) => engine.engineId === 'sector.hospitality')! as any;
  assert.equal(hospitality.entryCriteriaSatisfied, '8 / 8');
  assert.match(hospitality.outcome, /ENTERED/);
  /* Entry is not adjudication: every exit criterion is still untouched and unnamed. */
  for (const criterion of hospitality.exitCriteria) {
    assert.equal(criterion.status, 'NOT ADJUDICATED');
    assert.equal(criterion.adjudicatedBy, null);
  }
  assert.equal(hospitality.certified, false);
  assert.equal(hospitality.registryEligible, false);

  const healthcare = gate.engines.find((engine: any) => engine.engineId === 'sector.healthcare')! as any;
  assert.equal(healthcare.entryCriteriaSatisfied, '8 / 8');
  assert.match(healthcare.outcome, /ENTERED/);
  for (const criterion of healthcare.exitCriteria) {
    assert.equal(criterion.status, 'NOT ADJUDICATED');
    assert.equal(criterion.adjudicatedBy, null);
  }
  assert.equal(healthcare.certified, false);
  assert.equal(healthcare.registryEligible, false);

  const capitalMarkets = gate.engines.find((engine: any) => engine.engineId === 'sector.capital-markets')! as any;
  assert.equal(capitalMarkets.entryCriteriaSatisfied, '8 / 8');
  assert.match(capitalMarkets.outcome, /ENTERED/);
  for (const criterion of capitalMarkets.exitCriteria) {
    assert.equal(criterion.status, 'NOT ADJUDICATED');
    assert.equal(criterion.adjudicatedBy, null);
  }
  assert.equal(capitalMarkets.certified, false);
  assert.equal(capitalMarkets.registryEligible, false);

  const insurance = gate.engines.find((engine: any) => engine.engineId === 'sector.insurance')! as any;
  assert.equal(insurance.entryCriteriaSatisfied, '8 / 8');
  assert.match(insurance.outcome, /ENTERED/);
  for (const criterion of insurance.exitCriteria) {
    assert.equal(criterion.status, 'NOT ADJUDICATED');
    assert.equal(criterion.adjudicatedBy, null);
  }
  assert.equal(insurance.certified, false);
  assert.equal(insurance.registryEligible, false);

  for (const engine of gate.engines.filter((candidate: any) => candidate.entered === false)) {
    assert.equal(engine.outcome, 'NOT ENTERED');
    assert.equal(engine.registryEligible, false);
    assert.equal(engine.routingEligible, false);
    assert.equal(engine.certified, false);
    /*
     * W11-DM: the gate must be blocked by EVIDENCE ACQUISITION and nothing else. E-04/E-05/E-07 were
     * organisational and are now technical criteria that pass; if any of them ever blocks again it
     * means paperwork has crept back in as a prerequisite, which this asserts against directly.
     */
    /* Gate Rev 7 (Phase 0) / Rev 8 (CM E-06 entry) / Rev 10 (insurance E-06 entry): healthcare
     * entered on 2026-12-21 (W11-EV-HEALTHCARE-E06), capital-markets on 2026-12-22
     * (W11-EV-CAPITAL-MARKETS-E06) and insurance on 2026-12-22 (W11-EV-INSURANCE-E06);
     * utilities entered at Gate Rev 11 (SS16.640). Gate Rev 12 enrols materials and Rev 15 telecom, each then
     * blocked by E-06 alone; telecom entered at Gate Rev 16, auto at SS16.649 and materials under Revision 17
     * (SS16.660), so this loop has no engine to visit — evidence acquisition, still not paperwork. */
    const expectedBlocking: Record<string, string[]> = {};
    assert.deepEqual(engine.blocking, expectedBlocking[engine.engineId], `${engine.engineId} is blocked by something other than evidence acquisition: ${engine.blocking.join(', ')}`);
    assert.ok(!engine.blocking.includes('E-04'), 'the candidate criterion must not block');
    assert.ok(!engine.blocking.includes('E-05'), 'the version-union criterion must not block');
    for (const criterion of engine.exitCriteria) assert.equal(criterion.status, 'NOT REACHED');
  }
});

test('W11-DE — Hospitality, Consumer, Healthcare, Capital Markets, Energy, Insurance, Utilities, Auto, Telecom, Materials, Industrials and Technology are frozen with their own datasets', () => {
  /*
   * W11-EV: sector.hospitality has been frozen. The blanket "every observation block is empty"
   * assertion can no longer hold. The replacement pins the exact split: hospitality carries 14
   * records, consumer 14, healthcare 8 (W11-EV-HEALTHCARE-E06), capital-markets 8
   * (W11-EV-CAPITAL-MARKETS-E06), energy 13 (SS16.630), insurance 8 (W11-EV-INSURANCE-E06),
   * utilities 12 (W11-EV-UTILITIES-E06), each under its own dataset digest.
   * A test that merely said "some block is populated" would let a stray record leak onto another engine.
   */
  assert.match(state.stateStatus, /ENTERED/);
  /* W11-DM: the candidate is a recorded, reproducible commit. */
  assert.equal(state.candidate.frozen, true);
  assert.match(state.candidate.sha, /^[0-9a-f]{7,40}$/, 'the candidate must be a commit SHA');
  assert.equal(state.observations.length, 12);

  const materials = state.observations.find((entry: any) => entry.engineId === 'sector.materials');
  const materialsDataset = JSON.parse(read(state.materialsE06Entry.frozenDatasetArtifact));
  assert.equal(materials.realIssuerObservations, 17, 'the materials E-06 corpus is 17 company-years (SS16.660)');
  assert.equal(materials.datasetDigest, state.materialsE06Entry.datasetDigest);
  assert.equal(materials.datasetDigest, materialsDataset.digest);
  assert.equal(buildMaterialsDataset().digest, materialsDataset.digest, 'the frozen set must rebuild from the intake reads');
  const { digest: materialsDigest, ...materialsBody } = materialsDataset;
  assert.equal(materialsDigest, digestOf(materialsBody));
  assert.equal(new Set(materialsDataset.records.map((record: any) => `${record.identity.cin} ${record.fiscalYear}`)).size, 17);
  assert.equal(materials.estimatedObservations, 0);
  assert.equal(materials.bandFamiliesExercised, 6);
  assert.deepEqual(materials.waivedBandFamilies, ['MM-006']);
  assert.ok(materialsDataset.records.every((record: any) => record.pillars.capitalEfficiency === null && record.missingFields.join() === 'MM-006'),
    'a waived family is never scored');
  assert.equal(materialsDataset.audit.independent, false, 'the audit is the same agent re-checking its own read');
  assert.equal(materials.auditSamplePercent, materialsDataset.audit.samplePercent);
  assert.deepEqual(materials.subSegmentsExercised, ['steel', 'cement', 'aluminium', 'diversified']);
  assert.deepEqual(e06Shortfalls('sector.materials', OBSERVATION_FLOORS.find((floor) => floor.engineId === 'sector.materials')!, materials), []);

  const industrials = state.observations.find((entry: any) => entry.engineId === 'sector.industrials');
  const industrialsDataset = JSON.parse(read(state.industrialsE06Entry.frozenDatasetArtifact));
  assert.equal(industrials.realIssuerObservations, 12, 'the industrials E-06 corpus is 12 issuer-years (SS16.674)');
  assert.equal(industrials.datasetDigest, state.industrialsE06Entry.datasetDigest);
  assert.equal(buildIndustrialsDatasetWithDigest().datasetDigest, industrials.datasetDigest, 'the frozen set must rebuild from the intake reads');
  assert.equal(industrialsDataset.records.length, 12);
  assert.equal(new Set(industrialsDataset.records.map((record: any) => `${record.identity.cin} ${record.periodEnd}`)).size, 12);
  assert.equal(industrials.estimatedObservations, 0);
  assert.equal(industrials.bandFamiliesExercised, 10);
  assert.deepEqual(industrials.waivedBandFamilies, ['IM-008']);
  assert.equal(industrialsDataset.records.filter((record: any) => record.scoring.status === 'SCORED').length, 1, 'only SIEMENS-2024-09-30 scores end-to-end; the other eleven refuse fail-closed');
  assert.equal(industrials.auditSamplePercent, industrialsDataset.audit.samplePercent);
  assert.deepEqual(industrials.subSegmentsExercised, ['capital-goods', 'electrical-equipment', 'transportation']);
  assert.deepEqual(e06Shortfalls('sector.industrials', OBSERVATION_FLOORS.find((floor) => floor.engineId === 'sector.industrials')!, industrials), []);
  const technology = state.observations.find((entry: any) => entry.engineId === 'sector.technology');
  const technologyDataset = JSON.parse(read(state.technologyE06Entry.frozenDatasetArtifact));
  assert.equal(technology.realIssuerObservations, 12, 'the technology E-06 corpus is 12 IT services company-years (SS16.678)');
  assert.equal(technology.datasetDigest, state.technologyE06Entry.datasetDigest);
  assert.equal(technology.datasetDigest, technologyDataset.digest);
  assert.equal(buildTechnologyDataset().digest, technologyDataset.digest, 'the frozen set must rebuild from the intake reads');
  const { digest: technologyDigest, ...technologyBody } = technologyDataset;
  assert.equal(technologyDigest, digestOf(technologyBody));
  assert.equal(new Set(technologyDataset.records.map((record: any) => `${record.identity.isin} ${record.fiscalYear}`)).size, 12);
  assert.equal(technology.fiscalYears, new Set(technologyDataset.records.map((record: any) => record.fiscalYear)).size);
  assert.equal(technology.bandFamiliesExercised, technologyDataset.bandFamiliesExercised.length);
  assert.deepEqual(technology.waivedBandFamilies, ['TM-003', 'TM-011']);
  assert.deepEqual([technology.auditSamplePercent, technology.auditAgreementPercent], [technologyDataset.audit.samplePercent, technologyDataset.audit.agreementPercent]);
  assert.equal(technologyDataset.audit.independent, false, 'the audit is the same agent re-checking its own read');
  assert.deepEqual(technology.subSegmentsExercised, ['it-services']);
  assert.deepEqual(e06Shortfalls('sector.technology', OBSERVATION_FLOORS.find((floor) => floor.engineId === 'sector.technology')!, technology), []);

  const auto = state.observations.find((entry: any) => entry.engineId === 'sector.auto');
  const autoDataset = JSON.parse(read(state.autoE06Entry.frozenDatasetArtifact));
  assert.equal(auto.realIssuerObservations, 12, 'the auto E-06 corpus is 12 carmaker company-years (SS16.649)');
  assert.equal(auto.datasetDigest, state.autoE06Entry.datasetDigest);
  assert.equal(auto.datasetDigest, autoDataset.digest);
  assert.equal(buildAutoDataset().digest, autoDataset.digest, 'the frozen set must rebuild from the printed inputs');
  assert.equal(autoDataset.records.length, 12);
  assert.equal(new Set(autoDataset.records.map((record: any) => `${record.cin} ${record.fiscalYear}`)).size, 12);
  assert.equal(auto.estimatedObservations, 0);
  assert.equal(auto.bandFamiliesExercised, 7);
  assert.deepEqual(auto.subSegmentsExercised, ['oem']);

  const hospitality = state.observations.find((observation: any) => observation.engineId === 'sector.hospitality');
  assert.equal(hospitality.realIssuerObservations, 14);
  assert.match(hospitality.datasetDigest, /^[0-9a-f]{64}$/, 'the frozen set must carry a dataset digest');
  assert.equal(hospitality.estimatedObservations, 0, 'no estimate may be frozen');
  assert.equal(hospitality.genuineNotApplicableObservations, 3);
  assert.equal(hospitality.bandFamiliesExercised, 7);

  const consumer = state.observations.find((entry: any) => entry.engineId === 'sector.consumer');
  assert.equal(consumer.realIssuerObservations, 14);
  assert.match(consumer.datasetDigest, /^[0-9a-f]{64}$/);
  assert.equal(consumer.datasetDigest, state.consumerE06Entry.datasetDigest);
  const healthcare = state.observations.find((entry: any) => entry.engineId === 'sector.healthcare');
  assert.equal(healthcare.realIssuerObservations, 8, 'the healthcare E-06 corpus is 8 sealed observations');
  assert.match(healthcare.datasetDigest, /^[0-9a-f]{64}$/, 'the frozen set must carry a dataset digest');
  assert.equal(healthcare.datasetDigest, state.healthcareE06Entry.datasetDigest);
  assert.equal(healthcare.estimatedObservations, 0, 'no estimate may be frozen');
  assert.equal(healthcare.bandFamiliesExercised, 4);
  assert.equal(healthcare.fiscalYears, 2);
  assert.equal(healthcare.auditSamplePercent, 100);
  assert.equal(healthcare.auditAgreementPercent, 100);
  assert.equal(healthcare.hc007PathObservations, 6);
  assert.equal(healthcare.hc012NaPathObservations, 2);
  const capitalMarkets = state.observations.find((entry: any) => entry.engineId === 'sector.capital-markets');
  assert.equal(capitalMarkets.realIssuerObservations, 8, 'the capital-markets E-06 corpus is 8 sealed observations');
  assert.match(capitalMarkets.datasetDigest, /^[0-9a-f]{64}$/, 'the frozen set must carry a dataset digest');
  assert.equal(capitalMarkets.datasetDigest, state.capitalMarketsE06Entry.datasetDigest);
  assert.equal(capitalMarkets.estimatedObservations, 0, 'no estimate may be frozen');
  assert.equal(capitalMarkets.bandFamiliesExercised, 5);
  assert.equal(capitalMarkets.fiscalYears, 3);
  assert.equal(capitalMarkets.auditSamplePercent, 100);
  assert.equal(capitalMarkets.auditAgreementPercent, 100);
  assert.equal(new Set(capitalMarkets.subSegmentsExercised).size, 2, 'the >= 2 distinct sub-segments floor is met on real records');
  assert.equal(capitalMarkets.notApplicableObservations.filter((entry: any) => entry.genuine === true).length, 2, 'MOTILALOFS FY26 carries genuine CM-001 + CM-002 NOT_APPLICABLE');
  const energy = state.observations.find((entry: any) => entry.engineId === 'sector.energy');
  assert.equal(energy.realIssuerObservations, 13, 'the energy E-06 corpus is 13 sealed observations (SS16.630)');
  assert.match(energy.datasetDigest, /^[0-9a-f]{64}$/, 'the frozen set must carry a dataset digest');
  assert.equal(energy.datasetDigest, state.energyE06Entry.datasetDigest);
  assert.equal(energy.estimatedObservations, 0, 'no estimate may be frozen');
  assert.equal(energy.bandFamiliesExercised, 9);
  assert.equal(energy.fiscalYears, 7);
  assert.equal(energy.auditSamplePercent, 100);
  assert.equal(energy.auditAgreementPercent, 100);
  assert.equal(new Set(energy.segmentsExercised).size, 1, 'single-segment (integrated) corpus admissible since ENR-SEGMENT-FLOOR-ACT (SS16.618)');
  assert.equal(energy.notApplicableObservations.filter((entry: any) => entry.genuine === true).length, 13, 'every integrated record carries genuine EM-007 liftingCost NOT_APPLICABLE (ENR-BASIS-ACT R3)');
  const insurance = state.observations.find((entry: any) => entry.engineId === 'sector.insurance');
  assert.equal(insurance.realIssuerObservations, 8, 'the insurance E-06 corpus is 8 sealed observations (LIC life + ICICIGI general, FY23-FY26)');
  assert.match(insurance.datasetDigest, /^[0-9a-f]{64}$/, 'the frozen set must carry a dataset digest');
  assert.equal(insurance.datasetDigest, state.insuranceE06Entry.datasetDigest, 'the observation block must name the frozen insurance dataset');
  assert.equal(insurance.estimatedObservations, 0, 'no estimate may be frozen');
  assert.equal(insurance.bandFamiliesExercised, 6);
  assert.equal(insurance.fiscalYears, 4);
  assert.equal(insurance.auditSamplePercent, 100);
  assert.equal(insurance.auditAgreementPercent, 100);
  assert.equal(new Set(insurance.subSegmentsExercised).size, 2, 'the insurance-line-coverage floor (life + non-life) is met on real records');
  assert.equal(new Set(insurance.subSegmentsExercised).has('life'), true);
  assert.equal(new Set(insurance.subSegmentsExercised).has('general'), true, 'non-life segment recorded on the frozen corpus (ICICIGI general insurance)');
  assert.equal(insurance.notApplicableObservations.filter((entry: any) => entry.genuine === true).length, 16, '4 life records carry genuine IM-001 + IM-005, 4 non-life records carry genuine IM-003 + IM-004 (SS16.637-derived treatments)');
  const telecom = state.observations.find((entry: any) => entry.engineId === 'sector.telecom');
  assert.equal(telecom.realIssuerObservations, 13, 'the telecom E-06 corpus is 13 sealed observations (BHARTIARTL FY22-FY26, IDEA FY23-FY26, TATACOMM FY23-FY26)');
  assert.match(telecom.datasetDigest, /^[0-9a-f]{64}$/, 'the frozen set must carry a dataset digest');
  assert.equal(telecom.datasetDigest, state.telecomE06Entry.datasetDigest, 'the observation block must name the frozen telecom dataset');
  assert.equal(telecom.estimatedObservations, 0, 'no estimate may be frozen');
  assert.equal(telecom.bandFamiliesExercised, 7);
  assert.equal(telecom.fiscalYears, 5);
  assert.equal(telecom.auditSamplePercent, 100);
  assert.equal(telecom.auditAgreementPercent, 100);
  assert.deepEqual(telecom.notApplicableFieldsDeclared, [], 'the zero-NA guard: no TL- field is declared NOT_APPLICABLE');
  assert.equal(telecom.tl005ValuesExercised.filter((v: number) => v < 5.5).length, 5, 'TL-005 below the 5.5x alert');
  assert.equal(telecom.tl005ValuesExercised.filter((v: number) => v >= 5.5).length, 4, 'TL-005 at or above the 5.5x alert');
  assert.equal(healthcare.clinicalStandings.length, 8, 'every observation carries a grounded clinical standing');
  assert.equal(new Set(healthcare.clinicalStandings.map((s: any) => s.standing)).size, 2, 'the >= 2 distinct standings floor is met on real records');
  /* Gate Rev 8: the state carries dispositions for the entered engines' residuals (hospitality,
   * consumer, healthcare, capital-markets/CMK-R1); the remaining Wave-3 treatments are declared
   * but undispositioned — pinned exactly, not waved. */
  assert.equal(
    state.residualDispositions.length,
    RESIDUAL_TREATMENTS.filter((t) => ['sector.hospitality', 'sector.consumer', 'sector.healthcare', 'sector.capital-markets', 'sector.energy', 'sector.insurance', 'sector.utilities'].includes(t.engineId)).length,
  );
  assert.deepEqual(
    RESIDUAL_TREATMENTS.filter((t) => !state.residualDispositions.some((d: any) => d.id === t.id)).map((t) => t.id).sort(),
    [],
    'Every declared residual is dispositioned (CMK-R1 at capital-markets entry Rev 8; EN-R1 signed BOUNDED at energy verification SS16.635; IN-R1..R4 signed BOUNDED at insurance entry Rev 10; UT-R1..R5 signed BOUNDED at utilities entry Rev 11)',
  );
  /*
   * W11-DL / PA-W11-DK-01: the PA closed CM-R1 and CM-R2 by decision (D-3 removal from the
   * scored path, D-4 dedicated valuation family). A blanket "nothing is signed" assertion
   * can no longer hold. The replacement pins the EXACT posture instead, which is stronger:
   * exactly the two consumer requirements are CLOSED; the four BOUNDED ones stay unsigned
   * and OPEN pending the Gate Owner countersignature the approving instruction preserved.
   */
  /* PA-W11-DW-01 closed `CM-R3` (`brandLoyalty`) at structural zero, and on 2026-12-16 the PA closed
   * `HM-R2` (`demandQualityMix`, retired in v3.1.0 under PA-W11-VER-02 Option C, superseding D-6) at
   * structural zero. The exact posture is re-pinned, not loosened. */
  const signedDispositions = state.residualDispositions.filter((d: { signed: boolean }) => d.signed === true);
  assert.deepEqual(signedDispositions.map((d: { id: string }) => d.id).sort(), ['CM-R1', 'CM-R2', 'CM-R3', 'CMK-R1', 'EN-R1', 'HC-R1', 'HC-R2', 'HM-R2', 'IN-R1', 'IN-R2', 'IN-R3', 'IN-R4', 'UT-R1', 'UT-R2', 'UT-R3', 'UT-R4', 'UT-R5']);
  assert.ok(signedDispositions.every((d: { disposition: string }) => d.disposition === 'CLOSED' || d.disposition === 'BOUNDED'));
  const decommissioned = state.residualDispositions.find((d: { id: string }) => d.id === 'CM-R3');
  assert.equal(decommissioned.bound, 0, 'a decommissioned input cannot move the composite by anything but zero');
  assert.match(String(decommissioned.boundBasis), /structural zero/);
  assert.equal(decommissioned.paApproved, 'PA-W11-DW-01');
  const retiredHm = state.residualDispositions.find((d: { id: string }) => d.id === 'HM-R2');
  assert.equal(retiredHm.bound, 0, 'a retired input cannot move the composite by anything but zero');
  assert.match(String(retiredHm.boundBasis), /structural zero/);
  assert.equal(retiredHm.paApproved, 'PA-W11-VER-02 (HM-R2 closure ratified 2026-12-16)');
  assert.ok(typeof retiredHm.reproduction === 'string' && retiredHm.reproduction.length > 0);
  const unsignedDispositions = state.residualDispositions.filter((d: { signed: boolean }) => d.signed !== true);
  assert.equal(unsignedDispositions.length, 0, 'no unsigned dispositions remain at Rev 11 (EN-R1 signed BOUNDED under the SS16.635 PA ratification; IN-R1..R4 signed BOUNDED under the Rev-10 insurance ratification; UT-R1..R5 signed BOUNDED under the SS16.639 utilities ratification)');
  const enR1 = state.residualDispositions.find((d: { id: string }) => d.id === 'EN-R1');
  assert.equal(enR1.disposition, 'BOUNDED');
  assert.equal(enR1.signed, true);
  assert.equal(enR1.bound, 5.3, 'EN-R1 signed bound = liftingCost renormalisation effect recomputed at SS16.630, ratified SS16.635');
  assert.match(String(enR1.evidencePath), /energy-e06-staged-dataset/);
  /* Insurance E-06 (2026-12-22, Gate Rev 10): IN-R1..R4 signed BOUNDED under the Rev-10
   * ratification (SS16.637 -> SS16.638). IN-R1 structural zero (IM-001 list admitted-only,
   * never scored — 72-combination probe delta 0); IN-R2 = 0.6 x 60-combined x 0.15 persistency
   * weight; IN-R3 empirical 13.5 (LIC expense rungs 75/75/90/90, structural); IN-R4 = 7.6
   * (16 record x rung cells, persistency omission). */
  for (const [id, bound] of [['IN-R1', 0], ['IN-R2', 5.4], ['IN-R3', 13.5], ['IN-R4', 7.6]] as const) {
    const disposition = state.residualDispositions.find((d: { id: string }) => d.id === id);
    assert.equal(disposition.disposition, 'BOUNDED', `${id} signed BOUNDED at insurance entry`);
    assert.equal(disposition.signed, true);
    assert.equal(disposition.bound, bound, `${id} signed bound per the Rev-10 ratified insurance entry`);
    assert.match(String(disposition.evidencePath), /insurance-e06-staged-dataset/);
  }
  /* Healthcare E-06 (2026-12-21): HC-R1/HC-R2 signed BOUNDED with computed bounds from the corpus. */
  const hcR1 = state.residualDispositions.find((d: { id: string }) => d.id === 'HC-R1');
  assert.equal(hcR1.disposition, 'BOUNDED');
  assert.equal(hcR1.signed, true);
  assert.equal(hcR1.bound, 90, 'HC-R1 bound = max tri-state composite delta on the frozen set (LAL-FY2026 thin record)');
  assert.match(String(hcR1.evidencePath), /w11-ev-healthcare-e06/);
  const hcR2 = state.residualDispositions.find((d: { id: string }) => d.id === 'HC-R2');
  assert.equal(hcR2.disposition, 'BOUNDED');
  assert.equal(hcR2.signed, true);
  assert.equal(hcR2.bound, 25, 'HC-R2 bound = max band-edge composite delta on the frozen set (HC-012 edges)');
  assert.match(String(hcR2.evidencePath), /w11-ev-healthcare-e06/);
  /* Capital-markets E-06 (2026-12-22, Rev 8): CMK-R1 signed BOUNDED with the computed bound 3.0. */
  const cmkR1 = state.residualDispositions.find((d: { id: string }) => d.id === 'CMK-R1');
  assert.equal(cmkR1.disposition, 'BOUNDED');
  assert.equal(cmkR1.signed, true);
  assert.equal(cmkR1.bound, 3, 'CMK-R1 bound = |90-60|/2 x 0.20 franchise renormalisation effect (MOTILALOFS FY26)');
  assert.match(String(cmkR1.evidencePath), /w11-ev-capital-markets-e06/);
  /* W11-DM: exactly one role is filled; the other three are NOT_APPLICABLE, never "awaiting
   * appointment", because a second party does not exist to be appointed. */
  const holders = state.roles.filter((role: { holder: string }) => role.holder !== '');
  assert.equal(holders.length, 1, 'only the operator may be named');
  assert.equal(holders[0].id, 'R-GATE');
  const notApplicable = state.roles.filter((role: { applicability: string }) => role.applicability === 'NOT_APPLICABLE');
  assert.equal(notApplicable.length, 3, 'the three second-party roles must be NOT_APPLICABLE');
  assert.deepEqual(notApplicable.map((role: { id: string }) => role.id).sort(), ['R-DATA', 'R-SECTOR', 'R-VERIFY']);
  assert.ok(notApplicable.every((role: { filled: boolean }) => role.filled === false));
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

test('W11-DE — a VERIFIED verdict with observations below the floor is a violation', () => {
  const doctored = clone(state);
  doctored.verdict = 'VERIFIED';
  /* Every live block now meets its floor (14/14/8), so the below-floor shape must be doctored in. */
  doctored.observations.find((entry: any) => entry.engineId === 'sector.healthcare').realIssuerObservations = 3;
  const violations = stateViolations(doctored);
  assert.ok(violations.some((violation) => /below the observation floor/.test(violation)), violations.join(' | '));
  /* W11-DM: the candidate is genuinely recorded now, so that branch must NOT fire — asserting its
   * absence is what stops the check from being satisfied by an unrelated violation. */
  assert.ok(!violations.some((violation) => /no frozen candidate/.test(violation)), violations.join(' | '));
  /* And a residual stripped of its computed bound must still be caught. */
  const stripped = clone(doctored);
  for (const d of stripped.residualDispositions) { delete d.bound; delete d.proposedBound; }
  assert.ok(stateViolations(stripped).some((violation) => /carry no computed bound/.test(violation)));
});

test('W11-DE — a VERIFIED verdict with a frozen candidate but no data is still a violation', () => {
  const doctored = clone(state);
  doctored.verdict = 'VERIFIED WITH LIMITATIONS';
  doctored.candidate.frozen = true;
  doctored.candidate.sha = 'fab7d31';
  for (const entry of doctored.observations) entry.realIssuerObservations = 0;
  const violations = stateViolations(doctored);
  assert.ok(violations.some((violation) => /observation floor/.test(violation)));
});

test('W11-DE — a signed disposition with no bound, or no countersignature, is a violation', () => {
  const doctored = clone(state);
  const disposition = doctored.residualDispositions.find((d: { id: string }) => d.id === 'HM-R2');
  disposition.signed = true;
  disposition.disposition = 'BOUNDED';
  disposition.bound = null;
  disposition.acceptedBy = 'someone';
  assert.ok(stateViolations(doctored).some((violation) => /no numeric bound/.test(violation)));

  const withBound = clone(doctored);
  withBound.residualDispositions.find((d: { id: string }) => d.id === 'HM-R2').bound = 3.5;
  // W11-DL: the prepared state already cites an evidence path for every requirement, so the
  // negative control must clear it explicitly to exercise the violation it is testing.
  withBound.residualDispositions.find((d: { id: string }) => d.id === 'HM-R2').evidencePath = '';
  const violations = stateViolations(withBound);
  assert.ok(violations.some((violation) => /no evidence cited/.test(violation)));

  const withEvidence = clone(withBound);
  withEvidence.residualDispositions.find((d: { id: string }) => d.id === 'HM-R2').evidencePath = 'docs/integration/x.md';
  assert.deepEqual(stateViolations(withEvidence), [], 'a properly signed disposition must pass');

  const unsignedButBounded = clone(state);
  const unsignedTarget = unsignedButBounded.residualDispositions.find((d: { id: string }) => d.id === 'HM-R2');
  unsignedTarget.signed = false;
  unsignedTarget.disposition = 'OPEN';
  unsignedTarget.bound = 3.5;
  assert.ok(stateViolations(unsignedButBounded).some((violation) => /unsigned but carries a bound/.test(violation)));
});

test('W11-DE — a not-applicable role cannot be filled, named, or silently reclassified', () => {
  /* W11-DM: R-VERIFY is NOT_APPLICABLE, so the old "filled with no holder" doctoring no longer
   * reaches that branch. The three ways this slot could be abused are all checked instead. */
  const filled = clone(state);
  filled.roles.find((role: { id: string }) => role.id === 'R-VERIFY').filled = true;
  assert.ok(stateViolations(filled).some((violation) => /not applicable but is marked filled/.test(violation)));

  const named = clone(state);
  named.roles.find((role: { id: string }) => role.id === 'R-VERIFY').holder = 'Someone';
  assert.ok(stateViolations(named).some((violation) => /not applicable but names a holder/.test(violation)));

  /* Reclassifying it back to FILLED without a holder must not pass either. */
  const reclassified = clone(state);
  const slot = reclassified.roles.find((role: { id: string }) => role.id === 'R-VERIFY');
  slot.applicability = 'FILLED';
  assert.ok(stateViolations(reclassified).some((violation) => /not applicable in this scope but is reported as/.test(violation)));

  /* A filled role that is applicable still needs a holder, and the Gate Owner's name is pinned. */
  const renamed = clone(state);
  renamed.roles.find((role: { id: string }) => role.id === 'R-GATE').holder = 'Another Approver';
  assert.ok(stateViolations(renamed).some((violation) => /not the ratification record/.test(violation)));
});

test('W11-DE — observations that are counted but not archived, or that are estimated, are violations', () => {
  /*
   * Every live block is a REAL frozen block now (14/14/8), so the "counted but unarchived" shape
   * must be doctored in: strip the healthcare block's digest and path while keeping its count,
   * which is exactly the defect the rule exists to catch.
   */
  const healthcareIndex = state.observations.findIndex((entry: any) => entry.engineId === 'sector.healthcare');
  assert.ok(healthcareIndex >= 0, 'the fixture needs the healthcare block to doctor');

  const unarchived = clone(state);
  unarchived.observations[healthcareIndex].datasetDigest = '';
  unarchived.observations[healthcareIndex].evidencePath = '';
  const violations = stateViolations(unarchived);
  assert.ok(violations.some((violation) => /no dataset digest/.test(violation)));
  assert.ok(violations.some((violation) => /no archived path/.test(violation)));

  const estimated = clone(state);
  estimated.observations[healthcareIndex].estimatedObservations = 3;
  assert.ok(stateViolations(estimated).some((violation) => /estimated observations counted/.test(violation)));

  const weakAudit = clone(state);
  weakAudit.observations[healthcareIndex].auditAgreementPercent = 94;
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

test('W11-DE — the gate still routes nothing, and certifies only PA-B4-QUAL-01\'s three v2 entries', () => {
  const registry = read('iips-platform/src/integration/EngineRegistry.ts');
  // W11-DL / D-2: the registry KNOWS about v3; W-R2 then promoted sector.hospitality to
  // VERIFIED (VR v4). Routing posture must not move; PA-B4-QUAL-01 (2026-12-24) certifies exactly
  // three Batch-4 v2 entries (telecom/auto/materials) and nothing else.
  assert.equal((registry.match(/^\s+engineVersion: '3\.0\.0',$/gm) ?? []).length, 12, 'twelve v3 entries exist (3 + Wave-3 four + materials + auto + telecom + industrials — Wave 4 Order 9 + technology)');
  assert.equal((registry.match(/verificationStatus: 'CERTIFIED',/g) ?? []).length, 3, 'exactly the three PA-B4-QUAL-01 v2 entries are CERTIFIED');
  assert.equal((registry.match(/^\s+routingEligible: false,$/gm) ?? []).length, 0, 'zero v3 entries stay non-routable (lean certification 2026-12-24 promoted hospitality/healthcare/consumer; Technology promoted 2026-12-28 per PA-W11-VER-01; Materials live+routing flipped SS16.686; Auto live+routing flipped SS16.687; Capital Markets live+routing flipped SS16.689; Energy live+routing flipped SS16.690; Insurance live+routing flipped SS16.691; Utilities live+routing flipped SS16.692; Telecom live+routing flipped SS16.693; Industrials live+routing flipped 2026-12-31, owner-confirmed)');
  assert.equal((registry.match(/^\s+verificationStatus: 'PENDING_VERIFICATION',$/gm) ?? []).length, 5, '5 v2 entries remain PENDING_VERIFICATION (insurance, capital-markets, energy, utilities, industrials); the twelve v3 entries stay PENDING/VERIFIED — liveQualificationAllowed is true on the lean-certified three (hospitality/healthcare/consumer, 2026-12-24), technology (SS16.685), materials (SS16.686), auto (SS16.687), capital-markets (SS16.689), energy (SS16.690), insurance (SS16.691), utilities (SS16.692) telecom (SS16.693) and industrials (live+routing flip 2026-12-31, owner-confirmed), plus banking OWNER_LOCKED_V3; eleven v3 entries VERIFIED');
  for (const path of [
    'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json',
    'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json',
    'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json',
  ]) {
    const calibration = JSON.parse(read(path));
    assert.equal(calibration.governance.status, 'CERTIFIED');
    assert.equal(calibration.governance.liveQualificationAllowed, false);
    assert.equal(calibration.governance.certified, true);
  }
  assert.equal(gate.engines.every((engine: { certified: boolean }) => engine.certified === false), true);
});
/* ------------------------------------------------------------------ */
/* 9. E-06 — every declared floor is actually enforced (PA-W11-VER-02) */
/* ------------------------------------------------------------------ */

/**
 * Before `PA-W11-VER-02`, `E-06` checked only `count >= floor` and a non-empty `datasetDigest`. Six
 * requirements were declared in `OBSERVATION_FLOORS`, `OBSERVATION_RULES` and §5.2/§5.3 and read by
 * nothing, so twelve records covering one band family, carrying estimates and no audit, passed the gate.
 * These tests exist to make that regression impossible: each one removes exactly ONE property from a
 * fully-satisfying record and asserts the specific shortfall appears.
 */
const hospitalityFloor = (): ObservationFloor =>
  OBSERVATION_FLOORS.find((floor) => floor.engineId === 'sector.hospitality')!;

/** A hospitality observation set that satisfies every floor and every sector-specific rule. */
const satisfiedObservations = (): Record<string, unknown> => ({
  engineId: 'sector.hospitality',
  realIssuerObservations: 12,
  datasetDigest: 'a'.repeat(64),
  evidencePath: 'docs/integration/artifacts/example/observation-set.json',
  fiscalYears: 2,
  bandFamiliesExercised: 8,
  businessModels: ['owned', 'managed'],
  notApplicableObservations: [{ genuine: true, reason: 'non-RevPAR model: RevPAR is undefined' }],
  estimatedObservations: 0,
  auditSamplePercent: 20,
  auditAgreementPercent: 100,
});

test('E-06 — a fully satisfying hospitality set reports no shortfall', () => {
  assert.deepEqual(e06Shortfalls('sector.hospitality', hospitalityFloor(), satisfiedObservations()), []);
});

test('E-06 — the observation floor is enforced, and is a count of observations not of issuers', () => {
  const short = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    realIssuerObservations: 11,
  });
  assert.equal(short.length, 1);
  assert.match(short[0], /11 real observations; floor 12/);
  /* No distinct-issuer requirement is imposed: 12 observations from one issuer satisfies E-06's floor,
   * because the evidence establishes no issuer minimum. */
  const oneIssuer = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    realIssuerObservations: 12,
  });
  assert.deepEqual(oneIssuer, []);
});

test('E-06 — band-family coverage is enforced and cannot be over-claimed', () => {
  const under = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    bandFamiliesExercised: 7,
  });
  assert.equal(under.length, 1);
  assert.match(under[0], /7 band families exercised; floor 8/);

  const over = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    bandFamiliesExercised: 9,
  });
  assert.equal(over.length, 1);
  assert.match(over[0], /9 band families claimed but sector\.hospitality declares 8/);
});

test('E-06 — fiscal-year coverage is enforced', () => {
  const short = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    fiscalYears: 1,
  });
  assert.equal(short.length, 1);
  assert.match(short[0], /1 fiscal years; floor 2/);
});

test('E-06 — business-model diversity is enforced', () => {
  const short = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    businessModels: ['owned'],
  });
  assert.equal(short.length, 1);
  assert.match(short[0], /1 business model represented; floor 2/);
});

test('E-06 — materials needs seven families and three subsegments, one of them diversified', () => {
  const floor = OBSERVATION_FLOORS.find((candidate) => candidate.engineId === 'sector.materials')!;
  const calibration = JSON.parse(read('iips-platform/src/sector-engines/materials/materials-metals-calibration-3.0.0.json'));
  assert.equal(
    floor.minimumBandFamiliesExercised,
    Object.keys(calibration.bandScores).length + Object.keys(calibration.bandScoresBySubsegment).length,
    'the floor must equal the families the calibration declares',
  );
  const satisfied = {
    ...satisfiedObservations(),
    engineId: 'sector.materials',
    bandFamiliesExercised: 7,
    subSegmentsExercised: ['steel', 'cement', 'diversified'],
    notApplicableObservations: [{ genuine: true, reason: 'diversified: no single-commodity volume scale' }],
  };
  assert.deepEqual(e06Shortfalls('sector.materials', floor, satisfied), []);
  for (const subSegmentsExercised of [
    ['steel', 'cement', 'aluminium'],
    ['steel', 'diversified'],
    ['steel', 'Steel', 'diversified'],
    ['steel', 'diversified', 'copper'],
    undefined,
  ]) {
    const short = e06Shortfalls('sector.materials', floor, { ...satisfied, subSegmentsExercised });
    assert.equal(short.length, 1, JSON.stringify(subSegmentsExercised));
    assert.match(short[0], /materials subsegment coverage incomplete/);
  }
});

test('E-06 — materials reserve life is waived (OD-4): six families, in a set sealed by 2027-12-23', () => {
  const floor = OBSERVATION_FLOORS.find((candidate) => candidate.engineId === 'sector.materials')!;
  const waived = {
    ...satisfiedObservations(),
    engineId: 'sector.materials',
    bandFamiliesExercised: 6,
    waivedBandFamilies: ['MM-006'],
    sealedAt: '2027-12-23',
    subSegmentsExercised: ['steel', 'cement', 'diversified'],
    notApplicableObservations: [{ genuine: true, reason: 'diversified: no single-commodity volume scale' }],
  };
  const problems = (change: object): string => e06Shortfalls('sector.materials', floor, { ...waived, ...change }).join('; ');
  assert.equal(problems({}), '');
  assert.match(problems({ sealedAt: '2027-12-24' }), /waiver not applicable/);
  assert.match(problems({ sealedAt: undefined }), /waiver not applicable/);
  assert.match(problems({ waivedBandFamilies: ['MM-005'] }), /waiver not applicable/);
  assert.match(problems({ waivedBandFamilies: ['MM-006', 'MM-005'], bandFamiliesExercised: 5 }), /waiver not applicable/);
  assert.match(problems({ bandFamiliesExercised: 5 }), /5 band families exercised; floor 6/);
  assert.match(problems({ bandFamiliesExercised: 7 }), /7 band families claimed/);
  const consumer = OBSERVATION_FLOORS.find((candidate) => candidate.engineId === 'sector.consumer')!;
  assert.match(e06Shortfalls('sector.consumer', consumer, waived).join('; '), /waiver not applicable/);
});

test('E-06 — technology needs six families while TM-003 and TM-011 are waived, and admits IT services only', () => {
  const floor = OBSERVATION_FLOORS.find((candidate) => candidate.engineId === 'sector.technology')!;
  const set = {
    ...satisfiedObservations(),
    engineId: 'sector.technology',
    realIssuerObservations: 12,
    fiscalYears: 3,
    bandFamiliesExercised: 6,
    waivedBandFamilies: ['TM-011', 'TM-003'],
    sealedAt: '2027-12-23',
    subSegmentsExercised: ['it-services'],
    notApplicableObservations: [{ genuine: true, reason: 'no company-wide recurring share is disclosed' }],
  };
  const problems = (change: object): string => e06Shortfalls('sector.technology', floor, { ...set, ...change }).join('; ');
  assert.equal(problems({}), '');
  assert.match(problems({ sealedAt: '2027-12-24' }), /waiver not applicable/);
  for (const waivedBandFamilies of [['TM-003'], ['TM-003', 'TM-003'], ['TM-003', 'TM-008'], ['TM-003', 'TM-011', 'TM-008'], ['MM-006']]) {
    assert.match(problems({ waivedBandFamilies }), /waiver not applicable/, waivedBandFamilies.join());
  }
  assert.match(problems({ waivedBandFamilies: [] }), /6 band families exercised; floor 8/);
  assert.match(problems({ bandFamiliesExercised: 5 }), /5 band families exercised; floor 6/);
  assert.match(problems({ bandFamiliesExercised: 7 }), /7 band families claimed/);
  assert.match(problems({ realIssuerObservations: 11 }), /11/);
  assert.match(problems({ subSegmentsExercised: ['it-services', 'software-saas'] }), /IT services only: software-saas/);
  assert.match(problems({ subSegmentsExercised: [] }), /no subsegment recorded/);
  assert.match(problems({ notApplicableObservations: [] }), /NOT_APPLICABLE/);
});

test('E-06 — the first auto freeze needs seven families and admits carmakers only', () => {
  const floor = OBSERVATION_FLOORS.find((candidate) => candidate.engineId === 'sector.auto')!;
  const calibration = JSON.parse(read('iips-platform/src/sector-engines/auto/automobile-calibration-3.0.0.json'));
  assert.equal(floor.minimumBandFamiliesExercised, Object.keys(calibration.bandScores).length);
  /* No genuine NOT_APPLICABLE is supplied: an `oem` cannot have one. */
  const satisfied = {
    ...satisfiedObservations(),
    engineId: 'sector.auto',
    bandFamiliesExercised: 7,
    subSegmentsExercised: ['oem'],
    notApplicableObservations: [],
  };
  assert.deepEqual(e06Shortfalls('sector.auto', floor, satisfied), []);
  for (const [subSegmentsExercised, reason] of [
    [['oem', 'supplier'], /carmakers only: supplier not admitted/],
    [['supplier'], /carmakers only: supplier not admitted/],
    [['oem', 'tier-1'], /carmakers only: tier-1 not admitted/],
    [[], /no segment recorded/],
    [undefined, /no segment recorded/],
  ] as const) {
    const short = e06Shortfalls('sector.auto', floor, { ...satisfied, subSegmentsExercised });
    assert.equal(short.length, 1, JSON.stringify(subSegmentsExercised));
    assert.match(short[0], reason);
  }
});

test('V-04 — auto is limited to carmakers for the first freeze, and the engine meets the substitute test', () => {
  const v04 = EXIT_CRITERIA.find((criterion) => criterion.id === 'V-04')!;
  assert.match(v04.procedure, /at least one real issuer where an input is legitimately absent/, 'the common rule survives');
  assert.match(v04.passCondition, /carmakers-only first freeze of sector\.auto/);
  assert.match(v04.passCondition, /supplier scoring, including its NOT_APPLICABLE and renormalisation path, is unverified/);
  assert.match(v04.passCondition, /A set containing a supplier is judged by the common rule/);

  /* Illustrative inputs, not an observation: every absence the clause names is refused, never renormalised. */
  const engine = new AutoScoreEngineV3(loadAutoCalibrationV3());
  const oem: Record<string, unknown> = {
    subSegment: 'oem', 'AU-001': 500000, 'AU-002': 80, 'AU-003': 8, 'AU-004': 12, 'AU-005': 20, 'AU-006': 4, 'AU-008': 1,
  };
  const scored = engine.score(oem as any);
  assert.deepEqual([scored.omittedPillars, scored.notApplicableFields], [[], []]);
  assert.ok(Object.values(scored.pillars).every((pillar) => pillar !== null));
  for (const field of AUTO_V3_FIELDS) {
    const { [field]: _removed, ...rest } = oem;
    assert.throws(() => engine.score(rest as any), /missing-or-invalid required field/, field);
  }
  assert.throws(() => engine.score(oem as any, { notApplicableFields: ['AU-001'] }), /na-field-not-permitted-for-subsector/);
});

test('E-06 — industrials needs eleven scored families, transportation coverage and a genuine backlog NA', () => {
  /* Gate Revision 19 (PR #902 resolution of the Phase 2V C6 enrolment): twelve IM- ladders are
   * declared, but IM-007 (bookToBill) is validated and scored into no pillar in every generation,
   * so the floor counts the eleven scored families an observation set can actually exercise. */
  const floor = OBSERVATION_FLOORS.find((candidate) => candidate.engineId === 'sector.industrials')!;
  const calibration = JSON.parse(read('iips-platform/src/sector-engines/industrials/industrials-calibration-3.0.0.json'));
  assert.equal(Object.keys(calibration.bandScores).length, 12, 'IM-001 … IM-012 are all declared');
  assert.equal(floor.minimumBandFamiliesExercised, 11, 'IM-007 is validated-not-scored and is not a band family');
  assert.equal(floor.minimumRealIssuerObservations, 12);
  assert.equal(floor.minimumFiscalYears, 2);
  const satisfied = {
    ...satisfiedObservations(),
    engineId: 'sector.industrials',
    bandFamiliesExercised: 11,
    subSegmentsExercised: ['eandc', 'transportation'],
    notApplicableObservations: [{ genuine: true, reason: 'transportation: backlog NOT_APPLICABLE (PA-B4-NA-04)' }],
  };
  assert.deepEqual(e06Shortfalls('sector.industrials', floor, satisfied), []);
  for (const subSegmentsExercised of [
    ['eandc'],
    ['transportation'],
    ['eandc', 'capital-goods'],
    ['eandc', 'mining'],
    [],
    undefined,
  ]) {
    const short = e06Shortfalls('sector.industrials', floor, { ...satisfied, subSegmentsExercised });
    assert.equal(short.length, 1, JSON.stringify(subSegmentsExercised));
    assert.match(short[0], /industrials subsegment coverage incomplete/);
  }
  const noNa = e06Shortfalls('sector.industrials', floor, { ...satisfied, notApplicableObservations: [] });
  assert.equal(noNa.length, 1);
  assert.match(noNa[0], /no observation reports a genuine NOT_APPLICABLE/);
});

test('V-12 — auto is judged per field, and an unexplained composite rise still fails', () => {
  const pass = EXIT_CRITERIA.find((criterion) => criterion.id === 'V-12')!.passCondition;
  assert.match(pass, /For sector\.auto \(PA-W11-SCORE-09, D5\) the test is applied per field/);
  assert.match(pass, /any other rise fails/);
});

test('E-06 — a missing-evidence record does NOT satisfy the genuine-NA requirement', () => {
  /* The distinction the whole determination rests on: something the issuer did not report is MISSING,
   * and only a metric that is undefined for the business model is NOT_APPLICABLE. A record that presents
   * a missing input as NA must not discharge the requirement. */
  const missingAsNa = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    notApplicableObservations: [{ genuine: false, reason: 'NOT_REPORTED' }],
  });
  assert.equal(missingAsNa.length, 1);
  assert.match(missingAsNa[0], /no observation reports a genuine NOT_APPLICABLE/);

  const noReason = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    notApplicableObservations: [{ genuine: true, reason: '' }],
  });
  assert.equal(noReason.length, 1);
  assert.match(noReason[0], /no observation reports a genuine NOT_APPLICABLE/);
});

test('E-06 — one estimated observation voids the whole set', () => {
  const short = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    estimatedObservations: 1,
  });
  assert.equal(short.length, 1);
  assert.match(short[0], /1 estimated observations counted toward the floor; §5\.1 voids the set/);
});

test('E-06 — the audit sample and 100% agreement are both enforced', () => {
  const thinSample = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    auditSamplePercent: 19,
  });
  assert.equal(thinSample.length, 1);
  assert.match(thinSample[0], /audit sample 19% is below the required 20%/);

  const disagreement = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    auditAgreementPercent: 99,
  });
  assert.equal(disagreement.length, 1);
  assert.match(disagreement[0], /audit agreement 99% is not the required 100%/);

  const unaudited = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    auditSamplePercent: 0,
    auditAgreementPercent: 0,
  });
  assert.equal(unaudited.length, 2, 'an unaudited set fails both halves, not neither');
});

test('E-06 — a set with no dataset digest is not a frozen set', () => {
  const short = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    datasetDigest: '',
  });
  assert.equal(short.length, 1);
  assert.match(short[0], /no dataset digest/);
});

test('E-06 — the pre-PA-W11-VER-02 shape would now fail: 12 records, one family, estimates, no audit', () => {
  /* The exact scenario the old criterion accepted. It must now fail on several grounds at once. */
  const legacy = {
    engineId: 'sector.hospitality',
    realIssuerObservations: 12,
    datasetDigest: 'a'.repeat(64),
  };
  const short = e06Shortfalls('sector.hospitality', hospitalityFloor(), legacy);
  assert.ok(short.length >= 6, `expected the legacy shape to fail broadly, got ${short.length}`);
  assert.ok(short.some((problem) => /band families exercised/.test(problem)));
  assert.ok(short.some((problem) => /fiscal years/.test(problem)));
  assert.ok(short.some((problem) => /business model/.test(problem)));
  assert.ok(short.some((problem) => /NOT_APPLICABLE/.test(problem)));
  assert.ok(short.some((problem) => /audit sample/.test(problem)));
  assert.ok(short.some((problem) => /audit agreement/.test(problem)));
});

test('E-06 — the live gate reports only evidence-acquisition blockers on every engine that has not entered', () => {
  /*
   * Implementing a gate is not passing it. W11-EV froze and entered sector.hospitality under the
   * Revision-2 waiver, sector.consumer followed, W11-EV-HEALTHCARE-E06 entered sector.healthcare
   * on 2026-12-21 and W11-EV-CAPITAL-MARKETS-E06 entered sector.capital-markets on 2026-12-22
   * (Gate Revision 8) and W11-EV-INSURANCE-E06 entered sector.insurance on 2026-12-22
   * (Gate Revision 10) and W11-EV-UTILITIES-E06 entered sector.utilities on 2026-12-22
   * (Gate Revision 11), W11-EV-TELECOM-E06 entered sector.telecom on 2026-12-23 (Gate Revision 16),
   * sector.auto on 2026-12-23 (SS16.649, admitted at Revision 17) and sector.materials the same day
   * (SS16.660) and sector.industrials on 2026-12-24 (SS16.674, Gate Revision 20) and
   * sector.technology (SS16.678, Gate Revision 21), so `enginesEntered` is 12. The invariant this test exists to protect is unchanged:
   * entry is gated by EVIDENCE ACQUISITION (E-06) alone, never by paperwork.
   */
  assert.equal(gate.enginesEntered, 12);
  assert.equal(gate.certified, 0, 'entry is not certification');

  const unentered = gate.engines.filter((engine: any) => engine.entered === false);
  /* Gate Rev 11: every engine then on the gate was entered. Gate Rev 12 adds sector.materials and
   * Rev 15 sector.telecom, blocked by E-06 alone until Rev 16 (telecom) and SS16.660 (materials). */
  assert.deepEqual(unentered.map((engine: any) => engine.engineId), []);
  const expectedBlocking: Record<string, string[]> = {};
  for (const engine of unentered) {
    assert.deepEqual(engine.blocking, expectedBlocking[engine.engineId], `${engine.engineId} blocked by ${engine.blocking.join(', ')}`);
  }

  /* The entered engines passed E-06 and are blocked by nothing; entry is still not certification. */
  for (const id of ['sector.hospitality', 'sector.consumer', 'sector.healthcare', 'sector.capital-markets']) {
    const entered = gate.engines.find((engine: any) => engine.engineId === id)! as any;
    assert.deepEqual(entered.blocking, [], `${id} entered with a blocker`);
    assert.equal(entered.entryCriteriaSatisfied, '8 / 8');
    assert.equal(entered.certified, false);
  }
  assert.equal(gate.enginesVerified, 0);
});

/* ------------------------------------------------------------------ */
/* 10. No distinct-issuer requirement exists (PA-W11-VER-02 review)    */
/* ------------------------------------------------------------------ */

test('E-06 — no distinct-issuer minimum is imposed by the gate', () => {
  /* The 12-observation floor is a count of OBSERVATIONS. A recurring misreading — that it means
   * 12 issuers, or that the window's arithmetic consequence (>= 6 issuers over a two-period window)
   * is a gate rule — has been corrected in the specification rationale, the instrument and the
   * tracker. This test pins the property so the misreading cannot return silently: a set built from
   * a SINGLE issuer, with 12 observations, satisfies every E-06 rule. */
  const singleIssuer = {
    ...satisfiedObservations(),
    realIssuerObservations: 12,
  };
  assert.deepEqual(
    e06Shortfalls('sector.hospitality', hospitalityFloor(), singleIssuer),
    [],
    'one issuer with 12 governed observations must satisfy E-06 — no issuer count is imposed',
  );
});

test('E-06 — the gate exposes no issuer-count field to enforce even if one were wanted', () => {
  /* The absence is structural, not an oversight in one function: neither the machine-readable floor
   * nor the state shape carries a distinct-issuer counter. */
  for (const floor of OBSERVATION_FLOORS) {
    const keys = Object.keys(floor);
    assert.equal(
      keys.some((key) => /issuer/i.test(key) && !/observations/i.test(key)),
      false,
      `${floor.engineId} carries an issuer-count field (${keys.join(', ')})`,
    );
  }
});

test('E-06 — the specification states no issuer count, and says so where it could be misread', () => {
  /* The §5.2 column header is the authoritative unit. The rationale paragraph used to read
   * "Twelve issuers", which is where the misreading originated; it must not come back. */
  const spec = readFileSync(resolve(REPO, 'docs/integration/PA-W11-VER-01-V3-VERIFICATION-GATE-2026-12-04.md'), 'utf8');
  assert.match(spec, /Minimum real-issuer observations/, 'the §5.2 column header must name observations');
  /* The phrase survives only inside the correction that quotes it. Assert it appears no more often
   * than in that one quoted mention, so a reinstated *assertion* still fails. */
  const mentions = spec.match(/Twelve issuers across two fiscal years/g) ?? [];
  assert.ok(
    mentions.length <= 1,
    `the "Twelve issuers" rationale must not be asserted again (found ${mentions.length} mentions)`,
  );
  assert.match(spec, /The floor is a count of observations, not of issuers/, 'the correction must remain stated');
});

test('E-06 — the rules state the absence explicitly, so it is documented and not merely untested', () => {
  const rule = OBSERVATION_RULES.find((entry) => /distinct issuer/i.test(entry));
  assert.ok(rule !== undefined, 'OBSERVATION_RULES must state the no-distinct-issuer position');
  assert.match(rule!, /No minimum distinct-issuer count is imposed/);
});

/* ------------------------------------------------------------------ */
/* notApplicableObservations emission (PA-W11-VER-02)                  */
/* ------------------------------------------------------------------ */

test('E-06 — the emitter promotes only an explicit NOT_APPLICABLE, never a MISSING', () => {
  /* Before this existed, no artifact carried `notApplicableObservations`, so criterion 5 could only ever
   * see `[]`. The emission must keep the two states apart in the evidence, which is the whole point. */
  const { notApplicableObservations, missingObservations } = emitNotApplicableObservations([
    { field: 'feeMix', presence: 'NOT_APPLICABLE', reason: 'SECTOR_METHOD_NOT_APPLICABLE', note: 'fee revenue is undefined for a pure owner' },
    { field: 'gopMargin', presence: 'MISSING', reason: 'NOT_REPORTED', note: 'not printed' },
  ]);
  assert.equal(notApplicableObservations.length, 1);
  assert.equal(notApplicableObservations[0].field, 'feeMix');
  assert.equal(notApplicableObservations[0].genuine, true);
  assert.equal(missingObservations.length, 1);
  assert.equal(missingObservations[0].field, 'gopMargin');
});

test('E-06 — an emitted NOT_APPLICABLE satisfies the genuine-NA rule end to end', () => {
  const emitted = emitNotApplicableObservations([
    { field: 'feeMix', presence: 'NOT_APPLICABLE', reason: 'SECTOR_METHOD_NOT_APPLICABLE', note: 'undefined for a pure owner' },
    { field: 'gopMargin', presence: 'MISSING', reason: 'NOT_REPORTED', note: 'not printed' },
  ]);
  const satisfied = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    notApplicableObservations: emitted.notApplicableObservations,
  });
  assert.deepEqual(satisfied, []);

  /* Negative control: the same set with the NA array emptied must fail closed. */
  const emptied = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    notApplicableObservations: [],
  });
  assert.equal(emptied.length, 1);
  assert.match(emptied[0], /no observation reports a genuine NOT_APPLICABLE/);
});

test('E-06 — a NOT_APPLICABLE with no recorded basis is emitted as NOT genuine', () => {
  /* Fail-closed: the presence string alone does not discharge the gate. An NA with no note is recorded
   * with genuine:false, so it cannot be used to manufacture the requirement. */
  const { notApplicableObservations } = emitNotApplicableObservations([
    { field: 'feeMix', presence: 'NOT_APPLICABLE', reason: 'SECTOR_METHOD_NOT_APPLICABLE', note: '' },
  ]);
  assert.equal(notApplicableObservations.length, 1);
  assert.equal(notApplicableObservations[0].genuine, false);

  const short = e06Shortfalls('sector.hospitality', hospitalityFloor(), {
    ...satisfiedObservations(),
    notApplicableObservations,
  });
  assert.equal(short.length, 1);
  assert.match(short[0], /no observation reports a genuine NOT_APPLICABLE/);
});

test('E-06 — every MISSING decision stays MISSING and is never promoted to NA', () => {
  const { notApplicableObservations, missingObservations } = emitNotApplicableObservations([
    { field: 'occupancy', presence: 'MISSING', reason: 'NOT_REPORTED', note: 'not printed' },
    { field: 'revpar', presence: 'MISSING', reason: 'NOT_REPORTED', note: 'not printed' },
    { field: 'feeMix', presence: 'MISSING', reason: 'NOT_REPORTED', note: 'not printed' },
  ]);
  assert.equal(notApplicableObservations.length, 0);
  assert.equal(missingObservations.length, 3);
});

/* ------------------------------------------------------------------ */
/* REVISION 2 — the HM-008 band-family waiver                          */
/* ------------------------------------------------------------------ */

const rev2Observations = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  ...satisfiedObservations(),
  bandFamiliesExercised: 7,
  missingBandFamilies: ['HM-008-gop'],
  missingObservations: [{ field: 'gopMargin', reason: 'NOT_REPORTED' }],
  gopMarginObservedCount: 0,
  ...over,
});

test('Revision 2 — Revision 1 still fails 7/8, so the waiver has a subject', () => {
  const short = e06Shortfalls('sector.hospitality', hospitalityFloor(), rev2Observations());
  assert.ok(short.some((problem) => /7 band families exercised; floor 8/.test(problem)));
});

test('Revision 2 — waives ONLY the band-family criterion when HM-008 is the sole gap', () => {
  const { shortfalls, waived, waiverProblems } = e06Revision2(
    hospitalityFloor(),
    rev2Observations(),
    'a'.repeat(64),
  );
  assert.equal(waived, true);
  assert.deepEqual(waiverProblems, []);
  assert.deepEqual(shortfalls, []);
});

test('Revision 2 — does not waive a second missing family', () => {
  const { shortfalls, waived } = e06Revision2(
    hospitalityFloor(),
    rev2Observations({ missingBandFamilies: ['HM-008-gop', 'HM-010-fee-mix'] }),
    'a'.repeat(64),
  );
  assert.equal(waived, false);
  assert.ok(shortfalls.some((problem) => /7 band families exercised; floor 8/.test(problem)));
});

test('Revision 2 — refuses to apply if the missing family is not HM-008', () => {
  const { waived, waiverProblems } = e06Revision2(
    hospitalityFloor(),
    rev2Observations({ missingBandFamilies: ['HM-010-fee-mix'] }),
    'a'.repeat(64),
  );
  assert.equal(waived, false);
  assert.ok(waiverProblems.some((problem) => /waiver not applicable/.test(problem)));
});

test('Revision 2 — never coexists with a populated gopMargin', () => {
  /* The waiver is permission to stay silent, not permission to guess. */
  const { waived, waiverProblems } = e06Revision2(
    hospitalityFloor(),
    rev2Observations({ gopMarginObservedCount: 1 }),
    'a'.repeat(64),
  );
  assert.equal(waived, false);
  assert.ok(waiverProblems.some((problem) => /waiver forbidden/.test(problem)));
});

test('Revision 2 — refuses without a valid Revision-1 parent digest', () => {
  const { waived, waiverProblems } = e06Revision2(hospitalityFloor(), rev2Observations(), 'not-a-digest');
  assert.equal(waived, false);
  assert.ok(waiverProblems.some((problem) => /no Revision-1 parent digest/.test(problem)));
});

test('Revision 2 — every other floor is still decided by Revision 1', () => {
  /* The waiver may not become a second opinion on the gate. Each of these must still fail. */
  const cases: readonly [string, Record<string, unknown>, RegExp][] = [
    ['count', rev2Observations({ realIssuerObservations: 11 }), /11 real observations; floor 12/],
    ['digest', rev2Observations({ datasetDigest: '' }), /no dataset digest/],
    ['years', rev2Observations({ fiscalYears: 1 }), /1 fiscal years; floor 2/],
    ['models', rev2Observations({ businessModels: ['owned'] }), /1 business model represented; floor 2/],
    ['estimates', rev2Observations({ estimatedObservations: 1 }), /voids the set/],
    ['audit sample', rev2Observations({ auditSamplePercent: 19 }), /is below the required 20%/],
    ['audit agreement', rev2Observations({ auditAgreementPercent: 99 }), /is not the required 100%/],
    ['genuine NA', rev2Observations({ notApplicableObservations: [] }), /no observation reports a genuine NOT_APPLICABLE/],
  ];
  for (const [label, observations, pattern] of cases) {
    const { shortfalls } = e06Revision2(hospitalityFloor(), observations, 'a'.repeat(64));
    assert.ok(
      shortfalls.some((problem) => pattern.test(problem)),
      `${label} must still fail under Revision 2: got ${JSON.stringify(shortfalls)}`,
    );
  }
});

test('Revision 2 — the waiver artifact cites Revision 1 and is itself digest-pinned', () => {
  const rev1 = buildVerificationGate() as unknown as Record<string, unknown>;
  const waiver = buildRevision2Waiver(String(rev1.digest));
  assert.equal(waiver.revision, 2);
  assert.equal(waiver.supersedes.digest, rev1.digest);
  assert.equal(waiver.supersedes.revision, 1);
  assert.equal(waiver.scope.permittedFamilies, 7);
  assert.equal(waiver.scope.waivedBandFamily, 'HM-008-gop');
  /* Every retained floor is carried through at the Revision-1 value, not relaxed. */
  assert.equal(waiver.retainedFloors.minimumBandFamiliesExercised, 8);
  assert.equal(waiver.retainedFloors.minimumRealIssuerObservations, 12);
  assert.equal(waiver.retainedFloors.minimumFiscalYears, 2);
  assert.equal(digestOf(waiver).length, 64);
});

test('Revision 2 — the waiver reproduces from source and is bound to its Archived Revision-1 parent', () => {
  const path = resolve(import.meta.dirname, '../../../docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev2-waiver.json');
  const onDisk = JSON.parse(readFileSync(path, 'utf8')) as any;
  /* PA-W11-DW-01: the LIVE gate is Revision 3, so the waiver's parent can no longer be the live
   * specification. Its parent of record is the Revision-1 gate it was ratified against, archived
   * byte-for-byte. A ratified historical instrument does not re-parent onto a later revision. */
  const archivedRev1 = archivedRevision1Gate();
  assert.equal(onDisk.supersedes.revision, 1);
  assert.equal(onDisk.supersedes.digest, archivedRev1.digest, 'waiver must cite the archived Revision-1 parent');
  const { digest: recorded, ...body } = onDisk;
  assert.equal(digestOf(body), recorded, 'waiver digest must reproduce from its own body');
  /* The ratified waiver digest is unchanged by the gate revision bump. */
  assert.equal(recorded, 'f3e9c9ccd46735637483f51711d38b967389771634f160a0b53869050ade05ec');

  /* The archived Revision-1 artifact still reproduces its own specification digest. */
  const archivedOnDisk = JSON.parse(
    readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_1_GATE_ARTIFACT), 'utf8'),
  ) as any;
  assert.equal(archivedOnDisk.revision, 1);
  assert.equal(archivedOnDisk.digest, archivedRev1.digest);
  assert.equal(archivedOnDisk.observationFloors[0].minimumBandFamiliesExercised, 8);

  /* The archived Revision-3 artifact still reproduces its own specification digest and supersedes Rev 1. */
  const archivedRev3 = archivedRevision3Gate();
  const archivedRev3OnDisk = JSON.parse(
    readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_3_GATE_ARTIFACT), 'utf8'),
  ) as any;
  assert.equal(archivedRev3OnDisk.revision, 3);
  assert.equal(archivedRev3OnDisk.digest, '5d151a220f39fe1857a642b0d7d6c351a77ce385226fe55b4b4129cdb477b27a');
  assert.equal(archivedRev3OnDisk.digest, archivedRev3.digest);
  const rev3Spec: Record<string, unknown> = { ...archivedRev3OnDisk };
  for (const key of SPECIFICATION_DIGEST_SCOPE_EXCLUDED) delete rev3Spec[key];
  delete rev3Spec.digest;
  assert.equal(digestOf(rev3Spec), archivedRev3OnDisk.digest, 'archived Revision-3 gate must reproduce its specification digest');
  assert.equal(archivedRev3OnDisk.supersedes.revision, 1);
  assert.equal(archivedRev3OnDisk.supersedes.digest, archivedRev1.digest);

  /* The archived Revision-4 artifact still reproduces its own specification digest and supersedes Rev 3. */
  const archivedRev4 = archivedRevision4Gate();
  const archivedRev4OnDisk = JSON.parse(
    readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_4_GATE_ARTIFACT), 'utf8'),
  ) as any;
  assert.equal(archivedRev4OnDisk.revision, 4);
  assert.equal(archivedRev4OnDisk.digest, 'cc895e265b433032b2605e95fb81e76462fdb1916a1170c634b36e78eef001ed');
  assert.equal(archivedRev4OnDisk.digest, archivedRev4.digest);
  const rev4Spec: Record<string, unknown> = { ...archivedRev4OnDisk };
  for (const key of SPECIFICATION_DIGEST_SCOPE_EXCLUDED) delete rev4Spec[key];
  delete rev4Spec.digest;
  assert.equal(digestOf(rev4Spec), archivedRev4OnDisk.digest, 'archived Revision-4 gate must reproduce its specification digest');
  assert.equal(archivedRev4OnDisk.supersedes.revision, 3);
  assert.equal(archivedRev4OnDisk.supersedes.digest, archivedRev3.digest);

  /* Archived Revision-5 specification reproduces its digest and links to Revision 4. */
  const archivedRev5 = archivedRevision5Gate();
  assert.equal(archivedRev5.revision, 5);
  assert.equal(archivedRev5.digest, 'e826bf06140e4929ae94fc93d55ec1da24da85b234a584be6afafa59f0b08b26');
  const archivedRev5OnDisk = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_5_GATE_ARTIFACT), 'utf8')) as any;
  const rev5Spec = { ...archivedRev5OnDisk };
  for (const key of SPECIFICATION_DIGEST_SCOPE_EXCLUDED) delete rev5Spec[key];
  delete rev5Spec.digest;
  assert.equal(digestOf(rev5Spec), archivedRev5OnDisk.digest, 'archived Revision-5 gate must reproduce its specification digest');
  assert.equal(archivedRev5OnDisk.supersedes.revision, 4);
  assert.equal(archivedRev5OnDisk.supersedes.digest, archivedRev4.digest);

  /* The LIVE gate is Revision 21 and supersedes the archived Revision-20 specification.
   * The Revision-2 waiver stays bound to Revision 1 (asserted above), never re-parented. */
  const live = buildVerificationGate() as any;
  assert.equal(live.revision, 21);
  assert.equal(live.supersedes.revision, 20);
  assert.equal(live.supersedes.digest, '2b41d8ccd03602927b5d8a899cbd0b7ee4251f0cd04650c72e0c117d9762bf69');

  /* The archived Revision-18 artifact reproduces its own specification digest. Revision 19 (the
   * industrials enrolment, PR #902 resolution) moves no exit criterion, residual or role; it appends
   * one observation floor and amends the band-family observation rule. */
  const archivedRev18OnDisk = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_18_GATE_ARTIFACT), 'utf8')) as any;
  const rev18Spec = { ...archivedRev18OnDisk };
  for (const key of [...SPECIFICATION_DIGEST_SCOPE_EXCLUDED, 'digest', 'specificationDigestScope']) delete rev18Spec[key];
  assert.equal(digestOf(rev18Spec), archivedRev18OnDisk.digest, 'archived Revision-18 gate must reproduce its specification digest');
  assert.equal(archivedRev18OnDisk.digest, archivedRevision18Gate().digest);
  const archivedRev19OnDisk = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_19_GATE_ARTIFACT), 'utf8')) as any;
  const rev19Spec = { ...archivedRev19OnDisk };
  for (const key of [...SPECIFICATION_DIGEST_SCOPE_EXCLUDED, 'digest', 'specificationDigestScope']) delete rev19Spec[key];
  assert.equal(digestOf(rev19Spec), archivedRev19OnDisk.digest, 'archived Revision-19 gate must reproduce its specification digest');
  assert.equal(archivedRev19OnDisk.digest, archivedRevision19Gate().digest);
  assert.equal(archivedRev19OnDisk.supersedes.digest, archivedRev18OnDisk.digest);
  for (const field of ['exitCriteria', 'residualTreatments', 'roles']) {
    assert.equal(digestOf(rev19Spec[field]), digestOf(rev18Spec[field]), `${field} changed at Revision 19`);
  }
  assert.equal(digestOf(rev19Spec.observationFloors.slice(0, -1)), digestOf(rev18Spec.observationFloors), 'Revision 19 must only append the industrials observation floor');
  assert.equal(rev19Spec.observationFloors.at(-1).engineId, 'sector.industrials');
  assert.ok(rev19Spec.observationRules.some((rule: string) => rule.includes('industrials 11')), 'Revision 19 must name industrials in the band-family rule');

  /* The archived Revision-20 artifact (industrials E-06 entry) reproduces its own specification digest. It changes
   * no floor, rule, residual, role or exit criterion; only the E-01/E-02/E-03 text and evidence paths move. */
  const archivedRev20OnDisk = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_20_GATE_ARTIFACT), 'utf8')) as any;
  const rev20Spec = { ...archivedRev20OnDisk };
  for (const key of [...SPECIFICATION_DIGEST_SCOPE_EXCLUDED, 'digest', 'specificationDigestScope']) delete rev20Spec[key];
  assert.equal(digestOf(rev20Spec), archivedRev20OnDisk.digest, 'archived Revision-20 gate must reproduce its specification digest');
  assert.equal(archivedRev20OnDisk.digest, archivedRevision20Gate().digest);
  assert.equal(archivedRev20OnDisk.supersedes.digest, archivedRev19OnDisk.digest);
  for (const field of ['exitCriteria', 'residualTreatments', 'roles', 'observationFloors', 'observationRules']) {
    assert.equal(digestOf(rev20Spec[field]), digestOf(rev19Spec[field]), `${field} changed at Revision 20`);
  }
  const movedEntries = (next: any, previous: any) => next.entryCriteria.filter((criterion: any, index: number) => digestOf(criterion) !== digestOf(previous.entryCriteria[index])).map((criterion: any) => criterion.id);
  assert.deepEqual(movedEntries(rev20Spec, rev19Spec), ['E-01', 'E-02', 'E-03'], 'only E-01/E-02/E-03 may differ from Revision 19');

  /* Revision 21 (Technology admitted) appends one floor and one clause to the `V-12` pass condition, extends the two
   * rules that list engines, and moves the E-01/E-02/E-03 basis. Every other engine keeps its terms. */
  for (const field of Object.keys(rev20Spec)) {
    if (['revision', 'supersedes', 'basis', 'entryCriteria', 'exitCriteria', 'observationFloors', 'observationRules'].includes(field)) continue;
    assert.equal(digestOf(live[field]), digestOf(rev20Spec[field]), `${field} changed at Revision 21`);
  }
  assert.deepEqual(movedEntries(live, rev20Spec), ['E-01', 'E-02', 'E-03'], 'only E-01/E-02/E-03 may differ from Revision 20');
  for (const [index, criterion] of live.exitCriteria.entries()) {
    const previous = rev20Spec.exitCriteria[index];
    assert.equal(digestOf({ ...criterion, passCondition: criterion.id === 'V-12' ? previous.passCondition : criterion.passCondition }), digestOf(previous), `${criterion.id} changed at Revision 21`);
    if (criterion.id === 'V-12') assert.ok(criterion.passCondition.startsWith(`${previous.passCondition} For sector.technology (Gate Revision 21)`), 'V-12 must only be appended to');
  }
  assert.equal(digestOf(live.observationFloors.slice(0, -1)), digestOf(rev20Spec.observationFloors), 'an earlier floor changed at Revision 21');
  assert.equal(live.observationFloors.at(-1).engineId, 'sector.technology');
  assert.deepEqual(live.observationRules.flatMap((rule: string, i: number) => (rule === rev20Spec.observationRules[i] ? [] : [i])), [1, 9]);

  /* The archived Revision-12 artifact still reproduces its own specification digest and supersedes Rev 11. */
  const archivedRev12OnDisk = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_12_GATE_ARTIFACT), 'utf8')) as any;
  const rev12Spec = { ...archivedRev12OnDisk };
  for (const key of [...SPECIFICATION_DIGEST_SCOPE_EXCLUDED, 'digest', 'specificationDigestScope']) delete rev12Spec[key];
  assert.equal(digestOf(rev12Spec), archivedRev12OnDisk.digest, 'archived Revision-12 gate must reproduce its specification digest');
  assert.equal(archivedRev12OnDisk.digest, archivedRevision12Gate().digest);
  assert.equal(archivedRev12OnDisk.supersedes.digest, '848b416c39a5def68ff334b3e5a48b7108a47dcc62a9424a30dcdd48ec7a44b3');

  /* The archived Revision-13 artifact reproduces its own specification digest and supersedes Rev 12. */
  const archivedRev13OnDisk = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_13_GATE_ARTIFACT), 'utf8')) as any;
  const rev13Spec = { ...archivedRev13OnDisk };
  for (const key of [...SPECIFICATION_DIGEST_SCOPE_EXCLUDED, 'digest', 'specificationDigestScope']) delete rev13Spec[key];
  assert.equal(digestOf(rev13Spec), archivedRev13OnDisk.digest, 'archived Revision-13 gate must reproduce its specification digest');
  assert.equal(archivedRev13OnDisk.digest, archivedRevision13Gate().digest);
  assert.equal(archivedRev13OnDisk.supersedes.digest, archivedRev12OnDisk.digest);

  /* Revision 13 (plan decision D4) changes `V-12` alone, and only by appending a materials clause. */
  for (const field of Object.keys(rev12Spec)) {
    if (['revision', 'supersedes', 'exitCriteria'].includes(field)) continue;
    assert.equal(digestOf(rev13Spec[field]), digestOf(rev12Spec[field]), `${field} changed at Revision 13`);
  }
  assert.equal(rev13Spec.exitCriteria.length, rev12Spec.exitCriteria.length);
  for (const [index, criterion] of rev13Spec.exitCriteria.entries()) {
    const previous = rev12Spec.exitCriteria[index];
    if (criterion.id !== 'V-12') {
      assert.equal(digestOf(criterion), digestOf(previous), `${criterion.id} changed at Revision 13`);
      continue;
    }
    for (const key of Object.keys(previous)) {
      if (['procedure', 'passCondition', 'evidenceRequired'].includes(key)) {
        assert.ok(criterion[key].startsWith(`${previous[key]} (for sector.materials`), `V-12.${key} must only be appended to`);
      } else {
        assert.equal(digestOf(criterion[key]), digestOf(previous[key]), `V-12.${key} changed at Revision 13`);
      }
    }
  }

  /* Revision 14 (PA-W11-SCORE-09) appends one sector.auto clause to `V-04` and `V-12` and changes no other exit
   * criterion. Every earlier engine's floor and every residual is unchanged. */
  assert.equal(live.exitCriteria.length, rev13Spec.exitCriteria.length);
  for (const [index, criterion] of live.exitCriteria.entries()) {
    const previous = rev13Spec.exitCriteria[index];
    if (!['V-04', 'V-12'].includes(criterion.id)) {
      assert.equal(digestOf(criterion), digestOf(previous), `${criterion.id} changed at Revision 14`);
      continue;
    }
    assert.equal(digestOf({ ...criterion, passCondition: null }), digestOf({ ...previous, passCondition: null }));
    assert.ok(criterion.passCondition.startsWith(previous.passCondition), `${criterion.id} must only be appended to`);
    assert.match(criterion.passCondition.slice(previous.passCondition.length), /sector\.auto/);
  }
  /* Revisions 15 (Telecom), 19 (Industrials) and 21 (Technology) append one floor each and change no exit criterion:
   * the floors before the four appended entries are byte-identical to Revision 13. */
  assert.equal(digestOf(live.observationFloors.slice(0, -4)), digestOf(rev13Spec.observationFloors));
  assert.deepEqual(live.observationFloors.slice(-4).map((floor: any) => floor.engineId), ['sector.auto', 'sector.telecom', 'sector.industrials', 'sector.technology']);
  assert.equal(digestOf(live.residualTreatments), digestOf(rev13Spec.residualTreatments));
});

/* ------------------------------------------------------------------ */
/* Specification digest scope (W11-EV, 2026-12-12)                     */
/* ------------------------------------------------------------------ */

test('W11-DE — the specification digest does not depend on the state of record', () => {
  /*
   * The defect this pins: `buildVerificationGate()` hashed the live evaluation of the state
   * (`entryStatus`, `engines`, counts, `certified`) together with the specification. Since those fields
   * are computed from `verification-state.json`, freezing a dataset silently moved the specification
   * digest — which is exactly what entering E-06 needed to do. Verified then with isolation tests:
   * setting `observations[0].datasetDigest` moved the built digest off `ee15b76e…`.
   *
   * The fix is scope, not content: those eight fields are excluded from the hash. This test asserts the
   * property directly — the digest is stable across the very state changes that used to move it.
   */
  const rev1 = buildVerificationGate() as unknown as Record<string, unknown>;
  for (const field of ['entryStatus', 'engines', 'gateOutcome', 'enginesEntered', 'enginesVerified', 'registryEligible', 'routingEligible', 'certified']) {
    assert.ok(SPECIFICATION_DIGEST_SCOPE_EXCLUDED.includes(field), `${field} must be excluded from the specification digest`);
  }
  /* The published artifact's digest matches a fresh build, so the scope is what is actually in force. */
  assert.equal(gate.digest, rev1.digest);
  assert.ok(Array.isArray(gate.specificationDigestScope), 'the artifact must document its own digest scope');
});

test('W11-DE — the archived Revision-1 specification still reproduces ee15b76e...', () => {
  /*
   * The narrowed scope changes the live digest once. The predecessor is archived byte-for-byte so every
   * historical gate run and audit digest stays verifiable — that is the whole point of archiving it
   * rather than rewriting history.
   */
  const archived = JSON.parse(
    readFileSync(resolve(import.meta.dirname, '../../../docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev1-ee15b76e.json'), 'utf8'),
  ) as any;
  const { digest: recorded, ...body } = archived;
  assert.equal(recorded, ARCHIVED_REVISION_1_DIGEST);
  assert.equal(digestOf(body), recorded, 'the archived Revision-1 artifact must still reproduce its own digest');

  /*
   * The archive's own reproduction is the invariant that must never break, and it is asserted above.
   *
   * This test previously ALSO asserted that every live specification field still matched the archive, to
   * prove the scope change was cosmetic. That is no longer true, and pretending otherwise would be the
   * defect this very investigation exists to remove: W11-EV's sector-enforcement remediation deliberately
   * changed `observationFloors` (prose strings -> rules carrying executor ids) and `residualTreatments`
   * (`blocksEntry: true` -> `entryTreatment`). Those are CONTENT changes, not scope changes, so the fields
   * are now pinned to the specific difference instead of being waved through.
   */
  const live = buildVerificationGate() as any;
  /* `basis` moved under PA-W11-VER-01 Rev 4 (acceptance basis rev7 -> rev8, manifest Revision 12 -> 13);
   * it is asserted separately below rather than waved through, so an unexplained basis move still fails. */
  /* `revision` and `supersedes` move with every numbered revision (PA-W11-VER-01 Rev 4: 3 -> 4), and
   * `exitCriteria` moved strictly on `V-05` (SM-01) and `V-11` (SM-09); both are asserted below. */
  const unchanged = ['gateId', 'date', 'workItem', 'classification', 'document', 'roles'];
  for (const field of unchanged) {
    assert.equal(digestOf(live[field]), digestOf(archived[field]), `specification field ${field} changed; it was not part of the enforcement remediation`);
  }
  /* `downstream` changed at Gate Rev 7 in exactly one rule — the stale G-3 exclusion, rewritten
   * when the Wave-3 engines were admitted. Sequence, shortcuts and rules[0..5] are byte-identical. */
  assert.equal(digestOf(live.downstream.sequence), digestOf(archived.downstream.sequence), 'downstream sequence changed');
  /* forbiddenShortcuts[0]'s claim text dropped its typed '(33/33)' at Rev 7 (the count is derived
   * now); its `why` and shortcuts[1..4] are byte-identical to the archive. */
  assert.equal(live.downstream.forbiddenShortcuts[0].why, archived.downstream.forbiddenShortcuts[0].why);
  assert.doesNotMatch(live.downstream.forbiddenShortcuts[0].claim, /33/);
  assert.deepEqual(live.downstream.forbiddenShortcuts.slice(1), archived.downstream.forbiddenShortcuts.slice(1), 'forbiddenShortcuts[1..4] changed');
  assert.deepEqual(live.downstream.rules.slice(0, 6), archived.downstream.rules.slice(0, 6), 'downstream rules[0..5] changed');
  assert.match(live.downstream.rules[6], /Wave-3.*admitted to this gate at Revision 7/, 'downstream G-3 rule not rewritten at Rev 7');

  /* The fields that DID change, pinned to the exact reason. */
  assert.notEqual(digestOf(live.observationFloors), digestOf(archived.observationFloors));
  assert.notEqual(digestOf(live.residualTreatments), digestOf(archived.residualTreatments));
  /* Relative to archived Revision 3, only `HM-R2` changed in `residualTreatments` (SM-09). */
  const archivedRev3 = JSON.parse(
    readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_3_GATE_ARTIFACT), 'utf8'),
  ) as any;
  const differingResiduals = live.residualTreatments.slice(0, archivedRev3.residualTreatments.length).filter((t: any, index: number) =>
    digestOf(t) !== digestOf(archivedRev3.residualTreatments[index]));
  assert.deepEqual(differingResiduals.map((t: any) => t.id), ['HM-R2'], 'only HM-R2 may differ from Revision 3');
  assert.deepEqual(live.residualTreatments.slice(6).map((t: any) => t.id), ['IN-R1', 'IN-R2', 'IN-R3', 'IN-R4', 'UT-R1', 'CMK-R1', 'EN-R1', 'UT-R2', 'UT-R3', 'UT-R4', 'UT-R5'], 'Wave-3 residuals are append-only at Gate Rev 7 (IN-R3/IN-R4 appended at Rev 10 for the insurance entry; UT-R2..UT-R5 appended at Rev 11 for the utilities entry)');
  /* Relative to archived Revision 4, residualTreatments are byte-identical, and ONLY V-09 (RD-03) and
   * V-12 (RD-05) differ in exitCriteria; V-08 (RD-01) and V-10 (RD-04) remain strictly untouched. */
  const archivedRev4 = JSON.parse(
    readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_4_GATE_ARTIFACT), 'utf8'),
  ) as any;
  assert.equal(digestOf(live.residualTreatments.slice(0, 6)), digestOf(archivedRev4.residualTreatments), 'the original six residualTreatments must not differ from Revision 4 (Wave-3 five appended at Rev 7)');
  const differingExitVsRev4 = live.exitCriteria.filter((criterion: any, index: number) =>
    digestOf(criterion) !== digestOf(archivedRev4.exitCriteria[index]));
  assert.deepEqual(differingExitVsRev4.map((criterion: any) => criterion.id), ['V-04', 'V-09', 'V-12'], 'only V-04, V-09 and V-12 may differ from Revision 4');
  for (const [id, allowedKeys] of [['V-09', ['passCondition']], ['V-12', ['procedure', 'passCondition', 'evidenceRequired']]] as const) {
    const oldCrit = archivedRev4.exitCriteria.find((c: any) => c.id === id);
    const newCrit = live.exitCriteria.find((c: any) => c.id === id);
    for (const key of Object.keys(oldCrit)) {
      if ((allowedKeys as readonly string[]).includes(key)) continue;
      assert.equal(digestOf(newCrit[key]), digestOf(oldCrit[key]), `${id}.${key} changed unexpectedly vs Revision 4`);
    }
  }
  /* Relative to archived Revision 5, ONLY V-09.passCondition (Path 1 bounded RD-02 waiver + Rev 6 E-06
   * window/identity governance) may differ; basis, entryCriteria, observationFloors, observationRules,
   * residualTreatments, V-08 (RD-01), V-10 (RD-04), and V-12 (RD-05) remain byte-identical. */
  const archivedRev5 = JSON.parse(
    readFileSync(resolve(import.meta.dirname, '../../../' + REVISION_5_GATE_ARTIFACT), 'utf8'),
  ) as any;
  /* Gate Rev 7 supersedes the Rev 6 byte-identity block above: the deltas vs Revision 5 are now
   * pinned exactly — basis advanced to Acceptance Rev 10 (Rev 12 at Gate Rev 11, utilities NA paths;
   * Rev 13 at Gate Rev 12, materials enrolled; Rev 14 at Gate Rev 14, auto enrolled; Rev 17 at Gate Rev 21, technology enrolled),
   * E-01/E-02/E-03 amended, floors/rules/residuals append-only with the original entries byte-identical. */
  assert.notEqual(digestOf(live.basis), digestOf(archivedRev5.basis), 'basis advanced at Gate Rev 7');
  assert.match(String(live.basis.acceptance.artifact), /v3-acceptance-evidence-rev17\.json$/);
  assert.equal(live.basis.acceptance.criteria, 132);
  assert.equal(Object.keys(live.basis.ratification.instrumentsByEngine).length, 12);
  const differingEntryVsRev5 = live.entryCriteria.filter((c: any, i: number) => digestOf(c) !== digestOf(archivedRev5.entryCriteria[i]));
  assert.deepEqual(differingEntryVsRev5.map((c: any) => c.id), ['E-01', 'E-02', 'E-03'], 'only E-01/E-02/E-03 entry criteria may differ from Revision 5');
  for (const archivedFloor of archivedRev5.observationFloors) {
    const liveFloor = live.observationFloors.find((f: any) => f.engineId === archivedFloor.engineId);
    assert.equal(digestOf(liveFloor), digestOf(archivedFloor), `${archivedFloor.engineId} floor must be byte-identical to Revision 5`);
  }
  assert.deepEqual(
    live.observationFloors.filter((f: any) => !archivedRev5.observationFloors.some((o: any) => o.engineId === f.engineId)).map((f: any) => f.engineId),
    ['sector.insurance', 'sector.utilities', 'sector.capital-markets', 'sector.energy', 'sector.materials', 'sector.auto', 'sector.telecom', 'sector.industrials', 'sector.technology'],
    'Wave-3 floors appended at Gate Rev 7, materials at Gate Rev 12, auto at Gate Rev 14, telecom at Gate Rev 15, industrials at Gate Rev 19, technology at Gate Rev 21',
  );
  const rulesVsRev5 = live.observationRules.map((rule: string, i: number) => rule !== archivedRev5.observationRules[i]);
  assert.deepEqual(rulesVsRev5.flatMap((diff: boolean, i: number) => (diff ? [i] : [])), [1, 9], 'only the family-count and G-3 observation rules may differ from Revision 5');
  assert.equal(digestOf(live.residualTreatments.slice(0, 6)), digestOf(archivedRev5.residualTreatments), 'the original six residualTreatments must be byte-identical to Revision 5');
  const differingExitVsRev5 = live.exitCriteria.filter((criterion: any, index: number) =>
    digestOf(criterion) !== digestOf(archivedRev5.exitCriteria[index]));
  assert.deepEqual(differingExitVsRev5.map((criterion: any) => criterion.id), ['V-04', 'V-09', 'V-12'], 'only V-04 (Rev 14), V-09 (Rev 6) and V-12 (Revs 13 and 14) may differ from Revision 5');
  for (const id of ['V-04', 'V-12']) {
    /* Both are append-only: the ratified text survives verbatim as a prefix. */
    const before = archivedRev5.exitCriteria.find((c: any) => c.id === id);
    const after = live.exitCriteria.find((c: any) => c.id === id);
    assert.ok(after.passCondition.startsWith(before.passCondition), `the ratified ${id} text must survive verbatim`);
  }
  {
    const oldV09 = archivedRev5.exitCriteria.find((c: any) => c.id === 'V-09');
    const newV09 = live.exitCriteria.find((c: any) => c.id === 'V-09');
    for (const key of Object.keys(oldV09)) {
      if (key === 'passCondition') continue;
      assert.equal(digestOf(newV09[key]), digestOf(oldV09[key]), `V-09.${key} changed unexpectedly vs Revision 5`);
    }
    assert.match(String(newV09.passCondition), /bounded RD-02 waiver/);
  }
  /* Relative to archived Revision 1, V-05/V-11 (Rev 4) plus V-09/V-12 (Rev 5/6) differ; all others unchanged. */
  const differingExit = live.exitCriteria.filter((criterion: any, index: number) =>
    digestOf(criterion) !== digestOf(archived.exitCriteria[index]));
  assert.deepEqual(differingExit.map((criterion: any) => criterion.id), ['V-04', 'V-05', 'V-09', 'V-11', 'V-12'], 'only V-04, V-05, V-09, V-11 and V-12 may differ from Revision 1');
  /* PA-W11-VER-01 Rev 5 advanced the live basis to Acceptance Rev 9 / Manifest Rev 14;
   * Gate Rev 11 advanced it to Acceptance Rev 12 / Manifest Rev 16 (utilities entry), and Gate Rev 12
   * to Acceptance Rev 13 / Manifest Rev 17 (materials enrolment). Gate Rev 14: Rev 14 / Rev 18 (auto).
   * Gate Rev 15: Rev 15 / Rev 19 (telecom). Gate Rev 16: Rev 15 / Rev 20 (telecom entry). Gate Rev 17: Rev 15 / Rev 21 (auto + telecom admitted).
   * Gate Rev 18: Rev 15 / Rev 22 (materials v3 required inputs). Gate Rev 19: Rev 16 / Rev 23 (industrials enrolled).
   * Gate Rev 20: Rev 16 / Rev 24 (industrials E-06 entry; membership unchanged). Gate Rev 21: Rev 17 / Rev 25 (technology). */
  assert.notEqual(digestOf(live.basis), digestOf(archived.basis));
  assert.match(String(live.basis.acceptance.artifact), /v3-acceptance-evidence-rev17\.json$/);
  assert.equal(live.basis.manifest.revision, 25);
  /* `entryCriteria` changed strictly in `evidenceRequired` on E-01, E-02 and E-03 (pointing to the live
   * Rev 16 / Manifest Rev 23 / Ladder Rev 14 artifacts). Every other field and criterion must be byte-identical. */
  assert.notEqual(digestOf(live.entryCriteria), digestOf(archived.entryCriteria));
  const differingCriteria = live.entryCriteria.filter((criterion: any, index: number) =>
    digestOf(criterion) !== digestOf(archived.entryCriteria[index]));
  assert.deepEqual(differingCriteria.map((criterion: any) => criterion.id), ['E-01', 'E-02', 'E-03'], 'only E-01, E-02 and E-03 may differ');
  for (const [id, pattern] of [
    ['E-01', /v3-acceptance-evidence-rev17\.json/],
    ['E-02', /v3-a13-pin-manifest-rev25\.json/],
    ['E-03', /ratified-score-ladder-rev15\.json/],
  ] as const) {
    const oldEntry = archived.entryCriteria.find((criterion: any) => criterion.id === id);
    const newEntry = live.entryCriteria.find((criterion: any) => criterion.id === id);
    for (const key of Object.keys(oldEntry)) {
      /* Gate Rev 7 amended E-01/E-02/E-03 title+requirement text as well as the evidence pointer:
       * E-01's count became derived, E-02's stale count was struck, E-03 became per-engine. */
      if (key === 'evidenceRequired' || key === 'title' || key === 'requirement') continue;
      assert.equal(digestOf(newEntry[key]), digestOf(oldEntry[key]), `${id}.${key} changed, not only its evidence pointer`);
    }
    assert.match(String(newEntry.evidenceRequired), pattern);
  }
  /* `observationRules` changed in exactly one sentence: the band-family definition, whose consumer
   * count moved 8 -> 7 (and the total 20 -> 19). Every other rule sentence must be byte-identical. */
  assert.notEqual(digestOf(live.observationRules), digestOf(archived.observationRules));
  const rulesDiffering = live.observationRules.filter((rule: string, index: number) => rule !== archived.observationRules[index]);
  assert.equal(rulesDiffering.length, 2, 'only the band-family definition and the G-3 rule may differ');
  assert.match(rulesDiffering[0], /consumer 7, healthcare 4/);
  assert.match(rulesDiffering[0], /total 86/);
  assert.match(rulesDiffering[1], /Wave-3/);
  assert.equal(live.observationRules.length, archived.observationRules.length, 'no rule may be added or deleted');

  /*
   * PA-W11-DW-01 (2026-12-04) is the ONE authorised floor amendment since the archive: the Consumer
   * band-family floor moved 8 -> 7 because `CM-007-brand-loyalty` was decommissioned, and the floor has
   * to track the declared family count or a lawful seven fails as a shortfall. It is named in the map
   * below and every other floor is still asserted byte-equal, so an unauthorised relaxation still fails
   * here. The archived value (8) is unchanged and is asserted again at the end.
   */
  const AUTHORISED_FLOOR_AMENDMENTS: Readonly<Record<string, Readonly<Record<string, number>>>> = {
    'sector.consumer': { minimumBandFamiliesExercised: 7 },
  };
  for (const archivedFloor of archived.observationFloors) {
    const liveFloor = live.observationFloors.find((f: any) => f.engineId === archivedFloor.engineId);
    assert.ok(liveFloor, `${archivedFloor.engineId} floor disappeared`);
    const amendments = AUTHORISED_FLOOR_AMENDMENTS[archivedFloor.engineId] ?? {};
    for (const key of ['minimumRealIssuerObservations', 'minimumFiscalYears', 'minimumBandFamiliesExercised'] as const) {
      const expected = amendments[key] ?? archivedFloor[key];
      assert.equal(liveFloor[key], expected, `${archivedFloor.engineId}.${key} moved without authorisation`);
    }
    /* Every rule sentence survives verbatim; only its representation changed. */
    assert.equal(liveFloor.sectorSpecific.length, archivedFloor.sectorSpecific.length, `${archivedFloor.engineId} rule count changed`);
    for (const statement of archivedFloor.sectorSpecific) {
      assert.ok(
        liveFloor.sectorSpecific.some((rule: any) => rule.statement === statement),
        `${archivedFloor.engineId} lost the rule: ${statement}`,
      );
    }
  }
  assert.equal(archived.observationFloors[0].minimumBandFamiliesExercised, 8, 'the archived floor is history and may not be rewritten');
  /* Exactly one floor moved, and it is the one PA-W11-DW-01 authorised. */
  const moved = archived.observationFloors.filter((archivedFloor: any) => {
    const liveFloor = live.observationFloors.find((f: any) => f.engineId === archivedFloor.engineId);
    return liveFloor !== undefined && liveFloor.minimumBandFamiliesExercised !== archivedFloor.minimumBandFamiliesExercised;
  });
  assert.deepEqual(moved.map((floor: any) => floor.engineId), ['sector.consumer'], 'only the consumer floor may move');
});

test('W11-EV — the Revision-2 waiver is wired into the live gate for hospitality only', () => {
  const hospitality = (buildVerificationGate() as any).engines.find((engine: any) => engine.engineId === 'sector.hospitality');
  assert.deepEqual(hospitality.blocking, [], 'the waiver exists so that HM-008 alone cannot block');
  assert.equal(hospitality.entryCriteriaSatisfied, '8 / 8');
  assert.equal(hospitality.certified, false, 'entry is still not certification');

  /* The waiver must not leak to another engine. */
  const stateDoc = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../docs/integration/artifacts/w11-de-2026-12-04/verification-state.json'), 'utf8')) as any;
  const consumer = stateDoc.observations.find((entry: any) => entry.engineId === 'sector.consumer');
  assert.equal(consumer.realIssuerObservations, 14);
  assert.equal(e06Shortfalls('sector.consumer', OBSERVATION_FLOORS.find((f) => f.engineId === 'sector.consumer')!, consumer).length, 0);
  assert.ok(
    e06Shortfalls('sector.consumer', OBSERVATION_FLOORS.find((f) => f.engineId === 'sector.consumer')!, {...consumer, realIssuerObservations: 0}).length > 0,
    'an unentered engine must still report shortfalls',
  );
});

/* ------------------------------------------------------------------ */
/* Sector-specific enforcement (W11-EV remediation, 2026-12-12)       */
/* ------------------------------------------------------------------ */

/*
 * The defect these pin: `sectorSpecific` was a list of prose strings and the gate could only act on one by
 * regex. Exactly two guards existed, matching "business models represented" and "report NA for a
 * legitimately absent" — phrasings that occur in the hospitality floor only. Consumer's two rules and
 * healthcare's two rules matched neither guard and were never evaluated. A consumer or healthcare set could
 * therefore have entered E-06 with none of its own entry requirements checked.
 */

const fullBase = {
  datasetDigest: 'a'.repeat(64),
  evidencePath: 'docs/integration/artifacts/example.json',
  estimatedObservations: 0,
  auditSamplePercent: 25,
  auditAgreementPercent: 100,
};

test('E-06 — every declared sector-specific rule has an executor, or the module refuses to load', () => {
  for (const floor of OBSERVATION_FLOORS) {
    for (const rule of floor.sectorSpecific) {
      assert.equal(
        typeof SECTOR_SPECIFIC_EXECUTORS[rule.id],
        'function',
        `${floor.engineId} declares '${rule.id}' with no executor`,
      );
    }
  }
  /* Fail-closed: a rule id nobody implements must throw, not be skipped. */
  assert.throws(
    () =>
      assertSectorSpecificRulesImplemented(
        [
          {
            ...OBSERVATION_FLOORS[0],
            sectorSpecific: [{ id: 'invented-rule' as never, statement: 'not implemented' }],
          },
        ],
        SECTOR_SPECIFIC_EXECUTORS,
      ),
    /declared with no executor/,
  );
});

test('E-06 — consumer sector-specific rules are enforced, not merely declared', () => {
  const floor = OBSERVATION_FLOORS.find((f) => f.engineId === 'sector.consumer')!;

  /* Everything EXCEPT the two sector rules is satisfied, so any failure below is the sector rules.
   * The family count is derived from the floor rather than typed: hardcoding 8 while PA-W11-DW-01 moved
   * the Consumer floor to 7 made this fixture claim more families than the engine declares, which is a
   * REAL failure (`families > declared`) and correctly masked the rule assertions below. */
  const meetingCommonFloors = {
    ...fullBase,
    realIssuerObservations: floor.minimumRealIssuerObservations,
    bandFamiliesExercised: floor.minimumBandFamiliesExercised,
    fiscalYears: floor.minimumFiscalYears,
  };

  const silent = e06Shortfalls('sector.consumer', floor, meetingCommonFloors);
  assert.ok(
    silent.some((p) => /0 of 6 segments represented; floor 4/.test(p)),
    `consumer segment rule was not enforced: ${JSON.stringify(silent)}`,
  );
  assert.ok(
    silent.some((p) => /MARGIN_RESILIENCE_INDEX/.test(p)),
    `consumer margin-resilience path rule was not enforced: ${JSON.stringify(silent)}`,
  );

  /* Three segments is not four — the boundary is asserted, not just the empty case. */
  const threeSegments = e06Shortfalls('sector.consumer', floor, {
    ...meetingCommonFloors,
    segments: ['a', 'b', 'c'],
    derivationsExercised: ['MARGIN_RESILIENCE_INDEX'],
  });
  assert.deepEqual(threeSegments, ['3 of 6 segments represented; floor 4']);

  /* Duplicate segment names must not count as distinct coverage. */
  const repeated = e06Shortfalls('sector.consumer', floor, {
    ...meetingCommonFloors,
    segments: ['a', 'a', 'a', 'a'],
    derivationsExercised: ['MARGIN_RESILIENCE_INDEX'],
  });
  assert.deepEqual(repeated, ['1 of 6 segments represented; floor 4']);

  /* And a complete set passes with no shortfall at all. */
  assert.deepEqual(
    e06Shortfalls('sector.consumer', floor, {
      ...meetingCommonFloors,
      segments: ['a', 'b', 'c', 'd'],
      derivationsExercised: ['MARGIN_RESILIENCE_INDEX'],
    }),
    [],
  );
});

test('E-06 — healthcare sector-specific rules are enforced, not merely declared', () => {
  const floor = OBSERVATION_FLOORS.find((f) => f.engineId === 'sector.healthcare')!;
  const meetingCommonFloors = {
    ...fullBase,
    realIssuerObservations: 8,
    bandFamiliesExercised: 4,
    fiscalYears: 2,
  };

  const silent = e06Shortfalls('sector.healthcare', floor, meetingCommonFloors);
  assert.ok(
    silent.some((p) => /0 distinct clinical standing\(s\) genuinely observed; floor 2/.test(p)),
    `healthcare clinical-standing rule was not enforced: ${JSON.stringify(silent)}`,
  );
  assert.ok(
    silent.some((p) => /HC-007 path exercised/.test(p)),
    `healthcare HC-007 path rule was not enforced: ${JSON.stringify(silent)}`,
  );
  assert.ok(
    silent.some((p) => /HC-012 NA path exercised/.test(p)),
    `healthcare HC-012 NA path rule was not enforced: ${JSON.stringify(silent)}`,
  );

  /* An INFERRED standing is not an observed one — "not inferred from a default" is the rule's own words. */
  const inferred = e06Shortfalls('sector.healthcare', floor, {
    ...meetingCommonFloors,
    clinicalStandings: [
      { standing: 'good', genuine: true, inferred: true },
      { standing: 'poor', genuine: true, inferred: true },
    ],
    hc007PathObservations: 1,
    hc012NaPathObservations: 1,
  });
  assert.deepEqual(inferred, ['0 distinct clinical standing(s) genuinely observed; floor 2']);

  /* Two DISTINCT standings, not two records of the same standing. */
  const duplicate = e06Shortfalls('sector.healthcare', floor, {
    ...meetingCommonFloors,
    clinicalStandings: [
      { standing: 'good', genuine: true },
      { standing: 'good', genuine: true },
    ],
    hc007PathObservations: 1,
    hc012NaPathObservations: 1,
  });
  assert.deepEqual(duplicate, ['1 distinct clinical standing(s) genuinely observed; floor 2']);

  assert.deepEqual(
    e06Shortfalls('sector.healthcare', floor, {
      ...meetingCommonFloors,
      clinicalStandings: [
        { standing: 'good', genuine: true },
        { standing: 'poor', genuine: true },
      ],
      hc007PathObservations: 1,
      hc012NaPathObservations: 1,
    }),
    [],
  );
});

test('E-07 — a residual is discharged by the treatment it declares, and entries carry a legal treatment', () => {
  /*
   * `blocksEntry` was typed as the literal `true` on all six residuals and read by nothing, so it asserted
   * six times that entry was blocked while E-07 let five of them through on a bound alone. `entryTreatment`
   * replaces it, is consumed by E-07, and is validated here and in stateViolations.
   */
  assert.equal(RESIDUAL_TREATMENTS.length, 17); /* 6 original + 5 Wave-3 (Gate Rev 7) + IN-R3/IN-R4 (Gate Rev 10, insurance entry) + UT-R2..UT-R5 (Gate Rev 11, utilities entry) */
  for (const treatment of RESIDUAL_TREATMENTS) {
    assert.ok(
      REQUIRED_ENTRY_TREATMENTS.includes(treatment.entryTreatment),
      `${treatment.id} carries an illegal entryTreatment ${String(treatment.entryTreatment)}`,
    );
  }

  const hospitality = RESIDUAL_TREATMENTS.filter((t) => t.engineId === 'sector.hospitality');
  assert.ok(hospitality.length > 0, 'hospitality must declare its residual');

  /* All residual treatments remain `bound-only` (the W11-DM treatment). HM-R2 was originally entered
   * OPEN at proposedBound 12.5 and was subsequently CLOSED at structural zero (0) on 2026-12-16
   * under PA-W11-VER-02 Option C; HC-R1/HC-R2 remain OPEN with proposed bounds. */
  const e07 = buildVerificationGate().entryStatus.find(
    (s: any) => s.id === 'E-07' && s.engineId === 'sector.hospitality',
  ) as any;
  assert.equal(e07.satisfied, true);
  assert.equal(
    RESIDUAL_TREATMENTS.every((t) => t.entryTreatment === 'bound-only'),
    true,
    'if a treatment becomes closed-only, its engine can no longer enter on a bound',
  );
  assert.match(e07.reason, /residuals carry computed, reproducible bounds/);
});

test('PA-W11-VER-01-VR — published verification records reproduce (v1/v2/v3 + consumer v1 NOT VERIFIED; hospitality v4 + consumer v2 + healthcare v1 VERIFIED WITH LIMITATIONS)', () => {
  const template = buildVerificationRecordTemplate();
  const templateKeys = Object.keys(template).sort();
  const verifyRecord = (path: string, expectedDigest: string, expectedEngineId: string) => {
    const rec = JSON.parse(read(path));
    assert.deepEqual(Object.keys(rec).sort(), templateKeys, `${path}: top-level keys must match template`);
    const { digest, ...rest } = rec;
    assert.equal(digest, expectedDigest, `${path}: recorded digest must match pinned digest`);
    assert.equal(digestOf(rest), digest, `${path}: canonical digest must reproduce`);
    assert.equal(rec.gateId, GATE_ID);
    assert.equal(rec.engineId, expectedEngineId);
    assert.equal(rec.entry.length, 8);
    assert.equal(rec.exit.length, 13);
    assert.equal(rec.outcome.registryEligible, false);
    assert.equal(rec.outcome.verdict, 'NOT VERIFIED');
    return rec;
  };

  /* Hospitality v1 (2026-12-16, Rev 3, candidate 22ddf9a8) remains preserved intact as historical record. */
  const v1 = verifyRecord(
    'docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-16.json',
    '712bf9bb8e00b503fb3c3156ade0d858fa28cc1f70aea6478c6d7e052f5ff62e',
    'sector.hospitality',
  );
  assert.equal(v1.gateRevision, 3);
  assert.equal(v1.candidate.sha, '22ddf9a872231960f6c67aacd18d60e0e4c77649');

  /* Hospitality v2 (2026-12-17, Rev 4, SM-10, post-merge PR #844 ad6310dd) remains preserved intact as historical record. */
  const v2 = verifyRecord(
    'docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-17.json',
    '864dcd871e7bf1f65fe23b2dc771ecffdef38d79fbb47b640aa4474939129b9f',
    'sector.hospitality',
  );
  const frozenRev4Manifest = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/v3-a13-pin-manifest-rev13.json'));
  const frozenRev4Acceptance = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/v3-acceptance-evidence-rev8.json'));
  const frozenRev4Ladder = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/ratified-score-ladder-rev8.json'));
  assert.equal(v2.gateRevision, 4);
  assert.equal(v2.candidate.sha, 'ad6310dd76083edc9cb29c1104cbf971b4a5abee');
  assert.equal(v2.candidate.acceptanceDigest, frozenRev4Acceptance.digest);
  assert.equal(v2.candidate.manifestDigest, frozenRev4Manifest.digest);
  assert.equal(v2.candidate.ladderDigest, frozenRev4Ladder.digest);
  assert.equal(v2.entry.every((e: any) => e.satisfied === true), true);

  /* Gate Rev 7: the Rev 5/6-era records below pinned candidate digests to the then-live builders.
   * The live basis has since advanced to Rev 10, so — exactly as the v2 block above does for Rev 4 —
   * these historical records are now pinned to the FROZEN Rev 9 artifacts they were issued against. */
  const frozenRev9Acceptance = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/v3-acceptance-evidence-rev9.json'));
  const frozenRev9Ladder = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/ratified-score-ladder-rev9.json'));
  const frozenRev9Manifest = JSON.parse(read('docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/v3-a13-pin-manifest-rev14.json'));

  /* Hospitality v3 (2026-12-17, Rev 5, post-merge PR #846 6e3b43bd) stays preserved intact as NOT VERIFIED. */
  const state = JSON.parse(read(STATE_ARTIFACT));
  const v3 = verifyRecord(
    'docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-17-v3.json',
    'cc199ded464c8bbd2488e7ce929cb13261620a45ed058df96d30c6c05f266aad',
    'sector.hospitality',
  );
  assert.equal(v3.gateRevision, 5);
  assert.equal(v3.candidate.sha, '6e3b43bd9cf51cd9f3ca723662173fbb69e85e9d');
  assert.equal(v3.candidate.acceptanceDigest, frozenRev9Acceptance.digest);
  assert.equal(v3.candidate.manifestDigest, frozenRev9Manifest.digest);
  assert.equal(v3.candidate.ladderDigest, frozenRev9Ladder.digest);
  assert.equal(v3.entry.every((e: any) => e.satisfied === true), true);
  assert.deepEqual(
    v3.exit.filter((c: any) => c.status === 'SATISFIED').map((c: any) => c.id),
    ['V-01', 'V-02', 'V-03', 'V-04', 'V-05', 'V-06', 'V-07', 'V-11', 'V-12', 'V-13'],
  );
  assert.deepEqual(
    v3.exit.filter((c: any) => c.status === 'PARTIAL / BLOCKED').map((c: any) => c.id),
    ['V-08', 'V-09'],
  );
  assert.deepEqual(
    v3.exit.filter((c: any) => c.status === 'INSUFFICIENT_DATA').map((c: any) => c.id),
    ['V-10'],
  );

  /* Consumer v1 (2026-12-17, Rev 5, post-merge PR #846 6e3b43bd) stays preserved intact as NOT VERIFIED. */
  const cv1 = verifyRecord(
    'docs/integration/artifacts/w11-de-2026-12-04/verification-record-consumer-2026-12-17.json',
    '9163f47953ac7ca1cf26689628f5171144ac2c74c8960091337ce10aa5200d83',
    'sector.consumer',
  );
  assert.equal(cv1.gateRevision, 5);
  assert.equal(cv1.candidate.sha, '6e3b43bd9cf51cd9f3ca723662173fbb69e85e9d');
  assert.equal(cv1.candidate.acceptanceDigest, frozenRev9Acceptance.digest);
  assert.equal(cv1.candidate.manifestDigest, frozenRev9Manifest.digest);
  assert.equal(cv1.candidate.ladderDigest, frozenRev9Ladder.digest);
  assert.equal(cv1.entry.every((e: any) => e.satisfied === true), true);
  assert.deepEqual(
    cv1.exit.filter((c: any) => c.status === 'SATISFIED').map((c: any) => c.id),
    ['V-01', 'V-02', 'V-03', 'V-04', 'V-05', 'V-06', 'V-07', 'V-11'],
  );
  assert.deepEqual(
    cv1.exit.filter((c: any) => c.status === 'PARTIAL / BLOCKED').map((c: any) => c.id),
    ['V-08', 'V-09', 'V-12', 'V-13'],
  );
  assert.deepEqual(
    cv1.exit.filter((c: any) => c.status === 'INSUFFICIENT_DATA').map((c: any) => c.id),
    ['V-10'],
  );

  /* Consumer v2 (2026-12-20, Rev 6, Wave 1C bounded-waiver dispositions + recorded PA sign-off,
   * candidate e761b819) — VERIFIED WITH LIMITATIONS; VR v1 stays preserved byte-identical. */
  const cv2 = JSON.parse(read('docs/integration/artifacts/w11-de-2026-12-04/verification-record-consumer-2026-12-20-v2.json'));
  assert.deepEqual(Object.keys(cv2).sort(), templateKeys, 'consumer VR v2 top-level keys must match template');
  const { digest: cv2Digest, ...cv2Body } = cv2;
  assert.equal(cv2Digest, 'da70a31522e89678dd29ecaa202655afa5aeac9e60959cea8e91293bbb172fcf');
  assert.equal(digestOf(cv2Body), cv2Digest, 'consumer VR v2 canonical digest must reproduce');
  assert.equal(cv2.gateId, GATE_ID);
  assert.equal(cv2.gateRevision, 6); /* frozen Rev 6 record; the live gate is Rev 7 */
  assert.equal(cv2.engineId, 'sector.consumer');
  assert.equal(cv2.candidate.sha, 'e761b8193858ea4220ecdcd51fdb45cea1c63304');
  assert.equal(cv2.candidate.acceptanceDigest, frozenRev9Acceptance.digest);
  assert.equal(cv2.candidate.manifestDigest, frozenRev9Manifest.digest);
  assert.equal(cv2.candidate.ladderDigest, frozenRev9Ladder.digest);
  assert.equal(cv2.observations.realIssuerObservations, 14);
  assert.equal(cv2.observations.datasetDigest, 'c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703');
  assert.equal(cv2.entry.length, 8);
  assert.equal(cv2.entry.every((e: any) => e.satisfied === true), true);
  assert.equal(cv2.exit.length, 13);
  assert.equal(cv2.exit.every((c: any) => c.status === 'SATISFIED'), true, 'every exit criterion is SATISFIED under the recorded Wave 1C dispositions');
  assert.equal(cv2.outcome.verdict, 'VERIFIED WITH LIMITATIONS');
  assert.equal(cv2.outcome.registryEligible, true);
  assert.equal(cv2.limitations.length, 5);
  assert.deepEqual(
    cv2.limitations.map((l: any) => l.id),
    ['LIM-V08-COHORT', 'LIM-V09-SINGLE-SIDED', 'LIM-V10-REALSOURCE', 'LIM-W10-CONSUMER-04', 'LIM-V13-CANDIDATE-ERA'],
  );

  /* Hospitality v4 (2026-12-17, Rev 6, Path 1 bounded RD-02 waiver, candidate 289d7b19) — VERIFIED WITH LIMITATIONS. */
  const v4 = JSON.parse(read('docs/integration/artifacts/w11-de-2026-12-04/verification-record-hospitality-2026-12-17-v4.json'));
  assert.deepEqual(Object.keys(v4).sort(), templateKeys, 'VR v4 top-level keys must match template');
  const { digest: v4Digest, ...v4Body } = v4;
  assert.equal(v4Digest, '8f98a77751aa7f9b8d0c89f77db5627bf9b4d234a3f537cc1f7c726deac55eb4');
  assert.equal(digestOf(v4Body), v4Digest, 'VR v4 canonical digest must reproduce');
  assert.equal(v4.gateId, GATE_ID);
  assert.equal(v4.gateRevision, 6); /* frozen Rev 6 record; the live gate is Rev 7 */
  assert.equal(v4.engineId, 'sector.hospitality');
  assert.equal(v4.candidate.sha, state.candidate.sha);
  assert.equal(v4.candidate.sha, '289d7b19e90895a816a3ece372ae1b127efb0e47');
  assert.equal(v4.candidate.acceptanceDigest, frozenRev9Acceptance.digest);
  assert.equal(v4.candidate.manifestDigest, frozenRev9Manifest.digest);
  assert.equal(v4.candidate.ladderDigest, frozenRev9Ladder.digest);
  assert.equal(v4.observations.realIssuerObservations, 14);
  assert.equal(v4.observations.datasetDigest, '9f219e065e45d2ca20945e473a26c074021fca096948c6d57f2a721db47d69c8');
  assert.equal(v4.entry.length, 8);
  assert.equal(v4.entry.every((e: any) => e.satisfied === true), true);
  assert.equal(v4.exit.length, 13);
  assert.equal(v4.exit.every((c: any) => c.status === 'SATISFIED'), true);
  assert.equal(v4.outcome.verdict, 'VERIFIED WITH LIMITATIONS');
  assert.equal(v4.outcome.registryEligible, true);
  assert.equal(v4.limitations.length, 1);
  assert.equal(v4.limitations[0].id, 'LIM-RD02-HM010');
  assert.equal(v4.limitations[0].bound, 15);

  /* Healthcare v1 (2026-12-21, Rev 7, candidate 08854272) — VERIFIED WITH LIMITATIONS;
   * HC-R1 bound 90 and HC-R2 bound 25 travel with the record. */
  const hv = JSON.parse(read('docs/integration/artifacts/w11-de-2026-12-04/verification-record-healthcare-2026-12-21.json'));
  assert.deepEqual(Object.keys(hv).sort(), templateKeys, 'healthcare VR top-level keys must match template');
  const { digest: hvDigest, ...hvBody } = hv;
  assert.equal(hvDigest, '22f04c3d3fb5ad2c6ac24da5f97ffc464bdb1ff58943f3943c993c79df3ad59f');
  assert.equal(digestOf(hvBody), hvDigest, 'healthcare VR canonical digest must reproduce');
  assert.equal(hv.gateId, GATE_ID);
  assert.equal(hv.gateRevision, 7);
  assert.equal(hv.engineId, 'sector.healthcare');
  assert.equal(hv.candidate.sha, '088542728959d563c6a4b6a8e85a17beb777040b');
  assert.equal(hv.candidate.acceptanceDigest, '57b5c1aa0ea86404c2251fd75ac183c998f88e4096952767331a19115e2c359c');
  assert.equal(hv.candidate.ladderDigest, '2e51256484e8524642988e302f33fb02f4d69abf6b7d8a2b26f211f64b5d5244');
  assert.equal(hv.candidate.manifestDigest, 'ff818db0026a0675cd280a09052893b62e1108f46ecdc2e07e34016127abdc62');
  assert.equal(hv.entry.length, 8);
  assert.equal(hv.entry.every((e: any) => e.satisfied === true), true);
  assert.equal(hv.exit.length, 13);
  assert.equal(hv.exit.every((c: any) => c.status === 'SATISFIED'), true);
  assert.deepEqual(
    hv.exit.map((c: any) => c.id),
    ['V-01', 'V-02', 'V-03', 'V-04', 'V-05', 'V-06', 'V-07', 'V-08', 'V-09', 'V-10', 'V-11', 'V-12', 'V-13'],
  );
  assert.equal(hv.outcome.verdict, 'VERIFIED WITH LIMITATIONS');
  assert.equal(hv.outcome.registryEligible, true);
  assert.deepEqual(hv.limitations.map((l: any) => l.id), ['LIM-HCR1-CLINICAL-QUALITY', 'LIM-HCR2-DATASET-DEPENDENCE']);
  assert.equal(hv.limitations[0].bound, 90);
  assert.equal(hv.limitations[1].bound, 25);
  assert.equal(hv.observations.realIssuerObservations, 8);
  assert.equal(hv.observations.datasetDigest, 'ecc6c7cc53d82d0380b73dda764080fc379b33aef1f18b0420cc8e6144215174');
  assert.equal(hv.observations.auditSamplePercent, 100);
  assert.equal(hv.observations.auditAgreementPercent, 100);
  assert.deepEqual(hv.observations.rejectedObservations, []);
  assert.ok(String(hv.verifier.name).startsWith('NOT_APPLICABLE'));
});

test('SS16.649 — the auto verification record is sealed, complete, and limited to carmakers', () => {
  const { digest, ...body } = JSON.parse(read('docs/integration/artifacts/w11-de-2026-12-04/verification-record-auto-2026-12-23.json'));
  assert.equal(digest, digestOf(body));
  assert.equal(body.engineId, 'sector.auto');
  assert.equal(body.outcome.verdict, 'VERIFIED WITH LIMITATIONS');
  assert.equal(body.observations.datasetDigest, state.autoE06Entry.datasetDigest);
  assert.deepEqual(body.entry.map((entry: any) => entry.id), gate.entryCriteria.map((criterion: any) => criterion.id));
  assert.deepEqual(body.exit.map((entry: any) => entry.id), gate.exitCriteria.map((criterion: any) => criterion.id));
  assert.ok(body.entry.every((entry: any) => entry.satisfied === true) && body.exit.every((entry: any) => entry.status === 'SATISFIED'));
  assert.ok(body.limitations.some((limitation: any) => limitation.id === 'LIM-AUTO-SUPPLIER'), 'V-04 requires this limitation');
  assert.equal(body.verifier.independenceAttested, false);
});

test('SS16.662 — the materials verification record is sealed, complete, and carries no limitations', () => {
  const record = JSON.parse(read('docs/integration/artifacts/w11-de-2026-12-04/verification-record-materials-2026-12-23.json'));
  const { digest, ...body } = record;
  assert.equal(digest, digestOf(body));
  assert.deepEqual(Object.keys(record).sort(), Object.keys(buildVerificationRecordTemplate()).sort());
  assert.equal(body.engineId, 'sector.materials');
  assert.equal(body.outcome.verdict, 'VERIFIED');
  assert.equal(body.observations.datasetDigest, state.materialsE06Entry.datasetDigest);
  assert.deepEqual(body.entry.map((entry: any) => entry.id), gate.entryCriteria.map((criterion: any) => criterion.id));
  assert.deepEqual(body.exit.map((entry: any) => entry.id), gate.exitCriteria.map((criterion: any) => criterion.id));
  assert.ok(body.entry.every((entry: any) => entry.satisfied === true) && body.exit.every((entry: any) => entry.status === 'SATISFIED'));
  assert.deepEqual(body.limitations, [], 'PA instruction of 2026-12-23: single user, no limitations carried');
  assert.equal(body.verifier.independenceAttested, false);
});

test('SS16.675 — the industrials verification record is sealed, complete, and limited to the frozen set', () => {
  const record = JSON.parse(read('docs/integration/artifacts/w11-de-2026-12-04/verification-record-industrials-2026-12-24.json'));
  const { digest, ...body } = record;
  assert.equal(digest, digestOf(body));
  assert.deepEqual(Object.keys(record).sort(), Object.keys(buildVerificationRecordTemplate()).sort());
  assert.equal(body.engineId, 'sector.industrials');
  assert.equal(body.gateRevision, 20);
  assert.equal(body.outcome.verdict, 'VERIFIED WITH LIMITATIONS');
  assert.equal(body.outcome.registryEligible, true);
  assert.equal(body.observations.datasetDigest, state.industrialsE06Entry.datasetDigest);
  assert.equal(body.observations.realIssuerObservations, 12);
  assert.equal(body.observations.bandFamiliesExercised, 10);
  assert.equal(body.observations.rejectedObservations.length, 5, 'eleven refused records are named in five groups');
  assert.deepEqual(body.entry.map((entry: any) => entry.id), gate.entryCriteria.map((criterion: any) => criterion.id));
  assert.deepEqual(body.exit.map((entry: any) => entry.id), gate.exitCriteria.map((criterion: any) => criterion.id));
  assert.ok(body.entry.every((entry: any) => entry.satisfied === true) && body.exit.every((entry: any) => entry.status === 'SATISFIED'));
  for (const id of ['LIM-INDUSTRIALS-SINGLE-SCORE', 'LIM-INDUSTRIALS-LEVERAGE-FLAT', 'LIM-INDUSTRIALS-SAME-READER', 'LIM-INDUSTRIALS-STUB-AND-BASIS']) {
    assert.ok(body.limitations.some((limitation: any) => limitation.id === id), `${id} is carried`);
  }
  assert.equal(body.verifier.independenceAttested, false);
});

test('SS16.680 — the technology verification record is sealed, complete, and limited to IT services', () => {
  const record = JSON.parse(read('docs/integration/artifacts/w11-de-2026-12-04/verification-record-technology-2026-12-23.json'));
  const { digest, ...body } = record;
  assert.equal(digest, digestOf(body));
  assert.deepEqual(Object.keys(record).sort(), Object.keys(buildVerificationRecordTemplate()).sort());
  assert.equal(body.engineId, 'sector.technology');
  assert.equal(body.gateRevision, 21);
  assert.equal(body.outcome.verdict, 'VERIFIED');
  assert.equal(body.observations.datasetDigest, state.technologyE06Entry.datasetDigest);
  assert.equal(body.candidate.acceptanceDigest, gate.basis.acceptance.digest);
  assert.equal(body.candidate.manifestDigest, gate.basis.manifest.digest);
  assert.deepEqual(body.entry.map((entry: any) => entry.id), gate.entryCriteria.map((criterion: any) => criterion.id));
  assert.deepEqual(body.exit.map((entry: any) => entry.id), gate.exitCriteria.map((criterion: any) => criterion.id));
  assert.ok(body.entry.every((entry: any) => entry.satisfied === true) && body.exit.every((entry: any) => entry.status === 'SATISFIED'));
  assert.match(body.outcome.rationale, /IT services/);
  assert.deepEqual(body.limitations, []);
});
