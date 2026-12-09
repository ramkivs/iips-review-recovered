/**
 * `W11-EQ` / `G-3.Insurance` (`IM-007`) — Revision 10 pin-manifest generation, 2026-12-08.
 *
 * Revision 8 (`w11-en-2026-12-08/`) is FROZEN and is never written again. W11-EQ produces Revision 10 in its
 * own directory, so a supersession is a new artifact rather than an overwrite — the rule W11-DD set and
 * W11-ED/W11-EL/W11-EN followed.
 *
 * This is a **membership** revision: Revisions 7 and 8 re-described paths that were already pinned, whereas
 * Revision 10 adds three Insurance v3.0.0 paths, so the manifest grows 21 → 24.
 *
 * Only the A13 pin manifest is regenerated. The acceptance evidence, score ladder and validation evidence are
 * W11-DD artefacts tied to the healthcare/hospitality/consumer instruments; W11-EQ changes none of them.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildPinManifestCurrentV10, stableStringify } from './lib/w11dcEvidence';

const REPO = resolve(__dirname, '../..');
const OUT = resolve(REPO, 'docs/integration/artifacts/pr-699-2026-12-10');

const manifest = buildPinManifestCurrentV10();

mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, 'v3-a13-pin-manifest-rev10.json'), `${stableStringify(manifest)}\n`, 'utf8');

console.log(`Revision 10 pin manifest digest ${manifest.digest} (${manifest.entries.length} entries, ${manifest.status})`);
console.log(`supersedes Revision 9 digest ${(manifest as unknown as { supersedes: { digest: string } }).supersedes.digest}`);
