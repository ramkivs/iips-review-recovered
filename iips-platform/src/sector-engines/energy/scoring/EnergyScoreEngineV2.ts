/**
 * Energy Score Engine v2.0.0 — IES-011 v2.0 (PA-B4-NA-03 + PA-B4-NA-GUARD).
 * - liftingCost is NOT_APPLICABLE solely for non-upstream segments (integrated | midstream | downstream | renewables | utility)
 *   when explicitly declared in notApplicableFields, renormalizing quality = r1h2e(sRr).
 * - upstream omissions and unverified non-NA omissions fail closed.
 * - reserveReplacement remains ALWAYS required (no bypass of ALWAYS requirements).
 */
import type { EnergyInput } from '../metrics/EnergyMetrics';
import type { EnergyCalibrationProfileV2 } from '../calibration/EnergyCalibrationV2';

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

export interface EnergyInputV2 extends Omit<EnergyInput, 'liftingCost' | 'revenueGrowth'> {
  liftingCost?: number;
  revenueGrowth?: number;
  readonly [key: string]: unknown;
}

export interface EnergyPillarsV2 {
  quality: number;
  growth: number;
  risk: number;
  profitability: number;
  capitalEfficiency: number;
  valuation: number;
}

export interface EnergyScoreResultV2 {
  pillars: EnergyPillarsV2;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
}

export interface EnergyGuardContextV2 {
  readonly segment?: string | null;
  readonly notApplicableFields?: readonly string[];
}

const APPLICABLE_SUBSECTORS = new Set(['upstream']);
const NA_SUBSECTORS = new Set(['integrated', 'midstream', 'downstream', 'renewables', 'utility']);
const ALLOWED_NA_FIELDS = new Set(['liftingCost']);
const REQUIRED_NUMERIC_ALWAYS = [
  'productionGrowth',
  'reserveReplacement',
  'ebitdaMargin',
  'debtEbitda',
  'roce',
  'transitionMix',
  'fcfYield',
  'evEbitda',
] as const;

export class EnergyScoreEngineV2 {
  constructor(private readonly calibration: EnergyCalibrationProfileV2) {}

