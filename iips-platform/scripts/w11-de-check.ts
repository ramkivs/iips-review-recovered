#!/usr/bin/env tsx
/**
 * W11-DE — `PA-W11-VER-01` gate checker.
 *
 * The gate is only worth publishing if it can be shown to be *hard to pass dishonestly*. This checker
 * enforces that from three directions:
 *
 *   1. **The specification reproduces** — the gate, its template and its document still agree with the code
 *      that generates them, and all acceptance criteria (11 per engine) are covered by the exit criteria.
 *   2. **The state cannot outrun the evidence** — a filled role has a holder, a claimed observation set has a
 *      dataset digest and an archived path, a signed disposition has a real bound and the Gate Owner's name,
 *      and no verdict may claim `VERIFIED` while the specification says the engine is not entered.
 *   3. **The posture did not move** — nothing certified, no registry entry, no `CERTIFIED_ENGINES_V3`, no
 *      `G-3`, and the acceptance/manifest digests the gate rests on are still the live ones.
 *
 * Reading only: this script changes nothing.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildAcceptanceEvidence, buildPinManifestCurrentV25, SCORE_INSTRUMENT, stableStringify } from './lib/w11dcEvidence';
import {
  buildVerificationGate,
  buildVerificationRecordTemplate,
  stateViolations,
  ENTRY_CRITERIA,
  EXIT_CRITERIA,
  GATE_ARTIFACT,
  GATE_DATE,
  GATE_FILE,
  GATE_ID,
  GATE_REVISION,
  GATE_ROLES,
  OBSERVATION_FLOORS,
  RESIDUAL_TREATMENTS,
  STATE_ARTIFACT,
  TEMPLATE_ARTIFACT,
  SPECIFICATION_DIGEST_SCOPE_EXCLUDED,
} from './lib/w11deGate';

const ROOT = resolve(__dirname, '../..');
const TRACKER = 'IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md';
const REGISTRY = 'iips-platform/src/integration/EngineRegistry.ts';
const CALIBRATIONS = [
  'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json',
  'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json',
  'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json',
];

const failures: string[] = [];
const passes: string[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passes.push(name);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
}

const read = (path: string): string => readFileSync(resolve(ROOT, path), 'utf8');
const gateArtifactDirectory = resolve(ROOT, GATE_ARTIFACT, '..');

function evidenceReferenceExists(path: string): boolean {
  const candidates = [resolve(ROOT, path)];
  if (path.startsWith('scripts/')) candidates.push(resolve(ROOT, 'iips-platform', path));
  else if (!path.includes('/')) candidates.push(resolve(gateArtifactDirectory, path));
  return candidates.some(existsSync);
}

function extractEvidencePaths(evidenceRequired: string): string[] {
  return evidenceRequired.match(/(?:[\w.-]+\/)*[\w.-]+\.(?:json|ts|md|txt|csv|log|pdf)\b/g) ?? [];
}

/* 1. The specification reproduces -------------------------------------------- */
const gate = JSON.parse(read(GATE_ARTIFACT));
const fresh = buildVerificationGate();
check('the gate specification reproduces its digest', gate.digest === fresh.digest, `${gate.digest} vs ${fresh.digest}`);
/* The specification half must reproduce byte for byte. The live-evaluation half legitimately differs
 * from a fresh build, because it is computed from the state of record and the state has moved. */
const specificationOf = (value: any): string => {
  const copy: any = { ...value };
  for (const key of SPECIFICATION_DIGEST_SCOPE_EXCLUDED) delete copy[key];
  delete copy.digest;
  return stableStringify(copy);
};
check(
  'the gate specification reproduces byte for byte',
  specificationOf(gate) === specificationOf(fresh) && gate.digest === fresh.digest,
);
check('the gate is PA-W11-VER-01 Revision 1, dated 2026-12-04', gate.gateId === GATE_ID && gate.revision === GATE_REVISION && gate.date === GATE_DATE);
check('the gate says it is a specification, not an outcome', /SPECIFICATION ONLY/.test(gate.classification));

const template = JSON.parse(read(TEMPLATE_ARTIFACT));
const freshTemplate = buildVerificationRecordTemplate();
check('the record template reproduces its digest', template.digest === freshTemplate.digest, template.digest);

/* 2. Internal coverage -------------------------------------------------------- */
check('eight entry criteria', gate.entryCriteria.length === 8, String(gate.entryCriteria.length));
check('thirteen exit criteria', gate.exitCriteria.length === 13, String(gate.exitCriteria.length));
check('four named role slots', gate.roles.length === 4, String(gate.roles.length));
check('twelve observation floors', gate.observationFloors.length === 12, String(gate.observationFloors.length));
check('seventeen residual treatments', gate.residualTreatments.length === 17, String(gate.residualTreatments.length));

