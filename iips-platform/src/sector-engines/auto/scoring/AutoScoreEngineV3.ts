/**
 * Auto Score Engine v3.0.0 — `G-3.Auto`, score instrument `PA-W11-SCORE-09` (2026-12-23).
 *
 * What changed against v2.0.0:
 *  - `AU-007` is removed (`PA-PH-A-18`): profitability is 100 % `AU-004`, pillar weights unchanged.
 *    A supplied `AU-007` is ignored.
 *  - The segment is required and must be `oem` or `supplier`. v2.0.0 scored without one.
 *  - `AU-001` is refused for a supplier in any form. v2.0.0 scored it when nothing was declared.
 *  - A negative `AU-008` is refused. v2.0.0 scored it as the best leverage band.
 *
 * Preserved from v2.0.0: the seven surviving ladders, one weight set for both segments, the explicit
 * left-to-right summation, rounding at the composite only, and the `PA-B4-NA-01` supplier treatment
 * (quality = `AU-005`, valuation omitted, the other weights ÷ 0.90). Every other missing input is an
 * error: nothing is clamped, defaulted or renormalised away, `AU-002` included.
 */
import type { AutoInput } from '../metrics/AutoMetrics';
import { AUTO_V3_FIELDS, type AutoCalibrationProfileV3, type AutoV3Field } from '../calibration/AutoCalibrationV3';

export type AutoSegmentV3 = 'oem' | 'supplier';

export interface AutoPillarsV3 {
  readonly quality: number;
  readonly growth: number;
  readonly risk: number;
  readonly profitability: number;
  readonly capitalEfficiency: number;
  /** `null` for a supplier: the pillar is omitted, not scored zero. */
  readonly valuation: number | null;
}

export interface AutoScoreResultV3 {
  readonly segment: AutoSegmentV3;
  readonly pillars: AutoPillarsV3;
  readonly composite: number;
  readonly notApplicableFields: readonly string[];
  readonly omittedPillars: readonly string[];
}

export interface AutoGuardContextV3 {
  readonly subSegment?: string;
  readonly notApplicableFields?: readonly string[];
}

const PILLAR_ORDER = ['quality', 'growth', 'risk', 'profitability', 'capitalEfficiency', 'valuation'] as const;

function r1h2e(x: number): number {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (frac === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
}

export class AutoScoreEngineV3 {
  constructor(private readonly calibration: AutoCalibrationProfileV3) {}

  band(field: AutoV3Field, value: number): number {
    const bands = this.calibration.bandScores[field];
    if (!bands) throw new Error(`unknown metric band: ${field}`);
    for (const [op, a, b, c] of bands as readonly (readonly [string, number, number, number?])[]) {
      if (op === 'lt' && value < a) return b;
      if (op === 'range' && value >= a && value < b) return c as number;
      if (op === 'gte' && value >= a) return b;
    }
    throw new Error(`no band for ${field} value ${value}`);
  }

  score(input: AutoInput, guard: AutoGuardContextV3 = {}): AutoScoreResultV3 {
    const raw = input as Record<string, unknown>;
    if (raw.__naGuard !== undefined) throw new Error('unsupported __naGuard: declare subSegment and notApplicableFields directly');
    const segment = resolveSegment([guard.subSegment, raw.subSegment, raw.subsegment, raw.segment]);
    const supplier = segment === 'supplier';
    this.checkNotApplicable(raw, guard, segment);

    const nums = {} as Record<AutoV3Field, number>;
    for (const field of AUTO_V3_FIELDS) {
      if (field === 'AU-001' && supplier) continue;
      const v = raw[field];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`missing-or-invalid required field ${field}: must be finite number`);
      }
      nums[field] = v;
    }
    if (nums['AU-001'] < 0) throw new Error(`invalid-negative AU-001: ${nums['AU-001']} must be >= 0`);
    if (nums['AU-002'] < 0 || nums['AU-002'] > 100) {
      throw new Error(`out-of-range AU-002: ${nums['AU-002']} must be within [0, 100]`);
    }
    if (nums['AU-008'] < 0) throw new Error(`invalid-negative AU-008: ${nums['AU-008']} must be >= 0`);

    const s = (field: AutoV3Field): number => this.band(field, nums[field]);
    const pillars: AutoPillarsV3 = {
      quality: supplier ? s('AU-005') : s('AU-001') * 0.5 + s('AU-005') * 0.5,
      growth: s('AU-002') * 0.5 + s('AU-003') * 0.5,
      risk: s('AU-008') * 0.6 + s('AU-006') * 0.4,
      profitability: s('AU-004'),
      capitalEfficiency: s('AU-006'),
      valuation: supplier ? null : s('AU-008') * 0.5 + s('AU-001') * 0.5,
    };

    const { weights } = this.calibration;
    const scored = PILLAR_ORDER.filter((name) => pillars[name] !== null);
    let divisor = 1;
    if (supplier) {
      divisor = 0;
      for (const name of scored) divisor += weights[name];
    }
    // Option-A: explicit left-to-right summation, no reduce().
    let composite = 0;
    for (const name of scored) composite += (pillars[name] as number) * (weights[name] / divisor);

    return {
      segment,
      pillars,
      composite: r1h2e(composite),
      notApplicableFields: supplier ? ['AU-001'] : [],
      omittedPillars: supplier ? ['valuation'] : [],
    };
  }

  /** `AU-001` is the only field that may be NOT_APPLICABLE, and for a supplier it must be declared. */
  private checkNotApplicable(raw: Record<string, unknown>, guard: AutoGuardContextV3, segment: AutoSegmentV3): void {
    const declared = new Set<string>();
    for (const list of [guard.notApplicableFields, raw.notApplicableFields]) {
      if (list === undefined) continue;
      if (!Array.isArray(list)) throw new Error('notApplicableFields must be an array');
      for (const field of list) {
        if (field !== 'AU-001') throw new Error(`unauthorized-na-field: ${String(field)} may not be NOT_APPLICABLE on sector.auto v3`);
        declared.add(field);
      }
    }
    if (segment === 'oem') {
      if (declared.size > 0) throw new Error('na-field-not-permitted-for-subsector: AU-001 is required for oem');
      return;
    }
    if (raw['AU-001'] !== undefined) throw new Error('na-field-value-contradiction: AU-001 may not be supplied for a supplier');
    if (declared.size === 0) throw new Error("na-guard-required: subSegment=supplier requires notApplicableFields=['AU-001']");
  }
}

function resolveSegment(selectors: readonly unknown[]): AutoSegmentV3 {
  const found = new Set<string>();
  for (const value of selectors) {
    if (value === undefined) continue;
    if (typeof value !== 'string') throw new Error('invalid subSegment selector type');
    found.add(value.trim().toLowerCase());
  }
  if (found.size === 0) throw new Error('selector-missing: subSegment must be oem or supplier');
  if (found.size > 1) throw new Error(`classification-contradiction: subSegment aliases disagree (${[...found].join(' vs ')})`);
  const [segment] = found;
  if (segment !== 'oem' && segment !== 'supplier') throw new Error(`unresolved auto subSegment: ${segment}`);
  return segment;
}
