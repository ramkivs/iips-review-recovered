/**
 * W11-DE — the `sector.materials` form of exit criterion `V-12` (plan decision D4, `PA-W11-VER-01`
 * Revision 13).
 *
 * The common `V-12` requires that no observation scores higher under `v3` than under `v1.0.0`. Materials
 * `v3.0.0` applies ratified changes that raise some real scores, so for this engine the rule is:
 *   1. zero higher `v3.0.0` cells on the ladders the ratified changes leave unraised;
 *   2. every composite increase reconstructed, observation by observation, from the ratified changes below.
 * Whatever the changes do not explain is the residual. A score that rose with a residual above zero fails.
 *
 * The reconstruction does not call the `v3` scorer. The re-banded `v3.0.0` ladders are transcribed here from
 * `PA-W11-SCORE-08` §4; the other ladders, the weights and the archetype multipliers are read from the
 * frozen `v1.0.0` calibration. Both real engines then run on the same inputs and must equal the
 * reconstruction cell by cell, pillar by pillar and at the composite.
 */
import {
  loadMaterialsCalibration,
  type MaterialsCalibrationProfile,
} from '../../src/sector-engines/materials/calibration/MaterialsCalibration';
import {
  loadMaterialsCalibrationV3,
  type MaterialsCalibrationProfileV3,
} from '../../src/sector-engines/materials/calibration/MaterialsCalibrationV3';
import { MaterialsScoreEngine } from '../../src/sector-engines/materials/scoring/MaterialsScoreEngine';
import { MaterialsScoreEngineV3 } from '../../src/sector-engines/materials/scoring/MaterialsScoreEngineV3';

export const MATERIALS_SUBSEGMENTS = ['steel', 'cement', 'aluminium', 'diversified'] as const;
export const MATERIALS_ARCHETYPES = ['integrated', 'producer', 'processor', 'hybrid'] as const;
/** The seven `v3.0.0` band families. `MM-007` is removed (`PA-PH-A-19`). */
export const MATERIALS_V3_METRICS = ['MM-001', 'MM-002', 'MM-003', 'MM-004', 'MM-005', 'MM-006', 'MM-008'] as const;

export type MaterialsV12RuleId =
  | 'MM-007-REMOVAL'
  | 'MM-002-LADDER'
  | 'MM-004-LADDER'
  | 'MM-005-LADDER'
  | 'MM-008-LADDER'
  | 'VALUATION-MM-008-ONLY'
  | 'RENORMALISATION';

export interface MaterialsV12Rule {
  readonly id: MaterialsV12RuleId;
  readonly authority: string;
  /** Whether D4 lets this change raise a composite. A change that may only lower fails if it raises. */
  readonly mayRaise: boolean;
}

/** Applied one at a time, in this order; each line item is the composite movement that step causes. */
export const MATERIALS_V12_RATIFIED_CHANGES: readonly MaterialsV12Rule[] = Object.freeze([
  { id: 'MM-007-REMOVAL', authority: 'PA-PH-A-19, applied by PA-W11-SCORE-08 §2', mayRaise: true },
  { id: 'MM-002-LADDER', authority: 'PA-B4-CAL-059, ratified for v3 by PA-W11-SCORE-08 §4', mayRaise: true },
  { id: 'MM-004-LADDER', authority: 'PA-PH-A-06 §12.1(2) boundaries, PA-W11-SCORE-01 scores, PA-W11-SCORE-08 §4', mayRaise: true },
  /* Not one of the changes D4 names as raising. It is in the ratified ladder and only lowers. */
  { id: 'MM-005-LADDER', authority: 'PA-W11-SCORE-08 §4 (carried from v2.0.0)', mayRaise: false },
  { id: 'MM-008-LADDER', authority: 'binding PA-PH-A-06 §12.1(1), values PA-W11-SCORE-06, PA-W11-SCORE-08 §4', mayRaise: true },
  { id: 'VALUATION-MM-008-ONLY', authority: 'Option 59-Pillar-1 (PA-B4-CAL-059)', mayRaise: true },
  { id: 'RENORMALISATION', authority: 'plan decision D4', mayRaise: true },
]);

/** Ladders on which no `v3.0.0` cell may be higher than the `v1.0.0` cell. */
export const MATERIALS_V12_NO_HIGHER_LADDERS = ['MM-001', 'MM-003', 'MM-005', 'MM-006'] as const;

