/**
 * Utilities Score Engine v2.0.0 — IES-012 v2.0 (PA-B4-NA-07 Candidate 24-B + PA-B4-NA-08 + PA-B4-NA-GUARD).
 * - Closed 5-segment taxonomy preserved (no silent expansion per Part B §5.2):
 *   regulated-electric | gas-distribution | water-utilities | ipp-merchant | multi-utility.
 * - PA-B4-NA-07 (Candidate 24-B): rateBaseGrowth NOT_APPLICABLE solely for ipp-merchant ->
 *   omit growth pillar and renormalize remaining 5 pillars ÷ (1 - w.growth).
 * - PA-B4-NA-08: saidi NOT_APPLICABLE solely for gas-distribution | water-utilities | ipp-merchant | multi-utility ->
 *   renormalize quality = r1h2e((0.40 * sOm + 0.30 * sFfo) / 0.70); regulated-electric stays SELECTOR_UNRESOLVED / fail closed on NA saidi.
 */
import type { UtilitiesInput } from '../metrics/UtilitiesMetrics';
import type { UtilitiesCalibrationProfileV2 } from '../calibration/UtilitiesCalibrationV2';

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

export interface UtilitiesInputV2 extends Omit<UtilitiesInput, 'rateBaseGrowth' | 'saidi' | 'allowedRoe' | 'demandGrowth' | 'transitionCapexIntensity' | 'revenueGrowth' | 'roe'> {
  rateBaseGrowth?: number;
  saidi?: number;
  allowedRoe?: number;
  demandGrowth?: number;
  transitionCapexIntensity?: number;
  revenueGrowth?: number;
  roe?: number;
  readonly [key: string]: unknown;
}

export interface UtilitiesPillarsV2 {
  quality: number;
  growth: number | null;
  risk: number;
  profitability: number;
  capitalEfficiency: number;
  valuation: number;
}

export interface UtilitiesScoreResultV2 {
  pillars: UtilitiesPillarsV2;
  activeScores: Readonly<Record<string, number>>;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
}

export interface UtilitiesGuardContextV2 {
  readonly segment?: string | null;
  readonly notApplicableFields?: readonly string[];
}

const CLOSED_SEGMENTS = new Set(['regulated-electric', 'gas-distribution', 'water-utilities', 'ipp-merchant', 'multi-utility']);
const RATE_BASE_NA_SEGMENTS = new Set(['ipp-merchant']);
const SAIDI_NA_SEGMENTS = new Set(['gas-distribution', 'water-utilities', 'ipp-merchant', 'multi-utility']);
const ALLOWED_NA_FIELDS = new Set(['rateBaseGrowth', 'saidi']);
const REQUIRED_NUMERIC_ALWAYS = ['ffoDebt', 'omEfficiency', 'ebitdaMargin', 'debtEbitda', 'peRatio'] as const;
const OPTIONAL_DECLARED_UNUSED = ['allowedRoe', 'demandGrowth', 'transitionCapexIntensity', 'revenueGrowth', 'roe'] as const;

export class UtilitiesScoreEngineV2 {
  constructor(private readonly calibration: UtilitiesCalibrationProfileV2) {}

