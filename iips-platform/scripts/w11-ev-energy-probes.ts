#!/usr/bin/env tsx
/**
 * W11-EV-ENERGY — verification probes for the sector.energy verification record (SS16.635).
 *
 * Read-only probes against the running EnergyScoreEngineV3 and the enrolled v1.0.0/v3.0.0 band
 * tables:
 *   1. Boundary probes: every declared threshold of every v3.0.0 band family probed at
 *      cut-1e-6 / cut / cut+1e-6 through the engine's own band scorer, cross-checked against an
 *      independent replication of the band semantics (first-match; gt strict, gte inclusive,
 *      lt strict, range closed on both ends — the engine's documented v2.0.0 semantics).
 *   2. Paired v1.0.0 vs v3.0.0 cells: every populated corpus input cell (13 records x 8 fields)
 *      banded under both enrolled tables on the identical value; inflation (v3 rung > v1 rung)
 *      counted exactly. The three v3-only families (EM-ROCE, EM-FCF-YIELD, EM-EV-EBITDA) have no
 *      v1 pair and are counted separately. Lifting-cost cells are NOT_APPLICABLE on every corpus
 *      record and carry no paired cell.
 *
 * Writes docs/integration/artifacts/w11-ev-energy-e06-2026-12-22/energy-verification-probes-2026-12-22.json.
 * Throws (never partial-passes) if the replication disagrees with the running engine anywhere.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnergyCalibrationV3 } from '../src/sector-engines/energy/calibration/EnergyCalibrationV3';
import { EnergyScoreEngineV3 } from '../src/sector-engines/energy/scoring/EnergyScoreEngineV3';

const REPO = resolve(__dirname, '../..');
const readJson = (rel: string): any => JSON.parse(readFileSync(resolve(REPO, rel), 'utf8'));

const calibration: any = loadEnergyCalibrationV3();
const engine: any = new EnergyScoreEngineV3(calibration);
const v1: any = readJson('iips-platform/src/sector-engines/energy/energy-calibration-1.0.0.json');
const dataset: any = readJson('docs/integration/artifacts/w11-de-2026-12-04/energy-e06-staged-dataset.json');

type Band = Array<string | number>;
const expectedBand = (bands: Band[], value: number): number => {
  for (const b of bands) {
    const op = b[0] as string;
    if (op === 'gt' && value > (b[1] as number)) return b[2] as number;
    if (op === 'gte' && value >= (b[1] as number)) return b[2] as number;
    if (op === 'lt' && value < (b[1] as number)) return b[2] as number;
    if (op === 'range' && value >= (b[1] as number) && value <= (b[2] as number)) return b[3] as number;
  }
  throw new Error(`no band for value ${value}`);
};
const cutsOf = (bands: Band[]): number[] => {
  const cuts = new Set<number>();
  for (const b of bands) {
    cuts.add(b[1] as number);
    if (b[0] === 'range') cuts.add(b[2] as number);
  }
  return [...cuts].sort((a, c) => a - c);
};

// 1. Boundary probes through the running engine.
const EPS = 1e-6;
const boundary: Record<string, { cuts: number; probes: number; mismatches: number; throws: number }> = {};
let boundaryProbes = 0;
let boundaryMismatches = 0;
let boundaryThrows = 0;
for (const family of Object.keys(calibration.bandScores)) {
  const bands = calibration.bandScores[family] as Band[];
  const cuts = cutsOf(bands);
  let probes = 0;
  let mismatches = 0;
  let throws = 0;
  for (const cut of cuts) {
    for (const value of [cut - EPS, cut, cut + EPS]) {
      probes += 1;
      let expected: number | undefined;
      let expectedThrew = false;
      try { expected = expectedBand(bands, value); } catch { expectedThrew = true; }
      let actual: number | undefined;
      let actualThrew = false;
      try { actual = engine.band(family, value); } catch { actualThrew = true; }
      if (expectedThrew || actualThrew) {
        throws += 1;
        if (expectedThrew !== actualThrew) mismatches += 1;
      } else if (actual !== expected) {
        mismatches += 1;
      }
    }
  }
  boundary[family] = { cuts: cuts.length, probes, mismatches, throws };
  boundaryProbes += probes;
  boundaryMismatches += mismatches;
  boundaryThrows += throws;
}
if (boundaryMismatches > 0) throw new Error(`boundary replication mismatches: ${boundaryMismatches}`);

// 2. Paired v1.0.0 vs v3.0.0 cells over the frozen corpus inputs.
const FIELD_FAMILY: Record<string, string> = {
  productionGrowth: 'EM-006-production-growth',
  reserveReplacement: 'EM-008-reserve-replacement',
  ebitdaMargin: 'EM-001-ebitda-margin',
  debtEbitda: 'EM-003-leverage',
  transitionMix: 'EM-011-transition-mix',
  roce: 'EM-ROCE',
  fcfYield: 'EM-FCF-YIELD',
  evEbitda: 'EM-EV-EBITDA',
};
let compared = 0;
let inflated = 0;
let equal = 0;
let lowered = 0;
let newFamilyCells = 0;
let v1Unbanded = 0;
let replicationMismatches = 0;
const inflatedCells: string[] = [];
for (const record of dataset.records) {
  for (const [field, family] of Object.entries(FIELD_FAMILY)) {
    const value = record.inputs[field];
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`non-finite ${field} on ${record.recordId}`);
    const v3 = engine.band(family, value);
    if (expectedBand(calibration.bandScores[family], value) !== v3) replicationMismatches += 1;
    const v1Bands = v1.bandScores[family] as Band[] | undefined;
    if (!v1Bands) { newFamilyCells += 1; continue; }
    let v1Rung: number;
    try { v1Rung = expectedBand(v1Bands, value); } catch { v1Unbanded += 1; continue; }
    compared += 1;
    if (v3 > v1Rung) { inflated += 1; inflatedCells.push(`${record.recordId}:${field}`); }
    else if (v3 === v1Rung) equal += 1;
    else lowered += 1;
  }
}
if (replicationMismatches > 0) throw new Error(`corpus-cell replication mismatches: ${replicationMismatches}`);

const summary = {
  probeId: 'energy-verification-probes-2026-12-22',
  datasetDigest: dataset.digest,
  engine: 'EnergyScoreEngineV3 (energy-calibration-3.0.0), band scorer probed in-process',
  boundary: { families: Object.keys(boundary).length, probes: boundaryProbes, mismatches: boundaryMismatches, throws: boundaryThrows, perFamily: boundary },
  pairedV1V3: {
    corpusRecords: dataset.records.length,
    cellsCompared: compared,
    inflatedCells: inflated,
    equalCells: equal,
    loweredCells: lowered,
    newFamilyCellsNoV1Pair: newFamilyCells,
    v1UnbandedCells: v1Unbanded,
    inflationDetail: inflatedCells,
    note: 'liftingCost is NOT_APPLICABLE on all 13 integrated records (no populated paired cell); EM-007 boundary probes still exercised in section 1.',
  },
};
const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined).sort(([a, b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => [k, canonical(v)]));
  }
  return value;
};
(summary as any).digest = createHash('sha256').update(JSON.stringify(canonical(summary))).digest('hex');
const OUT = 'docs/integration/artifacts/w11-ev-energy-e06-2026-12-22/energy-verification-probes-2026-12-22.json';
writeFileSync(resolve(REPO, OUT), `${JSON.stringify(summary, null, 1)}\n`, 'utf8');
console.log(`boundary probes: ${boundaryProbes} probes, ${boundaryMismatches} mismatches, ${boundaryThrows} throws (both scorers agree)`);
console.log(`paired cells: compared ${compared}, inflated ${inflated}, equal ${equal}, lowered ${lowered}, new-family ${newFamilyCells}, v1-unbanded ${v1Unbanded}`);
console.log(`digest ${(summary as any).digest} -> ${OUT}`);
