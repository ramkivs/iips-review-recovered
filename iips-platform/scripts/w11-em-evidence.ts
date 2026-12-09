/**
 * `W11-EL` / `G-3.Energy` (`roce`, `evEbitda`) — Revision 7 pin-manifest generation, 2026-12-08.
 *
 * Revision 6 (`w11-ed-2026-12-08/`) is FROZEN and is never written again. W11-EL produces Revision 7 in its
 * own directory, so a supersession is a new artifact rather than an overwrite — the rule W11-DD set and
 * W11-ED followed.
 *
 * Only the A13 pin manifest is regenerated. The acceptance evidence, score ladder and validation evidence are
 * W11-DD artefacts tied to the healthcare/hospitality/consumer instruments; W11-EL changes none of them, and
 * rewriting them here would misstate which tranche ratified which numbers.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildPinManifestCurrentV7, stableStringify } from './lib/w11dcEvidence';

const REPO = resolve(__dirname, '../..');
const OUT = resolve(REPO, 'docs/integration/artifacts/w11-em-2026-12-08');

const manifest = buildPinManifestCurrentV7();

mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, 'v3-a13-pin-manifest-rev7.json'), `${stableStringify(manifest)}\n`, 'utf8');

console.log(`Revision 7 pin manifest digest ${manifest.digest} (${manifest.entries.length} entries, ${manifest.status})`);
console.log(`supersedes Revision 6 digest ${(manifest as unknown as { supersedes: { digest: string } }).supersedes.digest}`);