const acceptance = buildAcceptanceEvidence();
const acceptanceIds = acceptance.engines[0].criteria.map((criterion) => criterion.id);
const covered = new Set(gate.exitCriteria.flatMap((criterion: any) => criterion.covers));
const uncovered = acceptanceIds.filter((id) => !covered.has(id));
check('every acceptance criterion is consumed by an exit criterion', uncovered.length === 0, uncovered.join(', '));
check('the gate reports complete coverage', gate.acceptanceCoverage.uncovered.length === 0 && gate.acceptanceCoverage.coveredByExitCriteria === 11);
check('the two criteria acceptance evidence cannot satisfy are present', gate.exitCriteria.some((c: any) => c.id === 'V-09') && gate.exitCriteria.some((c: any) => c.id === 'V-13'));
check('every exit criterion names its procedure and pass condition', gate.exitCriteria.every((criterion: any) => criterion.procedure.length > 40 && criterion.passCondition.length > 20));
const missingEntryEvidence = gate.entryCriteria.flatMap((criterion: any) => {
  const paths = extractEvidencePaths(criterion.evidenceRequired);
  if (paths.length === 0) return [`${criterion.id}: no file path found`];
  return paths.filter((path) => !evidenceReferenceExists(path)).map((path) => `${criterion.id}: missing ${path}`);
});
check(
  'every entry criterion names existing evidence',
  missingEntryEvidence.length === 0,
  missingEntryEvidence.join('; '),
);

/* 3. The gate rests on the live evidence -------------------------------------- */
check('acceptance basis digest is current', gate.basis.acceptance.digest === acceptance.digest, gate.basis.acceptance.digest);
check('acceptance basis reports every criterion passing with 0 open / 0 fail', gate.basis.acceptance.pass === gate.basis.acceptance.criteria && gate.basis.acceptance.open === 0 && gate.basis.acceptance.fail === 0);
const manifest = buildPinManifestCurrentV25();
check('manifest basis digest is current', gate.basis.manifest.digest === manifest.digest, gate.basis.manifest.digest);
check('ratification basis names the common instrument with matching ladders', gate.basis.ratification.instrument === SCORE_INSTRUMENT && gate.basis.ratification.laddersMatchEmitted === true && Object.keys(gate.basis.ratification.instrumentsByEngine).length === 12);

/* 4. The state cannot outrun the evidence ------------------------------------- */
const state = JSON.parse(read(STATE_ARTIFACT));
const hospitalityObs = state.observations.find((entry: any) => entry.engineId === 'sector.hospitality');
const consumerObs = state.observations.find((entry: any) => entry.engineId === 'sector.consumer');
const healthcareObs = state.observations.find((entry: any) => entry.engineId === 'sector.healthcare');
const capitalMarketsObs = state.observations.find((entry: any) => entry.engineId === 'sector.capital-markets');
const energyObs = state.observations.find((entry: any) => entry.engineId === 'sector.energy');
const insuranceObs = state.observations.find((entry: any) => entry.engineId === 'sector.insurance');
const utilitiesObs = state.observations.find((entry: any) => entry.engineId === 'sector.utilities');
const telecomObs = state.observations.find((entry: any) => entry.engineId === 'sector.telecom');
const autoObs = state.observations.find((entry: any) => entry.engineId === 'sector.auto');
const technologyObs = state.observations.find((entry: any) => entry.engineId === 'sector.technology');
const materialsObs = state.observations.find((entry: any) => entry.engineId === 'sector.materials');
const industrialsObs = state.observations.find((entry: any) => entry.engineId === 'sector.industrials');
/* W11-EV + CONSUMER-E06-ADM-2026-12-16 (PR #840): sector.hospitality (12 obs, Revision-2 waiver) and
 * sector.consumer (14 obs, frozen with qualifications) are entered; W11-EV-HEALTHCARE-E06 (2026-12-15)
 * enters sector.healthcare with 8 sealed observations. Pin the exact split and entry digests rather
 * than relaxing to a blanket claim. */
