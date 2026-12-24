#!/usr/bin/env tsx
/**
 * W11-EV-TECHNOLOGY-E06 — the engine checks behind the sector.technology verification record (V-01 to V-12; V-09 is
 * `w11-ev-technology-second-read.py`), run on the frozen dataset. Switch points are found by bisection on the
 * running engine, not read from the calibration, and the composite is recomputed here in whole numbers.
 * Any failed check throws. Run from `iips-platform/`:  npx tsx scripts/w11-ev-technology-probes.ts
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { EngineApiAdapter } from '../src/integration/EngineApiAdapter';
import { CERTIFIED_ENGINES_V3, getEngineEntryV3 } from '../src/integration/EngineRegistry';
import { loadTechnologyCalibration } from '../src/sector-engines/technology/calibration/TechnologyCalibration';
import { loadTechnologyCalibrationV3 } from '../src/sector-engines/technology/calibration/TechnologyCalibrationV3';
import { TechnologyScoreEngine } from '../src/sector-engines/technology/scoring/TechnologyScoreEngine';
import { TechnologyScoreEngineV3 } from '../src/sector-engines/technology/scoring/TechnologyScoreEngineV3';
import { digestOf } from './lib/w11deGate';
import { DATASET_PATH, buildTechnologyDataset } from './w11-ev-technology-corpus';

const REPO = resolve(__dirname, '../..');
const OUT = 'docs/integration/artifacts/w11-ev-technology-e06-2026-12-23/technology-verification-probes-2026-12-23.json';
const EVIDENCE = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev21-2026-12-24';

/* My own copy of the approved ladder, sharing no code with the engine. */
const LADDER = {
  'TM-001': { field: 'ebitdaMargin', cuts: [10, 20, 30], scores: [40, 60, 75, 90], sweep: [-50, 100] },
  'TM-002': { field: 'revenueGrowth', cuts: [5, 15, 25], scores: [40, 60, 75, 90], sweep: [-100, 200] },
  'TM-003': { field: 'debtEbitda', cuts: [1, 2, 3], scores: [90, 75, 55, 30], sweep: [0, 20] },
  'TM-004': { field: 'evRevenue', cuts: [8, 12, 16], scores: [90, 75, 60, 40], sweep: [0.001, 100] },
  'TM-005': { field: 'fcfYield', cuts: [2, 4, 7], scores: [40, 60, 75, 90], sweep: [-100, 100] },
  'TM-008': { field: 'grossMargin', cuts: [30, 50, 70], scores: [40, 60, 75, 90], sweep: [-100, 100] },
  'TM-010': { field: 'customerConcentration', cuts: [10, 25, 50], scores: [90, 75, 60, 40], sweep: [0, 100] },
  'TM-011': { field: 'capexIntensity', cuts: [5, 15, 30], scores: [90, 75, 60, 40], sweep: [0, 200] },
} as const;
type Metric = keyof typeof LADDER;
const METRICS = Object.keys(LADDER) as Metric[];
const PILLARS = ['quality', 'growth', 'risk', 'profitability', 'capitalEfficiency', 'valuation'] as const;
const NOT_APPLICABLE = ['nrr', 'recurringRevenuePct'];
type Scores = Record<Metric, number>;
type Inputs = Record<string, unknown>;
interface Frozen { recordId: string; inputs: Record<Metric, number>; pillars: Record<string, number>; composite: number; verdict: string }

const need = (ok: boolean, message: string): void => { if (!ok) throw new Error(`FAIL ${message}`); };
const round = (x: number): number => Math.round(x * 1e6) / 1e6;
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const json = (path: string): any => JSON.parse(readFileSync(resolve(REPO, path), 'utf8'));
const sha256 = (path: string): string => createHash('sha256').update(readFileSync(resolve(REPO, path))).digest('hex');

const calibration = loadTechnologyCalibrationV3();
const v3 = new TechnologyScoreEngineV3(calibration);
const v1 = new TechnologyScoreEngine(loadTechnologyCalibration());
const api = new EngineApiAdapter();

const dataset = buildTechnologyDataset();
need(json(DATASET_PATH).digest === dataset.digest, 'committed dataset does not rebuild');
const records = dataset.records as unknown as Frozen[];
const record = (id: string): Frozen => records.find((r) => r.recordId === id)!;

