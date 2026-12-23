#!/usr/bin/env tsx
/**
 * W11-EV-MATERIALS-E06 — the engine checks behind the sector.materials verification record (V-01 to V-12; V-09 is
 * `w11-ev-materials-second-read.py`), run on the frozen dataset. Switch points are found by bisection on the
 * running engine, not read from the calibration, and the composite is recomputed here in whole numbers.
 * Any failed check throws. One behaviour is measured and recorded rather than asserted: what another
 * sub-segment or archetype label would score. Run from `iips-platform/`:  npx tsx scripts/w11-ev-materials-probes.ts
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { EngineApiAdapter } from '../src/integration/EngineApiAdapter';
import { CERTIFIED_ENGINES_V3, getEngineEntryV3 } from '../src/integration/EngineRegistry';
import { loadMaterialsCalibration } from '../src/sector-engines/materials/calibration/MaterialsCalibration';
import { loadMaterialsCalibrationV3 } from '../src/sector-engines/materials/calibration/MaterialsCalibrationV3';
import { MaterialsScoreEngine } from '../src/sector-engines/materials/scoring/MaterialsScoreEngine';
import { MaterialsScoreEngineV3 } from '../src/sector-engines/materials/scoring/MaterialsScoreEngineV3';
import { digestOf } from './lib/w11deGate';
import { evaluateMaterialsV12 } from './lib/w11deMaterialsV12';
import { DATASET_PATH, buildMaterialsDataset } from './w11-ev-materials-corpus';

const REPO = resolve(__dirname, '../..');
const OUT = 'docs/integration/artifacts/w11-ev-materials-e06-2026-12-23/materials-verification-probes-2026-12-23.json';
const RULINGS = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev18-2026-12-23';
const FIELDS = ['MM-001', 'MM-002', 'MM-003', 'MM-004', 'MM-005', 'MM-006', 'MM-008'] as const;
const PILLARS = ['quality', 'growth', 'risk', 'profitability', 'capitalEfficiency', 'valuation'] as const;
const SEGMENTS = ['steel', 'cement', 'aluminium', 'diversified'] as const;
const ARCHETYPES = ['integrated', 'producer', 'processor', 'hybrid'] as const;
type Field = (typeof FIELDS)[number];
type Segment = (typeof SEGMENTS)[number];
type Inputs = Partial<Record<Field, number>>;
interface Frozen {
  recordId: string; subSegment: Segment; archetype: string; inputs: Inputs; notApplicableFields: string[];
  pillars: Record<string, number | null>; composite: number; verdict: string;
}

const need = (ok: boolean, message: string): void => { if (!ok) throw new Error(`FAIL ${message}`); };
const round = (x: number): number => Math.round(x * 1e6) / 1e6;
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const json = (path: string): any => JSON.parse(readFileSync(resolve(REPO, path), 'utf8'));

const calibration: any = loadMaterialsCalibrationV3();
const v3 = new MaterialsScoreEngineV3(calibration);
const v1 = new MaterialsScoreEngine(loadMaterialsCalibration());
const api = new EngineApiAdapter();

const dataset = buildMaterialsDataset();
need(json(DATASET_PATH).digest === dataset.digest, 'committed dataset does not rebuild');
const records = dataset.records as unknown as Frozen[];
const record = (id: string): Frozen => {
  const found = records.find((r) => r.recordId === id);
  if (!found) throw new Error(`no record ${id}`);
  return found;
};

/** One call through the public 3.0 API, which is what a user of the engine reaches. */
const call = (inputs: object, selectors: { subSegment?: string; archetype?: string; notApplicableFields?: string[] }): any => {
  try {
    return api.execute({ apiVersion: '3.0', engineId: 'sector.materials', requestId: 'probe', inputs: { ...inputs } as Record<string, unknown>, ...selectors });
  } catch (error) {
    return { state: 'FAILED', reason: (error as Error).message };
  }
};
const selectorsOf = (r: Frozen) => ({ subSegment: r.subSegment, archetype: r.archetype, notApplicableFields: [...r.notApplicableFields] });
const scoreRecord = (r: Frozen, inputs: Inputs = r.inputs): any => call(inputs, selectorsOf(r));

