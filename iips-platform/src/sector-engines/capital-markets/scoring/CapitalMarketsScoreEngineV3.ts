/**
 * Capital Markets Score Engine v3.0.0 — `G-3.Capital-Markets` (`PHASEA-IMPL-G3-CM-V3`), 2026-12-08.
 *
 * What changed against v2.0.0, and only this:
 *  - `CM-001` (AUM) is banded on the approved `INR_CRORE` level ladder `<50000 → 40 /
 *    50000–200000 → 60 / 200000–500000 → 75 / ≥500000 → 90` (`PA-W11-SCORE-02`). v1.0.0/v2.0.0
 *    evaluated `cm001 >= 5000 ? 90 : bandShare(cm001)` with `bandShare` thresholds 5/10/15 — a
 *    **percentage** scale applied to a ₹ crore amount — so every AMC above ₹15 crore scored 90 and
 *    the magnitude was meaningless.
 *  - `CM-001` may now be declared `NOT_APPLICABLE` for the `PA-B4-NA-02` non-AMC subsegments,
 *    renormalising `franchise = 100% CM-006` (`PA-PH-A-08` items 5–6, confirmed by
 *    `PA-W11-SCORE-02 §2(4)`). Non-AMC houses report AUC, demat counts or turnover; they have no AUM.
 *
 * Everything else is preserved from v2.0.0 deliberately — this grant covers one row, not a
 * recalibration of the sector:
 *  - `CM-002` keeps its v2.0.0 bands (5/10/20) and its existing `PA-B4-NA-02` `NOT_APPLICABLE`
 *    treatment, including the `growth = r2(bandShare(CM-006))` renormalisation. It is **not** in scope.
 *  - `CM-004` (cost-to-income), `CM-005` (recurring) and `CM-006` (market share) keep their v2.0.0
 *    bands and their `bandRoe(9)` profitability contribution.
 *  - The five pillars and their weights (0.25 / 0.20 / 0.20 / 0.20 / 0.15) are unchanged.
 *
 * A missing input is `NOT_APPLICABLE` and the composite renormalises over the pillars that are
 * present, rather than reaching a neutral default — preserving `CR-5`. `v1.0.0` and `v2.0.0` are
 * untouched.
 */
import type { CapitalMarketsMetricValues } from '../metrics/CapitalMarketsMetrics';
import type { CapitalMarketsCalibrationProfileV3 } from '../calibration/CapitalMarketsCalibrationV3';

export interface CapitalMarketsPillarsV3 {
  'earnings-quality': number;
  'growth': number;
  'profitability': number;
  'franchise': number;
  'operating-efficiency': number;
}

export interface CapitalMarketsScoreResultV3 {
  pillars: CapitalMarketsPillarsV3;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
  warnings: readonly string[];
}

export interface CapitalMarketsGuardContextV3 {
  readonly subSegment?: string | null;
  readonly notApplicableFields?: readonly string[];
}

const r2 = (x: number) => Math.floor(x * 10) / 10;

function normaliseClassificationLocal(raw: string | null): string | null {
  if (raw === null) return null;
  const normalised = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalised === '' ? null : normalised;
}

/* v2.0.0 bands, retained verbatim for the rows that are not in scope. */
function bandCti(v: number): number { if (v < 50) return 90; if (v < 60) return 75; if (v < 70) return 60; return 35; }
function bandRecur(v: number): number { if (v > 70) return 90; if (v >= 50) return 70; return 40; }
function bandRoe(v: number): number { if (v >= 15) return 90; if (v >= 12) return 75; if (v >= 9) return 60; if (v >= 6) return 45; return 30; }
function bandAum(v: number): number { if (v > 20) return 90; if (v >= 10) return 75; if (v >= 5) return 60; return 40; }
function bandShare(v: number): number { if (v >= 15) return 90; if (v >= 10) return 75; if (v >= 5) return 60; return 40; }

export class CapitalMarketsScoreEngineV3 {
  constructor(private readonly calibration: CapitalMarketsCalibrationProfileV3) {}

