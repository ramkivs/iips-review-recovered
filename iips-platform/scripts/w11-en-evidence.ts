/**
 * `W11-EN` / `G-3.Energy` (`fcfYield`) — Revision 8 pin-manifest generation, 2026-12-08.
 *
 * Revision 7 (`w11-em-2026-12-08/`) is FROZEN and is never written again. W11-EN produces Revision 8 in its
 * own directory, so a supersession is a new artifact rather than an overwrite — the rule W11-DD set and
 * W11-ED/W11-EL followed.
 *
 * This is a **content-only** revision: no path is added, because the three Energy v3.0.0 files were already
 * pinned by Revision 7. The calibration and engine bytes move, and the role strings now describe three rows.
 *
 * Only the A13 pin manifest is regenerated. The acceptance evidence, score ladder and validation evidence are
 * W11-DD artefacts tied to the healthcare/hospitality/consumer instruments; W11-EN changes none of them.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildPinManifestCurrentV8, stableStringify } from './lib/w11dcEvidence';

const REPO = resolve(__dirname, '../..');
const OUT = resolve(REPO, 'docs/integration/artifacts/w11-en-2026-12-08');

const manifest = buildPinManifestCurrentV8();

mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, 'v3-a13-pin-manifest-rev8.json'), `${stableStringify(manifest)}\n`, 'utf8');

console.log(`Revision 8 pin manifest digest ${manifest.digest} (${manifest.entries.length} entries, ${manifest.status})`);
console.log(`supersedes Revision 7 digest ${(manifest as unknown as { supersedes: { digest: string } }).supersedes.digest}`);
