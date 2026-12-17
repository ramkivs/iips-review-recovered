/**
 * PA-W11-VER-01 Gate Revision 5 — Acceptance Revision 9 / A13 Manifest Revision 14 evidence emitter.
 *
 * Emits the four Revision 9 / Revision 14 evidence artifacts under
 * `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/` and writes the reissued
 * `verification-gate.json` (Revision 5) and `verification-record-template.json` (Revision 5).
 *
 * Never mutates frozen Revision 8 / Revision 13 (`w11-de-pa-w11-ver-01-rev4-2026-12-17/`),
 * archived Gate Revision 4 (`verification-gate-rev4-cc895e26.json`), archived Gate Revision 3,
 * archived Gate Revision 1, or the Revision 2 waiver.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev5-evidence.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  buildAcceptanceEvidence,
  buildPinManifestCurrentV14,
  buildScoreLadder,
  buildValidationEvidence,
  stableStringify,
} from './lib/w11dcEvidence';
import {
  ARTIFACTS_W11DE_REV5,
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
  const manifest = buildPinManifestCurrentV14();
  const ladder = buildScoreLadder();
  const validation = buildValidationEvidence();

  writeJson(`${ARTIFACTS_W11DE_REV5}/v3-acceptance-evidence-rev9.json`, acceptance);
  writeJson(`${ARTIFACTS_W11DE_REV5}/v3-a13-pin-manifest-rev14.json`, manifest);
  writeJson(`${ARTIFACTS_W11DE_REV5}/ratified-score-ladder-rev9.json`, ladder);
  writeJson(`${ARTIFACTS_W11DE_REV5}/validation-evidence-rev9.json`, validation);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 5 / Acceptance Revision 9 / Manifest Revision 14 emitted:');
  console.log(`  acceptance rev 9 : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  manifest rev 14  : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels)`);
  console.log(`  ladder rev 9     : ${ladder.digest}`);
  console.log(`  validation rev 9 : ${validation.digest}`);
  console.log(`  gate rev 5       : ${gate.digest}`);
  console.log(`  template rev 5   : ${template.digest}`);
}

main();