/* My own scoring from the ratified ladder and weights (PA-W11-SCORE-08), sharing no code with the engine. */
const LADDER: Record<string, { cuts: number[]; scores: number[] }> = {
  'MM-001': { cuts: [40, 60, 75], scores: [40, 60, 74.9, 90] },
  'MM-002 steel': { cuts: [2000, 5000, 12000], scores: [40, 60, 75, 90] },
  'MM-002 cement': { cuts: [5000, 15000, 35000], scores: [40, 60, 75, 90] },
  'MM-002 aluminium': { cuts: [400, 1000, 1800], scores: [40, 60, 75, 90] },
  'MM-003': { cuts: [8, 11, 15], scores: [40, 60, 74.9, 90] },
  'MM-004': { cuts: [8, 14, 20], scores: [40, 60, 75, 90] },
  'MM-005': { cuts: [3, 5, 9], scores: [90, 74.9, 60, 40] },
  'MM-006': { cuts: [10, 15, 25], scores: [40, 60, 74.9, 90] },
  'MM-008 steel': { cuts: [5, 7.5, 10], scores: [90, 75, 55, 35] },
  'MM-008 aluminium': { cuts: [5, 7.5, 10], scores: [90, 75, 55, 35] },
  'MM-008 cement': { cuts: [8, 12, 16], scores: [90, 75, 55, 35] },
  'MM-008 diversified': { cuts: [5, 8, 11], scores: [90, 75, 55, 35] },
};
/* Weights in thousandths. */
const WEIGHTS: Record<Segment, number[]> = {
  steel: [200, 150, 200, 200, 150, 100],
  cement: [250, 100, 200, 250, 100, 100],
  aluminium: [200, 150, 250, 200, 100, 100],
  diversified: [220, 150, 200, 200, 130, 100],
};
const ARCHETYPE_RISK: Record<string, number> = { integrated: 10, producer: 11, processor: 10, hybrid: 10 };
const ladderOf = (f: Field, segment: Segment) => LADDER[f === 'MM-002' || f === 'MM-008' ? `${f} ${segment}` : f];
/** A score in tenths, so that everything below is whole-number arithmetic. */
const tenthsOf = (f: Field, x: number | undefined, segment: Segment): number | null => {
  if (x === undefined) return null;
  const l = ladderOf(f, segment);
  return Math.round(10 * l.scores[l.cuts.filter((cut) => x >= cut).length]);
};
const halfEven = (num: number, den: number): number => {
  const q = Math.floor(num / den); const twice = 2 * (num - q * den);
  return twice > den || (twice === den && q % 2 === 1) ? q + 1 : q;
};
const mean = (a: number | null, b: number | null): number | null =>
  a === null ? b : b === null ? a : halfEven(a + b, 2);
const byHand = (r: Frozen) => {
  const s = (f: Field) => tenthsOf(f, r.inputs[f], r.subSegment);
  const tenths = [s('MM-001'), mean(s('MM-002'), s('MM-003')), s('MM-005'), mean(s('MM-003'), s('MM-004')), s('MM-006'), s('MM-008')];
  const weights = WEIGHTS[r.subSegment].map((w, i) => (i === 2 ? (w * ARCHETYPE_RISK[r.archetype]) / 10 : w));
  let num = 0; let den = 0;
  tenths.forEach((p, i) => { if (p !== null) { num += p * weights[i]; den += weights[i]; } });
  return {
    pillars: Object.fromEntries(PILLARS.map((p, i) => [p, tenths[i] === null ? null : (tenths[i] as number) / 10])),
    composite: halfEven(num, den) / 10,
    weightsUsed: Object.fromEntries(PILLARS.flatMap((p, i) => (tenths[i] === null ? [] : [[p, round(weights[i] / den)]]))),
  };
};

