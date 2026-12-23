/**
 * PA-W11-VER-01 Gate Revision 17 — Acceptance Revision 15 / Ladder Revision 13 / Manifest Revision 21
 * evidence emitter (`sector.telecom` E-06 entered and `sector.auto` E-06 admitted (SS16.649, on main under Revision 15); nine engines entered.
 * user decision — defaults approved 2026-12-23, 2026-12-23).
 *
 * Emits the Revision 15 acceptance and validation evidence, the Revision 13 score ladder and the
 * Revision 20 A13 pin manifest (basis unchanged) under `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev17-2026-12-23/`,
 * and writes the reissued `verification-gate.json` and `verification-record-template.json` (Revision 17).
 *
 * Never mutates frozen history: earlier generations, the archived gate revisions or the Revision 2
 * waiver. Revision 16 of the gate was archived byte-for-byte as `verification-gate-rev16-4dd07b30.json`
 * before this emitter first ran.
 *
 * `verification-state.json` must already record Revision 17 (the merged E-06 entries; the revision bump is hand-edited): it is edited by hand, never written here.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev17-evidence.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  buildAcceptanceEvidence,
  buildValidationEvidence,
  buildScoreLadder,
  buildPinManifestCurrentV21,
  stableStringify,
} from './lib/w11dcEvidence';
import {
  ARTIFACTS_W11DE_REV17,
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
  const manifest = buildPinManifestCurrentV21();

  writeJson(`${ARTIFACTS_W11DE_REV17}/v3-acceptance-evidence-rev15.json`, acceptance);
  writeJson(`${ARTIFACTS_W11DE_REV17}/validation-evidence-rev15.json`, validation);
  writeJson(`${ARTIFACTS_W11DE_REV17}/ratified-score-ladder-rev13.json`, ladder);
  writeJson(`${ARTIFACTS_W11DE_REV17}/v3-a13-pin-manifest-rev21.json`, manifest);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 17 / Acceptance Revision 15 / Ladder Revision 13 / Manifest Revision 21 emitted:');
  console.log(`  acceptance rev 15 : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  validation rev 15 : ${validation.digest}`);
  console.log(`  ladder rev 13     : ${ladder.digest}`);
  console.log(`  manifest rev 21   : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels)`);
  console.log(`  gate rev 17       : ${gate.digest}`);
  console.log(`  template rev 17   : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/${gate.engines.length}`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
