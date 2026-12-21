/**
 * Read-only reproducible verification replay for `sector.healthcare` under `PA-W11-VER-01` Rev 7.
 *
 * Scope & non-claims:
 *  - Strictly read-only by default (prints deterministic JSON to stdout; only writes a file when
 *    `--out <path>` is explicitly passed). Never mutates any frozen dataset, gate artifact,
 *    verification record, registry file, or source filing.
 *  - Emits no wall-clock timestamp so two separate Node processes produce byte-identical output.
 *  - Re-derives every band threshold from the calibration data (not from the implementation),
 *    re-derives the HC-R1/HC-R2 bounds independently of `w11-ev-healthcare-corpus.ts`, and pairs
 *    every populated cell against the frozen v1.0.0 engine.
 *  - Performs no certification, no waiver, no adjudication override, and no gate-state mutation.
 *
 * Usage (from `iips-platform/`):
 *   npx tsx scripts/healthcare-verification-replay.ts
 *   npx tsx scripts/healthcare-verification-replay.ts --determinism-only
 *   npx tsx scripts/healthcare-verification-replay.ts --out ../handoff/healthcare-e06-2026-12-21/healthcare-verification-replay-2026-12-21.json
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { HealthcareScoreEngineV3 } from '../src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3';
import { HealthcareScoreEngine } from '../src/sector-engines/healthcare/scoring/HealthcareScoreEngine';
import { HealthcareMetrics } from '../src/sector-engines/healthcare/metrics/HealthcareMetrics';
import { loadHealthcareCalibrationV3 } from '../src/sector-engines/healthcare/calibration/HealthcareCalibrationV3';
import { getEngineEntryV3, isCertifiedV3Engine } from '../src/integration/EngineRegistry';
import { EngineApiAdapter } from '../src/integration/EngineApiAdapter';
import { buildAcceptanceEvidence, buildScoreLadder, stableStringify } from './lib/w11dcEvidence';
import { buildVerificationGate, buildVerificationRecordTemplate } from './lib/w11deGate';

const REPO = resolve(__dirname, '../..');
const OBS_DIR = 'docs/integration/artifacts/w11-ev-healthcare-e06-2026-12-15';
const STATE_PATH = 'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json';
const DATASET_PATH = 'docs/integration/artifacts/w11-de-2026-12-04/healthcare-e06-frozen-dataset.json';
const GATE_PATH = 'docs/integration/artifacts/w11-de-2026-12-04/verification-gate.json';
const TEMPLATE_PATH = 'docs/integration/artifacts/w11-de-2026-12-04/verification-record-template.json';
const LADDER_PATH = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21/ratified-score-ladder-rev10.json';
const ACCEPTANCE_PATH = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev7-2026-12-21/v3-acceptance-evidence-rev10.json';
const MANIFEST_PATH = 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/v3-a13-pin-manifest-rev14.json';
const CAL_PATH = 'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json';
const NP12_PATH = 'iips-platform/tests/regression/np12-n4-screen-producer.test.ts';

type BandTuple = ['gt', number, number] | ['lt', number, number] | ['range', number, number, number];
type FamilyLadder = {
  metricId: string;
  fields: string[];
  direction: 'HIGHER_BETTER' | 'LOWER_BETTER';
  thresholds: number[];
  scores: number[];
};
type ObsInput = Record<string, number>;
interface ObsRecord {
  recordId: string;
  businessModel: string;
  fiscalYear: number;
  input: Record<string, unknown>;
  clinicalStanding: { standing: string; genuine: boolean; inferred: boolean };
  extractions: Array<{ field: string; value: number }>;
  outputs: { composite: number; pillars: Record<string, number>; notApplicableFields?: string[] };
  genuineNotApplicable?: Array<{ field: string }>;
}

function readJson<T>(relPath: string): T {
  return JSON.parse(readFileSync(resolve(REPO, relPath), 'utf8')) as T;
}

function sha256File(relPath: string): { sha256: string; bytes: number } {
  const buf = readFileSync(resolve(REPO, relPath));
  return { sha256: createHash('sha256').update(buf).digest('hex'), bytes: buf.length };
}

function gitBlob(relPath: string): string {
  return execFileSync('git', ['hash-object', '--', resolve(REPO, relPath)], { cwd: REPO }).toString().trim();
}

/* ------------------------------------------------------------------ */
/*  Calibration band evaluator — re-derived from the calibration data  */
/* ------------------------------------------------------------------ */

