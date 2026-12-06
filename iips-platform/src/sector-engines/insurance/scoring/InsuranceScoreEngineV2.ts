/**
 * Insurance Score Engine v2.0.0 — IES-007 v2.0 (PA-B4-NA-05/06 + PA-B4-NA-GUARD).
 * - Eliminates hardcoded neutral 50 fallbacks and apeRaw() = 0 division trap.
 * - Paired non-life NA rule ONLY: IM-003 and IM-004 must BOTH be declared in notApplicableFields
 *   for governed non-life subsegments; single-metric partial declarations fail closed.
 * - When non-life NA applies, omits growth pillar (0.20) and renormalizes remaining 4 pillars over 0.80.
 * - IM-005 (Persistency) remains ALWAYS required.
 */
import type { InsuranceMetricValues } from '../metrics/InsuranceMetrics';

export interface InsurancePillarsV2 {
  underwriting: number;
  solvency: number;
  growth: number | null;
  persistency: number;
  profitability: number;
}

export interface InsuranceScoreResultV2 {
  pillars: InsurancePillarsV2;
  activeScores: Readonly<Record<string, number>>;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
}

export interface InsuranceGuardContextV2 {
  readonly subSegment?: string | null;
  readonly notApplicableFields?: readonly string[];
}

const r2 = (x: number) => Math.round(x * 10) / 10;

function normaliseClassificationLocal(raw: string | null): string | null {
  if (raw === null) return null;
  const normalised = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalised === '' ? null : normalised;
}

function bandCombined(v: number): number {
  if (v < 90) return 90;
  if (v < 95) return 75;
  if (v < 100) return 65;
  if (v < 105) return 45;
  return 15;
}
function bandSolvency(v: number): number {
  if (v >= 2.0) return 90;
  if (v >= 1.5) return 75;
  if (v >= 1.25) return 60;
  return 40;
}
function bandPersist(v: number): number {
  if (v > 90) return 90;
  if (v >= 80) return 75;
  if (v >= 70) return 60;
  return 40;
}
function bandApe(v: number): number {
  if (v >= 2000) return 90;
  if (v >= 1500) return 75;
  if (v >= 1000) return 60;
  if (v >= 500) return 45;
  return 30;
}
function bandRoe(v: number): number {
  if (v >= 15) return 90;
  if (v >= 12) return 75;
  if (v >= 9) return 60;
  if (v >= 6) return 45;
  return 30;
}

function vnbMargin(ape: number, vnb: number): number {
  return ape > 0 ? (vnb / ape) * 100 : 0;
}

const APPLICABLE_SUBSECTORS = new Set(['life', 'life-insurance', 'life-insurer']);
const NA_SUBSECTORS = new Set([
  'general',
  'general-insurance',
  'property-casualty',
  'p-c',
  'pc',
  'health',
  'health-insurance',
  'reinsurance',
  'reinsurer',
  'multi-line',
  'composite-non-life',
]);
const ALLOWED_NA_FIELDS = new Set(['IM-003', 'IM-004']);

