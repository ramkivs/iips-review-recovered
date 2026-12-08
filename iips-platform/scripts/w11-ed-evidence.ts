/**
 * `W11-ED` / `G-3.Utilities` (`peRatio`) — Revision 6 pin-manifest generation, 2026-12-08.
 *
 * Revision 5 (`w11-ds-2026-12-08/`) is FROZEN and is never written again. W11-ED produces Revision 6 in its
 * own directory, so a supersession is a new artifact rather than an overwrite — the rule W11-DD set.
 *
 * Only the A13 pin manifest is regenerated. The acceptance evidence, score ladder and validation evidence are
 * W11-DD artefacts tied to the healthcare/hospitality/consumer instruments; W11-ED changes none of them, and
 * rewriting them here would misstate which tranche ratified which numbers.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildPinManifestCurrentV6, stableStringify } from './lib/w11dcEvidence';

const REPO = resolve(__dirname, '../..');
const OUT = resolve(REPO, 'docs/integration/artifacts/w11-ed-2026-12-08');

const manifest = buildPinManifestCurrentV6();

mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, 'v3-a13-pin-manifest-rev6.json'), `${stableStringify(manifest)}\n`, 'utf8');

console.log(`Revision 6 pin manifest digest ${manifest.digest} (${manifest.entries.length} entries, ${manifest.status})`);
console.log(`supersedes Revision 5 digest ${(manifest as unknown as { supersedes: { digest: string } }).supersedes.digest}`);
