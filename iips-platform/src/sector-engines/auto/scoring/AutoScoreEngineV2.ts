/**
 * Auto Score Engine v2.0.0 — IES-017 v2.0 (PA-B4-CAL-055 Candidate 55-A + PA-B4-NA-01 Candidate AU-A).
 * Preserves IES-017 Option-A explicit left-to-right for-loop summation and uniform top-level weights
 * across oem and supplier subsegments; never clamps AU-002 or defaults missing inputs.
 */
import type { AutoInput } from '../metrics/AutoMetrics';
import type { AutoCalibrationProfileV2 } from '../calibration/AutoCalibrationV2';

function r1h2e(x: number): number {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (frac === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
}

function normaliseClassificationLocal(raw: string | null): string | null {
  if (raw === null) return null;
  const normalised = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalised === '' ? null : normalised;
}

export interface AutoPillarsV2 {
  quality: number;
  growth: number;
  risk: number;
  profitability: number;
  capitalEfficiency: number;
  valuation: number | null;
}

export interface AutoScoreResultV2 {
  pillars: AutoPillarsV2;
  activeScores: Readonly<Record<string, number>>;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
}

export interface AutoGuardContextV2 {
  readonly subSegment?: string | null;
  readonly notApplicableFields?: readonly string[];
}

const APPLICABLE_SUBSECTORS = new Set(['oem']);
const NA_SUBSECTORS = new Set(['supplier', 'auto-component', 'auto-components', 'components', 'tier-1', 'tier-2']);
const ALLOWED_NA_FIELDS = new Set(['AU-001']);
const ALL_NUMERIC_FIELDS = ['AU-001', 'AU-002', 'AU-003', 'AU-004', 'AU-005', 'AU-006', 'AU-007', 'AU-008'] as const;

export class AutoScoreEngineV2 {
  constructor(private readonly calibration: AutoCalibrationProfileV2) {}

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

  score(input: AutoInput, guard?: AutoGuardContextV2): AutoScoreResultV2 {
    const raw = input as Record<string, unknown>;
    const { notApplicableFields } = this.validateGuard(raw, guard);
    const au001IsNa = notApplicableFields.includes('AU-001');

    const nums: Record<string, number> = {};
    for (const field of ALL_NUMERIC_FIELDS) {
      if (field === 'AU-001' && au001IsNa) {
        if (raw[field] !== undefined) {
          throw new Error(`na-field-value-contradiction: AU-001 declared NOT_APPLICABLE but value was supplied`);
        }
        continue;
      }
      const v = raw[field];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`missing-or-invalid required field ${field}: must be finite number`);
      }
      nums[field] = v;
    }

    if (!au001IsNa && nums['AU-001'] < 0) {
      throw new Error(`invalid-negative AU-001: ${nums['AU-001']} must be >= 0`);
    }
    if (nums['AU-002'] < 0 || nums['AU-002'] > 100) {
      throw new Error(`out-of-range AU-002: ${nums['AU-002']} must be within [0, 100] (Option 4-A: no clamping)`);
    }
    if (raw.installedCapacity !== undefined) {
      if (typeof raw.installedCapacity !== 'number' || !Number.isFinite(raw.installedCapacity) || raw.installedCapacity <= 0) {
        throw new Error(`invalid installedCapacity: ${String(raw.installedCapacity)} must be finite > 0`);
      }
    }

    const sAu002 = this.band('AU-002', nums['AU-002']);
    const sAu003 = this.band('AU-003', nums['AU-003']);
    const sAu004 = this.band('AU-004', nums['AU-004']);
    const sAu005 = this.band('AU-005', nums['AU-005']);
    const sAu006 = this.band('AU-006', nums['AU-006']);
    const sAu007 = this.band('AU-007', nums['AU-007']);
    const sAu008 = this.band('AU-008', nums['AU-008']);

    const growth = sAu002 * 0.5 + sAu003 * 0.5;
    const risk = sAu008 * 0.6 + sAu006 * 0.4;
    const profitability = sAu004 * 0.6 + sAu007 * 0.4;
    const capitalEfficiency = sAu006;

    // Preserved uniform top-level weights across oem and supplier (Part C §B.4.3).
    const weights = this.calibration.weights ?? {
      quality: 0.22,
      growth: 0.18,
      risk: 0.2,
      profitability: 0.2,
      capitalEfficiency: 0.1,
      valuation: 0.1,
    };

    if (au001IsNa) {
      // PA-B4-NA-01 Candidate AU-A: quality = 100% AU-005; valuation omitted; 5 active pillars ÷ (1 - w.valuation).
      const quality = sAu005;
      const pillars: AutoPillarsV2 = {
        quality,
        growth,
        risk,
        profitability,
        capitalEfficiency,
        valuation: null,
      };
      const denom = weights.quality + weights.growth + weights.risk + weights.profitability + weights.capitalEfficiency;
      const activeValues = [quality, growth, risk, profitability, capitalEfficiency];
      const activeWeights = [
        weights.quality / denom,
        weights.growth / denom,
        weights.risk / denom,
        weights.profitability / denom,
        weights.capitalEfficiency / denom,
      ];
      let compositeRaw = 0;
      for (let i = 0; i < activeValues.length; i++) {
        compositeRaw += activeValues[i] * activeWeights[i];
      }
      const composite = r1h2e(compositeRaw);

      return {
        pillars,
        activeScores: Object.freeze({ quality, growth, risk, profitability, capitalEfficiency }),
        composite,
        notApplicableFields: Object.freeze(['AU-001']),
        omittedPillars: Object.freeze(['valuation']),
      };
    }

    const sAu001 = this.band('AU-001', nums['AU-001']);
    const quality = sAu001 * 0.5 + sAu005 * 0.5;
    const valuation = sAu008 * 0.5 + sAu001 * 0.5;
    const pillars: AutoPillarsV2 = {
      quality,
      growth,
      risk,
      profitability,
      capitalEfficiency,
      valuation,
    };

    const pillarValues = [quality, growth, risk, profitability, capitalEfficiency, valuation];
    const weightValues = [
      weights.quality,
      weights.growth,
      weights.risk,
      weights.profitability,
      weights.capitalEfficiency,
      weights.valuation,
    ];
    let compositeRaw = 0;
    // Explicit left-to-right for-loop (Option-A preserved verbatim).
    for (let i = 0; i < pillarValues.length; i++) {
      compositeRaw += pillarValues[i] * weightValues[i];
    }
    const composite = r1h2e(compositeRaw);

    return {
      pillars,
      activeScores: Object.freeze({ quality, growth, risk, profitability, capitalEfficiency, valuation }),
      composite,
      notApplicableFields: Object.freeze([]),
      omittedPillars: Object.freeze([]),
    };
  }

  private validateGuard(
    raw: Record<string, unknown>,
    guard?: AutoGuardContextV2,
  ): { subSegment: string | null; notApplicableFields: string[] } {
    const rawGuard = raw.__naGuard as { schemaVersion?: unknown; subSegment?: unknown; notApplicableFields?: unknown } | undefined;
    let guardSub: string | null | undefined;
    let guardNa: string[] | undefined;

    if (rawGuard !== undefined) {
      if (typeof rawGuard !== 'object' || rawGuard === null || rawGuard.schemaVersion !== 'b4-na-guard/2.0.0') {
        throw new Error('invalid __naGuard schemaVersion');
      }
      if (rawGuard.subSegment !== undefined && rawGuard.subSegment !== null && typeof rawGuard.subSegment !== 'string') {
        throw new Error('invalid __naGuard.subSegment');
      }
      if (!Array.isArray(rawGuard.notApplicableFields)) {
        throw new Error('invalid __naGuard.notApplicableFields');
      }
      guardSub = rawGuard.subSegment === undefined || rawGuard.subSegment === null ? null : normaliseClassificationLocal(rawGuard.subSegment);
      guardNa = rawGuard.notApplicableFields.map((x) => {
        if (typeof x !== 'string' || x.trim() === '') throw new Error('invalid notApplicableFields entry');
        return x;
      });
    }

    const candidates: string[] = [];
    for (const v of [guard?.subSegment, raw.subSegment, raw.subsegment, raw.segment]) {
      if (v !== undefined) {
        if (typeof v !== 'string') throw new Error('invalid subSegment selector type');
        const norm = normaliseClassificationLocal(v);
        if (norm === null) throw new Error('empty subSegment selector');
        candidates.push(norm);
      }
    }
    if (guardSub !== undefined && guardSub !== null) {
      candidates.push(guardSub);
    }
    const distinctSubs = [...new Set(candidates)];
    if (distinctSubs.length > 1) {
      throw new Error(`classification-contradiction: subSegment aliases disagree (${distinctSubs.join(' vs ')})`);
    }
    const resolvedSub = distinctSubs[0] ?? null;
    if (resolvedSub !== null && !APPLICABLE_SUBSECTORS.has(resolvedSub) && !NA_SUBSECTORS.has(resolvedSub)) {
      throw new Error(`unresolved auto subSegment: ${resolvedSub}`);
    }

    let directNa: string[] | undefined;
    const rawDirectNa = guard?.notApplicableFields ?? raw.notApplicableFields;
    if (rawDirectNa !== undefined) {
      if (!Array.isArray(rawDirectNa)) throw new Error('notApplicableFields must be an array');
      const seen = new Set<string>();
      directNa = [];
      for (const item of rawDirectNa) {
        if (typeof item !== 'string' || item.trim() === '') throw new Error('invalid notApplicableFields entry');
        if (seen.has(item)) throw new Error(`duplicate notApplicableFields entry: ${item}`);
        seen.add(item);
        directNa.push(item);
      }
    }

    if (guardNa !== undefined && directNa !== undefined) {
      const a = [...guardNa].sort();
      const b = [...directNa].sort();
      if (a.length !== b.length || a.some((x, idx) => x !== b[idx])) {
        throw new Error('na-guard-contradiction: __naGuard.notApplicableFields disagrees with direct notApplicableFields');
      }
    }

    const effectiveNa = [...new Set(guardNa ?? directNa ?? [])].sort();
    for (const field of effectiveNa) {
      if (!ALLOWED_NA_FIELDS.has(field)) {
        throw new Error(`unauthorized-na-field: ${field} is not authorized for PA-B4-NA-GUARD on sector.auto`);
      }
      if (resolvedSub === null) {
        throw new Error(`selector-missing: subSegment required when declaring ${field} NOT_APPLICABLE`);
      }
      if (!NA_SUBSECTORS.has(resolvedSub)) {
        throw new Error(`na-field-not-permitted-for-subsector: ${field} is not NOT_APPLICABLE for ${resolvedSub}`);
      }
    }

    return { subSegment: resolvedSub, notApplicableFields: effectiveNa };
  }
}
