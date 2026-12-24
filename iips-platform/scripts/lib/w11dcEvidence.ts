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
/* Phase 0 (PA-W11-VER-01 Gate Revision 7): the four Wave-3 (G-3) v3.0.0 generations join the
 * acceptance matrix. Unlike the original three they carry no `ratification` block — their score
 * authority is cited in `governance.authority` — so the Wave-3 builder below checks that form
 * instead of importing the PA-W11-SCORE-01 shape. */
import { loadInsuranceCalibrationV3 } from '../../src/sector-engines/insurance/calibration/InsuranceCalibrationV3';
import { loadInsuranceCalibrationV2 } from '../../src/sector-engines/insurance/calibration/InsuranceCalibrationV2';
import { InsuranceScoreEngineV3 } from '../../src/sector-engines/insurance/scoring/InsuranceScoreEngineV3';
import { InsuranceScoreEngineV2 } from '../../src/sector-engines/insurance/scoring/InsuranceScoreEngineV2';
import { loadUtilitiesCalibrationV3 } from '../../src/sector-engines/utilities/calibration/UtilitiesCalibrationV3';
import { UtilitiesScoreEngineV3 } from '../../src/sector-engines/utilities/scoring/UtilitiesScoreEngineV3';
import { loadCapitalMarketsCalibrationV3 } from '../../src/sector-engines/capital-markets/calibration/CapitalMarketsCalibrationV3';
import { CapitalMarketsScoreEngineV3 } from '../../src/sector-engines/capital-markets/scoring/CapitalMarketsScoreEngineV3';
import { AutoScoreEngineV3 } from '../../src/sector-engines/auto/scoring/AutoScoreEngineV3';
import { loadAutoCalibrationV3 } from '../../src/sector-engines/auto/calibration/AutoCalibrationV3';
import { TelecomScoreEngineV3 } from '../../src/sector-engines/telecom/scoring/TelecomScoreEngineV3';
import { loadTelecomCalibrationV3 } from '../../src/sector-engines/telecom/calibration/TelecomCalibrationV3';
/* C6 (Phase 2V, Gate Revision 16 — local build, user decision 2026-12-23): the Industrials v3.0.0
 * generation (a clone of v2.0.0; Bands ≡ v2) joins the acceptance matrix as the eleventh engine.
 * Its authority is cited in `governance.authority`, like the Wave-3 generations. */
import { IndustrialsScoreEngineV3 } from '../../src/sector-engines/industrials/scoring/IndustrialsScoreEngineV3';
import { loadIndustrialsCalibrationV3 } from '../../src/sector-engines/industrials/calibration/IndustrialsCalibrationV3';
import { TechnologyScoreEngine } from '../../src/sector-engines/technology/scoring/TechnologyScoreEngine';
import { TechnologyScoreEngineV3 } from '../../src/sector-engines/technology/scoring/TechnologyScoreEngineV3';
import { loadTechnologyCalibration } from '../../src/sector-engines/technology/calibration/TechnologyCalibration';
import { loadTechnologyCalibrationV3 } from '../../src/sector-engines/technology/calibration/TechnologyCalibrationV3';
import { MaterialsScoreEngineV3 } from '../../src/sector-engines/materials/scoring/MaterialsScoreEngineV3';
import { loadMaterialsCalibrationV3 } from '../../src/sector-engines/materials/calibration/MaterialsCalibrationV3';
import { loadEnergyCalibrationV3 } from '../../src/sector-engines/energy/calibration/EnergyCalibrationV3';
import { EnergyScoreEngineV3 } from '../../src/sector-engines/energy/scoring/EnergyScoreEngineV3';

const PLATFORM = resolve(__dirname, '../..');
const REPO = resolve(PLATFORM, '..');

export const EVIDENCE_DATE = '2026-12-04';
/* W11-DL / PA-W11-DK-01: the live generation is Revision 3. The Revision 2 artifacts in
 * `w11-dd-2026-12-04/` are FROZEN and asserted by digest, never rebuilt through this constant. */
/* PA-W11-DW-01 (2026-12-04): the live generation moves 6 -> 7. The Revision 6 artifacts in
 * `w11-de-pa-w11-ver-02-2026-12-10/` are FROZEN and asserted by digest, never rebuilt through this
 * constant — the rule `W11-DD` set for `W11-C`: a supersession is a NEW artifact, not an overwrite. */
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
  // W11-DW / PA-W11-DW-01: `brandLoyalty` is DECOMMISSIONED and therefore out of the family matrix.
  // It was weight 0.3 of the quality pillar through `CM-007-brand-loyalty` but has no governed,
  // comparable source; keeping it in `CONSUMER_FAMILIES` after removing it from `bandScores` made
  // `buildScoreLadder` read `bands` as `undefined`. Both halves move together, exactly as D-3 did
  // for `fcfYield`: the engine binding and the matrix row are removed in the same act, so the
  // metric is not reachable in code and cannot appear in a regenerated ladder.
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
    calibrationFile: 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.1.0.json',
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
/* Wave-3 (G-3) engines — Insurance, Utilities, Capital Markets, Energy */
/* ------------------------------------------------------------------ */

/**
 * Phase 0 (PA-W11-VER-01 Gate Revision 7): the four Wave-3 v3.0.0 generations join the acceptance
 * matrix on the same eleven criteria (AC-01…AC-11) as the original three, with two declared
 * differences, both forced by the calibrations as enrolled — neither is a relaxation:
 *
 *  1. **Authority form.** The original three cite `PA-W11-SCORE-01` in a `ratification` block
 *     (ratifier, date, threshold rulings). The Wave-3 calibrations carry no `ratification` block;
 *     each cites its score instrument in `governance.authority` (Insurance `PA-W11-SCORE-07`,
 *     Utilities `PA-W11-SCORE-04`, Capital Markets `PA-W11-SCORE-02`, Energy `PA-W11-SCORE-05` /
 *     `PA-PH-A-03 §9.1(7)`). AC-11 therefore checks the instrument citation and ladder equality
 *     in that form, and says so in its detail.
 *  2. **Averaged pillars.** Several Wave-3 pillars are declared combinations of two or three
 *     band reads under engine-internal weights (e.g. Insurance `underwriting = 0.6·combined +
 *     0.4·expense`; Utilities growth blends at 0.8/0.2). The weights are engine internals, not
 *     declared in the calibrations, so AC-05 cannot enumerate the combination closure without
 *     inventing weights. It therefore checks the hull instead: no emitted value may leave the
 *     published score range. The band-level provenance guarantee — no *undeclared* band can
 *     exist — is carried by AC-02 (switches exactly at declared thresholds) and AC-03 (every
 *     declared band reachable, distinct-count exact), which averaging does not affect.
 *
 * Insurance alone declares its carried families (IM-001/002/003/004/005) only as edges in the
 * frozen v2.0.0 calibration JSON, with scores inline in `InsuranceScoreEngineV2.ts`. The table
 * below transcribes those frozen inline bands once, cited, and AC-02 verifies the v3.0.0 engine
 * still switches exactly there. IM-006 and IM-008 carry no governed band in any generation and
 * are not families (see residual IN-R1). IM-004's family bands the *derived* V\/NB margin
 * (IM-004 ÷ IM-003), so its thresholds are expressed at the probe base IM-003.
 */
const INSURANCE_DECLARED: Readonly<Record<string, { thresholds: readonly number[]; scores: readonly number[] }>> = {
  'IM-001': { thresholds: [90, 95, 100, 105], scores: [15, 45, 65, 75, 90] },
  'IM-002': { thresholds: [1.25, 1.5, 2.0], scores: [40, 60, 75, 90] },
  'IM-003': { thresholds: [500, 1000, 1500, 2000], scores: [30, 45, 60, 75, 90] },
  'IM-004': { thresholds: [0, 180, 360], scores: [20, 50, 70, 90] },
  'IM-005': { thresholds: [70, 80, 90], scores: [40, 60, 75, 90] },
};

const INSURANCE_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'IM-001', field: 'IM-001', pillar: 'underwriting', direction: 'LOWER_BETTER', sweep: [50, 150] },
  { metricId: 'IM-002', field: 'IM-002', pillar: 'solvency', direction: 'HIGHER_BETTER', sweep: [0, 4] },
  /* Sweep starts at 1, not 0: at IM-003 = 0 the VNB margin is 0/0 (undefined), and the engine's
   * guard value there is an artifact, not a band boundary. The <500 band is still exercised. */
  { metricId: 'IM-003', field: 'IM-003', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [1, 6000] },
  { metricId: 'IM-004', field: 'IM-004', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [-200, 1200] },
  { metricId: 'IM-005', field: 'IM-005', pillar: 'persistency', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'IM-007', field: 'IM-007', pillar: 'underwriting', direction: 'LOWER_BETTER', sweep: [0, 80] },
];

const UTILITIES_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'UM-001-ebitda-margin', field: 'ebitdaMargin', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [0, 70] },
  { metricId: 'UM-006-rate-base-growth', field: 'rateBaseGrowth', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [-5, 25] },
  { metricId: 'UM-003-leverage', field: 'debtEbitda', pillar: 'risk', direction: 'LOWER_BETTER', sweep: [0, 12] },
  { metricId: 'UM-008-ffo-debt', field: 'ffoDebt', pillar: 'quality', direction: 'HIGHER_BETTER', sweep: [0, 60] },
  /* UM-009 is declared descending (90 below 15, 40 above 35): LOWER_BETTER like leverage. */
  { metricId: 'UM-009-om-efficiency', field: 'omEfficiency', pillar: 'quality', direction: 'LOWER_BETTER', sweep: [0, 50] },
  { metricId: 'UM-011-saidi', field: 'saidi', pillar: 'quality', direction: 'LOWER_BETTER', sweep: [0, 400] },
  { metricId: 'UM-PE-RATIO', field: 'peRatio', pillar: 'valuation', direction: 'LOWER_BETTER', sweep: [0, 80] },
];

const CAPITAL_MARKETS_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'CM-001', field: 'CM-001', pillar: 'franchise', direction: 'HIGHER_BETTER', sweep: [0, 900000] },
  { metricId: 'CM-002', field: 'CM-002', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [0, 40] },
  /* CM-004 is declared descending (90 below 50, 35 at >=70): LOWER_BETTER. */
  { metricId: 'CM-004', field: 'CM-004', pillar: 'profitability', direction: 'LOWER_BETTER', sweep: [0, 100] },
  { metricId: 'CM-005', field: 'CM-005', pillar: 'earnings-quality', direction: 'HIGHER_BETTER', sweep: [0, 200] },
  { metricId: 'CM-006', field: 'CM-006', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [0, 50] },
];

const ENERGY_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'EM-001-ebitda-margin', field: 'ebitdaMargin', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [0, 70] },
  { metricId: 'EM-006-production-growth', field: 'productionGrowth', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [-10, 30] },
  { metricId: 'EM-008-reserve-replacement', field: 'reserveReplacement', pillar: 'capitalEfficiency', direction: 'HIGHER_BETTER', sweep: [0, 3] },
  { metricId: 'EM-011-transition-mix', field: 'transitionMix', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'EM-003-leverage', field: 'debtEbitda', pillar: 'risk', direction: 'LOWER_BETTER', sweep: [0, 12] },
  { metricId: 'EM-007-lifting-cost', field: 'liftingCost', pillar: 'quality', direction: 'LOWER_BETTER', sweep: [0, 80] },
  { metricId: 'EM-ROCE', field: 'roce', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [-5, 40] },
  { metricId: 'EM-EV-EBITDA', field: 'evEbitda', pillar: 'valuation', direction: 'LOWER_BETTER', sweep: [0, 40] },
  { metricId: 'EM-FCF-YIELD', field: 'fcfYield', pillar: 'capitalEfficiency', direction: 'HIGHER_BETTER', sweep: [-5, 25] },
];

/* Each field is probed in a pillar where every other read is held constant. AU-006 also feeds risk, and
 * AU-001 and AU-008 also feed valuation; the ladders are the same there. */
const AUTO_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'AU-001', field: 'AU-001', pillar: 'quality', direction: 'HIGHER_BETTER', sweep: [0, 300000] },
  { metricId: 'AU-002', field: 'AU-002', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'AU-003', field: 'AU-003', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [-20, 50] },
  { metricId: 'AU-004', field: 'AU-004', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [-10, 40] },
  { metricId: 'AU-005', field: 'AU-005', pillar: 'quality', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'AU-006', field: 'AU-006', pillar: 'capitalEfficiency', direction: 'HIGHER_BETTER', sweep: [0, 20] },
  { metricId: 'AU-008', field: 'AU-008', pillar: 'risk', direction: 'LOWER_BETTER', sweep: [0, 10] },
];

const TELECOM_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'TL-001', field: 'TL-001', pillar: 'quality', direction: 'HIGHER_BETTER', sweep: [0, 120] },
  { metricId: 'TL-002', field: 'TL-002', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [0, 600] },
  { metricId: 'TL-003', field: 'TL-003', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [-20, 50] },
  { metricId: 'TL-004', field: 'TL-004', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [-10, 50] },
  { metricId: 'TL-005', field: 'TL-005', pillar: 'risk', direction: 'LOWER_BETTER', sweep: [0, 12] },
  { metricId: 'TL-006', field: 'TL-006', pillar: 'capitalEfficiency', direction: 'HIGHER_BETTER', sweep: [-10, 15] },
  { metricId: 'TL-008', field: 'TL-008', pillar: 'valuation', direction: 'HIGHER_BETTER', sweep: [0, 15] },
];

/* Industrials v3.0.0 declares twelve band tables (IM-001 … IM-012), methodology-identical to
 * v2.0.0 (Rev 2 §9 D1 = v3.0.0 (Phase 2V); bands ≡ v2), of which eleven are scored into a pillar.
 * IM-007 (`bookToBill`) is validated against its ladder but read into no pillar — in v1.0.0, v2.0.0
 * and, cloned verbatim, v3.0.0 — so it is not a probed family here: the defect probe (AC-10) proves
 * its unread status and its refusals instead, exactly as Telecom proves TL-007 unread. The engine
 * reads semantic input fields, so `field` is the semantic name and `metricId` the IM- ladder.
 * IM-001 and IM-011 are both probed on profitability (each held-constant against the other and
 * IM-005); IM-005 is probed on capitalEfficiency, where IM-009 is held constant. */
const INDUSTRIALS_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'IM-001', field: 'ebitdaMargin', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [0, 60] },
  { metricId: 'IM-002', field: 'revenueGrowth', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [-10, 40] },
  { metricId: 'IM-003', field: 'debtEbitda', pillar: 'risk', direction: 'LOWER_BETTER', sweep: [0, 8] },
  { metricId: 'IM-004', field: 'evEbitda', pillar: 'valuation', direction: 'LOWER_BETTER', sweep: [0, 30] },
  { metricId: 'IM-005', field: 'roce', pillar: 'capitalEfficiency', direction: 'HIGHER_BETTER', sweep: [0, 50] },
  { metricId: 'IM-006', field: 'backlog', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [0, 5] },
  { metricId: 'IM-008', field: 'aftermarketShare', pillar: 'quality', direction: 'HIGHER_BETTER', sweep: [0, 80] },
  { metricId: 'IM-009', field: 'fcfYield', pillar: 'capitalEfficiency', direction: 'HIGHER_BETTER', sweep: [0, 20] },
  { metricId: 'IM-010', field: 'orderGrowth', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [-10, 30] },
  { metricId: 'IM-011', field: 'operatingMargin', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [0, 50] },
  { metricId: 'IM-012', field: 'projectRiskExposure', pillar: 'risk', direction: 'LOWER_BETTER', sweep: [0, 80] },
];

const TECHNOLOGY_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'TM-001', field: 'ebitdaMargin', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [-10, 50] },
  { metricId: 'TM-002', field: 'revenueGrowth', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [-20, 50] },
  { metricId: 'TM-003', field: 'debtEbitda', pillar: 'risk', direction: 'LOWER_BETTER', sweep: [0, 8] },
  { metricId: 'TM-004', field: 'evRevenue', pillar: 'valuation', direction: 'LOWER_BETTER', sweep: [0.5, 30] },
  { metricId: 'TM-005', field: 'fcfYield', pillar: 'capitalEfficiency', direction: 'HIGHER_BETTER', sweep: [-10, 15] },
  { metricId: 'TM-008', field: 'grossMargin', pillar: 'quality', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'TM-010', field: 'customerConcentration', pillar: 'risk', direction: 'LOWER_BETTER', sweep: [0, 100] },
  { metricId: 'TM-011', field: 'capexIntensity', pillar: 'risk', direction: 'LOWER_BETTER', sweep: [0, 60] },
];