const fieldsOf = (r: Frozen): Inputs => Object.fromEntries(METRICS.map((m) => [LADDER[m].field, r.inputs[m]]));
const DECLARED = { subsegment: 'it-services', notApplicableFields: NOT_APPLICABLE };
/** One call through the public 3.0 API, which is what a user of the engine reaches. */
const call = (inputs: Inputs): any => {
  try {
    return api.execute({ apiVersion: '3.0', engineId: 'sector.technology', requestId: 'probe', inputs });
  } catch (error) {
    return { state: 'FAILED', reason: (error as Error).message };
  }
};
const scoreRecord = (r: Frozen, change: Inputs = {}): any => call({ ...DECLARED, ...fieldsOf(r), ...change });

/* The hand computation. Every band score is a whole number, so the composite is a whole number of
 * hundred-thousandths and nothing is rounded before the end. */
const bandByHand = (m: Metric, x: number): number => LADDER[m].scores[LADDER[m].cuts.filter((cut) => x >= cut).length];
const halfEven = (num: number, den: number): number => {
  const q = Math.floor(num / den); const twice = 2 * (num - q * den);
  return twice > den || (twice === den && q % 2 === 1) ? q + 1 : q;
};
const riskHundredths = (s: Scores): number => 40 * s['TM-003'] + 35 * s['TM-010'] + 25 * s['TM-011'];
/** `multiplier` in tenths: 10 is none, as in v3.0.0. */
const exact = (s: Scores, multiplier = 10): number =>
  25000 * s['TM-008'] + 15000 * s['TM-002'] + 20 * multiplier * riskHundredths(s) +
  12500 * (s['TM-001'] + s['TM-008']) + 10000 * s['TM-005'] + 5000 * s['TM-004'];
const compositeByHand = (s: Scores, multiplier = 10): number => halfEven(exact(s, multiplier), 10000) / 10;
const verdictByHand = (composite: number, debtEbitda: number): string => {
  const verdict = [[80, 'Strong Buy'], [70, 'Buy'], [60, 'Accumulate'], [50, 'Hold'], [40, 'Watch'], [0, 'Avoid']].find(([min]) => composite >= (min as number))![1] as string;
  return debtEbitda >= 2.5 && !['Watch', 'Avoid'].includes(verdict) ? 'Watch' : verdict;
};
const scoresOf = (r: Frozen): Scores => Object.fromEntries(METRICS.map((m) => [m, bandByHand(m, r.inputs[m])])) as Scores;
const pillarsByHand = (s: Scores): Record<string, number> => ({
  quality: s['TM-008'], growth: s['TM-002'], risk: riskHundredths(s) / 100,
  profitability: (s['TM-001'] + s['TM-008']) / 2, capitalEfficiency: s['TM-005'], valuation: s['TM-004'],
});
const closePillars = (a: Record<string, number>, b: Record<string, number>): boolean => PILLARS.every((p) => Math.abs(a[p] - b[p]) < 1e-9);

/* V-01 and V-04: pins, range, two identical calls, and the hand computation on every record. */
const manifest = json(`${EVIDENCE}/v3-a13-pin-manifest-rev25.json`);
const pinned = manifest.entries.filter((e: any) => /technology/i.test(e.path)).map((e: any) => {
  need(sha256(e.path) === e.sha256, `${e.path} differs from its pin`);
  return { path: e.path, sha256: e.sha256 };
});
need(pinned.length === 3 && pinned.some((p: any) => p.path.endsWith('technology-calibration-3.0.0.json')), 'three technology files must be pinned');
const replication = records.map((r) => {
  const a = scoreRecord(r);
  need(same(a, scoreRecord(r)), `${r.recordId} not repeatable`);
  need(a.state === 'COMPLETED' && a.composite === r.composite && a.verdict === r.verdict && same(a.pillars, r.pillars), `${r.recordId} differs from the frozen record`);
  need([a.composite, ...PILLARS.map((p) => a.pillars[p])].every((x) => Number.isFinite(x) && x >= 0 && x <= 100), `${r.recordId} out of range`);
  const s = scoresOf(r); const composite = compositeByHand(s);
  need(closePillars(a.pillars, pillarsByHand(s)), `${r.recordId} pillars differ from the hand computation`);
  need(composite === a.composite && verdictByHand(composite, r.inputs['TM-003']) === a.verdict, `${r.recordId} composite ${a.composite}, by hand ${composite}`);
  need(same(a.notApplicableFields, NOT_APPLICABLE) && same(a.omittedPillars, []), `${r.recordId} NOT_APPLICABLE report`);
  need(a.pillars.quality === s['TM-008'], `${r.recordId}: quality must be gross margin alone`);
  return { recordId: r.recordId, composite: a.composite, byHand: composite, verdict: a.verdict, notApplicableFields: a.notApplicableFields };
});
/* The published base observation of the acceptance evidence. */
const published = call({ ...DECLARED, ebitdaMargin: 24, revenueGrowth: 8, debtEbitda: 0.5, evRevenue: 14, fcfYield: 5, grossMargin: 34, customerConcentration: 20, capexIntensity: 3 });
const publishedByHand = compositeByHand({ 'TM-001': 75, 'TM-002': 60, 'TM-003': 90, 'TM-004': 60, 'TM-005': 75, 'TM-008': 60, 'TM-010': 75, 'TM-011': 90 });
need(published.composite === publishedByHand, `published base observation scored ${published.composite}`);

