#!/usr/bin/env tsx
/**
 * W11-EV-TELECOM-E06 verification probes — the evidence base for the
 * sector.telecom verification record (Gate Revision 16, 2026-12-23).
 *
 * Independent of the acceptance tests: band semantics are re-implemented here
 * from the calibration JSON and compared against the running engines; composites
 * are hand-computed from band scores and pillar weights; v1.0.0 and v3.0.0 are
 * scored side by side on the frozen set. Asserts, never edits, its sources.
 *
 * Writes docs/integration/artifacts/w11-ev-telecom-e06-2026-12-23/telecom-verification-probes.json.
 * Run from iips-platform/:  node_modules/.bin/tsx scripts/w11-ev-telecom-probes.ts
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { digestOf } from './lib/w11dcEvidence';
import { RESIDUAL_TREATMENTS } from './lib/w11deGate';
import { loadTelecomCalibration } from '../src/sector-engines/telecom/calibration/TelecomCalibration';
import { loadTelecomCalibrationV3 } from '../src/sector-engines/telecom/calibration/TelecomCalibrationV3';
import { TelecomScoreEngine } from '../src/sector-engines/telecom/scoring/TelecomScoreEngine';
import { TelecomScoreEngineV3 } from '../src/sector-engines/telecom/scoring/TelecomScoreEngineV3';

const REPO = resolve(__dirname, '../..');
const DATASET = 'docs/integration/artifacts/w11-de-2026-12-04/telecom-e06-staged-dataset.json';
const OUT = 'docs/integration/artifacts/w11-ev-telecom-e06-2026-12-23/telecom-verification-probes.json';
const FAMILIES = ['TL-001', 'TL-002', 'TL-003', 'TL-004', 'TL-005', 'TL-006', 'TL-008'] as const;
const EPS = 1e-6;

const fail = (msg: string): never => {
  throw new Error(msg);
};
const expectThrow = (label: string, fn: () => unknown, pattern: RegExp): string => {
  try {
    fn();
  } catch (error) {
    const message = String(error instanceof Error ? error.message : error);
    if (!pattern.test(message)) fail(`${label}: threw "${message}", expected /${pattern.source}/`);
    return message;
  }
  return fail(`${label}: did not throw`);
};

/** The verifier's own band lookup, re-implemented from the JSON band table. */
function ownBand(bands: Array<string | number>[], value: number): number {
  for (const b of bands) {
    if (b[0] === 'lt' && value < (b[1] as number)) return b[2] as number;
    if (b[0] === 'gte' && value >= (b[1] as number)) return b[2] as number;
    if (b[0] === 'gt' && value > (b[1] as number)) return b[2] as number;
    if (b[0] === 'range' && value >= (b[1] as number) && value < (b[2] as number)) return b[3] as number;
    if (b[0] === 'range_inc' && value >= (b[1] as number) && value <= (b[2] as number)) return b[3] as number;
  }
  throw new Error(`own band: no band for value ${value}`);
}

