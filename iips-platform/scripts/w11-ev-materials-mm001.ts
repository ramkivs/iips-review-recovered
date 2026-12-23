/**
 * Re-derive `MM-001` for the materials intake and compare it with the recorded file.
 *
 * Run: cd iips-platform && npx tsx scripts/w11-ev-materials-mm001.ts            (exit 1 on any difference)
 *      cd iips-platform && npx tsx scripts/w11-ev-materials-mm001.ts --write    (rewrite the recorded file)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { mm001Document } from './lib/w11evMaterialsMm001';

const dir = resolve(__dirname, '../../evidence/real-issuer/W11-EV-MATERIALS-INTAKE');
const path = join(dir, 'materials-mm001.json');
const document = mm001Document(dir) as { records: { slotId: string; value: number }[] };
const text = `${JSON.stringify(document, null, 2)}\n`;

for (const record of document.records) console.log(`${record.slotId.padEnd(22)} ${record.value.toFixed(2).padStart(6)}`);

if (process.argv.includes('--write')) {
  writeFileSync(path, text);
  console.log(`wrote ${path}`);
} else if (existsSync(path) && readFileSync(path, 'utf8') === text) {
  console.log('PASS — the recorded MM-001 matches the re-derivation (an input only; this script scores and freezes nothing)');
} else {
  console.error('FAIL — materials-mm001.json differs from the re-derivation');
  process.exit(1);
}