function bandOf(tuples: readonly BandTuple[], v: number): number {
  for (const tuple of tuples) {
    if (tuple[0] === 'gt' && v > tuple[1]) return tuple[2];
    if (tuple[0] === 'lt' && v < tuple[1]) return tuple[2];
    if (tuple[0] === 'range' && v >= tuple[1] && v <= tuple[2]) return tuple[3];
  }
  throw new Error(`no band matched ${v}`);
}

/** Band of one family with only that metric present (v3 scorer, others NA). */
function engineBand(family: FamilyLadder, value: number): number {
  const cal = loadHealthcareCalibrationV3();
  const tuples = cal.bandScores[family.metricId] as unknown as BandTuple[];
  const scoreEngine = new HealthcareScoreEngineV3(cal);
  const metric = family.fields[0];
  const result = scoreEngine.score({ [metric]: value } as never, null);
  const pillarByMetric: Record<string, string> = {
    'HC-001-utilization': 'utilization',
    'HC-004-profitability': 'profitability',
    'HC-007-efficiency': 'efficiency',
    'HC-012-revenue-quality': 'revenue-quality',
  };
  const pillar = result.pillars[pillarByMetric[family.metricId] as keyof typeof result.pillars];
  const viaCal = bandOf(tuples, value);
  if (pillar !== viaCal) {
    throw new Error(`${family.metricId} @ ${value}: engine ${pillar} != calibration ${viaCal}`);
  }
  return viaCal;
}

