#!/usr/bin/env tsx
/**
 * W11-DC — evidence writer.
 *
 * Writes two deterministic artifacts from the live engines:
 *   1. `v3-acceptance-evidence.json` — the ACCEPTANCE AND VERIFICATION EVIDENCE for the three `v3.0.0`
 *      engines (criteria AC-01…AC-10 per engine, discovered band boundaries, NA paths, provenance).
 *   2. `v3-a13-pin-manifest.json` — the `PA-W11-A13-V3-MANIFEST` Revision 1 pin proposal: SHA-256 of each
 *      of the seven additive files, with the exact ratification changes still required.
 *
 * Re-run whenever an engine, a calibration or the A13 pin table changes; the acceptance suite fails while
 * the committed artifact is stale, so the evidence cannot drift away from the code it describes.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildAcceptanceEvidence, buildPinProposal, stableStringify } from './lib/w11dcEvidence';

const REPO = resolve(__dirname, '../..');
const OUT = resolve(REPO, 'docs/integration/artifacts/w11-dc-2026-12-04');

const evidence = buildAcceptanceEvidence();
const pins = buildPinProposal();

mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, 'v3-acceptance-evidence.json'), `${stableStringify(evidence)}\n`, 'utf8');
writeFileSync(resolve(OUT, 'v3-a13-pin-manifest.json'), `${stableStringify(pins)}\n`, 'utf8');

const failing = evidence.engines.flatMap((engine) =>
  engine.criteria.filter((criterion) => criterion.status === 'FAIL').map((criterion) => `${engine.engineId} ${criterion.id}`),
);
const open = evidence.engines.flatMap((engine) =>
  engine.criteria.filter((criterion) => criterion.status === 'OPEN').map((criterion) => `${engine.engineId} ${criterion.id}`),
);
const engines = evidence.engines.map(
  (engine) =>
    `${engine.engineId}: ${engine.criteria.filter((c) => c.status === 'PASS').length}/${engine.criteria.length} PASS` +
    `${engine.criteria.some((c) => c.status === 'OPEN') ? ` (${engine.criteria.filter((c) => c.status === 'OPEN').length} OPEN)` : ''}`,
);

console.log(`evidence digest ${evidence.digest}`);
console.log(`pin manifest digest ${pins.digest} (${pins.entries.length} entries, status ${pins.status})`);
for (const line of engines) console.log(`  ${line}`);
if (failing.length > 0) {
  console.error(`FAIL — ${failing.length} acceptance criteria failed: ${failing.join(', ')}`);
  process.exit(1);
}
console.log(`PASS — ${evidence.counts.criteria} criteria across ${evidence.counts.engines} engines: ${evidence.counts.pass} PASS, ${evidence.counts.open} OPEN, ${evidence.counts.fail} FAIL`);
if (open.length > 0) console.log(`open (declared, not a pass): ${open.join(', ')}`);
