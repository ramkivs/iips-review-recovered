/**
 * PA-W11-VER-01 Gate Revision 19 — Acceptance Revision 16 / Ladder Revision 14 / Manifest Revision 23
 * evidence emitter (`sector.industrials` v3.0.0 enrolment, IES-014 Phase 2V clone of v2.0.0;
 * PR #902 resolution onto the Gate Revision 18 line, PA instruction 2026-12-24).
 *
 * Emits the Revision 16 acceptance and validation evidence, the Revision 14 score ladder and the
 * Revision 23 A13 pin manifest under `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-24/`,
 * and writes the reissued `verification-gate.json` and `verification-record-template.json` (Revision 19).
 *
 * Never mutates frozen history: earlier generations, the archived gate revisions or the Revision 2
 * waiver. Revision 18 of the gate was archived byte-for-byte as `verification-gate-rev18-07046043.json`
 * before this emitter first ran.
 *
 * `verification-state.json` must already record Revision 19: it is edited by hand, never written here.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev19-evidence.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  buildAcceptanceEvidence,
  buildValidationEvidence,
  buildScoreLadder,
  buildPinManifestCurrentV23,
  stableStringify,
} from './lib/w11dcEvidence';
import {
  ARTIFACTS_W11DE_REV19,
  GATE_ARTIFACT,
  TEMPLATE_ARTIFACT,
  buildVerificationGate,
  buildVerificationRecordTemplate,
} from './lib/w11deGate';

const REPO = resolve(__dirname, '../..');

function writeJson(relPath: string, value: unknown): void {
  const abs = resolve(REPO, relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, `${stableStringify(value)}\n`);
}

function main(): void {
  const acceptance = buildAcceptanceEvidence();
  const validation = buildValidationEvidence();
  const ladder = buildScoreLadder();
  const manifest = buildPinManifestCurrentV23();

  writeJson(`${ARTIFACTS_W11DE_REV19}/v3-acceptance-evidence-rev16.json`, acceptance);
  writeJson(`${ARTIFACTS_W11DE_REV19}/validation-evidence-rev16.json`, validation);
  writeJson(`${ARTIFACTS_W11DE_REV19}/ratified-score-ladder-rev14.json`, ladder);
  writeJson(`${ARTIFACTS_W11DE_REV19}/v3-a13-pin-manifest-rev23.json`, manifest);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 18 / Acceptance Revision 15 / Ladder Revision 13 / Manifest Revision 22 emitted:');
  console.log(`  acceptance rev 15 : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  validation rev 15 : ${validation.digest}`);
  console.log(`  ladder rev 13     : ${ladder.digest}`);
  console.log(`  manifest rev 22   : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels)`);
  console.log(`  gate rev 18       : ${gate.digest}`);
  console.log(`  template rev 18   : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/${gate.engines.length}`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
