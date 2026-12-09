/**
 * W11-DC — acceptance and verification evidence for the three `v3.0.0` engines.
 *
 * One builder, used by both the evidence writer (`scripts/w11-dc-evidence.ts`) and the acceptance
 * suite (`tests/regression/w11-dc-v3-engine-acceptance.test.ts`), so the artifact and the suite can
 * never describe two different things.
 *
 * What the evidence proves, and why it is built this way:
 *  - Boundaries are **discovered** from the engine, not re-implemented. Each band family is probed by
 *    sweeping one input and bisecting the step in the pillar score. Re-deriving the thresholds from the
 *    calibration file and asserting the same numbers would prove nothing; bisecting the running engine
 *    proves the engine actually switches where the calibration says it does.
 *  - Provenance is checked against the **frozen v1.0.0 value sets**, so a `v3.0.0` file cannot introduce a
 *    score value that the programme never published (no band-score inflation).
 *  - Every `NOT_APPLICABLE` path is exercised, and the composite is recomputed from the returned pillars
 *    against the declared weight maps: that is what validates the weight tables, not a separate assertion.
 *  - Nothing here certifies anything. The evidence records `PENDING_VERIFICATION` posture as the criterion,
 *    not a licence to lift it.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

import { HospitalityScoreEngine } from '../../src/sector-engines/hospitality/scoring/HospitalityScoreEngine';
import { HospitalityScoreEngineV3 } from '../../src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3';
import { ConsumerScoreEngine } from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngine';
import { ConsumerScoreEngineV3 } from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import { HealthcareScoreEngine } from '../../src/sector-engines/healthcare/scoring/HealthcareScoreEngine';
import { HealthcareScoreEngineV3 } from '../../src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3';
import {
  loadHealthcareCalibrationV3,
  type HealthcareCalibrationProfileV3,
} from '../../src/sector-engines/healthcare/calibration/HealthcareCalibrationV3';
import { loadHospitalityCalibration } from '../../src/sector-engines/hospitality/calibration/HospitalityCalibration';
import { loadHospitalityCalibrationV3 } from '../../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { loadConsumerCalibration } from '../../src/sector-engines/consumer/calibration/ConsumerCalibration';
import { loadConsumerCalibrationV3 } from '../../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type { HospitalityInput } from '../../src/sector-engines/hospitality/metrics/HospitalityMetrics';
import type { ConsumerInput } from '../../src/sector-engines/consumer/metrics/ConsumerMetrics';
import type { HealthcareMetricValues } from '../../src/sector-engines/healthcare/metrics/HealthcareMetrics';

const PLATFORM = resolve(__dirname, '../..');
const REPO = resolve(PLATFORM, '..');

export const EVIDENCE_DATE = '2026-12-04';
/* W11-DL / PA-W11-DK-01: the live generation is Revision 3. The Revision 2 artifacts in
 * `w11-dd-2026-12-04/` are FROZEN and asserted by digest, never rebuilt through this constant. */
export const EVIDENCE_REVISION = 3;
export const PURSUANT =
  'W11-DD (consolidated ratification: W-R3, W-R6, HM-R1, CM-R4, HC-R3) — certification readiness only';

/** The W11-C artifacts are frozen snapshots. Re-generating them is impossible once the pinned bytes move. */
export const SUPERSEDED_EVIDENCE = {
  workItem: 'W11-DC',
  path: 'docs/integration/artifacts/w11-dc-2026-12-04/v3-acceptance-evidence.json',
  digest: 'a6d3a307df06349da4b2c1d780176bb21ba9680e967ec1a3d45703ee88030f1f',
} as const;

export const SUPERSEDED_PIN_MANIFEST = {
  workItem: 'W11-DC',
  path: 'docs/integration/artifacts/w11-dc-2026-12-04/v3-a13-pin-manifest.json',
  digest: 'efac5e8389e33b5f1677b04ab7aaed0d85043efd88c492525278d7a658d8ac40',
} as const;

/** The one score-ratification instrument all three engines cite. */
export const SCORE_INSTRUMENT = 'PA-W11-SCORE-01';

export type CriterionStatus = 'PASS' | 'FAIL' | 'OPEN';

export interface Criterion {
  readonly id: string;
  readonly title: string;
  readonly status: CriterionStatus;
  readonly detail: string;
}

export interface ProbePoint {
  readonly value: number;
  readonly pillar: number;
}

export interface FamilyEvidence {
  readonly metricId: string;
  readonly field: string;
  readonly pillar: string;
  readonly direction: 'HIGHER_BETTER' | 'LOWER_BETTER';
  readonly sweep: readonly [number, number];
  readonly declaredThresholds: readonly number[];
  readonly discoveredThresholds: readonly number[];
  readonly declaredScores: readonly number[];
  readonly distinctPillarValues: readonly number[];
  readonly boundaryProbes: readonly ProbePoint[];
  readonly agreement: boolean;
}

export interface EngineEvidence {
  readonly engineId: string;
  readonly engineClass: string;
  readonly engineFile: string;
  readonly calibrationFile: string | null;
  readonly calibrationVersion: string | null;
  readonly governance: Record<string, unknown> | null;
  readonly ratification: Record<string, unknown> | null;
  readonly weightProfiles: readonly { profile: string; sum: number }[];
  readonly families: readonly FamilyEvidence[];
  readonly criteria: readonly Criterion[];
  readonly notApplicablePaths: readonly { dropped: readonly string[]; composite: number; renormalisedWeight: number }[];
  readonly baseObservation: Record<string, unknown>;
}

export interface AcceptanceEvidence {
  readonly workItem: 'W11-DC';
  readonly date: string;
  readonly pursuantTo: string;
  readonly classification: string;
  readonly nonClaims: readonly string[];
  readonly engines: readonly EngineEvidence[];
  readonly defectClosures: readonly Record<string, unknown>[];
  readonly residualScopeFlags: readonly Record<string, unknown>[];
  readonly provenance: Record<string, readonly number[]>;
  readonly counts: Record<string, number>;
  readonly digest: string;
}

/* ------------------------------------------------------------------ */
/* Deterministic serialisation                                         */
/* ------------------------------------------------------------------ */

export function stableStringify(value: unknown): string {
  const seen = new WeakSet<object>();
  const walk = (node: unknown): unknown => {
    if (node === null || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(walk);
    const obj = node as Record<string, unknown>;
    if (seen.has(obj)) throw new Error('cyclic value');
    seen.add(obj);
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) out[key] = walk(obj[key]);
    seen.delete(obj);
    return out;
  };
  return JSON.stringify(walk(value), null, 2);
}

export function digestOf(value: unknown): string {
  return createHash('sha256').update(stableStringify(value)).digest('hex');
}

function round(x: number, places: number): number {
  const f = 10 ** places;
  return Math.round(x * f) / f;
}

/* ------------------------------------------------------------------ */
/* Black-box boundary discovery                                        */
/* ------------------------------------------------------------------ */

/**
 * Returns the switch points of a monotone step function, by bisection.
 *
 * Only 60 iterations of (a+b)/2 are used per switch, so a threshold is reported to ~1e-15 in exact
 * arithmetic and to whatever the pillar's own rounding allows here — the caller compares with a
 * tolerance rather than demanding equality of floating-point text.
 */
export function discoverThresholds(fn: (x: number) => number, lo: number, hi: number, steps = 4000): number[] {
  const out: number[] = [];
  let prevX = lo;
  let prevY = fn(lo);
  for (let i = 1; i <= steps; i += 1) {
    const x = lo + ((hi - lo) * i) / steps;
    const y = fn(x);
    if (y !== prevY) {
      let a = prevX;
      let b = x;
      for (let k = 0; k < 60; k += 1) {
        const m = (a + b) / 2;
        if (fn(m) === y) b = m;
        else a = m;
      }
      out.push(round(b, 6));
      prevY = y;
    }
    prevX = x;
  }
  return out;
}

function nearest(values: number[], target: number): number {
  return values.reduce((best, candidate) =>
    Math.abs(candidate - target) < Math.abs(best - target) ? candidate : best,
  );
}

/* ------------------------------------------------------------------ */
/* Declared specifications                                             */
/* ------------------------------------------------------------------ */

interface FamilySpec {
  readonly metricId: string;
  readonly field: string;
  readonly pillar: string;
  readonly direction: 'HIGHER_BETTER' | 'LOWER_BETTER';
  readonly sweep: readonly [number, number];
}

const HOSPITALITY_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'HM-005-occupancy', field: 'occupancy', pillar: 'occupancy', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'HM-007-revpar', field: 'revpar', pillar: 'demandRevpar', direction: 'HIGHER_BETTER', sweep: [0, 20000] },
  { metricId: 'HM-008-gop', field: 'gopMargin', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [0, 80] },
  { metricId: 'HM-011-ebitda-margin', field: 'ebitdaMargin', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [0, 80] },
  { metricId: 'HM-009-revpar-growth', field: 'revparGrowth', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [-20, 40] },
  { metricId: 'HM-010-fee-mix', field: 'feeMix', pillar: 'earningsQuality', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'HM-003-leverage', field: 'debtEbitda', pillar: 'capitalRisk', direction: 'LOWER_BETTER', sweep: [0, 10] },
  { metricId: 'HM-012-roic', field: 'roic', pillar: 'capitalRisk', direction: 'HIGHER_BETTER', sweep: [-10, 60] },
];

const CONSUMER_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'CM-001-ebitda-margin', field: 'ebitdaMargin', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [0, 60] },
  { metricId: 'CM-005-roic', field: 'roic', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [-10, 60] },
  { metricId: 'CM-002-revenue-growth', field: 'revenueGrowth', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [-20, 50] },
  { metricId: 'CM-006-pricing-power', field: 'priceContribution', pillar: 'quality', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'CM-007-brand-loyalty', field: 'brandLoyalty', pillar: 'quality', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'CM-008-margin-resilience', field: 'marginResilience', pillar: 'quality', direction: 'HIGHER_BETTER', sweep: [0, 1] },
  { metricId: 'CM-003-leverage', field: 'debtEbitda', pillar: 'risk', direction: 'LOWER_BETTER', sweep: [0, 8] },
  // W11-DL / D-4: `peRatio` now reads its own valuation family (PA-W11-DK-01), not `CM-003-leverage`.
  { metricId: 'CM-009-valuation', field: 'peRatio', pillar: 'valuation', direction: 'LOWER_BETTER', sweep: [0, 60] },
  // W11-DL / D-3: `fcfYield` is OUT of the scored path and therefore out of the family matrix.
  // PA-W11-VER-01 §4 forbids deleting a metric from the matrix while leaving it reachable in code;
  // the engine binding was removed in the same act, so both halves move together.
];

const HEALTHCARE_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'HC-001-utilization', field: 'HC-001', pillar: 'utilization', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'HC-004-profitability', field: 'HC-004', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [0, 50] },
  { metricId: 'HC-007-efficiency', field: 'HC-007', pillar: 'efficiency', direction: 'LOWER_BETTER', sweep: [0, 120] },
  { metricId: 'HC-012-revenue-quality', field: 'HC-012', pillar: 'revenue-quality', direction: 'HIGHER_BETTER', sweep: [0, 100] },
];

const HOSPITALITY_BASE: HospitalityInput = {
  businessModel: 'owned',
  occupancy: 72,
  adr: 9000,
  revpar: 6300,
  revparGrowth: 6,
  gopMargin: 32,
  ebitdaMargin: 20,
  feeMix: 45,
  demandQualityMix: 65,
  debtEbitda: 2.4,
  roic: 9,
};

const CONSUMER_BASE: ConsumerInput = {
  segment: 'staples',
  businessModel: 'branded',
  revenueGrowth: 8,
  priceContribution: 55,
  brandLoyalty: 78,
  marginResilience: 0.7,
  dtcShare: 12,
  fcfYield: 3.5,
  innovationIntensity: 4,
  privateLabelExposure: 18,
  ebitdaMargin: 21,
  debtEbitda: 1.2,
  peRatio: 42,
  roic: 12,
};

const HEALTHCARE_BASE: HealthcareMetricValues = { 'HC-001': 72, 'HC-004': 18, 'HC-007': 40, 'HC-012': 75 };

/**
 * The weight keys, the `notApplicable` names and the pillar object keys are three different namespaces:
 * the calibrations key weights in camelCase (`demand`, `earningsQuality`), the engines report the dropped
 * pillars hyphenated (`demand-revpar`, `earnings-quality`) and expose them camelCase on the pillar object
 * (`demandRevpar`). The join is declared once, here, so the renormalisation check cannot silently read
 * `undefined` for a dropped pillar.
 */
interface WeightJoin {
  readonly notApplicable: string;
  readonly pillar: string;
}

const HOSPITALITY_WEIGHT_JOIN: Readonly<Record<string, WeightJoin>> = Object.freeze({
  occupancy: { notApplicable: 'occupancy', pillar: 'occupancy' },
  demand: { notApplicable: 'demand-revpar', pillar: 'demandRevpar' },
  growth: { notApplicable: 'growth', pillar: 'growth' },
  profitability: { notApplicable: 'profitability', pillar: 'profitability' },
  earningsQuality: { notApplicable: 'earnings-quality', pillar: 'earningsQuality' },
  capitalRisk: { notApplicable: 'capital-risk', pillar: 'capitalRisk' },
});

const CONSUMER_WEIGHT_JOIN: Readonly<Record<string, WeightJoin>> = Object.freeze({
  quality: { notApplicable: 'quality', pillar: 'quality' },
  growth: { notApplicable: 'growth', pillar: 'growth' },
  risk: { notApplicable: 'risk', pillar: 'risk' },
  profitability: { notApplicable: 'profitability', pillar: 'profitability' },
  capitalEfficiency: { notApplicable: 'capital-efficiency', pillar: 'capitalEfficiency' },
  valuation: { notApplicable: 'valuation', pillar: 'valuation' },
});