/* V-01 and V-04: range, two identical calls, and the hand computation on every record. */
const calibrationPath = 'iips-platform/src/sector-engines/materials/materials-metals-calibration-3.0.0.json';
const calibrationSha256 = createHash('sha256').update(readFileSync(resolve(REPO, calibrationPath))).digest('hex');
const manifest = json(`${RULINGS}/v3-a13-pin-manifest-rev22.json`);
need(manifest.entries.find((e: any) => e.path === calibrationPath)?.sha256 === calibrationSha256, 'calibration hash is not the pinned one');
const pinned = manifest.entries.filter((e: any) => /materials/i.test(e.path)).map((e: any) => {
  const actual = createHash('sha256').update(readFileSync(resolve(REPO, e.path))).digest('hex');
  need(actual === e.sha256, `${e.path} differs from its pin`);
  return { path: e.path, sha256: actual };
});
const replication = records.map((r) => {
  const a = scoreRecord(r);
  need(same(a, scoreRecord(r)), `${r.recordId} not repeatable`);
  need(a.state === 'COMPLETED' && a.composite === r.composite && a.verdict === r.verdict, `${r.recordId} differs from the frozen record`);
  need([a.composite, ...Object.values(a.pillars)].every((x) => x === null || (typeof x === 'number' && x >= 0 && x <= 100)), `${r.recordId} out of range`);
  const hand = byHand(r);
  need(same(hand.pillars, Object.fromEntries(PILLARS.map((p) => [p, a.pillars[p]]))), `${r.recordId} pillars differ from the hand computation`);
  need(hand.composite === a.composite, `${r.recordId} composite ${a.composite}, by hand ${hand.composite}`);
  need(a.pillars.capitalEfficiency === null && a.omittedPillars.includes('capitalEfficiency'), `${r.recordId} reserve life must be omitted, not zero`);
  return { recordId: r.recordId, composite: a.composite, byHand: hand.composite, verdict: a.verdict, notApplicableFields: a.notApplicableFields };
});
/* The published base observation of the API tests. */
const base = { 'MM-001': 65, 'MM-002': 3200, 'MM-003': 16, 'MM-004': 16, 'MM-005': 2.5, 'MM-006': 20, 'MM-008': 6 };
const published = call(base, { subSegment: 'steel', archetype: 'integrated' });
need(published.composite === 79.5, `published base observation scored ${published.composite}`);

/* V-04: the real NOT_APPLICABLE, a diversified issuer with no single volume. */
const vedanta = record('VEDL-FY25');
const naRun = scoreRecord(vedanta);
need(naRun.notApplicableFields.includes('MM-002') && naRun.pillars.growth === (tenthsOf('MM-003', vedanta.inputs['MM-003'], 'diversified') as number) / 10, 'growth must be MM-003 alone');
const notApplicable = { recordId: vedanta.recordId, notApplicableFields: naRun.notApplicableFields, omittedPillars: naRun.omittedPillars, pillars: naRun.pillars, weightsUsed: byHand(vedanta).weightsUsed, composite: naRun.composite };

