#!/usr/bin/env tsx
/**
 * W11-DE — publish the `PA-W11-VER-01` V3 verification gate.
 *
 * Writes three files into `docs/integration/artifacts/w11-de-2026-12-04/`:
 *
 *   1. `verification-gate.json` — the **specification**: 8 entry criteria, 13 exit criteria mapped onto the
 *      33 acceptance criteria, 4 named role slots, the W-R4 observation floors and the residual treatments.
 *      Rewritten on every run from `scripts/lib/w11deGate.ts`, so the document and the machine-readable
 *      specification cannot drift.
 *   2. `verification-record-template.json` — the record a verifier fills in per engine. Written once; a later
 *      run leaves an existing file alone, because a filled record must never be silently reset.
 *   3. `verification-state.json` — the **state of record**: who is named, whether the candidate is frozen,
 *      how many real observations exist, which residual dispositions are signed. Written only when absent.
 *
 * The gate is authored, not entered: publishing it cannot and does not certify anything.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { stableStringify } from './lib/w11dcEvidence';
import {
  buildVerificationGate,
  buildVerificationRecordTemplate,
  GATE_ARTIFACT,
  GATE_DATE,
  GATE_ID,
  GATE_REVISION,
  OBSERVATION_FLOORS,
  RESIDUAL_TREATMENTS,
  STATE_ARTIFACT,
  TEMPLATE_ARTIFACT,
} from './lib/w11deGate';

const REPO = resolve(__dirname, '../..');
const OUT = resolve(REPO, 'docs/integration/artifacts/w11-de-2026-12-04');
mkdirSync(OUT, { recursive: true });

const gate = buildVerificationGate();
writeFileSync(resolve(REPO, GATE_ARTIFACT), `${stableStringify(gate)}\n`, 'utf8');
console.log(`gate spec        ${gate.digest}  (${GATE_ID} rev ${GATE_REVISION})`);

if (existsSync(resolve(REPO, TEMPLATE_ARTIFACT))) {
  console.log('record template  left as found (an existing template or filled record is never reset)');
} else {
  const template = buildVerificationRecordTemplate();
  writeFileSync(resolve(REPO, TEMPLATE_ARTIFACT), `${stableStringify(template)}\n`, 'utf8');
  console.log(`record template  ${template.digest}`);
}

if (existsSync(resolve(REPO, STATE_ARTIFACT))) {
  console.log('state of record  left as found (state is edited by the verifier, not regenerated)');
} else {
  /* The empty state is a statement, not a placeholder: every slot it leaves blank is a blocking condition. */
  const state = {
    gateId: GATE_ID,
    revision: GATE_REVISION,
    stateStatus: 'SPECIFICATION ONLY — GATE NOT ENTERED',
    updatedAt: GATE_DATE,
    updatedBy: 'W11-DE (publication of the gate)',
    candidate: {
      frozen: false,
      sha: '',
      frozenBy: '',
      frozenAt: '',
      artifacts: {
        acceptance: 'docs/integration/artifacts/w11-dd-2026-12-04/v3-acceptance-evidence.json',
        manifest: 'docs/integration/artifacts/w11-dd-2026-12-04/v3-a13-pin-manifest-rev2.json',
        ladder: 'docs/integration/artifacts/w11-dd-2026-12-04/ratified-score-ladder.json',
        validation: 'docs/integration/artifacts/w11-dd-2026-12-04/validation-evidence.json',
      },
    },
    roles: [
      { id: 'R-GATE', title: 'Gate Owner', holder: 'Principal / Program Authority (Ramki)', filled: true, independenceAttested: false },
      { id: 'R-VERIFY', title: 'Independent Verifier', holder: '', filled: false, independenceAttested: false },
      { id: 'R-DATA', title: 'Data Steward', holder: '', filled: false, independenceAttested: false },
      { id: 'R-SECTOR', title: 'Sector Reviewer', holder: '', filled: false, independenceAttested: false },
    ],
    observations: OBSERVATION_FLOORS.map((floor) => ({
      engineId: floor.engineId,
      realIssuerObservations: 0,
      fiscalYears: 0,
      bandFamiliesExercised: 0,
      datasetDigest: '',
      evidencePath: '',
      estimatedObservations: 0,
      auditSamplePercent: 0,
      auditAgreementPercent: 0,
    })),
    residualDispositions: RESIDUAL_TREATMENTS.map((treatment) => ({
      id: treatment.id,
      engineId: treatment.engineId,
      disposition: 'OPEN',
      bound: null,
      acceptedBy: '',
      signed: false,
      evidencePath: '',
    })),
    note:
      'Operating-metric records are 0 on the installed dataset (S4-R6, IID-S4-R6-OPERATING-METRICS-2026-11-18.md). No real-issuer observation exists yet, so the W-R4 floors cannot be met and the gate cannot be entered.',
  };
  writeFileSync(resolve(REPO, STATE_ARTIFACT), `${stableStringify(state)}\n`, 'utf8');
  console.log('state of record  written: all four role slots and all six residual dispositions open');
}

console.log(`outcome          ${gate.gateOutcome} · ${gate.enginesEntered} of ${gate.engines.length} engines entered · ${gate.registryEligible} registry-eligible`);
for (const engine of gate.engines) {
  console.log(`  ${engine.engineId}: ${engine.outcome} (${engine.entryCriteriaSatisfied} entry criteria) blocking ${engine.blocking.join(', ')}`);
}