/* Every combination of the eight band scores, against the hand computation: rounding and verdict included. */
const middle = (m: Metric, i: number): number => {
  const { cuts, sweep } = LADDER[m];
  return i === 0 ? (Math.max(sweep[0], cuts[0] - 2) + cuts[0]) / 2 : i === 3 ? cuts[2] + 1 : (cuts[i - 1] + cuts[i]) / 2;
};
let combinations = 0; const roundingDifferences: string[] = [];
for (let code = 0; code < 4 ** METRICS.length; code += 1) {
  const rung = METRICS.map((_, i) => Math.floor(code / 4 ** i) % 4);
  const s = Object.fromEntries(METRICS.map((m, i) => [m, LADDER[m].scores[rung[i]]])) as Scores;
  const inputs = Object.fromEntries(METRICS.map((m, i) => [LADDER[m].field, middle(m, rung[i])]));
  const run = v3.score({ ...DECLARED, ...inputs }); const composite = compositeByHand(s);
  if (run.composite !== composite) roundingDifferences.push(`${rung.join('')} ${run.composite} by hand ${composite}`);
  else need(run.verdict === verdictByHand(composite, inputs.debtEbitda), `verdict at ${rung.join('')}`);
  combinations += 1;
}
need(roundingDifferences.length === 0, `${roundingDifferences.length} combinations round differently, e.g. ${roundingDifferences[0]}`);

/* V-02 and V-03: recover every switch point from the pillars the running engine returns. */
const BASE: Inputs = { ...DECLARED, ...Object.fromEntries(METRICS.map((m) => [LADDER[m].field, middle(m, 3)])), debtEbitda: 0.5, capexIntensity: 1, customerConcentration: 5 };
const observed = (m: Metric, x: number): number => {
  const p = v3.score({ ...BASE, [LADDER[m].field]: x }).pillars;
  /* The other inputs of a shared pillar are held at a score of 90. */
  return round({
    'TM-001': 2 * p.profitability - 90, 'TM-002': p.growth, 'TM-003': (p.risk - 54) / 0.4, 'TM-004': p.valuation,
    'TM-005': p.capitalEfficiency, 'TM-008': p.quality, 'TM-010': (p.risk - 58.5) / 0.35, 'TM-011': (p.risk - 67.5) / 0.25,
  }[m]);
};
const switchesOf = <T>(read: (x: number) => T, [lo, hi]: readonly [number, number]) => {
  const N = 30000; const cuts: number[] = []; let x0 = lo; let s0 = read(lo); const values = [s0];
  for (let i = 1; i <= N; i += 1) {
    const x1 = lo + ((hi - lo) * i) / N; const s1 = read(x1);
    if (s1 !== s0) {
      let a = x0; let b = x1;
      while (b - a > 1e-9) { const mid = (a + b) / 2; if (read(mid) === s0) a = mid; else b = mid; }
      cuts.push(b); values.push(s1);
    }
    x0 = x1; s0 = s1;
  }
  return { cuts, values };
};
const switches = METRICS.map((m) => {
  const { cuts, scores, sweep } = LADDER[m];
  const found = switchesOf((x) => observed(m, x), sweep);
  need(found.cuts.length === cuts.length && found.cuts.every((x, i) => Math.abs(x - cuts[i]) <= 1e-6), `${m} switch points ${found.cuts}`);
  need(same(found.values, scores), `${m} rungs ${found.values}`);
  need(same(calibration.bandScores[m].slice(1).map((b) => b[1]), cuts), `${m} calibration thresholds`);
  const boundary = cuts.map((cut, i) => {
    const at = [cut - 1e-6, cut, cut + 1e-6].map((x) => observed(m, x));
    need(at[0] === scores[i] && at[1] === scores[i + 1] && at[2] === scores[i + 1], `${m} boundary ${cut}`);
    return { cut, below: at[0], at: at[1], above: at[2] };
  });
  return { metric: m, sweep, found: found.cuts.map(round), rungs: found.values, boundary };
});
need(same(Object.keys(calibration.bandScores).sort(), [...METRICS].sort()), 'the calibration declares another metric');
/* The leverage alert caps the verdict at Watch from 2.5 up. */
const alert = switchesOf((x) => v3.score({ ...BASE, debtEbitda: x }).overridesApplied.length, [0, 20]);
need(alert.cuts.length === 1 && Math.abs(alert.cuts[0] - 2.5) <= 1e-6 && calibration.leverageAlert === 2.5, `leverage alert at ${alert.cuts}`);

