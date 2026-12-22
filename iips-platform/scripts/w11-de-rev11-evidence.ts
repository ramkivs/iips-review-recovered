/**
 * PA-W11-VER-01 Gate Revision 11 — Acceptance Revision 12 / Manifest Revision 16 evidence emitter
 * (sector.utilities E-06 entry under the governed NOT_APPLICABLE shapes R1-R4, PA act 2026-12-22).
 *
 * Emits the Revision 12 acceptance evidence, the Revision 12 validation evidence and the Revision 16
 * A13 pin manifest under `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22/`, and
 * writes the reissued `verification-gate.json` (Revision 11) and `verification-record-template.json`
 * (Revision 11).
 *
 * The score ladder is deliberately NOT re-emitted: Revision 10
 * (`w11-de-pa-w11-ver-01-rev7-2026-12-21/ratified-score-ladder-rev10.json`) is unchanged — the R1-R4
 * guard extension touches no calibration, threshold or score value — and remains the live ladder.
 * Re-emitting identical bytes under a Rev11 path would only fork the record.
 *
 * Never mutates frozen history: Acceptance Rev 11 / Manifest Rev 15 (Rev10 directory), Acceptance
 * Rev 10 + Ladder Rev 10 (Rev7 directory), Acceptance Rev 9 / Manifest Rev 14 (Rev5 directory),
 * Acceptance Rev 8 / Manifest Rev 13 (Rev4 directory), the archived gate Revisions
 * 1/3/4/5/6/7/8/9/10, or the Revision 2 waiver. Revision 10 was archived byte-for-byte as
 * `verification-gate-rev10-4db369a9.json` before this emitter first ran.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev11-evidence.ts
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  buildAcceptanceEvidence,
  buildValidationEvidence,
  buildPinManifestCurrentV16,
  stableStringify,
} from './lib/w11dcEvidence';
import {
  ARTIFACTS_W11DE_REV11,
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
  const manifest = buildPinManifestCurrentV16();

  writeJson(`${ARTIFACTS_W11DE_REV11}/v3-acceptance-evidence-rev12.json`, acceptance);
  writeJson(`${ARTIFACTS_W11DE_REV11}/validation-evidence-rev12.json`, validation);
  writeJson(`${ARTIFACTS_W11DE_REV11}/v3-a13-pin-manifest-rev16.json`, manifest);

  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 11 / Acceptance Revision 12 / Manifest Revision 16 emitted:');
  console.log(`  acceptance rev 12 : ${acceptance.digest} (${acceptance.counts.pass}/${acceptance.counts.criteria})`);
  console.log(`  validation rev 12 : ${validation.digest}`);
  console.log(`  manifest rev 16   : ${manifest.digest} (${manifest.entries.length} entries, ${manifest.barrels} barrels)`);
  console.log(`  ladder rev 10     : unchanged (2e512564…), not re-emitted`);
  console.log(`  gate rev 11       : ${gate.digest}`);
  console.log(`  template rev 11   : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/7`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
