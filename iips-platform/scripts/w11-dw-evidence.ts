#!/usr/bin/env tsx
/**
 * W11-DW — evidence writer, Revision 7.
 *
 * `PA-W11-DW-01` (2026-12-04) decommissions `CM-007-brand-loyalty` from Consumer `v3.0.0`. That removes a
 * band family, so the Consumer E-06 band-family floor moves 8 -> 7 in the same act. Both are content
 * changes to instruments this module measures, so a new evidence generation is issued rather than an
 * overwrite of the ratified one.
 *
 * Writes three deterministic artifacts into `docs/integration/artifacts/w11-dw-2026-12-04/`:
 *
 *   1. `v3-acceptance-evidence-rev7.json` — acceptance/verification evidence, Revision 7: the same 11
 *      criteria per engine, re-derived against the seven-family Consumer calibration.
 *   2. `v3-a13-pin-manifest-rev12.json` — `PA-W11-A13-V3-MANIFEST` Revision 12. The 25 pinned paths and
 *      their roles are unchanged; two pinned blobs moved, so the membership is re-pinned and supersedes
 *      Revision 11 by reading its digest from the frozen artifact.
 *   3. `ratified-score-ladder-rev7.json` — the ratified ladders and thresholds, per engine, exactly as the
 *      calibrations declare them. `CM-007-brand-loyalty` is absent because it is no longer a family.
 *   4. `validation-evidence-rev7.json` — the re-derivable measurements, re-taken against the seven-family
 *      Consumer calibration.
 *
 * The Revision 6 generation in `w11-de-pa-w11-ver-02-2026-12-10/` is FROZEN and is never written again.
 * That is the rule `W11-DD` set for `W11-C`: a supersession is a new artifact, not an overwrite.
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

/* The Revision 7 generation. Revision 6 stays byte-identical in its own directory. */
const OUT_REV7 = resolve(REPO, 'docs/integration/artifacts/w11-dw-2026-12-04');

const evidence = buildAcceptanceEvidence();
const manifest = buildPinManifestCurrentV14();
const ladder = buildScoreLadder();
/* The validation instrument reads its manifest block from the FROZEN Revision 5 artifact, so it cannot
 * drift with the live generation. It rebuilds from live measurements, which moved with the seven-family
 * Consumer calibration, so Revision 7 is issued rather than overwriting Revision 6. */
const validation = buildValidationEvidence(3);

mkdirSync(OUT_REV7, { recursive: true });
writeFileSync(resolve(OUT_REV7, 'v3-acceptance-evidence-rev7.json'), `${stableStringify(evidence)}\n`, 'utf8');
writeFileSync(resolve(OUT_REV7, 'v3-a13-pin-manifest-rev12.json'), `${stableStringify(manifest)}\n`, 'utf8');
writeFileSync(resolve(OUT_REV7, 'ratified-score-ladder-rev7.json'), `${stableStringify(ladder)}\n`, 'utf8');
writeFileSync(resolve(OUT_REV7, 'validation-evidence-rev7.json'), `${stableStringify(validation)}\n`, 'utf8');

const consumer = ladder.engines.find((engine) => engine.engineId === 'sector.consumer');
console.log(`evidence digest  ${evidence.digest}`);
console.log(`manifest digest  ${manifest.digest} (revision ${manifest.revision}, ${manifest.entries.length} entries)`);
console.log(`ladder digest    ${ladder.digest}`);
console.log(`validation digest ${validation.digest}`);
console.log(`consumer families ${consumer === undefined ? '?' : consumer.families.length}: ${consumer === undefined ? '' : consumer.families.map((family) => family.metricId).join(', ')}`);
for (const engine of evidence.engines) {
  console.log(
    `  ${engine.engineId}: ${engine.criteria.filter((criterion) => criterion.status === 'PASS').length}/${engine.criteria.length} PASS` +
      ` · calibration ${engine.calibrationVersion ?? 'none'}`,
  );
}
