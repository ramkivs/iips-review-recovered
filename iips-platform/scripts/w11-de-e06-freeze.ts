#!/usr/bin/env tsx
/**
 * W11-EV — **freeze** the `E-06` hospitality dataset and enter the gate.
 *
 * Writes:
 *   1. `docs/integration/artifacts/w11-de-2026-12-04/e06-frozen-dataset.json` — the pinned set, its
 *      per-record provenance and the `datasetDigest`.
 *   2. `docs/integration/artifacts/w11-de-2026-12-04/verification-state.json` — the **state of record**,
 *      updated so `sector.hospitality` carries the frozen digest and the gate can evaluate it.
 *
 * Refuses to run if:
 *   - `verification-gate.json` does not reproduce from source (Revision 1 has drifted);
 *   - `verification-gate-rev2-waiver.json` does not cite the current Revision-1 digest;
 *   - any of the 12 artifacts fails seal, admissibility, audit or digest reproduction;
 *   - `gopMargin` is populated anywhere, or the NA/band-family invariants do not hold;
 *   - Revision-2 evaluation still reports a shortfall for `E-06`.
 *
 * Never touches `verification-gate.json` or the Revision-2 waiver.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { stableStringify } from './lib/w11dcEvidence';
import {
  archivedRevision1Gate,
  buildFrozenDataset,
  buildVerificationGate,
  GATE_REVISION,
  e06Revision2,
  frozenObservationState,
  GATE_ARTIFACT,
  GATE_REVISION_2_ARTIFACT,
  OBSERVATION_FLOORS,
} from './lib/w11deGate';
import { HOSPITALITY_BAND_FAMILIES } from '../src/qualification/observations/engineMapping';

const REPO = resolve(import.meta.dirname, '../..');
const ARTIFACTS = resolve(REPO, 'docs/integration/artifacts');
const FROZEN_ARTIFACT = 'docs/integration/artifacts/w11-de-2026-12-04/e06-frozen-dataset.json';
const STATE_ARTIFACT = 'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json';

const FAMILY_OF_FIELD: Record<string, string> = {
  debtEbitda: 'HM-003-leverage',
  occupancy: 'HM-005-occupancy',
  revpar: 'HM-007-revpar',
  gopMargin: 'HM-008-gop',
  revparGrowth: 'HM-009-revpar-growth',
  feeMix: 'HM-010-fee-mix',
  ebitdaMargin: 'HM-011-ebitda-margin',
  roic: 'HM-012-roic',
};

const FROZEN_AT = '2026-12-12';
/* The freeze date and authority are those of the ORIGINAL W11-EV freeze. PA-W11-DW-01 advances the gate
 * to Revision 3 and re-derives this artifact; it does not re-date a ratified freeze or re-sign it. */
const FROZEN_BY =
  'Principal / Program Authority (Ramki) — W11-EV E-06 dataset freeze, under Revision-2 waiver';

/* --- 1. The live gate must reproduce, and Revision 1 must remain archived ----------------------- */
/* PA-W11-DW-01: the live gate is Revision 3. The freeze evaluates against the LIVE specification (the
 * floor and treatments in force), and separately asserts that the archived Revision-1 parent of the
 * waiver still reproduces from its own bytes. */
const freshGate = buildVerificationGate() as unknown as Record<string, unknown>;
const liveGate = JSON.parse(readFileSync(resolve(REPO, GATE_ARTIFACT), 'utf8')) as any;
if (freshGate.digest !== liveGate.digest) {
  throw new Error(`live gate has drifted: on disk ${liveGate.digest}, fresh ${String(freshGate.digest)}`);
}
if (liveGate.revision !== GATE_REVISION) {
  throw new Error(`on-disk gate revision ${String(liveGate.revision)} is not the live ${GATE_REVISION}`);
}
const rev1 = liveGate;
const archivedRev1 = archivedRevision1Gate();

/* --- 2. Revision-2 waiver must cite ITS parent of record --------------------------------------- */
/* PA-W11-DW-01: the live gate is Revision 3, so `rev1.digest` is no longer the waiver's parent. The
 * waiver was ratified against the Revision-1 gate `1c4d3be5…`, archived byte-for-byte. The freeze
 * therefore validates the waiver against that archive, not against the live specification — otherwise a
 * revision bump would silently demand that a ratified historical instrument re-parent itself. */
const waiver = JSON.parse(readFileSync(resolve(REPO, GATE_REVISION_2_ARTIFACT), 'utf8')) as any;
const waiverParent = archivedRevision1Gate();
if (waiver.supersedes?.digest !== waiverParent.digest) {
  throw new Error(`Revision-2 waiver cites ${String(waiver.supersedes?.digest)}, not its parent of record ${waiverParent.digest}`);
}

/* --- 3. Load the sealed artifacts ---------------------------------------------------------------- */
const dirs = readdirSync(ARTIFACTS).filter((entry) => entry.startsWith('w11-ev-observation-')).sort();
const artifacts: any[] = [];
for (const dir of dirs) {
  const path = resolve(ARTIFACTS, dir, 'observation.json');
  if (existsSync(path)) artifacts.push(JSON.parse(readFileSync(path, 'utf8')));
}

