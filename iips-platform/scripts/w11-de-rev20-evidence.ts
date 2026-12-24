/**
 * PA-W11-VER-01 Gate Revision 20 — `sector.industrials` E-06 entry (Acceptance Revision 16 / Ladder
 * Revision 14 / Manifest Revision 23 basis unchanged; tracker SS16.674, PA instruction 2026-12-24).
 *
 * Emits the acceptance and validation evidence, the score ladder and the A13 pin manifest under
 * `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24/`, and writes the reissued
 * `verification-gate.json` and `verification-record-template.json` (Revision 20).
 *
 * Never mutates frozen history: earlier generations or the archived gate revisions. Revision 19 of
 * the gate was archived byte-for-byte as `verification-gate-rev19-edc45869.json` before this emitter
 * first ran.
 *
 * `verification-state.json` must already record Revision 20 with the industrials E-06 entry: it is
 * edited by hand, never written here.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev20-evidence.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  buildAcceptanceEvidence,
  buildValidationEvidence,
  buildScoreLadder,
  buildPinManifestCurrentV24,
  stableStringify,
} from './lib/w11dcEvidence';
import {
  ARTIFACTS_W11DE_REV20,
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
  const manifest = buildPinManifestCurrentV24();

  writeJson(`${ARTIFACTS_W11DE_REV20}/v3-acceptance-evidence-rev16.json`, acceptance);
  writeJson(`${ARTIFACTS_W11DE_REV20}/validation-evidence-rev16.json`, validation);
  writeJson(`${ARTIFACTS_W11DE_REV20}/ratified-score-ladder-rev14.json`, ladder);
  writeJson(`${ARTIFACTS_W11DE_REV20}/v3-a13-pin-manifest-rev24.json`, manifest);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 20 emitted:');
  console.log(`  acceptance        : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  validation        : ${validation.digest}`);
  console.log(`  ladder            : ${ladder.digest}`);
  console.log(`  manifest          : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels)`);
  console.log(`  gate rev 20       : ${gate.digest}`);
  console.log(`  template rev 20   : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/${gate.engines.length}`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
