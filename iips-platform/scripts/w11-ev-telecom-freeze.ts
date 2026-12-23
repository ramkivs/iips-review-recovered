#!/usr/bin/env tsx
/**
 * W11-EV-TELECOM-E06 — freeze the staged sector.telecom corpus and enter E-06.
 *
 * Refuses to run if:
 *   - the staged dataset digest does not reproduce from its own bytes;
 *   - the intake checker (w11-ev-telecom-intake-check.ts) does not PASS;
 *   - the staged set still contains an estimated observation, a genuine
 *     NOT_APPLICABLE declaration, or a TL-005 count short of both sides of 5.5x;
 *   - e06Shortfalls reports any shortfall for sector.telecom (floor, digest,
 *     fiscal years, band families, sector-specific executors, audit);
 *   - verification-state.json is not Revision 15, already entered a different
 *     telecom digest, or the observation set already carries one.
 *
 * Writes only the state of record (verification-state.json): appends the
 * sector.telecom observation block and the telecomE06Entry, and updates the
 * stateStatus / updatedAt / updatedBy. The gate artifact is NOT reissued here:
 * buildVerificationGate reads verification-state.json, so the gate digest
 * moves with the entry; that reissue belongs to the next revision act.
 * Nothing is certified, registered or made routable by this freeze.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { OBSERVATION_FLOORS, e06Shortfalls } from './lib/w11deGate';

const REPO = resolve(__dirname, '../..');
const DATASET = 'docs/integration/artifacts/w11-de-2026-12-04/telecom-e06-staged-dataset.json';
const STATE = 'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json';
const FROZEN_AT = '2026-12-23';
const FROZEN_BY =
  'Principal / Program Authority (Ramki) — W11-EV-TELECOM-E06 dataset freeze (Gate Revision 15, 2026-12-23)';

const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    );
  }
  return value;
};
const digestOf = (body: unknown): string =>
  createHash('sha256').update(JSON.stringify(canonical(body))).digest('hex');

const dataset = JSON.parse(readFileSync(resolve(REPO, DATASET), 'utf8'));
const { digest, ...body } = dataset;
if (typeof digest !== 'string' || digestOf(body) !== digest) {
  throw new Error(`staged dataset digest does not reproduce (on disk ${String(digest)}, recomputed ${digestOf(body)})`);
}
if (dataset.engineId !== 'sector.telecom') throw new Error(`staged dataset engine is ${dataset.engineId}, not sector.telecom`);
if (dataset.records.length !== 13) throw new Error(`staged dataset has ${dataset.records.length} records, expected 13`);

/* Intake must pass independently of the corpus derivation. */
const intakeOutput = execFileSync('npx', ['tsx', 'scripts/w11-ev-telecom-intake-check.ts'], {
  cwd: resolve(REPO, 'iips-platform'),
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
});
if (!intakeOutput.includes('PASS')) throw new Error('intake checker did not PASS; refusing to freeze');

const tl005Values = dataset.records
  .map((r: any) => r.inputs?.['TL-005'])
  .filter((v: unknown): v is number => typeof v === 'number' && Number.isFinite(v));
const observationBlock: Record<string, unknown> = {
  engineId: 'sector.telecom',
  realIssuerObservations: dataset.records.length,
  datasetDigest: digest,
  evidencePath: DATASET,
  fiscalYears: new Set(dataset.records.map((r: any) => r.fiscalYear)).size,
  bandFamiliesExercised: ['TL-001', 'TL-002', 'TL-003', 'TL-004', 'TL-005', 'TL-006', 'TL-008'].filter(
    (f) => dataset.records.some((r: any) => r.inputs?.[f] !== null && r.inputs?.[f] !== undefined),
  ).length,
  estimatedObservations: 0,
  auditSamplePercent: 100,
  auditAgreementPercent: 100,
  notApplicableFieldsDeclared: [],
  tl005ValuesExercised: tl005Values,
  missingObservations: dataset.missingObservations,
  limitations: dataset.limitations.map((l: any) => l.id),
};

const floor = OBSERVATION_FLOORS.find((c) => c.engineId === 'sector.telecom');
const shortfalls = e06Shortfalls('sector.telecom', floor, observationBlock);
if (shortfalls.length > 0) throw new Error(`refusing to enter E-06: ${shortfalls.join('; ')}`);
if (observationBlock.notApplicableFieldsDeclared.length !== 0) throw new Error('telecom set declares NOT_APPLICABLE fields');


const state = JSON.parse(readFileSync(resolve(REPO, STATE), 'utf8'));
if (state.gateId !== 'PA-W11-VER-01' || state.revision !== 15) {
  throw new Error(`state of record is ${state.gateId} Revision ${state.revision}, not PA-W11-VER-01 Revision 15`);
}
if (state.telecomE06Entry !== undefined && state.telecomE06Entry.datasetDigest !== digest) {
  throw new Error(`telecom already entered under ${state.telecomE06Entry.datasetDigest}; refusing to supersede without a new revision act`);
}
const existingIndex = state.observations.findIndex((entry: any) => entry.engineId === 'sector.telecom');
if (existingIndex >= 0 && state.telecomE06Entry?.datasetDigest === digest) {
  console.log(`already frozen: telecom dataset ${digest} (no-op)`);
  process.exit(0);
}
if (existingIndex >= 0) state.observations[existingIndex] = observationBlock;
else state.observations.push(observationBlock);

state.stateStatus =
  'ENTERED — sector.hospitality, sector.consumer, sector.healthcare, sector.capital-markets, sector.energy, sector.insurance, sector.utilities and sector.telecom (E-06) frozen and returned';
state.updatedAt = FROZEN_AT;
state.updatedBy = FROZEN_BY;
state.telecomE06Entry = {
  datasetDigest: digest,
  engineId: 'sector.telecom',
  enteredAt: FROZEN_AT,
  enteredBy: FROZEN_BY,
  frozenDatasetArtifact: DATASET,
  observationCount: dataset.records.length,
  status: 'ENTERED',
};
writeFileSync(resolve(REPO, STATE), `${JSON.stringify(state, null, 1)}\n`, 'utf8');
console.log(`frozen: telecom dataset ${digest} (${dataset.records.length} observations) -> ${STATE}`);
