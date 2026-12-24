/**
 * PA-W11-VER-01 Gate Revision 21 evidence emitter: `sector.technology` v3.0.0 admitted with its frozen set, and
 * `V-12` gains a sector.technology clause.
 *
 * Emits Acceptance and Validation Revision 17, score ladder Revision 15 and pin manifest Revision 25 under
 * `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev21-2026-12-24/`, then rewrites `verification-gate.json` and
 * `verification-record-template.json`. Revision 20 of the gate was archived byte-for-byte before the first run.
 *
 * `verification-state.json` must already record Revision 21: it is edited by hand, never written here.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev21-evidence.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  buildAcceptanceEvidence,
  buildValidationEvidence,
  buildScoreLadder,
  buildPinManifestCurrentV25,
  stableStringify,
} from './lib/w11dcEvidence';
import {
  ARTIFACTS_W11DE_REV21,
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
  const manifest = buildPinManifestCurrentV25();

  writeJson(`${ARTIFACTS_W11DE_REV21}/v3-acceptance-evidence-rev17.json`, acceptance);
  writeJson(`${ARTIFACTS_W11DE_REV21}/validation-evidence-rev17.json`, validation);
  writeJson(`${ARTIFACTS_W11DE_REV21}/ratified-score-ladder-rev15.json`, ladder);
  writeJson(`${ARTIFACTS_W11DE_REV21}/v3-a13-pin-manifest-rev25.json`, manifest);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 21 emitted:');
  console.log(`  acceptance        : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  validation        : ${validation.digest}`);
  console.log(`  ladder            : ${ladder.digest}`);
  console.log(`  manifest          : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels)`);
  console.log(`  gate rev 21       : ${gate.digest}`);
  console.log(`  template rev 21   : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/${gate.engines.length}`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
