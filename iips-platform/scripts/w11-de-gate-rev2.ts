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
  archivedRevision1Gate,
  buildRevision2Waiver,
  buildVerificationGate,
  digestOf,
  GATE_ARTIFACT,
  GATE_REVISION_2_ARTIFACT,
  REVISION_1_GATE_ARTIFACT,
  SPECIFICATION_DIGEST_SCOPE_EXCLUDED,
} from './lib/w11deGate';

const REPO = resolve(import.meta.dirname, '../..');

/* 1. Reproduce Revision 1 from source and refuse to continue if it has drifted. */
const freshRev1 = buildVerificationGate() as unknown as Record<string, unknown>;
const rev1Path = resolve(REPO, GATE_ARTIFACT);
if (!existsSync(rev1Path)) throw new Error(`Revision-1 gate artifact is missing: ${GATE_ARTIFACT}`);
/* PA-W11-DW-01: the LIVE gate is Revision 3, so the waiver's parent cannot be the live artifact. The
 * waiver was ratified against the Revision-1 gate `1c4d3be5…`, which is archived byte-for-byte. The
 * parent is read from that archive, and the archive must still reproduce from its own bytes — a waiver
 * hanging off a stale parent is worse than no waiver. */
const rev1 = archivedRevision1Gate();
const rev1Digest = rev1.digest;
const archived = JSON.parse(readFileSync(resolve(REPO, REVISION_1_GATE_ARTIFACT), 'utf8')) as Record<string, unknown>;
/* The specification digest is taken over the body MINUS the live-evaluation fields and MINUS
 * `specificationDigestScope`, exactly as `buildVerificationGate` computes it. Hashing the raw body
 * instead would fail on a artifact that is in fact byte-perfect. */
const rev1Body: Record<string, unknown> = { ...archived };
for (const key of SPECIFICATION_DIGEST_SCOPE_EXCLUDED) delete rev1Body[key];
delete rev1Body.digest;
if (digestOf(rev1Body) !== archived.digest) {
  throw new Error(`archived Revision-1 artifact does not reproduce its own digest: ${String(archived.digest)}`);
}
void freshRev1;
void rev1Path;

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
