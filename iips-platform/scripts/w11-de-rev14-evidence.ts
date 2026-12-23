/**
 * PA-W11-VER-01 Gate Revision 14 — Acceptance Revision 14 / Ladder Revision 12 / Manifest Revision 18
 * evidence emitter (`sector.auto` v3.0.0 enrolled, NOT ENTERED; `PA-W11-SCORE-09`, 2026-12-23).
 *
 * Emits the Revision 14 acceptance and validation evidence, the Revision 12 score ladder and the
 * Revision 18 A13 pin manifest under `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/`,
 * and writes the reissued `verification-gate.json` and `verification-record-template.json` (Revision 14).
 *
 * Never mutates frozen history: earlier generations, the archived gate revisions or the Revision 2
 * waiver. Revision 13 of the gate was archived byte-for-byte as `verification-gate-rev13-2d613483.json`
 * before this emitter first ran.
 *
 * `verification-state.json` must already record Revision 14: it is edited by hand, never written here.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev14-evidence.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  buildAcceptanceEvidence,
  buildValidationEvidence,
  buildScoreLadder,
  buildPinManifestCurrentV18,
  stableStringify,
} from './lib/w11dcEvidence';
import {
  ARTIFACTS_W11DE_REV14,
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
  const manifest = buildPinManifestCurrentV18();

  writeJson(`${ARTIFACTS_W11DE_REV14}/v3-acceptance-evidence-rev14.json`, acceptance);
  writeJson(`${ARTIFACTS_W11DE_REV14}/validation-evidence-rev14.json`, validation);
  writeJson(`${ARTIFACTS_W11DE_REV14}/ratified-score-ladder-rev12.json`, ladder);
  writeJson(`${ARTIFACTS_W11DE_REV14}/v3-a13-pin-manifest-rev18.json`, manifest);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 14 / Acceptance Revision 14 / Ladder Revision 12 / Manifest Revision 18 emitted:');
  console.log(`  acceptance rev 14 : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  validation rev 14 : ${validation.digest}`);
  console.log(`  ladder rev 12     : ${ladder.digest}`);
  console.log(`  manifest rev 18   : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels)`);
  console.log(`  gate rev 14       : ${gate.digest}`);
  console.log(`  template rev 14   : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/${gate.engines.length}`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