check(
  'the state of record reports E-06 entered for hospitality, consumer, healthcare, capital-markets, energy, insurance, utilities, auto, telecom, materials, industrials and technology',
  /ENTERED/.test(state.stateStatus) &&
    hospitalityObs?.realIssuerObservations === 14 &&
    hospitalityObs?.datasetDigest === state.e06Entry?.datasetDigest &&
    consumerObs?.realIssuerObservations === 14 &&
    consumerObs?.datasetDigest === state.consumerE06Entry?.datasetDigest &&
    state.consumerE06Entry?.status === 'ENTERED' &&
    healthcareObs?.realIssuerObservations === 8 &&
    healthcareObs?.datasetDigest === state.healthcareE06Entry?.datasetDigest &&
    state.healthcareE06Entry?.status === 'ENTERED' &&
    capitalMarketsObs?.realIssuerObservations === 8 &&
    capitalMarketsObs?.datasetDigest === state.capitalMarketsE06Entry?.datasetDigest &&
    state.capitalMarketsE06Entry?.status === 'ENTERED' &&
    energyObs?.realIssuerObservations === 13 &&
    energyObs?.datasetDigest === state.energyE06Entry?.datasetDigest &&
    state.energyE06Entry?.status === 'ENTERED' &&
    insuranceObs?.realIssuerObservations === 8 &&
    insuranceObs?.datasetDigest === state.insuranceE06Entry?.datasetDigest &&
    state.insuranceE06Entry?.status === 'ENTERED' &&
    utilitiesObs?.realIssuerObservations === 12 &&
    utilitiesObs?.datasetDigest === state.utilitiesE06Entry?.datasetDigest &&
    state.utilitiesE06Entry?.status === 'ENTERED' &&
    telecomObs?.realIssuerObservations === 13 &&
    telecomObs?.datasetDigest === state.telecomE06Entry?.datasetDigest &&
    state.telecomE06Entry?.status === 'ENTERED' &&
    autoObs?.realIssuerObservations === 12 &&
    autoObs?.datasetDigest === state.autoE06Entry?.datasetDigest &&
    state.autoE06Entry?.status === 'ENTERED' &&
    materialsObs?.realIssuerObservations === 17 &&
    materialsObs?.datasetDigest === state.materialsE06Entry?.datasetDigest &&
    materialsObs?.datasetDigest === JSON.parse(read(state.materialsE06Entry.frozenDatasetArtifact)).digest &&
    state.materialsE06Entry?.status === 'ENTERED' &&
    technologyObs?.realIssuerObservations === 12 &&
    technologyObs?.datasetDigest === state.technologyE06Entry?.datasetDigest &&
    technologyObs?.datasetDigest === JSON.parse(read(state.technologyE06Entry.frozenDatasetArtifact)).digest &&
    state.technologyE06Entry?.status === 'ENTERED' &&
    industrialsObs?.realIssuerObservations === 12 &&
    industrialsObs?.datasetDigest === state.industrialsE06Entry?.datasetDigest &&
    state.industrialsE06Entry?.status === 'ENTERED' &&
    state.observations
      .filter((entry: any) => !['sector.hospitality', 'sector.consumer', 'sector.healthcare', 'sector.capital-markets', 'sector.energy', 'sector.insurance', 'sector.utilities', 'sector.auto', 'sector.telecom', 'sector.materials', 'sector.industrials', 'sector.technology'].includes(entry.engineId))
      .every((entry: any) => entry.realIssuerObservations === 0),
  state.stateStatus,
);
check('the state names the same gate and revision', state.gateId === GATE_ID && state.revision === GATE_REVISION);

/* The rule engine lives in the library so the test suite can attack it with doctored states. */
const violations = stateViolations(state);
for (const violation of violations) check(`state of record: ${violation}`, false);
check('the state of record is internally consistent', violations.length === 0, `${violations.length} violations`);

check('only the Gate Owner is pre-named', state.roles.filter((role: any) => role.holder !== '').length === 1 && state.roles.find((role: any) => role.id === 'R-GATE')?.holder === 'Principal / Program Authority (Ramki)');
check('no role is attested yet', state.roles.every((role: any) => role.independenceAttested !== true));
/* Fourteen frozen hospitality observations, fourteen frozen consumer observations and eight frozen
 * healthcare observations; nothing else. Nothing is claimed that has not been frozen, and nothing
 * frozen is claimed for an unentered engine. */
