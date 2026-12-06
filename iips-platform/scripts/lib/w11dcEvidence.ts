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
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

import { HospitalityScoreEngine } from '../../src/sector-engines/hospitality/scoring/HospitalityScoreEngine';
import { HospitalityScoreEngineV3 } from '../../src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3';
import { ConsumerScoreEngine } from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngine';
import { ConsumerScoreEngineV3 } from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import { HealthcareScoreEngine } from '../../src/sector-engines/healthcare/scoring/HealthcareScoreEngine';
import { HealthcareScoreEngineV3 } from '../../src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3';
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
export const PURSUANT = 'W11-DC (owner-approved Q1–Q9; certification readiness only)';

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
  { metricId: 'CM-003-leverage', field: 'peRatio', pillar: 'valuation', direction: 'LOWER_BETTER', sweep: [0, 60] },
  { metricId: 'CM-002-revenue-growth', field: 'fcfYield', pillar: 'capitalEfficiency', direction: 'HIGHER_BETTER', sweep: [-10, 40] },
];

/**
 * Healthcare `v3.0.0` has **no calibration artifact**: the bands are the frozen `v1.0.0` constants inlined
 * in `HealthcareScoreEngineV3.ts:49-53`. The thresholds below are transcribed from that source and the
 * discovery check verifies the engine against them — the transcription is a claim under test, not a copy
 * of the engine's logic.
 */
const HEALTHCARE_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'HC-001-utilization', field: 'HC-001', pillar: 'utilization', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'HC-004-profitability', field: 'HC-004', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [0, 50] },
  { metricId: 'HC-007-efficiency', field: 'HC-007', pillar: 'efficiency', direction: 'LOWER_BETTER', sweep: [0, 120] },
  { metricId: 'HC-012-revenue-quality', field: 'HC-012', pillar: 'revenue-quality', direction: 'HIGHER_BETTER', sweep: [0, 100] },
];

const HEALTHCARE_DECLARED_THRESHOLDS: Readonly<Record<string, readonly number[]>> = Object.freeze({
  'HC-001-utilization': [60, 70, 80],
  'HC-004-profitability': [10, 15, 25],
  'HC-007-efficiency': [30, 40, 50],
  'HC-012-revenue-quality': [50, 70],
});

/** `HealthcareScoreEngine.ts:38-41` — the frozen weights, transcribed for the renormalisation check. */
const HEALTHCARE_WEIGHTS: Readonly<Record<string, number>> = Object.freeze({
  utilization: 0.25,
  'revenue-quality': 0.2,
  profitability: 0.2,
  'clinical-quality': 0.2,
  efficiency: 0.15,
});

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
  return [...values].sort((a, b) => a - b);
}

