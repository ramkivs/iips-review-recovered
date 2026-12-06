/**
 * Materials Score Engine v2.0.0 — IES-020 v2.0 (PA-B4-CAL-059 + PA-B4-NA-10).
 * - Candidate 59-Scale-A: commodity-normalised kt bands per steel | cement | aluminium.
 * - Option 59-Div-1 / PA-B4-NA-10: diversified resolves MM-002 NOT_APPLICABLE via PA-B4-NA-GUARD (growth = 100% MM-003).
 * - Option 59-Pillar-1: valuation = 100% MM-008 always (MM-002 removed from valuation).
 * - Archetype (G2) isolated strictly from subsegment (G1) and NA authorization.
 * - Plausibility warning emitted when MM-002 > 500,000 kt without rejecting or clamping.
 */
import type { MaterialsInput } from '../metrics/MaterialsMetrics';
import type { MaterialsCalibrationProfileV2 } from '../calibration/MaterialsCalibrationV2';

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

export interface MaterialsPillarsV2 {
  quality: number;
  growth: number;
  risk: number;
  profitability: number;
  capitalEfficiency: number;
  valuation: number;
}

export interface MaterialsScoreResultV2 {
  pillars: MaterialsPillarsV2;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
  warnings: readonly string[];
}

export interface MaterialsGuardContextV2 {
  readonly subsegment?: string | null;
  readonly archetype?: string | null;
  readonly notApplicableFields?: readonly string[];
}

const SINGLE_COMMODITY_SUBSEGMENTS = new Set(['steel', 'cement', 'aluminium']);
const ALL_SUBSEGMENTS = new Set(['steel', 'cement', 'aluminium', 'diversified']);
const ALL_ARCHETYPES = new Set(['integrated', 'producer', 'processor', 'hybrid']);
const ALLOWED_NA_FIELDS = new Set(['MM-002']);
const ALL_NUMERIC_FIELDS = ['MM-001', 'MM-002', 'MM-003', 'MM-004', 'MM-005', 'MM-006', 'MM-007', 'MM-008'] as const;

export class MaterialsScoreEngineV2 {
  constructor(private readonly calibration: MaterialsCalibrationProfileV2) {}