/* V-05: the posture of the calibration and the registry. */
const entry = getEngineEntryV3('sector.technology')!;
const posture = {
  calibrationStatus: calibration.governance.status, calibrationLive: calibration.governance.liveQualificationAllowed, calibrationCertified: calibration.governance.certified,
  registryStatus: entry.verificationStatus, registryLive: entry.liveQualificationAllowed, registryRouting: entry.routingEligible,
  certifiedEntries: CERTIFIED_ENGINES_V3.filter((e) => String(e.verificationStatus) === 'CERTIFIED').length,
};
need(posture.calibrationStatus === 'PENDING_VERIFICATION' && !posture.calibrationLive && !posture.calibrationCertified, 'calibration posture');
need(!posture.registryLive && !posture.registryRouting && posture.certifiedEntries === 0, 'registry posture');

/* V-06: one weight profile and one subsegment. */
const weightSum = PILLARS.reduce((sum, p) => sum + calibration.weights[p], 0);
need(Math.abs(weightSum - 1) < 1e-9, `weights sum to ${weightSum}`);
need(same(calibration.weights, { quality: 0.25, growth: 0.15, risk: 0.2, profitability: 0.25, capitalEfficiency: 0.1, valuation: 0.05 }), 'weights differ from the approved ones');

/* V-07: the v1.0.0 defects, on the real records. Each used to give a higher score by another route. */
const ARCHETYPES = Object.entries(loadTechnologyCalibration().archetypeRisk) as [string, number][];
const scoreV1 = (inputs: Inputs, archetype: string) => v1.score({ ...inputs, archetype } as never, 'it-services', archetype);
const corrections = records.map((r) => {
  const inputs = fieldsOf(r);
  const byArchetype = ARCHETYPES.map(([archetype]) => scoreV1(inputs, archetype).composite);
  need(ARCHETYPES.every(([archetype]) => scoreRecord(r, { archetype }).composite === r.composite), `${r.recordId}: the archetype is read`);
  need(scoreRecord(r, { rdIntensity: 20, usageGrowth: 40 }).composite === r.composite, `${r.recordId}: R&D or usage growth is read`);
  const leftOut = METRICS.map((m) => {
    const { [LADDER[m].field]: _gone, ...rest } = inputs;
    const run = call({ ...DECLARED, ...rest });
    need(run.state === 'FAILED' && run.composite === undefined && String(run.reason).includes(`missing-or-invalid required field ${LADDER[m].field}`), `${r.recordId}: ${m} left out gave ${run.state} ${run.reason}`);
    return round(scoreV1(rest, 'hybrid').composite - scoreV1(inputs, 'hybrid').composite);
  });
  return { recordId: r.recordId, v1Lowest: Math.min(...byArchetype), v1Highest: Math.max(...byArchetype), v3: r.composite, v1LargestRiseFromLeavingAFigureOut: Math.max(...leftOut), v3LeftOutRefused: leftOut.length };
});
need(corrections.every((c) => c.v1Highest > c.v1Lowest), 'the multiplier defect is not exercised');
need(corrections.filter((c) => c.v1LargestRiseFromLeavingAFigureOut > 0).length >= 2, 'the left-out defect is not exercised twice');