/* --- 4. Build the freeze. Every guard inside throws rather than warns. ---------------------------- */
const frozen = buildFrozenDataset({
  artifacts,
  waiver: { revision: waiver.revision, digest: waiver.digest, supersedes: waiver.supersedes },
  frozenAt: FROZEN_AT,
  frozenBy: FROZEN_BY,
  bandFamilies: HOSPITALITY_BAND_FAMILIES,
  familyOfField: FAMILY_OF_FIELD,
  audit: { sampledRecords: 4, sampledPercent: 33.3, agreementPercent: 100, auditedAt: '2026-12-12' },
});

writeFileSync(resolve(REPO, FROZEN_ARTIFACT), stableStringify(frozen) + '\n');

/* --- 5. Evaluate against Revision 2 before touching the state ------------------------------------ */
const floor = OBSERVATION_FLOORS.find((candidate) => candidate.engineId === 'sector.hospitality')!;
const observationBlock = frozenObservationState(frozen, FROZEN_ARTIFACT);
const evaluation = e06Revision2(floor, observationBlock, archivedRev1.digest);

console.log('=== E-06 freeze ===');
console.log('  datasetDigest     :', frozen.datasetDigest);
console.log('  observations      :', frozen.counts.observations, '| distinct:', frozen.counts.distinctIssuerPeriods);
console.log('  business models   :', frozen.counts.businessModels.join(', '));
console.log('  band families     :', `${frozen.counts.bandFamiliesExercised}/8`, '(missing', frozen.counts.missingBandFamilies.join(', ') + ')');
console.log('  genuine NA        :', frozen.counts.genuineNotApplicable);
console.log('  gopMargin MISSING :', frozen.counts.gopMarginMissing, 'of', frozen.counts.observations);
console.log('  bound to waiver   :', frozen.basis.waiverDigest.slice(0, 16) + '...', `(rev ${waiver.revision})`);
console.log('  bound to gate     :', frozen.basis.gateDigest.slice(0, 16) + '...', `(rev ${waiver.supersedes.revision})`);
console.log('\n=== Revision-2 evaluation ===');
console.log('  waived            :', evaluation.waived);
console.log('  shortfalls        :', evaluation.shortfalls.length === 0 ? 'NONE' : evaluation.shortfalls.join('; '));
for (const problem of evaluation.waiverProblems) console.log('    !', problem);

if (evaluation.shortfalls.length > 0) {
  throw new Error(`refusing to enter E-06: ${evaluation.shortfalls.join('; ')}`);
}
if (!evaluation.waived) {
  throw new Error(`refusing to enter E-06: waiver not applied (${evaluation.waiverProblems.join('; ')})`);
}

/* --- 6. Update the state of record --------------------------------------------------------------- */
const state = JSON.parse(readFileSync(resolve(REPO, STATE_ARTIFACT), 'utf8')) as any;
const hasConsumerEntry = state.consumerE06Entry !== undefined;
const hasClosedHmR2 = Array.isArray(state.residualDispositions) &&
  state.residualDispositions.some((d: any) => d.id === 'HM-R2' && d.disposition === 'CLOSED');
if ((hasConsumerEntry || hasClosedHmR2) && !process.argv.includes('--force-overwrite-state')) {
  throw new Error(
    'refusing to overwrite verification-state.json: it already records downstream state ' +
      '(consumerE06Entry and/or CLOSED HM-R2) that this initial hospitality freeze script would reset. ' +
      'Pass --force-overwrite-state only for a deliberate full state rewrite.',
  );
}
const index = state.observations.findIndex((entry: any) => entry.engineId === 'sector.hospitality');
if (index < 0) throw new Error('state has no sector.hospitality observation block');
state.observations[index] = { ...state.observations[index], ...observationBlock };

state.stateStatus = 'ENTERED — sector.hospitality (E-06) frozen and returned; other engines unchanged';
state.updatedAt = FROZEN_AT;
state.updatedBy = FROZEN_BY;
state.note =
  'E-06 (sector.hospitality) dataset frozen under PA-W11-VER-01 Revision 2 waiver ' +
  `${waiver.digest} (parent Revision-1 gate ${archivedRev1.digest}; live gate Revision ${rev1.revision}). 12 distinct (issuer, periodEnd) observations, ` +
  'genuine NOT_APPLICABLE 2 (Chalet feeMix), HM-008 gopMargin MISSING on all 12 and waived from the 8/8 ' +
  'band-family floor under Revision 2. Revision-1 gate artifact remains immutable and byte-identical. ' +
  'sector.consumer and sector.healthcare are unchanged and remain unentered.';
state.revision = rev1.revision; /* still Revision 1 of the SPECIFICATION; the waiver rides alongside */
state.e06Entry = {
  engineId: 'sector.hospitality',
  datasetDigest: frozen.datasetDigest,
  frozenDatasetArtifact: FROZEN_ARTIFACT,
  waiverArtifact: GATE_REVISION_2_ARTIFACT,
  waiverDigest: waiver.digest,
  waiverRevision: waiver.revision,
  parentGateDigest: archivedRev1.digest,
  parentGateRevision: archivedRev1.revision,
  enteredAt: FROZEN_AT,
  enteredBy: FROZEN_BY,
};

writeFileSync(resolve(REPO, STATE_ARTIFACT), stableStringify(state) + '\n');

console.log('\n=== state of record ===');
console.log('  stateStatus       :', state.stateStatus);
console.log('  datasetDigest     :', state.e06Entry.datasetDigest);
console.log('  waiver            :', state.e06Entry.waiverDigest.slice(0, 16) + '...');
console.log('\nFrozen dataset :', FROZEN_ARTIFACT);
console.log('State          :', STATE_ARTIFACT);