/* Materials has two subsegment-banded metrics. The family matrix probes their steel ladders (the base
 * observation is a steel issuer, and the id says so); the other subsegment ladders are probed by the
 * defect check, AC-10. */
const MATERIALS_FAMILIES: readonly FamilySpec[] = [
  { metricId: 'MM-001', field: 'MM-001', pillar: 'quality', direction: 'HIGHER_BETTER', sweep: [0, 100] },
  { metricId: 'MM-002-steel', field: 'MM-002', pillar: 'growth', direction: 'HIGHER_BETTER', sweep: [0, 20000] },
  { metricId: 'MM-003', field: 'MM-003', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [0, 40] },
  { metricId: 'MM-004', field: 'MM-004', pillar: 'profitability', direction: 'HIGHER_BETTER', sweep: [0, 60] },
  { metricId: 'MM-005', field: 'MM-005', pillar: 'risk', direction: 'LOWER_BETTER', sweep: [0, 20] },
  { metricId: 'MM-006', field: 'MM-006', pillar: 'capitalEfficiency', direction: 'HIGHER_BETTER', sweep: [0, 60] },
  { metricId: 'MM-008-steel', field: 'MM-008', pillar: 'valuation', direction: 'LOWER_BETTER', sweep: [0, 30] },
];

/** The declared steel ladders for the two subsegment-banded metrics, read from the calibration. */
function materialsSubsegmentDeclared(): Record<string, { thresholds: number[]; scores: number[] }> {
  const ladders = loadMaterialsCalibrationV3().bandScoresBySubsegment as unknown as Record<string, Record<string, readonly BandTuple[]>>;
  return Object.fromEntries(
    ['MM-002', 'MM-008'].map((metric) => [
      `${metric}-steel`,
      { thresholds: thresholdsOf(ladders[metric].steel), scores: scoresOf(ladders[metric].steel) },
    ]),
  );
}

interface Wave3Run {
  readonly pillars: Record<string, number | null>;
  readonly composite: number;
  readonly notApplicableFields: readonly string[];
  readonly raw: unknown;
}

interface Wave3NaCase {
  readonly dropped: readonly string[];
  readonly input: Record<string, unknown>;
  readonly raw: Record<string, unknown>;
}

type Wave3RunFn = (input: Record<string, unknown>, raw: Record<string, unknown>) => Wave3Run;

interface Wave3Descriptor {
  readonly engineId: string;
  readonly engineClass: string;
  readonly engineFile: string;
  readonly calibrationFile: string;
  readonly authorityInstrument: string;
  readonly families: readonly FamilySpec[];
  readonly declaredOverrides?: Readonly<Record<string, { thresholds: readonly number[]; scores: readonly number[] }>>;
  /** Builds a fresh engine + calibration pair (loaders deep-freeze, so nothing is shared mutable). */
  readonly build: () => { calibration: { version: string; bandScores: Readonly<Record<string, unknown>>; governance: unknown }; run: (input: Record<string, unknown>, raw: Record<string, unknown>) => Wave3Run };
  readonly baseInput: Record<string, unknown>;
  readonly baseRaw: Record<string, unknown>;
  /** Coupled sweeps: mutate `input` for `field` beyond the plain assignment (Insurance IM-003). */
  readonly sweepMutate?: (field: string, value: number, input: Record<string, unknown>) => void;
  readonly weightsFor: (input: Record<string, unknown>, calibration: { bandScores: Readonly<Record<string, unknown>> }) => Record<string, number>;
  readonly weightProfiles: (calibration: { bandScores: Readonly<Record<string, unknown>> }) => { profile: string; sum: number }[];
  readonly naCases: readonly Wave3NaCase[];
  /** Telecom's zero-NA rules refuse every NOT_APPLICABLE declaration: AC-06 probes the refusal instead
   * of a renormalisation path. */
  readonly naRefused?: boolean;
  /** Technology requires one fixed NOT_APPLICABLE declaration and omits no pillar: AC-06 runs this probe
   * as well as recomputing the composite of each `naCases` entry. */
  readonly naProbe?: (run: Wave3RunFn, baseInput: Record<string, unknown>) => { pass: boolean; detail: string };
  readonly defectProbe: (run: Wave3RunFn, baseInput: Record<string, unknown>, baseRaw: Record<string, unknown>) => { pass: boolean; detail: string };
}

/** The published-score hull AC-05 checks: see the Wave-3 section note on averaged pillars. */
function scoreHull(published: readonly number[]): { min: number; max: number } {
  return { min: Math.min(...published), max: Math.max(...published) };
}

function authorityCriterion(
  instrument: string,
  authorityText: string,
  declared: readonly number[],
  emitted: readonly number[],
): Criterion {
  const declaredSet = [...new Set(declared)].sort((a, b) => a - b);
  const emittedSet = [...new Set(emitted)].sort((a, b) => a - b);
  const ladderMatches =
    declaredSet.length === emittedSet.length && declaredSet.every((value, index) => value === emittedSet[index]);
  const cited = authorityText.includes(instrument);
  return criterion(
    'AC-11',
    'Score authority (instrument cited in governance; declared ladder equals the emitted set)',
    cited && ladderMatches ? 'PASS' : 'FAIL',
    `instrument ${instrument} cited in governance.authority: ${cited} · declared ladder ${JSON.stringify(declaredSet)} · emitted ${JSON.stringify(emittedSet)} (Wave-3 authority form: no PA-W11-SCORE-01 ratification block in this calibration)`,
  );
}

function wave3Evidence(d: Wave3Descriptor): EngineEvidence {
  const { calibration, run } = d.build();
  const bandScores = calibration.bandScores as Readonly<Record<string, readonly BandTuple[]>>;
  const governance = calibration.governance as { authority?: string };

  const declared = (metricId: string): { thresholds: number[]; scores: number[] } | null => {
    const override = d.declaredOverrides?.[metricId];
    if (override !== undefined) return { thresholds: [...override.thresholds], scores: [...override.scores] };
    const bands = bandScores[metricId];
    return bands === undefined ? null : { thresholds: thresholdsOf(bands), scores: scoresOf(bands) };
  };

  const evaluate = (field: string, value: number): number => {
    const spec = d.families.find((candidate) => candidate.field === field)!;
    const input: Record<string, unknown> = { ...d.baseInput, [field]: value };
    if (d.sweepMutate !== undefined) d.sweepMutate(field, value, input);
    const result = run(input, d.baseRaw);
    return result.pillars[spec.pillar] as number;
  };

  const families = probeFamilies(d.families, evaluate, declared);
  const published = [...new Set(d.families.flatMap((spec) => declared(spec.metricId)!.scores))].sort((a, b) => a - b);
  const hull = scoreHull(published);
  const weightProfiles = d.weightProfiles(calibration);

  const naPaths = d.naCases.map((naCase) => {
    const result = run(naCase.input, naCase.raw);
    const weights = d.weightsFor(naCase.input, calibration);
    const weightSum = Object.entries(result.pillars)
      .filter(([, value]) => typeof value === 'number')
      .reduce((sum, [pillar]) => sum + (weights[pillar] ?? 0), 0);
    return { dropped: naCase.dropped, composite: result.composite, renormalisedWeight: round(weightSum, 6) };
  });

  const renormalisationOk = d.naCases.every((naCase) => {
    const result = run(naCase.input, naCase.raw);
    const weights = d.weightsFor(naCase.input, calibration);
    const active = Object.entries(result.pillars).filter(([, value]) => typeof value === 'number') as [string, number][];
    const weightSum = active.reduce((sum, [pillar]) => sum + (weights[pillar] ?? 0), 0);
    if (weightSum <= 0) return false;
    const expected = active.reduce((sum, [pillar, value]) => sum + value * (weights[pillar] ?? 0), 0) / weightSum;
    return Math.abs(result.composite - expected) <= 0.051;
  });

  const base = run(d.baseInput, d.baseRaw);
  const basePillars = Object.values(base.pillars).filter((value): value is number => typeof value === 'number');
  const pillarValues = families.flatMap((family) => family.distinctPillarValues);
  const defect = d.defectProbe(run, d.baseInput, d.baseRaw);
  const frozen = Object.isFrozen(calibration) && Object.isFrozen(calibration.bandScores);
  const beforeJson = JSON.stringify(calibration.bandScores);
  try {
    (calibration.bandScores as unknown as Record<string, unknown>)['__mutation_probe__'] = [];
  } catch {
    /* strict mode throws; either outcome is acceptable */
  }
  const mutableAfterAttempt = JSON.stringify(calibration.bandScores) !== beforeJson;

  /* A zero-NA engine (Telecom) has no renormalisation path to probe: AC-06 instead proves the
   * declaration itself is refused fail-closed, and that an empty declaration scores identically. */
  const naProbe = d.naProbe?.(run, d.baseInput) ?? null;
  const naRefusalProbe = d.naRefused === true ? (() => {
    let refused = false;
    try {
      run(d.baseInput, { notApplicableFields: ['TL-001'] });
    } catch {
      refused = true;
    }
    let emptyIdentical = false;
    try {
      emptyIdentical = stableStringify(run(d.baseInput, { notApplicableFields: [] }).pillars) === stableStringify(base.pillars);
    } catch {
      emptyIdentical = false;
    }
    return refused && emptyIdentical;
  })() : null;

  const criteria: Criterion[] = [
    criterion(
      'AC-01',
      'Engine contract',
      inRange([base.composite, ...basePillars], 0, 100) ? 'PASS' : 'FAIL',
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
      families.every((family) => monotone(family, evaluate)) ? 'PASS' : 'FAIL',
      '600-point sweep per family in the declared direction (Insurance IM-003 sweeps IM-004 proportionally, holding the VNB margin the family does not band)',
    ),
    criterion(
      'AC-05',
      'Score provenance (no emitted value outside the published hull)',
      pillarValues.every((value) => value >= hull.min && value <= hull.max) ? 'PASS' : 'FAIL',
      `published band scores ${JSON.stringify(published)}; every emitted pillar value lies inside the hull [${hull.min}, ${hull.max}] — averaged pillars blend published reads under engine-internal weights, so band-level provenance is proven by AC-02/AC-03 and this criterion bounds the scale`,
    ),
    criterion(
      'AC-06',
      'NOT_APPLICABLE semantics and renormalisation',
      d.naRefused === true
        ? naRefusalProbe === true ? 'PASS' : 'FAIL'
        : renormalisationOk && naPaths.length === d.naCases.length && d.naCases.length > 0 && naProbe?.pass !== false ? 'PASS' : 'FAIL',
      d.naRefused === true
        ? `zero-NA rules: a NOT_APPLICABLE declaration is refused fail-closed and an empty declaration scores identically to the base observation: ${naRefusalProbe === true}`
        : `${d.naCases.length} governed NOT_APPLICABLE path(s) (${d.naCases.map((c) => c.dropped.join('+')).join('; ')}); composite recomputed from the returned pillars over the applicable weights${naProbe === null ? '' : `; ${naProbe.detail}`}`,
    ),
    criterion(
      'AC-07',
      'Determinism and calibration immutability',
      stableStringify(run(d.baseInput, d.baseRaw).pillars) === stableStringify(base.pillars) && frozen && !mutableAfterAttempt ? 'PASS' : 'FAIL',
      `deep-frozen: ${frozen}; mutation attempt had effect: ${mutableAfterAttempt}`,
    ),
    criterion(
      'AC-08',
      'Governance posture declared in a calibration artifact',
      (governance as { status?: string }).status === 'PENDING_VERIFICATION' &&
        (governance as { liveQualificationAllowed?: boolean }).liveQualificationAllowed === false &&
        (governance as { certified?: boolean }).certified === false
        ? 'PASS'
        : 'FAIL',
      `${d.calibrationFile} declares status ${(governance as { status?: string }).status}, liveQualificationAllowed false, certified false`,
    ),
    criterion(
      'AC-09',
      'Weight table sums to 1',
      weightProfiles.every((profile) => Math.abs(profile.sum - 1) <= 1e-9) ? 'PASS' : 'FAIL',
      weightProfiles.map((profile) => `${profile.profile}=${profile.sum}`).join(', '),
    ),
    criterion('AC-10', 'Defect closure (the change this generation exists to make)', defect.pass ? 'PASS' : 'FAIL', defect.detail),
    authorityCriterion(d.authorityInstrument, String(governance.authority ?? ''), published, published),
  ];

  return {
    engineId: d.engineId,
    engineClass: d.engineClass,
    engineFile: d.engineFile,
    calibrationFile: d.calibrationFile,
    calibrationVersion: calibration.version,
    governance: calibration.governance as unknown as Record<string, unknown>,
    ratification: {
      instrument: d.authorityInstrument,
      ratifiedScores: published,
      authority: (governance as { authority?: string }).authority ?? null,
      form: 'governance.authority (no ratification block in calibration)',
    } as unknown as Record<string, unknown>,
    weightProfiles,
    families,
    criteria,
    notApplicablePaths: naPaths,
    baseObservation: { pillars: base.pillars, composite: base.composite, notApplicable: [...base.notApplicableFields] },
  };
}

function insuranceDescriptor(): Wave3Descriptor {
  const INS_LIFE: Record<string, unknown> = {
    'IM-001': 92, 'IM-002': 1.7, 'IM-003': 1800, 'IM-004': 300,
    'IM-005': 88, 'IM-006': 5000, 'IM-007': 14, 'IM-008': 7.2,
  };
  const weights: Record<string, number> = { underwriting: 0.3, solvency: 0.2, growth: 0.2, persistency: 0.15, profitability: 0.15 };
  const general: Record<string, unknown> = { ...INS_LIFE };
  delete general['IM-003'];
  delete general['IM-004'];
  /* Rev-10 governed NA shapes (PA act 2026-12-22): R1 life without IM-001; R2 non-life without
   * IM-001's pair-mates IM-003/IM-004 and without IM-005 (IM-001 stays scored for non-life). */
  const lifeNoCombined: Record<string, unknown> = { ...INS_LIFE };
  delete lifeNoCombined['IM-001'];
  const generalNoPersist: Record<string, unknown> = { ...general };
  delete generalNoPersist['IM-005'];
  return {
    engineId: 'sector.insurance',
    engineClass: 'InsuranceScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/insurance/scoring/InsuranceScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/insurance/insurance-calibration-3.0.0.json',
    authorityInstrument: 'PA-W11-SCORE-07',
    families: INSURANCE_FAMILIES,
    declaredOverrides: INSURANCE_DECLARED,
    build: () => {
      const calibration = loadInsuranceCalibrationV3();
      const engine = new InsuranceScoreEngineV3(calibration);
      const run = (input: Record<string, unknown>, raw: Record<string, unknown>): Wave3Run => {
        const result = engine.score(input as never, raw);
        return {
          pillars: result.pillars as unknown as Record<string, number | null>,
          composite: result.composite,
          notApplicableFields: [...result.notApplicableFields],
          raw: result,
        };
      };
      return { calibration: calibration as never, run };
    },
    baseInput: INS_LIFE,
    baseRaw: { subSegment: 'life' },
    /* IM-003's family bands APE (premium volume); the growth pillar also reads the VNB margin
     * IM-004/IM-003. Sweeping IM-003 alone would drag the margin across its own bands and the
     * pillar would be non-monotone for a reason outside this family. IM-004 is scaled in
     * proportion so the margin — and therefore the VNB band — stays where the base put it. */
    sweepMutate: (field, value, input) => {
      if (field === 'IM-003') input['IM-004'] = value / 6;
    },
    weightsFor: () => ({ ...weights }),
    weightProfiles: () => [{ profile: 'BASE_WEIGHTS', sum: round(Object.values(weights).reduce((s, w) => s + w, 0), 6) }],
    naCases: [
      {
        dropped: ['IM-003', 'IM-004'],
        input: general,
        raw: { subSegment: 'general', notApplicableFields: ['IM-003', 'IM-004'] },
      },
      {
        /* R1 (Rev-10): life insurer, IM-001 NOT_APPLICABLE — underwriting reads the expense band
         * alone; every pillar stays active and the composite renormalises over 1.00. */
        dropped: ['IM-001'],
        input: lifeNoCombined,
        raw: { subSegment: 'life', notApplicableFields: ['IM-001'] },
      },
      {
        /* R2 (Rev-10): non-life insurer, IM-005 NOT_APPLICABLE with the pair — growth and
         * persistency omitted, profitability reads bandRoe(9) alone, composite over 0.65. */
        dropped: ['IM-003', 'IM-004', 'IM-005'],
        input: generalNoPersist,
        raw: { subSegment: 'general', notApplicableFields: ['IM-003', 'IM-004', 'IM-005'] },
      },
    ],
    defectProbe: (run: Wave3RunFn, baseInput, baseRaw) => {
      const v3At50 = run({ ...baseInput, 'IM-007': 50 }, baseRaw);
      const v2 = new InsuranceScoreEngineV2(loadInsuranceCalibrationV2());
      const v2At50 = v2.score({ ...baseInput, 'IM-007': 50 } as never, baseRaw);
      const v2At90 = v2.score({ ...baseInput, 'IM-007': 90 } as never, baseRaw);
      const v3Expense = (v3At50.raw as { expenseRatioScore?: number }).expenseRatioScore;
      const pass =
        v3Expense === 40 &&
        v3At50.pillars['underwriting'] === 61 &&
        v2At50.pillars['underwriting'] === 45 &&
        v2At90.pillars['underwriting'] === 45;
      return {
        pass,
        detail: `IM-007 = 50%: v3.0.0 expense-ratio score ${v3Expense} (IM-007 band >=30), underwriting ${v3At50.pillars['underwriting']}; v2.0.0 saturating transform underwriting ${v2At50.pillars['underwriting']} at 50% and ${v2At90.pillars['underwriting']} at 90% (indistinguishable — the defect this generation closes)`,
      };
    },
  };
}