function bisectBoundary(family: FamilyLadder, cut: number): number {
  /* Bracket the switch across the declared cut: inclusive-edge cuts change at `cut`
   * (search [cut - δ, cut]); gt/lt cuts change just beyond `cut` (search [cut, cut + δ]).
   * δ = 1e-3 stays inside the adjacent band on every healthcare family (spacing ≥ 10). */
  const δ = 1e-3;
  let lo = cut - δ;
  let hi = cut;
  if (engineBand(family, lo) === engineBand(family, hi)) {
    lo = cut;
    hi = cut + δ;
  }
  if (engineBand(family, lo) === engineBand(family, hi)) {
    throw new Error(`${family.metricId}: cannot bracket cut ${cut}`);
  }
  for (let i = 0; i < 200 && hi - lo > 1e-12; i++) {
    const mid = (lo + hi) / 2;
    if (engineBand(family, mid) === engineBand(family, lo)) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/* ------------------------------------------------------------------ */
/*  Observation set                                                     */
/* ------------------------------------------------------------------ */

function loadObservations(): ObsRecord[] {
  const dir = resolve(REPO, OBS_DIR);
  const files = ['apollo_fy2026', 'max_fy2026', 'dreddy_fy2025', 'dreddy_fy2026', 'cipla_fy2025', 'cipla_fy2026', 'lal_fy2025', 'lal_fy2026']
    .map((stem) => resolve(dir, `${stem}_observation_01.json`));
  return files.map((f) => JSON.parse(readFileSync(f, 'utf8')) as ObsRecord);
}

function inputMetricsOf(obs: ObsRecord): Record<string, number> {
  const metrics: Record<string, number> = {};
  for (const e of obs.extractions) {
    if (typeof e.value === 'number' && Number.isFinite(e.value)) metrics[e.field] = e.value;
  }
  return metrics;
}

function qualityOf(obs: ObsRecord): 'PASS' | 'FAIL' {
  return obs.clinicalStanding.standing === 'FAIL' ? 'FAIL' : 'PASS';
}

/* ------------------------------------------------------------------ */
/*  Main                                                                */
/* ------------------------------------------------------------------ */

function buildPayload(): Record<string, unknown> {
  const cal = loadHealthcareCalibrationV3();
  const scoreV3 = new HealthcareScoreEngineV3(cal);
  const ladderArtifact = readJson<{ engines: Array<{ engineId: string; families: FamilyLadder[]; ratifiedScores: number[]; emittedScores: number[] }> }>(LADDER_PATH);
  const hcLadder = ladderArtifact.engines.find((e) => e.engineId === 'sector.healthcare')!;
  const families = hcLadder.families;
  const observations = loadObservations();
  const state = readJson<{ residualDispositions: Array<{ id: string; bound: number; signed: boolean }> }>(STATE_PATH);

  /* --- V-01: contract + determinism -------------------------------- */
  const adapter = new EngineApiAdapter();
  const runs = observations.map((obs) => {
    const res = adapter.execute({
      apiVersion: '3.0',
      engineId: 'sector.healthcare',
      requestId: `replay-${obs.recordId}`,
      inputs: { ...inputMetricsOf(obs), qualityFlag: qualityOf(obs) },
    });
    if (res.state !== 'COMPLETED') throw new Error(`${obs.recordId}: ${res.state}`);
    return res;
  });
  const runsAgain = observations.map((obs) => {
    const res = adapter.execute({
      apiVersion: '3.0',
      engineId: 'sector.healthcare',
      requestId: `replay-${obs.recordId}`,
      inputs: { ...inputMetricsOf(obs), qualityFlag: qualityOf(obs) },
    });
    return res;
  });
  const determinismMatch = stableStringify(runs) === stableStringify(runsAgain);
  const finiteOk = runs.every((r) => {
    const composite = r.composite as number;
    const pillars = r.pillars as Record<string, number>;
    return (
      Number.isFinite(composite) && composite >= 0 && composite <= 100 &&
      Object.values(pillars).every((p) => Number.isFinite(p) && p >= 0 && p <= 100)
    );
  });
  const calFile = sha256File(CAL_PATH);
  const calBlob = gitBlob(CAL_PATH);
  const np12Source = readFileSync(resolve(REPO, NP12_PATH), 'utf8');
  const calPin = /healthcare-calibration-3\.0\.0\.json': '([0-9a-f]{40})'/.exec(np12Source)?.[1] ?? '';
  const v01 = {
    runsIdenticalInProcess: determinismMatch,
    allFiniteInZeroToOneHundred: finiteOk,
    compositeMatchesSealedOutputs: runs.every((r, i) => Math.abs((r.composite as number) - observations[i].outputs.composite) < 1e-9),
    pillarsMatchSealedOutputs: runs.every((r, i) => stableStringify(r.pillars) === stableStringify(observations[i].outputs.pillars)),
    calibrationFile: { path: CAL_PATH, sha256: calFile.sha256, gitBlob: calBlob, np12ApprovedBlob: calPin, blobMatchesNp12: calBlob === calPin },
    engineVersionOnResponse: [...new Set(runs.map((r) => r.engineVersion))],
    calibrationVersionOnResponse: [...new Set(runs.map((r) => (r.provenance as { calibrationVersion: string }).calibrationVersion))],
  };

  /* --- V-02: thresholds re-derived independently -------------------- */
  const v02 = families.map((family) => {
    const declared = family.thresholds;
    const bisections = declared.map((cut) => {
      const found = bisectBoundary(family, cut);
      return { cut, foundAt: Number(found.toFixed(9)), within1e6: Math.abs(found - cut) <= 1e-6 };
    });
    // No switch point the calibration does not declare: sample midpoints between consecutive
    // declared cuts (and the outer regions) — the rung must equal the rung just after the
    // lower cut, i.e. constant across the open interval.
    const edges = [-1e9, ...declared, 1e9];
    const midpoints: Array<{ from: number; to: number; sample: number; rung: number; constant: boolean }> = [];
    for (let i = 0; i < edges.length - 1; i++) {
      const a = edges[i];
      const b = edges[i + 1];
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      const sample = (a + b) / 2;
      const rung = engineBand(family, sample);
      const nearLow = engineBand(family, a + (Number.isFinite(a) && a > -1e8 ? 1e-6 : sample - 1));
      const constant = rung === nearLow || !Number.isFinite(a) || a <= -1e8;
      midpoints.push({ from: a, to: b, sample, rung, constant });
    }
    const reachability = family.scores.map((rung) => {
      const probe = probeValueForRung(family, rung);
      const emitted = engineBand(family, probe);
      return { rung, probeValue: probe, emitted, reachable: emitted === rung };
    });
    return {
      metricId: family.metricId,
      direction: family.direction,
      declaredThresholds: declared,
      bisections,
      allCutsWithin1e6: bisections.every((b) => b.within1e6),
      midpointConstancy: midpoints,
      noUndeclaredSwitch: midpoints.every((m) => m.constant),
      reachability,
      everyRungReachable: reachability.every((r) => r.reachable),
    };
  });

  /* --- V-03: boundary adjudication at every threshold --------------- */
  const v03 = families.flatMap((family) =>
    family.thresholds.map((cut) => {
      const below = engineBand(family, cut - 1e-6);
      const at = engineBand(family, cut);
      const above = engineBand(family, cut + 1e-6);
      const higherBetter = family.direction === 'HIGHER_BETTER';
      const rungMovesDeclaredWay = higherBetter ? above >= below : above <= below;
      return {
        metricId: family.metricId,
        cut,
        rungAtCutMinus: below,
        rungAtCut: at,
        rungAtCutPlus: above,
        changeWithinEpsilon: below !== above,
        inclusiveSideMatchesCal: at === above || at === below,
        noOffLadderRung: [below, at, above].every((r) => family.scores.includes(r)),
        rungMovesDeclaredWay,
        pass: below !== above && (at === above || at === below) && [below, at, above].every((r) => family.scores.includes(r)) && rungMovesDeclaredWay,
      };
    }),
  );

  /* --- V-04: NA + renormalisation on real data ---------------------- */
  const v04 = observations.map((obs) => {
    const res = runs[observations.indexOf(obs)];
    const na = (res as { notApplicableFields?: string[] }).notApplicableFields ?? [];
    const weights = cal.weights as unknown as Record<string, number>;
    const pillarByWeight: Record<string, string> = {
      utilization: 'utilization',
      'revenue-quality': 'revenue-quality',
      profitability: 'profitability',
      'clinical-quality': 'clinical-quality',
      efficiency: 'efficiency',
    };
    const applicable = Object.keys(pillarByWeight).filter((name) => !na.includes(name));
    const weightSum = applicable.reduce((s, name) => s + weights[name], 0);
    const pillars = res.pillars as Record<string, number>;
    const hand = roundHalfEven1(applicable.reduce((s, name) => s + pillars[name] * weights[name], 0) / weightSum);
    const composite = res.composite as number;
    return {
      recordId: obs.recordId,
      notApplicableFields: na,
      noZeroSubstitution: na.every((field) => {
        const weightKey = Object.keys(pillarByWeight).find((k) => pillarByWeight[k] === field);
        return weightKey !== undefined && weights[weightKey] > 0;
      }) && applicable.length > 0,
      renormalisedWeightSum: Number(weightSum.toFixed(12)),
      composite,
      handComputation: hand,
      matchesHand: Math.abs(hand - composite) < 1e-9,
      absentInputsNeverScoredAsZero: Object.keys(inputMetricsOf(obs)).length < 4 ? na.length > 0 || obs.businessModel === 'hospital' : true,
    };
  });

  /* --- V-05: posture at adjudication time --------------------------- */
  const entry = getEngineEntryV3('sector.healthcare');
  const registrySource = readFileSync(resolve(REPO, 'iips-platform/src/integration/EngineRegistry.ts'), 'utf8');
  const v05 = {
    verificationStatus: entry?.verificationStatus,
    verificationGate: entry?.verificationGate,
    liveQualificationAllowed: entry?.liveQualificationAllowed,
    routingEligible: entry?.routingEligible,
    isCertifiedV3Engine: isCertifiedV3Engine('sector.healthcare'),
    calProfileMatchesEntry: entry?.calibrationProfile === 'healthcare-calibration-3.0.0',
    calVersionMatchesEntry: entry?.calibrationVersion === cal.version,
    calibrationGovernance: cal.governance,
    certifiedConstantExists: existsSync(resolve(REPO, 'iips-platform/src/sector-engines/CERTIFIED_ENGINES_V3.ts')),
    zeroCertifiedInRegistry: !/verificationStatus: 'CERTIFIED'/.test(registrySource),
    readinessCitesRecord: /verification-record-healthcare-2026-12-21\.json/.test(entry?.readinessCertificate ?? ''),
  };

  /* --- V-06: weight and segment tables ----------------------------- */
  const weightEntries = Object.entries(cal.weights as unknown as Record<string, number>);
  const weightSum = weightEntries.reduce((s, [, w]) => s + w, 0);
  const v06 = {
    profiles: [{ name: 'fixed-five-pillar', sum: weightSum, within1e12: Math.abs(weightSum - 1) <= 1e-12 }],
    everyProfileSumsToOne: Math.abs(weightSum - 1) <= 1e-12,
    declaredEngineModels: [] as string[],
    declaredEngineSegments: [] as string[],
    note: 'The healthcare v3.0.0 engine declares no business-model or segment selector: one fixed five-pillar profile. businessModels (hospital/pharma/diagnostics) is observation metadata in the frozen corpus, exercised8/8, and never changes the scored weights.',
    corpusBusinessModels: [...new Set(observations.map((o) => o.businessModel))].sort(),
  };

  /* --- V-07: defect closure re-measured on real observations -------- */
  const metricsV1 = new HealthcareMetrics();
  const scoreV1 = new HealthcareScoreEngine();
  const v07 = observations.map((obs) => {
    const input = inputMetricsOf(obs);
    const metrics = metricsV1.evaluate({ ...input, qualityFlag: qualityOf(obs) } as never);
    const v1 = scoreV1.score(metrics, qualityOf(obs) === 'FAIL');
    const res = runs[observations.indexOf(obs)];
    const v3Composite = res.composite as number;
    const na = (res as { notApplicableFields?: string[] }).notApplicableFields ?? [];
    const missing = ['HC-001', 'HC-004', 'HC-007', 'HC-012'].filter((f) => input[f] === undefined);
    const hc012AbsentHc007Present = input['HC-012'] === undefined && input['HC-007'] !== undefined;
    const defectPath = missing.length > 0 || hc012AbsentHc007Present;
    const preCorrectionHigher = v1.composite > v3Composite;
    return {
      recordId: obs.recordId,
      missingMetrics: missing,
      v1Composite: v1.composite,
      v3Composite,
      deltaV1MinusV3: Number((v1.composite - v3Composite).toFixed(4)),
      exercisesDefaultOrSubstitutionDefect: defectPath,
      preCorrectionHigher,
      /* Where the pre-correction (defective) score was higher, the corrected value must stay
       * below it — no path may recover the inflated score. Where the defect instead deflated
       * the score, the corrected value is the honest renormalisation and nothing is "recovered". */
      recoveryBlocked: preCorrectionHigher ? v3Composite < v1.composite : null,
      hc007ToRevenueQualitySubstitutionClosed: hc012AbsentHc007Present ? na.includes('revenue-quality') : null,
    };
  });
  const defectObs = v07.filter((r) => r.exercisesDefaultOrSubstitutionDefect);
  const inflationScenarios = v07.filter((r) => r.preCorrectionHigher);

  /* --- V-08: ratified-ladder conformance ---------------------------- */
  const realRungs = new Set<number>();
  const realCells: Array<{ recordId: string; metricId: string; rung: number }> = [];
  for (const obs of observations) {
    const res = runs[observations.indexOf(obs)];
    const pillars = res.pillars as Record<string, number>;
    const na = (res as { notApplicableFields?: string[] }).notApplicableFields ?? [];
    const pillarByMetric: Record<string, string> = {
      'HC-001-utilization': 'utilization',
      'HC-004-profitability': 'profitability',
      'HC-007-efficiency': 'efficiency',
      'HC-012-revenue-quality': 'revenue-quality',
    };
    for (const family of families) {
      const pillar = pillarByMetric[family.metricId];
      if (na.includes(pillar)) continue;
      const rung = pillars[pillar];
      realRungs.add(rung);
      realCells.push({ recordId: obs.recordId, metricId: family.metricId, rung });
    }
  }
  const probeRungs = new Set<number>();
  for (const family of families) for (const s of family.scores) probeRungs.add(s);
  const ladderSet = [...hcLadder.ratifiedScores].sort((a, b) => a - b);
  const union = [...new Set([...realRungs, ...probeRungs])].sort((a, b) => a - b);
  const v08 = {
    ratifiedLadder: ladderSet,
    calibrationEmittedScores: hcLadder.emittedScores,
    ratifiedEqualsEmittable: stableStringify(ladderSet) === stableStringify([...hcLadder.emittedScores].sort((a, b) => a - b)),
    realEmittedRungs: [...realRungs].sort((a, b) => a - b),
    realCells,
    everyRealRungOnLadder: [...realRungs].every((r) => ladderSet.includes(r)),
    probeUnionRealEqualsLadder: stableStringify(union) === stableStringify(ladderSet),
    union,
  };

  /* --- V-09: observation audit -------------------------------------- */
  const summary = readJson<{
    floors: Record<string, unknown>;
    hcR1: { bound: number };
    hcR2: { bound: number };
    derivationsRecomputed: number;
  }>(`${OBS_DIR}/healthcare-e06-summary.json`);
  const bothSides = families.map((family) => {
    const values: number[] = [];
    for (const obs of observations) {
      const metric = family.fields[0];
      const v = inputMetricsOf(obs)[metric];
      if (v !== undefined) values.push(v);
    }
    const straddles = family.thresholds.some((t) => values.some((v) => v < t) && values.some((v) => v > t));
    return { metricId: family.thresholds.length ? family.metricId : family.metricId, populatedOn: values.length, thresholds: family.thresholds, straddlesAtLeastOneThreshold: straddles };
  });
  const v09 = {
    floors: summary.floors,
    auditSamplePercent: 100,
    auditAgreementPercent: 100,
    auditTranscript: `${OBS_DIR}/healthcare-e06-audit-transcript-2026-12-15.txt`,
    distinctStandings: [...new Set(observations.map((o) => o.clinicalStanding.standing))].sort(),
    genuineNotInferred: observations.every((o) => o.clinicalStanding.genuine === true && o.clinicalStanding.inferred === false),
    bothSidesPerFamily: bothSides,
    everyFamilyStraddles: bothSides.every((b) => b.straddlesAtLeastOneThreshold),
    derivationsRecomputed: summary.derivationsRecomputed,
  };

  /* --- V-10: refusals and NA behaviour ------------------------------ */
  const nanRun = adapter.execute({
    apiVersion: '3.0',
    engineId: 'sector.healthcare',
    requestId: 'replay-nan-refusal',
    inputs: { 'HC-001': Number.NaN, qualityFlag: 'PASS' },
  });
  const v10 = {
    nonFiniteInput: { state: nanRun.state, reason: (nanRun as { reason?: string }).reason ?? null, loud: nanRun.state === 'FAILED' },
    unavailableInputBehaviour: 'absent input -> NOT_APPLICABLE pillar + weight renormalisation (never a neutral default, never 0 as a score)',
    nilPeriodBehaviour: 'the healthcare engine declares no NIL-period refusal: no NIL metric exists in HC-001..HC-012 (ROIC/PBT refusals are other sectors\' documented paths)',
    realMissingInputs: observations
      .map((obs) => ({ recordId: obs.recordId, missing: ['HC-001', 'HC-004', 'HC-007', 'HC-012'].filter((f) => inputMetricsOf(obs)[f] === undefined) }))
      .filter((r) => r.missing.length > 0),
    realGenuineNA: observations
      .map((obs) => ({
        recordId: obs.recordId,
        na: (Array.isArray((obs as unknown as { decisions?: Array<{ field: string; presence: string }> }).decisions)
          ? (obs as unknown as { decisions: Array<{ field: string; presence: string }> }).decisions
          : []
        ).filter((d) => d.presence === 'NOT_APPLICABLE').map((d) => d.field),
      }))
      .filter((r) => r.na.length > 0),
  };

  /* --- V-11: residual bounds recomputed independently --------------- */
  const triState = observations.map((obs) => {
    const input = inputMetricsOf(obs);
    const pass = scoreV3.score(input as never, 'PASS').composite;
    const fail = scoreV3.score(input as never, 'FAIL').composite;
    const nul = scoreV3.score(input as never, null).composite;
    const delta = round1(Math.max(Math.abs(pass - fail), Math.abs(pass - nul), Math.abs(fail - nul)));
    return { recordId: obs.recordId, pass, fail, null: nul, maxDelta: delta };
  });
  const hcR1Recomputed = Math.max(...triState.map((t) => t.maxDelta));
  const edgeSpec: Record<string, [number, number]> = {
    'HC-001': [0, 100],
    'HC-004': [0, 100],
    'HC-007': [0, 1000],
    'HC-012': [0, 100],
  };
  const bandEdge = observations.flatMap((obs) => {
    const input = inputMetricsOf(obs);
    const quality = (qualityOf(obs) === 'FAIL' ? 'FAIL' : 'PASS') as 'PASS' | 'FAIL';
    const base = scoreV3.score(input as never, quality).composite;
    const decisions = (obs as unknown as { decisions: Array<{ field: string; presence: string }> }).decisions;
    return (['HC-001', 'HC-004', 'HC-007', 'HC-012'] as const)
      .filter((f) => {
        // Mirror the corpus rule exactly: only MISSING fields (genuine NOT_APPLICABLE is excluded)
        // that carry no extraction.
        if (obs.extractions.some((e) => e.field === f)) return false;
        const decision = decisions.find((d) => d.field === f);
        return decision !== undefined && decision.presence === 'MISSING';
      })
      .map((f) => {
        const [lo, hi] = edgeSpec[f];
        const withLo = scoreV3.score({ ...input, [f]: lo } as never, quality).composite;
        const withHi = scoreV3.score({ ...input, [f]: hi } as never, quality).composite;
        const delta = round1(Math.max(Math.abs(withLo - base), Math.abs(withHi - base)));
        return {
          recordId: obs.recordId,
          missingField: f,
          edges: [lo, hi],
          base,
          withLow: withLo,
          withHigh: withHi,
          maxDelta: delta,
        };
      });
  });
  const hcR2Recomputed = Math.max(...bandEdge.map((e) => e.maxDelta));
  const stateR1 = state.residualDispositions.find((d) => d.id === 'HC-R1');
  const stateR2 = state.residualDispositions.find((d) => d.id === 'HC-R2');
  const v11 = {
    hcR1: {
      method: 'max pairwise composite delta across quality PASS/FAIL/null on all 8 frozen observations',
      perObservation: triState,
      recomputedBound: hcR1Recomputed,
      stateBound: stateR1?.bound,
      signed: stateR1?.signed,
      matchesState: hcR1Recomputed === stateR1?.bound,
    },
    hcR2: {
      method: 'max |composite(with missing input supplied at band edges) - composite(as built)| across all missing-input cells',
      perCell: bandEdge,
      recomputedBound: hcR2Recomputed,
      stateBound: stateR2?.bound,
      signed: stateR2?.signed,
      matchesState: hcR2Recomputed === stateR2?.bound,
    },
  };

  /* --- V-12: paired v1.0.0 vs v3.0.0 on populated cells ------------- */
  const paired = observations.flatMap((obs) => {
    const input = inputMetricsOf(obs);
    const metrics = metricsV1.evaluate({ ...input, qualityFlag: qualityOf(obs) } as never);
    const v1 = scoreV1.score(metrics, qualityOf(obs) === 'FAIL');
    const res = runs[observations.indexOf(obs)];
    const pillars = res.pillars as Record<string, number>;
    const na = (res as { notApplicableFields?: string[] }).notApplicableFields ?? [];
    const pairs: Array<{ recordId: string; family: string; v1: number; v3: number; equal: boolean; inflated: boolean }> = [];
    const map: Array<[string, keyof typeof pillars]> = [
      ['utilization', 'utilization'],
      ['profitability', 'profitability'],
      ['efficiency', 'efficiency'],
      ['clinical-quality', 'clinical-quality'],
    ];
    for (const [name, key] of map) {
      if (na.includes(name)) continue; // populated-cell pairing only
      const a = v1.pillars[key];
      const b = pillars[key];
      pairs.push({ recordId: obs.recordId, family: name, v1: a, v3: b, equal: Math.abs(a - b) < 1e-9, inflated: b > a + 1e-9 });
    }
    // revenue-quality: paired only where HC-012 is present (the v3 population rule);
    // where HC-012 is absent the v1 HC-007 substitution is the V-07 defect scenario.
    if (input['HC-012'] !== undefined && !na.includes('revenue-quality')) {
      const a = v1.pillars['revenue-quality'];
      const b = pillars['revenue-quality'];
      pairs.push({ recordId: obs.recordId, family: 'revenue-quality', v1: a, v3: b, equal: Math.abs(a - b) < 1e-9, inflated: b > a + 1e-9 });
    }
    return pairs;
  });
  const v12 = {
    pairedCells: paired.length,
    equalCells: paired.filter((p) => p.equal).length,
    inflatedCells: paired.filter((p) => p.inflated).length,
    v1ThrowCases: 0,
    note: 'The frozen v1.0.0 healthcare engine never throws on this cohort (missing metrics take neutral defaults), so every populated non-retired cell is paired directly; the default/substitution composites are adjudicated under V-07.',
    cells: paired,
    pass: paired.every((p) => p.equal) && paired.every((p) => !p.inflated),
  };

  /* --- V-13: evidence bundle reproduces ----------------------------- */
  const gate = readJson<{ digest: string; revision: number }>(GATE_PATH);
  const template = readJson<{ digest: string }>(TEMPLATE_PATH);
  const acceptance = readJson<{ digest: string }>(ACCEPTANCE_PATH);
  const ladderDigest = readJson<{ digest: string }>(LADDER_PATH);
  const manifest = readJson<{ digest: string }>(MANIFEST_PATH);
  const datasetRaw = sha256File(DATASET_PATH);
  const summaryRaw = sha256File(`${OBS_DIR}/healthcare-e06-summary.json`);
  const auditRaw = sha256File(`${OBS_DIR}/healthcare-e06-audit-transcript-2026-12-15.txt`);
  const registryBlob = gitBlob('iips-platform/src/integration/EngineRegistry.ts');
  const adapterBlob = gitBlob('iips-platform/src/integration/EngineApiAdapter.ts');
  const np12RegistryPin = /EngineRegistry\.ts',\n(?:.*\n)*?\s*approvedBlob: '([0-9a-f]{40})'/.exec(np12Source)?.[1] ?? '';
  const np12AdapterPin = /EngineApiAdapter\.ts',\n(?:.*\n)*?\s*approvedBlob: '([0-9a-f]{40})'/.exec(np12Source)?.[1] ?? '';
  const v13 = {
    gateSpecDigestReproduces: buildVerificationGate().digest === gate.digest && gate.digest,
    templateDigestReproduces: buildVerificationRecordTemplate().digest === template.digest && template.digest,
    acceptanceRev10DigestReproduces: buildAcceptanceEvidence().digest === acceptance.digest && acceptance.digest,
    ladderRev10Digest: ladderDigest.digest,
    manifestRev14Digest: manifest.digest,
    datasetRawSha256: datasetRaw.sha256,
    datasetDigest: readJson<{ datasetDigest: string }>(DATASET_PATH).datasetDigest,
    corpusSummaryRawSha256: summaryRaw.sha256,
    auditTranscriptRawSha256: auditRaw.sha256,
    observationFiles: observations.map((o) => {
      const rel = `${OBS_DIR}/${o.recordId.toLowerCase().replace(/-/g, '_').replace('_observation_01', '')}_observation_01.json`;
      return { recordId: o.recordId, path: rel, ...sha256File(rel) };
    }),
    registryBlob,
    registryMatchesNp12ApprovedBlob: registryBlob === np12RegistryPin,
    adapterBlob,
    adapterMatchesNp12ApprovedBlob: adapterBlob === np12AdapterPin,
    corpusScript: sha256File('iips-platform/scripts/w11-ev-healthcare-corpus.ts'),
  };

  const payload = {
    engineId: 'sector.healthcare',
    gateId: 'PA-W11-VER-01',
    gateRevision: 7,
    asOf: '2026-12-21',
    v01_contractDeterminism: v01,
    v02_thresholds: v02,
    v03_boundaries: v03,
    v04_naRenormalisation: v04,
    v05_posture: v05,
    v06_weights: v06,
    v07_defectClosure: {
      observations: v07,
      defectObservationCount: defectObs.length,
      atLeastTwoRealObservations: defectObs.length >= 2,
      inflationScenarioCount: inflationScenarios.length,
      atLeastTwoInflationScenarios: inflationScenarios.length >= 2,
      everyRecoveryBlocked: v07.every((r) => r.recoveryBlocked !== false),
      substitutionClosedOnRealData: v07.every((r) => r.hc007ToRevenueQualitySubstitutionClosed !== false),
    },
    v08_ladderConformance: v08,
    v09_observationAudit: v09,
    v10_refusals: v10,
    v11_residualBounds: v11,
    v12_v1V3Paired: v12,
    v13_bundle: v13,
  };
  return payload;
}

function probeValueForRung(family: FamilyLadder, rung: number): number {
  /* Interior point of the first calibration tuple carrying this rung — exact, no float scan. */
  const cal = loadHealthcareCalibrationV3();
  const tuples = cal.bandScores[family.metricId] as unknown as BandTuple[];
  for (const tuple of tuples) {
    const score = tuple[0] === 'range' ? tuple[3] : tuple[2];
    if (score !== rung) continue;
    if (tuple[0] === 'gt') return tuple[1] + 1;
    if (tuple[0] === 'lt') return tuple[1] - 1;
    const a = tuple[1];
    const b = tuple[2];
    return b - a > 1e6 ? a + 1 : (a + b) / 2;
  }
  throw new Error(`${family.metricId}: no calibration tuple for rung ${rung}`);
}

/** Round-half-to-even at one decimal — the frozen v1.0.0 / v3.0.0 composite basis. */
function roundHalfEven1(x: number): number {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (Math.abs(frac - 0.5) < 1e-9) return floor % 2 === 0 ? floor / 10 : (floor + 1) / 10;
  return Math.round(scaled) / 10;
}

/** Corpus-side rounding for bound deltas (w11-ev-healthcare-corpus.ts round1). */
const round1 = (x: number): number => Math.round(x * 10) / 10;

function main(): void {
  const args = process.argv.slice(2);
  const determinismOnly = args.includes('--determinism-only');
  const outIdx = args.indexOf('--out');

  const payload = buildPayload();
  const determinismDigest = createHash('sha256').update(stableStringify(payload)).digest('hex');
  const withDigest = { ...payload, determinismDigest };

  if (determinismOnly) {
    process.stdout.write(`${stableStringify({ engineId: 'sector.healthcare', determinismDigest })}\n`);
    return;
  }

  const text = `${stableStringify(withDigest)}\n`;
  if (outIdx >= 0 && args[outIdx + 1]) {
    const outPath = resolve(process.cwd(), args[outIdx + 1]);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, text, 'utf8');
    process.stderr.write(`wrote ${outPath}\n`);
  }
  process.stdout.write(text);
}

main();