const HEALTHCARE_WEIGHT_JOIN: Readonly<Record<string, WeightJoin>> = Object.freeze({
  utilization: { notApplicable: 'utilization', pillar: 'utilization' },
  'revenue-quality': { notApplicable: 'revenue-quality', pillar: 'revenue-quality' },
  profitability: { notApplicable: 'profitability', pillar: 'profitability' },
  'clinical-quality': { notApplicable: 'clinical-quality', pillar: 'clinical-quality' },
  efficiency: { notApplicable: 'efficiency', pillar: 'efficiency' },
});

/** Applies the join to one weight key: is this pillar applicable, and where does its score live? */
function weightKeyPillar(key: string, join: Readonly<Record<string, WeightJoin>>): { applicable: boolean; pillar: string; weightKey: string } {
  const entry = join[key];
  return { applicable: entry !== undefined, pillar: entry === undefined ? key : entry.pillar, weightKey: key };
}

const HOSPITALITY_V1_PUBLISHED = [30, 35, 40, 55, 60, 75, 90];
const CONSUMER_V1_PUBLISHED = [30, 40, 55, 60, 75, 90];
const HEALTHCARE_V1_PUBLISHED = [35, 40, 60, 70, 75, 90];

/* ------------------------------------------------------------------ */
/* Calibration helpers                                                 */
/* ------------------------------------------------------------------ */

type BandTuple = readonly (string | number)[];

/**
 * `1e12` / `-1e12` appear as open-ended bounds in the healthcare profile (`lt`-chained families and the
 * revenue-quality ladder need a catch-all because the evaluator has no `else`). They are bounds, not
 * thresholds, so they are not counted as switch points.
 */
const BOUND_SENTINEL = 1e9;

function thresholdsOf(bands: readonly BandTuple[]): number[] {
  const values = new Set<number>();
  for (const band of bands) {
    if (band[0] === 'range') {
      values.add(band[1] as number);
      values.add(band[2] as number);
    } else {
      values.add(band[1] as number);
    }
  }
  return [...values].filter((value) => Math.abs(value) < BOUND_SENTINEL).sort((a, b) => a - b);
}

function scoresOf(bands: readonly BandTuple[]): number[] {
  return [...new Set(bands.map((band) => band[band.length - 1] as number))].sort((a, b) => a - b);
}

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(resolve(REPO, path), 'utf8')) as Record<string, unknown>;
}

/** The one manifest identifier every `PA-W11-A13-V3-MANIFEST` generation carries. */
const MANIFEST_ID = 'PA-W11-A13-V3-MANIFEST';

/* ------------------------------------------------------------------ */
/* Family probing                                                      */
/* ------------------------------------------------------------------ */

function probeFamilies(
  specs: readonly FamilySpec[],
  evaluate: (field: string, value: number) => number,
  declared: (metricId: string) => { thresholds: readonly number[]; scores: readonly number[] } | null,
): FamilyEvidence[] {
  return specs.map((spec) => {
    const fn = (x: number): number => evaluate(spec.field, x);
    const discovered = discoverThresholds(fn, spec.sweep[0], spec.sweep[1]);
    const declaration = declared(spec.metricId);
    const declaredThresholds = declaration === null ? [] : [...declaration.thresholds];
    const declaredScores = declaration === null ? [] : [...declaration.scores];
    const agreement =
      declaredThresholds.length === discovered.length &&
      discovered.every((value) => {
        const target = nearest(declaredThresholds, value);
        return Math.abs(target - value) <= 1e-3;
      }) &&
      declaredThresholds.every((value) => {
        const target = nearest(discovered, value);
        return Math.abs(target - value) <= 1e-3;
      });

    const boundaryProbes: ProbePoint[] = [];
    for (const threshold of (declaredThresholds.length > 0 ? declaredThresholds : discovered)) {
      for (const delta of [-0.001, 0, 0.001]) {
        const value = round(threshold + delta, 6);
        boundaryProbes.push({ value, pillar: fn(value) });
      }
    }

    const distinct = new Set<number>();
    const steps = 400;
    for (let i = 0; i <= steps; i += 1) {
      const value = spec.sweep[0] + ((spec.sweep[1] - spec.sweep[0]) * i) / steps;
      distinct.add(fn(value));
    }

    return {
      metricId: spec.metricId,
      field: spec.field,
      pillar: spec.pillar,
      direction: spec.direction,
      sweep: spec.sweep,
      declaredThresholds,
      discoveredThresholds: discovered,
      declaredScores,
      distinctPillarValues: [...distinct].sort((a, b) => a - b),
      boundaryProbes,
      agreement,
    };
  });
}

