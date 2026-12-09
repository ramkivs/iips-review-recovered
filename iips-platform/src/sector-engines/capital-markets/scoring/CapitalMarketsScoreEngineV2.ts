/**
 * Capital Markets Score Engine v2.0.0 — IES-008 v2.0 (PA-B4-NA-02 + PA-B4-NA-GUARD).
 * Eliminates hardcoded 60/50/bandShare(0) fallbacks. CM-002 is NOT_APPLICABLE solely for declared
 * non-AMC subsegments via PA-B4-NA-GUARD, renormalizing growth = r2(bandShare(CM-006)).
 * CM-001 (Batch 5 HOLD) remains ALWAYS required and is never bypassed.
 */
import type { CapitalMarketsMetricValues } from '../metrics/CapitalMarketsMetrics';

export interface CapitalMarketsPillarsV2 {
  'earnings-quality': number;
  'growth': number;
  'profitability': number;
  'franchise': number;
  'operating-efficiency': number;
}

export interface CapitalMarketsScoreResultV2 {
  pillars: CapitalMarketsPillarsV2;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
}

export interface CapitalMarketsGuardContextV2 {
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

function bandCti(v: number): number { if (v < 50) return 90; if (v < 60) return 75; if (v < 70) return 60; return 35; }
function bandRecur(v: number): number { if (v > 70) return 90; if (v >= 50) return 70; return 40; }
function bandAum(v: number): number { if (v > 20) return 90; if (v >= 10) return 75; if (v >= 5) return 60; return 40; }
function bandShare(v: number): number { if (v >= 15) return 90; if (v >= 10) return 75; if (v >= 5) return 60; return 40; }
function bandRoe(v: number): number { if (v >= 15) return 90; if (v >= 12) return 75; if (v >= 9) return 60; if (v >= 6) return 45; return 30; }

const APPLICABLE_SUBSECTORS = new Set(['asset-management', 'amc', 'asset-manager', 'mutual-fund']);
const NA_SUBSECTORS = new Set([
  'brokerage',
  'broking',
  'investment-banking',
  'infrastructure',
  'exchange',
  'depository',
  'distribution-wealth',
  'wealth-management',
  'wealth',
]);
const ALLOWED_NA_FIELDS = new Set(['CM-002']);

export class CapitalMarketsScoreEngineV2 {
  score(
    metrics: CapitalMarketsMetricValues,
    rawInput: Record<string, unknown> = {},
    guard?: CapitalMarketsGuardContextV2,
  ): CapitalMarketsScoreResultV2 {
    const { notApplicableFields } = this.validateGuard(rawInput, guard);
    const cm002IsNa = notApplicableFields.includes('CM-002');

    const requireFinite = (id: string): number => {
      const v = metrics[id];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`missing-or-invalid required field ${id}: must be finite number`);
      }
      return v;
    };

    const cm001 = requireFinite('CM-001');
    if (cm001 < 0) throw new Error(`invalid-negative CM-001: ${cm001} must be >= 0`);
    const cm004 = requireFinite('CM-004');
    const cm005 = requireFinite('CM-005');
    const cm006 = requireFinite('CM-006');

    let cm002Val: number | undefined;
    if (cm002IsNa) {
      if (rawInput['CM-002'] !== undefined || metrics['CM-002'] !== undefined) {
        throw new Error('na-field-value-contradiction: CM-002 declared NOT_APPLICABLE but value was supplied');
      }
    } else {
      cm002Val = requireFinite('CM-002');
    }

    const cti = bandCti(cm004);
    const rec = bandRecur(cm005);
    const ms = bandShare(cm006);

    const earningsQuality = rec;
    // PA-B4-NA-02: omit neutral 60 fallback; renormalize growth to 100% CM-006 when CM-002 is NA.
    const growth = cm002IsNa ? ms : 0.5 * bandAum(cm002Val!) + 0.5 * ms;
    const profitability = 0.6 * cti + 0.4 * bandRoe(9);
    const aumScale = cm001 >= 5000 ? 90 : bandShare(cm001);
    const franchise = 0.5 * ms + 0.5 * aumScale;
    const operatingEfficiency = cti;

    const pillars: CapitalMarketsPillarsV2 = {
      'earnings-quality': r2(earningsQuality),
      'growth': r2(growth),
      'profitability': r2(profitability),
      'franchise': r2(franchise),
      'operating-efficiency': r2(operatingEfficiency),
    };

    const composite = r2(
      pillars['earnings-quality'] * 0.25 +
        pillars.growth * 0.2 +
        pillars.profitability * 0.2 +
        pillars.franchise * 0.2 +
        pillars['operating-efficiency'] * 0.15,
    );

    return {
      pillars,
      composite,
      notApplicableFields: Object.freeze(notApplicableFields),
      omittedPillars: Object.freeze([]),
    };
  }

  private validateGuard(
    raw: Record<string, unknown>,
    guard?: CapitalMarketsGuardContextV2,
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
    if (guardSub !== undefined && guardSub !== null) candidates.push(guardSub);
    const distinctSubs = [...new Set(candidates)];
    if (distinctSubs.length > 1) {
      throw new Error(`classification-contradiction: subSegment aliases disagree (${distinctSubs.join(' vs ')})`);
    }
    const resolvedSub = distinctSubs[0] ?? null;
    if (resolvedSub !== null && !APPLICABLE_SUBSECTORS.has(resolvedSub) && !NA_SUBSECTORS.has(resolvedSub)) {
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
    for (const field of effectiveNa) {
      if (!ALLOWED_NA_FIELDS.has(field)) {
        throw new Error(`unauthorized-na-field: ${field} is not authorized on sector.capital-markets`);
      }
      if (resolvedSub === null) {
        throw new Error(`selector-missing: subSegment required when declaring CM-002 NOT_APPLICABLE`);
      }
      if (!NA_SUBSECTORS.has(resolvedSub)) {
        throw new Error(`na-field-not-permitted-for-subsector: CM-002 is NOT_APPLICABLE only for non-AMC subsegments (got ${resolvedSub})`);
      }
    }

    return { subSegment: resolvedSub, notApplicableFields: effectiveNa };
  }
}
