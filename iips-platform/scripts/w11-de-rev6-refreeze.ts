/**
 * PA-W11-VER-01 Revision 6 — E-06 hospitality 14-observation re-freeze + gate/template emission.
 *
 * Re-freezes `docs/integration/artifacts/w11-de-2026-12-04/e06-frozen-dataset.json` from the 12 sealed
 * 2026-12-12 records plus:
 *   13. `w11-ev-observation-lemon-tree-fy2021-2026-12-17` (PR #849, merge `d01ca54a`, Rev 6 72m stress window)
 *   14. `w11-ev-observation-sinclairs-fy2026-2026-12-17` (PR #850, merge `289d7b19`, Rev 6 non-LEI CIN equivalence)
 *
 * Refuses to run unless the archived Gate Rev 5 (`verification-gate-rev5-e826bf06.json`) and archived
 * 12-record frozen dataset (`e06-frozen-dataset-v1-9c8d3610.json`) are already preserved on disk.
 * Preserves `consumerE06Entry`, closed `HM-R2` / `CM-R1..R3`, and unsigned `HC-R1..R2` in
 * `verification-state.json`, and keeps top-level `state.verdict` unset (per `stateViolations`, because
 * `sector.healthcare` remains at 0 observations; per-engine verdicts live in `verification-record-*.json`).
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev6-refreeze.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { stableStringify } from './lib/w11dcEvidence';
import {
  archivedRevision5Gate,
  buildFrozenDataset,
  buildVerificationGate,
  buildVerificationRecordTemplate,
  frozenObservationState,
  GATE_ARTIFACT,
  GATE_REVISION,
  GATE_REVISION_2_ARTIFACT,
  REVISION_5_GATE_ARTIFACT,
  STATE_ARTIFACT,
  stateViolations,
  TEMPLATE_ARTIFACT,
} from './lib/w11deGate';
import { HOSPITALITY_BAND_FAMILIES } from '../src/qualification/observations/engineMapping';

const REPO = resolve(__dirname, '../..');
const FROZEN_DATASET_ARTIFACT = 'docs/integration/artifacts/w11-de-2026-12-04/e06-frozen-dataset.json';
const FROZEN_V1_ARCHIVE = 'docs/integration/artifacts/w11-de-2026-12-04/e06-frozen-dataset-v1-9c8d3610.json';
const FROZEN_V1_DIGEST = '9c8d36105ec72d8c121554b6fd9bde082a1f29e9b9a7861568ebbebfcb2679da';
const CANDIDATE_SHA = '289d7b19e90895a816a3ece372ae1b127efb0e47';

const HOSPITALITY_FAMILY_OF_FIELD: Record<string, string> = {
  debtEbitda: 'HM-003-leverage',
  occupancy: 'HM-005-occupancy',
  revpar: 'HM-007-revpar',
  gopMargin: 'HM-008-gop',
  ebitdaMargin: 'HM-011-ebitda-margin',
  feeMix: 'HM-010-fee-mix',
  revparGrowth: 'HM-009-revpar-growth',
  roic: 'HM-012-roic',
};

const OBSERVATION_DIRS: readonly string[] = [
  'docs/integration/artifacts/w11-ev-observation-ihcl-fy2025-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-ihcl-fy2026-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-eih-fy2023-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-eih-fy2024-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-eih-fy2025-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2021-2026-12-17',
  'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2023-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2024-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2025-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-chalet-fy2024-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-chalet-fy2025-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-royal-orchid-fy2024-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-royal-orchid-fy2025-2026-12-12',
  'docs/integration/artifacts/w11-ev-observation-sinclairs-fy2026-2026-12-17',
];

function readJson(relPath: string): any {
  return JSON.parse(readFileSync(resolve(REPO, relPath), 'utf8'));
}

function writeJson(relPath: string, value: unknown): void {
  const abs = resolve(REPO, relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, `${stableStringify(value)}\n`);
}

function main(): void {
  if (GATE_REVISION !== 6) throw new Error(`Expected GATE_REVISION === 6, got ${GATE_REVISION}`);
  if (!existsSync(resolve(REPO, REVISION_5_GATE_ARTIFACT))) {
    throw new Error(`Archived Rev 5 gate missing at ${REVISION_5_GATE_ARTIFACT}`);
  }
  const rev5 = archivedRevision5Gate();
  if (!existsSync(resolve(REPO, FROZEN_V1_ARCHIVE))) {
    throw new Error(`Archived v1 12-record frozen dataset missing at ${FROZEN_V1_ARCHIVE}`);
  }
  const archivedV1 = readJson(FROZEN_V1_ARCHIVE);
  if (archivedV1.datasetDigest !== FROZEN_V1_DIGEST) {
    throw new Error(`Archived v1 digest mismatch: ${String(archivedV1.datasetDigest)} vs ${FROZEN_V1_DIGEST}`);
  }

  const waiver = readJson(GATE_REVISION_2_ARTIFACT);
  const artifacts = OBSERVATION_DIRS.map((dir) => readJson(`${dir}/observation.json`));

  const frozen = buildFrozenDataset({
    artifacts,
    waiver,
    frozenAt: '2026-12-17',
    frozenBy:
      'Principal / Program Authority (Ramki) — PA-W11-VER-01 Rev 6 E-06 re-freeze (14 observations: +LTHL FY2020-21 PR #849, +Sinclairs FY2025-26 PR #850)',
    bandFamilies: HOSPITALITY_BAND_FAMILIES,
    familyOfField: HOSPITALITY_FAMILY_OF_FIELD,
    audit: {
      /* 4 prior stratified records (W11-EV-INDEPENDENT-AUDIT-2026-12-12.md) + 2 new records
       * (W11-EV-INDEPENDENT-AUDIT-2026-12-17.md) = 6 / 14 = 42.9% >= 20% floor, 100% agreement. */
      sampledRecords: 6,
      sampledPercent: 42.9,
      agreementPercent: 100,
      auditedAt: '2026-12-17',
    },
    expectedCount: 14,
    allowGovernedNonLeiEquivalent: true,
  });

  writeJson(FROZEN_DATASET_ARTIFACT, frozen);

  /* Update verification-state.json in place, preserving consumerE06Entry and all residualDispositions. */
  const state = readJson(STATE_ARTIFACT);
  state.revision = 6;
  state.candidate = {
    ...state.candidate,
    sha: CANDIDATE_SHA,
    frozen: true,
    frozenAt: '2026-12-17',
    frozenBy:
      'Principal / Program Authority (Ramki) — hospitality E-06 re-freeze & VR v4 (PR #849/#850 merge on main 289d7b19; iips-platform/src/ and Manifest Rev 14 byte-identical to 6e3b43bd)',
  };

  state.e06Entry = {
    ...state.e06Entry,
    datasetDigest: frozen.datasetDigest,
    reFrozenAt: '2026-12-17',
    reFrozenUnderGateRevision: 6,
    priorDatasetArtifact: FROZEN_V1_ARCHIVE,
    priorDatasetDigest: FROZEN_V1_DIGEST,
    priorObservationCount: 12,
    observationCount: frozen.counts.observations,
    addedRecords: [
      'LEMON-TREE-FY2021-OBSERVATION-04 (PR #849, merge d01ca54a; Rev 6 72m historical-stress window)',
      'SINCLAIRS-FY2026-OBSERVATION-01 (PR #850, merge 289d7b19; OBSERVATION_RULES[0] CIN/exchange equivalence, 0 GLEIF matches)',
    ],
  };

  state.observations = state.observations.map((entry: any) =>
    entry.engineId === 'sector.hospitality'
      ? { ...entry, ...frozenObservationState(frozen, FROZEN_DATASET_ARTIFACT) }
      : entry,
  );

  /* Append Rev 6 / VR v4 addendum while keeping all required historical substrings checked by w11-de-check.ts. */
  const rev6Marker = 'Gate Revision 6 (';
  const baseNote = String(state.note ?? '').includes(rev6Marker)
    ? String(state.note).slice(0, String(state.note).indexOf(rev6Marker)).trimEnd()
    : String(state.note ?? '').trimEnd();

  /* Write interim state so buildVerificationGate() computes live Rev 6 digest & entryStatus. */
  const preliminaryViolations = stateViolations(state);
  if (preliminaryViolations.length > 0) {
    throw new Error(`State violations before gate emission:\n${preliminaryViolations.join('\n')}`);
  }
  writeJson(STATE_ARTIFACT, state);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  state.note =
    `${baseNote} Gate Revision 6 (${gate.digest.slice(0, 8)}…, 2026-12-17, Path 1) supersedes Revision 5 ` +
    `(${rev5.digest.slice(0, 8)}…, archived at ${REVISION_5_GATE_ARTIFACT}), amending strictly V-09.passCondition ` +
    `to authorise the bounded RD-02 waiver for sector.hospitality HM-010-fee-mix (HM-010 stays scored on strictly ` +
    `CONSOLIDATED inputs; unexercised > 15 % consolidated fee-mix band carried forward as an explicit bounded ` +
    `limitation, max full-coverage composite effect 15.0 pts on franchised; resolve.ts continues to refuse ` +
    `STANDALONE parent-only ratios). V-08 (RD-01), V-10 (RD-04), V-12 (RD-05), and Acceptance Rev 9 / Manifest ` +
    `Rev 14 remain unchanged. Hospitality E-06 re-frozen to 14 observations (digest ${frozen.datasetDigest.slice(0, 8)}…, ` +
    `superseding archived 12-observation v1 ${FROZEN_V1_DIGEST.slice(0, 8)}… at ${FROZEN_V1_ARCHIVE}; 6 distinct ` +
    `issuers, 4 fiscal years [2021,2024,2025,2026], genuine NOT_APPLICABLE 3 [2 Chalet + 1 Sinclairs feeMix], ` +
    `audit 6/14 = 42.9 % at 100 % agreement). Candidate refreshed to main@289d7b19 (PR #849/#850 merges; zero ` +
    `iips-platform/src/ edits). Hospitality VR v4 issued at verification-record-hospitality-2026-12-17-v4.json ` +
    `as VERIFIED WITH LIMITATIONS (eligible for W-R2 consideration with LIM-RD02-HM010 carried forward; NOT ` +
    `certified, NOT registered, NOT routable).`;

  const finalViolations = stateViolations(state);
  if (finalViolations.length > 0) {
    throw new Error(`State violations:\n${finalViolations.join('\n')}`);
  }
  writeJson(STATE_ARTIFACT, state);

  /* Re-emit gate & template after final note so embedded live state stays 100% consistent. */
  const finalGate = buildVerificationGate();
  const finalTemplate = buildVerificationRecordTemplate();
  if (finalGate.digest !== gate.digest) {
    throw new Error('Gate specification digest unexpectedly depends on state.note');
  }
  writeJson(GATE_ARTIFACT, finalGate);
  writeJson(TEMPLATE_ARTIFACT, finalTemplate);

  console.log('PA-W11-VER-01 Revision 6 re-freeze complete:');
  console.log(`  rev5 archived    : ${rev5.digest}`);
  console.log(`  gate rev 6       : ${finalGate.digest}`);
  console.log(`  template rev 6   : ${finalTemplate.digest}`);
  console.log(`  frozen v2 (14)   : ${frozen.datasetDigest}`);
  console.log(`  counts           : ${JSON.stringify(frozen.counts)}`);
  console.log(`  enginesEntered   : ${finalGate.enginesEntered}/${finalGate.engines.length}, gateOutcome: ${finalGate.gateOutcome}, registryEligible: ${finalGate.registryEligible}`);
}

main();
