/**
 * PA-W11-VER-01 Gate Revision 13 — specification reissue for the `sector.materials` form of `V-12`
 * (plan decision D4, 2026-12-23).
 *
 * Writes the reissued `verification-gate.json` (Revision 13) and `verification-record-template.json`
 * (Revision 13) only. No basis artifact moves: Acceptance and Validation Revision 13, Ladder Revision 11
 * and Manifest Revision 17 stay frozen in the Revision 12 directory and are not rewritten. Revision 12 of
 * the gate was archived byte-for-byte as `verification-gate-rev12-257e8a11.json` before this emitter first
 * ran.
 *
 * `verification-state.json` must already record Revision 13: it is edited by hand, never written here.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev13-evidence.ts
 */

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stableStringify } from './lib/w11dcEvidence';
import {
  GATE_ARTIFACT,
  TEMPLATE_ARTIFACT,
  buildVerificationGate,
  buildVerificationRecordTemplate,
} from './lib/w11deGate';

const REPO = resolve(__dirname, '../..');

function writeJson(relPath: string, value: unknown): void {
  writeFileSync(resolve(REPO, relPath), `${stableStringify(value)}\n`);
}

function main(): void {
  const gate = buildVerificationGate();
  const template = buildVerificationRecordTemplate();

  writeJson(GATE_ARTIFACT, gate);
  writeJson(TEMPLATE_ARTIFACT, template);

  console.log('PA-W11-VER-01 Revision 13 emitted (basis unchanged from Revision 12):');
  console.log(`  gate rev 13       : ${gate.digest}`);
  console.log(`  template rev 13   : ${template.digest}`);
  console.log(`  gate outcome      : ${gate.gateOutcome}; entered ${gate.enginesEntered}/${gate.engines.length}`);
  for (const engine of gate.engines) {
    console.log(`    ${engine.engineId}: entered=${engine.entered} blocking=[${engine.blocking.join(', ')}]`);
  }
}

main();