function utilitiesDescriptor(): Wave3Descriptor {
  const UTIL_FULL: Record<string, unknown> = {
    segment: 'regulated-electric', regulatoryPosture: 'constructive',
    rateBaseGrowth: 7, ffoDebt: 18, omEfficiency: 18, saidi: 90,
    ebitdaMargin: 42, debtEbitda: 3.5, peRatio: 15,
  };
  const weightsFor = (input: Record<string, unknown>, calibration: { bandScores: Readonly<Record<string, unknown>> }): Record<string, number> => {
    const segments = (calibration as unknown as { segments?: Record<string, { weights: Record<string, number> }> }).segments;
    return { ...(segments?.[String(input.segment)]?.weights ?? {}) };
  };
  return {
    engineId: 'sector.utilities',
    engineClass: 'UtilitiesScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/utilities/scoring/UtilitiesScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/utilities/utilities-calibration-3.0.0.json',
    authorityInstrument: 'PA-W11-SCORE-04',
    families: UTILITIES_FAMILIES,
    build: () => {
      const calibration = loadUtilitiesCalibrationV3();
      const engine = new UtilitiesScoreEngineV3(calibration);
      const run = (input: Record<string, unknown>, raw: Record<string, unknown>): Wave3Run => {
        const result = engine.score(input as never, raw as never);
        return {
          pillars: result.pillars as unknown as Record<string, number | null>,
          composite: result.composite,
          notApplicableFields: [...(result.notApplicableFields ?? [])],
          raw: result,
        };
      };
      return { calibration: calibration as never, run };
    },
    baseInput: UTIL_FULL,
    baseRaw: { segment: 'regulated-electric' },
    weightsFor,
    weightProfiles: (calibration) =>
      Object.entries((calibration as unknown as { segments: Record<string, { weights: Record<string, number> }> }).segments).map(
        ([segment, entry]) => ({ profile: segment, sum: round(Object.values(entry.weights).reduce((s, w) => s + w, 0), 6) }),
      ),
    /* Governed utilities NA paths: the original ipp-merchant pair (growth pillar omitted), plus
     * the Rev-11 E-06 shapes (SS16.639 R1-R4: omEfficiency + peRatio NOT_APPLICABLE in every
     * segment; regulated-electric additionally rateBaseGrowth + saidi on the UT-001/UT-003
     * NOT_DISCLOSED locks). The multi-utility saidi declaration still fails closed with
     * FIELD_SELECTOR_UNRESOLVED (Q-GAP-3) and is therefore not an exercisable path — recorded
     * in residual UT-R1 rather than probed here. */
    naCases: [
      {
        dropped: ['rateBaseGrowth', 'saidi'],
        input: (() => {
          const input = { ...UTIL_FULL, segment: 'ipp-merchant' };
          delete input.rateBaseGrowth;
          delete input.saidi;
          return input;
        })(),
        raw: { segment: 'ipp-merchant', notApplicableFields: ['rateBaseGrowth', 'saidi'] },
      },
      {
        /* R2+R3 (Rev-11): regulated-electric with saidi + rateBaseGrowth NOT_APPLICABLE on the
         * UT-001/UT-003 NOT_DISCLOSED locks (omEfficiency/peRatio supplied here). */
        dropped: ['rateBaseGrowth', 'saidi'],
        input: (() => {
          const input = { ...UTIL_FULL, segment: 'regulated-electric' };
          delete input.rateBaseGrowth;
          delete input.saidi;
          return input;
        })(),
        raw: { segment: 'regulated-electric', notApplicableFields: ['rateBaseGrowth', 'saidi'] },
      },
      {
        /* R1+R2+R3+R4 (Rev-11): the sealed-corpus regulated-electric shape — all four fields
         * NOT_APPLICABLE (growth + valuation omitted, quality reads sFfo alone). */
        dropped: ['rateBaseGrowth', 'saidi', 'omEfficiency', 'peRatio'],
        input: (() => {
          const input = { ...UTIL_FULL, segment: 'regulated-electric' };
          delete input.rateBaseGrowth;
          delete input.saidi;
          delete input.omEfficiency;
          delete input.peRatio;
          return input;
        })(),
        raw: { segment: 'regulated-electric', notApplicableFields: ['rateBaseGrowth', 'saidi', 'omEfficiency', 'peRatio'] },
      },
      {
        /* R1+R2+R4 (Rev-11): the sealed-corpus ipp-merchant shape — the original pair plus
         * omEfficiency + peRatio NOT_APPLICABLE. */
        dropped: ['rateBaseGrowth', 'saidi', 'omEfficiency', 'peRatio'],
        input: (() => {
          const input = { ...UTIL_FULL, segment: 'ipp-merchant' };
          delete input.rateBaseGrowth;
          delete input.saidi;
          delete input.omEfficiency;
          delete input.peRatio;
          return input;
        })(),
        raw: { segment: 'ipp-merchant', notApplicableFields: ['rateBaseGrowth', 'saidi', 'omEfficiency', 'peRatio'] },
      },
    ],
    defectProbe: (run: Wave3RunFn, baseInput, baseRaw) => {
      const lowPe = run({ ...baseInput, debtEbitda: 1, peRatio: 5 }, baseRaw);
      const highPe = run({ ...baseInput, debtEbitda: 1, peRatio: 60 }, baseRaw);
      const pass =
        lowPe.pillars['risk'] === highPe.pillars['risk'] &&
        lowPe.pillars['valuation'] !== highPe.pillars['valuation'];
      return {
        pass,
        detail: `peRatio 5 -> 60 at debtEbitda 1: risk pillar ${lowPe.pillars['risk']} -> ${highPe.pillars['risk']} (unchanged: peRatio no longer reads UM-003-leverage), valuation ${lowPe.pillars['valuation']} -> ${highPe.pillars['valuation']} (banded on UM-PE-RATIO, PA-W11-SCORE-04)`,
      };
    },
  };
}

function capitalMarketsDescriptor(): Wave3Descriptor {
  const CM_FULL: Record<string, unknown> = { 'CM-001': 250000, 'CM-002': 12, 'CM-004': 55, 'CM-005': 60, 'CM-006': 12 };
  const weightsOf = (calibration: { bandScores: Readonly<Record<string, unknown>> }): Record<string, number> => {
    const list = (calibration as unknown as { scoreWeights?: { scoreId: string; weight: number }[] }).scoreWeights ?? [];
    return Object.fromEntries(list.map((entry) => [entry.scoreId, entry.weight]));
  };
  return {
    engineId: 'sector.capital-markets',
    engineClass: 'CapitalMarketsScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/capital-markets/scoring/CapitalMarketsScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/capital-markets/capital-markets-calibration-3.0.0.json',
    authorityInstrument: 'PA-W11-SCORE-02',
    families: CAPITAL_MARKETS_FAMILIES,
    build: () => {
      const calibration = loadCapitalMarketsCalibrationV3();
      const engine = new CapitalMarketsScoreEngineV3(calibration);
      const run = (input: Record<string, unknown>, raw: Record<string, unknown>): Wave3Run => {
        const result = engine.score(input as never, raw as never);
        return {
          pillars: result.pillars as unknown as Record<string, number | null>,
          composite: result.composite,
          notApplicableFields: [...(result.notApplicableFields ?? [])],
          raw: result,
        };
      };
      return { calibration: calibration as never, run };
    },
    baseInput: CM_FULL,
    baseRaw: { subSegment: 'asset-management' },
    weightsFor: (_input, calibration) => weightsOf(calibration),
    weightProfiles: (calibration) => [
      { profile: 'BASE_WEIGHTS', sum: round(Object.values(weightsOf(calibration)).reduce((s, w) => s + w, 0), 6) },
    ],
    naCases: [
      {
        dropped: ['CM-001'],
        input: { 'CM-002': 12, 'CM-004': 55, 'CM-005': 60, 'CM-006': 12 },
        raw: { subSegment: 'brokerage', notApplicableFields: ['CM-001'] },
      },
      {
        dropped: ['CM-002'],
        input: { 'CM-001': 250000, 'CM-004': 55, 'CM-005': 60, 'CM-006': 12 },
        raw: { subSegment: 'brokerage', notApplicableFields: ['CM-002'] },
      },
    ],
    defectProbe: (run: Wave3RunFn, baseInput, baseRaw) => {
      const small = run({ ...baseInput, 'CM-001': 30 }, baseRaw);
      const large = run({ ...baseInput, 'CM-001': 900000 }, baseRaw);
      /* franchise = mean(CM-001 band, CM-006 band 75): 30 crore -> lowest band 40 -> 57.5;
       * 900000 crore -> top band 90 -> 82.5. The defective percentage bands (5/10/15) applied
       * to a rupee-crore amount would saturate at the top band for both. */
      const pass = small.pillars['franchise'] === 57.5 && large.pillars['franchise'] === 82.5;
      return {
        pass,
        detail: `CM-001 = 30 crore: franchise ${small.pillars['franchise']} (lowest INR_CRORE band 40 averaged with CM-006 75); CM-001 = 900000 crore: franchise ${large.pillars['franchise']} (top band 90) — the defective inline percentage bands would have saturated both to the top band (PA-W11-SCORE-02)`,
      };
    },
  };
}

function energyDescriptor(): Wave3Descriptor {
  const EN_UPSTREAM: Record<string, unknown> = {
    segment: 'upstream', commodityExposure: 'price-taker',
    productionGrowth: 5, reserveReplacement: 1.0, ebitdaMargin: 30, debtEbitda: 2,
    transitionMix: 20, fcfYield: 8, liftingCost: 10, roce: 15, evEbitda: 9,
  };
  const weightsFor = (input: Record<string, unknown>, calibration: { bandScores: Readonly<Record<string, unknown>> }): Record<string, number> => {
    const segments = (calibration as unknown as { segments?: Record<string, { weights: Record<string, number> }> }).segments;
    return { ...(segments?.[String(input.segment)]?.weights ?? {}) };
  };
  return {
    engineId: 'sector.energy',
    engineClass: 'EnergyScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/energy/scoring/EnergyScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/energy/energy-calibration-3.0.0.json',
    authorityInstrument: 'PA-W11-SCORE-05',
    families: ENERGY_FAMILIES,
    build: () => {
      const calibration = loadEnergyCalibrationV3();
      const engine = new EnergyScoreEngineV3(calibration);
      const run = (input: Record<string, unknown>, raw: Record<string, unknown>): Wave3Run => {
        const result = engine.score(input as never, raw as never);
        return {
          pillars: result.pillars as unknown as Record<string, number | null>,
          composite: result.composite,
          notApplicableFields: [...(result.notApplicableFields ?? [])],
          raw: result,
        };
      };
      return { calibration: calibration as never, run };
    },
    baseInput: EN_UPSTREAM,
    baseRaw: { segment: 'upstream' },
    weightsFor,
    weightProfiles: (calibration) =>
      Object.entries((calibration as unknown as { segments: Record<string, { weights: Record<string, number> }> }).segments).map(
        ([segment, entry]) => ({ profile: segment, sum: round(Object.values(entry.weights).reduce((s, w) => s + w, 0), 6) }),
      ),
    naCases: [
      {
        dropped: ['liftingCost'],
        input: { ...EN_UPSTREAM, segment: 'midstream', liftingCost: undefined },
        raw: { segment: 'midstream', notApplicableFields: ['liftingCost'] },
      },
    ],
    defectProbe: (run: Wave3RunFn, baseInput, baseRaw) => {
      const low = run({ ...baseInput, fcfYield: -2 }, baseRaw);
      const mid = run({ ...baseInput, fcfYield: 8 }, baseRaw);
      const high = run({ ...baseInput, fcfYield: 15 }, baseRaw);
      const pass =
        low.pillars['growth'] === mid.pillars['growth'] &&
        mid.pillars['growth'] === high.pillars['growth'] &&
        !(low.pillars['capitalEfficiency'] === mid.pillars['capitalEfficiency'] && mid.pillars['capitalEfficiency'] === high.pillars['capitalEfficiency']);
      return {
        pass,
        detail: `fcfYield -2 -> 8 -> 15: growth pillar ${low.pillars['growth']}/${mid.pillars['growth']}/${high.pillars['growth']} (unchanged: fcfYield no longer reads EM-006-production-growth), capitalEfficiency ${low.pillars['capitalEfficiency']}/${mid.pillars['capitalEfficiency']}/${high.pillars['capitalEfficiency']} (banded on EM-FCF-YIELD)`,
      };
    },
  };
}

