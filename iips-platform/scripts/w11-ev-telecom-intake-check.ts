/**
 * Report the state of the telecom `E-06` filing intake. Read-only.
 *
 * Run: cd iips-platform && npx tsx scripts/w11-ev-telecom-intake-check.ts
 * Exit 1 on any violation. An incomplete intake is not a violation.
 */
import { resolve } from 'node:path';
import { checkTelecomIntake } from './lib/w11evTelecomIntake';

const report = checkTelecomIntake(resolve(__dirname, '../../evidence/real-issuer/W11-EV-TELECOM-INTAKE'));

console.log(`files verified   : ${report.verifiedFiles.length}`);
console.log(`files awaited    : ${report.awaitingFiles.length}`);
for (const id of report.awaitingFiles) console.log(`  - ${id}`);
console.log(`records accepted : ${report.acceptedRecords.length}`);
console.log(
  `TL-005 coverage   : ${report.coverage.tl005BelowAlert} below 5.5x, ${report.coverage.tl005AtOrAboveAlert} at/above 5.5x`,
);
console.log(`band families    : ${report.coverage.bandFamiliesWithInputs.join(', ') || '(none yet)'}`);
console.log(`floor shortfalls : ${report.floorShortfalls.join('; ') || 'none'}`);
if (report.violations.length > 0) {
  console.error(`FAIL — ${report.violations.length} violation(s)`);
  for (const violation of report.violations) console.error(`  x ${violation}`);
  process.exit(1);
}
console.log('PASS — intake consistent (nothing scored, nothing frozen)');