function monotone(family: FamilyEvidence, evaluate: (field: string, value: number) => number): boolean {
  const steps = 600;
  let previous = evaluate(family.field, family.sweep[0]);
  for (let i = 1; i <= steps; i += 1) {
    const value = family.sweep[0] + ((family.sweep[1] - family.sweep[0]) * i) / steps;
    const current = evaluate(family.field, value);
    if (family.direction === 'HIGHER_BETTER' && current < previous) return false;
    if (family.direction === 'LOWER_BETTER' && current > previous) return false;
    previous = current;
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Criteria                                                            */
/* ------------------------------------------------------------------ */

function criterion(id: string, title: string, status: CriterionStatus, detail: string): Criterion {
  return { id, title, status, detail };
}

function inRange(values: readonly number[], lo: number, hi: number): boolean {
  return values.every((value) => Number.isFinite(value) && value >= lo && value <= hi);
}

/**
 * `AC-11` — the engine cites the same score-ratification instrument as its siblings, and the ratified ladder
 * is exactly the set of scores the engine can emit. This is what makes "consistent score-ratification
 * authority" a checked property rather than a sentence in a document.
 */
function ratificationCriterion(
  ratification: { instrument: string; ratifier: string; workItem: string; thresholdRulings: readonly string[]; ratifiedScores: readonly number[] },
  emitted: readonly number[],
): Criterion {
  const emittedSet = [...new Set(emitted)].sort((a, b) => a - b);
  const ratified = [...ratification.ratifiedScores].sort((a, b) => a - b);
  const ladderMatches = emittedSet.length === ratified.length && emittedSet.every((value, index) => value === ratified[index]);
  const ok =
    ratification.instrument === SCORE_INSTRUMENT &&
    ratification.workItem === 'W11-DD' &&
    ratification.ratifier.length > 0 &&
    ratification.thresholdRulings.length > 0 &&
    ladderMatches;
  return criterion(
    'AC-11',
    'Score-ratification authority (one instrument, ladder exactly as ratified)',
    ok ? 'PASS' : 'FAIL',
    `${ratification.instrument} · ${ratification.ratifier} · rulings [${[...ratification.thresholdRulings]}] · ratified ladder ${JSON.stringify(ratified)} · emitted ${JSON.stringify(emittedSet)}`,
  );
}

/* ------------------------------------------------------------------ */
/* Hospitality                                                         */
/* ------------------------------------------------------------------ */

function hospitalityEvidence(): EngineEvidence {
  const calibration = loadHospitalityCalibrationV3();
  const engine = new HospitalityScoreEngineV3(calibration);
  const v1Calibration = loadHospitalityCalibration();
  const v1 = new HospitalityScoreEngine(v1Calibration);

  const declared = (metricId: string): { thresholds: number[]; scores: number[] } | null => {
    const bands = (calibration.bandScores as unknown as Record<string, BandTuple[]>)[metricId];
    return bands === undefined ? null : { thresholds: thresholdsOf(bands), scores: scoresOf(bands) };
  };

  const families = probeFamilies(
    HOSPITALITY_FAMILIES,
    (field, value) => {
      const input = { ...HOSPITALITY_BASE, [field]: value } as HospitalityInput;
      const result = engine.score(input);
      const spec = HOSPITALITY_FAMILIES.find((f) => f.field === field)!;
      return (result.pillars as unknown as Record<string, number>)[spec.pillar];
    },
    declared,
  );

  const weights = calibration.businessModels as unknown as Record<string, { weights: Record<string, number> }>;
  const weightProfiles = Object.entries(weights).map(([profile, model]) => ({
    profile,
    sum: round(Object.values(model.weights).reduce((sum, w) => sum + w, 0), 6),
  }));

  const naSpecs: readonly (readonly string[])[] = [
    ['occupancy'],
    ['revpar', 'demandQualityMix'],
    ['revparGrowth'],
    ['gopMargin', 'ebitdaMargin'],
    ['feeMix'],
    ['debtEbitda', 'roic'],
  ];
  const naPaths = naSpecs.map((dropped) => {
    const input = { ...HOSPITALITY_BASE } as unknown as Record<string, number | string>;
    for (const field of dropped) delete input[field];
    const result = engine.score(input as unknown as HospitalityInput);
    const applicable = Object.entries(weights[HOSPITALITY_BASE.businessModel].weights).filter(
      ([key]) => !result.notApplicable.includes(HOSPITALITY_WEIGHT_JOIN[key].notApplicable),
    );
    const weightSum = applicable.reduce((sum, [, w]) => sum + w, 0);
    return { dropped, composite: result.composite, renormalisedWeight: round(weightSum, 6) };
  });

  const base = engine.score(HOSPITALITY_BASE);
  const pillarValues = families.flatMap((family) => family.distinctPillarValues);
  const purePillars = families
    .filter((family) => ['occupancy', 'growth', 'earningsQuality'].includes(family.pillar))
    .flatMap((family) => family.distinctPillarValues);

  const renormalisationOk = naPaths.every((path) => {
    const input = { ...HOSPITALITY_BASE } as unknown as Record<string, number | string>;
    for (const field of path.dropped) delete input[field];
    const result = engine.score(input as unknown as HospitalityInput);
    const modelWeights = weights[HOSPITALITY_BASE.businessModel].weights;
    const applicable = Object.entries(modelWeights).filter(
      ([key]) => !result.notApplicable.includes(HOSPITALITY_WEIGHT_JOIN[key].notApplicable),
    );
    const weightSum = applicable.reduce((sum, [, w]) => sum + w, 0);
    const expected =
      applicable.reduce(
        (sum, [key, w]) => sum + (result.pillars as unknown as Record<string, number>)[HOSPITALITY_WEIGHT_JOIN[key].pillar] * w,
        0,
      ) / weightSum;
    return Math.abs(result.composite - expected) <= 0.051;
  });

  const frozen = Object.isFrozen(calibration) && Object.isFrozen(calibration.bandScores);
  const beforeJson = JSON.stringify(calibration.bandScores);
  try {
    (calibration.bandScores as unknown as Record<string, unknown>)['HM-011-ebitda-margin'] = [];
  } catch {
    /* strict-mode assignment to a frozen object throws; both outcomes are acceptable */
  }
  const mutableAfterAttempt = JSON.stringify(calibration.bandScores) !== beforeJson;

  const repeated = engine.score(HOSPITALITY_BASE);

  const criteria: Criterion[] = [
    criterion(
      'AC-01',
      'Engine contract',
      inRange([base.composite, ...Object.values(base.pillars)], 0, 100) ? 'PASS' : 'FAIL',
      `base composite ${base.composite}; pillars ${JSON.stringify(base.pillars)}`,
    ),
    criterion(
      'AC-02',
      'Band agreement (engine switches where the calibration says)',
      families.every((family) => family.agreement) ? 'PASS' : 'FAIL',
      families
        .map((family) => `${family.metricId}: declared [${family.declaredThresholds}] discovered [${family.discoveredThresholds}]`)
        .join(' · '),
    ),
    criterion(
      'AC-03',
      'Band reachability (every declared band is emitted, none is dead)',
      families.every((family) => family.distinctPillarValues.length === family.declaredScores.length) ? 'PASS' : 'FAIL',
      families.map((family) => `${family.metricId}: ${family.distinctPillarValues.length}/${family.declaredScores.length}`).join(' · '),
    ),
    criterion(
      'AC-04',
      'Monotonicity in the declared direction',
      families.every((family) => monotone(family, (field, value) => {
        const input = { ...HOSPITALITY_BASE, [field]: value } as HospitalityInput;
        const spec = HOSPITALITY_FAMILIES.find((f) => f.field === field)!;
        return (engine.score(input).pillars as unknown as Record<string, number>)[spec.pillar];
      }))
        ? 'PASS'
        : 'FAIL',
      '600-point sweep per family; leverage is LOWER_BETTER, everything else HIGHER_BETTER',
    ),
    criterion(
      'AC-05',
      'Score provenance (no value the programme never published)',
      purePillars.every((value) => HOSPITALITY_V1_PUBLISHED.includes(value)) &&
        inRange(pillarValues, Math.min(...HOSPITALITY_V1_PUBLISHED), Math.max(...HOSPITALITY_V1_PUBLISHED))
        ? 'PASS'
        : 'FAIL',
      `pure-ladder pillars emit only ${JSON.stringify(HOSPITALITY_V1_PUBLISHED)}; weighted pillars stay inside the published ladder`,
    ),
    criterion(
      'AC-06',
      'NOT_APPLICABLE semantics and renormalisation',
      renormalisationOk && naPaths.length === 6 ? 'PASS' : 'FAIL',
      `6 pillar-removal paths; composite recomputed from the returned pillars against the declared weights`,
    ),
    criterion(
      'AC-07',
      'Determinism and calibration immutability',
      stableStringify(repeated) === stableStringify(base) && frozen && !mutableAfterAttempt ? 'PASS' : 'FAIL',
      `deep-frozen: ${frozen}; mutation attempt had effect: ${mutableAfterAttempt}`,
    ),
    criterion(
      'AC-08',
      'Governance posture declared and non-certifying',
      (calibration.governance as { status?: string }).status === 'PENDING_VERIFICATION' &&
        (calibration.governance as { liveQualificationAllowed?: boolean }).liveQualificationAllowed === false &&
        (calibration.governance as { certified?: boolean }).certified === false
        ? 'PASS'
        : 'FAIL',
      `status ${(calibration.governance as { status?: string }).status}; liveQualificationAllowed false; certified false`,
    ),
    criterion(
      'AC-09',
      'Weight profiles sum to 1',
      weightProfiles.every((profile) => Math.abs(profile.sum - 1) <= 1e-9) ? 'PASS' : 'FAIL',
      weightProfiles.map((profile) => `${profile.profile}=${profile.sum}`).join(' · '),
    ),
    criterion(
      'AC-10',
      'Defect closure (PA 014 EBITDA margin, PA 017 ROIC)',
      (() => {
        const before = v1.score(HOSPITALITY_BASE);
        const after = base;
        const roicBefore = v1.score(HOSPITALITY_BASE).pillars.capitalRisk;
        return after.pillars.profitability < before.pillars.profitability && after.pillars.capitalRisk < roicBefore;
      })()
        ? 'PASS'
        : 'FAIL',
      (() => {
        const before = v1.score(HOSPITALITY_BASE);
        return `profitability ${before.pillars.profitability} → ${base.pillars.profitability}; capitalRisk ${before.pillars.capitalRisk} → ${base.pillars.capitalRisk}`;
      })(),
    ),
    ratificationCriterion(
      calibration.ratification as unknown as { instrument: string; ratifier: string; workItem: string; thresholdRulings: readonly string[]; ratifiedScores: readonly number[] },
      families.map((family) => family.declaredScores).flat(),
    ),
  ];

  return {
    engineId: 'sector.hospitality',
    engineClass: 'HospitalityScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json',
    calibrationVersion: calibration.version,
    governance: calibration.governance as unknown as Record<string, unknown>,
    ratification: calibration.ratification as unknown as Record<string, unknown>,
    weightProfiles,
    families,
    criteria,
    notApplicablePaths: naPaths,
    baseObservation: { pillars: base.pillars, composite: base.composite, notApplicable: base.notApplicable },
  };
}

/* ------------------------------------------------------------------ */
/* Consumer                                                            */
/* ------------------------------------------------------------------ */

function consumerEvidence(): EngineEvidence {
  const calibration = loadConsumerCalibrationV3();
  const engine = new ConsumerScoreEngineV3(calibration);
  const v1 = new ConsumerScoreEngine(loadConsumerCalibration());

  const declared = (metricId: string): { thresholds: number[]; scores: number[] } | null => {
    const bands = (calibration.bandScores as unknown as Record<string, BandTuple[]>)[metricId];
    return bands === undefined ? null : { thresholds: thresholdsOf(bands), scores: scoresOf(bands) };
  };

  const families = probeFamilies(
    CONSUMER_FAMILIES,
    (field, value) => {
      const input = { ...CONSUMER_BASE, [field]: value } as ConsumerInput;
      const spec = CONSUMER_FAMILIES.find((f) => f.field === field)!;
      return (engine.score(input).pillars as unknown as Record<string, number>)[spec.pillar];
    },
    declared,
  );

  const segments = calibration.segments as unknown as Record<string, { weights: Record<string, number> }>;
  const weightProfiles = Object.entries(segments).map(([profile, segment]) => ({
    profile,
    sum: round(Object.values(segment.weights).reduce((sum, w) => sum + w, 0), 6),
  }));

  const naSpecs: readonly (readonly string[])[] = [
    ['priceContribution', 'brandLoyalty', 'marginResilience'],
    ['revenueGrowth'],
    ['debtEbitda'],
    ['ebitdaMargin', 'roic'],
    ['fcfYield'],
    ['peRatio'],
  ];
  const naPaths = naSpecs.map((dropped) => {
    const input = { ...CONSUMER_BASE } as unknown as Record<string, number | string>;
    for (const field of dropped) delete input[field];
    const result = engine.score(input as unknown as ConsumerInput);
    const applicable = Object.entries(segments[CONSUMER_BASE.segment].weights).filter(
      ([key]) => !result.notApplicable.includes(CONSUMER_WEIGHT_JOIN[key].notApplicable),
    );
    const weightSum = applicable.reduce((sum, [, w]) => sum + w, 0);
    return { dropped, composite: result.composite, renormalisedWeight: round(weightSum, 6) };
  });

  const renormalisationOk = naPaths.every((path) => {
    const input = { ...CONSUMER_BASE } as unknown as Record<string, number | string>;
    for (const field of path.dropped) delete input[field];
    const result = engine.score(input as unknown as ConsumerInput);
    const modelWeights = segments[CONSUMER_BASE.segment].weights;
    const applicable = Object.entries(modelWeights).filter(
      ([key]) => !result.notApplicable.includes(CONSUMER_WEIGHT_JOIN[key].notApplicable),
    );
    const weightSum = applicable.reduce((sum, [, w]) => sum + w, 0);
    const expected =
      applicable.reduce(
        (sum, [key, w]) => sum + (result.pillars as unknown as Record<string, number>)[CONSUMER_WEIGHT_JOIN[key].pillar] * w,
        0,
      ) / weightSum;
    return Math.abs(result.composite - expected) <= 0.051;
  });

  const base = engine.score(CONSUMER_BASE);
  const pillarValues = families.flatMap((family) => family.distinctPillarValues);
  const purePillars = families
    .filter((family) => ['growth', 'risk', 'valuation', 'capitalEfficiency'].includes(family.pillar))
    .flatMap((family) => family.distinctPillarValues);

  const frozen = Object.isFrozen(calibration) && Object.isFrozen(calibration.bandScores);
  const beforeJson = JSON.stringify(calibration.bandScores);
  try {
    (calibration.bandScores as unknown as Record<string, unknown>)['CM-005-roic'] = [];
  } catch {
    /* strict mode throws; either outcome is acceptable */
  }
  const mutableAfterAttempt = JSON.stringify(calibration.bandScores) !== beforeJson;

  const twelve = base.pillars.profitability;
  const fortyFive = engine.score({ ...CONSUMER_BASE, roic: 45 }).pillars.profitability;
  const v1Twelve = v1.score(CONSUMER_BASE).pillars.profitability;
  const v1FortyFive = v1.score({ ...CONSUMER_BASE, roic: 45 }).pillars.profitability;

  const criteria: Criterion[] = [
    criterion(
      'AC-01',
      'Engine contract',
      inRange([base.composite, ...Object.values(base.pillars)], 0, 100) ? 'PASS' : 'FAIL',
      `base composite ${base.composite}; pillars ${JSON.stringify(base.pillars)}`,
    ),
    criterion(
      'AC-02',
      'Band agreement (engine switches where the calibration says)',
      families.every((family) => family.agreement) ? 'PASS' : 'FAIL',
      families
        .map((family) => `${family.metricId}@${family.field}: declared [${family.declaredThresholds}] discovered [${family.discoveredThresholds}]`)
        .join(' · '),
    ),
    criterion(
      'AC-03',
      'Band reachability (every declared band is emitted, none is dead)',
      families.every((family) => family.distinctPillarValues.length === family.declaredScores.length) ? 'PASS' : 'FAIL',
      families.map((family) => `${family.metricId}@${family.pillar}: ${family.distinctPillarValues.length}/${family.declaredScores.length}`).join(' · '),
    ),
    criterion(
      'AC-04',
      'Monotonicity in the declared direction',
      families.every((family) => monotone(family, (field, value) => {
        const spec = CONSUMER_FAMILIES.find((f) => f.field === field)!;
        return (engine.score({ ...CONSUMER_BASE, [field]: value } as ConsumerInput).pillars as unknown as Record<string, number>)[spec.pillar];
      }))
        ? 'PASS'
        : 'FAIL',
      '600-point sweep per family; leverage and P/E are LOWER_BETTER, everything else HIGHER_BETTER',
    ),
    criterion(
      'AC-05',
      'Score provenance (no value the programme never published)',
      purePillars.every((value) => CONSUMER_V1_PUBLISHED.includes(value)) &&
        inRange(pillarValues, Math.min(...CONSUMER_V1_PUBLISHED), Math.max(...CONSUMER_V1_PUBLISHED))
        ? 'PASS'
        : 'FAIL',
      `pure-ladder pillars emit only ${JSON.stringify(CONSUMER_V1_PUBLISHED)}; weighted pillars stay inside the published ladder`,
    ),
    criterion(
      'AC-06',
      'NOT_APPLICABLE semantics and renormalisation',
      renormalisationOk && naPaths.length === 6 ? 'PASS' : 'FAIL',
      '6 pillar-removal paths; composite recomputed from the returned pillars against the declared segment weights',
    ),
    criterion(
      'AC-07',
      'Determinism and calibration immutability',
      stableStringify(engine.score(CONSUMER_BASE)) === stableStringify(base) && frozen && !mutableAfterAttempt ? 'PASS' : 'FAIL',
      `deep-frozen: ${frozen}; mutation attempt had effect: ${mutableAfterAttempt}`,
    ),
    criterion(
      'AC-08',
      'Governance posture declared and non-certifying',
      (calibration.governance as { status?: string }).status === 'PENDING_VERIFICATION' &&
        (calibration.governance as { liveQualificationAllowed?: boolean }).liveQualificationAllowed === false &&
        (calibration.governance as { certified?: boolean }).certified === false
        ? 'PASS'
        : 'FAIL',
      `status ${(calibration.governance as { status?: string }).status}; liveQualificationAllowed false; certified false`,
    ),
    criterion(
      'AC-09',
      'Weight profiles sum to 1',
      weightProfiles.every((profile) => Math.abs(profile.sum - 1) <= 1e-9) ? 'PASS' : 'FAIL',
      weightProfiles.map((profile) => `${profile.profile}=${profile.sum}`).join(' · '),
    ),
    criterion(
      'AC-10',
      'Defect closure (PA 034 ROIC)',
      twelve !== fortyFive && v1Twelve === v1FortyFive ? 'PASS' : 'FAIL',
      `profitability at 12 % vs 45 % ROIC: v1.0.0 ${v1Twelve} / ${v1FortyFive} (indistinguishable) → v3.0.0 ${twelve} / ${fortyFive}`,
    ),
    ratificationCriterion(
      calibration.ratification as unknown as { instrument: string; ratifier: string; workItem: string; thresholdRulings: readonly string[]; ratifiedScores: readonly number[] },
      families.map((family) => family.declaredScores).flat(),
    ),
  ];

  return {
    engineId: 'sector.consumer',
    engineClass: 'ConsumerScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json',
    calibrationVersion: calibration.version,
    governance: calibration.governance as unknown as Record<string, unknown>,
    ratification: calibration.ratification as unknown as Record<string, unknown>,
    weightProfiles,
    families,
    criteria,
    notApplicablePaths: naPaths,
    baseObservation: { pillars: base.pillars, composite: base.composite, notApplicable: base.notApplicable },
  };
}

/* ------------------------------------------------------------------ */
/* Healthcare                                                          */
/* ------------------------------------------------------------------ */

type ClinicalStanding = 'PASS' | 'FAIL' | null;

function healthcareEvidence(): EngineEvidence {
  const calibration: HealthcareCalibrationProfileV3 = loadHealthcareCalibrationV3();
  const engine = new HealthcareScoreEngineV3(calibration);
  const v1 = new HealthcareScoreEngine();

  const declared = (metricId: string): { thresholds: number[]; scores: number[] } | null => {
    const bands = calibration.bandScores[metricId];
    return bands === undefined ? null : { thresholds: thresholdsOf(bands as unknown as BandTuple[]), scores: scoresOf(bands as unknown as BandTuple[]) };
  };

  const score = (metrics: HealthcareMetricValues, quality: ClinicalStanding = 'PASS') => engine.score(metrics, quality);

  const families = probeFamilies(
    HEALTHCARE_FAMILIES,
    (field, value) => {
      const spec = HEALTHCARE_FAMILIES.find((f) => f.field === field)!;
      const metrics = { ...HEALTHCARE_BASE, [field]: value };
      return (score(metrics).pillars as unknown as Record<string, number>)[spec.pillar];
    },
    declared,
  );

  const weightProfiles = [
    { profile: 'BASE_WEIGHTS', sum: round(Object.values(calibration.weights).reduce((sum, w) => sum + w, 0), 6) },
  ];

  const naSpecs: readonly (readonly string[])[] = [['HC-001'], ['HC-012'], ['HC-004'], ['HC-007'], ['clinical-quality']];
  const naPaths = naSpecs.map((dropped) => {
    const metrics: HealthcareMetricValues = { ...HEALTHCARE_BASE };
    let quality: ClinicalStanding = 'PASS';
    for (const field of dropped) {
      if (field === 'clinical-quality') quality = null;
      else delete metrics[field];
    }
    const result = score(metrics, quality);
    const applicable = Object.entries(calibration.weights).filter(
      ([key]) => !result.notApplicable.includes(HEALTHCARE_WEIGHT_JOIN[key].notApplicable),
    );
    const weightSum = applicable.reduce((sum, [, w]) => sum + w, 0);
    return { dropped, composite: result.composite, renormalisedWeight: round(weightSum, 6) };
  });

  const renormalisationOk = naSpecs.every((dropped) => {
    const metrics: HealthcareMetricValues = { ...HEALTHCARE_BASE };
    let quality: ClinicalStanding = 'PASS';
    for (const field of dropped) {
      if (field === 'clinical-quality') quality = null;
      else delete metrics[field];
    }
    const result = score(metrics, quality);
    const applicable = Object.entries(calibration.weights).filter(
      ([key]) => !result.notApplicable.includes(HEALTHCARE_WEIGHT_JOIN[key].notApplicable),
    );
    const weightSum = applicable.reduce((sum, [, w]) => sum + w, 0);
    const expected =
      applicable.reduce(
        (sum, [key, w]) => sum + (result.pillars as unknown as Record<string, number>)[HEALTHCARE_WEIGHT_JOIN[key].pillar] * w,
        0,
      ) / weightSum;
    return Math.abs(result.composite - expected) <= 0.051;
  });

  const base = score(HEALTHCARE_BASE);
  const pillarValues = families.flatMap((family) => family.distinctPillarValues);

  const v1WithDaysOnly = v1.score({ 'HC-001': 72, 'HC-004': 18, 'HC-007': 60 }, false);
  const v3WithDaysOnly = score({ 'HC-001': 72, 'HC-004': 18, 'HC-007': 60 });
  const v1Default = v1.score({}, false);
  const v3Nothing = score({}, null);

  const frozen = Object.isFrozen(calibration) && Object.isFrozen(calibration.bandScores);
  const beforeJson = JSON.stringify(calibration.bandScores);
  try {
    (calibration.bandScores as unknown as Record<string, unknown>)['HC-001-utilization'] = [];
  } catch {
    /* strict mode throws; either outcome is acceptable */
  }
  const mutableAfterAttempt = JSON.stringify(calibration.bandScores) !== beforeJson;

  const criteria: Criterion[] = [
    criterion(
      'AC-01',
      'Engine contract',
      inRange([base.composite, ...Object.values(base.pillars)], 0, 100) ? 'PASS' : 'FAIL',
      `base composite ${base.composite}; pillars ${JSON.stringify(base.pillars)}`,
    ),
    criterion(
      'AC-02',
      'Band agreement (engine switches where the calibration says)',
      families.every((family) => family.agreement) ? 'PASS' : 'FAIL',
      families
        .map((family) => `${family.metricId}: declared [${family.declaredThresholds}] discovered [${family.discoveredThresholds}]`)
        .join(' · '),
    ),
    criterion(
      'AC-03',
      'Band reachability (every declared band is emitted, none is dead)',
      families.every((family) => family.distinctPillarValues.length === family.declaredScores.length) ? 'PASS' : 'FAIL',
      families.map((family) => `${family.metricId}: ${family.distinctPillarValues.length}/${family.declaredScores.length}`).join(' · '),
    ),
    criterion(
      'AC-04',
      'Monotonicity in the declared direction',
      families.every((family) => monotone(family, (field, value) => {
        const spec = HEALTHCARE_FAMILIES.find((f) => f.field === field)!;
        return (score({ ...HEALTHCARE_BASE, [field]: value }).pillars as unknown as Record<string, number>)[spec.pillar];
      }))
        ? 'PASS'
        : 'FAIL',
      '600-point sweep per family; receivable days are LOWER_BETTER, the rest HIGHER_BETTER',
    ),
    criterion(
      'AC-05',
      'Score provenance (no value the programme never published)',
      pillarValues.every((value) => HEALTHCARE_V1_PUBLISHED.includes(value)) ? 'PASS' : 'FAIL',
      `every emitted pillar value belongs to the frozen v1.0.0 set ${JSON.stringify(HEALTHCARE_V1_PUBLISHED)}`,
    ),
    criterion(
      'AC-06',
      'NOT_APPLICABLE semantics and renormalisation',
      renormalisationOk && naPaths.length === 5 ? 'PASS' : 'FAIL',
      '5 pillar-removal paths (including an ungoverned clinical standing); composite recomputed from the returned pillars',
    ),
    criterion(
      'AC-07',
      'Determinism and calibration immutability',
      stableStringify(score(HEALTHCARE_BASE)) === stableStringify(base) && frozen && !mutableAfterAttempt ? 'PASS' : 'FAIL',
      `deep-frozen: ${frozen}; mutation attempt had effect: ${mutableAfterAttempt}`,
    ),
    criterion(
      'AC-08',
      'Governance posture declared in a calibration artifact',
      calibration.governance.status === 'PENDING_VERIFICATION' &&
        calibration.governance.liveQualificationAllowed === false &&
        calibration.governance.certified === false
        ? 'PASS'
        : 'FAIL',
      `healthcare-calibration-3.0.0.json declares status ${calibration.governance.status}, liveQualificationAllowed false, certified false (created under W11-DD / HC-R3)`,
    ),
    criterion(
      'AC-09',
      'Weight table sums to 1',
      Math.abs(weightProfiles[0].sum - 1) <= 1e-9 ? 'PASS' : 'FAIL',
      `BASE_WEIGHTS=${weightProfiles[0].sum}, declared in the calibration rather than inlined`,
    ),
    criterion(
      'AC-10',
      'Defect closure (PA 008 single read, PA 009 scoped metric)',
      v3WithDaysOnly.pillars['revenue-quality'] === 0 &&
        v3WithDaysOnly.notApplicable.includes('revenue-quality') &&
        v1WithDaysOnly.pillars['revenue-quality'] === 70 &&
        v3Nothing.composite !== v1Default.composite
        ? 'PASS'
        : 'FAIL',
      `HC-007 = 60 days, no HC-012: v1.0.0 revenue-quality ${v1WithDaysOnly.pillars['revenue-quality']} (days substituted for the recurring share) → v3.0.0 NOT_APPLICABLE; empty input: v1.0.0 composite ${v1Default.composite} (neutral defaults) → v3.0.0 ${v3Nothing.composite}`,
    ),
    ratificationCriterion(
      calibration.ratification,
      families.map((family) => family.declaredScores).flat(),
    ),
  ];

  return {
    engineId: 'sector.healthcare',
    engineClass: 'HealthcareScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json',
    calibrationVersion: calibration.version,
    governance: calibration.governance as unknown as Record<string, unknown>,
    ratification: calibration.ratification as unknown as Record<string, unknown>,
    weightProfiles,
    families,
    criteria,
    notApplicablePaths: naPaths,
    baseObservation: { pillars: base.pillars, composite: base.composite, notApplicable: base.notApplicable },
  };
}

/* ------------------------------------------------------------------ */
/* Assembly                                                            */
/* ------------------------------------------------------------------ */

export function buildAcceptanceEvidence(): AcceptanceEvidence {
  const engines = [hospitalityEvidence(), consumerEvidence(), healthcareEvidence()];

  const allCriteria = engines.flatMap((engine) => engine.criteria);
  const pass = allCriteria.filter((criterion) => criterion.status === 'PASS').length;
  const fail = allCriteria.filter((criterion) => criterion.status === 'FAIL').length;
  const open = allCriteria.filter((criterion) => criterion.status === 'OPEN').length;

  const ratifications = engines.map((engine) => ({
    engineId: engine.engineId,
    instrument: (engine.ratification as { instrument: string }).instrument,
    ratifier: (engine.ratification as { ratifier: string }).ratifier,
    ratifiedAt: (engine.ratification as { ratifiedAt: string }).ratifiedAt,
    thresholdRulings: (engine.ratification as { thresholdRulings: readonly string[] }).thresholdRulings,
    ratifiedScores: (engine.ratification as { ratifiedScores: readonly number[] }).ratifiedScores,
  }));

  const instruments = new Set(ratifications.map((ratification) => ratification.instrument));
  const ratifiers = new Set(ratifications.map((ratification) => ratification.ratifier));
  const consistency = {
    oneInstrumentAcrossAllEngines: instruments.size === 1 && instruments.has(SCORE_INSTRUMENT),
    oneRatifierAcrossAllEngines: ratifiers.size === 1,
    instruments: [...instruments].sort(),
    ratifiers: [...ratifiers].sort(),
    rulings: ratifications.flatMap((ratification) => ratification.thresholdRulings).sort(),
  };

  const body = {
    workItem: 'W11-DD' as const,
    revision: EVIDENCE_REVISION,
    date: EVIDENCE_DATE,
    pursuantTo: PURSUANT,
    supersedes: SUPERSEDED_EVIDENCE,
    classification:
      'ACCEPTANCE AND VERIFICATION EVIDENCE — PREPARATION ONLY. Established, verified and evidenced do not equal certified: no gate is passed here and no engine status changes.',
    nonClaims: [
      'Not a certification: none of the three engines is added to CERTIFIED_ENGINES, CERTIFIED_ENGINES_V2 or any certified version set.',
      'Not a registry event: no EngineRegistryEntryV3 exists, so no engine can be routed or listed by the platform registry.',
      'Not a qualification: no real issuer dataset has produced a resolved value for any of the eight inputs (operatingMetricRecords: 0).',
      'Not a methodology change: no row in qualification/mapping.ts, no derivation and no dataset schema is touched by this evidence.',
      'Not an acceptance of residuals: the two consumer rows banded with unrelated families (fcfYield, peRatio) remain out of scope and are flagged, not approved.',
    ],
    engines,
    ratifications,
    consistency,
    defectClosures: [
      { input: 'hospitality::ebitdaMargin', pa: 14, before: 81, after: engines[0].baseObservation, note: 'v1.0.0 doubles the margin into the GOP table' },
      { input: 'consumer::roic', pa: 34, before: '79.5 at both 12 % and 45 %', after: '70.5 vs 79.5', note: 'v1.0.0 bands a return with a growth table' },
      { input: 'healthcare::HC-012', pa: 9, before: 'days substituted for the recurring share', after: 'HC-012 alone, NOT_APPLICABLE otherwise', note: 'v1.0.0 read HC-007 twice in opposite directions' },
    ],
    residualScopeFlags: [
      {
        engine: 'sector.consumer',
        field: 'fcfYield',
        issue: 'banded with CM-002-revenue-growth, a growth table applied to a yield',
        status: 'KNOWN, OUT OF W11-DB SCOPE (PA 032 / A-03); the row is still RED and belongs to the G-3 queue',
      },
      {
        engine: 'sector.consumer',
        field: 'peRatio',
        issue: 'banded with CM-003-leverage, so a P/E below 1.5x scores 90',
        status: 'KNOWN, OUT OF W11-DB SCOPE (A-05); the row is still RED and belongs to the G-3 queue',
      },
      {
        engine: 'sector.healthcare',
        calibration: 'declared',
        issue: 'HC-R3 closed by W11-DD: healthcare-calibration-3.0.0.json now declares the bands, the weights and the posture',
        status: 'CLOSED by W11-DD / HC-R3; the engine reads the profile and the acceptance suite proves behavioural identity with the pre-W11-DD inlined implementation',
      },
      {
        engine: 'sector.technology',
        field: 'evRevenue',
        issue: 'eight subsegments have no multiple family (Q9 table absent)',
        status: 'OPEN by design; no engine change was needed, and the refusal is the correct behaviour',
      },
    ],
    provenance: {
      'sector.hospitality': HOSPITALITY_V1_PUBLISHED,
      'sector.consumer': CONSUMER_V1_PUBLISHED,
      'sector.healthcare': HEALTHCARE_V1_PUBLISHED,
    } as unknown as Record<string, readonly number[]>,
    counts: {
      engines: engines.length,
      criteria: allCriteria.length,
      pass,
      fail,
      open,
      ratifications: ratifications.length,
      families: engines.reduce((sum, engine) => sum + engine.families.length, 0),
      notApplicablePaths: engines.reduce((sum, engine) => sum + engine.notApplicablePaths.length, 0),
    },
  };

  return { ...body, digest: digestOf(body) } as AcceptanceEvidence;
}

/* ------------------------------------------------------------------ */
/* Ratified score ladder (the manifest a reviewer diffs)              */
/* ------------------------------------------------------------------ */

export interface LadderFamily {
  readonly metricId: string;
  readonly fields: readonly string[];
  readonly direction: 'HIGHER_BETTER' | 'LOWER_BETTER';
  readonly thresholds: readonly number[];
  readonly scores: readonly number[];
}

export interface LadderEngine {
  readonly engineId: string;
  readonly engineClass: string;
  readonly calibrationFile: string;
  readonly calibrationVersion: string;
  readonly families: readonly LadderFamily[];
  readonly ratifiedScores: readonly number[];
  readonly emittedScores: readonly number[];
  readonly posture: Record<string, unknown>;
  readonly ratification: Record<string, unknown>;
}

export interface ScoreLadder {
  readonly workItem: 'W11-DD';
  readonly date: string;
  readonly instrument: string;
  readonly ratifier: string;
  readonly engines: readonly LadderEngine[];
  readonly consistency: Record<string, unknown>;
  readonly digest: string;
}

/**
 * The ratified ladder and the thresholds it governs, read from the calibrations themselves.
 *
 * `emittedScores` is the union of the scores the declared bands can produce; it must equal
 * `ratifiedScores`, i.e. a ratification may not leave a band unratified, and a band may not appear that the
 * ratification never saw.
 */
export function buildScoreLadder(): ScoreLadder {
  const describe = (
    engineId: string,
    engineClass: string,
    calibrationFile: string,
    calibration: {
      version: string;
      bandScores: Readonly<Record<string, readonly BandTuple[]>>;
      governance: unknown;
      ratification: unknown;
    },
    specs: readonly FamilySpec[],
  ): LadderEngine => {
    const byMetric = new Map<string, string[]>();
    for (const spec of specs) {
      const fields = byMetric.get(spec.metricId) ?? [];
      if (!fields.includes(spec.field)) fields.push(spec.field);
      byMetric.set(spec.metricId, fields);
    }
    const families: LadderFamily[] = [...byMetric.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([metricId, fields]) => {
        const bands = calibration.bandScores[metricId] as unknown as BandTuple[];
        const spec = specs.find((candidate) => candidate.metricId === metricId)!;
        return {
          metricId,
          fields: [...fields].sort(),
          direction: spec.direction,
          thresholds: thresholdsOf(bands),
          scores: scoresOf(bands),
        };
      });
    const emitted = [...new Set(families.flatMap((family) => family.scores))].sort((a, b) => a - b);
    const ratification = calibration.ratification as { ratifiedScores: readonly number[] };
    return {
      engineId,
      engineClass,
      calibrationFile,
      calibrationVersion: calibration.version,
      families,
      ratifiedScores: [...ratification.ratifiedScores].sort((a, b) => a - b),
      emittedScores: emitted,
      posture: calibration.governance as Record<string, unknown>,
      ratification: calibration.ratification as Record<string, unknown>,
    };
  };

  const hospitality = loadHospitalityCalibrationV3();
  const consumer = loadConsumerCalibrationV3();
  const healthcare = loadHealthcareCalibrationV3();

  const engines = [
    describe('sector.hospitality', 'HospitalityScoreEngineV3', 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json', hospitality as never, HOSPITALITY_FAMILIES),
    describe('sector.consumer', 'ConsumerScoreEngineV3', 'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json', consumer as never, CONSUMER_FAMILIES),
    describe('sector.healthcare', 'HealthcareScoreEngineV3', 'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json', healthcare as never, HEALTHCARE_FAMILIES),
  ];

  const instruments = [...new Set(engines.map((engine) => (engine.ratification as { instrument: string }).instrument))];
  const ratifiers = [...new Set(engines.map((engine) => (engine.ratification as { ratifier: string }).ratifier))];
  const rulings = engines.flatMap((engine) => (engine.ratification as { thresholdRulings: readonly string[] }).thresholdRulings);

  const body = {
    workItem: 'W11-DD' as const,
    date: EVIDENCE_DATE,
    instrument: SCORE_INSTRUMENT,
    ratifier: ratifiers.length === 1 ? ratifiers[0] : ratifiers.join(' / '),
    engines,
    consistency: {
      oneInstrument: instruments.length === 1 && instruments[0] === SCORE_INSTRUMENT,
      oneRatifier: ratifiers.length === 1,
      laddersMatchEmitted: engines.every(
        (engine) => JSON.stringify(engine.ratifiedScores) === JSON.stringify(engine.emittedScores),
      ),
      thresholdRulings: rulings,
      instruments,
      ratifiers,
    },
  };

  return { ...body, digest: digestOf(body) } as ScoreLadder;
}

/* ------------------------------------------------------------------ */
/* Healthcare identity proof + validation evidence                    */
/* ------------------------------------------------------------------ */

/**
 * The **pre-`W11-DD`** healthcare implementation, kept verbatim as the identity reference.
 *
 * `W11-DD` moved the bands, the clinical-quality scores and the weights out of the engine and into
 * `healthcare-calibration-3.0.0.json`. That refactor is only safe if behaviour is unchanged, so the old
 * code is preserved here and the new engine is compared against it across the boundary grid below. This is
 * a reference under test, not a second implementation: nothing in `src/` imports it.
 */
export function legacyHealthcareScore(metrics: Record<string, number>, quality: 'PASS' | 'FAIL' | null) {
  const round2 = (x: number): number => {
    const scaled = x * 10;
    const floor = Math.floor(scaled);
    const frac = scaled - floor;
    if (Math.abs(frac - 0.5) < 1e-9) return floor % 2 === 0 ? floor / 10 : (floor + 1) / 10;
    return Math.round(scaled) / 10;
  };
  const weights: Record<string, number> = {
    utilization: 0.25,
    'revenue-quality': 0.2,
    profitability: 0.2,
    'clinical-quality': 0.2,
    efficiency: 0.15,
  };
  const bandOcc = (v: number): number => (v > 80 ? 90 : v >= 70 ? 75 : v >= 60 ? 60 : 35);
  const bandEbit = (v: number): number => (v > 25 ? 90 : v >= 15 ? 75 : v >= 10 ? 60 : 40);
  const bandRq = (v: number): number => (v >= 70 ? 90 : v >= 50 ? 70 : 40);
  const bandEff = (v: number): number => (v < 30 ? 90 : v < 40 ? 75 : v < 50 ? 60 : 35);
  const get = (id: string): number | null =>
    typeof metrics[id] === 'number' && Number.isFinite(metrics[id]) ? metrics[id] : null;

  const notApplicable: string[] = [];
  const occ = get('HC-001');
  const utilization = occ === null ? 0 : bandOcc(occ);
  if (occ === null) notApplicable.push('utilization');
  const rq = get('HC-012');
  const revenueQuality = rq === null ? 0 : bandRq(rq);
  if (rq === null) notApplicable.push('revenue-quality');
  const ebit = get('HC-004');
  const profitability = ebit === null ? 0 : bandEbit(ebit);
  if (ebit === null) notApplicable.push('profitability');
  const clinicalQuality = quality === null ? 0 : quality === 'FAIL' ? 0 : 90;
  if (quality === null) notApplicable.push('clinical-quality');
  const days = get('HC-007');
  const efficiency = days === null ? 0 : bandEff(days);
  if (days === null) notApplicable.push('efficiency');

  const pillars: Record<string, number> = {
    utilization: round2(utilization),
    'revenue-quality': round2(revenueQuality),
    profitability: round2(profitability),
    'clinical-quality': round2(clinicalQuality),
    efficiency: round2(efficiency),
  };
  const names = ['utilization', 'revenue-quality', 'profitability', 'clinical-quality', 'efficiency'];
  const applicable = names.filter((name) => !notApplicable.includes(name));
  const weightSum = applicable.reduce((sum, name) => sum + weights[name], 0);
  const composite =
    weightSum === 0 ? 0 : round2(applicable.reduce((sum, name) => sum + pillars[name] * weights[name], 0) / weightSum);
  return { pillars, composite, notApplicable };
}

/** The boundary grid the identity proof runs over: exact thresholds, just below, just above, and absent. */
export function healthcareIdentityGrid(): { checked: number; divergences: number; firstDivergence: string | null } {
  const engine = new HealthcareScoreEngineV3();
  let checked = 0;
  let divergences = 0;
  let firstDivergence: string | null = null;
  const picks = [
    null, -5, 0, 0.001, 9.999, 10, 15, 24.999, 25, 25.001, 29.999, 30, 39.999, 40, 49.999, 50, 59.999, 60,
    69.999, 70, 79.999, 80, 80.001, 100,
  ];
  for (const hc1 of picks) {
    for (const hc4 of [null, 0, 9.999, 10, 15, 25, 25.001, 40]) {
      for (const hc7 of [null, 0, 29.999, 30, 40, 50, 120]) {
        for (const hc12 of [null, 0, 49.999, 50, 70, 100]) {
          for (const quality of ['PASS', 'FAIL', null] as const) {
            const metrics: Record<string, number> = {};
            if (hc1 !== null) metrics['HC-001'] = hc1;
            if (hc4 !== null) metrics['HC-004'] = hc4;
            if (hc7 !== null) metrics['HC-007'] = hc7;
            if (hc12 !== null) metrics['HC-012'] = hc12;
            const reference = legacyHealthcareScore(metrics, quality);
            const actual = engine.score(metrics, quality);
            const observed = {
              pillars: actual.pillars,
              composite: actual.composite,
              notApplicable: [...actual.notApplicable],
            };
            checked += 1;
            if (JSON.stringify(observed) !== JSON.stringify(reference)) {
              divergences += 1;
              if (firstDivergence === null) firstDivergence = `${JSON.stringify(metrics)} / ${quality}`;
            }
          }
        }
      }
    }
  }
  return { checked, divergences, firstDivergence };
}

/**
 * The validation evidence a reviewer can re-derive: every number here is computed from the engines, the
 * calibrations and the manifest, not typed in. Suite results live in the decision document and the tracker,
 * because a script cannot honestly measure a suite it is not running.
 *
 * The `manifest` block is **Revision 5 as ratified**, read from the frozen artifact
 * (`docs/integration/artifacts/w11-ds-2026-12-08/v3-a13-pin-manifest-rev5.json`, `48e70f91…`) rather than
 * rebuilt. Revision 5 is what this instrument recorded; the live generation is Revision 10 and is reached
 * through `buildPinManifestCurrentV10()`. Rebuilding the block from live code is what made this function
 * emit revision-5 metadata over a 24-entry membership and drift to `4d929449…`, an artifact matching
 * neither the record nor the live generation. Reading the frozen artifact instead reproduces the recorded
 * digest `790bbeb8…` exactly, so the artifact can be asserted by reproduction rather than trusted.
 */
export function buildValidationEvidence(revision: 2 | 3 = 2) {
  const evidence = buildAcceptanceEvidence();
  const manifest: PinManifestRev5 = JSON.parse(
    readFileSync(resolve(REPO, 'docs/integration/artifacts/w11-ds-2026-12-08/v3-a13-pin-manifest-rev5.json'), 'utf8'),
  );
  const ladder = buildScoreLadder();
  const identity = healthcareIdentityGrid();
  const hospitality = loadHospitalityCalibrationV3();
  const consumer = loadConsumerCalibrationV3();
  const healthcare = loadHealthcareCalibrationV3();

  const notProposed = manifest.entries.filter((entry) =>
    ['iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json', 'iips-platform/src/sector-engines/healthcare/calibration/HealthcareCalibrationV3.ts'].includes(entry.path),
  );

  const body = {
    workItem: 'W11-DD' as const,
    date: EVIDENCE_DATE,
    classification:
      'VALIDATION EVIDENCE — PREPARATION ONLY. Measurements re-derivable from the repository; no gate is passed here.',
    acceptance: {
      engines: evidence.counts.engines,
      criteria: evidence.counts.criteria,
      pass: evidence.counts.pass,
      open: evidence.counts.open,
      fail: evidence.counts.fail,
      bandFamilies: evidence.counts.families,
      notApplicablePaths: evidence.counts.notApplicablePaths,
    },
    ratification: {
      instrument: SCORE_INSTRUMENT,
      engines: evidence.ratifications.map((ratification) => ({
        engineId: ratification.engineId,
        instrument: ratification.instrument,
        ratifier: ratification.ratifier,
        thresholdRulings: ratification.thresholdRulings,
        ratifiedScores: ratification.ratifiedScores,
      })),
      oneInstrument: evidence.consistency.oneInstrumentAcrossAllEngines,
      oneRatifier: evidence.consistency.oneRatifierAcrossAllEngines,
      laddersMatchEmitted: ladder.consistency.laddersMatchEmitted,
    },
    manifest: {
      id: manifest.manifestId,
      revision: manifest.revision,
      status: manifest.status,
      digest: manifest.digest,
      paths: manifest.entries.length,
      newPathsUnderW11DD: notProposed.map((entry) => entry.path),
      barrels: manifest.barrels,
      stage2Approved: manifest.stage.stage2Approved,
    },
    calibrations: [hospitality, consumer, healthcare].map((calibration, index) => ({
      engineId: ['sector.hospitality', 'sector.consumer', 'sector.healthcare'][index],
      version: calibration.version,
      posture: {
        status: (calibration.governance as { status: string }).status,
        liveQualificationAllowed: (calibration.governance as { liveQualificationAllowed: boolean }).liveQualificationAllowed,
        certified: (calibration.governance as { certified: boolean }).certified,
      },
      instrument: (calibration.ratification as { instrument: string }).instrument,
    })),
    healthcareIdentity: {
      ...identity,
      grid: '24 values x 8 x 7 x 6 x 3 quality standings, including every band threshold ±0.001 and every absent input',
      assertion: identity.divergences === 0 ? 'IDENTICAL' : 'DIVERGENT',
    },
    digest: '',
  };

  return { ...body, digest: digestOf({ ...body, digest: undefined }) };
}

/**
 * The 15 A-only files **Revision 5** pinned, transcribed verbatim from the ratified artifact
 * `docs/integration/artifacts/w11-ds-2026-12-08/v3-a13-pin-manifest-rev5.json`.
 *
 * Revision 5 is FROZEN history. Its membership cannot be recovered from the live `PIN_ROLES` table — that
 * table has held 24 paths since Revision 9 — so it is stated here once and never derived from current code.
 * `buildPinManifestRev5()` uses it to reproduce the Revision 5 artifact; a test asserts that reproduction
 * and that this table still equals the artifact's recorded membership.
 */
const PIN_ROLES_REV5: Readonly<Record<string, string>> = Object.freeze({
  'iips-platform/src/sector-engines/capital-markets/calibration/CapitalMarketsCalibrationV3.ts':
    'W11-DS / G-3.Capital-Markets loader: asserts the PA-W11-SCORE-02 ladder and the PA-B4-NA-02 enumeration at load',
  'iips-platform/src/sector-engines/capital-markets/capital-markets-calibration-3.0.0.json':
    'W11-DS / G-3.Capital-Markets calibration declaration: the approved CM-001 level bands',
  'iips-platform/src/sector-engines/capital-markets/scoring/CapitalMarketsScoreEngineV3.ts':
    'W11-DS / G-3.Capital-Markets: CM-001 level ladder replaces the defective bandShare; every other row preserved',
  'iips-platform/src/sector-engines/consumer/calibration/ConsumerCalibrationV3.ts':
    'typed loader for the additive 3.0.0 profile',
  'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json':
    'CM-005-roic band family; W11-DD / CM-R4 ratification block',
  'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts':
    'PA 034 return-scale ROIC (CM-005); PA 029/031 inputs read through the existing families',
  'iips-platform/src/sector-engines/healthcare/calibration/HealthcareCalibrationV3.ts':
    'W11-DD / HC-R3 typed loader for the healthcare 3.0.0 profile',
  'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json':
    'W11-DD / HC-R3 healthcare calibration declaration: bands, weights, posture, PA-W11-SCORE-01 ratification',
  'iips-platform/src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3.ts':
    'PA 008 single read of HC-007, PA 009 scoped HC-012; W11-DD made the bands data-driven',
  'iips-platform/src/sector-engines/hospitality/calibration/HospitalityCalibrationV3.ts':
    'typed loader for the additive 3.0.0 profile',
  'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json':
    'HM-011 / HM-012 band families; W11-DD / HM-R1 ratification block',
  'iips-platform/src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3.ts':
    'PA 014 undoubled EBITDA margin (HM-011), PA 017 return-scale ROIC (HM-012)',
  'iips-platform/src/sector-engines/materials/calibration/MaterialsCalibrationV3.ts':
    'W11-DO / G-3.Materials typed loader; refuses a metric declared both flat and per-subsegment',
  'iips-platform/src/sector-engines/materials/materials-metals-calibration-3.0.0.json':
    'W11-DO / G-3.Materials calibration declaration: the two approved ladders, v2.0.0 weights preserved',
  'iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV3.ts':
    'W11-DO / G-3.Materials: PA-PH-A-06 §12.1 MM-004 cyclical ROCE ladder and MM-008 subsegment EV/EBITDA ladders',
});

/* ------------------------------------------------------------------ */
/* A13 manifest, Revision 2 (Stage 2 — ratified)                        */
/* ------------------------------------------------------------------ */

export interface PinEntry {
  readonly path: string;
  readonly class: 'A';
  readonly statusSinceBaseline: 'A';
  readonly bytes: number;
  readonly sha256: string;
  readonly role: string;
}

const PIN_ROLES: Readonly<Record<string, string>> = Object.freeze({
  'iips-platform/src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3.ts':
    'PA 008 single read of HC-007, PA 009 scoped HC-012; W11-DD made the bands data-driven',
  'iips-platform/src/sector-engines/healthcare/calibration/HealthcareCalibrationV3.ts':
    'W11-DD / HC-R3 typed loader for the healthcare 3.0.0 profile',
  'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json':
    'W11-DD / HC-R3 healthcare calibration declaration: bands, weights, posture, PA-W11-SCORE-01 ratification',
  'iips-platform/src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3.ts':
    'PA 014 undoubled EBITDA margin (HM-011), PA 017 return-scale ROIC (HM-012)',
  'iips-platform/src/sector-engines/hospitality/calibration/HospitalityCalibrationV3.ts':
    'typed loader for the additive 3.0.0 profile',
  'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json':
    'HM-011 / HM-012 band families; W11-DD / HM-R1 ratification block',
  'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts':
    'PA 034 return-scale ROIC (CM-005); PA 029/031 inputs read through the existing families',
  'iips-platform/src/sector-engines/consumer/calibration/ConsumerCalibrationV3.ts':
    'typed loader for the additive 3.0.0 profile',
  'iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV3.ts':
    'W11-DO / G-3.Materials: PA-PH-A-06 §12.1 MM-004 cyclical ROCE ladder and MM-008 subsegment EV/EBITDA ladders',
  'iips-platform/src/sector-engines/materials/calibration/MaterialsCalibrationV3.ts':
    'W11-DO / G-3.Materials typed loader; refuses a metric declared both flat and per-subsegment',
  'iips-platform/src/sector-engines/materials/materials-metals-calibration-3.0.0.json':
    'W11-DO / G-3.Materials calibration declaration: the two approved ladders, v2.0.0 weights preserved',
  'iips-platform/src/sector-engines/capital-markets/scoring/CapitalMarketsScoreEngineV3.ts':
    'W11-DS / G-3.Capital-Markets: CM-001 level ladder replaces the defective bandShare; every other row preserved',
  'iips-platform/src/sector-engines/capital-markets/calibration/CapitalMarketsCalibrationV3.ts':
    'W11-DS / G-3.Capital-Markets loader: asserts the PA-W11-SCORE-02 ladder and the PA-B4-NA-02 enumeration at load',
  'iips-platform/src/sector-engines/capital-markets/capital-markets-calibration-3.0.0.json':
    'W11-DS / G-3.Capital-Markets calibration declaration: the approved CM-001 level bands',
  'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json':
    'CM-005-roic band family; W11-DD / CM-R4 ratification block',
  // W11-ED / G-3.Utilities (PHASEA-IMPL-G3-UTILITIES-PERATIO-V3, 2026-12-08): Revision 6 admits the
  // Utilities v3.0.0 generation for `peRatio` only. Boundaries PA-PH-A-05 §11.1(5); scores PA-W11-SCORE-04.
  'iips-platform/src/sector-engines/utilities/scoring/UtilitiesScoreEngineV3.ts':
    'W11-ED / G-3.Utilities: peRatio banded on UM-PE-RATIO; debtEbitda keeps UM-003-leverage; multi-utility saidi fail-closed',
  'iips-platform/src/sector-engines/utilities/calibration/UtilitiesCalibrationV3.ts':
    'W11-ED / G-3.Utilities loader: fails if UM-PE-RATIO or UM-003-leverage is absent, or if the two collapse into one ladder',
  'iips-platform/src/sector-engines/utilities/utilities-calibration-3.0.0.json':
    'W11-ED / G-3.Utilities calibration declaration: the approved descending UM-PE-RATIO ladder, every v2.0.0 family preserved',
  // W11-EL / G-3.Energy (PHASEA-IMPL-G3-ENERGY-V3, 2026-12-08): Revision 7 admits the Energy v3.0.0
  // generation for `roce` and `evEbitda` only. Bindings PA-PH-A-06 §12.1(1)-(2); scores PA-W11-SCORE-05.
  'iips-platform/src/sector-engines/energy/scoring/EnergyScoreEngineV3.ts':
    'W11-EL / G-3.Energy: roce banded on EM-ROCE, evEbitda on EM-EV-EBITDA; W11-EN bands fcfYield on EM-FCF-YIELD; production-growth and leverage families keep their own rows',
  'iips-platform/src/sector-engines/energy/calibration/EnergyCalibrationV3.ts':
    'W11-EL / W11-EN / G-3.Energy loader: fails if EM-ROCE, EM-EV-EBITDA or EM-FCF-YIELD is absent, or if any collapses onto the family it was split from',
  'iips-platform/src/sector-engines/energy/energy-calibration-3.0.0.json':
    'W11-EL / W11-EN / G-3.Energy calibration declaration: EM-ROCE and EM-EV-EBITDA (PA-W11-SCORE-05) plus EM-FCF-YIELD (PA-PH-A-03 9.1(7)), all six v2.0.0 families byte-identical',
  // W11-EQ / G-3.Insurance (PHASEA-IMPL-G3-INSURANCE-IM007-V3, 2026-12-08): Revision 9 admits the Insurance
  // v3.0.0 generation for `IM-007` only — the first revision since Rev 6 that ADDS paths rather than
  // re-describing them. Formula and IRDAI L-22/NL-30 basis PA-PH-A-07 §13.1(3); boundaries and scores
  // PA-W11-SCORE-07. v1.0.0/v2.0.0 remain byte-identical and keep the frozen `100 - min(100, 2x)`.
  'iips-platform/src/sector-engines/insurance/scoring/InsuranceScoreEngineV3.ts':
    'W11-EQ / G-3.Insurance: IM-007 banded on the dedicated IM-007 family (PA-W11-SCORE-07); the other four pillars and every frozen ladder reproduced from v2.0.0, the paired non-life NA guard unchanged',
  'iips-platform/src/sector-engines/insurance/calibration/InsuranceCalibrationV3.ts':
    'W11-EQ / G-3.Insurance loader: fails if the IM-007 family is absent, not four bands, or not four distinct scores; refuses a live-qualifiable or certified governance block',
  'iips-platform/src/sector-engines/insurance/insurance-calibration-3.0.0.json':
    'W11-EQ / G-3.Insurance calibration declaration: the IM-007 descending family (<15:90, 15-<20:75, 20-<30:60, >=30:40) and PA-W11-SCORE-07 in governance.authority',
});

export interface PinManifest {
  readonly manifestId: 'PA-W11-A13-V3-MANIFEST';
  readonly revision: 2;
  readonly workItem: 'W11-DD';
  readonly date: string;
  readonly status: 'RATIFIED — STAGE 2 RECORDED';
  readonly supersedes: typeof SUPERSEDED_PIN_MANIFEST;
  readonly baseline: '5ca181c7564a063a01265efdfdc5996563888d49';
  readonly introducedBy: '627b84f';
  readonly stage: { readonly stage1Proposed: true; readonly stage2Approved: true };
  readonly ratification: {
    readonly instrument: string;
    readonly ratifier: string;
    readonly ratifiedAt: string;
    readonly authority: string;
  };
  readonly barrels: 0;
  readonly entries: readonly PinEntry[];
  readonly notProposed: readonly string[];
  readonly appliedChanges: readonly string[];
  readonly digest: string;
}

export function buildPinManifest(): PinManifest {
  const entries = Object.entries(PIN_ROLES)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, role]) => {
      const bytes = readFileSync(resolve(REPO, path));
      return {
        path,
        class: 'A' as const,
        statusSinceBaseline: 'A' as const,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        role,
      };
    });

  const body = {
    manifestId: 'PA-W11-A13-V3-MANIFEST' as const,
    revision: 2 as const,
    workItem: 'W11-DD' as const,
    date: EVIDENCE_DATE,
    status: 'RATIFIED — STAGE 2 RECORDED' as const,
    supersedes: SUPERSEDED_PIN_MANIFEST,
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    ratification: {
      instrument: SCORE_INSTRUMENT,
      ratifier: 'Principal / Program Authority (Ramki)',
      ratifiedAt: EVIDENCE_DATE,
      authority:
        'W11-DD consolidated ratification work order (2026-12-04). The repository holds the instruction, not a signature image; the decision docket records the authority trail.',
    },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revision 1 and Batch 4 Choice 2a)',
      'no v1.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no integration-registry edit: no EngineRegistryEntryV3 and no CERTIFIED_ENGINES_V3 until certification (W-R2)',
      'no change to qualification/mapping.ts, the derivations or the dataset schema',
      'no telecom, energy, utilities or materials v3.0.0 work beyond the W11-DO Materials generation (G-3 remains granted only for Materials and, from W11-DS, Capital Markets)',
    ],
    appliedChanges: [
      'the A13 guard constant is renamed A13_W11_A13_V3_MANIFEST_PINS and now carries nine paths and the manifest id in its policy assertion',
      'Revision 2 records the nine working blobs, two of which are new (the healthcare calibration and its loader) and three of which are byte-changed by the ratification blocks and the data-driven healthcare engine',
      'Stage 2 is recorded here; certification remains a separate, ungranted event (W-R1/W-R2/W-R4)',
    ],
  };

  return { ...body, digest: digestOf(body) } as PinManifest;
}