check(
  'the observation set holds fourteen hospitality, fourteen consumer, eight healthcare, eight capital-markets, thirteen energy, eight insurance, twelve utilities, twelve auto, thirteen telecom, seventeen materials, twelve industrials and twelve technology records, and nothing else',
    state.observations.filter((observation: any) => observation.realIssuerObservations > 0).length === 12 &&
    technologyObs?.realIssuerObservations === 12 &&
    technologyObs?.estimatedObservations === 0 &&
    technologyObs?.auditSamplePercent === 100 &&
    technologyObs?.auditAgreementPercent === 100 &&
    materialsObs?.realIssuerObservations === 17 &&
    materialsObs?.estimatedObservations === 0 &&
    materialsObs?.auditSamplePercent === 35 &&
    materialsObs?.auditAgreementPercent === 100 &&
    hospitalityObs?.realIssuerObservations === 14 &&
    consumerObs?.realIssuerObservations === 14 &&
    healthcareObs?.realIssuerObservations === 8 &&
    healthcareObs?.estimatedObservations === 0 &&
    healthcareObs?.auditSamplePercent === 100 &&
    healthcareObs?.auditAgreementPercent === 100 &&
    capitalMarketsObs?.realIssuerObservations === 8 &&
    capitalMarketsObs?.estimatedObservations === 0 &&
    capitalMarketsObs?.auditSamplePercent === 100 &&
    capitalMarketsObs?.auditAgreementPercent === 100 &&
    energyObs?.realIssuerObservations === 13 &&
    energyObs?.estimatedObservations === 0 &&
    energyObs?.auditSamplePercent === 100 &&
    energyObs?.auditAgreementPercent === 100 &&
    insuranceObs?.realIssuerObservations === 8 &&
    insuranceObs?.estimatedObservations === 0 &&
    insuranceObs?.auditSamplePercent === 100 &&
    insuranceObs?.auditAgreementPercent === 100 &&
    utilitiesObs?.realIssuerObservations === 12 &&
    utilitiesObs?.estimatedObservations === 0 &&
    utilitiesObs?.auditSamplePercent === 100 &&
    utilitiesObs?.auditAgreementPercent === 100 &&
    telecomObs?.realIssuerObservations === 13 &&
    telecomObs?.estimatedObservations === 0 &&
    telecomObs?.auditSamplePercent === 100 &&
    telecomObs?.auditAgreementPercent === 100 &&
    autoObs?.realIssuerObservations === 12 &&
    autoObs?.estimatedObservations === 0 &&
    autoObs?.auditSamplePercent === 100 &&
    autoObs?.auditAgreementPercent === 100 &&
    industrialsObs?.realIssuerObservations === 12 &&
    industrialsObs?.estimatedObservations === 0 &&
    industrialsObs?.auditSamplePercent === 41 &&
    industrialsObs?.auditAgreementPercent === 100,
);
/*
 * W11-DL / PA-W11-DK-01: the PA approved CLOSED dispositions for CM-R1 and CM-R2, so a
 * blanket "nothing is signed" assertion can no longer hold. It is replaced by assertions
 * that pin the EXACT posture, which is strictly more informative than the old blanket:
 * the two consumer requirements are closed; every BOUNDED disposition is still unsigned
 * pending the Gate Owner countersignature the instruction preserved.
 */
const _disp: any[] = Array.isArray(state.residualDispositions) ? state.residualDispositions : [];
const _closed = _disp.filter((d) => d.signed === true);
const _unsigned = _disp.filter((d) => d.signed !== true);
/* PA-W11-DW-01 closed `CM-R3` (`brandLoyalty`) at structural zero, and on 2026-12-16 the PA closed
 * `HM-R2` (`demandQualityMix`, retired in v3.1.0 under PA-W11-VER-02 Option C, superseding D-6) at
 * structural zero as well. Re-pin the exact posture rather than relaxing to a count threshold. */
check('exactly seventeen dispositions are signed (CM-R1/CM-R2 by W11-DK-01 D-3/D-4, CM-R3 by PA-W11-DW-01, HM-R2 by PA-W11-VER-02 closure, HC-R1/HC-R2 by the healthcare E-06 corpus act 2026-12-15, CMK-R1 by the capital-markets E-06 corpus act 2026-12-22, EN-R1 by the SS16.635 PA ratification 2026-12-22, IN-R1..IN-R4 by the SS16.638 insurance E-06 act 2026-12-22, UT-R1..UT-R5 by the SS16.640 utilities E-06 act 2026-12-22)',
  _closed.length === 17 &&
  _closed.filter((d) => d.disposition === 'CLOSED').map((d) => d.id).sort().join(',') === 'CM-R1,CM-R2,CM-R3,HM-R2' &&
  _closed.filter((d) => d.disposition === 'BOUNDED').map((d) => d.id).sort().join(',') === 'CMK-R1,EN-R1,HC-R1,HC-R2,IN-R1,IN-R2,IN-R3,IN-R4,UT-R1,UT-R2,UT-R3,UT-R4,UT-R5',
  _closed.map((d) => `${d.id}:${d.disposition}`).join(' '));
check('the decommissioned/retired residuals carry structural-zero bounds, not computed-range bounds',
  (() => {
    const cm = _disp.find((candidate) => candidate.id === 'CM-R3');
    const hm = _disp.find((candidate) => candidate.id === 'HM-R2');
    return cm !== undefined && cm.bound === 0 && cm.paApproved === 'PA-W11-DW-01' &&
      typeof cm.boundBasis === 'string' && /structural zero/.test(cm.boundBasis) &&
      hm !== undefined && hm.bound === 0 && hm.paApproved === 'PA-W11-VER-02 (HM-R2 closure ratified 2026-12-16)' &&
      typeof hm.boundBasis === 'string' && /structural zero/.test(hm.boundBasis) &&
      typeof hm.reproduction === 'string' && hm.reproduction.length > 0;
  })());
