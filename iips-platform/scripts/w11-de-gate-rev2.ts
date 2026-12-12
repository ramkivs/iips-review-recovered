#!/usr/bin/env tsx
/**
 * W11-EV — publish the **Revision-2** `HM-008` band-family waiver for `E-06`.
 *
 * Writes exactly one file:
 *
 *   `docs/integration/artifacts/w11-de-2026-12-04/verification-gate-rev2-waiver.json`
 *
 * and **never** rewrites Revision 1 (`verification-gate.json`), which stays byte-identical. The waiver
 * artifact cites the Revision-1 digest as its parent, so the two are bound together without either being
 * mutated. The script refuses to run if the on-disk Revision-1 digest does not reproduce from a fresh build:
 * a waiver hanging off a stale parent is worse than no waiver.
 *
 * Publishing this artifact does **not** enter the gate, freeze a dataset or create an observation.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { stableStringify } from './lib/w11dcEvidence';
import {
  buildRevision2Waiver,
  buildVerificationGate,
  digestOf,
  GATE_ARTIFACT,
  GATE_REVISION_2_ARTIFACT,
} from './lib/w11deGate';

const REPO = resolve(import.meta.dirname, '../..');

/* 1. Reproduce Revision 1 from source and refuse to continue if it has drifted. */
const freshRev1 = buildVerificationGate() as unknown as Record<string, unknown>;
const rev1Path = resolve(REPO, GATE_ARTIFACT);
if (!existsSync(rev1Path)) throw new Error(`Revision-1 gate artifact is missing: ${GATE_ARTIFACT}`);
const rev1OnDisk = JSON.parse(readFileSync(rev1Path, 'utf8')) as Record<string, unknown>;
const rev1Digest = String(rev1OnDisk.digest ?? '');

if (freshRev1.digest !== rev1Digest) {
  throw new Error(
    `Revision-1 digest has drifted: on disk ${rev1Digest}, fresh build ${String(freshRev1.digest)}. ` +
      'Revision 1 is immutable; refusing to publish a waiver against a stale parent.',
  );
}

/* 2. Build the waiver and pin it with its own digest. */
const waiver = buildRevision2Waiver(rev1Digest);
const digest = digestOf(waiver);
const artifact = { ...waiver, digest };

const outPath = resolve(REPO, GATE_REVISION_2_ARTIFACT);
if (!existsSync(resolve(outPath, '..'))) mkdirSync(resolve(outPath, '..'), { recursive: true });
writeFileSync(outPath, stableStringify(artifact) + '\n');

console.log('=== Revision-2 HM-008 waiver ===');
console.log('  gate            :', waiver.gateId);
console.log('  revision        :', waiver.revision);
console.log('  supersedes rev  :', waiver.supersedes.revision, `(${rev1Digest.slice(0, 16)}...)`);
console.log('  waived family   :', waiver.scope.waivedBandFamily);
console.log('  permits         :', `${waiver.scope.permittedFamilies}/8 band families`);
console.log('  retained floors :', JSON.stringify({
  observations: waiver.retainedFloors.minimumRealIssuerObservations,
  fiscalYears: waiver.retainedFloors.minimumFiscalYears,
  bandFamilies: waiver.retainedFloors.minimumBandFamiliesExercised,
}));
console.log('  ratification    :', waiver.ratification.status);
console.log('  waiver digest   :', digest);
console.log('\nRevision-1 artifact untouched:', rev1Digest);
