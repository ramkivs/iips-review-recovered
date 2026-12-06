/**
 * Telecom Score Engine v2.0.0 — IES-016 v2.0 (PA-B4-CAL-051 + PA-B4-NA-GUARD).
 * Zero NA rules exist on sector.telecom; all 8 TL-001..TL-008 fields are strictly required and finite,
 * and TL-005 (Debt/EBITDA) must be >= 0 with corrected descending calibration.
 */
import type { TelecomInput } from '../metrics/TelecomMetrics';
import type { TelecomCalibrationProfileV2 } from '../calibration/TelecomCalibrationV2';

function r1h2e(x: number): number {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (frac === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
}

export interface TelecomPillarsV2 {
  quality: number;
  growth: number;
  risk: number;
  profitability: number;
  capitalEfficiency: number;
  valuation: number;
}

export interface TelecomScoreResultV2 {
  pillars: TelecomPillarsV2;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
}

export interface TelecomGuardContextV2 {
  readonly notApplicableFields?: readonly string[];
}

interface RawNaGuardPayload {
  readonly schemaVersion?: unknown;
  readonly notApplicableFields?: unknown;
}

const REQUIRED_FIELDS = ['TL-001', 'TL-002', 'TL-003', 'TL-004', 'TL-005', 'TL-006', 'TL-007', 'TL-008'] as const;

export class TelecomScoreEngineV2 {
  constructor(private readonly calibration: TelecomCalibrationProfileV2) {}

  band(metricId: string, value: number): number {
    const bands = this.calibration.bandScores[metricId] as unknown as Array<string | number>[];
    if (!bands) throw new Error(`unknown metric band: ${metricId}`);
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

  score(input: TelecomInput, guard?: TelecomGuardContextV2): TelecomScoreResultV2 {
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

    const s1 = this.band('TL-001', nums['TL-001']);
    const s2 = this.band('TL-002', nums['TL-002']);
    const s3 = this.band('TL-003', nums['TL-003']);
    const s4 = this.band('TL-004', nums['TL-004']);
    const s5 = this.band('TL-005', nums['TL-005']);
    const s6 = this.band('TL-006', nums['TL-006']);
    const s7 = this.band('TL-007', nums['TL-007']);
    const s8 = this.band('TL-008', nums['TL-008']);

    const quality = s1 * 0.6 + s7 * 0.4;
    const growth = s2 * 0.55 + s3 * 0.45;
    const risk = s5 * 0.6 + s8 * 0.4;
    const profitability = s4 * 0.5 + s6 * 0.5;
    const capitalEfficiency = s6;
    const valuation = s8 * 0.5 + s2 * 0.5;

    const pillars: TelecomPillarsV2 = {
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

  private validateNoNaRules(raw: Record<string, unknown>, guard?: TelecomGuardContextV2): void {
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
