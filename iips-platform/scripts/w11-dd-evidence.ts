#!/usr/bin/env tsx
/**
 * W11-DD — evidence writer, Revision 2.
 *
 * Writes three deterministic artifacts from the live engines and calibrations:
 *   1. `v3-acceptance-evidence.json` — acceptance/verification evidence, Revision 2: 11 criteria per engine
 *      (AC-11 is the score-ratification consistency check), the healthcare calibration now present and
 *      `HC-R3` closed.
 *   2. `v3-a13-pin-manifest-rev2.json` — `PA-W11-A13-V3-MANIFEST` Revision 2, Stage 2 recorded: nine paths.
 *   3. `ratified-score-ladder.json` — the ratified ladders and thresholds, per engine, exactly as the
 *      calibrations declare them (the manifest a reviewer diffs against a calibration edit).
 *   4. `validation-evidence.json` — the re-derivable measurements: acceptance counts, ratification
 *      consistency, manifest shape, calibration postures and the healthcare behavioural-identity grid.
 *
 * The W11-C artifacts (`artifacts/w11-dc-2026-12-04/`) are frozen snapshots of the Stage-1 world and are
 * **not** regenerated here: once the pinned bytes moved, a Revision 1 pin table could not be reproduced
 * without lying about a blob. Their digests are asserted unchanged instead.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  buildAcceptanceEvidence,
  buildPinManifest,
  buildScoreLadder,
  buildValidationEvidence,
  stableStringify,
} from './lib/w11dcEvidence';

const REPO = resolve(__dirname, '../..');
const OUT = resolve(REPO, 'docs/integration/artifacts/w11-dd-2026-12-04');

const evidence = buildAcceptanceEvidence();
const manifest = buildPinManifest();
const ladder = buildScoreLadder();
const validation = buildValidationEvidence();

mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, 'v3-acceptance-evidence.json'), `${stableStringify(evidence)}\n`, 'utf8');
writeFileSync(resolve(OUT, 'v3-a13-pin-manifest-rev2.json'), `${stableStringify(manifest)}\n`, 'utf8');
writeFileSync(resolve(OUT, 'ratified-score-ladder.json'), `${stableStringify(ladder)}\n`, 'utf8');
writeFileSync(resolve(OUT, 'validation-evidence.json'), `${stableStringify(validation)}\n`, 'utf8');

const failing = evidence.engines.flatMap((engine) =>
  engine.criteria.filter((criterion) => criterion.status === 'FAIL').map((criterion) => `${engine.engineId} ${criterion.id}`),
);
const open = evidence.engines.flatMap((engine) =>
  engine.criteria.filter((criterion) => criterion.status === 'OPEN').map((criterion) => `${engine.engineId} ${criterion.id}`),
);

console.log(`evidence digest ${evidence.digest}`);
console.log(`pin manifest digest ${manifest.digest} (${manifest.entries.length} entries, ${manifest.status})`);
console.log(`score ladder digest ${ladder.digest}`);
console.log(`validation digest ${validation.digest} · healthcare identity ${validation.healthcareIdentity.assertion} over ${validation.healthcareIdentity.checked} cases`);
for (const engine of evidence.engines) {
  console.log(
    `  ${engine.engineId}: ${engine.criteria.filter((c) => c.status === 'PASS').length}/${engine.criteria.length} PASS` +
      ` · ratification ${(engine.ratification as { instrument: string }).instrument}` +
      ` · calibration ${engine.calibrationVersion ?? 'none'}`,
  );
}
console.log(
  `consistency: one instrument ${evidence.consistency.oneInstrumentAcrossAllEngines}, one ratifier ${evidence.consistency.oneRatifierAcrossAllEngines}, rulings [${evidence.consistency.rulings.join(', ')}]`,
);
if (failing.length > 0) {
  console.error(`FAIL — ${failing.length} acceptance criteria failed: ${failing.join(', ')}`);
  process.exit(1);
}
console.log(`PASS — ${evidence.counts.criteria} criteria across ${evidence.counts.engines} engines: ${evidence.counts.pass} PASS, ${evidence.counts.open} OPEN, ${evidence.counts.fail} FAIL`);
if (open.length > 0) console.log(`open (declared, not a pass): ${open.join(', ')}`);