/** Lower-inclusive thresholds; `scores` has one more entry than `thresholds`. */
interface Ladder {
  readonly thresholds: readonly number[];
  readonly scores: readonly number[];
}

const ladder = (thresholds: readonly number[], scores: readonly number[]): Ladder => ({ thresholds, scores });

/*
 * The ladders the ratified changes re-band (`PA-W11-SCORE-08` §4). `MM-001`, `MM-003` and `MM-006` are not
 * re-banded, so the reconstruction keeps reading their `v1.0.0` ladders.
 */
export const MATERIALS_V3_RATIFIED_FLAT: Readonly<Record<string, Ladder>> = Object.freeze({
  'MM-004': ladder([8, 14, 20], [40, 60, 75, 90]),
  'MM-005': ladder([3, 5, 9], [90, 74.9, 60, 40]),
});

/** `diversified` has no volume ladder: its `MM-002` is `NOT_APPLICABLE`. */
export const MATERIALS_V3_RATIFIED_BY_SUBSEGMENT: Readonly<Record<string, Readonly<Record<string, Ladder>>>> =
  Object.freeze({
    'MM-002': {
      steel: ladder([2000, 5000, 12000], [40, 60, 75, 90]),
      cement: ladder([5000, 15000, 35000], [40, 60, 75, 90]),
      aluminium: ladder([400, 1000, 1800], [40, 60, 75, 90]),
    },
    'MM-008': {
      steel: ladder([5, 7.5, 10], [90, 75, 55, 35]),
      aluminium: ladder([5, 7.5, 10], [90, 75, 55, 35]),
      cement: ladder([8, 12, 16], [90, 75, 55, 35]),
      diversified: ladder([5, 8, 11], [90, 75, 55, 35]),
    },
  });

export interface MaterialsV12Inputs {
  readonly subsegment: string;
  readonly archetype: string;
  readonly notApplicableFields?: readonly string[];
  readonly 'MM-001'?: number;
  readonly 'MM-002'?: number;
  readonly 'MM-003'?: number;
  readonly 'MM-004'?: number;
  readonly 'MM-005'?: number;
  readonly 'MM-006'?: number;
  readonly 'MM-007'?: number;
  readonly 'MM-008'?: number;
}

export interface MaterialsV12Observation {
  readonly observationId: string;
  readonly inputs: MaterialsV12Inputs;
}

export interface MaterialsV12Row {
  readonly observationId: string;
  readonly subsegment: string;
  readonly archetype: string;
  readonly v1: number;
  readonly v3: number | null;
  readonly delta: number | null;
  /** Composite movement of each ratified change, applied cumulatively in the declared order. */
  readonly attribution: Readonly<Record<MaterialsV12RuleId, number>> | null;
  /** Movement caused by `v3.0.0` rounding each pillar. It is not one of the ratified changes. */
  readonly pillarRounding: number | null;
  /** `v3 - v1 - Σ attribution`: everything the ratified changes do not explain. */
  readonly residual: number | null;
  /** The `v3.0.0` refusal message. A refused observation has no score to compare. */
  readonly refusal: string | null;
  readonly failures: readonly string[];
  readonly status: 'PASS' | 'FAIL' | 'REFUSED';
}

export interface MaterialsV12Result {
  readonly criterion: 'V-12';
  readonly engineId: 'sector.materials';
  readonly ratifiedChanges: readonly MaterialsV12Rule[];
  readonly noHigherCellLadders: readonly string[];
  readonly ladderViolations: readonly string[];
  readonly rows: readonly MaterialsV12Row[];
  readonly status: 'PASS' | 'FAIL';
}

const PILLARS = ['quality', 'growth', 'risk', 'profitability', 'capitalEfficiency', 'valuation'] as const;
type Pillar = (typeof PILLARS)[number];
const V3_PILLAR_NAMES: Readonly<Record<Pillar, string>> = {
  quality: 'quality',
  growth: 'growth',
  risk: 'risk',
  profitability: 'profitability',
  capitalEfficiency: 'capital-efficiency',
  valuation: 'valuation',
};

