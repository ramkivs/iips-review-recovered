/**
 * Materials Score Engine v3.0.0 — `G-3.Materials` (`PHASEA-IMPL-G3-MATERIALS-V3`), 2026-12-08.
 *
 * What changed against v2.0.0:
 *  - `MM-004` (ROCE) is banded on the approved cyclical ladder `<8 → 40 / 8–14 → 60 / 14–20 → 75 /
 *    ≥20 → 90`. v1.0.0/v2.0.0 banded it `<25 / 25–35 / 35–45 / ≥45`, which scored most Indian
 *    steel and cement issuers at the floor because typical ROCE there runs 8–22 %.
 *  - `MM-008` (valuation) is banded per subsegment on `EV_TO_TRAILING_EBITDA_X`. v1.0.0/v2.0.0 used
 *    a single `<10 / 10–25 / 25–30 / ≥30` ladder that never declared which multiple it was.
 *  - `MM-007` is removed (`PA-PH-A-19`, applied under `PA-W11-SCORE-08`, 2026-12-22): quality is
 *    100 % `MM-001` and risk is 100 % `MM-005`, with the pillar weights unchanged. A supplied
 *    `MM-007` is ignored.
 *  - A declared `MM-002` `NOT_APPLICABLE` is accepted only for `diversified` (`PA-B4-NA-10`,
 *    `PA-W11-SCORE-08`).
 *  - Every input except `MM-006` is required (PA ruling 2026-12-23, `PA-W11-SCORE-08` §7). Leaving a
 *    figure out renormalised its weight away, which could restore a score the ratified ladders had
 *    lowered. `diversified` still declares `MM-002` `NOT_APPLICABLE` instead of supplying it.
 *
 * Everything else is preserved from v2.0.0 deliberately — this is not a recalibration of the sector:
 *  - Option `59-Pillar-1`: `valuation = 100 % MM-008`.
 *  - `MM-003` keeps its v2.0.0 growth table (`mm003-growth-table-v2`), which is *not* the approved
 *    `PA-PH-A-06` row and must not be silently changed by this tranche.
 *  - `MM-002` keeps its per-subsegment volume scale.
 *
 * A missing `MM-006` (reserve life) is `NOT_APPLICABLE` and the composite renormalises over the other
 * pillars, rather than reaching a neutral default. `v1.0.0` and `v2.0.0` are untouched.
 */
import type { MaterialsInput } from '../metrics/MaterialsMetrics';
import type { MaterialsCalibrationProfileV3 } from '../calibration/MaterialsCalibrationV3';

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

export interface MaterialsPillarsV3 {
  quality: number;
  growth: number;
  risk: number;
  profitability: number;
  capitalEfficiency: number;
  valuation: number;
}

export interface MaterialsScoreResultV3 {
  pillars: MaterialsPillarsV3;
  composite: number;
  notApplicableFields: readonly string[];
  notApplicablePillars: readonly string[];
  warnings: readonly string[];
}

export interface MaterialsGuardContextV3 {
  readonly subsegment?: string | null;
  readonly archetype?: string | null;
  readonly notApplicableFields?: readonly string[];
}

const SINGLE_COMMODITY_SUBSEGMENTS = new Set(['steel', 'cement', 'aluminium']);
const ALL_SUBSEGMENTS = new Set(['steel', 'cement', 'aluminium', 'diversified']);
const ALL_ARCHETYPES = new Set(['integrated', 'producer', 'processor', 'hybrid']);
const ALLOWED_NA_FIELDS = new Set(['MM-002']);
/** `MM-007` is not listed: it was removed (`PA-PH-A-19`), so a supplied value is never read. */
const ALL_NUMERIC_FIELDS = ['MM-001', 'MM-002', 'MM-003', 'MM-004', 'MM-005', 'MM-006', 'MM-008'] as const;
/** All of them but reserve life (`MM-006`). `MM-002` is not asked of a `diversified` issuer. */
const REQUIRED_FIELDS = ['MM-001', 'MM-002', 'MM-003', 'MM-004', 'MM-005', 'MM-008'] as const;

