#!/usr/bin/env tsx
/**
 * W11-EV-AUTO-E06 — the engine checks behind the sector.auto verification record (V-01 to V-12), run on the
 * frozen dataset. Switch points are found by bisection on the running engine, not read from the calibration.
 * Any failed check throws. Run from `iips-platform/`:  npx tsx scripts/w11-ev-auto-probes.ts
 */
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { loadAutoCalibration } from '../src/sector-engines/auto/calibration/AutoCalibration';
import { loadAutoCalibrationV3 } from '../src/sector-engines/auto/calibration/AutoCalibrationV3';
import { AutoScoreEngine } from '../src/sector-engines/auto/scoring/AutoScoreEngine';
import { AutoScoreEngineV3 } from '../src/sector-engines/auto/scoring/AutoScoreEngineV3';
import { digestOf } from './lib/w11deGate';
import { DATASET_PATH, buildAutoDataset } from './w11-ev-auto-corpus';

const REPO = resolve(__dirname, '../..');
const OUT = 'docs/integration/artifacts/w11-ev-auto-e06-2026-12-23/auto-verification-probes-2026-12-23.json';
const FIELDS = ['AU-001', 'AU-002', 'AU-003', 'AU-004', 'AU-005', 'AU-006', 'AU-008'] as const;
type Field = (typeof FIELDS)[number];
type Inputs = Record<Field, number>;

const need = (ok: boolean, message: string): void => { if (!ok) throw new Error(`FAIL ${message}`); };
const round = (x: number): number => Math.round(x * 1e6) / 1e6;

const calibration: any = loadAutoCalibrationV3();
const v3 = new AutoScoreEngineV3(calibration);
const v1Calibration = loadAutoCalibration();
const v1 = new AutoScoreEngine(v1Calibration);
const score = (inputs: Partial<Inputs>, raw: object = { subSegment: 'oem' }) => v3.score({ ...inputs } as never, raw as never);

const dataset = buildAutoDataset();
const committed = JSON.parse(readFileSync(resolve(REPO, DATASET_PATH), 'utf8'));
need(committed.digest === dataset.digest, 'committed dataset does not rebuild');
const records = dataset.records as { recordId: string; inputs: Inputs; pillars: any; composite: number }[];

/* My own scoring from the published ladder and weights, sharing no code with the engine. */
const LADDER: Record<Field, { cuts: number[]; scores: number[] }> = {
  'AU-001': { cuts: [50000, 100000, 150000], scores: [40, 60, 71.6, 90] },
  'AU-002': { cuts: [60, 75, 85], scores: [40, 60, 75, 90] },
  'AU-003': { cuts: [10, 18, 25], scores: [40, 60, 71.6, 90] },
  'AU-004': { cuts: [10, 15, 22], scores: [40, 60, 71.6, 90] },
  'AU-005': { cuts: [20, 35, 55], scores: [40, 60, 71.6, 90] },
  'AU-006': { cuts: [5, 8, 12], scores: [40, 60, 71.6, 90] },
  'AU-008': { cuts: [1.5, 2, 4], scores: [90, 75, 71.6, 40] },
};
const rung = (f: Field, x: number): number => LADDER[f].scores[LADDER[f].cuts.filter((cut) => x >= cut).length];
const byHand = (i: Inputs): number => {
  const s = (f: Field): number => rung(f, i[f]);
  return 0.22 * (s('AU-001') + s('AU-005')) / 2 + 0.18 * (s('AU-002') + s('AU-003')) / 2 +
    0.2 * (0.6 * s('AU-008') + 0.4 * s('AU-006')) + 0.2 * s('AU-004') + 0.1 * s('AU-006') + 0.1 * (s('AU-008') + s('AU-001')) / 2;
};

/* V-01 and V-04: range, two identical runs, hand computation. */
const weightSum = Object.values(calibration.weights as Record<string, number>).reduce((a, b) => a + b, 0);
need(Math.abs(weightSum - 1) < 1e-9, 'weights do not sum to 1');
const replication = records.map((r) => {
  const a = score(r.inputs);
  need(JSON.stringify(a) === JSON.stringify(score(r.inputs)) && a.composite === r.composite, `${r.recordId} not repeatable`);
  need([a.composite, ...Object.values(a.pillars)].every((x) => typeof x === 'number' && x >= 0 && x <= 100), `${r.recordId} out of range`);
  const p: any = a.pillars; const w = calibration.weights;
  const unrounded = Object.keys(w).reduce((t, k) => t + p[k] * w[k], 0);
  need(Math.abs(unrounded - byHand(r.inputs)) < 1e-9, `${r.recordId} hand computation differs`);
  need(Math.abs(a.composite - byHand(r.inputs)) <= 0.05 + 1e-9, `${r.recordId} rounding`);
  return { recordId: r.recordId, composite: a.composite, byHand: round(byHand(r.inputs)) };
});