function scoresOf(bands: readonly BandTuple[]): number[] {
  return [...new Set(bands.map((band) => band[band.length - 1] as number))].sort((a, b) => a - b);
}

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(resolve(REPO, path), 'utf8')) as Record<string, unknown>;
}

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
  ];

  return {
    engineId: 'sector.hospitality',
    engineClass: 'HospitalityScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json',
    calibrationVersion: calibration.version,
    governance: calibration.governance as unknown as Record<string, unknown>,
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
  ];

  return {
    engineId: 'sector.consumer',
    engineClass: 'ConsumerScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json',
    calibrationVersion: calibration.version,
    governance: calibration.governance as unknown as Record<string, unknown>,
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
  const engine = new HealthcareScoreEngineV3();
  const v1 = new HealthcareScoreEngine();

  const declared = (metricId: string): { thresholds: number[]; scores: number[] } | null => {
    const thresholds = HEALTHCARE_DECLARED_THRESHOLDS[metricId];
    if (thresholds === undefined) return null;
    // Scores are the four (or three) frozen v1.0.0 outputs of that band function, transcribed from
    // `HealthcareScoreEngine.ts:31-37`: occupancy 90/75/60/35, EBITDA 90/75/60/40, receivables 90/75/60/35,
    // revenue quality 90/70/40.
    const scoreTable: Record<string, number[]> = {
      'HC-001-utilization': [35, 60, 75, 90],
      'HC-004-profitability': [40, 60, 75, 90],
      'HC-007-efficiency': [35, 60, 75, 90],
      'HC-012-revenue-quality': [40, 70, 90],
    };
    return { thresholds: [...thresholds], scores: scoreTable[metricId] };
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
    { profile: 'BASE_WEIGHTS', sum: round(Object.values(HEALTHCARE_WEIGHTS).reduce((sum, w) => sum + w, 0), 6) },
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
    const applicable = Object.entries(HEALTHCARE_WEIGHTS).filter(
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
    const applicable = Object.entries(HEALTHCARE_WEIGHTS).filter(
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

  const criteria: Criterion[] = [
    criterion(
      'AC-01',
      'Engine contract',
      inRange([base.composite, ...Object.values(base.pillars)], 0, 100) ? 'PASS' : 'FAIL',
      `base composite ${base.composite}; pillars ${JSON.stringify(base.pillars)}`,
    ),
    criterion(
      'AC-02',
      'Band agreement (engine switches at the frozen v1.0.0 thresholds)',
      families.every((family) => family.agreement) ? 'PASS' : 'FAIL',
      families
        .map((family) => `${family.metricId}: declared [${family.declaredThresholds}] discovered [${family.discoveredThresholds}]`)
        .join(' · '),
    ),
    criterion(
      'AC-03',
      'Band reachability (every frozen band is emitted, none is dead)',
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
      'Determinism',
      stableStringify(score(HEALTHCARE_BASE)) === stableStringify(base) ? 'PASS' : 'FAIL',
      'no calibration object exists to freeze; determinism is asserted on the engine alone',
    ),
    criterion(
      'AC-08',
      'Governance posture declared in a calibration artifact',
      'OPEN',
      'there is no healthcare-calibration-3.0.0.json: the bands are the frozen v1.0.0 constants inlined in the engine, so no artifact declares PENDING_VERIFICATION / liveQualificationAllowed=false / certified=false. Either an additive calibration is published or the inlining is ratified explicitly — see the W11-DC readiness report, requirement HC-R3.',
    ),
    criterion(
      'AC-09',
      'Weight table sums to 1',
      Math.abs(weightProfiles[0].sum - 1) <= 1e-9 ? 'PASS' : 'FAIL',
      `BASE_WEIGHTS=${weightProfiles[0].sum}`,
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
  ];

  return {
    engineId: 'sector.healthcare',
    engineClass: 'HealthcareScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3.ts',
    calibrationFile: null,
    calibrationVersion: null,
    governance: null,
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

  const body = {
    workItem: 'W11-DC' as const,
    date: EVIDENCE_DATE,
    pursuantTo: PURSUANT,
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
        calibration: 'absent',
        issue: 'no healthcare-calibration-3.0.0.json: bands are inlined frozen v1.0.0 constants',
        status: 'OPEN requirement HC-R3 (additive calibration or ratified inlining determination)',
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
      families: engines.reduce((sum, engine) => sum + engine.families.length, 0),
      notApplicablePaths: engines.reduce((sum, engine) => sum + engine.notApplicablePaths.length, 0),
    },
  };

  return { ...body, digest: digestOf(body) } as AcceptanceEvidence;
}

/* ------------------------------------------------------------------ */
/* A13 pin manifest (proposal)                                         */
/* ------------------------------------------------------------------ */

export interface PinEntry {
  readonly path: string;
  readonly class: 'A';
  readonly bytes: number;
  readonly sha256: string;
  readonly role: string;
}

const PIN_ROLES: Readonly<Record<string, string>> = Object.freeze({
  'iips-platform/src/sector-engines/healthcare/scoring/HealthcareScoreEngineV3.ts':
    'PA 008 single read of HC-007, PA 009 scoped HC-012, NOT_APPLICABLE renormalisation',
  'iips-platform/src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3.ts':
    'PA 014 undoubled EBITDA margin (HM-011), PA 017 return-scale ROIC (HM-012)',
  'iips-platform/src/sector-engines/hospitality/calibration/HospitalityCalibrationV3.ts':
    'typed loader for the additive 3.0.0 profile',
  'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json':
    'HM-011 / HM-012 band families; PENDING_VERIFICATION, liveQualificationAllowed false',
  'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts':
    'PA 034 return-scale ROIC (CM-005); PA 029/031 inputs read through the existing families',
  'iips-platform/src/sector-engines/consumer/calibration/ConsumerCalibrationV3.ts':
    'typed loader for the additive 3.0.0 profile',
  'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json':
    'CM-005-roic band family; PENDING_VERIFICATION, liveQualificationAllowed false',
});

export interface PinProposal {
  readonly manifestId: 'PA-W11-A13-V3-MANIFEST';
  readonly revision: 1;
  readonly workItem: 'W11-DC';
  readonly date: string;
  readonly status: 'PROPOSED / AWAITING OWNER RATIFICATION';
  readonly baseline: '5ca181c7564a063a01265efdfdc5996563888d49';
  readonly introducedBy: '627b84f';
  readonly stage: { readonly stage1Proposed: true; readonly stage2Approved: false };
  readonly barrels: 0;
  readonly entries: readonly PinEntry[];
  readonly notProposed: readonly string[];
  readonly ratificationChanges: readonly string[];
  readonly digest: string;
}

export function buildPinProposal(): PinProposal {
  const entries = Object.entries(PIN_ROLES)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, role]) => {
      const bytes = readFileSync(resolve(REPO, path));
      return {
        path,
        class: 'A' as const,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        role,
      };
    });

  const body = {
    manifestId: 'PA-W11-A13-V3-MANIFEST' as const,
    revision: 1 as const,
    workItem: 'W11-DC' as const,
    date: EVIDENCE_DATE,
    status: 'PROPOSED / AWAITING OWNER RATIFICATION' as const,
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: false as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (Choice matching Batch 4 Option 2a: zero barrels)',
      'no v1.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no integration-registry edit: no EngineRegistryEntryV3 and no CERTIFIED_ENGINES_V3 until certification',
      'no healthcare calibration JSON: the engine inlines the frozen v1.0.0 constants (requirement HC-R3)',
      'no telecom, energy, utilities (non-Batch-4) or materials v3.0.0 work',
    ],
    ratificationChanges: [
      'rename the test-local allowance A13_W11_DB_V3_ADDITIONS_PINS to the ratified manifest PA-W11-A13-V3-MANIFEST (blob-for-blob identical)',
      'record the Stage-2 approvedBlob for each of the seven paths once the owner signs, in the same two-stage pattern as Batch 4 Choice 3a',
      'add the gate identifier to the A13 policy assertion so a later edit to the v3.0.0 surface fails CI rather than passing silently',
    ],
  };

  return { ...body, digest: digestOf(body) } as PinProposal;
}
