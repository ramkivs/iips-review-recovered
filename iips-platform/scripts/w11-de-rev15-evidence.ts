/**
 * PA-W11-VER-01 Gate Revision 15 — Acceptance Revision 15 / Ladder Revision 13 / Manifest Revision 19
 * evidence emitter (`sector.telecom` v3.0.0 local build enrolled, NOT ENTERED; user decision —
 * defaults approved 2026-12-23, 2026-12-23).
 *
 * Emits the Revision 15 acceptance and validation evidence, the Revision 13 score ladder and the
 * Revision 19 A13 pin manifest under `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23/`,
 * and writes the reissued `verification-gate.json` and `verification-record-template.json` (Revision 15).
 *
 * Never mutates frozen history: earlier generations, the archived gate revisions or the Revision 2
 * waiver. Revision 14 of the gate was archived byte-for-byte as `verification-gate-rev14-71e8b9aa.json`
 * before this emitter first ran.
 *
 * `verification-state.json` must already record Revision 15: it is edited by hand, never written here.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev15-evidence.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  buildAcceptanceEvidence,
  buildValidationEvidence,
  buildScoreLadder,
  buildPinManifestCurrentV19,
  stableStringify,
} from './lib/w11dcEvidence';
import {
  ARTIFACTS_W11DE_REV15,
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
  const manifest = buildPinManifestCurrentV19();

  writeJson(`${ARTIFACTS_W11DE_REV15}/v3-acceptance-evidence-rev15.json`, acceptance);
  writeJson(`${ARTIFACTS_W11DE_REV15}/validation-evidence-rev15.json`, validation);
  writeJson(`${ARTIFACTS_W11DE_REV15}/ratified-score-ladder-rev13.json`, ladder);
  writeJson(`${ARTIFACTS_W11DE_REV15}/v3-a13-pin-manifest-rev19.json`, manifest);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 15 / Acceptance Revision 15 / Ladder Revision 13 / Manifest Revision 19 emitted:');
  console.log(`  acceptance rev 15 : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  validation rev 15 : ${validation.digest}`);
  console.log(`  ladder rev 13     : ${ladder.digest}`);
  console.log(`  manifest rev 19   : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels)`);
  console.log(`  gate rev 15       : ${gate.digest}`);
  console.log(`  template rev 15   : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/${gate.engines.length}`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
