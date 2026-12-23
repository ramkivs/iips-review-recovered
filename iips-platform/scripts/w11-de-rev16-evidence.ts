/**
 * PA-W11-VER-01 Gate Revision 16 — Acceptance Revision 15 / Ladder Revision 13 / Manifest Revision 19
 * evidence emitter (`sector.telecom` E-06 entered (13 frozen observations, dataset 96493662...); V-04/V-12 telecom forms;
 * user decision — defaults approved 2026-12-23, 2026-12-23).
 *
 * Emits the Revision 15 acceptance and validation evidence, the Revision 13 score ladder and the
 * Revision 19 A13 pin manifest (basis unchanged) under `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev16-2026-12-23/`,
 * and writes the reissued `verification-gate.json` and `verification-record-template.json` (Revision 16).
 *
 * Never mutates frozen history: earlier generations, the archived gate revisions or the Revision 2
 * waiver. Revision 15 of the gate was archived byte-for-byte as `verification-gate-rev15-a395d72c.json`
 * before this emitter first ran.
 *
 * `verification-state.json` must already record Revision 16 (the telecom freeze entered E-06; the revision bump is hand-edited): it is edited by hand, never written here.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev16-evidence.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  buildAcceptanceEvidence,
  buildValidationEvidence,
  buildScoreLadder,
  buildPinManifestCurrentV20,
  stableStringify,
} from './lib/w11dcEvidence';
import {
  ARTIFACTS_W11DE_REV16,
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
  const manifest = buildPinManifestCurrentV20();

  writeJson(`${ARTIFACTS_W11DE_REV16}/v3-acceptance-evidence-rev15.json`, acceptance);
  writeJson(`${ARTIFACTS_W11DE_REV16}/validation-evidence-rev15.json`, validation);
  writeJson(`${ARTIFACTS_W11DE_REV16}/ratified-score-ladder-rev13.json`, ladder);
  writeJson(`${ARTIFACTS_W11DE_REV16}/v3-a13-pin-manifest-rev20.json`, manifest);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 16 / Acceptance Revision 15 / Ladder Revision 13 / Manifest Revision 20 emitted:');
  console.log(`  acceptance rev 15 : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  validation rev 15 : ${validation.digest}`);
  console.log(`  ladder rev 13     : ${ladder.digest}`);
  console.log(`  manifest rev 20   : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels)`);
  console.log(`  gate rev 16       : ${gate.digest}`);
  console.log(`  template rev 16   : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/${gate.engines.length}`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