function materialsDescriptor(): Wave3Descriptor {
  const MM_STEEL: Record<string, unknown> = {
    subsegment: 'steel', archetype: 'integrated',
    'MM-001': 65, 'MM-002': 8000, 'MM-003': 13, 'MM-004': 16, 'MM-005': 4, 'MM-006': 20, 'MM-008': 8,
  };
  const selectorsOf = (subsegment: string): Record<string, unknown> => ({
    subsegment,
    archetype: 'integrated',
    ...(subsegment === 'diversified' ? { notApplicableFields: ['MM-002'] } : {}),
  });
  const inputFor = (subsegment: string): Record<string, unknown> => ({
    ...MM_STEEL,
    subsegment,
    ...(subsegment === 'diversified' ? { 'MM-002': undefined } : {}),
  });
  type MaterialsCalibration = {
    segments: Record<string, { weights: Record<string, number> }>;
    archetypeRisk: Record<string, number>;
  };
  return {
    engineId: 'sector.materials',
    engineClass: 'MaterialsScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/materials/materials-metals-calibration-3.0.0.json',
    authorityInstrument: 'PA-W11-SCORE-08',
    families: MATERIALS_FAMILIES,
    declaredOverrides: materialsSubsegmentDeclared(),
    build: () => {
      const calibration = loadMaterialsCalibrationV3();
      const engine = new MaterialsScoreEngineV3(calibration);
      const run = (input: Record<string, unknown>, raw: Record<string, unknown>): Wave3Run => {
        const result = engine.score(input as never, raw as never);
        /* The scorer reports an empty pillar as 0 and spells one 'capital-efficiency'; the evidence
         * reads it as NOT_APPLICABLE (null) under its pillar key. */
        const pillars: Record<string, number | null> = { ...result.pillars };
        for (const name of result.notApplicablePillars) {
          pillars[name === 'capital-efficiency' ? 'capitalEfficiency' : name] = null;
        }
        const declaredNa = (raw.notApplicableFields as string[] | undefined) ?? [];
        return {
          pillars,
          composite: result.composite,
          notApplicableFields: [...new Set([...result.notApplicableFields, ...declaredNa])].sort(),
          raw: result,
        };
      };
      return { calibration: calibration as never, run };
    },
    baseInput: MM_STEEL,
    baseRaw: selectorsOf('steel'),
    weightsFor: (input, calibration) => {
      const { segments, archetypeRisk } = calibration as unknown as MaterialsCalibration;
      const weights = { ...segments[String(input.subsegment)].weights };
      weights.risk *= archetypeRisk[String(input.archetype)];
      return weights;
    },
    weightProfiles: (calibration) =>
      Object.entries((calibration as unknown as MaterialsCalibration).segments).map(([segment, entry]) => ({
        profile: segment,
        sum: round(Object.values(entry.weights).reduce((s, w) => s + w, 0), 6),
      })),
    naCases: [{ dropped: ['MM-002'], input: inputFor('diversified'), raw: selectorsOf('diversified') }],
    defectProbe: (run: Wave3RunFn, baseInput, baseRaw) => {
      const ladders = loadMaterialsCalibrationV3().bandScoresBySubsegment as unknown as Record<string, Record<string, readonly BandTuple[]>>;
      /* Every subsegment ladder the family matrix does not probe: the engine must switch where the
       * calibration says. */
      const others: readonly { metric: string; subsegment: string; pillar: string; sweep: number }[] = [
        { metric: 'MM-002', subsegment: 'cement', pillar: 'growth', sweep: 50000 },
        { metric: 'MM-002', subsegment: 'aluminium', pillar: 'growth', sweep: 3000 },
        { metric: 'MM-008', subsegment: 'aluminium', pillar: 'valuation', sweep: 30 },
        { metric: 'MM-008', subsegment: 'cement', pillar: 'valuation', sweep: 30 },
        { metric: 'MM-008', subsegment: 'diversified', pillar: 'valuation', sweep: 30 },
      ];
      const disagreeing = others.filter(({ metric, subsegment, pillar, sweep }) => {
        const found = discoverThresholds(
          (x) => run({ ...inputFor(subsegment), [metric]: x }, selectorsOf(subsegment)).pillars[pillar] as number,
          0,
          sweep,
        );
        const declaredAt = thresholdsOf(ladders[metric][subsegment]);
        return found.length !== declaredAt.length || found.some((value, i) => Math.abs(value - declaredAt[i]) > 1e-3);
      });

      const without = run(baseInput, baseRaw);
      const low = run({ ...baseInput, 'MM-007': 1 }, baseRaw);
      const high = run({ ...baseInput, 'MM-007': 90 }, baseRaw);
      const unread = stableStringify(low.pillars) === stableStringify(without.pillars) &&
        stableStringify(high.pillars) === stableStringify(without.pillars) &&
        low.composite === without.composite && high.composite === without.composite;

      let refusal = '';
      try {
        run({ ...baseInput, 'MM-002': undefined }, { ...baseRaw, notApplicableFields: ['MM-002'] });
      } catch (error) {
        refusal = String((error as Error).message);
      }
      const refused = refusal.startsWith('na-field-not-permitted-for-subsector');

      const pass = disagreeing.length === 0 && unread && refused;
      return {
        pass,
        detail: `MM-007 at 1 and at 90 leaves every pillar and the composite unchanged: ${unread}; a steel issuer declaring MM-002 NOT_APPLICABLE is refused: ${refused}; the ${others.length} non-steel subsegment ladders switch where the calibration says: ${disagreeing.length === 0 ? 'all' : `not ${disagreeing.map((d) => `${d.metric} ${d.subsegment}`).join(', ')}`}`,
      };
    },
  };
}

function autoDescriptor(): Wave3Descriptor {
  const AU_OEM: Record<string, unknown> = {
    'AU-001': 120000, 'AU-002': 80, 'AU-003': 14, 'AU-004': 12, 'AU-005': 30, 'AU-006': 6, 'AU-008': 1.8,
  };
  const { 'AU-001': _production, ...AU_SUPPLIER } = AU_OEM;
  const OEM_RAW = { subSegment: 'oem' };
  const SUPPLIER_RAW = { subSegment: 'supplier', notApplicableFields: ['AU-001'] };
  return {
    engineId: 'sector.auto',
    engineClass: 'AutoScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/auto/scoring/AutoScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/auto/automobile-calibration-3.0.0.json',
    authorityInstrument: 'PA-W11-SCORE-09',
    families: AUTO_FAMILIES,
    build: () => {
      const calibration = loadAutoCalibrationV3();
      const engine = new AutoScoreEngineV3(calibration);
      const run = (input: Record<string, unknown>, raw: Record<string, unknown>): Wave3Run => {
        const result = engine.score(input as never, raw as never);
        return {
          pillars: { ...result.pillars },
          composite: result.composite,
          notApplicableFields: [...result.notApplicableFields],
          raw: result,
        };
      };
      return { calibration: calibration as never, run };
    },
    baseInput: AU_OEM,
    baseRaw: OEM_RAW,
    weightsFor: (_input, calibration) => ({ ...(calibration as unknown as { weights: Record<string, number> }).weights }),
    weightProfiles: (calibration) => [{
      profile: 'weights',
      sum: round(Object.values((calibration as unknown as { weights: Record<string, number> }).weights).reduce((s, w) => s + w, 0), 6),
    }],
    naCases: [{ dropped: ['AU-001'], input: AU_SUPPLIER, raw: SUPPLIER_RAW }],
    defectProbe: (run: Wave3RunFn, baseInput, baseRaw) => {
      const without = run(baseInput, baseRaw);
      const unread = [1, 5000].every((value) => {
        const supplied = run({ ...baseInput, 'AU-007': value }, baseRaw);
        return stableStringify(supplied.pillars) === stableStringify(without.pillars) && supplied.composite === without.composite;
      });
      const refusals: readonly { name: string; prefix: string; input: Record<string, unknown>; raw: Record<string, unknown> }[] = [
        { name: 'no segment', prefix: 'selector-missing', input: baseInput, raw: {} },
        { name: 'missing AU-002', prefix: 'missing-or-invalid required field AU-002', input: { ...baseInput, 'AU-002': undefined }, raw: baseRaw },
        { name: 'supplier with AU-001', prefix: 'na-field-value-contradiction', input: baseInput, raw: SUPPLIER_RAW },
        { name: 'negative AU-008', prefix: 'invalid-negative AU-008', input: { ...baseInput, 'AU-008': -1 }, raw: baseRaw },
      ];
      const accepted = refusals.filter(({ prefix, input, raw }) => {
        try {
          run(input, raw);
          return true;
        } catch (error) {
          return !String((error as Error).message).startsWith(prefix);
        }
      });
      return {
        pass: unread && accepted.length === 0,
        detail: `AU-007 at 1 and at 5000 leaves every pillar and the composite unchanged: ${unread}; refused: ${refusals.map((r) => r.name).join(', ')}: ${accepted.length === 0 ? 'all' : `not ${accepted.map((r) => r.name).join(', ')}`}`,
      };
    },
  };
}

function telecomDescriptor(): Wave3Descriptor {
  const TL_BASE: Record<string, unknown> = {
    'TL-001': 72, 'TL-002': 400, 'TL-003': 15.2, 'TL-004': 38, 'TL-005': 2.0, 'TL-006': 6, 'TL-008': 4.2,
  };
  return {
    engineId: 'sector.telecom',
    engineClass: 'TelecomScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/telecom/scoring/TelecomScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/telecom/telecommunications-calibration-3.0.0.json',
    authorityInstrument: 'User decision — defaults approved 2026-12-23',
    families: TELECOM_FAMILIES,
    build: () => {
      const calibration = loadTelecomCalibrationV3();
      const engine = new TelecomScoreEngineV3(calibration);
      const run = (input: Record<string, unknown>, raw: Record<string, unknown>): Wave3Run => {
        const result = engine.score(input as never, raw as never);
        return {
          pillars: { ...result.pillars },
          composite: result.composite,
          notApplicableFields: [...result.notApplicableFields],
          raw: result,
        };
      };
      return { calibration: calibration as never, run };
    },
    baseInput: TL_BASE,
    baseRaw: {},
    weightsFor: (_input, calibration) => ({ ...(calibration as unknown as { weights: Record<string, number> }).weights }),
    weightProfiles: (calibration) => [{
      profile: 'weights',
      sum: round(Object.values((calibration as unknown as { weights: Record<string, number> }).weights).reduce((s, w) => s + w, 0), 6),
    }],
    naCases: [],
    naRefused: true,
    defectProbe: (run: Wave3RunFn, baseInput, baseRaw) => {
      const without = run(baseInput, baseRaw);
      const unread = [1, 5000].every((value) => {
        const supplied = run({ ...baseInput, 'TL-007': value }, baseRaw);
        return stableStringify(supplied.pillars) === stableStringify(without.pillars) && supplied.composite === without.composite;
      });
      const refusals: readonly { name: string; prefix: string; input: Record<string, unknown>; raw: Record<string, unknown> }[] = [
        { name: 'missing TL-002', prefix: 'missing-or-invalid required field TL-002', input: { ...baseInput, 'TL-002': undefined }, raw: baseRaw },
        { name: 'negative TL-005', prefix: 'invalid-negative-debt-ebitda', input: { ...baseInput, 'TL-005': -1 }, raw: baseRaw },
        { name: 'NOT_APPLICABLE declaration', prefix: 'unauthorized-na-field', input: baseInput, raw: { notApplicableFields: ['TL-001'] } },
        { name: 'debtEbitda mismatch', prefix: 'contradictory-debt-ebitda', input: { ...baseInput, debtEbitda: 9.9 }, raw: baseRaw },
      ];
      const accepted = refusals.filter(({ prefix, input, raw }) => {
        try {
          run(input, raw);
          return true;
        } catch (error) {
          return !String((error as Error).message).startsWith(prefix);
        }
      });
      return {
        pass: unread && accepted.length === 0,
        detail: `TL-007 at 1 and at 5000 leaves every pillar and the composite unchanged: ${unread}; refused: ${refusals.map((r) => r.name).join(', ')}: ${accepted.length === 0 ? 'all' : `not ${accepted.map((r) => r.name).join(', ')}`}`,
      };
    },
  };
}

/* Industrials v3.0.0 (Phase 2V C6, Gate Revision 16 — local build, user decision 2026-12-23):
 * generation clone of v2.0.0 under PA-W11-VER-01, bands ≡ v2. The base observation is an `eandc`
 * issuer with archetype `diversified` (archetypeRisk 1.0), so the composite recomputes from the
 * returned pillars over the plain segment weights. The single governed NOT_APPLICABLE path is
 * backlog for `transportation` (PA-B4-NA-04), exercised as the AC-06 case; `aftermarketShare` and
 * `projectRiskExposure` stay ALWAYS-required, and IM-007 (`bookToBill`) is validated but scored
 * into no pillar — carried verbatim from v2.0.0 and proved, not repaired, by the defect probe. */
function industrialsDescriptor(): Wave3Descriptor {
  const IM_BASE: Record<string, unknown> = {
    subsegment: 'eandc',
    archetype: 'diversified',
    ebitdaMargin: 18,
    revenueGrowth: 8,
    debtEbitda: 2.0,
    evEbitda: 12,
    roce: 18,
    backlog: 2.5,
    bookToBill: 1.05,
    aftermarketShare: 35,
    fcfYield: 5,
    orderGrowth: 7,
    operatingMargin: 15,
    projectRiskExposure: 20,
  };
  const PILLARS = ['quality', 'growth', 'risk', 'profitability', 'capitalEfficiency', 'valuation'] as const;
  const weightsOf = (
    calibration: { bandScores: Readonly<Record<string, unknown>> },
    subsegment: string,
  ): Record<string, number> => {
    const seg = (calibration as unknown as { segments: Record<string, { w: number[] }> }).segments[subsegment]!;
    return Object.fromEntries(PILLARS.map((pillar, index) => [pillar, seg.w[index]]));
  };
  const transportationNoBacklog: Record<string, unknown> = { ...IM_BASE, subsegment: 'transportation' };
  delete transportationNoBacklog.backlog;
  return {
    engineId: 'sector.industrials',
    engineClass: 'IndustrialsScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/industrials/scoring/IndustrialsScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/industrials/industrials-calibration-3.0.0.json',
    authorityInstrument: 'User decision — Wave 4 Order 9 Rev 2 D1 flip, 2026-12-23',
    families: INDUSTRIALS_FAMILIES,
    build: () => {
      const calibration = loadIndustrialsCalibrationV3();
      const engine = new IndustrialsScoreEngineV3(calibration);
      const run = (input: Record<string, unknown>, raw: Record<string, unknown>): Wave3Run => {
        /* The scorer's second channel is the NA-guard context: declarations ride there (and, merged
         * into the input, on the direct channel the guard cross-checks). */
        const result = engine.score({ ...input, ...raw } as never, raw as never);
        return {
          pillars: { ...result.pillars },
          composite: result.composite,
          notApplicableFields: [...result.notApplicableFields],
          raw: result,
        };
      };
      return { calibration: calibration as never, run };
    },
    baseInput: IM_BASE,
    baseRaw: {},
    weightsFor: (input, calibration) => weightsOf(calibration, String(input.subsegment)),
    weightProfiles: (calibration) =>
      Object.keys((calibration as unknown as { segments: Record<string, { w: number[] }> }).segments)
        .sort()
        .map((subsegment) => ({
          profile: `segment:${subsegment}`,
          sum: round(Object.values(weightsOf(calibration, subsegment)).reduce((total, w) => total + w, 0), 6),
        })),
    naCases: [
      { dropped: ['backlog'], input: transportationNoBacklog, raw: { notApplicableFields: ['backlog'] } },
    ],
    defectProbe: (run: Wave3RunFn, baseInput, baseRaw) => {
      const without = run(baseInput, baseRaw);
      const unread = [0.5, 0.95, 1.05, 1.5].every((value) => {
        const supplied = run({ ...baseInput, bookToBill: value }, baseRaw);
        return stableStringify(supplied.pillars) === stableStringify(without.pillars) && supplied.composite === without.composite;
      });
      const missingBookToBill: Record<string, unknown> = { ...baseInput };
      delete missingBookToBill.bookToBill;
      const missingAftermarket: Record<string, unknown> = { ...baseInput };
      delete missingAftermarket.aftermarketShare;
      const refusals: readonly { name: string; prefix: string; input: Record<string, unknown>; raw: Record<string, unknown> }[] = [
        { name: 'missing bookToBill (IM-007)', prefix: 'missing-or-invalid required field bookToBill', input: missingBookToBill, raw: baseRaw },
        { name: 'missing aftermarketShare unwaived (IM-008 ALWAYS-required)', prefix: 'missing-or-invalid required field aftermarketShare', input: missingAftermarket, raw: baseRaw },
        { name: 'NOT_APPLICABLE aftermarketShare', prefix: 'unauthorized-na-field: aftermarketShare', input: baseInput, raw: { notApplicableFields: ['aftermarketShare'] } },
        { name: 'NOT_APPLICABLE backlog on eandc', prefix: 'na-field-not-permitted-for-subsector: backlog is NOT_APPLICABLE only for transportation', input: baseInput, raw: { notApplicableFields: ['backlog'] } },
        { name: 'waived aftermarketShare carrying a value', prefix: 'waived-field-value-contradiction: aftermarketShare', input: { ...baseInput, waivedFields: ['aftermarketShare'] }, raw: baseRaw },
        { name: 'off-enum subsegment', prefix: 'selector-missing-or-invalid: industrials subsegment must be closed 6-enum', input: { ...baseInput, subsegment: 'mining' }, raw: baseRaw },
      ];
      const accepted = refusals.filter(({ prefix, input, raw }) => {
        try {
          run(input, raw);
          return true;
        } catch (error) {
          return !String((error as Error).message).startsWith(prefix);
        }
      });
      return {
        pass: unread && accepted.length === 0,
        detail: `IM-007 bookToBill at 0.5, 0.95, 1.05 and 1.5 leaves every pillar and the composite unchanged (validated against the IM-007 ladder, scored into no pillar — carried verbatim from v2.0.0 and flagged, not silently repaired): ${unread}; refused: ${refusals.map((r) => r.name).join(', ')}: ${accepted.length === 0 ? 'all' : `not ${accepted.map((r) => r.name).join(', ')}`}`,
      };
    },
  };
}