  score(input: EnergyInputV2, guard?: EnergyGuardContextV2): EnergyScoreResultV2 {
    const raw = input as Record<string, unknown>;
    const { segment, commodityExposure, notApplicableFields } = this.validateGuard(raw, guard);
    const liftingNa = notApplicableFields.includes('liftingCost');

    const nums: Record<string, number> = {};
    for (const field of REQUIRED_NUMERIC_ALWAYS) {
      const v = raw[field];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`missing-or-invalid required field ${field}: must be finite number`);
      }
      nums[field] = v;
    }

    if (liftingNa) {
      if (raw.liftingCost !== undefined) {
        throw new Error('na-field-value-contradiction: liftingCost declared NOT_APPLICABLE but value was supplied');
      }
    } else {
      const lc = raw.liftingCost;
      if (typeof lc !== 'number' || !Number.isFinite(lc) || lc < 0) {
        throw new Error(`missing-or-invalid required field liftingCost: must be finite >= 0`);
      }
      nums.liftingCost = lc;
    }

    if (raw.revenueGrowth !== undefined && (typeof raw.revenueGrowth !== 'number' || !Number.isFinite(raw.revenueGrowth))) {
      throw new Error('invalid revenueGrowth: must be finite number when supplied');
    }

    // Touch validated commodityExposure so unused parameter checks stay happy & semantics stay enforced.
    if (!this.calibration.commodityExposureRisk[commodityExposure]) {
      throw new Error(`unresolved commodityExposure: ${commodityExposure}`);
    }

    const sEb = this.band('EM-001-ebitda-margin', nums.ebitdaMargin);
    const sG = this.band('EM-006-production-growth', nums.productionGrowth);
    const sRr = this.band('EM-008-reserve-replacement', nums.reserveReplacement);
    const sLev = this.band('EM-003-leverage', nums.debtEbitda);
    const sTr = this.band('EM-011-transition-mix', nums.transitionMix);
    const sRoce = this.band('EM-006-production-growth', nums.roce);
    const sFcf = this.band('EM-006-production-growth', nums.fcfYield);
    const sVal = this.band('EM-003-leverage', nums.evEbitda);

    const quality = liftingNa
      ? r1h2e(sRr)
      : r1h2e(this.band('EM-007-lifting-cost', nums.liftingCost) * 0.6 + sRr * 0.4);
    const growth = r1h2e(sG * 0.7 + sTr * 0.3);
    const risk = r1h2e(sLev);
    const profitability = r1h2e(sEb * 0.7 + sRoce * 0.3);
    const capitalEfficiency = r1h2e(sRr * 0.5 + sFcf * 0.5);
    const valuation = sVal;

    const pillars: EnergyPillarsV2 = {
      quality,
      growth,
      risk,
      profitability,
      capitalEfficiency,
      valuation,
    };

    const seg = this.calibration.segments[segment];
    const w = seg.weights;
    const composite = r1h2e(
      pillars.quality * w.quality +
        pillars.growth * w.growth +
        pillars.risk * w.risk +
        pillars.profitability * w.profitability +
        pillars.capitalEfficiency * w.capitalEfficiency +
        pillars.valuation * w.valuation,
    );

    return {
      pillars,
      composite,
      notApplicableFields: Object.freeze(notApplicableFields),
      omittedPillars: Object.freeze([]),
    };
  }

  private band(metricId: string, value: number): number {
    const bands = this.calibration.bandScores[metricId] as unknown as Array<string | number>[];
    for (const b of bands) {
      const op = b[0] as string;
      if (op === 'gt' && value > (b[1] as number)) return b[2] as number;
      if (op === 'lt' && value < (b[1] as number)) return b[2] as number;
      if (op === 'range' && value >= (b[1] as number) && value <= (b[2] as number)) return b[3] as number;
    }
    throw new Error(`no band for ${metricId} value ${value}`);
  }

  private validateGuard(
    raw: Record<string, unknown>,
    guard?: EnergyGuardContextV2,
  ): { segment: string; commodityExposure: string; notApplicableFields: string[] } {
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

    const segCandidates: string[] = [];
    for (const v of [guard?.segment, raw.segment, raw.subSegment, raw.subsegment]) {
      if (v !== undefined) {
        if (typeof v !== 'string') throw new Error('invalid segment selector type');
        const norm = normaliseClassificationLocal(v);
        if (norm === null) throw new Error('empty segment selector');
        segCandidates.push(norm);
      }
    }
    if (guardSub !== undefined && guardSub !== null) segCandidates.push(guardSub);
    const distinctSegs = [...new Set(segCandidates)];
    if (distinctSegs.length > 1) {
      throw new Error(`classification-contradiction: energy segment aliases disagree (${distinctSegs.join(' vs ')})`);
    }
    const segment = distinctSegs[0];
    if (!segment || (!APPLICABLE_SUBSECTORS.has(segment) && !NA_SUBSECTORS.has(segment))) {
      throw new Error(`selector-missing-or-invalid: energy segment must be valid closed segment (got ${String(segment)})`);
    }

    if (typeof raw.commodityExposure !== 'string' || raw.commodityExposure.trim() === '') {
      throw new Error('missing required energy commodityExposure');
    }
    const commodityExposure = normaliseClassificationLocal(raw.commodityExposure);
    if (!commodityExposure || this.calibration.commodityExposureRisk[commodityExposure] === undefined) {
      throw new Error(`unresolved energy commodityExposure: ${String(raw.commodityExposure)}`);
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
        throw new Error(`unauthorized-na-field: ${field} is not authorized on sector.energy`);
      }
      if (!NA_SUBSECTORS.has(segment)) {
        throw new Error(`na-field-not-permitted-for-subsector: liftingCost is NOT_APPLICABLE only for non-upstream segments (got ${segment})`);
      }
    }

    return { segment, commodityExposure, notApplicableFields: effectiveNa };
  }
}