/** Round-half-to-even to one decimal, as both scorers do. */
const r1h2e = (x: number): number => {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  if (scaled - floor === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
};
const tenths = (x: number): number => Math.round(x * 10);

const ladderCell = (l: Ladder, x: number): number => {
  let i = 0;
  while (i < l.thresholds.length && x >= (l.thresholds[i] as number)) i += 1;
  return l.scores[i] as number;
};

function tupleCell(bands: readonly unknown[], x: number): number {
  for (const b of bands as readonly (readonly [string, number, number, number?])[]) {
    const [op, a, second, third] = b;
    if (op === 'lt' && x < a) return second;
    if (op === 'gte' && x >= a) return second;
    if (op === 'gt' && x > a) return second;
    if (op === 'range' && x >= a && x < second) return third as number;
    if (op === 'range_inc' && x >= a && x <= second) return third as number;
  }
  throw new Error(`no band for value ${x}`);
}

const value = (inputs: MaterialsV12Inputs, metricId: string): number | undefined => {
  const v = (inputs as unknown as Record<string, unknown>)[metricId];
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
};

/** The composite under `v1.0.0` rules with the named ratified changes applied. */
function reconstruct(
  v1: MaterialsCalibrationProfile,
  inputs: MaterialsV12Inputs,
  applied: ReadonlySet<MaterialsV12RuleId>,
  roundPillars: boolean,
): { composite: number; pillars: Record<Pillar, number | null>; cells: Record<string, number | null> } {
  const cellOf = (metricId: string): number | null => {
    const x = value(inputs, metricId);
    if (x === undefined) return null;
    if (applied.has(`${metricId}-LADDER` as MaterialsV12RuleId)) {
      const bySubsegment = MATERIALS_V3_RATIFIED_BY_SUBSEGMENT[metricId];
      const l = bySubsegment ? bySubsegment[inputs.subsegment] : MATERIALS_V3_RATIFIED_FLAT[metricId];
      /* `diversified` has no volume ladder, so `v3.0.0` reads no `MM-002` cell for it. */
      return l === undefined ? null : ladderCell(l, x);
    }
    return tupleCell(v1.bandScores[metricId] as unknown[], x);
  };

  const cells: Record<string, number | null> = {};
  for (const metricId of [...MATERIALS_V3_METRICS, 'MM-007']) cells[metricId] = cellOf(metricId);
  const s = (metricId: string): number | null => cells[metricId] ?? null;

  const combine = (...parts: readonly (readonly [number | null, number])[]): number | null => {
    const present = parts.filter((p): p is readonly [number, number] => p[0] !== null);
    if (present.length === 0) return null;
    const weight = present.reduce((sum, [, w]) => sum + w, 0);
    return present.reduce((sum, [score, w]) => sum + score * w, 0) / weight;
  };

  const without007 = applied.has('MM-007-REMOVAL');
  const raw: Record<Pillar, number | null> = {
    quality: without007 ? s('MM-001') : combine([s('MM-001'), 0.6], [s('MM-007'), 0.4]),
    growth: combine([s('MM-002'), 0.5], [s('MM-003'), 0.5]),
    risk: without007 ? s('MM-005') : combine([s('MM-005'), 0.7], [s('MM-007'), 0.3]),
    profitability: combine([s('MM-003'), 0.5], [s('MM-004'), 0.5]),
    capitalEfficiency: combine([s('MM-006'), 1.0]),
    valuation: applied.has('VALUATION-MM-008-ONLY')
      ? s('MM-008')
      : combine([s('MM-008'), 0.6], [s('MM-002'), 0.4]),
  };
  const pillars = {} as Record<Pillar, number | null>;
  for (const p of PILLARS) pillars[p] = raw[p] === null ? null : roundPillars ? r1h2e(raw[p] as number) : raw[p];

  const segment = v1.segments[inputs.subsegment];
  const archetypeRisk = v1.archetypeRisk[inputs.archetype];
  if (!segment || archetypeRisk === undefined) {
    throw new Error(`unknown subsegment/archetype: ${inputs.subsegment}/${inputs.archetype}`);
  }
  const weights: Record<Pillar, number> = { ...segment.weights };
  weights.risk = weights.risk * archetypeRisk;

  let composite: number;
  if (applied.has('RENORMALISATION')) {
    /* An empty pillar leaves the composite, and the remaining weights are renormalised. */
    const present = PILLARS.filter((p) => pillars[p] !== null);
    const weightSum = present.reduce((sum, p) => sum + weights[p], 0);
    composite =
      weightSum === 0 ? 0 : r1h2e(present.reduce((sum, p) => sum + (pillars[p] as number) * weights[p], 0) / weightSum);
  } else {
    /* v1.0.0: an empty pillar scores 0 and the weights are used as they stand. */
    composite = r1h2e(PILLARS.reduce((sum, p) => sum + (pillars[p] ?? 0) * weights[p], 0));
  }
  return { composite, pillars, cells };
}

/** Every boundary of either calibration's ladder, approached from both sides, plus both extremes. */
function ladderProbes(a: readonly unknown[], b: readonly unknown[]): number[] {
  const edges = new Set<number>();
  for (const band of [...a, ...b] as readonly unknown[][]) {
    const bounds = band[0] === 'range' || band[0] === 'range_inc' ? [band[1], band[2]] : [band[1]];
    for (const edge of bounds) edges.add(edge as number);
  }
  return [0, 1e9, ...[...edges].flatMap((e) => [e - 1e-6, e, e + 1e-6])];
}

export function evaluateMaterialsV12(
  observations: readonly MaterialsV12Observation[],
  v3Calibration: MaterialsCalibrationProfileV3 = loadMaterialsCalibrationV3(),
): MaterialsV12Result {
  const v1Calibration = loadMaterialsCalibration();
  const engine1 = new MaterialsScoreEngine(v1Calibration);
  const engine3 = new MaterialsScoreEngineV3(v3Calibration);

  const ladderViolations: string[] = [];
  for (const metricId of MATERIALS_V12_NO_HIGHER_LADDERS) {
    const probes = ladderProbes(
      v1Calibration.bandScores[metricId] as unknown[],
      v3Calibration.bandScores[metricId] as unknown[],
    );
    const higher = probes.find((x) => engine3.band(metricId, x) > engine1.band(metricId, x));
    if (higher !== undefined) {
      ladderViolations.push(
        `higher-cell-on-unchanged-ladder: ${metricId} at ${higher} scores ${engine3.band(metricId, higher)} under v3.0.0 and ${engine1.band(metricId, higher)} under v1.0.0`,
      );
    }
  }

  const rows = observations.map((observation): MaterialsV12Row => {
    const { observationId, inputs } = observation;
    if (!(MATERIALS_SUBSEGMENTS as readonly string[]).includes(inputs.subsegment)) {
      throw new Error(`${observationId}: subsegment must be one of ${MATERIALS_SUBSEGMENTS.join(' | ')}`);
    }
    if (!(MATERIALS_ARCHETYPES as readonly string[]).includes(inputs.archetype)) {
      throw new Error(`${observationId}: archetype must be one of ${MATERIALS_ARCHETYPES.join(' | ')}`);
    }
    const failures: string[] = [];
    const row = { observationId, subsegment: inputs.subsegment, archetype: inputs.archetype, failures };

    const applied = new Set<MaterialsV12RuleId>();
    const start = reconstruct(v1Calibration, inputs, applied, false);
    const v1 = engine1.score(inputs as never).composite;
    if (tenths(v1) !== tenths(start.composite)) {
      failures.push(`v1.0.0 engine scored ${v1}; the frozen v1.0.0 reconstruction gives ${start.composite}`);
    }

    let scored: ReturnType<MaterialsScoreEngineV3['score']>;
    try {
      scored = engine3.score(inputs as never);
    } catch (error) {
      return {
        ...row,
        v1,
        v3: null,
        delta: null,
        attribution: null,
        pillarRounding: null,
        residual: null,
        refusal: (error as Error).message,
        status: failures.length > 0 ? 'FAIL' : 'REFUSED',
      };
    }

    const attribution = {} as Record<MaterialsV12RuleId, number>;
    let previous = start;
    let attributedTenths = 0;
    for (const rule of MATERIALS_V12_RATIFIED_CHANGES) {
      applied.add(rule.id);
      const next = reconstruct(v1Calibration, inputs, applied, false);
      const step = tenths(next.composite) - tenths(previous.composite);
      attribution[rule.id] = step / 10;
      attributedTenths += step;
      if (step > 0 && !rule.mayRaise) failures.push(`${rule.id} raised the composite; D4 does not let it`);
      previous = next;
    }
    const implemented = reconstruct(v1Calibration, inputs, applied, true);
    const pillarRounding = (tenths(implemented.composite) - tenths(previous.composite)) / 10;

    for (const metricId of MATERIALS_V3_METRICS) {
      const x = value(inputs, metricId);
      if (x === undefined) continue;
      const cell3 = engine3.band(metricId, x, inputs.subsegment);
      if (cell3 !== previous.cells[metricId]) {
        failures.push(`${metricId}=${x}: v3.0.0 cell ${cell3} is not the ratified cell ${String(previous.cells[metricId])}`);
      }
      if ((MATERIALS_V12_NO_HIGHER_LADDERS as readonly string[]).includes(metricId)) {
        const cell1 = engine1.band(metricId, x);
        if (cell3 > cell1) {
          failures.push(`higher-cell-on-unchanged-ladder: ${metricId}=${x} scores ${cell3} under v3.0.0 and ${cell1} under v1.0.0`);
        }
      }
    }
    for (const p of PILLARS) {
      const expected = implemented.pillars[p];
      const omitted = scored.notApplicablePillars.includes(V3_PILLAR_NAMES[p]);
      if (scored.pillars[p] !== (expected ?? 0) || omitted !== (expected === null)) {
        failures.push(`v3.0.0 ${p} pillar ${omitted ? 'omitted' : scored.pillars[p]} differs from the reconstruction ${expected ?? 'omitted'}`);
      }
    }
    const v3 = scored.composite;
    if (tenths(v3) !== tenths(implemented.composite)) {
      failures.push(`v3.0.0 composite ${v3} differs from the ratified reconstruction ${implemented.composite}`);
    }

    const deltaTenths = tenths(v3) - tenths(v1);
    const residualTenths = deltaTenths - attributedTenths;
    if (deltaTenths > 0 && residualTenths > 0) {
      failures.push(
        `unexplained-increase: +${(residualTenths / 10).toFixed(1)} of +${(deltaTenths / 10).toFixed(1)} is not reconstructed by the ratified changes (pillar rounding ${pillarRounding.toFixed(1)})`,
      );
    }

    return {
      ...row,
      v1,
      v3,
      delta: deltaTenths / 10,
      attribution,
      pillarRounding,
      residual: residualTenths / 10,
      refusal: null,
      status: failures.length > 0 ? 'FAIL' : 'PASS',
    };
  });

  return {
    criterion: 'V-12',
    engineId: 'sector.materials',
    ratifiedChanges: MATERIALS_V12_RATIFIED_CHANGES,
    noHigherCellLadders: MATERIALS_V12_NO_HIGHER_LADDERS,
    ladderViolations,
    rows,
    /* Refused rows are listed for `V-10`; `V-12` still needs at least one scored observation. */
    status:
      ladderViolations.length === 0 && rows.every((row) => row.status !== 'FAIL') && rows.some((row) => row.status === 'PASS')
        ? 'PASS'
        : 'FAIL',
  };
}

/** The per-observation attribution table, as Markdown. */
export function formatMaterialsV12Table(result: MaterialsV12Result): string {
  const signed = (x: number | null): string => (x === null ? '—' : x === 0 ? '0' : `${x > 0 ? '+' : ''}${x.toFixed(1)}`);
  const ids = result.ratifiedChanges.map((rule) => rule.id);
  const head = ['observation', 'v1.0.0', 'v3.0.0', 'delta', ...ids, 'pillar-rounding', 'residual', 'status'];
  const lines = [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`];
  for (const row of result.rows) {
    lines.push(
      `| ${[
        row.observationId,
        row.v1,
        row.v3 ?? '—',
        signed(row.delta),
        ...ids.map((id) => signed(row.attribution?.[id] ?? null)),
        signed(row.pillarRounding),
        signed(row.residual),
        row.status,
      ].join(' | ')} |`,
    );
  }
  const notes = [
    ...result.ladderViolations,
    ...result.rows.flatMap((row) => [
      ...row.failures.map((failure) => `${row.observationId}: ${failure}`),
      ...(row.refusal === null ? [] : [`${row.observationId}: v3-refused: ${row.refusal}`]),
    ]),
  ];
  if (notes.length > 0) lines.push('', ...notes.map((note) => `- ${note}`));
  lines.push('', `V-12 (sector.materials): ${result.status}`);
  return lines.join('\n');
}
