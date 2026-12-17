#!/usr/bin/env tsx
/**
 * W11-DE / PA-W11-VER-01 Revision 4 — evidence writer, Revision 8 (Manifest Revision 13).
 *
 * `PA-W11-VER-01` Revision 4 (2026-12-17) executes a strictly Class B spec, registry-metadata and
 * pin-manifest reconciliation following `handoff/hospitality-e06-2026-12-16/`:
 *
 *   - `SM-15`: `w11dcEvidence.ts` hospitality header `calibrationFile` corrected from
 *     `hospitality-calibration-3.0.0.json` to `hospitality-calibration-3.1.0.json` (matching the
 *     active `calibrationVersion: "3.1.0"` loaded since `PA-W11-VER-02`).
 *   - `SM-02`: `EngineRegistry.ts` hospitality v3 entry metadata updated for `3.1.0`, Revision 13,
 *     and `ENTERED, NOT VERIFIED` posture (re-pinned in `np12-n4-screen-producer.test.ts`).
 *   - `SM-01` / `SM-09`: `PA-W11-VER-01` Gate Revision 4 aligns `V-05`, `HM-R2`, and `V-11` while
 *     keeping `V-08`–`V-10` and `V-12` (`RD-01`–`RD-05`) strictly unwaived and `SM-14`
 *     (`HospitalityScoreEngineV3.ts`) untouched.
 *
 * Writes four deterministic artifacts into
 * `docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/`:
 *
 *   1. `v3-acceptance-evidence-rev8.json` — acceptance evidence, Revision 8 (33/33 PASS, with
 *      hospitality `calibrationFile` pointing to `hospitality-calibration-3.1.0.json`).
 *   2. `v3-a13-pin-manifest-rev13.json` — `PA-W11-A13-V3-MANIFEST` Revision 13. All 25 pinned paths,
 *      roles and SHA-256 hashes are unchanged from Revision 12; supersedes Revision 12 by reading its
 *      digest from the frozen artifact.
 *   3. `ratified-score-ladder-rev8.json` — ratified ladders and thresholds, per engine.
 *   4. `validation-evidence-rev8.json` — re-derivable measurements bound to the frozen Revision 5
 *      manifest block (`buildValidationEvidence(3)`, byte-identical to Revision 7).
 *
 * The Revision 7 generation in `w11-dw-2026-12-04/` is FROZEN and is never written again.
 * A supersession is a new artifact, not an overwrite.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  buildAcceptanceEvidence,
  buildPinManifestCurrentV14,
  buildScoreLadder,
  buildValidationEvidence,
  stableStringify,
} from './lib/w11dcEvidence';

const REPO = resolve(__dirname, '../..');

/* The Revision 8 generation. Revision 7 stays byte-identical in `w11-dw-2026-12-04/`. */
const OUT_REV8 = resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17');

const evidence = buildAcceptanceEvidence();
  const manifest = buildPinManifestCurrentV14();
const ladder = buildScoreLadder();
const validation = buildValidationEvidence(3);

mkdirSync(OUT_REV8, { recursive: true });
writeFileSync(resolve(OUT_REV8, 'v3-acceptance-evidence-rev8.json'), `${stableStringify(evidence)}\n`, 'utf8');
writeFileSync(resolve(OUT_REV8, 'v3-a13-pin-manifest-rev13.json'), `${stableStringify(manifest)}\n`, 'utf8');
writeFileSync(resolve(OUT_REV8, 'ratified-score-ladder-rev8.json'), `${stableStringify(ladder)}\n`, 'utf8');
writeFileSync(resolve(OUT_REV8, 'validation-evidence-rev8.json'), `${stableStringify(validation)}\n`, 'utf8');

console.log(`evidence digest   ${evidence.digest}`);
console.log(`manifest digest   ${manifest.digest} (revision ${manifest.revision}, ${manifest.entries.length} entries)`);
console.log(`ladder digest     ${ladder.digest}`);
console.log(`validation digest ${validation.digest}`);
for (const engine of evidence.engines) {
  console.log(
    `  ${engine.engineId}: ${engine.criteria.filter((criterion) => criterion.status === 'PASS').length}/${engine.criteria.length} PASS` +
      ` · calibration ${engine.calibrationVersion ?? 'none'} · file ${engine.calibrationFile}`,
  );
}