  score(input: UtilitiesInputV2, guard?: UtilitiesGuardContextV2): UtilitiesScoreResultV2 {
    const raw = input as Record<string, unknown>;
    const { segment, regulatoryPosture, notApplicableFields } = this.validateGuard(raw, guard);
    const rateBaseNa = notApplicableFields.includes('rateBaseGrowth');
    const saidiNa = notApplicableFields.includes('saidi');

    if (this.calibration.regulatoryPostureRisk[regulatoryPosture] === undefined) {
      throw new Error(`unresolved regulatoryPosture: ${regulatoryPosture}`);
    }

    const nums: Record<string, number> = {};
    for (const field of REQUIRED_NUMERIC_ALWAYS) {
      const v = raw[field];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`missing-or-invalid required field ${field}: must be finite number`);
      }
      nums[field] = v;
    }
    for (const field of OPTIONAL_DECLARED_UNUSED) {
      if (raw[field] !== undefined && (typeof raw[field] !== 'number' || !Number.isFinite(raw[field]))) {
        throw new Error(`invalid optional field ${field}: must be finite number when supplied`);
      }
    }

    if (rateBaseNa) {
      if (raw.rateBaseGrowth !== undefined) {
        throw new Error('na-field-value-contradiction: rateBaseGrowth declared NOT_APPLICABLE but value was supplied');
      }
    } else {
      const rb = raw.rateBaseGrowth;
      if (typeof rb !== 'number' || !Number.isFinite(rb)) {
        throw new Error('missing-or-invalid required field rateBaseGrowth: must be finite number');
      }
      nums.rateBaseGrowth = rb;
    }

    if (saidiNa) {
      if (raw.saidi !== undefined) {
        throw new Error('na-field-value-contradiction: saidi declared NOT_APPLICABLE but value was supplied');
      }
    } else {
      const sa = raw.saidi;
      if (typeof sa !== 'number' || !Number.isFinite(sa) || sa < 0) {
        throw new Error('missing-or-invalid required field saidi: must be finite >= 0 minutes');
      }
      nums.saidi = sa;
    }

    const sEb = this.band('UM-001-ebitda-margin', nums.ebitdaMargin);
    const sFfo = this.band('UM-008-ffo-debt', nums.ffoDebt);
    const sOm = this.band('UM-009-om-efficiency', nums.omEfficiency);
    const sLev = this.band('UM-003-leverage', nums.debtEbitda);
    const sVal = this.band('UM-003-leverage', nums.peRatio);

    const quality = saidiNa
      ? r1h2e((sOm * 0.4 + sFfo * 0.3) / 0.7)
      : r1h2e(sOm * 0.4 + this.band('UM-011-saidi', nums.saidi) * 0.3 + sFfo * 0.3);

    const risk = r1h2e(sLev);
    const profitability = r1h2e(sEb * 0.6 + sFfo * 0.4);
    const capitalEfficiency = r1h2e(sFfo);
    const valuation = sVal;

    const seg = this.calibration.segments[segment];
    const w = seg.weights;

    if (rateBaseNa) {
      // Candidate 24-B: omit growth pillar and renormalize remaining 5 pillars ÷ (1 - w.growth).
      const pillars: UtilitiesPillarsV2 = {
        quality,
        growth: null,
        risk,
        profitability,
        capitalEfficiency,
        valuation,
      };
      const denom = w.quality + w.risk + w.profitability + w.capitalEfficiency + w.valuation;
      const composite = r1h2e(
        (pillars.quality * w.quality +
          pillars.risk * w.risk +
          pillars.profitability * w.profitability +
          pillars.capitalEfficiency * w.capitalEfficiency +
          pillars.valuation * w.valuation) /
          denom,
      );
      return {
        pillars,
        activeScores: Object.freeze({ quality, risk, profitability, capitalEfficiency, valuation }),
        composite,
        notApplicableFields: Object.freeze(notApplicableFields),
        omittedPillars: Object.freeze(['growth']),
      };
    }

    const sRb = this.band('UM-006-rate-base-growth', nums.rateBaseGrowth);
    const growth = r1h2e(sRb * 0.8 + sEb * 0.2);

    const pillars: UtilitiesPillarsV2 = {
      quality,
      growth,
      risk,
      profitability,
      capitalEfficiency,
      valuation,
    };

    const composite = r1h2e(
      pillars.quality * w.quality +
        growth * w.growth +
        pillars.risk * w.risk +
        pillars.profitability * w.profitability +
        pillars.capitalEfficiency * w.capitalEfficiency +
        pillars.valuation * w.valuation,
    );

    return {
      pillars,
      activeScores: Object.freeze({ quality, growth, risk, profitability, capitalEfficiency, valuation }),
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
    guard?: UtilitiesGuardContextV2,
  ): { segment: string; regulatoryPosture: string; notApplicableFields: string[] } {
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
      throw new Error(`classification-contradiction: utilities segment aliases disagree (${distinctSegs.join(' vs ')})`);
    }
    const segment = distinctSegs[0];
    if (!segment || !CLOSED_SEGMENTS.has(segment)) {
      throw new Error(
        `selector-missing-or-invalid: utilities segment must be closed 5-enum (${[...CLOSED_SEGMENTS].join(' | ')}; got ${String(segment)})`,
      );
    }

    if (typeof raw.regulatoryPosture !== 'string' || raw.regulatoryPosture.trim() === '') {
      throw new Error('missing required utilities regulatoryPosture');
    }
    const regulatoryPosture = normaliseClassificationLocal(raw.regulatoryPosture);
    if (!regulatoryPosture || this.calibration.regulatoryPostureRisk[regulatoryPosture] === undefined) {
      throw new Error(`unresolved utilities regulatoryPosture: ${String(raw.regulatoryPosture)}`);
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
        throw new Error(`unauthorized-na-field: ${field} is not authorized on sector.utilities`);
      }
      if (field === 'rateBaseGrowth' && !RATE_BASE_NA_SEGMENTS.has(segment)) {
        throw new Error(`na-field-not-permitted-for-subsector: rateBaseGrowth is NOT_APPLICABLE only for ipp-merchant (got ${segment})`);
      }
      if (field === 'saidi' && !SAIDI_NA_SEGMENTS.has(segment)) {
        throw new Error(
          `na-field-not-permitted-for-subsector: saidi cannot be declared NOT_APPLICABLE for ${segment} (regulated-electric stays SELECTOR_UNRESOLVED)`,
        );
      }
    }

    return { segment, regulatoryPosture, notApplicableFields: effectiveNa };
  }
}