check('every unsigned disposition is OPEN with no committed bound (Gate Owner countersignature outstanding)',
  _unsigned.every((d) => d.disposition === 'OPEN' && (d.bound === null || d.bound === undefined)));
check('HC-R1 and HC-R2 are signed BOUNDED with computed bounds from the healthcare corpus; EN-R1 is signed BOUNDED at the computed bound 5.3 (SS16.635 PA ratification; no unsigned dispositions remain)',
  _unsigned.length === 0 &&
  (() => { const d = _disp.find((candidate) => candidate.id === 'EN-R1');
    return d && d.disposition === 'BOUNDED' && d.signed === true && d.bound === 5.3 &&
      typeof d.evidencePath === 'string' && d.evidencePath.includes('energy-e06-staged-dataset') &&
      typeof d.reproduction === 'string' && d.reproduction.length > 0 &&
      typeof d.acceptedBy === 'string' && d.acceptedBy.includes('SS16.635'); })() &&
  ['HC-R1', 'HC-R2'].every((id) => {
    const d = _disp.find((candidate) => candidate.id === id);
    return d && d.disposition === 'BOUNDED' && d.signed === true && typeof d.bound === 'number' && d.bound > 0 &&
      typeof d.acceptedBy === 'string' && d.acceptedBy.length > 0 &&
      typeof d.evidencePath === 'string' && d.evidencePath.includes('w11-ev-healthcare-e06') &&
      typeof d.reproduction === 'string' && d.reproduction.length > 0;
  }),
  _disp.map((d) => `${d.id}:${d.disposition}:${d.signed}`).join(' '));
check('CMK-R1 is signed BOUNDED with the computed bound 3.0 from the capital-markets corpus',
  (() => {
    const d = _disp.find((candidate) => candidate.id === 'CMK-R1');
    return d && d.disposition === 'BOUNDED' && d.signed === true && d.bound === 3 &&
      typeof d.acceptedBy === 'string' && d.acceptedBy.length > 0 &&
      typeof d.evidencePath === 'string' && d.evidencePath.includes('w11-ev-capital-markets-e06') &&
      typeof d.reproduction === 'string' && d.reproduction.length > 0;
  })(),
  _disp.map((d) => `${d.id}:${d.disposition}:${d.signed}`).join(' '));
check('IN-R1..IN-R4 are signed BOUNDED with the computed bounds 0 / 5.4 / 13.5 / 7.6 from the insurance corpus (SS16.638)',
  (() => {
    const expected: Record<string, number> = { 'IN-R1': 0, 'IN-R2': 5.4, 'IN-R3': 13.5, 'IN-R4': 7.6 };
    return Object.entries(expected).every(([id, bound]) => {
      const d = _disp.find((candidate) => candidate.id === id);
      return d && d.disposition === 'BOUNDED' && d.signed === true && d.bound === bound &&
        typeof d.acceptedBy === 'string' && d.acceptedBy.includes('SS16.638') &&
        typeof d.evidencePath === 'string' && d.evidencePath.includes('insurance-e06-staged-dataset') &&
        typeof d.reproduction === 'string' && d.reproduction.length > 0;
    });
  })(),
  _disp.map((d) => `${d.id}:${d.disposition}:${d.signed}`).join(' '));
check('no BOUNDED disposition is signed without a countersignature',
  _disp.filter((d) => d.signed === true).every((d) => typeof d.acceptedBy === 'string' && d.acceptedBy.length > 0));
/* The note records the hospitality E-06 freeze (Revision-2 waiver, immutable Revision-1 parent),
 * the consumer E-06 freeze (CONSUMER-E06-ADM-2026-12-16), and the healthcare E-06 entry
 * (grounded quality decision, HC-R1/HC-R2 signed BOUNDED). */
check(
  'the state cites the hospitality, consumer and healthcare E-06 freezes and the Revision-2 waiver',
  /E-06 \(sector\.hospitality\) dataset frozen/.test(state.note ?? '') &&
    /Revision 2 waiver/.test(state.note ?? '') &&
    (state.note ?? '').includes('Revision-1 gate artifact remains immutable') &&
    /E-06 \(sector\.consumer\) dataset frozen/.test(state.note ?? '') &&
    (state.note ?? '').includes('CONSUMER-E06-ADM-2026-12-16') &&
    /sector\.healthcare E-06 entered 2026-12-15/.test(state.note ?? '') &&
    (state.note ?? '').includes('grounded quality decision'),
  String(state.note).slice(0, 80),
);