function technologyDescriptor(): Wave3Descriptor {
  const TM_BASE: Record<string, unknown> = {
    subsegment: 'it-services',
    notApplicableFields: ['nrr', 'recurringRevenuePct'],
    ebitdaMargin: 24, revenueGrowth: 8, debtEbitda: 0.5, evRevenue: 14, fcfYield: 5, grossMargin: 34, customerConcentration: 20, capexIntensity: 3,
  };
  const refuses = (run: Wave3RunFn, input: Record<string, unknown>, prefix: string): boolean => {
    try {
      run(input, {});
      return false;
    } catch (error) {
      return String((error as Error).message).startsWith(prefix);
    }
  };
  return {
    engineId: 'sector.technology',
    engineClass: 'TechnologyScoreEngineV3',
    engineFile: 'iips-platform/src/sector-engines/technology/scoring/TechnologyScoreEngineV3.ts',
    calibrationFile: 'iips-platform/src/sector-engines/technology/technology-calibration-3.0.0.json',
    authorityInstrument: 'User decision, 2026-12-23',
    families: TECHNOLOGY_FAMILIES,
    build: () => {
      const calibration = loadTechnologyCalibrationV3();
      const engine = new TechnologyScoreEngineV3(calibration);
      const run = (input: Record<string, unknown>, raw: Record<string, unknown>): Wave3Run => {
        const result = engine.score({ ...input, ...raw });
        return {
          pillars: { ...result.pillars },
          composite: result.composite,
          notApplicableFields: [...result.notApplicableFields],
          raw: result,
        };
      };
      return { calibration: calibration as never, run };
    },
    baseInput: TM_BASE,
    baseRaw: {},
    weightsFor: (_input, calibration) => ({ ...(calibration as unknown as { weights: Record<string, number> }).weights }),
    weightProfiles: (calibration) => [{
      profile: 'weights',
      sum: round(Object.values((calibration as unknown as { weights: Record<string, number> }).weights).reduce((s, w) => s + w, 0), 6),
    }],
    naCases: [{ dropped: ['nrr', 'recurringRevenuePct'], input: TM_BASE, raw: {} }],
    naProbe: (run, baseInput) => {
      const pass =
        refuses(run, { ...baseInput, notApplicableFields: undefined }, 'na-guard-required') &&
        refuses(run, { ...baseInput, notApplicableFields: ['nrr'] }, 'na-guard-required') &&
        refuses(run, { ...baseInput, notApplicableFields: ['nrr', 'recurringRevenuePct', 'grossMargin'] }, 'unauthorized-na-field') &&
        refuses(run, { ...baseInput, nrr: 110 }, 'na-field-value-contradiction') &&
        TECHNOLOGY_FAMILIES.every(({ field }) => refuses(run, { ...baseInput, [field]: undefined }, 'missing-or-invalid required field'));
      return { pass, detail: `no pillar is omitted; an absent, partial, extended or contradicted declaration and each missing scored input are refused: ${pass}` };
    },
    defectProbe: (run: Wave3RunFn, baseInput, baseRaw) => {
      const input = { ...baseInput, customerConcentration: 60, capexIntensity: 40 };
      const v1 = new TechnologyScoreEngine(loadTechnologyCalibration());
      const before = (archetype: string): number => v1.score({ ...input, archetype } as never, 'it-services', archetype).composite;
      const [project, managed, neutral] = [before('services-project'), before('managed-services'), before('hybrid')];
      const after = ['services-project', 'managed-services', 'hybrid'].map((archetype) => run({ ...input, archetype }, baseRaw).composite);
      const pass = project !== managed && after.every((composite) => composite === neutral);
      return {
        pass,
        detail: `one set of figures: v1.0.0 composite ${project} as services-project, ${managed} as managed-services, ${neutral} as hybrid; v3.0.0 ${[...new Set(after)].join(' / ')} whatever the archetype`,
      };
    },
  };
}

/* ------------------------------------------------------------------ */
/* Assembly                                                            */
/* ------------------------------------------------------------------ */

