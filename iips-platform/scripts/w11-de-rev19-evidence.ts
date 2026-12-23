/**
 * PA-W11-VER-01 Gate Revision 19 evidence emitter: `sector.technology` v3.0.0 admitted with its frozen set.
 *
 * Emits Acceptance and Validation Revision 16, score ladder Revision 14 and pin manifest Revision 23 under
 * `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-23/`, then rewrites `verification-gate.json` and
 * `verification-record-template.json`. Revision 18 of the gate was archived byte-for-byte before the first run.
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

  console.log('PA-W11-VER-01 Revision 19 / Acceptance Revision 16 / Ladder Revision 14 / Manifest Revision 23 emitted:');
  console.log(`  acceptance rev 16 : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  validation rev 16 : ${validation.digest}`);
  console.log(`  ladder rev 14     : ${ladder.digest}`);
  console.log(`  manifest rev 23   : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels)`);
  console.log(`  gate rev 19       : ${gate.digest}`);
  console.log(`  template rev 19   : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/${gate.engines.length}`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