/* V-06: every profile sums to 1 after the engine's renormalisation, and every selector can be reached. */
const profiles = SEGMENTS.flatMap((segment) => ARCHETYPES.map((archetype) => {
  const declared = PILLARS.map((p) => Math.round(1000 * calibration.segments[segment].weights[p]));
  need(same(declared, WEIGHTS[segment]), `${segment} weights differ from the ratified ones`);
  need(Math.round(10 * calibration.archetypeRisk[archetype]) === ARCHETYPE_RISK[archetype], `${archetype} multiplier`);
  const raw = declared.map((w, i) => (i === 2 ? (w * ARCHETYPE_RISK[archetype]) / 10 : w));
  const total = raw.reduce((a, b) => a + b, 0);
  need(Math.abs(raw.reduce((a, w) => a + w / total, 0) - 1) < 1e-9, `${segment}/${archetype} effective weights`);
  const inputs: Inputs = segment === 'diversified' ? { ...base, 'MM-002': undefined } : base;
  const run = call(JSON.parse(JSON.stringify(inputs)), { subSegment: segment, archetype, notApplicableFields: segment === 'diversified' ? ['MM-002'] : [] });
  need(run.state === 'COMPLETED', `${segment}/${archetype} is unreachable: ${run.reason}`);
  return { segment, archetype, declaredSum: round(declared.reduce((a, b) => a + b, 0) / 1000), sumBeforeRenormalising: round(total / 1000), effectiveSum: 1 };
}));

/* V-02 and V-03: recover every switch point from the running engine's own pillars. */
const probeBase: Required<Inputs> = { 'MM-001': 50, 'MM-002': 3000, 'MM-003': 20, 'MM-004': 16, 'MM-005': 4, 'MM-006': 20, 'MM-008': 6 };
const observed = (f: Field, segment: Segment, x: number): number => {
  const inputs: Record<string, number> = { ...probeBase, [f]: x };
  if (segment === 'diversified') delete inputs['MM-002'];
  const result = v3.score(inputs as never, { subsegment: segment, archetype: 'integrated', notApplicableFields: segment === 'diversified' ? ['MM-002'] : [] });
  const p = result.pillars;
  /* MM-003 is held at 20, which scores 90, so a two-input pillar gives the other input back exactly. */
  const value = {
    'MM-001': p.quality, 'MM-002': 2 * p.growth - 90, 'MM-003': segment === 'diversified' ? p.growth : NaN,
    'MM-004': 2 * p.profitability - 90, 'MM-005': p.risk, 'MM-006': p.capitalEfficiency, 'MM-008': p.valuation,
  }[f];
  return round(value);
};
const switches = Object.keys(LADDER).map((key) => {
  const [f, named] = key.split(' ') as [Field, Segment | undefined];
  const segment: Segment = named ?? (f === 'MM-003' ? 'diversified' : 'steel');
  const hi = f === 'MM-002' ? 60000 : 100; const N = 30000;
  const found: number[] = []; let x0 = 0; let s0 = observed(f, segment, 0); const rungs = [s0];
  for (let i = 1; i <= N; i += 1) {
    const x1 = (hi * i) / N; const s1 = observed(f, segment, x1);
    if (s1 !== s0) {
      let a = x0; let b = x1;
      while (b - a > 1e-9 * Math.max(1, b)) { const m = (a + b) / 2; if (observed(f, segment, m) === s0) a = m; else b = m; }
      found.push(b); rungs.push(s1);
    }
    x0 = x1; s0 = s1;
  }
  const { cuts, scores } = LADDER[key];
  need(found.length === cuts.length && found.every((x, i) => Math.abs(x - cuts[i]) <= 1e-6), `${key} switch points ${found}`);
  need(same(rungs, scores), `${key} rungs ${rungs}`);
  need(observed(f, segment, 1e9) === scores[scores.length - 1], `${key} top rung`);
  const bands: (string | number)[][] = named ? calibration.bandScoresBySubsegment[f][segment] : calibration.bandScores[f];
  need(same(bands.map((b) => b[1]).slice(1), cuts), `${key} calibration thresholds`);
  const boundary = cuts.map((cut, i) => {
    const at = [cut - 1e-6, cut, cut + 1e-6].map((x) => observed(f, segment, x));
    need(at[0] === scores[i] && at[1] === scores[i + 1] && at[2] === scores[i + 1], `${key} boundary ${cut}`);
    return { cut, below: at[0], at: at[1], above: at[2] };
  });
  return { ladder: key, found: found.map(round), rungs, boundary };
});
need(!Object.keys(calibration.bandScores).includes('MM-007'), 'MM-007 is declared');