/** Metrics whose ladder is chosen by the `subsegment` selector. */
const SUBSEGMENT_BANDED = new Set(['MM-002', 'MM-008']);

export class MaterialsScoreEngineV3 {
  constructor(private readonly calibration: MaterialsCalibrationProfileV3) {}

  /**
   * Resolve one band. `subsegment` is required for the subsegment-banded metrics and is never
   * defaulted: a silent fallback would score an issuer on another segment's ladder.
   */
  band(metricId: string, value: number, subsegment?: string): number {
    let bands: Array<string | number>[] | undefined;
    if (SUBSEGMENT_BANDED.has(metricId)) {
      if (!subsegment) {
        throw new Error(`no ${metricId} band scale without a subsegment: ${String(subsegment)}`);
      }
      bands = this.calibration.bandScoresBySubsegment[metricId]?.[subsegment] as unknown as
        | Array<string | number>[]
        | undefined;
      if (!bands) {
        throw new Error(`no ${metricId} band scale for subsegment: ${String(subsegment)}`);
      }
    } else {
      bands = this.calibration.bandScores[metricId] as unknown as Array<string | number>[] | undefined;
    }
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

  score(input: MaterialsInput, guard?: MaterialsGuardContextV3): MaterialsScoreResultV3 {
    const raw = input as Record<string, unknown>;
    const { subsegment, archetype, notApplicableFields } = this.validateGuard(raw, guard);
    const mm002IsNa = notApplicableFields.includes('MM-002');

    /* A single-commodity issuer has a volume scale, so it may not declare MM-002 away. Before
     * PA-W11-SCORE-08 the declaration was accepted and lifted the composite. */
    if (mm002IsNa && SINGLE_COMMODITY_SUBSEGMENTS.has(subsegment)) {
      throw new Error(
        `na-field-not-permitted-for-subsector: MM-002 is NOT_APPLICABLE only for diversified (got ${subsegment})`,
      );
    }
    if (subsegment === 'diversified' && !mm002IsNa) {
      throw new Error(
        `na-guard-required: subsegment=diversified has no single-commodity MM-002 scale and requires notApplicableFields=['MM-002']`,
      );
    }

    /* A figure left out used to drop its weight and could lift the composite, so it is refused
     * (PA-W11-SCORE-08 §7). */
    for (const field of REQUIRED_FIELDS) {
      if (field === 'MM-002' && mm002IsNa) continue;
      if (!Number.isFinite(raw[field])) {
        throw new Error(`missing-or-invalid required field ${field}: must be finite number`);
      }
    }

    /* Collect the finite numbers. Only MM-006 can be absent here: it is NOT_APPLICABLE rather than an
     * error, the pillar renormalises and the absence stays visible to the caller. */
    const nums: Record<string, number> = {};
    const absent: string[] = [];
    const warnings: string[] = [];
    for (const field of ALL_NUMERIC_FIELDS) {
      if (field === 'MM-002' && mm002IsNa) {
        if (raw[field] !== undefined) {
          throw new Error('na-field-value-contradiction: MM-002 declared NOT_APPLICABLE but value was supplied');
        }
        continue;
      }
      const v = raw[field];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        absent.push(field);
        continue;
      }
      nums[field] = v;
    }

    if (nums['MM-002'] !== undefined) {
      if (nums['MM-002'] < 0) {
        throw new Error(`invalid-negative MM-002: ${nums['MM-002']} must be >= 0 kt`);
      }
      const maxPlausibleKt = this.calibration.plausibilityThresholds['MM-002']?.maxPlausibleKt ?? 500000;
      if (nums['MM-002'] > maxPlausibleKt) {
        warnings.push(
          `plausibility-warning: MM-002=${nums['MM-002']} kt exceeds ${maxPlausibleKt} kt (verify kt unit normalization)`,
        );
      }
    }

    /* Negative values are invalid for every metric on this ladder; EV/EBITDA and ROCE both become
     * meaningless below a positive denominator, and the derivation layer already refuses those. */
    for (const [field, v] of Object.entries(nums)) {
      if (v < 0) throw new Error(`invalid-negative ${field}: ${v} must be >= 0`);
    }

    const s = (metricId: string): number | null => {
      const v = nums[metricId];
      if (v === undefined) return null;
      return SUBSEGMENT_BANDED.has(metricId) ? this.band(metricId, v, subsegment) : this.band(metricId, v);
    };

    const sMm001 = s('MM-001');
    const sMm002 = mm002IsNa ? null : s('MM-002');
    const sMm003 = s('MM-003');
    const sMm004 = s('MM-004'); // G-3.Materials: the approved cyclical ROCE ladder
    const sMm005 = s('MM-005');
    const sMm006 = s('MM-006');
    const sMm008 = s('MM-008'); // G-3.Materials: subsegment EV/EBITDA ladders

    /* Pillar assembly follows v2.0.0 with null-propagation added, except that MM-007 no longer
     * enters quality or risk. */
    const combine = (...parts: readonly (readonly [number | null, number])[]): number | null => {
      const available = parts.filter((p): p is readonly [number, number] => p[0] !== null);
      if (available.length === 0) return null;
      const weight = available.reduce((sum, [, w]) => sum + w, 0);
      return available.reduce((sum, [score, w]) => sum + score * w, 0) / weight;
    };

    const quality = sMm001;
    const growth = mm002IsNa ? sMm003 : combine([sMm002, 0.5], [sMm003, 0.5]);
    const risk = sMm005;
    const profitability = combine([sMm003, 0.5], [sMm004, 0.5]);
    const capitalEfficiency = sMm006;
    // Option 59-Pillar-1: valuation is 100 % MM-008.
    const valuation = sMm008;

    const notApplicablePillars: string[] = [];
    const push = (name: string, v: number | null): void => {
      if (v === null) notApplicablePillars.push(name);
    };
    push('quality', quality);
    push('growth', growth);
    push('risk', risk);
    push('profitability', profitability);
    push('capital-efficiency', capitalEfficiency);
    push('valuation', valuation);

    const pillars: MaterialsPillarsV3 = {
      quality: quality === null ? 0 : r1h2e(quality),
      growth: growth === null ? 0 : r1h2e(growth),
      risk: risk === null ? 0 : r1h2e(risk),
      profitability: profitability === null ? 0 : r1h2e(profitability),
      capitalEfficiency: capitalEfficiency === null ? 0 : r1h2e(capitalEfficiency),
      valuation: valuation === null ? 0 : r1h2e(valuation),
    };

    const segment = this.calibration.segments[subsegment];
    if (!segment) throw new Error(`unknown materials segment calibration: ${subsegment}`);
    const archetypeRisk = this.calibration.archetypeRisk[archetype];
    if (archetypeRisk === undefined) {
      throw new Error(`unknown materials archetype calibration: ${archetype}`);
    }

    const w = { ...segment.weights };
    w.risk = w.risk * archetypeRisk;

    const named: readonly (readonly [string, number, number])[] = [
      ['quality', pillars.quality, w.quality],
      ['growth', pillars.growth, w.growth],
      ['risk', pillars.risk, w.risk],
      ['profitability', pillars.profitability, w.profitability],
      ['capital-efficiency', pillars.capitalEfficiency, w.capitalEfficiency],
      ['valuation', pillars.valuation, w.valuation],
    ];
    const applicable = named.filter(([name, , weight]) => weight !== 0 && !notApplicablePillars.includes(name));
    const weightSum = applicable.reduce((sum, [, , weight]) => sum + weight, 0);
    const composite =
      weightSum === 0 ? 0 : r1h2e(applicable.reduce((sum, [, score, weight]) => sum + score * weight, 0) / weightSum);

    return {
      pillars,
      composite,
      notApplicableFields: Object.freeze(absent.filter((f) => !(f === 'MM-002' && mm002IsNa))),
      notApplicablePillars: Object.freeze(notApplicablePillars),
      warnings: Object.freeze(warnings),
    };
  }

