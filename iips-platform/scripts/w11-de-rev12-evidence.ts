/**
 * PA-W11-VER-01 Gate Revision 12 — Acceptance Revision 13 / Ladder Revision 11 / Manifest Revision 17
 * evidence emitter (`sector.materials` v3.0.0 enrolled, NOT ENTERED; `PA-W11-SCORE-08`, 2026-12-22).
 *
 * Emits the Revision 13 acceptance evidence, the Revision 13 validation evidence, the Revision 11
 * score ladder and the Revision 17 A13 pin manifest under
 * `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/`, and writes the reissued
 * `verification-gate.json` (Revision 12) and `verification-record-template.json` (Revision 12).
 *
 * Never mutates frozen history: Acceptance/Validation Rev 12 and Manifest Rev 16 (Rev11 directory),
 * Ladder Rev 10 (Rev7 directory), earlier generations, the archived gate revisions or the Revision 2
 * waiver. Revision 11 of the gate was archived byte-for-byte as
 * `verification-gate-rev11-848b416c.json` before this emitter first ran.
 *
 * `verification-state.json` must already record Revision 12: it is edited by hand, never written here.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev12-evidence.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  buildAcceptanceEvidence,
  buildValidationEvidence,
  buildScoreLadder,
  buildPinManifestCurrentV17,
  stableStringify,
} from './lib/w11dcEvidence';
import {
  ARTIFACTS_W11DE_REV12,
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
  const manifest = buildPinManifestCurrentV17();

  writeJson(`${ARTIFACTS_W11DE_REV12}/v3-acceptance-evidence-rev13.json`, acceptance);
  writeJson(`${ARTIFACTS_W11DE_REV12}/validation-evidence-rev13.json`, validation);
  writeJson(`${ARTIFACTS_W11DE_REV12}/ratified-score-ladder-rev11.json`, ladder);
  writeJson(`${ARTIFACTS_W11DE_REV12}/v3-a13-pin-manifest-rev17.json`, manifest);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 12 / Acceptance Revision 13 / Ladder Revision 11 / Manifest Revision 17 emitted:');
  console.log(`  acceptance rev 13 : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  validation rev 13 : ${validation.digest}`);
  console.log(`  ladder rev 11     : ${ladder.digest}`);
  console.log(`  manifest rev 17   : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels)`);
  console.log(`  gate rev 12       : ${gate.digest}`);
  console.log(`  template rev 12   : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/${gate.engines.length}`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