/* V-10: refusals on real inputs, each with its message. */
const infosys = record('INFY-FY25');
const refusal = (name: string, inputs: Inputs, expected: RegExp) => {
  const run = call(inputs);
  need(run.state === 'FAILED' && run.composite === undefined && expected.test(String(run.reason)), `${name}: ${run.state} ${run.reason}`);
  return { name: `INFY-FY25 ${name}`, message: String(run.reason) };
};
const real = { ...DECLARED, ...fieldsOf(infosys) };
const refusals = [
  ...METRICS.map((m) => refusal(`with ${m} empty`, { ...real, [LADDER[m].field]: null }, /missing-or-invalid required field/)),
  refusal('with TM-001 not a number', { ...real, ebitdaMargin: Number.NaN }, /missing-or-invalid required field ebitdaMargin|invalid numeric field/),
  refusal('with TM-008 given as text', { ...real, grossMargin: '30.5' }, /missing-or-invalid required field grossMargin|invalid numeric field/),
  refusal('without a subsegment', { ...real, subsegment: undefined }, /selector-missing/),
  refusal('as software-saas', { ...real, subsegment: 'software-saas' }, /subsegment-not-supported/),
  refusal('without the NOT_APPLICABLE declaration', { ...real, notApplicableFields: undefined }, /na-guard-required/),
  refusal('with only nrr declared', { ...real, notApplicableFields: ['nrr'] }, /na-guard-required/),
  refusal('with TM-008 declared NOT_APPLICABLE', { ...real, grossMargin: undefined, notApplicableFields: [...NOT_APPLICABLE, 'grossMargin'] }, /unauthorized-na-field/),
  refusal('with nrr declared and supplied', { ...real, nrr: 110 }, /na-field-value-contradiction/),
  refusal('with negative debt/EBITDA', { ...real, debtEbitda: -0.5 }, /out-of-range debtEbitda/),
  refusal('with EV/EBITDA of zero', { ...real, evRevenue: 0 }, /out-of-range evRevenue/),
  refusal('with negative EV/EBITDA', { ...real, evRevenue: -4 }, /out-of-range evRevenue/),
  refusal('with a top-ten share above 100', { ...real, customerConcentration: 100.1 }, /out-of-range customerConcentration/),
  refusal('with nothing supplied', {}, /selector-missing|missing/),
];
const zero = scoreRecord(infosys, { capexIntensity: 0 });
need(zero.state === 'COMPLETED' && zero.composite === infosys.composite, 'a supplied zero is a value');
const nil = (dataset.records as any[]).find((r) => r.recordId === 'INFY-FY25').figures.borrowingsCurrent;
need(nil.presence === 'NIL_BY_DISCLOSURE', 'INFY FY25 borrowings should be a disclosed nil');

/* V-08: the scores the real records emit, against the ratified ladder. */
const ascending = (xs: Iterable<number>): number[] => [...new Set(xs)].sort((a, b) => a - b);
const ladder = json(`${EVIDENCE}/ratified-score-ladder-rev15.json`).engines.find((e: any) => e.engineId === 'sector.technology');
const emittedByRecords = ascending(records.flatMap((r) => METRICS.map((m) => v3.band(m, r.inputs[m]))));
const notEmitted = ladder.emittedScores.filter((s: number) => !emittedByRecords.includes(s));
need(same(ascending(ladder.emittedScores), ascending(ladder.ratifiedScores)), 'the ladder declares and emits different sets');
need(emittedByRecords.every((s) => ladder.emittedScores.includes(s)), `a record emits a score outside the ladder: ${emittedByRecords}`);
need(same(ascending([...emittedByRecords, ...switches.flatMap((s) => s.rungs)]), ascending(ladder.emittedScores)), 'records and boundary probes together must emit the whole ladder');
/* Only a waived family may leave a score unemitted. */
const waived = dataset.waivedBandFamilies as readonly string[];
need(notEmitted.every((s: number) => METRICS.every((m) => !(LADDER[m].scores as readonly number[]).includes(s) || waived.includes(m))), `unemitted ${notEmitted} belongs to an unwaived family`);
const rungsByFamily = METRICS.map((m) => ({ metric: m, waived: waived.includes(m), rungs: ascending(records.map((r) => bandByHand(m, r.inputs[m]))) }));
need(rungsByFamily.every((f) => f.waived || f.rungs.length > 1), 'an unwaived family is on one side of its thresholds');