  private validateGuard(
    raw: Record<string, unknown>,
    guard?: MaterialsGuardContextV3,
  ): { subsegment: string; archetype: string; notApplicableFields: string[] } {
    const rawGuard = raw.__naGuard as
      | {
          schemaVersion?: unknown;
          subSegment?: unknown;
          archetype?: unknown;
          notApplicableFields?: unknown;
        }
      | undefined;

    let guardSub: string | null | undefined;
    let guardArch: string | null | undefined;
    let guardNa: string[] | undefined;

    if (rawGuard !== undefined) {
      if (typeof rawGuard !== 'object' || rawGuard === null || rawGuard.schemaVersion !== 'b4-na-guard/2.0.0') {
        throw new Error('invalid __naGuard schemaVersion');
      }
      if (rawGuard.subSegment !== undefined && rawGuard.subSegment !== null && typeof rawGuard.subSegment !== 'string') {
        throw new Error('invalid __naGuard.subSegment');
      }
      if (rawGuard.archetype !== undefined && rawGuard.archetype !== null && typeof rawGuard.archetype !== 'string') {
        throw new Error('invalid __naGuard.archetype');
      }
      if (!Array.isArray(rawGuard.notApplicableFields)) {
        throw new Error('invalid __naGuard.notApplicableFields');
      }
      guardSub =
        rawGuard.subSegment === undefined || rawGuard.subSegment === null
          ? null
          : normaliseClassificationLocal(rawGuard.subSegment);
      guardArch =
        rawGuard.archetype === undefined || rawGuard.archetype === null
          ? null
          : normaliseClassificationLocal(rawGuard.archetype);
      guardNa = rawGuard.notApplicableFields.map((x) => {
        if (typeof x !== 'string' || x.trim() === '') throw new Error('invalid notApplicableFields entry');
        return x;
      });
    }

    const subCandidates: string[] = [];
    for (const v of [guard?.subsegment, raw.subsegment, raw.subSegment, raw.segment]) {
      if (v !== undefined) {
        if (typeof v !== 'string') throw new Error('invalid subsegment selector type');
        const norm = normaliseClassificationLocal(v);
        if (norm === null) throw new Error('empty subsegment selector');
        subCandidates.push(norm);
      }
    }
    if (guardSub !== undefined && guardSub !== null) subCandidates.push(guardSub);
    const distinctSubs = [...new Set(subCandidates)];
    if (distinctSubs.length > 1) {
      throw new Error(`conflicting subsegment selectors: ${distinctSubs.join(', ')}`);
    }
    const subsegment = distinctSubs[0];
    if (subsegment === undefined) throw new Error('missing subsegment selector');
    if (!ALL_SUBSEGMENTS.has(subsegment)) throw new Error(`unknown materials subsegment: ${subsegment}`);

    const archCandidates: string[] = [];
    for (const v of [guard?.archetype, raw.archetype]) {
      if (v !== undefined) {
        if (typeof v !== 'string') throw new Error('invalid archetype selector type');
        const norm = normaliseClassificationLocal(v);
        if (norm === null) throw new Error('empty archetype selector');
        archCandidates.push(norm);
      }
    }
    if (guardArch !== undefined && guardArch !== null) archCandidates.push(guardArch);
    const distinctArchs = [...new Set(archCandidates)];
    if (distinctArchs.length > 1) {
      throw new Error(`conflicting archetype selectors: ${distinctArchs.join(', ')}`);
    }
    const archetype = distinctArchs[0];
    if (archetype === undefined) throw new Error('missing archetype selector');
    if (!ALL_ARCHETYPES.has(archetype)) throw new Error(`unknown materials archetype: ${archetype}`);

    const rawNa = raw.notApplicableFields;
    const declaredNa: string[] = [];
    for (const source of [guard?.notApplicableFields, Array.isArray(rawNa) ? (rawNa as unknown[]) : undefined, guardNa]) {
      if (source === undefined) continue;
      for (const entry of source) {
        if (typeof entry !== 'string' || entry.trim() === '') throw new Error('invalid notApplicableFields entry');
        if (!ALLOWED_NA_FIELDS.has(entry)) throw new Error(`notApplicableFields may only contain MM-002, got: ${entry}`);
        declaredNa.push(entry);
      }
    }

    return { subsegment, archetype, notApplicableFields: [...new Set(declaredNa)] };
  }
}