/* V-05: the posture of the calibration and the registry. */
const entry = getEngineEntryV3('sector.materials')!;
const posture = {
  calibrationStatus: calibration.governance.status, calibrationLive: calibration.governance.liveQualificationAllowed, calibrationCertified: calibration.governance.certified,
  registryStatus: entry.verificationStatus, registryLive: entry.liveQualificationAllowed, registryRouting: entry.routingEligible,
  certifiedEntries: CERTIFIED_ENGINES_V3.filter((e) => e.verificationStatus === 'CERTIFIED').length,
};
need(posture.calibrationStatus === 'PENDING_VERIFICATION' && !posture.calibrationLive && !posture.calibrationCertified, 'calibration posture');
need(!posture.registryLive && !posture.registryRouting && posture.certifiedEntries === 0, 'registry posture');

/* V-07: the corrections the acceptance evidence claims for materials, on real values. */
const cellsOf = (f: Field) => records.filter((r) => r.inputs[f] !== undefined).map((r) => ({
  recordId: r.recordId, value: round(r.inputs[f] as number), v1: v1.band(f, r.inputs[f] as number), v3: v3.band(f, r.inputs[f] as number, r.subSegment),
}));
const changed = (f: Field) => cellsOf(f).filter((c) => c.v1 !== c.v3);
const corrections = { 'MM-004': changed('MM-004'), 'MM-005': changed('MM-005'), 'MM-008': changed('MM-008') };
/* MM-005 is re-banded too, but it only lowers and is not one of the claimed closures. */
need(corrections['MM-004'].length >= 2 && corrections['MM-008'].length >= 2, 'a claimed closure is not exercised twice');
const ignored007 = records.every((r) => [1, 4].every((x) => call({ ...r.inputs, 'MM-007': x }, selectorsOf(r)).composite === r.composite));
need(ignored007, 'MM-007 is read');
const singleCommodity = records.filter((r) => r.subSegment !== 'diversified');
const declaredAway = singleCommodity.map((r) => {
  const { 'MM-002': volume, ...rest } = r.inputs;
  const declared = call(rest, { ...selectorsOf(r), notApplicableFields: ['MM-002'] });
  need(declared.state === 'FAILED' && /na-field-not-permitted-for-subsector/.test(declared.reason), `${r.recordId}: MM-002 declaration accepted`);
  const omitted = scoreRecord(r, rest);
  need(omitted.state === 'FAILED' && /missing-or-invalid required field MM-002/.test(omitted.reason), `${r.recordId}: MM-002 left out was scored`);
  return { recordId: r.recordId, declarationRefused: true, leftOutRefused: true };
});

/* V-07 and V-10: every required input, left out of every record that has it, is refused. So no score can be
 * raised by leaving a figure out. */
const REQUIRED = FIELDS.filter((f) => f !== 'MM-006');
const leftOut = REQUIRED.map((f) => {
  const having = records.filter((r) => r.inputs[f] !== undefined);
  having.forEach((r) => {
    const { [f]: _gone, ...rest } = r.inputs;
    const run = scoreRecord(r, rest);
    need(run.state === 'FAILED' && run.composite === undefined && String(run.reason).includes(`missing-or-invalid required field ${f}:`), `${r.recordId}: ${f} left out gave ${run.state} ${run.reason}`);
  });
  return { field: f, recordsTried: having.length, refused: having.length };
});
const nothing = call({}, { subSegment: 'steel', archetype: 'integrated' });
need(nothing.state === 'FAILED' && /missing-or-invalid required field MM-001/.test(nothing.reason), `no inputs gave ${nothing.state}`);
const noInputs = { state: nothing.state, message: String(nothing.reason) };