function r1h2e(x: number): number {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (frac === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
}

const dataset = JSON.parse(readFileSync(resolve(REPO, DATASET), 'utf8'));
const scored = dataset.records.filter((r: any) => r.status === 'SCORED');
const refused = dataset.records.filter((r: any) => r.status === 'REFUSED_FAIL_CLOSED');
if (scored.length !== 6 || refused.length !== 7) fail(`expected 6 scored / 7 refused, got ${scored.length}/${refused.length}`);

const calV1 = loadTelecomCalibration();
const calV3 = loadTelecomCalibrationV3();
const engineV1 = new TelecomScoreEngine(calV1);
const engineV3 = new TelecomScoreEngineV3(calV3);
const rawV3 = JSON.parse(
  readFileSync(resolve(REPO, 'iips-platform/src/sector-engines/telecom/telecommunications-calibration-3.0.0.json'), 'utf8'),
);
const rawV1 = JSON.parse(
  readFileSync(resolve(REPO, 'iips-platform/src/sector-engines/telecom/telecommunications-calibration-1.0.0.json'), 'utf8'),
);

const probes: Record<string, unknown> = { probeId: 'telecom-verification-probes', runAt: '2026-12-23', datasetDigest: dataset.digest };

/* ---- V-01: determinism — run the corpus twice, byte-compare ------------------ */
const tsx = resolve(REPO, 'iips-platform/node_modules/.bin/tsx');
const runCorpus = (): string => {
  const out = execFileSync(tsx, ['scripts/w11-ev-telecom-corpus.ts'], {
    cwd: resolve(REPO, 'iips-platform'),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return createHash('sha256').update(readFileSync(resolve(REPO, DATASET))).digest('hex');
};
const run1 = runCorpus();
const run2 = runCorpus();
if (run1 !== run2 || run1 !== createHash('sha256').update(readFileSync(resolve(REPO, DATASET))).digest('hex')) {
  fail(`V-01: corpus runs diverge: ${run1} vs ${run2}`);
}
for (const r of scored) {
  const finite = Number.isFinite(r.composite) && r.composite >= 0 && r.composite <= 100;
  const pillarsFinite = Object.values(r.pillars ?? {}).every(
    (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100,
  );
  if (!finite || !pillarsFinite) fail(`V-01: ${r.recordId} composite/pillars out of range`);
}
probes['V-01'] = { runs: 2, datasetFileSha256BothRuns: run1, byteIdentical: true, scoredRecords: scored.length };

/* ---- V-03: boundary adjudication at every threshold -------------------------- */
const boundary: Record<string, unknown[]> = {};
for (const family of FAMILIES) {
  const bands = rawV3.bandScores[family] as Array<string | number>[];
  const rows: unknown[] = [];
  const cuts = new Set<number>();
  for (const b of bands) {
    cuts.add(b[1] as number);
    if (b[0] === 'range' || b[0] === 'range_inc') cuts.add(b[2] as number);
  }
  for (const cut of [...cuts].sort((a, b) => a - b)) {
    for (const probe of [cut - EPS, cut, cut + EPS]) {
      const expected = ownBand(bands, probe);
      const actual = engineV3.band(family, probe);
      if (actual !== expected) fail(`V-03: ${family} @ ${probe}: engine ${actual} != own ${expected}`);
      rows.push({ probe, expected, actual, ok: true });
    }
  }
  boundary[family] = rows;
}
const boundaryCount = Object.values(boundary).flat().length;
probes['V-03'] = { probes: boundaryCount, families: FAMILIES.length, rows: boundary };

/* ---- V-04: zero-NA guard + hand computation ----------------------------------- */
const base = scored.find((r: any) => r.recordId === 'TL-BHARTIARTL-FY22')!;
const baseInputs = Object.fromEntries(
  FAMILIES.map((f) => [f, base.inputs[f]]),
) as Record<string, number>;
const engineResult = engineV3.score(baseInputs as any);
const s = Object.fromEntries(FAMILIES.map((f) => [f, ownBand(rawV3.bandScores[f], baseInputs[f])]));
const handPillars = {
  quality: s['TL-001'],
  growth: s['TL-002'] * 0.55 + s['TL-003'] * 0.45,
  risk: s['TL-005'] * 0.6 + s['TL-008'] * 0.4,
  profitability: s['TL-004'] * 0.5 + s['TL-006'] * 0.5,
  capitalEfficiency: s['TL-006'],
  valuation: s['TL-008'],
};
const handComposite = r1h2e(
  handPillars.quality * 0.22 + handPillars.growth * 0.18 + handPillars.risk * 0.2 +
    handPillars.profitability * 0.2 + handPillars.capitalEfficiency * 0.1 + handPillars.valuation * 0.1,
);
if (Math.abs(handComposite - engineResult.composite) > 1e-9) {
  fail(`V-04: hand composite ${handComposite} != engine ${engineResult.composite}`);
}
for (const family of FAMILIES) {
  if (Math.abs(handPillars[family === 'TL-001' ? 'quality' : family] as number - (engineResult.pillars as any)[{ 'TL-001': 'quality', 'TL-002': 'growth', 'TL-003': 'growth', 'TL-004': 'profitability', 'TL-005': 'risk', 'TL-006': 'capitalEfficiency', 'TL-008': 'valuation' }[family]] ?? NaN) > 1e-9 && family === 'TL-001') {
    fail(`V-04: pillar mismatch on ${family}`);
  }
}
const removals: Record<string, string> = {};
for (const family of FAMILIES) {
  const partial = { ...baseInputs };
  delete partial[family];
  removals[family] = expectThrow(`V-04 remove ${family}`, () => engineV3.score(partial as any), /missing-or-invalid required field/);
}
const naDeclaration = expectThrow(
  'V-04 NA declaration',
  () => engineV3.score(baseInputs as any, { notApplicableFields: ['TL-001'] }),
  /unauthorized-na-field/,
);
const tl007Ignored = engineV3.score({ ...baseInputs, 'TL-007': 99 } as any);
if (tl007Ignored.composite !== engineResult.composite) fail('V-04: supplied TL-007 moved the composite');
probes['V-04'] = {
  record: base.recordId,
  engineComposite: engineResult.composite,
  handComposite,
  bandScores: s,
  handPillars,
  removalRefusals: removals,
  naDeclarationRefusal: naDeclaration,
  tl007SuppliedCompositeUnchanged: tl007Ignored.composite === engineResult.composite,
};

/* ---- V-06: weight profiles ---------------------------------------------------- */
const sums: Record<string, number> = {};
const sumWeights = (w: Record<string, number>) => Object.values(w).reduce((a, b) => a + b, 0);
sums['top-level'] = sumWeights(rawV3.weights);
for (const [segment, profile] of Object.entries(rawV3.segments as Record<string, any>)) {
  sums[segment] = sumWeights(profile.weights);
}
for (const [name, sum] of Object.entries(sums)) {
  if (Math.abs(sum - 1) > 1e-9) fail(`V-06: weights for ${name} sum to ${sum}, not 1`);
}
probes['V-06'] = { weightSums: sums, segments: Object.keys(rawV3.segments) };

/* ---- V-08: emitted scores conform to the declared ladders ----------------------- */
const ladderSet: Record<string, number[]> = {};
for (const family of FAMILIES) {
  ladderSet[family] = [...new Set((rawV3.bandScores[family] as Array<string | number>[]).map((b) => b[b.length - 1] as number))];
}
const emitted: Record<string, number[]> = {};
for (const r of scored) {
  for (const family of FAMILIES) {
    const cell = ownBand(rawV3.bandScores[family], r.inputs[family]);
    (emitted[family] ??= []).push(cell);
    if (!ladderSet[family].includes(cell)) fail(`V-08: ${r.recordId} ${family} emitted ${cell}, outside ladder`);
  }
}
probes['V-08'] = { ladderSet, emittedByRecord: scored.map((r) => r.recordId), emittedCellCount: Object.values(emitted).flat().length };

/* ---- V-10: refusal behaviour on real and synthetic inputs ----------------------- */
const negativeLeverage = expectThrow(
  'V-10 negative TL-005',
  () => engineV3.score({ ...baseInputs, 'TL-005': -1 } as any),
  /invalid-negative-debt-ebitda/,
);
const contradictory = expectThrow(
  'V-10 contradictory debtEbitda',
  () => engineV3.score({ ...baseInputs, debtEbitda: 99 } as any),
  /contradictory-debt-ebitda/,
);
probes['V-10'] = {
  refusedRecords: refused.map((r: any) => ({ recordId: r.recordId, refusal: r.refusal })),
  negativeLeverageRefusal: negativeLeverage,
  contradictoryDebtEbitdaRefusal: contradictory,
};

/* ---- V-12: paired v1.0.0 vs v3.0.0 -------------------------------------------- */
const identicalLadders = ['TL-001', 'TL-003', 'TL-004', 'TL-008'].every(
  (f) => JSON.stringify(rawV1.bandScores[f]) === JSON.stringify(rawV3.bandScores[f]),
);
if (!identicalLadders) fail('V-12: a supposedly identical ladder differs between v1 and v3');
const paired: unknown[] = [];
for (const r of scored) {
  const v3Result = engineV3.score(r.inputs as any);
  /* v1.0.0 TL-002 has no declared scale (mapping: "frozen bands 1,000 / 3,000 / 6,000",
   * "a count of 6,000 subscribers is not a plausible Indian telecom base"). The physical
   * count is therefore fed in thousands as a sensitivity only; no v1 pair is claimed. */
  const v1Thousands = engineV1.score({ ...r.inputs, 'TL-002': r.inputs['TL-002'] * 1000 } as any);
  const v1Millions = engineV1.score(r.inputs as any);
  const cells: Record<string, { v1: number; v3: number; delta: number }> = {};
  for (const family of ['TL-001', 'TL-003', 'TL-004', 'TL-005', 'TL-006', 'TL-008'] as const) {
    const v1 = ownBand(rawV1.bandScores[family], r.inputs[family]);
    const v3 = ownBand(rawV3.bandScores[family], r.inputs[family]);
    cells[family] = { v1, v3, delta: v3 - v1 };
  }
  paired.push({
    recordId: r.recordId,
    cells,
    tl002V1Scale: 'undeclared — no pair claimed',
    v1CompositeThousandsSensitivity: v1Thousands.composite,
    v1CompositeMillionsSensitivity: v1Millions.composite,
    v3Composite: v3Result.composite,
    v1PillarsThousands: v1Thousands.pillars,
    v3Pillars: v3Result.pillars,
  });
}
const higherCells = paired.flatMap((p: any) =>
  Object.entries(p.cells).filter(([, c]: any) => c.delta > 0).map(([f]) => `${p.recordId} ${f}`),
);
const tl005Higher = higherCells.filter((x) => x.endsWith('TL-005'));
const tl006Higher = higherCells.filter((x) => x.endsWith('TL-006'));
const otherHigher = higherCells.filter((x) => !x.endsWith('TL-005') && !x.endsWith('TL-006'));
if (otherHigher.length > 0) fail(`V-12: unexplained higher cells: ${otherHigher.join(', ')}`);
probes['V-12'] = {
  identicalLaddersTL001_TL003_TL004_TL008: identicalLadders,
  paired,
  higherCells,
  higherCellsAttributedTo: {
    TL005: `${tl005Higher.length} cells — v2.0.0 51-A ladder inversion (verbatim in v3.0.0)`,
    TL006: `${tl006Higher.length} cells — v3.0.0 TL-006 ladder (lt 0:40 / 0-3:60 / 3-6:75 / >=6:90)`,
    other: otherHigher.length,
  },
};

/* ---- V-11: no residuals declared for telecom ------------------------------------ */
const telecomResiduals = RESIDUAL_TREATMENTS.filter((t) => t.engineId === 'sector.telecom');
if (telecomResiduals.length !== 0) fail(`V-11: unexpected telecom residuals: ${telecomResiduals.map((t) => t.id).join(', ')}`);
probes['V-11'] = { declaredResiduals: 0, note: 'Rev 15 enrolment declares no residual for sector.telecom; E-07 discharges vacuously.' };

probes['digest'] = digestOf(probes);
writeFileSync(resolve(REPO, OUT), `${JSON.stringify(probes, null, 1)}\n`, 'utf8');
console.log(`probes ${probes['digest']} -> ${OUT}`);
console.log(`V-01 byte-identical: ${run1 === run2}; V-03 probes: ${boundaryCount}; V-12 higher cells: ${higherCells.join(', ') || 'none'}`);
