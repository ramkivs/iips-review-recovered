/**
 * Technology Score Engine v3.0.0 — IT services only (user decision, 2026-12-23).
 *
 * What changed against v1.0.0:
 *  - The archetype multiplier on the risk weight is removed. The archetype is not read.
 *  - The subsegment is required and must be `it-services`. v1.0.0 fell back to `software-saas`.
 *  - A missing input is refused. v1.0.0 shared its weight out, and scored an empty pillar as 0.
 *  - `recurringRevenuePct` (`TM-006`) and `nrr` (`TM-007`) must be declared NOT_APPLICABLE; quality is
 *    then gross margin alone. `rdIntensity` (`TM-009`) and `usageGrowth` (`TM-012`) are not read;
 *    growth is revenue growth alone.
 *  - A negative debt/EBITDA, or an EV/EBITDA of zero or less, is refused. v1.0.0 gave both the best band.
 *
 * Kept from v1.0.0: the bands, the within-pillar proportions of the metrics that remain, the pillar
 * weights, half-to-even rounding of the composite only, and the leverage cap (debt/EBITDA at or above the
 * alert limits the verdict to Watch).
 */
import {
  TECHNOLOGY_V3_FIELDS,
  TECHNOLOGY_V3_PILLARS,
  type TechnologyCalibrationProfileV3,
  type TechnologyV3Metric,
  type TechnologyV3Pillar,
} from '../calibration/TechnologyCalibrationV3';

export const TECHNOLOGY_V3_NOT_APPLICABLE = Object.freeze(['nrr', 'recurringRevenuePct'] as const);

export interface TechnologyScoreResultV3 {
  readonly subsegment: string;
  readonly pillars: Readonly<Record<TechnologyV3Pillar, number>>;
  readonly composite: number;
  readonly verdict: string;
  readonly overridesApplied: readonly string[];
  readonly notApplicableFields: readonly string[];
  readonly omittedPillars: readonly string[];
}

/** Permitted input range, both ends included. EV/EBITDA must also be above zero. */
const LIMITS: Partial<Record<TechnologyV3Metric, readonly [number, number]>> = {
  'TM-001': [-Infinity, 100],
  'TM-003': [0, Infinity],
  'TM-004': [0, Infinity],
  'TM-008': [-Infinity, 100],
  'TM-010': [0, 100],
  'TM-011': [0, Infinity],
};

function r1h2e(x: number): number {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (frac === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
}

export class TechnologyScoreEngineV3 {
  constructor(private readonly calibration: TechnologyCalibrationProfileV3) {}

  /** Lower bound included, upper bound excluded. */
  band(metric: TechnologyV3Metric, value: number): number {
    for (const [op, a, b, c] of this.calibration.bandScores[metric] as readonly (readonly [string, number, number, number?])[]) {
      if (op === 'lt' && value < a) return b;
      if (op === 'range' && value >= a && value < b) return c as number;
      if (op === 'gte' && value >= a) return b;
    }
    throw new Error(`no band for ${metric} value ${value}`);
  }

  score(raw: Readonly<Record<string, unknown>>): TechnologyScoreResultV3 {
    this.checkSubsegment(raw);
    checkNotApplicable(raw);

    const s = {} as Record<TechnologyV3Metric, number>;
    for (const metric of Object.keys(TECHNOLOGY_V3_FIELDS) as TechnologyV3Metric[]) {
      const field = TECHNOLOGY_V3_FIELDS[metric];
      const v = raw[field];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`missing-or-invalid required field ${field} (${metric}): must be finite number`);
      }
      const [min, max] = LIMITS[metric] ?? [-Infinity, Infinity];
      if (v < min || v > max || (metric === 'TM-004' && v === 0)) throw new Error(`out-of-range ${field} (${metric}): ${v}`);
      s[metric] = this.band(metric, v);
    }

    const pillars: Record<TechnologyV3Pillar, number> = {
      quality: s['TM-008'],
      growth: s['TM-002'],
      risk: s['TM-003'] * 0.4 + s['TM-010'] * 0.34 + s['TM-011'] * 0.25,
      profitability: s['TM-001'] * 0.5 + s['TM-008'] * 0.5,
      capitalEfficiency: s['TM-005'],
      valuation: s['TM-004'],
    };
    // Explicit left-to-right summation, so the result is reproducible to the last bit.
    let sum = 0;
    for (const pillar of TECHNOLOGY_V3_PILLARS) sum += pillars[pillar] * this.calibration.weights[pillar];
    const composite = r1h2e(sum);

    const bands = [...this.calibration.verdictMapping].sort((a, b) => b.min - a.min);
    const watch = bands.findIndex((band) => band.verdict === 'Watch');
    let rank = bands.findIndex((band) => composite >= band.min);
    const overridesApplied: string[] = [];
    if ((raw.debtEbitda as number) >= this.calibration.leverageAlert) {
      overridesApplied.push('leverage-breach');
      rank = Math.max(rank, watch); // a cap: a worse verdict is never raised
    }

    return {
      subsegment: this.calibration.subsegment,
      pillars,
      composite,
      verdict: bands[rank]!.verdict,
      overridesApplied,
      notApplicableFields: [...TECHNOLOGY_V3_NOT_APPLICABLE],
      omittedPillars: [],
    };
  }

  private checkSubsegment(raw: Readonly<Record<string, unknown>>): void {
    if (raw.subsegments !== undefined || raw.subsegmentDominant !== undefined) {
      throw new Error('unsupported multi-subsegment input: v3.0.0 scores one it-services issuer');
    }
    const declared = [raw.subsegment, raw.subSegment].filter((value) => value !== undefined);
    if (declared.length === 0) throw new Error('selector-missing: subsegment must be it-services');
    for (const value of declared) {
      if (typeof value !== 'string' || value.trim().toLowerCase() !== this.calibration.subsegment) {
        throw new Error(`subsegment-not-supported: v3.0.0 scores ${this.calibration.subsegment} only (got ${String(value)})`);
      }
    }
  }
}

/** Both fields must be declared, with no value alongside; nothing else may be. */
function checkNotApplicable(raw: Readonly<Record<string, unknown>>): void {
  if (raw.__naGuard !== undefined) throw new Error('unsupported __naGuard: declare notApplicableFields directly');
  const list = raw.notApplicableFields;
  const expected = TECHNOLOGY_V3_NOT_APPLICABLE.join(', ');
  if (!Array.isArray(list)) throw new Error(`na-guard-required: it-services requires notApplicableFields = [${expected}]`);
  for (const field of list) {
    if (!(TECHNOLOGY_V3_NOT_APPLICABLE as readonly unknown[]).includes(field)) {
      throw new Error(`unauthorized-na-field: ${String(field)} may not be NOT_APPLICABLE on sector.technology v3`);
    }
  }
  for (const field of TECHNOLOGY_V3_NOT_APPLICABLE) {
    if (!list.includes(field)) throw new Error(`na-guard-required: it-services requires notApplicableFields = [${expected}]`);
    if (raw[field] !== undefined && raw[field] !== null) {
      throw new Error(`na-field-value-contradiction: ${field} may not be supplied and NOT_APPLICABLE`);
    }
  }
}