  /**
   * Resolve `CM-001` on the approved level ladder. Exposed so callers and tests can assert the
   * band directly, and so the engine has exactly one place where the ladder is applied.
   */
  bandCm001(value: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`missing-or-invalid CM-001: must be finite number, got ${String(value)}`);
    }
    if (value < 0) throw new Error(`invalid-negative CM-001: ${value} must be >= 0`);
    for (const b of this.calibration.bandScores['CM-001'] ?? []) {
      const op = b[0] as string;
      if (op === 'lt' && value < (b[1] as number)) return b[2] as number;
      if (op === 'gte' && value >= (b[1] as number)) return b[2] as number;
    }
    throw new Error(`no CM-001 band for value ${value}`);
  }

  score(
    metrics: CapitalMarketsMetricValues,
    rawInput: Record<string, unknown> = {},
    guard?: CapitalMarketsGuardContextV3,
  ): CapitalMarketsScoreResultV3 {
    const { subSegment, notApplicableFields } = this.validateGuard(rawInput, guard);
    const cm001IsNa = notApplicableFields.includes('CM-001');
    const cm002IsNa = notApplicableFields.includes('CM-002');

    const warnings: string[] = [];
    const absent: string[] = [];

    const requireFinite = (id: string): number => {
      const v = metrics[id];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`missing-or-invalid required field ${id}: must be finite number`);
      }
      return v;
    };

    /* --- CM-001: the row this tranche exists for ------------------------------------------- */
    let cm001: number | undefined;
    if (cm001IsNa) {
      if (rawInput['CM-001'] !== undefined || metrics['CM-001'] !== undefined) {
        throw new Error('na-field-value-contradiction: CM-001 declared NOT_APPLICABLE but value was supplied');
      }
    } else if (metrics['CM-001'] === undefined || metrics['CM-001'] === null) {
      /* An absent AUM is NOT_APPLICABLE, never zero: a house with no AUM is not a small AMC. */
      absent.push('CM-001');
    } else {
      cm001 = requireFinite('CM-001');
      if (cm001 < 0) throw new Error(`invalid-negative CM-001: ${cm001} must be >= 0`);
      /* AUM is reported in ₹ crore per the approved basis. A value that looks like it arrived in
       * lakh crore or in rupees is far outside anything the corpus shows; surface it, never fix it. */
      if (cm001 > 100_000_000) {
        warnings.push(
          `plausibility-warning: CM-001=${cm001} exceeds 1e8 ₹ crore (industry total is ~₹67.4 lakh crore); verify unit normalisation`,
        );
      }
    }

    let cm002Val: number | undefined;
    if (cm002IsNa) {
      if (rawInput['CM-002'] !== undefined || metrics['CM-002'] !== undefined) {
        throw new Error('na-field-value-contradiction: CM-002 declared NOT_APPLICABLE but value was supplied');
      }
    } else {
      cm002Val = requireFinite('CM-002');
    }

    const cm004 = requireFinite('CM-004');
    const cm005 = requireFinite('CM-005');
    const cm006 = requireFinite('CM-006');

    const cti = bandCti(cm004);
    const rec = bandRecur(cm005);
    const ms = bandShare(cm006);

    const earningsQuality = rec;
    /* PA-B4-NA-02: omit the neutral 60 fallback; renormalise growth to 100% CM-006 when CM-002 is NA. */
    const growth = cm002IsNa ? ms : 0.5 * bandAum(cm002Val!) + 0.5 * ms;
    const profitability = 0.6 * cti + 0.4 * bandRoe(9);

    /* PA-W11-SCORE-02: the approved level ladder replaces bandShare(cm001). When CM-001 is NA the
     * franchise pillar renormalises to 100% CM-006 instead of falling back to a neutral default. */
    const aumScale = cm001 === undefined ? null : this.bandCm001(cm001);
    const franchise = aumScale === null ? ms : 0.5 * ms + 0.5 * aumScale;

    const operatingEfficiency = cti;

    const pillars: CapitalMarketsPillarsV3 = {
      'earnings-quality': r2(earningsQuality),
      'growth': r2(growth),
      'profitability': r2(profitability),
      'franchise': r2(franchise),
      'operating-efficiency': r2(operatingEfficiency),
    };

    const weights = new Map(this.calibration.scoreWeights.map((s) => [s.scoreId, s.weight]));
    const named: ReadonlyArray<readonly [string, number]> = [
      ['earnings-quality', pillars['earnings-quality']],
      ['growth', pillars.growth],
      ['profitability', pillars.profitability],
      ['franchise', pillars.franchise],
      ['operating-efficiency', pillars['operating-efficiency']],
    ];
    const weightSum = named.reduce((sum, [id]) => sum + (weights.get(id) ?? 0), 0);
    const composite =
      weightSum === 0
        ? 0
        : r2(named.reduce((sum, [id, v]) => sum + v * (weights.get(id) ?? 0), 0) / weightSum);

    return {
      pillars,
      composite,
      notApplicableFields: Object.freeze(absent),
      omittedPillars: Object.freeze([]),
      warnings: Object.freeze(warnings),
    };
  }

  private validateGuard(
    raw: Record<string, unknown>,
    guard?: CapitalMarketsGuardContextV3,
  ): { subSegment: string | null; notApplicableFields: string[] } {
    const rawGuard = raw.__naGuard as
      | { schemaVersion?: unknown; subSegment?: unknown; notApplicableFields?: unknown }
      | undefined;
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
      guardSub =
        rawGuard.subSegment === undefined || rawGuard.subSegment === null
          ? null
          : normaliseClassificationLocal(rawGuard.subSegment);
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
    if (guardSub !== undefined && guardSub !== null) candidates.push(guardSub);
    const distinctSubs = [...new Set(candidates)];
    if (distinctSubs.length > 1) {
      throw new Error(`classification-contradiction: subSegment aliases disagree (${distinctSubs.join(' vs ')})`);
    }
    const resolvedSub = distinctSubs[0] ?? null;

    const applicable = new Set(this.calibration.subsegments.applicable);
    const notApplicable = new Set(this.calibration.subsegments.notApplicable);
    if (resolvedSub !== null && !applicable.has(resolvedSub) && !notApplicable.has(resolvedSub)) {
      throw new Error(`unresolved capital-markets subSegment: ${resolvedSub}`);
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
    const allowedNa = new Set(this.calibration.naPolicy.allowedNaFields);
    for (const field of effectiveNa) {
      if (!allowedNa.has(field)) {
        throw new Error(`unauthorized-na-field: ${field} is not authorized on sector.capital-markets`);
      }
      if (resolvedSub === null) {
        throw new Error(`selector-missing: subSegment required when declaring ${field} NOT_APPLICABLE`);
      }
      if (!notApplicable.has(resolvedSub)) {
        throw new Error(
          `na-field-not-permitted-for-subsector: ${field} is NOT_APPLICABLE only for non-AMC subsegments (got ${resolvedSub})`,
        );
      }
    }

    return { subSegment: resolvedSub, notApplicableFields: effectiveNa };
  }
}