  band(metricId: string, value: number, subsegment?: string): number {
    let bands: Array<string | number>[] | undefined;
    if (metricId === 'MM-002') {
      if (!subsegment || !SINGLE_COMMODITY_SUBSEGMENTS.has(subsegment)) {
        throw new Error(`no MM-002 band scale for subsegment: ${String(subsegment)}`);
      }
      bands = this.calibration.bandScoresBySubsegment['MM-002']?.[subsegment] as unknown as Array<string | number>[] | undefined;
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

  score(input: MaterialsInput, guard?: MaterialsGuardContextV2): MaterialsScoreResultV2 {
    const raw = input as Record<string, unknown>;
    const { subsegment, archetype, notApplicableFields } = this.validateGuard(raw, guard);
    const mm002IsNa = notApplicableFields.includes('MM-002');

    if (subsegment === 'diversified' && !mm002IsNa) {
      throw new Error(`na-guard-required: subsegment=diversified has no single-commodity MM-002 scale and requires notApplicableFields=['MM-002']`);
    }

    const nums: Record<string, number> = {};
    for (const field of ALL_NUMERIC_FIELDS) {
      if (field === 'MM-002' && mm002IsNa) {
        if (raw[field] !== undefined) {
          throw new Error('na-field-value-contradiction: MM-002 declared NOT_APPLICABLE but value was supplied');
        }
        continue;
      }
      const v = raw[field];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`missing-or-invalid required field ${field}: must be finite number`);
      }
      nums[field] = v;
    }

    const warnings: string[] = [];
    if (!mm002IsNa) {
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

    const sMm001 = this.band('MM-001', nums['MM-001']);
    const sMm003 = this.band('MM-003', nums['MM-003']);
    const sMm004 = this.band('MM-004', nums['MM-004']);
    const sMm005 = this.band('MM-005', nums['MM-005']);
    const sMm006 = this.band('MM-006', nums['MM-006']);
    const sMm007 = this.band('MM-007', nums['MM-007']);
    const sMm008 = this.band('MM-008', nums['MM-008']);

    const quality = sMm001 * 0.6 + sMm007 * 0.4;
    const growth = mm002IsNa ? sMm003 : this.band('MM-002', nums['MM-002'], subsegment) * 0.5 + sMm003 * 0.5;
    const risk = sMm005 * 0.7 + sMm007 * 0.3;
    const profitability = sMm003 * 0.5 + sMm004 * 0.5;
    const capitalEfficiency = sMm006;
    // Option 59-Pillar-1: static volume MM-002 removed from valuation.
    const valuation = sMm008;

    const pillars: MaterialsPillarsV2 = {
      quality,
      growth,
      risk,
      profitability,
      capitalEfficiency,
      valuation,
    };

    const segment = this.calibration.segments[subsegment];
    if (!segment) {
      throw new Error(`unknown materials segment calibration: ${subsegment}`);
    }
    const archetypeRisk = this.calibration.archetypeRisk[archetype];
    if (archetypeRisk === undefined) {
      throw new Error(`unknown materials archetype calibration: ${archetype}`);
    }

    const w = { ...segment.weights };
    w.risk = w.risk * archetypeRisk;

    const pillarValues = [
      pillars.quality,
      pillars.growth,
      pillars.risk,
      pillars.profitability,
      pillars.capitalEfficiency,
      pillars.valuation,
    ];
    const weightValues = [w.quality, w.growth, w.risk, w.profitability, w.capitalEfficiency, w.valuation];
    let compositeRaw = 0;
    for (let i = 0; i < pillarValues.length; i++) {
      compositeRaw += pillarValues[i] * weightValues[i];
    }
    const composite = r1h2e(compositeRaw);

    return {
      pillars,
      composite,
      notApplicableFields: Object.freeze(notApplicableFields),
      omittedPillars: Object.freeze([]),
      warnings: Object.freeze(warnings),
    };
  }

  private validateGuard(
    raw: Record<string, unknown>,
    guard?: MaterialsGuardContextV2,
  ): { subsegment: string; archetype: string; notApplicableFields: string[] } {
    const rawGuard = raw.__naGuard as {
      schemaVersion?: unknown;
      subSegment?: unknown;
      archetype?: unknown;
      notApplicableFields?: unknown;
    } | undefined;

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
      guardSub = rawGuard.subSegment === undefined || rawGuard.subSegment === null ? null : normaliseClassificationLocal(rawGuard.subSegment);
      guardArch = rawGuard.archetype === undefined || rawGuard.archetype === null ? null : normaliseClassificationLocal(rawGuard.archetype);
      guardNa = rawGuard.notApplicableFields.map((x) => {
        if (typeof x !== 'string' || x.trim() === '') throw new Error('invalid notApplicableFields entry');
        return x;
      });
    }

    // Rule-specific subsegment aliases (never cross-checked against archetype).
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
      throw new Error(`classification-contradiction: subsegment aliases disagree (${distinctSubs.join(' vs ')})`);
    }
    const subsegment = distinctSubs[0];
    if (!subsegment || !ALL_SUBSEGMENTS.has(subsegment)) {
      throw new Error(`selector-missing-or-invalid: materials subsegment must be steel | cement | aluminium | diversified (got ${String(subsegment)})`);
    }

    // Independent archetype validation (G2).
    const archCandidates: string[] = [];
    for (const v of [guard?.archetype, raw.archetype]) {
      if (v !== undefined && v !== null) {
        if (typeof v !== 'string') throw new Error('invalid archetype selector type');
        const norm = normaliseClassificationLocal(v);
        if (norm === null) throw new Error('empty archetype selector');
        archCandidates.push(norm);
      }
    }
    if (guardArch !== undefined && guardArch !== null) archCandidates.push(guardArch);
    const distinctArchs = [...new Set(archCandidates)];
    if (distinctArchs.length > 1) {
      throw new Error(`classification-contradiction: archetype aliases disagree (${distinctArchs.join(' vs ')})`);
    }
    // PA-PH-A-20 / G-2b: `sector.materials::archetype` is REQUIRED for v2.0.0/v3.0.0. The former silent
    // `?? 'integrated'` default is withdrawn: scoring an unclassified issuer as integrated invented a
    // classification the filings never made. Absence now fails closed.
    const archetype = distinctArchs[0];
    if (archetype === undefined) {
      throw new Error('unresolved materials archetype: absent (PA-PH-A-20 requires sector.materials::archetype)');
    }
    if (!ALL_ARCHETYPES.has(archetype)) {
      throw new Error(`unresolved materials archetype: ${archetype}`);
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
        throw new Error(`unauthorized-na-field: ${field} is not authorized on sector.materials`);
      }
      if (subsegment !== 'diversified') {
        throw new Error(`na-field-not-permitted-for-subsector: MM-002 is NOT_APPLICABLE only for diversified (got ${subsegment})`);
      }
    }

    return { subsegment, archetype, notApplicableFields: effectiveNa };
  }
}