export class InsuranceScoreEngineV2 {
  score(
    metrics: InsuranceMetricValues,
    rawInput: Record<string, unknown> = {},
    guard?: InsuranceGuardContextV2,
  ): InsuranceScoreResultV2 {
    const { notApplicableFields } = this.validateGuard(rawInput, guard);
    const nonLifeNa = notApplicableFields.length === 2; // ['IM-003', 'IM-004']

    const requireFinite = (id: string): number => {
      const v = metrics[id];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`missing-or-invalid required field ${id}: must be finite number`);
      }
      return v;
    };

    const im001 = requireFinite('IM-001');
    const im002 = requireFinite('IM-002');
    const im005 = requireFinite('IM-005');
    const im007 = requireFinite('IM-007');
    if (im001 < 0) throw new Error(`invalid-negative IM-001: ${im001}`);
    if (im002 < 0) throw new Error(`invalid-negative IM-002: ${im002}`);
    if (im007 < 0) throw new Error(`invalid-negative IM-007: ${im007}`);

    const combined = bandCombined(im001);
    const solvency = bandSolvency(im002);
    const persist = bandPersist(im005);
    const expense = 100 - Math.min(100, im007 * 2);
    const underwriting = r2(0.6 * combined + 0.4 * expense);
    const profitability = r2(0.6 * bandRoe(9) + 0.4 * persist);

    if (nonLifeNa) {
      if (
        rawInput['IM-003'] !== undefined ||
        rawInput['IM-004'] !== undefined ||
        metrics['IM-003'] !== undefined ||
        metrics['IM-004'] !== undefined
      ) {
        throw new Error('na-field-value-contradiction: IM-003 and IM-004 declared NOT_APPLICABLE but values were supplied');
      }
      const pillars: InsurancePillarsV2 = {
        underwriting,
        solvency: r2(solvency),
        growth: null,
        persistency: r2(persist),
        profitability,
      };
      // Paired PA-B4-NA-05/06: omit growth (0.20) and renormalize remaining 4 weights over 0.80.
      const composite = r2(
        (pillars.underwriting * 0.3 +
          pillars.solvency * 0.2 +
          pillars.persistency * 0.15 +
          pillars.profitability * 0.15) /
          0.8,
      );
      return {
        pillars,
        activeScores: Object.freeze({
          underwriting: pillars.underwriting,
          solvency: pillars.solvency,
          persistency: pillars.persistency,
          profitability: pillars.profitability,
        }),
        composite,
        notApplicableFields: Object.freeze(['IM-003', 'IM-004']),
        omittedPillars: Object.freeze(['growth']),
      };
    }

    const im003 = requireFinite('IM-003');
    const im004 = requireFinite('IM-004');
    if (im003 < 0) throw new Error(`invalid-negative IM-003: ${im003}`);

    const ape = bandApe(im003);
    const marginPct = vnbMargin(im003, im004);
    const vnbScore = marginPct >= 20 ? 90 : marginPct >= 10 ? 70 : marginPct >= 0 ? 50 : 20;
    const growth = r2(0.5 * ape + 0.5 * vnbScore);

    const pillars: InsurancePillarsV2 = {
      underwriting,
      solvency: r2(solvency),
      growth,
      persistency: r2(persist),
      profitability,
    };

    const composite = r2(
      pillars.underwriting * 0.3 +
        pillars.solvency * 0.2 +
        growth * 0.2 +
        pillars.persistency * 0.15 +
        pillars.profitability * 0.15,
    );

    return {
      pillars,
      activeScores: Object.freeze({
        underwriting: pillars.underwriting,
        solvency: pillars.solvency,
        growth,
        persistency: pillars.persistency,
        profitability: pillars.profitability,
      }),
      composite,
      notApplicableFields: Object.freeze([]),
      omittedPillars: Object.freeze([]),
    };
  }

  private validateGuard(
    raw: Record<string, unknown>,
    guard?: InsuranceGuardContextV2,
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
      throw new Error(`unresolved insurance subSegment: ${resolvedSub}`);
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
        throw new Error(`unauthorized-na-field: ${field} is not authorized on sector.insurance`);
      }
    }
    if (effectiveNa.length === 1) {
      throw new Error(
        `paired-na-fields-required: IM-003 and IM-004 must BOTH be declared NOT_APPLICABLE together (got [${effectiveNa.join(', ')}])`,
      );
    }
    if (effectiveNa.length > 0) {
      if (resolvedSub === null) {
        throw new Error('selector-missing: subSegment required when declaring IM-003/IM-004 NOT_APPLICABLE');
      }
      if (!NA_SUBSECTORS.has(resolvedSub)) {
        throw new Error(`na-field-not-permitted-for-subsector: IM-003/IM-004 are NOT_APPLICABLE only for non-life subsegments (got ${resolvedSub})`);
      }
    }

    return { subSegment: resolvedSub, notApplicableFields: effectiveNa };
  }
}
