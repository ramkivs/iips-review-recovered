/**
 * Insurance Score Engine v3.0.0 — `G-3.Insurance` (`PHASEA-IMPL-G3-INSURANCE-IM007-V3`), 2026-12-08.
 *
 * What changed against v2.0.0 — exactly one expression:
 *
 *   v2.0.0:  const expense = 100 - Math.min(100, im007 * 2);
 *   v3.0.0:  const expense = this.band(this.calibration.expenseRatioFamily, im007);
 *
 * Everything else is reproduced from `InsuranceScoreEngineV2` so that a v2-vs-v3 comparison isolates the
 * expense ratio and nothing else:
 *
 *  - the five pillars and their weights — `underwriting 0.30 · solvency 0.20 · growth 0.20 ·
 *    persistency 0.15 · profitability 0.15`;
 *  - `underwriting = 0.60 × combined + 0.40 × expense`;
 *  - the frozen band tables for `IM-001`, `IM-002`, `IM-005`, `IM-003`/`IM-004` and the VNB-margin ladder;
 *  - the paired non-life `IM-003`/`IM-004` `NOT_APPLICABLE` guard and its `/ 0.80` renormalisation;
 *  - every refusal: absent or non-finite input, negative input, a contradictory subSegment, an unauthorised
 *    NA field, and a lone half of the paired NA declaration.
 *
 * ## What v3.0.0 deliberately does NOT carry forward
 *
 * v1.0.0 substitutes a **neutral `50`** when `IM-007` is absent. v3.0.0 **refuses** instead. A missing input
 * is `NOT_APPLICABLE` with pillar renormalisation, never a neutral score — the rule `W11-DB` established and
 * every v3 generation since has honoured. Silently scoring a missing expense ratio at the midpoint would
 * understate a genuine gap.
 *
 * ## Provenance
 *
 * Boundaries and scores are `PA-W11-SCORE-07` (`IRR-W11-INSURANCE-IM007-SCORES-2026-12-08`), not
 * `PA-PH-A-07`, which approved the formula and withheld the numbers. See `InsuranceCalibrationV3.ts`.
 *
 * Not certified, not registered, not routable: `PENDING_VERIFICATION`, `liveQualificationAllowed: false`.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import type { InsuranceMetricValues } from '../metrics/InsuranceMetrics';
import type { InsuranceCalibrationProfileV3 } from '../calibration/InsuranceCalibrationV3';

const r2 = (x: number) => Math.round(x * 10) / 10;

export interface InsurancePillarsV3 {
  underwriting: number;
  solvency: number;
  growth: number | null;
  persistency: number;
  profitability: number;
}

export interface InsuranceScoreResultV3 {
  pillars: InsurancePillarsV3;
  activeScores: Readonly<Record<string, number>>;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
  /** The `IM-007` band score actually used. Published so a caller can audit the one value this version changes. */
  expenseRatioScore: number;
}

export interface InsuranceGuardContextV3 {
  readonly subSegment?: string | null;
  readonly notApplicableFields?: readonly string[];
}

function normaliseClassification(raw: string | null): string | null {
  if (raw === null) return null;
  const normalised = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalised === '' ? null : normalised;
}

/* ---- frozen band tables, transcribed from InsuranceScoreEngineV2 (NOT re-derived) ---- */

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

export class InsuranceScoreEngineV3 {
  constructor(private readonly calibration: InsuranceCalibrationProfileV3) {}

  score(
    metrics: InsuranceMetricValues,
    rawInput: Record<string, unknown> = {},
    guard?: InsuranceGuardContextV3,
  ): InsuranceScoreResultV3 {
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

    /* PA-W11-SCORE-07. This is the ONLY expression that differs from v2.0.0. The frozen transform
     * `100 - Math.min(100, im007 * 2)` is not called, not approximated and not preserved here. */
    const expense = this.band(this.calibration.expenseRatioFamily, im007);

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
      const pillars: InsurancePillarsV3 = {
        underwriting,
        solvency: r2(solvency),
        growth: null,
        persistency: r2(persist),
        profitability,
      };
      // Paired PA-B4-NA-05/06: omit growth (0.20) and renormalise remaining 4 weights over 0.80.
      const composite = r2(
        (pillars.underwriting * 0.3 +
          pillars.solvency * 0.2 +
          pillars.persistency * 0.15 +
          pillars.profitability * 0.15) /
          0.8,
      );
      return deepFreeze({
        pillars,
        activeScores: {
          underwriting: pillars.underwriting,
          solvency: pillars.solvency,
          persistency: pillars.persistency,
          profitability: pillars.profitability,
        },
        composite,
        notApplicableFields: ['IM-003', 'IM-004'],
        omittedPillars: ['growth'],
        expenseRatioScore: expense,
      });
    }

    const im003 = requireFinite('IM-003');
    const im004 = requireFinite('IM-004');
    if (im003 < 0) throw new Error(`invalid-negative IM-003: ${im003}`);

    const ape = bandApe(im003);
    const marginPct = vnbMargin(im003, im004);
    const vnbScore = marginPct >= 20 ? 90 : marginPct >= 10 ? 70 : marginPct >= 0 ? 50 : 20;
    const growth = r2(0.5 * ape + 0.5 * vnbScore);

    const pillars: InsurancePillarsV3 = {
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

    return deepFreeze({
      pillars,
      activeScores: {
        underwriting: pillars.underwriting,
        solvency: pillars.solvency,
        growth,
        persistency: pillars.persistency,
        profitability: pillars.profitability,
      },
      composite,
      notApplicableFields: [],
      omittedPillars: [],
      expenseRatioScore: expense,
    });
  }

  /**
   * The band resolver. First match wins, so the ladder must be authored descending. `<15` and `>=30` are
   * complementary, so no finite value falls through — a fall-through throws rather than defaulting, because a
   * silent default would be the neutral-score defect this generation exists to remove.
   */
  private band(metricId: string, value: number): number {
    const bands = this.calibration.bandScores[metricId] as unknown as Array<string | number>[];
    if (!Array.isArray(bands) || bands.length === 0) {
      throw new Error(`no band family for ${metricId}`);
    }
    for (const b of bands) {
      const op = b[0] as string;
      if (op === 'gt' && value > (b[1] as number)) return b[2] as number;
      if (op === 'gte' && value >= (b[1] as number)) return b[2] as number;
      if (op === 'lt' && value < (b[1] as number)) return b[2] as number;
      if (op === 'range' && value >= (b[1] as number) && value <= (b[2] as number)) return b[3] as number;
    }
    throw new Error(`no band for ${metricId} value ${value}`);
  }

  private validateGuard(
    raw: Record<string, unknown>,
    guard?: InsuranceGuardContextV3,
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
      guardSub = rawGuard.subSegment === undefined || rawGuard.subSegment === null ? null : normaliseClassification(rawGuard.subSegment);
      guardNa = rawGuard.notApplicableFields.map((x) => {
        if (typeof x !== 'string' || x.trim() === '') throw new Error('invalid notApplicableFields entry');
        return x;
      });
    }

    const candidates: string[] = [];
    for (const v of [guard?.subSegment, raw.subSegment, raw.subsegment, raw.segment]) {
      if (v !== undefined) {
        if (typeof v !== 'string') throw new Error('invalid subSegment selector type');
        const norm = normaliseClassification(v);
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
