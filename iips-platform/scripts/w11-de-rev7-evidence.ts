/**
 * PA-W11-VER-01 Gate Revision 7 — Acceptance Revision 10 / Ladder Revision 10 evidence emitter
 * (Phase 0: gate generalisation to the seven enrolled v3.0.0 engines).
 *
 * Emits the Revision 10 acceptance evidence, ratified-score ladder and validation evidence under
 * `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21/`, and writes the reissued
 * `verification-gate.json` (Revision 7) and `verification-record-template.json` (Revision 7).
 *
 * The A13 pin manifest is deliberately NOT re-emitted: it remains Revision 14
 * (`w11-de-pa-w11-ver-01-rev5-2026-12-17/v3-a13-pin-manifest-rev14.json`), whose builder and
 * digest Phase 0 does not touch — the Wave-3 paths were already admitted to `PIN_ROLES` there.
 * Re-emitting identical bytes under a Rev7 path would only fork the live-manifest resolution.
 *
 * Never mutates frozen history: Acceptance Rev 9 / Ladder Rev 9 / Validation Rev 9 and Manifest
 * Rev 14 (Rev5 directory), Acceptance Rev 8 / Manifest Rev 13 (Rev4 directory), the archived
 * gate Revisions 1/3/4/5/6, or the Revision 2 waiver.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev7-evidence.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  buildAcceptanceEvidence,
  buildScoreLadder,
  buildValidationEvidence,
  buildPinManifestCurrentV14,
  stableStringify,
} from './lib/w11dcEvidence';
import {
  ARTIFACTS_W11DE_REV7,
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
  const ladder = buildScoreLadder();
  const validation = buildValidationEvidence();
  const manifest = buildPinManifestCurrentV14();

  writeJson(`${ARTIFACTS_W11DE_REV7}/v3-acceptance-evidence-rev10.json`, acceptance);
  writeJson(`${ARTIFACTS_W11DE_REV7}/ratified-score-ladder-rev10.json`, ladder);
  writeJson(`${ARTIFACTS_W11DE_REV7}/validation-evidence-rev10.json`, validation);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 7 / Acceptance Revision 10 emitted:');
  console.log(`  acceptance rev 10 : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  ladder rev 10     : ${ladder.digest}`);
  console.log(`  validation rev 10 : ${validation.digest}`);
  console.log(`  manifest rev 14   : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels) — unchanged, not re-emitted`);
  console.log(`  gate rev 7        : ${gate.digest}`);
  console.log(`  template rev 7    : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/7`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
