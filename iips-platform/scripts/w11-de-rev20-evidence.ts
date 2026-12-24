/**
 * PA-W11-VER-01 Gate Revision 20 emitter: `V-12` gains a sector.technology clause.
 *
 * Rewrites `verification-gate.json` and `verification-record-template.json` only. The basis (Acceptance and
 * Validation Revision 16, score ladder Revision 14, pin manifest Revision 23) is unchanged and stays in the
 * Revision 19 directory. Revision 19 of the gate was archived byte-for-byte before the first run.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-de-rev20-evidence.ts
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stableStringify } from './lib/w11dcEvidence';
import { GATE_ARTIFACT, TEMPLATE_ARTIFACT, buildVerificationGate, buildVerificationRecordTemplate } from './lib/w11deGate';

const REPO = resolve(__dirname, '../..');
const gate = buildVerificationGate();
const template = buildVerificationRecordTemplate();
writeFileSync(resolve(REPO, GATE_ARTIFACT), `${stableStringify(gate)}\n`);
writeFileSync(resolve(REPO, TEMPLATE_ARTIFACT), `${stableStringify(template)}\n`);
console.log(`gate rev ${gate.revision}: ${gate.digest}\ntemplate: ${template.digest}\n${gate.gateOutcome}; entered ${gate.enginesEntered}/${gate.engines.length}`);