/* V-11: no residual is declared for technology. */
const gate = json('docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json');
const residuals = gate.residualTreatments.filter((t: any) => t.engineId === 'sector.technology');
need(residuals.length === 0, 'a technology residual is declared');

/* V-12: every record against v1.0.0 under each archetype v1.0.0 has. Bands and pillars must be equal, and the
 * composites may differ by the multiplier alone. */
const v12 = records.flatMap((r) => ARCHETYPES.map(([archetype, multiplier]) => {
  const inputs = fieldsOf(r); const s = scoresOf(r); const old = scoreV1(inputs, archetype); const tenths = Math.round(multiplier * 10);
  METRICS.forEach((m) => need(v1.band('it-services', m, r.inputs[m]) === v3.band(m, r.inputs[m]), `${r.recordId} ${m}: v1.0.0 and v3.0.0 give different scores`));
  need(closePillars(old.pillars as never, r.pillars), `${r.recordId} ${archetype}: a pillar differs`);
  need(old.composite === compositeByHand(s, tenths), `${r.recordId} ${archetype}: v1.0.0 ${old.composite}, by hand ${compositeByHand(s, tenths)}`);
  const multiplierEffect = ((10 - tenths) / 10) * 0.2 * (riskHundredths(s) / 100);
  const unrounded = (exact(s) - exact(s, tenths)) / 100000;
  need(Math.abs(unrounded - multiplierEffect) < 1e-9, `${r.recordId} ${archetype}: a difference the multiplier does not explain`);
  if (tenths >= 10) need(r.composite <= old.composite, `${r.recordId} ${archetype}: a rise with no multiplier below 1`);
  return { recordId: r.recordId, archetype, multiplier, v1: old.composite, v3: r.composite, delta: round(r.composite - old.composite), multiplierEffect: round(multiplierEffect), unexplained: round(unrounded - multiplierEffect) };
}));
const v12Summary = ARCHETYPES.map(([archetype, multiplier]) => {
  const deltas = v12.filter((row) => row.archetype === archetype).map((row) => row.delta);
  return { archetype, multiplier, lowestDelta: Math.min(...deltas), highestDelta: Math.max(...deltas), rises: deltas.filter((d) => d > 0).length };
});

/* How far a composite moves if a judgement had gone the other way. */
const exceptional = (dataset.records as any[]).filter((r) => r.sensitivity.excludingExceptionalItems).map((r) => ({
  recordId: r.recordId, frozen: r.composite, other: r.sensitivity.excludingExceptionalItems.composite, verdict: `${r.verdict} / ${r.sensitivity.excludingExceptionalItems.verdict}`,
}));
/* Tech Mahindra FY25 on all issued shares moves EV/EBITDA to 17.12 and the cash-flow yield to 3.74. */
const issued = scoreRecord(record('TECHM-FY25'), { evRevenue: 17.12, fcfYield: 3.74 });

const body = {
  artifactId: 'technology-verification-probes', date: '2026-12-23', engineId: 'sector.technology', datasetDigest: dataset.digest,
  pinned, publishedBaseComposite: published.composite, replication, combinationsChecked: combinations, switches, leverageAlert: round(alert.cuts[0]), posture,
  weights: { profile: calibration.weights, sum: round(weightSum), subsegments: [calibration.subsegment] },
  corrections, refusals, zeroIsAValue: true, disclosedNil: { record: 'INFY-FY25', field: 'borrowingsCurrent', figure: nil },
  ladder: { ratified: ladder.emittedScores, emittedByRecords, reachedByBoundaryProbesOnly: notEmitted, rungsByFamily },
  residuals, v12: { summary: v12Summary, rows: v12 },
  sensitivity: { exceptionalItems: exceptional, techMahindraFy25IssuedShares: { frozen: record('TECHM-FY25').composite, other: issued.composite, verdict: `${record('TECHM-FY25').verdict} / ${issued.verdict}` } },
};
const artifact = { ...body, digest: digestOf(body) };
mkdirSync(dirname(resolve(REPO, OUT)), { recursive: true });
writeFileSync(resolve(REPO, OUT), `${JSON.stringify(artifact, null, 1)}\n`);
console.log(`probes ${artifact.digest}: all checks passed`);
console.log(JSON.stringify({ combinations, refusals: refusals.length, emittedByRecords, notEmitted, v12Summary, corrections, sensitivity: body.sensitivity }, null, 1));