const MANIFEST = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23/v3-a13-pin-manifest-rev19.json';
const CALIBRATION = 'iips-platform/src/sector-engines/auto/automobile-calibration-3.0.0.json';
const calibrationSha256 = createHash('sha256').update(readFileSync(resolve(REPO, CALIBRATION))).digest('hex');
const pinned = JSON.parse(readFileSync(resolve(REPO, MANIFEST), 'utf8')).entries.find((e: any) => e.path === CALIBRATION);
need(pinned?.sha256 === calibrationSha256, 'calibration hash is not the pinned one');

/* V-06: both declared segments can be selected. The supplier run is a synthetic reachability check, not an observation. */
const { 'AU-001': _units, ...supplierInputs } = records[0].inputs;
const supplier = score(supplierInputs, { subSegment: 'supplier', notApplicableFields: ['AU-001'] });
need(supplier.segment === 'supplier' && supplier.pillars.valuation === null && score(records[0].inputs).segment === 'oem', 'a declared segment is unreachable');

/* V-02 and V-03: recover every switch point from the running engine's own output. */
const base: Inputs = { 'AU-001': 120000, 'AU-002': 80, 'AU-003': 14, 'AU-004': 12, 'AU-005': 30, 'AU-006': 6, 'AU-008': 1.8 };
const observed = (f: Field, x: number): number => {
  const p: any = score({ ...base, [f]: x }).pillars;
  const half = (total: number, other: Field): number => 2 * total - rung(other, base[other]);
  const value = {
    'AU-001': () => half(p.quality, 'AU-005'), 'AU-005': () => half(p.quality, 'AU-001'),
    'AU-002': () => half(p.growth, 'AU-003'), 'AU-003': () => half(p.growth, 'AU-002'),
    'AU-004': () => p.profitability, 'AU-006': () => p.capitalEfficiency,
    'AU-008': () => (p.risk - 0.4 * rung('AU-006', base['AU-006'])) / 0.6,
  }[f]();
  return round(value);
};
const SWEEP: Record<Field, [number, number]> = {
  'AU-001': [0, 400000], 'AU-002': [0, 100], 'AU-003': [-60, 80], 'AU-004': [-40, 60], 'AU-005': [0, 100], 'AU-006': [0, 30], 'AU-008': [0, 20],
};
const switches = FIELDS.map((f) => {
  const [lo, hi] = SWEEP[f]; const N = 20000; const found: number[] = [];
  let x0 = lo; let s0 = observed(f, lo); const rungs = [s0];
  for (let i = 1; i <= N; i += 1) {
    const x1 = lo + ((hi - lo) * i) / N; const s1 = observed(f, x1);
    if (s1 !== s0) {
      let a = x0; let b = x1;
      while (b - a > 1e-8 * Math.max(1, Math.abs(b))) { const m = (a + b) / 2; if (observed(f, m) === s0) a = m; else b = m; }
      found.push(b); rungs.push(s1);
    }
    x0 = x1; s0 = s1;
  }
  const { cuts, scores } = LADDER[f];
  need(found.length === cuts.length && found.every((x, i) => Math.abs(x - cuts[i]) <= Math.max(1e-6, 1e-8 * cuts[i])), `${f} switch points ${found}`);
  need(JSON.stringify(rungs) === JSON.stringify(scores), `${f} rungs ${rungs}`);
  const declared = calibration.bandScores[f].map((b: any[]) => (b[0] === 'range' ? b[1] : b[0] === 'gte' ? b[1] : null)).filter((x: any) => x !== null);
  need(JSON.stringify(declared) === JSON.stringify(cuts), `${f} calibration thresholds ${declared}`);
  const boundary = cuts.map((cut, i) => {
    const at = [cut - 1e-6, cut, cut + 1e-6].map((x) => observed(f, x));
    need(at[0] === scores[i] && at[1] === scores[i + 1] && at[2] === scores[i + 1], `${f} boundary ${cut}`);
    return { cut, below: at[0], at: at[1], above: at[2] };
  });
  return { field: f, found: found.map(round), boundary };
});

/* V-04 (carmaker form) and V-10: refuse, never substitute. */
const refusal = (name: string, inputs: object, raw: object, expected: string) => {
  let message = '';
  try { v3.score(inputs as never, raw as never); } catch (error) { message = (error as Error).message; }
  need(message.startsWith(expected), `${name}: ${message || 'accepted'}`);
  return { name, message };
};
const real = records[4].inputs;
const oem = { subSegment: 'oem' };
const refusals = [
  ...FIELDS.map((f) => refusal(`MARUTI-FY24 without ${f}`, { ...real, [f]: undefined }, oem, `missing-or-invalid required field ${f}`)),
  refusal('MARUTI-FY24 with AU-001 NOT_APPLICABLE', real, { ...oem, notApplicableFields: ['AU-001'] }, 'na-field-not-permitted-for-subsector'),
  refusal('MARUTI-FY24 without a segment', real, {}, 'selector-missing'),
  refusal('MARUTI-FY24 with negative leverage', { ...real, 'AU-008': -1 }, oem, 'invalid-negative AU-008'),
  /* AUTO-MARUTI-FY26.pdf: production p. 136, accounts p. 222. The report prints no usable market share. */
  refusal('MARUTI-FY26 as filed (market share not disclosed)', {
    'AU-001': 2347792, 'AU-002': (100 * 2347792) / 2400000, 'AU-003': 100 * (1833160 / 1529130 - 1), 'AU-004': (100 * (191185 + 2387 + 67417)) / 1833160,
  }, oem, 'missing-or-invalid required field AU-005'),
];
const nil = records.filter((r) => r.inputs['AU-008'] === 0).map((r) => r.recordId);
need(nil.length === 2 && nil.every((id) => records.find((r) => r.recordId === id)!.pillars.risk === 70), 'nil debt must score as zero leverage');