/* V-10: refusals on real inputs, each with its message. */
const tata = record('TATASTEEL-FY25');
const refusal = (name: string, inputs: object, selectors: Parameters<typeof call>[1], expected: RegExp) => {
  const run = call(inputs, selectors);
  need(run.state === 'FAILED' && expected.test(String(run.reason)), `${name}: ${run.state} ${run.reason}`);
  return { name, message: String(run.reason) };
};
const refusals = [
  refusal('TATASTEEL-FY25 without a subsegment', tata.inputs, { archetype: tata.archetype }, /subsegment/),
  refusal('TATASTEEL-FY25 without an archetype', tata.inputs, { subSegment: tata.subSegment }, /archetype/),
  refusal('TATASTEEL-FY25 with MM-002 declared and supplied', tata.inputs, { ...selectorsOf(tata), notApplicableFields: ['MM-002'] }, /na-field/),
  refusal('TATASTEEL-FY25 with MM-006 declared NOT_APPLICABLE', tata.inputs, { ...selectorsOf(tata), notApplicableFields: ['MM-006'] }, /may only contain MM-002/),
  refusal('TATASTEEL-FY25 with negative leverage', { ...tata.inputs, 'MM-005': -1 }, selectorsOf(tata), /MM-005/),
  refusal('VEDL-FY25 without its NOT_APPLICABLE declaration', vedanta.inputs, { subSegment: vedanta.subSegment, archetype: vedanta.archetype }, /na-guard-required/),
  ...REQUIRED.map((f) => {
    const { [f]: _gone, ...rest } = tata.inputs;
    return refusal(`TATASTEEL-FY25 without ${f}`, rest, selectorsOf(tata), new RegExp(`missing-or-invalid required field ${f}:`));
  }),
  refusal('TATASTEEL-FY25 with MM-001 not a number', { ...tata.inputs, 'MM-001': Number.NaN }, selectorsOf(tata), /invalid numeric field MM-001/),
  refusal('TATASTEEL-FY25 with MM-004 given as text', { ...tata.inputs, 'MM-004': '8.5' }, selectorsOf(tata), /invalid numeric field MM-004/),
  refusal('TATASTEEL-FY25 with MM-008 empty', { ...tata.inputs, 'MM-008': null }, selectorsOf(tata), /missing-or-invalid required field MM-008:/),
];
const zero = call({ ...tata.inputs, 'MM-005': 0 }, selectorsOf(tata));
need(zero.state === 'COMPLETED' && zero.pillars.risk === 90, 'a supplied zero is a value');
/* A disclosed nil is a printed zero: NALCO FY26 prints "-" for current borrowings. */
const nil = (dataset.records.find((r: any) => r.recordId === 'NATIONALUM-FY26') as any).figures.borrowingsCurrent;
need(nil.presence === 'NIL_BY_DISCLOSURE', 'NALCO FY26 current borrowings should be a disclosed nil');

/* V-08: the scores the real records emit, against the ratified ladder. */
const emitted = [...new Set(records.flatMap((r) => FIELDS.flatMap((f) => (r.inputs[f] === undefined ? [] : [v3.band(f, r.inputs[f] as number, r.subSegment)]))))].sort((a, b) => a - b);
const ladder = json(`${RULINGS}/ratified-score-ladder-rev13.json`);
const ratified = [...ladder.engines.find((e: any) => e.engineId === 'sector.materials').emittedScores].sort((a: number, b: number) => a - b);
need(same(emitted, ratified), `emitted ${emitted}, ratified ${ratified}`);
const exercised = Object.keys(LADDER).flatMap((key) => {
  const [f, segment] = key.split(' ') as [Field, Segment | undefined];
  const rungs = [...new Set(records.filter((r) => r.inputs[f] !== undefined && (!segment || r.subSegment === segment)).map((r) => (tenthsOf(f, r.inputs[f], r.subSegment) as number) / 10))].sort((a, b) => a - b);
  return [{ ladder: key, rungs }];
});

/* V-11: no residual is declared for materials. */
const gate = json('docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json');
const residuals = gate.residualTreatments.filter((t: any) => t.engineId === 'sector.materials');
need(residuals.length === 0, 'a materials residual is declared');

