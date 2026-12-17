#!/usr/bin/env tsx
/**
 * W11-EV — evaluate `E-06` against the **Revision-2** waiver, using the real sealed artifacts.
 *
 * This is a dry-run evaluator. It reads the 12 observation artifacts, assembles the shape the gate consumes,
 * and reports what Revision 1 and Revision 2 each conclude. It writes nothing and enters nothing:
 * `verification-state.json` is untouched (regardless of live gate entry status).
 *
 * The point of the script is the pair of columns. Revision 1 must still FAIL on band families — the artifact
 * is immutable, so its verdict cannot change — and Revision 2 must PASS that one criterion while every other
 * floor is decided identically. If Revision 1 started passing, the waiver would be redundant and a bug.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  archivedRevision1Gate,
  e06Revision2,
  e06Shortfalls,
  GATE_REVISION_2_ARTIFACT,
  OBSERVATION_FLOORS,
  REVISION_2_WAIVED_FAMILY,
} from './lib/w11deGate';
import { HOSPITALITY_BAND_FAMILIES } from '../src/qualification/observations/engineMapping';

const REPO = resolve(import.meta.dirname, '../..');
const ARTIFACTS = resolve(REPO, 'docs/integration/artifacts');

/* --- load the sealed set ------------------------------------------------------------------------- */
const dirs = readdirSync(ARTIFACTS).filter((entry) => entry.startsWith('w11-ev-observation-')).sort();
const records: any[] = [];
for (const dir of dirs) {
  const path = resolve(ARTIFACTS, dir, 'observation.json');
  if (existsSync(path)) records.push(JSON.parse(readFileSync(path, 'utf8')));
}

const notApplicable: any[] = [];
const missing: any[] = [];
const models = new Set<string>();
const years = new Set<string>();
const observedFamilies = new Set<string>();

for (const record of records) {
  for (const entry of record.notApplicableObservations ?? []) notApplicable.push(entry);
  for (const entry of record.missingObservations ?? []) missing.push({ ...entry, record: record.workItem });
  /* Prefer the explicitly emitted model; fall back to the perimeter prose for older artifacts. */
  const model = String(record.businessModel ?? String(record.perimeter?.businessModel ?? '').split(' ')[0]);
  if (model) models.add(model);
  const period = record.document?.publishedAt;
  if (typeof period === 'string') years.add(period.slice(0, 4));
  for (const extraction of record.extractions ?? []) observedFamilies.add(extraction.field);
}

/* --- which band families are actually populated ------------------------------------------------ */
const FAMILY_OF_FIELD: Record<string, string> = {
  debtEbitda: 'HM-003-leverage',
  occupancy: 'HM-005-occupancy',
  revpar: 'HM-007-revpar',
  gopMargin: 'HM-008-gop',
  revparGrowth: 'HM-009-revpar-growth',
  feeMix: 'HM-010-fee-mix',
  ebitdaMargin: 'HM-011-ebitda-margin',
  roic: 'HM-012-roic',
};
const populated = new Set<string>();
for (const field of observedFamilies) {
  const family = FAMILY_OF_FIELD[field];
  if (family !== undefined) populated.add(family);
}
const missingFamilies = HOSPITALITY_BAND_FAMILIES.filter((family) => !populated.has(family));

const floor = OBSERVATION_FLOORS.find((candidate) => candidate.engineId === 'sector.hospitality')!;
const rev1 = archivedRevision1Gate();
const rev2 = JSON.parse(readFileSync(resolve(REPO, GATE_REVISION_2_ARTIFACT), 'utf8')) as any;
const sortedModels = [...models].sort();

const observations = {
  engineId: 'sector.hospitality',
  realIssuerObservations: records.length,
  datasetDigest: '', /* deliberately empty: nothing is frozen yet, and the floor must still bite */
  evidencePath: 'docs/integration/artifacts/w11-ev-observation-*-2026-12-12/observation.json',
  fiscalYears: years.size,
  bandFamiliesExercised: populated.size,
  missingBandFamilies: missingFamilies,
  businessModels: sortedModels,
  notApplicableObservations: notApplicable,
  missingObservations: missing,
  gopMarginObservedCount: 0,
  estimatedObservations: 0,
  auditSamplePercent: 33.3,
  auditAgreementPercent: 100,
};

console.log('=== E-06 dry-run against the sealed set ===');
console.log('  observations          :', records.length);
console.log('  business models       :', sortedModels.join(', '));
console.log('  band families         :', `${populated.size}/8`, '| missing:', missingFamilies.join(', ') || 'none');
console.log('  genuine NOT_APPLICABLE:', notApplicable.filter((entry) => entry?.genuine === true).length);
console.log('  gopMargin MISSING     :', missing.filter((entry) => entry.field === 'gopMargin').length, 'of', records.length);
console.log('  Revision-1 digest     :', String(rev1.digest).slice(0, 16) + '...');
console.log('  Revision-2 digest     :', String(rev2.digest).slice(0, 16) + '...');
console.log('  Revision-2 parent     :', String(rev2.supersedes?.digest).slice(0, 16) + '...');

const rev1Shortfalls = e06Shortfalls('sector.hospitality', floor, observations);
const { shortfalls: rev2Shortfalls, waived, waiverProblems } = e06Revision2(floor, observations, rev1.digest);

const show = (label: string, list: string[]): void => {
  console.log(`\n  ${label}: ${list.length === 0 ? 'NO SHORTFALLS' : `${list.length} shortfall(s)`}`);
  for (const item of list) console.log('    -', item);
};

console.log('\n=== Revision 1 (immutable) ===');
show('result', rev1Shortfalls);

console.log('\n=== Revision 2 (waiver) ===');
console.log(`  waiver applied        : ${waived}`);
for (const problem of waiverProblems) console.log('    !', problem);
show('result', rev2Shortfalls);

console.log('\n=== waiver discipline checks ===');
const bandOnlyDifference =
  rev1Shortfalls.filter((item) => !/band families exercised; floor/.test(item)).join('|') === rev2Shortfalls.join('|');
const disciplineChecks: ReadonlyArray<readonly [string, boolean]> = [
  ['Rev-2 differs from Rev-1 ONLY on the band-family criterion', bandOnlyDifference],
  ['waiver applied cleanly without problems                   ', waived && waiverProblems.length === 0],
  ['waived family is the declared one                         ', REVISION_2_WAIVED_FAMILY === rev2.scope?.waivedBandFamily],
  [
    'Revision-2 cites Revision 1 as its parent                 ',
    rev2.supersedes?.digest === rev1.digest && rev2.supersedes?.revision === rev1.revision,
  ],
  ['dataset digest empty, so the freeze floor still bites     ', rev2Shortfalls.some((item) => /no dataset digest/.test(item))],
];
for (const [label, ok] of disciplineChecks) {
  console.log(`  ${label}: ${ok}`);
}
if (disciplineChecks.some(([, ok]) => !ok)) {
  console.error('\nFAIL — one or more waiver discipline checks failed.');
  process.exit(1);
}
console.log('\nDry-run complete: verification-state.json untouched (see verification-state.json for live E-06 status).');