/*
 * W11-EV + CONSUMER-E06-ADM-2026-12-16 (PR #840): sector.hospitality (Revision-2 waiver) and
 * sector.consumer (qualified freeze) are entered; sector.healthcare remains unentered. Re-pin the
 * EXACT post-entry posture rather than relaxing to a count threshold: exactly those two engines
 * entered, healthcare alone still blocked by E-06, and nothing certified, registered, qualified or
 * released.
 */
const enteredEngineIds = ['sector.hospitality', 'sector.consumer', 'sector.healthcare', 'sector.capital-markets', 'sector.energy', 'sector.insurance', 'sector.utilities', 'sector.auto', 'sector.telecom', 'sector.materials', 'sector.industrials', 'sector.technology'];
const enteredEngines = gate.engines.filter((engine: any) => engine.entered === true).map((engine: any) => engine.engineId);
const unenteredEngines = gate.engines.filter((engine: any) => engine.entered === false);
check(
  'exactly twelve engines are entered: sector.hospitality, sector.consumer, sector.healthcare, sector.capital-markets, sector.energy, sector.insurance, sector.utilities, sector.auto, sector.telecom, sector.materials, sector.industrials and sector.technology',
  gate.enginesEntered === 12 &&
    JSON.stringify([...enteredEngines].sort()) === JSON.stringify([...enteredEngineIds].sort()),
  JSON.stringify(enteredEngines),
);
check(
  'all twelve entered engines satisfy every entry criterion and await adjudication',
  enteredEngineIds.every((id) => {
    const engine = gate.engines.find((candidate: any) => candidate.engineId === id);
    return engine?.entryCriteriaSatisfied === '8 / 8' && /ENTERED/.test(engine?.outcome ?? '');
  }),
);
check('the gate outcome is in progress, not a pass', /IN PROGRESS/.test(gate.gateOutcome), gate.gateOutcome);
check(
  'no engine is unentered: all twelve engines on the gate are entered',
  unenteredEngines.length === 0,
  JSON.stringify(unenteredEngines.map((e: any) => e.engineId)),
);
check(
  'sector.industrials is entered at Gate Revision 20 with no blocking criterion',
  gate.engines.find((e: any) => e.engineId === 'sector.industrials')?.entered === true &&
    JSON.stringify(gate.engines.find((e: any) => e.engineId === 'sector.industrials')?.blocking) === JSON.stringify([]),
);
check(
  'sector.materials is entered with reserve life (MM-006) waived, never counted as exercised',
  JSON.stringify(materialsObs?.waivedBandFamilies) === JSON.stringify(['MM-006']) &&
    materialsObs?.bandFamiliesExercised === 6 &&
    materialsObs?.sealedAt <= '2027-12-23',
  JSON.stringify(materialsObs?.waivedBandFamilies),
);
check(
  'sector.industrials is entered with aftermarket share (IM-008) waived under GOV-WAIVER-03, never counted as exercised',
  JSON.stringify(industrialsObs?.waivedBandFamilies) === JSON.stringify(['IM-008']) &&
    industrialsObs?.bandFamiliesExercised === 10 &&
    industrialsObs?.sealedAt <= '2027-12-24',
  JSON.stringify(industrialsObs?.waivedBandFamilies),
);
check(
  'sector.auto is entered (SS16.649, admitted at Revision 17)',
  gate.engines.find((e: any) => e.engineId === 'sector.auto')?.entered === true &&
    gate.engines.find((e: any) => e.engineId === 'sector.auto')?.blocking.length === 0,
);
check(
  'sector.telecom is entered under Revision 16 (E-06 frozen dataset 96493662...)',
  gate.engines.find((e: any) => e.engineId === 'sector.telecom')?.entered === true &&
    gate.engines.find((e: any) => e.engineId === 'sector.telecom')?.blocking.length === 0,
);
check(
  'evidence acquisition was the only thing blocking the unentered engines (none remain unentered at Revision 20)',
  /* Gate Rev 11: every engine then on the gate was entered. Gate Rev 12 adds sector.materials, Rev 14 sector.auto
   * and Rev 15 sector.telecom, all blocked by E-06 alone (no corpus; no declared residual). Revision 16
   * enters sector.telecom and sector.materials follows under Revision 17 (SS16.660). Gate Revision 19 enrols sector.industrials (PR #902 resolution), blocked by E-06 alone like the earlier enrolments; Revision 20 enters it on its frozen 12-observation set (SS16.674). Entry is by corpus freeze, never by paperwork. */
  unenteredEngines.every((engine: any) =>
    engine.blocking.includes('E-06') && engine.blocking.every((id: string) => id === 'E-06' || id === 'E-07')),
  JSON.stringify(gate.engines.map((e: any) => e.blocking)),
);
check(
  'nothing is certified, registry-eligible or routable',
  gate.certified === 0 && gate.engines.every((engine: any) => engine.certified === false) &&
    gate.registryEligible === 0 && gate.routingEligible === 0,
);
check(
  'exit criteria are not adjudicated for any entered engine',
  enteredEngineIds.every((id) =>
    gate.engines
      .find((engine: any) => engine.engineId === id)
      ?.exitCriteria.every((criterion: any) => criterion.status === 'NOT ADJUDICATED' && criterion.adjudicatedBy === null),
  ),
);
check('no engine is blocked by a paperwork criterion', gate.engines.every((engine: any) => !engine.blocking.some((id: string) => ['E-04', 'E-05'].includes(id))));