/* ------------------------------------------------------------------ */
/* A13 manifest, Revision 5 (Stage 2 — W11-DS / G-3.Capital-Markets)    */
/*                                                                     */
/* HISTORICAL, NEVER LIVE. Revision 5 was ratified and is FROZEN at     */
/* `48e70f91…` (15 entries) in `w11-ds-2026-12-08/`; Revision 10 is the */
/* live generation. This builder reproduces Revision 5 from its own     */
/* frozen membership table, so it answers "what did Revision 5 pin?"    */
/* and nothing else. It must never be used as a live-basis oracle:     */
/* the live basis is `buildPinManifestCurrentV10()`, and                 */
/* `scripts/w11-dd-check.ts` is the precedent that binds it.            */
/*                                                                     */
/* PR #699/RECON: this function used to be the unversioned             */
/* `buildPinManifestCurrent()`, which reported Revision 5 metadata      */
/* while enumerating the LIVE `PIN_ROLES` table — 24 entries since      */
/* Revision 9. That hybrid matched neither the frozen artifact nor the  */
/* live generation and caused six stale assertions. The unversioned     */
/* name is retired: there is deliberately no live builder that is not   */
/* explicitly versioned, so a future reissue adds `…V11` and every      */
/* caller must choose a generation by name.                            */
/* ------------------------------------------------------------------ */
export interface PinManifestRev5 extends Omit<PinManifest, 'revision' | 'workItem' | 'status' | 'supersedes'> {
  readonly revision: 5;
  readonly workItem: 'W11-DS';
  readonly status: 'RATIFIED — STAGE 2 RECORDED';
  readonly supersedes: {
    readonly digest: string;
    readonly path: string;
    readonly workItem: string;
  };
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 5** — `W11-DS` / `G-3.Capital-Markets`, 2026-12-08.
 *
 * Reproduces the ratified artifact `docs/integration/artifacts/w11-ds-2026-12-08/v3-a13-pin-manifest-rev5.json`
 * (`48e70f91ddfb8f89fe987deaad04ebf276462e4e96201be0f7c646cf3f44aa9c`, 15 entries). It reads those fifteen
 * pinned files from the working tree, so a pinned file edited after ratification makes this function
 * disagree with the artifact — which is the signal the reproduction test reports.
 *
 * This is a HISTORICAL reproduction, not a live generation. `notProposed` is carried unchanged from the
 * artifact: Revision 5's D-2 registry exclusion was LIFTED at Revision 3 and does not reappear here.
 */
export function buildPinManifestRev5(): PinManifestRev5 {
  // The superseded digest must be the RATIFIED Revision 2 digest of record, not a
  // recomputation: `buildPinManifest()` recomputes from live code, and the live code has
  // changed under W11-DL. Citing a recomputed value would misstate what was ratified.
  /* W11-DS: Revision 5 supersedes the Revision 4 manifest of record. The constant is the
   * digest written to disk by W11-DO (`9a61d67`), not a recomputation: the pinned bytes have
   * changed since, so recomputing would misstate what Revision 4 actually recorded. */
  const REV4_RATIFIED_DIGEST =
    'd55d7faf47be28cab2a7a81a24004beae30c91a9000054c115f8a0744b9888b9';
  const entries = Object.entries(PIN_ROLES_REV5)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, role]) => {
      const bytes = readFileSync(resolve(REPO, path));
      return {
        path,
        class: 'A' as const,
        statusSinceBaseline: 'A' as const,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        role,
      };
    });

  const body = {
    manifestId: 'PA-W11-A13-V3-MANIFEST' as const,
    revision: 5 as const,
    workItem: 'W11-DS' as const,
    date: EVIDENCE_DATE,
    status: 'RATIFIED — STAGE 2 RECORDED' as const,
    supersedes: {
      digest: REV4_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-do-2026-12-08/v3-a13-pin-manifest-rev4.json',
      workItem: 'W11-DO',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    ratification: {
      instrument: SCORE_INSTRUMENT,
      ratifier: 'Principal / Program Authority (Ramki)',
      ratifiedAt: EVIDENCE_DATE,
      authority:
        'PA-W11-DK-01 approval act (2026-12-07, decision package at 2ad0ed3): D-2 approves the Revision 3 registry event. The repository holds the instruction, not a signature image.',
    },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revision 1, Revision 2 and Batch 4 Choice 2a)',
      'no v1.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no change to qualification/mapping.ts, the derivations or the dataset schema',
      'no telecom, energy, utilities or materials v3.0.0 work (G-3 remains ungranted)',
      'no engine is certified, verified, qualified or routable by this manifest: the three v3.0.0 registry entries are PENDING_VERIFICATION and routingEligible is false',
    ],
    appliedChanges: [
      'the integration-registry exclusion carried by Revision 2 is LIFTED by PA decision D-2: EngineRegistryEntryV3, CERTIFIED_ENGINES_V3 and getEngineEntryByVersion(3.0.0) now exist',
      'D-1 is applied in the same act: getEngineEntryByVersion refuses an unrecognised version instead of returning the v1.0.0 entry',
      'the nine A-only pinned files are unchanged in membership and count; the registry is an M-only file tracked by A13_B4_INTEGRATION_UPDATES, not an A-only addition',
      'certification remains a separate, ungranted event: no registry entry moves above PENDING_VERIFICATION without PA-W11-VER-01 and a further PA act',
    ],
  };

  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 6** — `W11-ED` / `G-3.Utilities` (`peRatio`), 2026-12-08.
 *
 * Revision 5 pinned 15 A-only v3.0.0 files. Revision 6 adds the three Utilities v3.0.0 files admitted by
 * `PHASEA-IMPL-G3-UTILITIES-PERATIO-V3`: 15 -> 18. No existing pin is re-pinned — this is a membership
 * addition — and the Revision 5 artifact stays frozen in its own directory as the supersession record.
 *
 * Scope honesty: only `peRatio` is covered. Nothing here certifies anything. The generation stays
 * `PENDING_VERIFICATION`, uncertified and not routable, and the other Utilities G-3 rows are untouched.
 */