/* V-07: the closed defects, before and after, on real values. */
const v1band = (f: Field, x: number): number => v1.band(f, x);
const defects = records.filter((r) => rung('AU-002', r.inputs['AU-002']) < v1band('AU-002', r.inputs['AU-002']))
  .map((r) => ({ recordId: r.recordId, capacityUse: round(r.inputs['AU-002']), v1: v1band('AU-002', r.inputs['AU-002']), v3: rung('AU-002', r.inputs['AU-002']) }));
need(defects.length >= 2, 'AU-002 ladder correction not exercised twice');
const ignored = [1, 5000].every((x) => score({ ...real, 'AU-007': x } as never).composite === score(real).composite);
need(ignored, 'AU-007 is read');

/* V-08 and V-09: ladder conformance and both sides of a threshold. */
const emitted = [...new Set(records.flatMap((r) => FIELDS.map((f) => rung(f, r.inputs[f]))))].sort((a, b) => a - b);
need(JSON.stringify(emitted) === JSON.stringify([40, 60, 71.6, 75, 90]), `emitted ${emitted}`);
const coverage = FIELDS.map((f) => ({ field: f, rungs: [...new Set(records.map((r) => rung(f, r.inputs[f])))].sort((a, b) => a - b) }));
need(coverage.every((c) => c.rungs.length >= 2), 'a family is single-sided');

/* V-12: no field may score higher than in v1.0.0. */
const inflation = records.map((r) => {
  const cells = FIELDS.map((f) => ({ f, d: rung(f, r.inputs[f]) - v1band(f, r.inputs[f]) }));
  need(cells.every((c) => c.d <= 0), `${r.recordId} has a higher cell`);
  const old = v1.score(r.inputs as never).composite;
  need(r.composite <= old, `${r.recordId} composite rose`);
  return { recordId: r.recordId, v1: old, v3: r.composite, delta: round(r.composite - old), lowerFields: cells.filter((c) => c.d < 0).map((c) => c.f) };
});

/* Limits: how far a composite moves if a judgement had gone the other way. */
const swap = (id: string, change: Partial<Inputs>) => {
  const r = records.find((x) => x.recordId === id)!;
  const other = score({ ...r.inputs, ...change }).composite;
  return { recordId: id, change, frozen: r.composite, other, delta: round(Math.abs(other - r.composite)) };
};
const component = (id: string, name: string): any[] => (dataset.records.find((r: any) => r.recordId === id) as any).components[name];
const tata = records.filter((r) => r.recordId.startsWith('TATA')).map((r) =>
  swap(r.recordId, { 'AU-006': (100 * component(r.recordId, 'researchAndDevelopment')[0].value) / component(r.recordId, 'revenue')[0].value }));
const tata21 = component('TATA-FY21', 'researchAndDevelopment');
const limits = {
  tataExpensedRdOnly: tata,
  tataFy21WithoutOverheads: swap('TATA-FY21', { 'AU-006': (100 * (tata21[0].value + tata21[1].value - 8061.2)) / component('TATA-FY21', 'revenue')[0].value }),
  marutiFy24CapacityAbout2350000: swap('MARUTI-FY24', { 'AU-002': (100 * 1984579) / 2350000 }),
  hyundaiFy23RdUpperBound: swap('HYUNDAI-FY23', { 'AU-006': (100 * (328.85 + 22609.82)) / 603075.8 }),
  hyundaiFy24WithoutOtherIncome: swap('HYUNDAI-FY24', { 'AU-004': (100 * (82398.74 + 1580.79 + 22079.31 - 14732.68)) / 698290.57 }),
  atulFy18GrowthAsFiled: swap('ATUL-FY18', { 'AU-003': 100 * (56933.27 / 53191.43 - 1) }),
  atulFy19GrowthAsFiled: swap('ATUL-FY19', { 'AU-003': 100 * (66675.7 / 56933.27 - 1) }),
};

const body = {
  artifactId: 'auto-verification-probes', date: '2026-12-23', engineId: 'sector.auto', datasetDigest: dataset.digest,
  calibrationSha256, weights: calibration.weights, weightSum: round(weightSum),
  replication, switches, refusals, nilDebtRecords: nil, defects, emitted, coverage, inflation, limits,
};
const artifact = { ...body, digest: digestOf(body) };
mkdirSync(dirname(resolve(REPO, OUT)), { recursive: true });
writeFileSync(resolve(REPO, OUT), `${JSON.stringify(artifact, null, 1)}\n`);
console.log(`probes ${artifact.digest}: all checks passed`);