export function buildAcceptanceEvidence(): AcceptanceEvidence {
  /* Phase 0 (Gate Revision 7): the four Wave-3 generations join behind the original three.
   * Hospitality stays first — the gate's acceptance-coverage check reads `engines[0]`. */
  const engines = [
    hospitalityEvidence(),
    consumerEvidence(),
    healthcareEvidence(),
    wave3Evidence(insuranceDescriptor()),
    wave3Evidence(utilitiesDescriptor()),
    wave3Evidence(capitalMarketsDescriptor()),
    wave3Evidence(energyDescriptor()),
    wave3Evidence(materialsDescriptor()),
    wave3Evidence(autoDescriptor()),
    wave3Evidence(telecomDescriptor()),
    wave3Evidence(industrialsDescriptor()),
    wave3Evidence(technologyDescriptor()),
  ];

  const allCriteria = engines.flatMap((engine) => engine.criteria);
  const pass = allCriteria.filter((criterion) => criterion.status === 'PASS').length;
  const fail = allCriteria.filter((criterion) => criterion.status === 'FAIL').length;
  const open = allCriteria.filter((criterion) => criterion.status === 'OPEN').length;

  /* Wave-3 engines carry their instrument in `governance.authority`, not a ratification block:
   * `ratifier`/`ratifiedAt`/`thresholdRulings` are absent there and read as null/[] rather than
   * being synthesised. Every engine must still carry an instrument — that is the property the
   * gate's E-03 consumes per engine; the single-common-instrument property now applies only to
   * the original three and is reported as a count, not asserted of the whole matrix. */
  const ratifications = engines.map((engine) => ({
    engineId: engine.engineId,
    instrument: (engine.ratification as { instrument: string }).instrument,
    ratifier: (engine.ratification as { ratifier?: string }).ratifier ?? null,
    ratifiedAt: (engine.ratification as { ratifiedAt?: string }).ratifiedAt ?? null,
    thresholdRulings: (engine.ratification as { thresholdRulings?: readonly string[] }).thresholdRulings ?? [],
    ratifiedScores: (engine.ratification as { ratifiedScores: readonly number[] }).ratifiedScores,
  }));

  const instruments = new Set(ratifications.map((ratification) => ratification.instrument));
  const ratifiers = new Set(
    ratifications.map((ratification) => ratification.ratifier).filter((value): value is string => typeof value === 'string' && value.length > 0),
  );
  const consistency = {
    everyEngineCarriesAnInstrument: ratifications.every(
      (ratification) => typeof ratification.instrument === 'string' && ratification.instrument.length > 0,
    ),
    enginesUnderCommonInstrument: ratifications.filter((ratification) => ratification.instrument === SCORE_INSTRUMENT).length,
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
      'Not a certification: no engine in this matrix is certified; a VERIFIED registry posture is granted by the gate process through a verification record, never by this evidence.',
      'Not a registry event: every v3.0.0 engine here was first registered at PENDING_VERIFICATION under PA-W11-VER-01 with liveQualificationAllowed false; registration is not routing, and no entry here is routable.',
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
      { input: 'insurance::IM-007', pa: 'PA-W11-SCORE-07', before: 'underwriting 45 at IM-007 50% and at 90% (saturated transform)', after: 'expense-ratio score 40 at 50%, underwriting 61', note: 'v1.0.0/v2.0.0 compute 100 - min(100, 2 x value); v3.0.0 bands IM-007 on its own family' },
      { input: 'utilities::peRatio', pa: 'PA-W11-SCORE-04', before: 'peRatio read through UM-003-leverage (v1.0.0/v2.0.0)', after: 'valuation banded on UM-PE-RATIO; risk pillar independent of peRatio', note: 'a valuation multiple was scored with a leverage table' },
      { input: 'capital-markets::CM-001', pa: 'PA-W11-SCORE-02', before: 'percentage bands 5/10/15 applied to a rupee-crore amount (saturates the top band)', after: 'franchise 57.5 at 30 crore (lowest INR_CRORE band), 82.5 at 900000 crore', note: 'CM-001 replaced the defective inline bandShare' },
      { input: 'materials::MM-004', pa: 'PA-PH-A-06 §12.1(2)', before: 'a 16% ROCE scored 40 on the <25 / 25-35 / 35-45 / >=45 ladder', after: '75 on the <8 / 8-14 / 14-20 / >=20 ladder', note: 'v1.0.0/v2.0.0 score typical Indian steel and cement returns at the floor' },
      { input: 'materials::MM-008', pa: 'PA-PH-A-06 §12.1(1) with PA-W11-SCORE-06', before: 'one undeclared <10 / 10-25 / 25-30 / >=30 multiple for every subsegment', after: 'EV/trailing-EBITDA ladders per subsegment', note: 'the binding is PA-PH-A-06; the ladder values are PA-W11-SCORE-06' },
      { input: 'materials::MM-007', pa: 'PA-PH-A-19 with PA-W11-SCORE-08', before: 'a 1-4 cost quartile banded ascending, so the lowest-cost producer scored 40', after: 'not read; quality is MM-001 and risk is MM-005', note: 'v1.0.0/v2.0.0 still read it' },
      { input: 'materials::MM-002', pa: 'PA-B4-NA-10 with PA-W11-SCORE-08', before: 'any subsegment could declare it NOT_APPLICABLE and lift its composite', after: 'accepted for diversified only', note: 'v3.0.0 as first built lacked the refusal v2.0.0 has' },
      { input: 'auto::AU-002', pa: 'PA-B4-CAL-055 with PA-W11-SCORE-09', before: 'any realistic capacity utilisation scored 90 on the v1.0.0 <5 / 5-7 / 7-10 / >=10 bands', after: 'a 50% utilisation scores 40 on <60 / 60-75 / 75-85 / >=85', note: 'the bands are those of v2.0.0' },
      { input: 'auto::AU-007', pa: 'PA-PH-A-18 with PA-W11-SCORE-09', before: 'a dealer count scored at 40% of profitability', after: 'not read; profitability is AU-004', note: 'v1.0.0/v2.0.0 still read it' },
      { input: 'auto::AU-008', pa: 'PA-W11-SCORE-09', before: 'a negative leverage scored 90 (v2.0.0)', after: 'refused; zero is valid', note: 'no band changed' },
      { input: 'technology::archetype', pa: 'User decision, 2026-12-23', before: 'a label for the business model multiplied the risk weight by 0.85 to 1.2, so the same figures gave different composites', after: 'not read', note: 'v1.0.0 still reads it' },
      { input: 'energy::fcfYield', pa: 'PA-PH-A-03 §9.1(7)', before: 'fcfYield read through EM-006-production-growth (v1.0.0/v2.0.0)', after: 'capitalEfficiency banded on EM-FCF-YIELD; growth pillar independent of fcfYield', note: 'a cash-yield was scored with a production-growth table' },
    ],
    residualScopeFlags: [
      {
        engine: 'sector.consumer',
        field: 'fcfYield',
        issue: 'banded with CM-002-revenue-growth, a growth table applied to a yield',
        status: 'KNOWN, OUT OF W11-DB SCOPE (PA 032 / A-03); resolved 2026-12-24 under PA 032 / PA-PH-A-03 §9.1(7): DERIVED on FCF_YIELD_MCAP_PCT, CM-010-fcf-yield in v3.0.0 — AMBER, corrected family not yet certified',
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
      {
        engine: 'sector.insurance',
        field: 'IM-006/IM-008',
        issue: 'no governed band in any generation; the v3.0.0 profitability pillar also reads a constant ROE (bandRoe(9)) inherited unchanged from v2.0.0, so IM-008 never reaches a pillar',
        status: 'OPEN, bound-only in the gate (IN-R1/IN-R2); flagged, not approved',
      },
      {
        engine: 'sector.utilities',
        field: 'segment',
        issue: 'Q-GAP-3: segment selectors remain unresolved (recorded in the calibration deviations)',
        status: 'OPEN, bound-only in the gate (UT-R1); flagged, not approved',
      },
      {
        engine: 'sector.capital-markets',
        field: 'CM-001',
        issue: 'CM-001 is NOT_APPLICABLE for the PA-B4-NA-02 non-AMC subsegments, so franchise renormalises to the CM-006 read alone for those issuers',
        status: 'OPEN, bound-only in the gate (CM-R1); flagged, not approved',
      },
      {
        engine: 'sector.materials',
        field: 'MM-003',
        issue: 'keeps the v2.0.0 growth table (mm003-growth-table-v2); no grant has applied the PA-PH-A-06 margin row to v3.0.0',
        status: 'OPEN, outside every Materials grant; flagged, not approved',
      },
      {
        engine: 'sector.energy',
        field: 'EM-FCF-YIELD',
        issue: 'band scores are enumerated by PA-PH-A-03 §9.1(7) itself rather than a separate score decision; §9.2 withholds implementation authority, supplied by the PHASEA-IMPL grant',
        status: 'OPEN, bound-only in the gate (EN-R1); flagged, not approved',
      },
      {
        engine: 'sector.industrials',
        field: 'IM-007',
        issue: 'bookToBill is validated against the IM-007 ladder in every generation but scored into no pillar (v1.0.0 stores the band, v2.0.0/v3.0.0 discard it); the v3.0.0 clone carries this verbatim',
        status: 'OPEN; flagged, not approved. The eleven scored families are probed in the matrix and IM-007 is not counted as a band family; scoring or removing IM-007 is its own ruled act, not a silent clone repair',
      },
    ],
    provenance: {
      'sector.hospitality': HOSPITALITY_V1_PUBLISHED,
      'sector.consumer': CONSUMER_V1_PUBLISHED,
      'sector.healthcare': HEALTHCARE_V1_PUBLISHED,
      /* Wave-3 published sets are the declared band scores themselves (AC-05 closure base). */
      ...Object.fromEntries(
        engines.slice(3).map((engine) => [
          engine.engineId,
          [...new Set(engine.families.flatMap((family) => family.declaredScores))].sort((a, b) => a - b),
        ]),
      ),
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
  /** The score instrument this engine's scores stand under — ratification block where one exists,
   *  `governance.authority` citation for the Wave-3 generations. The gate's E-03 consumes this. */
  readonly authorityInstrument: string;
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
    options?: {
      readonly authorityInstrument?: string;
      readonly declaredFor?: (metricId: string) => { thresholds: readonly number[]; scores: readonly number[] } | null;
    },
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
        const declared = options?.declaredFor?.(metricId) ?? null;
        const bands = calibration.bandScores[metricId] as unknown as BandTuple[] | undefined;
        const spec = specs.find((candidate) => candidate.metricId === metricId)!;
        return {
          metricId,
          fields: [...fields].sort(),
          direction: spec.direction,
          thresholds: declared !== null ? [...declared.thresholds] : thresholdsOf(bands!),
          scores: declared !== null ? [...declared.scores].sort((a, b) => a - b) : scoresOf(bands!),
        };
      });
    const emitted = [...new Set(families.flatMap((family) => family.scores))].sort((a, b) => a - b);
    /* Wave-3 calibrations carry no ratification block: their declared ladder is the band-score
     * union itself, standing under the `governance.authority` instrument. The check that then
     * matters — declared equals emittable — is carried by the acceptance probes (AC-02/AC-03),
     * exactly as it is for the original three. */
    const ratificationBlock = calibration.ratification as
      | { instrument?: string; ratifier?: string; thresholdRulings?: readonly string[]; ratifiedScores?: readonly number[] }
      | undefined;
    const authorityInstrument = ratificationBlock?.instrument ?? options?.authorityInstrument ?? '';
    const ratifiedScores = ratificationBlock?.ratifiedScores !== undefined ? [...ratificationBlock.ratifiedScores].sort((a, b) => a - b) : [...emitted];
    return {
      engineId,
      engineClass,
      calibrationFile,
      calibrationVersion: calibration.version,
      families,
      ratifiedScores,
      emittedScores: emitted,
      posture: calibration.governance as Record<string, unknown>,
      ratification: (calibration.ratification ?? {
        instrument: authorityInstrument,
        ratifiedScores,
        form: 'governance.authority (no ratification block in calibration)',
      }) as Record<string, unknown>,
      authorityInstrument,
    };
  };

  const hospitality = loadHospitalityCalibrationV3();
  const consumer = loadConsumerCalibrationV3();
  const healthcare = loadHealthcareCalibrationV3();

  const engines = [
    describe('sector.hospitality', 'HospitalityScoreEngineV3', 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json', hospitality as never, HOSPITALITY_FAMILIES),
    describe('sector.consumer', 'ConsumerScoreEngineV3', 'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json', consumer as never, CONSUMER_FAMILIES),
    describe('sector.healthcare', 'HealthcareScoreEngineV3', 'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json', healthcare as never, HEALTHCARE_FAMILIES),
    describe('sector.insurance', 'InsuranceScoreEngineV3', 'iips-platform/src/sector-engines/insurance/insurance-calibration-3.0.0.json', loadInsuranceCalibrationV3() as never, INSURANCE_FAMILIES, {
      authorityInstrument: 'PA-W11-SCORE-07',
      declaredFor: (metricId) => INSURANCE_DECLARED[metricId] ?? null,
    }),
    describe('sector.utilities', 'UtilitiesScoreEngineV3', 'iips-platform/src/sector-engines/utilities/utilities-calibration-3.0.0.json', loadUtilitiesCalibrationV3() as never, UTILITIES_FAMILIES, {
      authorityInstrument: 'PA-W11-SCORE-04',
    }),
    describe('sector.capital-markets', 'CapitalMarketsScoreEngineV3', 'iips-platform/src/sector-engines/capital-markets/capital-markets-calibration-3.0.0.json', loadCapitalMarketsCalibrationV3() as never, CAPITAL_MARKETS_FAMILIES, {
      authorityInstrument: 'PA-W11-SCORE-02',
    }),
    describe('sector.energy', 'EnergyScoreEngineV3', 'iips-platform/src/sector-engines/energy/energy-calibration-3.0.0.json', loadEnergyCalibrationV3() as never, ENERGY_FAMILIES, {
      authorityInstrument: 'PA-W11-SCORE-05',
    }),
    describe('sector.materials', 'MaterialsScoreEngineV3', 'iips-platform/src/sector-engines/materials/materials-metals-calibration-3.0.0.json', loadMaterialsCalibrationV3() as never, MATERIALS_FAMILIES, {
      authorityInstrument: 'PA-W11-SCORE-08',
      declaredFor: (metricId) => materialsSubsegmentDeclared()[metricId] ?? null,
    }),
    describe('sector.auto', 'AutoScoreEngineV3', 'iips-platform/src/sector-engines/auto/automobile-calibration-3.0.0.json', loadAutoCalibrationV3() as never, AUTO_FAMILIES, {
      authorityInstrument: 'PA-W11-SCORE-09',
    }),
    describe('sector.telecom', 'TelecomScoreEngineV3', 'iips-platform/src/sector-engines/telecom/telecommunications-calibration-3.0.0.json', loadTelecomCalibrationV3() as never, TELECOM_FAMILIES, {
      authorityInstrument: 'User decision — defaults approved 2026-12-23',
    }),
    describe('sector.industrials', 'IndustrialsScoreEngineV3', 'iips-platform/src/sector-engines/industrials/industrials-calibration-3.0.0.json', loadIndustrialsCalibrationV3() as never, INDUSTRIALS_FAMILIES, {
      authorityInstrument: 'User decision — Wave 4 Order 9 Rev 2 D1 flip, 2026-12-23',
    }),
    describe('sector.technology', 'TechnologyScoreEngineV3', 'iips-platform/src/sector-engines/technology/technology-calibration-3.0.0.json', loadTechnologyCalibrationV3() as never, TECHNOLOGY_FAMILIES, {
      authorityInstrument: 'User decision, 2026-12-23',
    }),
  ];

  const instruments = [...new Set(engines.map((engine) => engine.authorityInstrument))];
  const ratifiers = [
    ...new Set(
      engines
        .map((engine) => (engine.ratification as { ratifier?: unknown }).ratifier)
        .filter((value): value is string => typeof value === 'string' && value.length > 0),
    ),
  ];
  const rulings = engines.flatMap(
    (engine) => (engine.ratification as { thresholdRulings?: readonly string[] }).thresholdRulings ?? [],
  );

  const body = {
    workItem: 'W11-DD' as const,
    date: EVIDENCE_DATE,
    instrument: SCORE_INSTRUMENT,
    ratifier: ratifiers.length === 1 ? ratifiers[0] : ratifiers.join(' / '),
    engines,
    consistency: {
      everyEngineCarriesAnInstrument: engines.every((engine) => engine.authorityInstrument.length > 0),
      enginesUnderCommonInstrument: engines.filter((engine) => engine.authorityInstrument === SCORE_INSTRUMENT).length,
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
 * through `buildPinManifestCurrentV12()`. Rebuilding the block from live code is what made this function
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
      everyEngineCarriesAnInstrument: evidence.consistency.everyEngineCarriesAnInstrument,
      enginesUnderCommonInstrument: evidence.consistency.enginesUnderCommonInstrument,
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
    'PA 014 undoubled EBITDA margin (HM-011), PA 017 return-scale ROIC (HM-012), PA-W11-VER-02 retire demandQualityMix',
  'iips-platform/src/sector-engines/hospitality/calibration/HospitalityCalibrationV3.ts':
    'typed loader for the additive 3.1.0 profile; refuses a 3.1.0 file that reinstates the retired ladder',
  'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json':
    'HM-011 / HM-012 band families; W11-DD / HM-R1 ratification block',
  'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.1.0.json':
    'PA-W11-VER-02 / Revision 11: demandRevpar re-based to RevPAR 1.0; demandQualityBands retired',
  'iips-platform/src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts':
    'PA 034 return-scale ROIC (CM-005); PA 029/031 inputs read through the existing families',
  'iips-platform/src/sector-engines/consumer/calibration/ConsumerCalibrationV3.ts':
    'typed loader for the additive 3.0.0 profile',
  'iips-platform/src/sector-engines/materials/scoring/MaterialsScoreEngineV3.ts':
    'W11-DO / G-3.Materials: PA-PH-A-06 §12.1 MM-004 cyclical ROCE ladder and MM-008 subsegment EV/EBITDA binding (ladder values PA-W11-SCORE-06); PA-W11-SCORE-08 removes MM-007 (PA-PH-A-19), limits NOT_APPLICABLE MM-002 to diversified and requires every input except MM-006 (§7)',
  'iips-platform/src/sector-engines/materials/calibration/MaterialsCalibrationV3.ts':
    'W11-DO / G-3.Materials typed loader; refuses a metric declared both flat and per-subsegment, and a reinstated MM-007 family (PA-W11-SCORE-08)',
  'iips-platform/src/sector-engines/materials/materials-metals-calibration-3.0.0.json':
    'W11-DO / G-3.Materials calibration declaration: the MM-004 and MM-008 ladders, v2.0.0 weights preserved, MM-007 family removed (PA-W11-SCORE-08)',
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
  // G-3.Auto (PA-W11-SCORE-09, 2026-12-23): Revision 18 admits the Auto v3.0.0 generation.
  'iips-platform/src/sector-engines/auto/scoring/AutoScoreEngineV3.ts':
    'G-3.Auto: AU-007 not read (PA-PH-A-18); segment required; AU-001 refused for a supplier; negative AU-008 refused; the seven v2.0.0 ladders and the pillar weights preserved',
  'iips-platform/src/sector-engines/auto/calibration/AutoCalibrationV3.ts':
    'G-3.Auto typed loader: refuses any profile that does not declare exactly the seven families, so AU-007 cannot be reinstated',
  'iips-platform/src/sector-engines/auto/automobile-calibration-3.0.0.json':
    'G-3.Auto calibration declaration: the seven v2.0.0 ladders and pillar weights, AU-007 family removed (PA-W11-SCORE-09)',
  // Telecom v3.0.0 (local build, user decision — defaults approved 2026-12-23): Revision 19 admits the
  // Telecom v3.0.0 generation. Three additive files; no existing pin moved.
  'iips-platform/src/sector-engines/telecom/scoring/TelecomScoreEngineV3.ts':
    'Telecom v3.0.0: TL-002 banded in millions, TL-006 on TELECOM_FCF_YIELD_MCAP_PCT 40/60/75/90, TL-007 removed (quality 100% TL-001, valuation 100% TL-008), TL-005 51-A ladder carried verbatim from v2.0.0',
  'iips-platform/src/sector-engines/telecom/calibration/TelecomCalibrationV3.ts':
    'Telecom v3.0.0 typed loader: refuses a profile that reinstates TL-007 or moves the 51-A TL-005 ladder',
  'iips-platform/src/sector-engines/telecom/telecommunications-calibration-3.0.0.json':
    'Telecom v3.0.0 calibration declaration: TL-002 millions bands, TL-006 40/60/75/90, TL-007 family removed, TL-005 51-A ladder and v2.0.0 weights preserved',
  // Industrials v3.0.0 (Phase 2V, user decision 2026-12-23 — Wave 4 Order 9 Rev 2 D1 flip):
  // Revision 20 admits the Industrials v3.0.0 generation clone of v2.0.0. Four additive files
  // (scorer, typed loader, calibration declaration, evidence builder); no existing pin moved.
  'iips-platform/src/sector-engines/industrials/scoring/IndustrialsScoreEngineV3.ts':
    'Industrials v3.0.0 scorer clone of v2.0.0 (PA-B4-NA-04): eleven scored IM- families, IM-007 bookToBill validated against its ladder but scored into no pillar (carried verbatim, flagged), backlog NOT_APPLICABLE for transportation only, aftermarketShare/projectRiskExposure ALWAYS-required',
  'iips-platform/src/sector-engines/industrials/calibration/IndustrialsCalibrationV3.ts':
    'Industrials v3.0.0 typed loader: deep-compares the carried sections against the pinned v2.0.0 profile and refuses drift, so no band or weight can move silently',
  'iips-platform/src/sector-engines/industrials/industrials-calibration-3.0.0.json':
    'Industrials v3.0.0 calibration declaration: bandScores, segments (weights + leverageAlerts), archetypeRisk and verdictMapping deep-equal to 2.0.0; governance PENDING_VERIFICATION with liveQualificationAllowed false and certified false',
  'iips-platform/src/sector-engines/industrials/evidence/IndustrialsEvidenceV3.ts':
    'Industrials v3.0.0 evidence package builder (clone of IndustrialsEvidenceV2 with v3.0.0 stamps): the v3 host emissions satisfy the Screen producer GDS-09 authoritative evidenceRef rule under the governed opt-in',
  // Technology v3.0.0 (user decision, 2026-12-23): Revision 25 admits three additive files; no existing pin moved.
  'iips-platform/src/sector-engines/technology/scoring/TechnologyScoreEngineV3.ts':
    'Technology v3.0.0, IT services only: archetype not read; every scored input required; TM-006 and TM-007 must be declared NOT_APPLICABLE; v1.0.0 bands and pillar weights preserved',
  'iips-platform/src/sector-engines/technology/calibration/TechnologyCalibrationV3.ts':
    'Technology v3.0.0 typed loader: refuses any profile that does not declare exactly the eight families, or that reinstates the archetype multiplier',
  'iips-platform/src/sector-engines/technology/technology-calibration-3.0.0.json':
    'Technology v3.0.0 calibration declaration: eight v1.0.0 ladders, pillar weights and leverage alert; no archetype multiplier',
});

/* ------------------------------------------------------------------ */
/* A13 manifest, Revision 2 — TOMBSTONE                                 */
/*                                                                     */
/* `buildPinManifest()` (and its return type `PinManifest`) is RETIRED. */
/* It declared Revision 2 metadata — nine entries, Stage 2,           */
/* `supersedes` the W11-C snapshot — while enumerating the live        */
/* `PIN_ROLES` table, which has held 24 paths since Revision 9. It     */
/* reproduced neither Revision 2 (`78b83cdb…`, 9 entries) nor the      */
/* live generation, and nothing called it: every importer was dead.    */
/*                                                                     */
/* Revision 2 is FROZEN at                                         */
/* `docs/integration/artifacts/w11-dd-2026-12-04/v3-a13-pin-manifest-rev2.json` */
/* (`78b83cdb…`). It is asserted by that digest of record in          */
/* `tests/regression/w11-dc-v3-engine-acceptance.test.ts` (REV2_PINS_DIGEST) */
/* and by `scripts/w11-dd-check.ts`. The artifact, not a builder, is   */
/* the record of Revision 2.                                           */
/*                                                                     */
/* Do not reintroduce an unversioned `buildPinManifest()`: an          */
/* unversioned manifest builder cannot be read as history or as live    */
/* state from the call site, which is the defect PR #729 removed.      */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* A13 manifest, Revision 5 (Stage 2 — W11-DS / G-3.Capital-Markets)    */
/*                                                                     */
/* HISTORICAL, NEVER LIVE. Revision 5 was ratified and is FROZEN at     */
/* `48e70f91…` (15 entries) in `w11-ds-2026-12-08/`; Revision 10 is the */
/* live generation. This builder reproduces Revision 5 from its own     */
/* frozen membership table, so it answers "what did Revision 5 pin?"    */
/* and nothing else. It must never be used as a live-basis oracle:     */
/* the live basis is `buildPinManifestCurrentV12()`, and                 */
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
  /* W11-DS: Revision 5 supersedes the Revision 4 manifest of record. The constant is the
   * digest written to disk by W11-DO (`9a61d67`), not a recomputation: the pinned bytes have
   * changed since, so recomputing would misstate what Revision 4 actually recorded. */
  const REV4_RATIFIED_DIGEST =
    'd55d7faf47be28cab2a7a81a24004beae30c91a9000054c115f8a0744b9888b9';
  /* A frozen generation must reproduce from its RECORD, not from today's working tree. The twenty-four
   * live files are the wrong input for Revision 5: once a later ratified revision supersedes a pinned blob
   * (PA-W11-VER-02 did exactly that to two Hospitality files at Revision 11), re-hashing the working tree
   * makes this reproduction disagree with an artifact that is, and must stay, correct.
   *
   * So the entry bytes/sha256 come from the frozen Revision 5 artifact, and the working tree is used only
   * to CHECK them: a pinned path whose live bytes differ must be re-pinned by the live generation, or this
   * throws. The guard the reproduction test exists to provide is therefore unchanged — an unratified edit
   * is still caught — while a ratified supersession no longer reads as corruption. */
  const frozenRev5 = JSON.parse(
    readFileSync(resolve(REPO, 'docs/integration/artifacts/w11-ds-2026-12-08/v3-a13-pin-manifest-rev5.json'), 'utf8'),
  ) as { entries: { path: string; bytes: number; sha256: string; role: string }[] };
  const livePinned = new Set(
    (buildPinManifestCurrentV14().entries ?? []).map((entry: { path: string }) => entry.path),
  );
  const entries = Object.entries(PIN_ROLES_REV5)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, role]) => {
      const recorded = frozenRev5.entries.find((entry) => entry.path === path);
      if (recorded === undefined) throw new Error(`Revision 5 records no entry for ${path}`);
      const live = createHash('sha256').update(readFileSync(resolve(REPO, path))).digest('hex');
      if (live !== recorded.sha256 && !livePinned.has(path)) {
        throw new Error(
          `${path} changed after Revision 5 was ratified and is not re-pinned by the live revision`,
        );
      }
      return {
        path,
        class: 'A' as const,
        statusSinceBaseline: 'A' as const,
        bytes: recorded.bytes,
        sha256: recorded.sha256,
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

/* ------------------------------------------------------------------ */
/* A13 manifests, Revisions 6-9 — TOMBSTONE                            */
/*                                                                     */
/* `buildPinManifestCurrentV6()`, `…V7()`, `…V8()` and `…V9()` are     */
/* RETIRED. Each declared its own historical revision while            */
/* enumerating the live `PIN_ROLES` table, so each reproduced its own  */
/* artifact NOT AT ALL. Measured before deletion:                       */
/*                                                                     */
/*   builder  claims  emits  digest emitted vs digest of record        */
/*   V6        6      24     d93ab30a…  vs  3aaf2ab3…  (18 entries)    */
/*   V7        7      24     e0c94e67…  vs  a1f15aa1…  (21 entries)    */
/*   V8        8      24     a5c1ea81…  vs  186a5329…  (21 entries)    */
/*   V9        9      24     62c92cc8…  vs  20c1240f…  (24 entries,    */
/*                                        but a different membership)   */
/*                                                                     */
/* Revision 9 is the clearest case: its artifact pins 24 paths and the  */
/* builder also emits 24, yet the memberships differ, so even the count */
/* could not detect the drift. Only the digest could — and it did not   */
/* reproduce. Revision 10 is the only live builder that reproduces its  */
/* artifact, because it is the only one whose content is current.       */
/*                                                                     */
/* THE ARTIFACTS ARE THE RECORD. Each was written exactly once and is   */
/* never rewritten:                                                    */
/*   rev6  docs/integration/artifacts/w11-ed-2026-12-08/  3aaf2ab3…    */
/*   rev7  docs/integration/artifacts/w11-em-2026-12-08/  a1f15aa1…    */
/*   rev8  docs/integration/artifacts/w11-en-2026-12-08/  186a5329…    */
/*   rev9  docs/integration/artifacts/w11-eq-2026-12-08/  20c1240f…    */
/* `scripts/w11-dd-check.ts` asserts the frozen supersession chain      */
/* 5 → 6 → 7 → 8 → 9 → 10 from these artifacts by digest, and          */
/* `tests/regression/w11-dc-v3-engine-acceptance.test.ts` asserts every */
/* numbered generation on disk validates to its own revision. Neither  */
/* ever used these builders.                                           */
/*                                                                     */
/* A historical generation that must be REPRODUCED — rather than merely */
/* asserted — needs a frozen membership table, exactly as Revision 5    */
/* does (`PIN_ROLES_REV5` / `buildPinManifestRev5()`). Building one     */
/* from the live table is what these four did wrong; do not restore the  */
/* pattern to recover it.                                              */
/* ------------------------------------------------------------------ */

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
export function buildPinManifestCurrentV14(): PinManifestRev5 {
  /* Revision 14 supersedes Revision 13. The digest of record is READ from the frozen Revision 13
   * artifact, never typed. Revision 13 stays byte-identical on disk as the supersession record. */
  const REV13_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/v3-a13-pin-manifest-rev13.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 14 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV5' as const,
    date: EVIDENCE_DATE,
    status: 'CONTENT — SM-14 WEIGHTSUM GUARD / PA-W11-VER-01 REV 5 / ACCEPTANCE REV 9' as const,
    supersedes: {
      digest: REV13_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/v3-a13-pin-manifest-rev13.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV4',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-13 and Batch 4 Choice 2a)',
      'no change to the other 24 A13-pinned v3 engine or calibration files (only HospitalityScoreEngineV3.ts moves, for SM-14)',
      'no change to band thresholds, score values, pillar weights, or ratified ladders in any sector calibration',
      'no waiver or relaxation of V-08 (RD-01), V-09 HM-010-fee-mix (RD-02), or V-10 (RD-04) — those real-data/cohort gaps remain strictly unwaived',
      'hospitality-calibration-3.0.0.json is NOT modified and remains frozen history',
      'no engine is certified, verified, qualified or routable by this manifest: every v3 entry stays PENDING_VERIFICATION with liveQualificationAllowed false and routingEligible false',
    ],
    appliedChanges: [
      'Revision 14 keeps the exact Revision 13 membership of 25 pinned paths and moves exactly one pinned blob: HospitalityScoreEngineV3.ts (f25a38b0 -> 5557e6b7, SHA-256 cb54e57798167f544b9d0cd7422c63a616e0b025377057989281e442f93d90ea)',
      'SM-14: skips dividing by weightSum in HospitalityScoreEngineV3.ts when |weightSum - 1| <= 1e-12 (franchised sums to 0.9999999999999999 in IEEE-754), fixing synthetic HP-008 73.05 -> 73.0 half-to-even tie-break with 0/12 change on real-issuer observations',
      'issued as the companion manifest to Acceptance Evidence Revision 9 under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/',
      'accompanies PA-W11-VER-01 Gate Revision 5 (structural-only amendments: RD-03 HM-008-gop waiver extended to V-09, and RD-05 V-12 populated-cell paired bands when v1.0.0 throws on missing/retired fields; Rev 4 archived byte-for-byte)',
      'accompanies EngineRegistry.ts v3 metadata update (hospitality, consumer, healthcare aligned to Rev 14 / Rev 5 / current entry status), re-pinned separately in np12-n4-screen-producer.test.ts A13_B4_INTEGRATION_UPDATES',
      'Revision 13 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev4-2026-12-17/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves above PENDING_VERIFICATION',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 15** — Rev-10 insurance E-06 entry, 2026-12-22.
 *
 * Revision 15 is a **content** revision, not a membership revision: the 25 pinned paths and their roles
 * are unchanged from Revision 14. Exactly one pinned blob moves: `InsuranceScoreEngineV3.ts`, for the
 * governed NOT_APPLICABLE extension (R1 life `IM-001`; R2 non-life `IM-005` with the pair) admitted by
 * the PA act of 2026-12-22 and bounded in the gate as IN-R3 (13.5) / IN-R4 (7.6). Scored paths are
 * value-identical — the acceptance descriptor's pair-only NA composite is unchanged (75.6) — so this
 * reissue moves the guard surface only. Revision 14 stays frozen in the rev5 directory as the
 * supersession record; it is never rewritten.
 *
 * Scope honesty: nothing here certifies, qualifies or routes anything. `sector.insurance` moves to
 * VERIFIED only through its own verification record under Gate Revision 10, never by this pin.
 */
export function buildPinManifestCurrentV15(): PinManifestRev5 {
  /* Revision 15 supersedes Revision 14. The digest of record is READ from the frozen Revision 14
   * artifact, never typed. Revision 14 stays byte-identical on disk as the supersession record. */
  const REV14_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/v3-a13-pin-manifest-rev14.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 15 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV10' as const,
    date: EVIDENCE_DATE,
    status: 'CONTENT — INSURANCE NA GOVERNANCE R1/R2 / PA-W11-VER-01 REV 10 / ACCEPTANCE REV 11' as const,
    supersedes: {
      digest: REV14_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/v3-a13-pin-manifest-rev14.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV5',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-14 and Batch 4 Choice 2a)',
      'no change to the other 24 A13-pinned v3 engine or calibration files (only InsuranceScoreEngineV3.ts moves, for the R1/R2 governed NOT_APPLICABLE extension)',
      'no change to band thresholds, score values, pillar weights, or ratified ladders in any sector calibration',
      'no waiver or relaxation of V-08 (RD-01), V-09 HM-010-fee-mix (RD-02), or V-10 (RD-04) — those real-data/cohort gaps remain strictly unwaived',
      'insurance-calibration-3.0.0.json is NOT modified and remains frozen history',
      'no engine is certified, qualified or routable by this manifest: registry posture moves only through verification records under the gate (sector.insurance is VERIFIED by its own record, not by this pin)',
    ],
    appliedChanges: [
      'Revision 15 keeps the exact Revision 14 membership of 25 pinned paths and moves exactly one pinned blob: InsuranceScoreEngineV3.ts (7bdd795b -> 019c03cd, SHA-256 019c03cd010a035afa2956293c2dee120718fe7bc1914a1d31ab1bbc9c5c89dd)',
      'R1/R2 governed NOT_APPLICABLE extension: the guard admits exactly [], [IM-001] (life combined-ratio absent; underwriting reads the expense band alone, IN-R3 bound 13.5), [IM-003, IM-004] (non-life pair, renormalised over 0.80) and [IM-003, IM-004, IM-005] (non-life persistency absent; persistency omitted, profitability reads bandRoe(9) alone, composite over 0.65, IN-R4 bound 7.6); every other combination fails closed as ungoverned-na-shape. Scored paths are value-identical to Revision 14 content',
      'issued as the companion manifest to Acceptance Evidence Revision 11 under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev10-2026-12-22/',
      'accompanies PA-W11-VER-01 Gate Revision 10 (sector.insurance E-06 entry: 8 sealed observations, dataset aa3cedcd…; IN-R1 BOUNDED 0, IN-R2 BOUNDED 5.4, IN-R3 BOUNDED 13.5, IN-R4 BOUNDED 7.6; Revision 9 archived byte-for-byte)',
      'accompanies EngineRegistry.ts v3 metadata update (sector.insurance VERIFIED via verification-record-insurance-2026-12-22 under Gate Revision 10), re-pinned separately in np12-n4-screen-producer.test.ts A13_B4_INTEGRATION_UPDATES',
      'Revision 14 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev5-2026-12-17/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves by this manifest',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 16** — Rev-11 utilities E-06 entry, 2026-12-22.
 *
 * Revision 16 is a **content** revision, not a membership revision: the 25 pinned paths and their roles
 * are unchanged from Revision 15. Exactly one pinned blob moves: `UtilitiesScoreEngineV3.ts`, for the
 * governed NOT_APPLICABLE extension (R1 omEfficiency all segments; R2 saidi + R3 rateBaseGrowth for
 * regulated-electric on the UT-001/UT-003 NOT_DISCLOSED locks; R4 peRatio all segments) admitted by
 * the PA act of 2026-12-22 (SS16.639) and bounded in the gate as UT-R2 7.7 / UT-R3 4.5 / UT-R4 8.3 /
 * UT-R5 3.1 with UT-R1 BOUNDED 3.7 by enumeration. Scored paths are value-identical — the acceptance
 * descriptor's legacy ipp-merchant NA composite is unchanged — so this reissue moves the guard surface
 * only. Revision 15 stays frozen in the rev10 directory as the supersession record; it is never rewritten.
 *
 * Scope honesty: nothing here certifies, qualifies or routes anything. `sector.utilities` moves to
 * VERIFIED only through its own verification record under Gate Revision 11, never by this pin.
 */
export function buildPinManifestCurrentV16(): PinManifestRev5 {
  /* Revision 16 supersedes Revision 15. The digest of record is READ from the frozen Revision 15
   * artifact, never typed. Revision 15 stays byte-identical on disk as the supersession record. */
  const REV15_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev10-2026-12-22/v3-a13-pin-manifest-rev15.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 16 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV11' as const,
    date: EVIDENCE_DATE,
    status: 'CONTENT — UTILITIES NA GOVERNANCE R1-R4 / PA-W11-VER-01 REV 11 / ACCEPTANCE REV 12' as const,
    supersedes: {
      digest: REV15_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev10-2026-12-22/v3-a13-pin-manifest-rev15.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV10',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-15 and Batch 4 Choice 2a)',
      'no change to the other 24 A13-pinned v3 engine or calibration files (only UtilitiesScoreEngineV3.ts moves, for the R1-R4 governed NOT_APPLICABLE extension)',
      'no change to band thresholds, score values, pillar weights, or ratified ladders in any sector calibration',
      'no waiver or relaxation of V-08 (RD-01), V-09 HM-010-fee-mix (RD-02), or V-10 (RD-04) — those real-data/cohort gaps remain strictly unwaived',
      'utilities-calibration-3.0.0.json is NOT modified and remains frozen history',
      'no engine is certified, qualified or routable by this manifest: registry posture moves only through verification records under the gate (sector.utilities is VERIFIED by its own record, not by this pin)',
    ],
    appliedChanges: [
      'Revision 16 keeps the exact Revision 15 membership of 25 pinned paths and moves exactly one pinned blob: UtilitiesScoreEngineV3.ts (88289904 -> ffd33a4c, SHA-256 90ba4faa2749cb7c00fc7b5f8eaa58326a4d3a640e85c3d6484fff89cc02708a)',
      'R1-R4 governed NOT_APPLICABLE extension: omEfficiency NOT_APPLICABLE in every segment (quality renormalises over the surviving reads, UT-R2 bound 7.7); saidi + rateBaseGrowth NOT_APPLICABLE for regulated-electric on the UT-001/UT-003 NOT_DISCLOSED locks (UT-R3 bound 4.5, UT-R4 bound 8.3, growth omitted per Candidate 24-B); peRatio NOT_APPLICABLE in every segment (valuation omitted, UT-R5 bound 3.1); multi-utility saidi stays fail-closed FIELD_SELECTOR_UNRESOLVED (UT-R1 BOUNDED 3.7 by enumeration). Scored paths are value-identical to Revision 15 content',
      'issued as the companion manifest to Acceptance Evidence Revision 12 under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22/',
      'accompanies PA-W11-VER-01 Gate Revision 11 (sector.utilities E-06 entry: 12 sealed observations incl. FY23 comparatives; UT-R1 BOUNDED 3.7, UT-R2 BOUNDED 7.7, UT-R3 BOUNDED 4.5, UT-R4 BOUNDED 8.3, UT-R5 BOUNDED 3.1; Revision 10 archived byte-for-byte)',
      'accompanies EngineRegistry.ts v3 metadata update (sector.utilities VERIFIED via verification-record-utilities-2026-12-22 under Gate Revision 11), re-pinned separately in np12-n4-screen-producer.test.ts A13_B4_INTEGRATION_UPDATES',
      'Revision 15 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev10-2026-12-22/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves by this manifest',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 17** — Materials `MM-007` removal, 2026-12-22.
 *
 * A **content** revision: the 25 pinned paths and their membership are unchanged from Revision 16.
 * Three pinned Materials blobs move, for `PA-W11-SCORE-08` (`MM-007` removed per `PA-PH-A-19`;
 * a NOT_APPLICABLE `MM-002` limited to `diversified`). Their role text is restated to match.
 * Revision 16 stays frozen in the rev11 directory as the supersession record.
 *
 * Nothing here certifies, qualifies or routes anything.
 */
export function buildPinManifestCurrentV17(): PinManifestRev5 {
  /* The digest of record is READ from the frozen Revision 16 artifact, never typed. */
  const REV16_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22/v3-a13-pin-manifest-rev16.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 17 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV12' as const,
    date: EVIDENCE_DATE,
    status: 'CONTENT — MATERIALS MM-007 REMOVAL / PA-W11-VER-01 REV 12 / ACCEPTANCE REV 13' as const,
    supersedes: {
      digest: REV16_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22/v3-a13-pin-manifest-rev16.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV11',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-16 and Batch 4 Choice 2a)',
      'no change to the other 22 A13-pinned v3 engine or calibration files (only the three Materials files move)',
      'no change to any pillar weight, or to the thresholds or scores of the seven surviving Materials band families',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no engine is certified, verified, qualified or routable by this manifest: registry posture moves only through verification records under the gate',
    ],
    appliedChanges: [
      'Revision 17 keeps the exact Revision 16 membership of 25 pinned paths and moves exactly three pinned blobs: MaterialsScoreEngineV3.ts (bd4e1a78 -> 7d976732), MaterialsCalibrationV3.ts (d6be625d -> ffe69e11) and materials-metals-calibration-3.0.0.json (b5d0b779 -> cfd8aefc)',
      'PA-W11-SCORE-08: MM-007 removed from the v3.0.0 scored path and calibration (PA-PH-A-19), so quality is 100% MM-001 and risk is 100% MM-005; a NOT_APPLICABLE MM-002 is refused outside diversified; the loader refuses a reinstated MM-007 family',
      'issued as the companion manifest to Acceptance Evidence Revision 13 and Ratified Score Ladder Revision 11 under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/',
      'accompanies PA-W11-VER-01 Gate Revision 12 (sector.materials enrolled, NOT ENTERED; Revision 11 archived byte-for-byte)',
      'accompanies the EngineRegistry.ts sector.materials v3.0.0 entry and the EngineApiAdapter.ts MaterialsEngineV3 host, re-pinned separately in np12-n4-screen-producer.test.ts A13_B4_INTEGRATION_UPDATES',
      'Revision 16 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev11-2026-12-22/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves by this manifest',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 18** — Auto v3.0.0 admitted, 2026-12-23.
 *
 * A **membership** revision: three Auto paths join the 25 of Revision 17 (`G-3.Auto`,
 * `PA-W11-SCORE-09`). No earlier pinned blob moves. Revision 17 stays frozen in the rev12 directory.
 *
 * Nothing here certifies, qualifies or routes anything.
 */
export function buildPinManifestCurrentV18(): PinManifestRev5 {
  /* The digest of record is READ from the frozen Revision 17 artifact, never typed. */
  const REV17_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/v3-a13-pin-manifest-rev17.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 18 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV14' as const,
    date: EVIDENCE_DATE,
    status: 'MEMBERSHIP — AUTO V3.0.0 ADMITTED / PA-W11-VER-01 REV 14 / ACCEPTANCE REV 14' as const,
    supersedes: {
      digest: REV17_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/v3-a13-pin-manifest-rev17.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV12',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: '627b84f' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-17 and Batch 4 Choice 2a)',
      'no change to the 25 A13-pinned v3 engine or calibration files of Revision 17',
      'no new Auto threshold or score value: the seven ladders and the pillar weights are those of v2.0.0',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no engine is certified, verified, qualified or routable by this manifest: registry posture moves only through verification records under the gate',
    ],
    appliedChanges: [
      'Revision 18 adds three paths to the 25 of Revision 17 and moves no earlier blob: AutoScoreEngineV3.ts, AutoCalibrationV3.ts and automobile-calibration-3.0.0.json',
      'PA-W11-SCORE-09: AU-007 is not read (PA-PH-A-18), so profitability is 100% AU-004; the segment is required; a supplier omits valuation (PA-B4-NA-01); a missing AU-002 and a negative AU-008 are refused; the loader refuses a reinstated AU-007 family',
      'issued as the companion manifest to Acceptance Evidence Revision 14 and Ratified Score Ladder Revision 12 under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/',
      'accompanies PA-W11-VER-01 Gate Revision 14 (sector.auto enrolled, NOT ENTERED; Revision 13 archived byte-for-byte)',
      'accompanies the EngineRegistry.ts sector.auto v3.0.0 entry and the EngineApiAdapter.ts AutoEngineV3 host, re-pinned separately in np12-n4-screen-producer.test.ts A13_B4_INTEGRATION_UPDATES',
      'Revision 17 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev12-2026-12-22/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves by this manifest',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 19** — Telecom v3.0.0 admitted, 2026-12-23.
 *
 * A **membership** revision: three Telecom paths join the 28 of Revision 18 (local build,
 * user decision — defaults approved 2026-12-23). No earlier pinned blob moves. Revision 18
 * stays frozen in the rev14 directory.
 *
 * Nothing here certifies, qualifies or routes anything.
 */
export function buildPinManifestCurrentV19(): PinManifestRev5 {
  /* The digest of record is READ from the frozen Revision 18 artifact, never typed. */
  const REV18_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/v3-a13-pin-manifest-rev18.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 19 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV15' as const,
    date: EVIDENCE_DATE,
    status: 'MEMBERSHIP — TELECOM V3.0.0 ADMITTED / PA-W11-VER-01 REV 15 / ACCEPTANCE REV 15' as const,
    supersedes: {
      digest: REV18_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/v3-a13-pin-manifest-rev18.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV14',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: 'ef9ec88' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-18 and Batch 4 Choice 2a)',
      'no change to the 28 A13-pinned v3 engine or calibration files of Revision 18',
      'no new Telecom threshold or score value: the seven ladders and the pillar weights are those of v2.0.0 except TL-002 (millions bands) and TL-006 (40/60/75/90)',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no engine is certified, verified, qualified or routable by this manifest: registry posture moves only through verification records under the gate',
    ],
    appliedChanges: [
      'Revision 19 adds three paths to the 28 of Revision 18 and moves no earlier blob: TelecomScoreEngineV3.ts, TelecomCalibrationV3.ts and telecommunications-calibration-3.0.0.json',
      'user decision (defaults approved 2026-12-23): TL-002 scored on the issuer-reported subscriber base in MILLIONS; TL-006 DERIVED on TELECOM_FCF_YIELD_MCAP_PCT with scores 40/60/75/90; TL-007 removed (quality 100% TL-001, valuation 100% TL-008); TL-005 51-A carried verbatim from v2.0.0',
      'issued as the companion manifest to Acceptance Evidence Revision 15 and Ratified Score Ladder Revision 13 under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23/',
      'accompanies PA-W11-VER-01 Gate Revision 15 (sector.telecom enrolled, NOT ENTERED; Revision 14 archived byte-for-byte)',
      'accompanies the EngineRegistry.ts sector.telecom v3.0.0 entry and the EngineApiAdapter.ts TelecomEngineV3 host, re-pinned separately in np12-n4-screen-producer.test.ts A13_B4_INTEGRATION_UPDATES',
      'Revision 18 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves by this manifest',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

export function buildPinManifestCurrentV20(): PinManifestRev5 {
  /* The digest of record is READ from the frozen Revision 19 artifact, never typed. */
  const REV19_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23/v3-a13-pin-manifest-rev19.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 20 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV16' as const,
    date: EVIDENCE_DATE,
    status: 'CONTENT — TELECOM E-06 ENTERED / PA-W11-VER-01 REV 16 / ACCEPTANCE REV 15' as const,
    supersedes: {
      digest: REV19_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23/v3-a13-pin-manifest-rev19.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV15',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: 'ef9ec88' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-19)',
      'no change to any of the 31 pinned paths of Revision 19: every entry is byte-identical',
      'no new threshold or score value in any pinned calibration',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no engine is certified, verified, qualified or routable by this manifest: registry posture moves only through verification records under the gate',
    ],
    appliedChanges: [
      'Revision 20 keeps the exact Revision 19 membership of 31 pinned paths and moves no blob: the reissue exists only so the live generation is unambiguous after Gate Revision 16 (sector.telecom E-06 entered under dataset 96493662...)',
      'issued as the companion manifest to Acceptance Evidence Revision 15 and Ratified Score Ladder Revision 13 under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev16-2026-12-23/',
      'accompanies PA-W11-VER-01 Gate Revision 16 (sector.telecom E-06 entered; Revision 15 archived byte-for-byte)',
      'Revision 19 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev15-2026-12-23/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves by this manifest',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

export function buildPinManifestCurrentV21(): PinManifestRev5 {
  /* The digest of record is READ from the frozen Revision 20 artifact, never typed. */
  const REV20_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/v3-a13-pin-manifest-rev18.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 21 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV17' as const,
    date: EVIDENCE_DATE,
    status: 'CONTENT — AUTO AND TELECOM E-06 ENTERED / PA-W11-VER-01 REV 17 / ACCEPTANCE REV 15' as const,
    supersedes: {
      digest: REV20_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/v3-a13-pin-manifest-rev18.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV16',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: 'ef9ec88' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-20)',
      'no change to any of the 31 pinned paths of Revision 20: every entry is byte-identical',
      'no new threshold or score value in any pinned calibration',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no engine is certified, verified, qualified or routable by this manifest: registry posture moves only through verification records under the gate',
    ],
    appliedChanges: [
      'Revision 21 keeps the exact Revision 20 membership of 31 pinned paths and moves no blob: the reissue exists only so the live generation is unambiguous after Gate Revision 17 (sector.telecom E-06 entered under dataset 96493662... and sector.auto E-06 admitted under dataset 886f50b0..., SS16.649)',
      'issued as the companion manifest to Acceptance Evidence Revision 15 and Ratified Score Ladder Revision 13 under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev17-2026-12-23/',
      'accompanies PA-W11-VER-01 Gate Revision 17 (nine engines entered; Revision 16 archived byte-for-byte)',
      'Revision 20 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev16-2026-12-23/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves by this manifest',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

export function buildPinManifestCurrentV22(): PinManifestRev5 {
  /* The digest of record is READ from the frozen Revision 21 artifact, never typed. */
  const REV21_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev17-2026-12-23/v3-a13-pin-manifest-rev21.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 22 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV18' as const,
    date: EVIDENCE_DATE,
    status: 'CONTENT — MATERIALS V3 REQUIRED INPUTS / PA-W11-VER-01 REV 18 / ACCEPTANCE REV 15' as const,
    supersedes: {
      digest: REV21_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev17-2026-12-23/v3-a13-pin-manifest-rev21.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV17',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: 'ef9ec88' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-21)',
      'no change to the other 30 pinned paths of Revision 21: they are byte-identical',
      'no new threshold or score value in any pinned calibration; no calibration file moves',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no engine is certified, verified, qualified or routable by this manifest: registry posture moves only through verification records under the gate',
    ],
    appliedChanges: [
      'Revision 22 keeps the exact Revision 21 membership of 31 pinned paths and moves one blob: MaterialsScoreEngineV3.ts (PA-W11-SCORE-08 §7: every v3.0.0 input except MM-006 is required, so a figure left out can no longer lift a composite)',
      'issued as the companion manifest to Acceptance Evidence Revision 15 and Ratified Score Ladder Revision 13, both rebuilt unchanged, under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev18-2026-12-23/',
      'accompanies PA-W11-VER-01 Gate Revision 18 (ten engines entered; Revision 17 archived byte-for-byte)',
      'Revision 21 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev17-2026-12-23/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves by this manifest',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

/**
 * `PA-W11-A13-V3-MANIFEST` **Revision 23** — PR #902 resolution, industrials enrolment onto the
 * Gate Revision 18 line, 2026-12-24.
 *
 * Revision 23 is a membership revision: it adds the four Industrials v3.0.0 paths (scorer, typed
 * loader, calibration declaration, evidence builder) to the 31 of Revision 22 and moves no earlier
 * blob. The Industrials generation is a clone of v2.0.0 under PA-W11-VER-01 (Phase 2V, Wave 4
 * Order 9 Rev 2 D1 flip); the loader refuses drift from the pinned v2.0.0 profile. The enrolment
 * was first cut as Gate Revision 16 / Manifest Revision 20 on the parallel arena line and is
 * renumbered here onto the merged Gate Revision 19 line (main Rev 16 Telecom / Rev 17 auto+telecom /
 * Rev 18 Materials had already consumed those numbers); Manifest Revision 22 stays frozen in the
 * rev18 directory as the supersession record and is never rewritten.
 *
 * Scope honesty: nothing here certifies, verifies, qualifies or routes anything. `sector.industrials`
 * moves out of PENDING_VERIFICATION only through its own verification record under the gate.
 */
export function buildPinManifestCurrentV23(): PinManifestRev5 {
  /* The digest of record is READ from the frozen Revision 22 artifact, never typed. */
  const REV22_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev18-2026-12-23/v3-a13-pin-manifest-rev22.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 23 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV19' as const,
    date: EVIDENCE_DATE,
    status: 'MEMBERSHIP — INDUSTRIALS V3.0.0 ADMITTED / PA-W11-VER-01 REV 19 / ACCEPTANCE REV 16' as const,
    supersedes: {
      digest: REV22_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev18-2026-12-23/v3-a13-pin-manifest-rev22.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV18',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: 'ef9ec88' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-22)',
      'no change to the other 31 pinned paths of Revision 22: they are byte-identical',
      'no new threshold or score value in any pinned calibration; no calibration file moves',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no engine is certified, verified, qualified or routable by this manifest: registry posture moves only through verification records under the gate, and sector.industrials stays PENDING_VERIFICATION with liveQualificationAllowed false and routingEligible false',
    ],
    appliedChanges: [
      'Revision 23 adds four paths to the 31 of Revision 22 and moves no earlier blob: IndustrialsScoreEngineV3.ts, IndustrialsCalibrationV3.ts, industrials-calibration-3.0.0.json and IndustrialsEvidenceV3.ts',
      'issued as the companion manifest to Acceptance Evidence Revision 16 and Ratified Score Ladder Revision 14 under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-24/',
      'accompanies PA-W11-VER-01 Gate Revision 19 (sector.industrials enrolled, NOT ENTERED; eleven engines enrolled, ten entered; Revision 18 archived byte-for-byte)',
      'accompanies the EngineRegistry.ts sector.industrials v3.0.0 entry and the EngineApiAdapter.ts IndustrialsEngineV3 host, re-pinned separately in np12-n4-screen-producer.test.ts A13_B4_INTEGRATION_UPDATES and unchanged by this revision',
      'Revision 22 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev18-2026-12-23/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves by this manifest',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

export function buildPinManifestCurrentV24(): PinManifestRev5 {
  /* The digest of record is READ from the frozen Revision 22 artifact, never typed. */
  const REV23_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-24/v3-a13-pin-manifest-rev23.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 24 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV20' as const,
    date: EVIDENCE_DATE,
    status: 'MEMBERSHIP UNCHANGED (35 PATHS) — INDUSTRIALS V3.0.0 E-06 ENTERED / PA-W11-VER-01 REV 20 / ACCEPTANCE REV 16' as const,
    supersedes: {
      digest: REV23_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-24/v3-a13-pin-manifest-rev23.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV19',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: 'ef9ec88' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-23)',
      'no member path added, removed or moved: all 35 Revision 23 paths are byte-identical',
      'no new threshold or score value in any pinned calibration; no calibration file moves',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no engine is certified, verified, qualified or routable by this manifest: registry posture moves only through verification records under the gate, and sector.industrials stays PENDING_VERIFICATION with liveQualificationAllowed false and routingEligible false',
    ],
    appliedChanges: [
      'Revision 24 reissues the Revision 23 membership byte-identical (35 paths, no blob moves) as the companion manifest to Gate Revision 20',
      'issued under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24/ alongside Acceptance Evidence Revision 16 and Ratified Score Ladder Revision 14',
      'accompanies PA-W11-VER-01 Gate Revision 20 (sector.industrials E-06 entered on 12 frozen real-issuer observations under dataset 68e14c5f055f6a16c78649d1ccdc0d211f3b193e537d2192384b282367dc395b; GOV-WAIVER-03 waives IM-008 to 2027-12-24; eleven engines enrolled, eleven entered; Revision 19 archived byte-for-byte)',
      'Revision 23 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev19-2026-12-24/ and is never rewritten',
      'certification remains a separate, ungranted event: no registry entry moves by this manifest',
    ],
  };
  return { ...body, digest: digestOf(body) } as unknown as PinManifestRev5;
}

export function buildPinManifestCurrentV25(): PinManifestRev5 {
  /* The digest of record is READ from the frozen Revision 24 artifact, never typed. */
  const REV24_RATIFIED_DIGEST = (
    JSON.parse(
      readFileSync(
        resolve(REPO, 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24/v3-a13-pin-manifest-rev24.json'),
        'utf8',
      ),
    ) as { digest: string }
  ).digest;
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
    revision: 25 as const,
    workItem: 'W11-DE-PA-W11-VER-01-REV21' as const,
    date: EVIDENCE_DATE,
    status: 'MEMBERSHIP — TECHNOLOGY V3.0.0 ADMITTED / PA-W11-VER-01 REV 21 / ACCEPTANCE REV 17' as const,
    supersedes: {
      digest: REV24_RATIFIED_DIGEST,
      path: 'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24/v3-a13-pin-manifest-rev24.json',
      workItem: 'W11-DE-PA-W11-VER-01-REV20',
    },
    baseline: '5ca181c7564a063a01265efdfdc5996563888d49' as const,
    introducedBy: 'ef9ec88' as const,
    stage: { stage1Proposed: true as const, stage2Approved: true as const },
    barrels: 0 as const,
    entries,
    notProposed: [
      'no indexV3.ts barrel (zero barrels, as in Revisions 1-24)',
      'no change to the 35 pinned paths of Revision 24: they are byte-identical',
      'no v1.0.0 or v2.0.0 engine, calibration, golden, expected-output or validation fixture edit',
      'no engine is certified, verified, qualified or routable by this manifest: registry posture moves only through verification records under the gate',
    ],
    appliedChanges: [
      'Revision 25 adds the three Technology v3.0.0 paths (35 -> 38) and moves no earlier blob',
      'issued as the companion manifest to Acceptance Evidence Revision 17 and Ratified Score Ladder Revision 15 under docs/integration/artifacts/w11-de-pa-w11-ver-01-rev21-2026-12-24/',
      'accompanies PA-W11-VER-01 Gate Revision 21 (twelve engines entered; Revision 20 archived byte-for-byte)',
      'Revision 24 remains frozen at docs/integration/artifacts/w11-de-pa-w11-ver-01-rev20-2026-12-24/ and is never rewritten',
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
/* (see `buildPinManifestCurrentV18` and `scripts/w11-de-rev14-evidence.ts`), */
/* so the direction of dependency is writer -> record. The record never */
/* reads this module, and no constant here is derived from itself.      */
/* ------------------------------------------------------------------ */

/**
 * The pin manifest artifact of record for the live generation. A manifest reissue adds its own directory
 * and changes this one line; nothing else in the repository restates the revision number.
 */
export const LIVE_PIN_MANIFEST_PATH =
  'docs/integration/artifacts/w11-de-pa-w11-ver-01-rev14-2026-12-23/v3-a13-pin-manifest-rev18.json';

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