/* V-12: the materials form (plan decision D4). */
const v12 = evaluateMaterialsV12(records.map((r) => ({
  observationId: r.recordId,
  inputs: { ...r.inputs, subsegment: r.subSegment, archetype: r.archetype, notApplicableFields: r.notApplicableFields },
})));
need(v12.status === 'PASS' && v12.rows.every((row) => row.status === 'PASS'), 'V-12');

/* Limits: how far a composite moves if a judgement had gone the other way, or the unscored input were known. */
const swap = (id: string, inputs: Inputs) => {
  const r = record(id); const run = scoreRecord(r, { ...r.inputs, ...inputs });
  return { recordId: id, frozen: r.composite, other: run.composite as number, delta: round(Math.abs(run.composite - r.composite)), verdict: `${r.verdict} / ${run.verdict}` };
};
const exceptional = (dataset.records as any[]).filter((r) => r.sensitivity?.excludingExceptionalItems).map((r) => {
  const other = r.sensitivity.excludingExceptionalItems;
  return { recordId: r.recordId, frozen: r.composite, other: other.composite, delta: round(Math.abs(other.composite - r.composite)), verdict: `${r.verdict} / ${other.verdict}` };
});
const reserveLife = records.flatMap((r) => [5, 100].map((years) => swap(r.recordId, { 'MM-006': years }))).reduce((a, b) => (b.delta > a.delta ? b : a));
const shreeVolume = records.filter((r) => r.recordId.startsWith('SHREECEM')).map((r) => swap(r.recordId, { 'MM-002': 35000 }));
/* The engine takes the caller's sub-segment and archetype on trust: the most another label gives each record. */
const otherLabels = records.map((r) => {
  const runs = SEGMENTS.flatMap((segment) => ARCHETYPES.map((archetype) => {
    const inputs: Inputs = { ...r.inputs };
    if (segment === 'diversified') delete inputs['MM-002'];
    const run = call(inputs, { subSegment: segment, archetype, notApplicableFields: segment === 'diversified' ? ['MM-002'] : [] });
    return { segment, archetype, composite: run.state === 'COMPLETED' ? (run.composite as number) : null };
  }));
  const best = runs.reduce((a, b) => ((b.composite ?? -1) > (a.composite ?? -1) ? b : a));
  return { recordId: r.recordId, frozen: r.composite, highest: best.composite as number, lift: round((best.composite as number) - r.composite), at: `${best.segment}/${best.archetype}` };
});

const body = {
  artifactId: 'materials-verification-probes', date: '2026-12-23', engineId: 'sector.materials', datasetDigest: dataset.digest,
  calibrationSha256, pinned, publishedBaseComposite: published.composite, replication, notApplicable, profiles, switches, posture,
  corrections, mm007Ignored: ignored007, declaredAway, leftOut, noInputs, refusals, zeroIsAValue: true, disclosedNil: { record: 'NATIONALUM-FY26', field: 'borrowingsCurrent', figure: nil },
  emitted, exercised, residuals, v12,
  limits: { exceptionalItems: exceptional, reserveLifeLargest: reserveLife, shreeVolumeWithUae: shreeVolume, otherLabels },
};
const artifact = { ...body, digest: digestOf(body) };
mkdirSync(dirname(resolve(REPO, OUT)), { recursive: true });
writeFileSync(resolve(REPO, OUT), `${JSON.stringify(artifact, null, 1)}\n`);
console.log(`probes ${artifact.digest}: all asserted checks passed`);
console.log(JSON.stringify({ refusedWhenLeftOut: leftOut.map((x) => [x.field, x.refused]), refusals: refusals.length, noInputs: noInputs.state, exceptional: exceptional.map((e) => e.delta), reserve: reserveLife, shree: shreeVolume.map((s) => s.delta), otherLabels: Math.max(...otherLabels.map((o) => o.lift)) }));