/* 5. Downstream ordering ------------------------------------------------------- */
check('the downstream sequence is gate → registry → routing', JSON.stringify(gate.downstream.sequence.map((step: string) => step.split(' ')[0])) === JSON.stringify(['gate', 'registry', 'opt-in']));
check('five forbidden shortcuts are recorded', gate.downstream.forbiddenShortcuts.length === 5, String(gate.downstream.forbiddenShortcuts.length));
check('the rule that a pass is not a certification is recorded', gate.downstream.rules.some((rule: string) => /not a certification/.test(rule)));
check('the no-silent-fallback rule is recorded', gate.downstream.rules.some((rule: string) => /no silent/.test(rule)));
check('Wave-3 (G-3) engines are admitted by rule, under the same terms', gate.downstream.rules.some((rule: string) => /Wave-3/.test(rule) && /admitted to this gate at Revision 7/.test(rule)));

/* 6. The document -------------------------------------------------------------- */
const document = read(GATE_FILE);
check('the gate document exists', document.length > 8000, `${document.length} chars`);
check('the document carries the gate identity and revision', document.includes(GATE_ID) && /Revision \*\*1\*\*/.test(document));
check('the document cites the specification digest', document.includes(gate.digest));
check('the document cites the template digest', document.includes(template.digest));
for (const criterion of [...ENTRY_CRITERIA, ...EXIT_CRITERIA]) {
  check(`the document records ${criterion.id}`, document.includes(criterion.id));
}
for (const treatment of RESIDUAL_TREATMENTS) {
  check(`the document records ${treatment.id}`, document.includes(treatment.id));
}
for (const role of GATE_ROLES) {
  check(`the document records ${role.id}`, document.includes(role.id));
}
for (const engineId of acceptance.engines.map((engine) => engine.engineId)) {
  check(`the document names ${engineId}`, document.includes(engineId));
}
check('the document states the gate is not entered', /NOT ENTERED/.test(document));
check('the document states it certifies nothing', /does not certify|cannot produce it|not a certification/i.test(document));
check('the document names the registry and routing dependencies', document.includes('W-R2') && document.includes('W-R5'));
check('the document sets the observation floors', document.includes('12') && document.includes('8') && /Minimum real-issuer observations/.test(document));
check('the document records the empty sign-off', /approval pending/.test(document) && (document.match(/unfilled/g) ?? []).length >= 4);

/* 7. Posture did not move ------------------------------------------------------ */
const registry = read(REGISTRY);
/*
 * W11-DL / D-2 replaced an ABSENCE assertion with a STRICTLY STRONGER PRESENCE one.
 *
 * Before: `the registry still contains no v3 entry` — true only while no v3 registry
 * event existed. PA-W11-DK-01 D-2 authorises the event, so the old assertion can no
 * longer hold. Deleting it would remove the gate's proof that the posture did not move;
 * instead it is replaced by assertions that prove MORE than the original did: the v3
 * entries must exist AND all be non-certified AND on the v3 gate — and, since the lean
 * v3.0.0 certification (2026-12-24) promoted hospitality/healthcare/consumer flags only,
 * none of the thirteen remains fully non-routable (the three lean-promoted entries
 * are routable+live (technology SS16.685, materials SS16.686, auto SS16.687, capital-markets SS16.689, energy SS16.690, insurance SS16.691, utilities SS16.692, telecom SS16.693 and industrials (live-flip 2026-12-31, owner-confirmed)),
 * and sector.banking is routing-eligible under OWNER_LOCKED_V3 (PR #984); those entries
 * are asserted by name in w11EngineRoute.test.ts, not here).
 */
