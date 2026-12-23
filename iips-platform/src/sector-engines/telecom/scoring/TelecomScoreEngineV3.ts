/**
 * Telecom Score Engine v3.0.0 — local build, 2026-12-23 (IES-016 v3.0).
 *
 * Deltas against v2.0.0, and only these:
 *  - `TL-007` (network quality) is removed: it is not a required field, has
 *    no band family, and a supplied value is ignored (it cannot move any
 *    pillar or the composite). `quality = s(TL-001)` (100%).
 *  - `valuation = s(TL-008)` (100%); `TL-002` no longer feeds the valuation
 *    pillar. `TL-002` is banded in MILLIONS of subscribers.
 *  - `TL-006` is banded on `<0:40 / 0-3:60 / 3-6:75 / >=6:90`.
 *  - `TL-005` is carried forward verbatim from v2.0.0 (51-A descending;
 *    non-finite / `< 0` rejected; `debtEbitda` cross-check unchanged).
 *
 * Top-level pillar weights (including the segment maps) are carried forward
 * from v2.0.0 unchanged. Zero NA rules exist on sector.telecom, as in v2.0.0.
 * Missing or non-finite required inputs fail closed — never defaulted.
 */
import type { TelecomInput } from '../metrics/TelecomMetrics';
import type { TelecomCalibrationProfileV3 } from '../calibration/TelecomCalibrationV3';

function r1h2e(x: number): number {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (frac === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
}

export interface TelecomPillarsV3 {
  quality: number;
  growth: number;
  risk: number;
  profitability: number;
  capitalEfficiency: number;
  valuation: number;
}

export interface TelecomScoreResultV3 {
  pillars: TelecomPillarsV3;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
}

export interface TelecomGuardContextV3 {
  readonly notApplicableFields?: readonly string[];
}

interface RawNaGuardPayload {
  readonly schemaVersion?: unknown;
  readonly notApplicableFields?: unknown;
}

/** TL-007 is deliberately absent: removed in v3.0.0. */
const REQUIRED_FIELDS = ['TL-001', 'TL-002', 'TL-003', 'TL-004', 'TL-005', 'TL-006', 'TL-008'] as const;

export class TelecomScoreEngineV3 {
  constructor(private readonly calibration: TelecomCalibrationProfileV3) {}

  band(metricId: string, value: number): number {
    const bands = this.calibration.bandScores[metricId] as unknown as Array<string | number>[] | undefined;
    if (!Array.isArray(bands)) throw new Error(`unknown metric band: ${metricId}`);
    for (const b of bands) {
      const op = b[0] as string;
      if (op === 'lt' && value < (b[1] as number)) return b[2] as number;
      if (op === 'gte' && value >= (b[1] as number)) return b[2] as number;
      if (op === 'gt' && value > (b[1] as number)) return b[2] as number;
      if (op === 'range' && value >= (b[1] as number) && value < (b[2] as number)) return b[3] as number;
      if (op === 'range_inc' && value >= (b[1] as number) && value <= (b[2] as number)) return b[3] as number;
    }
    throw new Error(`no band for ${metricId} value ${value}`);
  }

  score(input: TelecomInput, guard?: TelecomGuardContextV3): TelecomScoreResultV3 {
    const raw = input as Record<string, unknown>;
    this.validateNoNaRules(raw, guard);

    const nums: Record<string, number> = {};
    for (const field of REQUIRED_FIELDS) {
      const v = raw[field];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`missing-or-invalid required field ${field}: must be finite number`);
      }
      nums[field] = v;
    }
    if (nums['TL-005'] < 0) {
      throw new Error(`invalid-negative-debt-ebitda: TL-005=${nums['TL-005']} must be >= 0`);
    }
    if (raw.debtEbitda !== undefined) {
      if (typeof raw.debtEbitda !== 'number' || !Number.isFinite(raw.debtEbitda) || raw.debtEbitda < 0) {
        throw new Error(`invalid-debt-ebitda: debtEbitda must be finite >= 0`);
      }
      if (raw.debtEbitda !== nums['TL-005']) {
        throw new Error(`contradictory-debt-ebitda: TL-005 (${nums['TL-005']}) !== debtEbitda (${raw.debtEbitda})`);
      }
    }

    // TL-007 is not read: removed in v3.0.0. A supplied value is ignored.
    const s1 = this.band('TL-001', nums['TL-001']);
    const s2 = this.band('TL-002', nums['TL-002']);
    const s3 = this.band('TL-003', nums['TL-003']);
    const s4 = this.band('TL-004', nums['TL-004']);
    const s5 = this.band('TL-005', nums['TL-005']);
    const s6 = this.band('TL-006', nums['TL-006']);
    const s8 = this.band('TL-008', nums['TL-008']);

    const quality = s1;
    const growth = s2 * 0.55 + s3 * 0.45;
    const risk = s5 * 0.6 + s8 * 0.4;
    const profitability = s4 * 0.5 + s6 * 0.5;
    const capitalEfficiency = s6;
    const valuation = s8;

    const pillars: TelecomPillarsV3 = {
      quality,
      growth,
      risk,
      profitability,
      capitalEfficiency,
      valuation,
    };

    const weights = this.resolveWeights(raw);
    const pillarValues = [
      pillars.quality,
      pillars.growth,
      pillars.risk,
      pillars.profitability,
      pillars.capitalEfficiency,
      pillars.valuation,
    ];
    const weightValues = [
      weights.quality,
      weights.growth,
      weights.risk,
      weights.profitability,
      weights.capitalEfficiency,
      weights.valuation,
    ];
    let compositeRaw = 0;
    for (let i = 0; i < pillarValues.length; i++) {
      compositeRaw += pillarValues[i] * weightValues[i];
    }
    const composite = r1h2e(compositeRaw);

    return {
      pillars,
      composite,
      notApplicableFields: Object.freeze([]),
      omittedPillars: Object.freeze([]),
    };
  }

  private validateNoNaRules(raw: Record<string, unknown>, guard?: TelecomGuardContextV3): void {
    const rawGuard = raw.__naGuard as RawNaGuardPayload | undefined;
    if (rawGuard !== undefined) {
      if (typeof rawGuard !== 'object' || rawGuard === null || rawGuard.schemaVersion !== 'b4-na-guard/2.0.0') {
        throw new Error('invalid __naGuard schemaVersion');
      }
      if (!Array.isArray(rawGuard.notApplicableFields) || rawGuard.notApplicableFields.length > 0) {
        throw new Error(`unauthorized-na-field: sector.telecom allows zero NOT_APPLICABLE fields`);
      }
    }
    const directNa = guard?.notApplicableFields ?? (raw.notApplicableFields as unknown);
    if (directNa !== undefined) {
      if (!Array.isArray(directNa) || directNa.length > 0) {
        throw new Error(`unauthorized-na-field: sector.telecom allows zero NOT_APPLICABLE fields`);
      }
    }
  }

  private resolveWeights(raw: Record<string, unknown>) {
    if (this.calibration.weights) {
      return this.calibration.weights;
    }
    const segKey = typeof raw.segment === 'string' ? raw.segment : 'integrated';
    const seg = this.calibration.segments[segKey] ?? Object.values(this.calibration.segments)[0];
    if (seg?.weights) return seg.weights;
    return { quality: 0.22, growth: 0.18, risk: 0.2, profitability: 0.2, capitalEfficiency: 0.1, valuation: 0.1 };
  }
}