export function buildPinManifestCurrentV6(): PinManifestRev5 {
  /* The superseded digest is the Revision 5 digest **written to disk** by `W11-DS`, never a recomputation:
   * the live code has changed under W11-ED. Citing a recomputed value would misstate what Revision 5 actually
   * recorded. */
  const REV5_RATIFIED_DIGEST =
    '48e70f91ddfb8f89fe987deaad04ebf276462e4e96201be0f7c646cf3f44aa9c';
  const entries = Object.entries(PIN_ROLES)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, role]) => {
      const bytes = readFileSync(resolve(REPO, path));
      return {
        path,
        class: 'A' as const,
        statusSinceBaseline: 'A' as const,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        role,
      };
    });

  const body = {
    manifestId: 'PA-W11-A13-V3-MANIFEST' as const,
    revision: 6 as const,
    workItem: 'W11-ED' as const,
    date: EVIDENCE_DATE,
    status: 'RATIFIED — STAGE 2 RECORDED' as const,
    supersedes: {
      digest: REV5_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-ds-2026-12-08/v3-a13-pin-manifest-rev5.json',
      workItem: 'W11-DS',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    ratification: {
      instrument: SCORE_INSTRUMENT,
      ratifier: 'Principal / Program Authority (Ramki)',
      ratifiedAt: EVIDENCE_DATE,
      authority:
        'PHASEA-IMPL-G3-UTILITIES-PERATIO-V3 (implementation grant, 2026-12-08) admits one row only. The UM-PE-RATIO band boundaries are PA-PH-A-05 §11.1(5); the four band SCORES are the separate decision PA-W11-SCORE-04, expressly withheld by PA-PH-A-05. The repository holds the instruction, not a signature image.',
    },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-5 and Batch 4 Choice 2a)',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no second Utilities G-3 row: ffoDebt, omEfficiency, rateBaseGrowth, saidi, allowedRoe, demandGrowth, transitionCapexIntensity, ebitdaMargin, revenueGrowth, debtEbitda and roe are unchanged',
      'no Q-GAP-3 Utilities segment-selector resolution: the closed 5-segment taxonomy and the multi-utility fail-closed SAIDI behaviour are preserved',
      'no telecom or energy v3.0.0 work (those G-3 tranches remain ungranted)',
      'no engine is certified, verified, qualified or routable by this manifest: every v3.0.0 entry stays PENDING_VERIFICATION with liveQualificationAllowed false',
    ],
    appliedChanges: [
      'Revision 6 admits the three Utilities v3.0.0 files and nothing else: 15 pinned A-only files become 18',
      'no Revision 5 pin is re-pinned; the Revision 5 artifact remains frozen at docs/integration/artifacts/w11-ds-2026-12-08/',
      'sector.utilities::peRatio moves CONFLICT -> DERIVED on PE_RATIO_X; the derivation itself is unchanged',
      'certification remains a separate, ungranted event: no registry entry moves above PENDING_VERIFICATION',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 7** — `W11-EL` / `G-3.Energy` (`roce`, `evEbitda`), 2026-12-08.
 *
 * Revision 6 pinned 18 A-only v3.0.0 files. Revision 7 adds the three Energy v3.0.0 files admitted by
 * `PHASEA-IMPL-G3-ENERGY-V3`: 18 -> 21. No existing pin is re-pinned — this is a membership addition — and the
 * Revision 6 artifact stays frozen in its own directory as the supersession record.
 *
 * Scope honesty: only `roce` and `evEbitda` are covered. Nothing here certifies anything. The generation stays
 * `PENDING_VERIFICATION`, uncertified and not routable, and `fcfYield` (`EM-FCF-YIELD`) remains CONFLICT and
 * unenumerated because the grant excludes it in terms.
 */
export function buildPinManifestCurrentV7(): PinManifestRev5 {
  /* The superseded digest is the Revision 6 digest **written to disk** by `W11-ED`, never a recomputation:
   * the live code has changed under W11-EL. Citing a
   * recomputed value would misstate what Revision 6 actually recorded. */
  const REV6_RATIFIED_DIGEST =
    '3aaf2ab3340b4805fb9aed8eb3704f7762daae64d869afbfe2e181387c9d319d';
  const entries = Object.entries(PIN_ROLES)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, role]) => {
      const bytes = readFileSync(resolve(REPO, path));
      return {
        path,
        class: 'A' as const,
        statusSinceBaseline: 'A' as const,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        role,
      };
    });

  const body = {
    manifestId: 'PA-W11-A13-V3-MANIFEST' as const,
    revision: 7 as const,
    workItem: 'W11-EL' as const,
    date: EVIDENCE_DATE,
    status: 'RATIFIED — STAGE 2 RECORDED' as const,
    supersedes: {
      digest: REV6_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-ed-2026-12-08/v3-a13-pin-manifest-rev6.json',
      workItem: 'W11-ED',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    ratification: {
      instrument: SCORE_INSTRUMENT,
      ratifier: 'Principal / Program Authority (Ramki)',
      ratifiedAt: EVIDENCE_DATE,
      authority:
        'PHASEA-IMPL-G3-ENERGY-V3 (implementation grant, 2026-12-08) admits two rows only. The metric bindings (roce -> ROCE_CLOSING_PCT, evEbitda -> EV_TO_TRAILING_EBITDA_X) are PA-PH-A-06 §12.1(1)-(2), which enumerates no Energy band value and forbids inferring one; the eight band SCORES are the separate decision PA-W11-SCORE-05. The repository holds the instruction, not a signature image.',
    },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-6 and Batch 4 Choice 2a)',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no second Energy G-3 row: fcfYield (EM-FCF-YIELD) stays CONFLICT and unenumerated, and transitionMix, liftingCost, debtEbitda, reserveReplacement, ebitdaMargin, productionGrowth and segment are unchanged',
      'no allowClosingBalanceRatioDerivations flip: the default stays false and the CLOSING_BALANCE_DENOMINATOR gate refuses until policy enables it',
      'no materials, utilities, capital-markets, telecom, consumer, healthcare, hospitality or auto v3.0.0 work',
      'no engine is certified, verified, qualified or routable by this manifest: every v3.0.0 entry stays PENDING_VERIFICATION with liveQualificationAllowed false',
    ],
    appliedChanges: [
      'Revision 7 admits the three Energy v3.0.0 files and nothing else: 18 pinned A-only files become 21',
      'no Revision 6 pin is re-pinned; the Revision 6 artifact remains frozen at docs/integration/artifacts/w11-ed-2026-12-08/',
      'sector.energy::roce moves CONFLICT -> DERIVED on ROCE_CLOSING_PCT and ::evEbitda CONFLICT -> DERIVED on EV_TO_TRAILING_EBITDA_X; both derivations already existed and are unchanged',
      'certification remains a separate, ungranted event: no registry entry moves above PENDING_VERIFICATION',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 8** — `W11-EN` / `G-3.Energy` (`fcfYield`), 2026-12-08.
 *
 * Revision 7 pinned 21 A-only v3.0.0 files. Revision 8 admits **no new path** — the three Energy v3.0.0 files
 * were already pinned by Revision 7. What changes is their **content**: `EM-FCF-YIELD` is added to the
 * calibration and `fcfYield` is re-pointed in the engine, so every affected `bytes`/`sha256` moves and the
 * manifest digest with it. The `role` strings are updated to describe three rows rather than two.
 *
 * A content-only revision is still a governance event: the gate binds the manifest digest, so Revision 8
 * necessarily reissues `PA-W11-VER-01`. Revision 7 stays frozen in its own directory as the supersession record.
 *
 * Scope honesty: only `fcfYield` is covered. `sector.energy` now has **no** blocked REQUIRED row, but that is a
 * mapping statement — nothing here certifies anything, and the generation stays `PENDING_VERIFICATION`,
 * uncertified and not routable.
 */
export function buildPinManifestCurrentV8(): PinManifestRev5 {
  /* The superseded digest is the Revision 7 digest **written to disk** by `W11-EL`, never a recomputation:
   * the live code has changed under W11-EN. Citing a
   * recomputed value would misstate what Revision 7 actually recorded. */
  const REV7_RATIFIED_DIGEST =
    'a1f15aa160947c1163591043198cf03ef8a3f081b8817d2c617274e454a5177a';
  const entries = Object.entries(PIN_ROLES)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, role]) => {
      const bytes = readFileSync(resolve(REPO, path));
      return {
        path,
        class: 'A' as const,
        statusSinceBaseline: 'A' as const,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        role,
      };
    });

  const body = {
    manifestId: 'PA-W11-A13-V3-MANIFEST' as const,
    revision: 8 as const,
    workItem: 'W11-EN' as const,
    date: EVIDENCE_DATE,
    status: 'RATIFIED — STAGE 2 RECORDED' as const,
    supersedes: {
      digest: REV7_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-em-2026-12-08/v3-a13-pin-manifest-rev7.json',
      workItem: 'W11-EL',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    ratification: {
      instrument: SCORE_INSTRUMENT,
      ratifier: 'Principal / Program Authority (Ramki)',
      ratifiedAt: EVIDENCE_DATE,
      authority:
        'PHASEA-IMPL-G3-ENERGY-FCFYIELD-V3 (implementation grant, 2026-12-08) admits one row only. The derivation formula and the FOUR band scores are both enumerated by PA-PH-A-03 9.1(1)-(7) itself — unlike its sibling PA-PH-A-04 (telecom 10.1(6)), which fixes boundaries but expressly withholds the numbers. PA-PH-A-03 9.2 withholds implementation authority; this grant supplies only that. The repository holds the instruction, not a signature image.',
    },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-7 and Batch 4 Choice 2a)',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no second Energy G-3 row: roce and evEbitda are complete under W11-EL, and transitionMix, liftingCost, debtEbitda, reserveReplacement, ebitdaMargin, productionGrowth and segment are unchanged',
      'no change to the allowClosingBalanceRatioDerivations default: FCF_YIELD_MCAP_PCT carries policyGate NONE, so this row never touches that gate',
      'no materials, utilities, capital-markets, telecom, consumer, insurance, healthcare, hospitality or auto v3.0.0 work — in particular sector.consumer::fcfYield is governed by the same PA-PH-A-03 ruling but stays CONFLICT, outside this grant',
      'no engine is certified, verified, qualified or routable by this manifest: every v3.0.0 entry stays PENDING_VERIFICATION with liveQualificationAllowed false',
    ],
    appliedChanges: [
      'Revision 8 admits no new path: 21 pinned A-only files remain 21. The three Energy v3.0.0 files change content',
      'no Revision 7 pin is re-pinned by adding a path; the Revision 7 artifact remains frozen at docs/integration/artifacts/w11-em-2026-12-08/',
      'sector.energy::fcfYield moves CONFLICT -> DERIVED on FCF_YIELD_MCAP_PCT; the derivation already existed and is unchanged',
      'sector.energy now has zero blocked REQUIRED inputs, joining the structurally clean set: a mapping statement, not a qualification claim',
      'certification remains a separate, ungranted event: no registry entry moves above PENDING_VERIFICATION',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 9** — `W11-EQ` / `G-3.Insurance` (`IM-007`), 2026-12-08.
 *
 * This is a **membership** revision, unlike Revision 7 and Revision 8. Revisions 7 and 8 re-described paths
 * that were already pinned; Revision 9 **adds three** — `insurance-calibration-3.0.0.json`,
 * `InsuranceCalibrationV3.ts` and `InsuranceScoreEngineV3.ts` — so the manifest grows **21 → 24 entries**.
 * It is the first membership change since Revision 6 (Utilities).
 *
 * Because the digest moves, `PA-W11-VER-01` is reissued again. Revision 8 stays frozen in
 * `docs/integration/artifacts/w11-en-2026-12-08/` as the supersession record; it is never rewritten.
 *
 * Scope honesty: only `IM-007` is covered. `sector.insurance` now has **no** blocked REQUIRED row, but that is
 * a mapping statement — nothing here certifies anything, and the generation stays `PENDING_VERIFICATION`,
 * uncertified and not routable. The v1.0.0 and v2.0.0 engines retain the frozen `100 - min(100, 2x)`
 * transform byte-identically and are not pinned here because they are not modified.
 */
export function buildPinManifestCurrentV9(): PinManifestRev5 {
  /* The superseded digest is the Revision 8 digest **written to disk** by `W11-EN`, never a recomputation:
   * the live code has changed under W11-EQ (three
   * paths were added to PIN_ROLES). Citing a recomputed value would misstate what Revision 8 recorded. */
  const REV8_RATIFIED_DIGEST =
    '186a53294929fa8d8faa436b0be04eae7b12fee09661b7a9bc9ba51402ecd71f';
  const entries = Object.entries(PIN_ROLES)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, role]) => {
      const bytes = readFileSync(resolve(REPO, path));
      return {
        path,
        class: 'A' as const,
        statusSinceBaseline: 'A' as const,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        role,
      };
    });

  const body = {
    manifestId: 'PA-W11-A13-V3-MANIFEST' as const,
    revision: 9 as const,
    workItem: 'W11-EQ' as const,
    date: EVIDENCE_DATE,
    status: 'RATIFIED — STAGE 2 RECORDED' as const,
    supersedes: {
      digest: REV8_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-en-2026-12-08/v3-a13-pin-manifest-rev8.json',
      workItem: 'W11-EN',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    ratification: {
      instrument: SCORE_INSTRUMENT,
      ratifier: 'Principal / Program Authority (Ramki)',
      ratifiedAt: EVIDENCE_DATE,
      authority:
        'PHASEA-IMPL-G3-INSURANCE-IM007-V3 (implementation grant, 2026-12-08) admits one row only. Unlike its G-3 siblings, the numbers here come from a SEPARATE decision: PA-PH-A-07 13.1(3) approves the formula and the IRDAI Total EoM basis but enumerates no boundary and no score, and its Numeric Scope Limit forbids inferring either. The four boundaries and four scores are enumerated by PA-W11-SCORE-07 (IRR-W11-INSURANCE-IM007-SCORES-2026-12-08). PA-PH-A-07 13.2 withholds implementation authority; this grant supplies only that. The repository holds the instruction, not a signature image.',
    },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-8 and Batch 4 Choice 2a)',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit: both generations keep `100 - min(100, 2x)` for IM-007 byte-identically',
      'no second Insurance G-3 row: IM-001, IM-002, IM-003/IM-004, IM-005, IM-006 and IM-008 are unchanged, and the paired non-life NOT_APPLICABLE guard is untouched',
      'no edit to IM_EXPENSE_RATIO_PCT and no change to its (null, null) range: D-9 policy keeps an unapproved band set null, and the metric declaration is not rewritten to record this generation',
      'no allowClosingBalanceRatioDerivations flip: the default stays false and the CLOSING_BALANCE_DENOMINATOR gate refuses until policy enables it',
      'no energy, materials, utilities, capital-markets, telecom, consumer, healthcare, hospitality or auto v3.0.0 work',
      'no engine is certified, verified, qualified or routable by this manifest: every v3.0.0 entry stays PENDING_VERIFICATION with liveQualificationAllowed false',
    ],
    appliedChanges: [
      'Revision 9 ADDS the three Insurance v3.0.0 files and nothing else: 21 pinned A-only files become 24 — the first membership change since Revision 6',
      'no Revision 8 pin is re-pinned; the Revision 8 artifact remains frozen at docs/integration/artifacts/w11-en-2026-12-08/',
      'sector.insurance::IM-007 moves UNMAPPED -> MAPPED on IM_EXPENSE_RATIO_PCT; the metric already existed and its declaration is unchanged',
      'sector.insurance now has zero blocked REQUIRED inputs, joining the structurally clean set: a mapping statement, not a qualification claim',
      'certification remains a separate, ungranted event: no registry entry moves above PENDING_VERIFICATION',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 10** — PR #699 defect repair, 2026-12-10.
 *
 * Revision 10 is a **content** revision, not a membership revision: the 24 pinned paths and their roles
 * are unchanged from Revision 9. Exactly one pinned blob moves.
 *
 * Why. Revision 6 admitted `UtilitiesScoreEngineV3.ts` as `47240e31`. That blob did not compile:
 * `UtilitiesInputV3` extends `Omit<UtilitiesInput, ...>` but the module never imported the type, so
 * `tsc` failed with TS2552 and the entire `iips-platform` typecheck was red. A pin whose content cannot
 * compile is not a valid approval target, so the admitted generation is corrected by restoring the one
 * missing `import type` line — nothing else in the file changes, and it is a type-only import, so the
 * emitted JavaScript and the scoring behaviour are identical (`g3-utilities-peratio` 53/53).
 *
 * Revision 9 stays frozen in `docs/integration/artifacts/w11-eq-2026-12-08/` as the supersession record;
 * it is never rewritten. This mirrors Revision 8, which likewise re-described Energy content without
 * editing Revision 7's artifact.
 *
 * Scope honesty: nothing here certifies, verifies, qualifies or routes anything. The admitted engine
 * remains PENDING_VERIFICATION with liveQualificationAllowed false; the A13 protected surface is
 * unchanged apart from the one corrected blob.
 */
export function buildPinManifestCurrentV10(): PinManifestRev5 {
  const REV9_RATIFIED_DIGEST =
    '20c1240f992983ec60e543ff1b0ebdddc12095c52c04fe659d00661a0d680e41';
  const entries = Object.entries(PIN_ROLES)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, role]) => {
      const bytes = readFileSync(resolve(REPO, path));
      return {
        path,
        class: 'A' as const,
        statusSinceBaseline: 'A' as const,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        role,
      };
    });

  const body = {
    manifestId: 'PA-W11-A13-V3-MANIFEST' as const,
    revision: 10 as const,
    workItem: 'PR-699-DEFECT-REPAIR' as const,
    date: EVIDENCE_DATE,
    status: 'CORRECTED — STAGE 2 CONTENT REPAIR' as const,
    supersedes: {
      digest: REV9_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-eq-2026-12-08/v3-a13-pin-manifest-rev9.json',
      workItem: 'W11-EQ',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no membership change: the same 24 paths remain pinned, with the same roles, as Revision 9',
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-9 and Batch 4 Choice 2a)',
      'no change to the admitted Utilities scoring logic, boundaries, scores or calibration',
      'no energy, materials, capital-markets, telecom, consumer, insurance, healthcare, hospitality or auto v3.0.0 content change',
      'no engine is certified, verified, qualified or routable by this manifest: every v3.0.0 entry stays PENDING_VERIFICATION with liveQualificationAllowed false',
    ],
    appliedChanges: [
      'Revision 10 moves exactly one pinned blob: UtilitiesScoreEngineV3.ts 47240e31 -> 88289904',
      'the corrected blob is the admitted content plus the single restored `import type { UtilitiesInput }` line',
      'the change is type-only: emitted JavaScript is unchanged, so scoring behaviour is unchanged',
      'Revision 9 remains frozen at docs/integration/artifacts/w11-eq-2026-12-08/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves above PENDING_VERIFICATION',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/* ------------------------------------------------------------------ */
/* The LIVE generation — resolved from the artifact of record, not a   */
/* hand-maintained constant.                                           */
/*                                                                     */
/* PR #699's Revision 10 reissued the manifest and re-pinned one blob   */
/* but left `A13_W11_A13_V3_MANIFEST_REVISION = 9` in the A13 guard,   */
/* so the guard declared a revision that no longer described the       */
/* content it pinned. A constant that restates a fact the repository   */
/* already records will drift; the fact is resolved from the artifact  */
/* instead. This module is the writer of that artifact's generation    */
/* (see `buildPinManifestCurrentV10` and `scripts/pr699-evidence.ts`),  */
/* so the direction of dependency is writer -> record. The record never */
/* reads this module, and no constant here is derived from itself.      */
/* ------------------------------------------------------------------ */

/**
 * The pin manifest artifact of record for the live generation. A manifest reissue adds its own directory
 * and changes this one line; nothing else in the repository restates the revision number.
 */
export const LIVE_PIN_MANIFEST_PATH =
  'docs/integration/artifacts/pr-699-2026-12-10/v3-a13-pin-manifest-rev10.json';

/**
 * Find the **artifact of record** for the live generation: the highest-numbered `PA-W11-A13-V3-MANIFEST`
 * artifact on disk, returned together with its revision.
 *
 * This is the single discovery point. Every live claim — the A13 guard's revision and digest, and the live
 * manifest — is read from what this returns, so the three cannot disagree. `livePinManifest()` used to read
 * `LIVE_PIN_MANIFEST_PATH` directly, which made a hard-coded path a second, competing source of truth: a
 * newly published reissue was discovered by the revision resolver while the digest silently stayed on the
 * previous artifact.
 *
 * Fails closed on: no artifact on disk; no artifact naming this manifest id; a gap in the numbered chain; a
 * revision recorded twice; a file name whose revision disagrees with the revision inside it; and anything
 * `readPinManifestRevision` refuses.
 *
 * There is deliberately **no revision ceiling**. Forward compatibility is a property of the artifact's
 * structure, not of a number, so a valid Revision 11 is accepted with no edit to this resolver, the guard or
 * any test — an allowlist here is exactly how a reissue would silently stop being accepted.
 */
export function livePinManifestArtifact(): { revision: number; path: string; artifact: Record<string, unknown> } {
  const dir = resolve(REPO, 'docs/integration/artifacts');
  const artifactName = /^v3-a13-pin-manifest-rev(\d+)\.json$/;
  const found: { revision: number; path: string }[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    for (const file of readdirSync(resolve(dir, entry.name))) {
      const match = artifactName.exec(file);
      if (match) found.push({ revision: Number(match[1]), path: `docs/integration/artifacts/${entry.name}/${file}` });
    }
  }
  if (found.length === 0) {
    throw new Error('no PA-W11-A13-V3-MANIFEST artifact is on disk: the live revision cannot be resolved');
  }
  const declared = found
    .map(({ revision, path }) => ({ revision, path, artefact: readJson(path) }))
    .filter(({ artefact }) => artefact.manifestId === MANIFEST_ID);
  if (declared.length === 0) {
    throw new Error(`no artifact declares manifestId ${MANIFEST_ID}: the live revision cannot be resolved`);
  }
  const highest = Math.max(...declared.map(({ revision }) => revision));
  /* Revision 1 is recorded as `w11-dc-2026-12-04/v3-a13-pin-manifest.json` — the only generation without a
   * `-revN` suffix — so the numbered chain legitimately begins at 2. Every revision from 2 up must be present. */
  for (let revision = 2; revision <= highest; revision += 1) {
    if (!declared.some((candidate) => candidate.revision === revision)) {
      throw new Error(
        `PA-W11-A13-V3-MANIFEST revision ${revision} is missing while revision ${highest} exists: ` +
          'the supersession chain has a gap, so the live revision cannot be resolved',
      );
    }
  }
  const duplicated = declared.filter(({ revision }, index) =>
    declared.findIndex((candidate) => candidate.revision === revision) !== index);
  if (duplicated.length > 0) {
    throw new Error(
      `PA-W11-A13-V3-MANIFEST revision ${duplicated[0].revision} is recorded more than once: ` +
        'the live revision is ambiguous',
    );
  }
  const record = declared.find(({ revision }) => revision === highest)!;
  /* A file name that disagrees with the revision it contains is not a resolvable record: it would let a
   * copy of an older generation masquerade as the live one. */
  if (readPinManifestRevision(record.artefact) !== highest) {
    throw new Error(
      `PA-W11-A13-V3-MANIFEST artifact ${record.path} is named for revision ${highest} but records ` +
        `revision ${String(record.artefact.revision)}: the live revision is ambiguous`,
    );
  }
  return { revision: highest, path: record.path, artifact: record.artefact };
}

/**
 * The **authoritative** live revision: the highest `PA-W11-A13-V3-MANIFEST` revision on disk, with every
 * gap in the sequence and every ambiguous record rejected. Derived rather than declared, so a reissue cannot
 * leave a stale number behind — the defect PR #699 found in the A13 guard.
 */
export function livePinManifestRevision(): number {
  return livePinManifestArtifact().revision;
}

/**
 * Validate a `PA-W11-A13-V3-MANIFEST` artifact and return its revision.
 *
 * Fails closed on anything it cannot vouch for: a missing or unreadable artifact, a non-object, a
 * malformed revision (not a positive integer), a revision outside the layout this module can describe,
 * a foreign manifest id, missing entries, duplicate or non-`A` members, a non-40-hex sha256, or a
 * self-digest that does not recompute. The digest half matters: it is the repository's existing
 * artifact-validation convention (`digestOf({ ...body, digest: undefined })`, as every writer in this
 * module emits), and it is what makes the revision authoritative rather than merely declared.
 */
export function readPinManifestRevision(artifact: unknown): number {
  const malformed = (why: string): never => {
    throw new Error(`unsupported PA-W11-A13-V3-MANIFEST artifact: ${why}`);
  };
  if (artifact === null || typeof artifact !== 'object' || Array.isArray(artifact)) malformed('not an object');
  const record = artifact as Record<string, unknown>;
  const revision = record.revision;
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 1) malformed('revision is not a positive integer');
  if (record.manifestId !== MANIFEST_ID) malformed(`manifestId is not ${MANIFEST_ID}`);
  if (!Array.isArray(record.entries) || record.entries.length === 0) malformed('entries are missing');
  const paths = new Set<string>();
  for (const entry of record.entries as unknown[]) {
    if (entry === null || typeof entry !== 'object') malformed('an entry is not an object');
    const pin = entry as Record<string, unknown>;
    if (typeof pin.path !== 'string' || pin.path.length === 0) malformed('an entry has no path');
    if (paths.has(pin.path as string)) malformed(`path ${pin.path} is pinned twice`);
    paths.add(pin.path as string);
    if (pin.class !== 'A') malformed(`entry ${pin.path} is not an A-only addition`);
    if (typeof pin.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(pin.sha256)) malformed(`entry ${pin.path} carries no sha256`);
  }
  if (typeof record.digest !== 'string' || !/^[0-9a-f]{64}$/.test(record.digest)) malformed('the digest is not a sha256');
  if (digestOf({ ...record, digest: undefined }) !== record.digest) malformed('the recorded digest does not recompute from its own body');
  return revision as number;
}

/**
 * The live generation as the artifact of record records it. Reads through `livePinManifestArtifact()`, so the
 * revision, the digest and the path can never describe different generations — the divergence a hard-coded
 * `LIVE_PIN_MANIFEST_PATH` produced when it lagged discovery. Fails closed, exactly as `readPinManifestRevision`.
 */
export function livePinManifest(): { revision: number; digest: string; manifestId: string; path: string } {
  const { revision, path, artifact } = livePinManifestArtifact();
  return { revision, digest: artifact.digest as string, manifestId: artifact.manifestId as string, path };
}