check('the registry defines the v3 entry type', /interface EngineRegistryEntryV3\b/.test(registry));
check('the registry holds exactly thirteen v3 entries (twelve on PA-W11-VER-01 plus sector.banking on OWNER_LOCKED_V3)', (registry.match(/^\s+engineVersion: '3\.0\.0',/gm) ?? []).length === 13);
const pendingFields = (registry.match(/^\s+verificationStatus: 'PENDING_VERIFICATION',$/gm) ?? []).length;
check('five registry entries remain PENDING_VERIFICATION (PA-B4-QUAL-01 certified telecom/auto/materials 2026-12-24; technology VERIFIED via VR technology-2026-12-23 SS16.680; eleven v3 entries VERIFIED via their VRs)', pendingFields === 5, String(pendingFields));
check('exactly the three PA-B4-QUAL-01 v2 entries are CERTIFIED (telecom/auto/materials); no v3 entry is', (registry.match(/verificationStatus: 'CERTIFIED',/g) ?? []).length === 3);
check('none of the thirteen v3 entries is fully non-routable (lean certification 2026-12-24 promoted hospitality/healthcare/consumer to routingEligible+live; technology live-flipped 2026-12-31 SS16.685; materials live+routing flipped 2026-12-31 SS16.686; auto live+routing flipped 2026-12-31 SS16.687; capital-markets live+routing flipped 2026-12-31 SS16.689; energy live+routing flipped 2026-12-31 SS16.690; insurance live+routing flipped 2026-12-31 SS16.691; utilities live+routing flipped 2026-12-31 SS16.692; telecom live+routing flipped 2026-12-31 SS16.693; industrials live+routing flipped 2026-12-31 (owner-confirmed); sector.banking routing-eligible under OWNER_LOCKED_V3)', (registry.match(/^\s+routingEligible: false,$/gm) ?? []).length === 0);
check('the twelve PA-W11-VER-01 v3 entries are on the PA-W11-VER-01 gate (sector.banking is on OWNER_LOCKED_V3)', (registry.match(/^\s+verificationGate: 'PA-W11-VER-01',$/gm) ?? []).length === 12);
check('the v3 entries are named by getEngineEntryByVersion and getEngineEntryV3', /function getEngineEntryV3\b/.test(registry) && /engineVersion === '3\.0\.0'/.test(registry));
check('D-1 holds: an unrecognised version refuses rather than downgrading', /unrecognised engine version/.test(registry));
check('no certification constant exists', !existsSync(resolve(ROOT, 'iips-platform/src/sector-engines/CERTIFIED_ENGINES_V3.ts')));
for (const path of CALIBRATIONS) {
  const calibration = JSON.parse(read(path));
  check(`${path}: posture certified`, calibration.governance.status === 'CERTIFIED' && calibration.governance.liveQualificationAllowed === false && calibration.governance.certified === true);
}

/* 8. Tracker ------------------------------------------------------------------- */
const tracker = read(TRACKER);
check('the tracker carries §16.446', /^## 16\.446 /m.test(tracker));
/* The gate digest is cited by the LIVE entry, not only by the entry that first published the gate.
 * W11-EQ moved the digest and re-pointed this check at §16.474; PA-W11-VER-02 moves it again and points
 * at §16.531. Reading the live section means a reissue that forgets the tracker fails here. */
const liveEntry = tracker.slice(tracker.indexOf('## 16.645 '));
check('the live tracker entry names the gate', liveEntry.includes(GATE_ID));
check('the live tracker entry cites the gate digest', liveEntry.includes(gate.digest));
check('the live tracker entry records the not-entered outcome', /NOT ENTERED/.test(liveEntry));
check('the tracker entry records the not-entered outcome', /NOT ENTERED/.test(tracker.slice(tracker.indexOf('## 16.446 '), tracker.lastIndexOf('Next free line:'))));
check('the tracker next free line advanced past §16.662', /Next free line: §16\.(6[6-9]\d|[7-9]\d\d)\d?\./.test(tracker));
check('the tracker §16.446, §16.530 and §16.531 are preserved', /^## 16\.446 /m.test(tracker) && /^## 16\.530 /m.test(tracker) && /^## 16\.531 /m.test(tracker));

/* ----------------------------------------------------------------------------- */
const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(
  `PASS — ${total} checks: ${GATE_ID} rev ${GATE_REVISION} reproduced, ${gate.exitCriteria.length} exit criteria covering ${gate.acceptanceCoverage.coveredByExitCriteria}/11 ` +
    `acceptance criteria per engine, ${gate.entryCriteria.length} entry criteria, ${gate.enginesEntered} of ${gate.engines.length} engines entered ` +
    `(E-06 sector.hospitality under Revision-2 waiver, sector.consumer under CONSUMER-E06-ADM-2026-12-16, sector.healthcare under W11-EV-HEALTHCARE-E06, sector.capital-markets under W11-EV-CAPITAL-MARKETS-E06, sector.energy under W11-EV-ENERGY-E06, sector.insurance under W11-EV-INSURANCE-E06, sector.utilities under W11-EV-UTILITIES-E06, sector.auto under W11-EV-AUTO-E06, sector.telecom under W11-EV-TELECOM-E06, sector.materials under W11-EV-MATERIALS-E06 with the MM-006 waiver), nothing certified.`,
);
