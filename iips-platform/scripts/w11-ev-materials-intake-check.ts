/**
 * Report the state of the materials `E-06` filing intake. Read-only.
 *
 * Run: cd iips-platform && npx tsx scripts/w11-ev-materials-intake-check.ts
 * Exit 1 on any violation. An incomplete intake is not a violation.
 */
import { resolve } from 'node:path';
import { checkMaterialsIntake } from './lib/w11evMaterialsIntake';

const report = checkMaterialsIntake(resolve(__dirname, '../../evidence/real-issuer/W11-EV-MATERIALS-INTAKE'));

console.log(`files verified   : ${report.verifiedFiles.length}`);
console.log(`files awaited    : ${report.awaitingFiles.length}`);
for (const id of report.awaitingFiles) console.log(`  - ${id}`);
console.log(`second read      : ${report.secondReadWaived ? 'waived (OD-5)' : 'required'}`);
console.log(`records accepted : ${report.acceptedRecords.length} (${report.singleReadRecords.length} on a single read)`);
console.log(`floor shortfalls : ${report.floorShortfalls.join('; ') || 'none'}`);
if (report.violations.length > 0) {
  console.error(`FAIL — ${report.violations.length} violation(s)`);
  for (const violation of report.violations) console.error(`  x ${violation}`);
  process.exit(1);
}
console.log('PASS — intake consistent (this check scores and freezes nothing)');
