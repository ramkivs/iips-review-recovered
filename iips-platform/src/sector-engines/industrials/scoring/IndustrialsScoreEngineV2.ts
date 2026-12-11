/**
 * Industrials Score Engine v2.0.0 — IES-014 v2.0 (PA-B4-NA-04 + PA-B4-NA-GUARD).
 * - PA-B4-NA-GUARD whitelist is STRICTLY ['backlog'] ONLY (aftermarketShare excluded in v2.0.0 per Part C §B.4.3).
 * - Closed 6-segment enum ONLY (distributor / logistics / trading remain FIELD_SELECTOR_UNRESOLVED / fail closed).
 * - archetype (5-enum) strictly isolated from subsegment and never authorizes backlog NOT_APPLICABLE.
 * - Eliminates v1.0.0 NaN composite poisoning on omitted backlog by passing null into renorm().
 */
import type { IndustrialsInput } from '../metrics/IndustrialsMetrics';
import type { IndustrialsCalibrationProfileV2 } from '../calibration/IndustrialsCalibrationV2';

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

export interface IndustrialsInputV2 extends Omit<IndustrialsInput, 'backlog'> {
  backlog?: number;
  readonly [key: string]: unknown;
}

export interface IndustrialsPillarsV2 {
  quality: number;
  growth: number;
  risk: number;
  profitability: number;
  capitalEfficiency: number;
  valuation: number;
}

export interface IndustrialsScoreResultV2 {
  pillars: IndustrialsPillarsV2;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
}

export interface IndustrialsGuardContextV2 {
  readonly subsegment?: string | null;
  readonly archetype?: string | null;
  readonly notApplicableFields?: readonly string[];
}

const APPLICABLE_SUBSECTORS = new Set(['capital-goods', 'aero-defense', 'eandc', 'electrical-equipment', 'diversified']);
const NA_SUBSECTORS = new Set(['transportation']);
const ALL_ARCHETYPES = new Set(['oem', 'aftermarket', 'epc', 'distributor', 'diversified']);
const ALLOWED_NA_FIELDS = new Set(['backlog']);
const REQUIRED_NUMERIC_ALWAYS = [
  'ebitdaMargin',
  'revenueGrowth',
  'debtEbitda',
  'evEbitda',
  'roce',
  'bookToBill',
  'aftermarketShare',
  'fcfYield',
  'orderGrowth',
  'operatingMargin',
  'projectRiskExposure',
] as const;

export class IndustrialsScoreEngineV2 {
  constructor(private readonly calibration: IndustrialsCalibrationProfileV2) {}

  band(mid: string, value: number): number {
    const bands = this.calibration.bandScores[mid] as unknown as Array<string | number>[];
    if (!bands) throw new Error(`unknown metric band: ${mid}`);
    for (const b of bands) {
      const op = b[0] as string;
      if (op === 'lt' && value < (b[1] as number)) return b[2] as number;
      if (op === 'gte' && value >= (b[1] as number)) return b[2] as number;
      if (op === 'range' && value >= (b[1] as number) && value < (b[2] as number)) return b[3] as number;
    }
    throw new Error(`no band for ${mid} value ${value}`);
  }

  score(input: IndustrialsInputV2, guard?: IndustrialsGuardContextV2): IndustrialsScoreResultV2 {
    const raw = input as Record<string, unknown>;
    const { subsegment, archetype, notApplicableFields } = this.validateGuard(raw, guard);
    const backlogNa = notApplicableFields.includes('backlog');

    const nums: Record<string, number> = {};
    for (const field of REQUIRED_NUMERIC_ALWAYS) {
      const v = raw[field];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`missing-or-invalid required field ${field}: must be finite number`);
      }
      nums[field] = v;
    }

    if (backlogNa) {
      if (raw.backlog !== undefined) {
        throw new Error('na-field-value-contradiction: backlog declared NOT_APPLICABLE but value was supplied');
      }
    } else {
      const bl = raw.backlog;
      if (typeof bl !== 'number' || !Number.isFinite(bl) || bl < 0) {
        throw new Error('missing-or-invalid required field backlog: must be finite >= 0');
      }
      nums.backlog = bl;
    }

    const im001 = this.band('IM-001', nums.ebitdaMargin);
    const im002 = this.band('IM-002', nums.revenueGrowth);
    const im003 = this.band('IM-003', nums.debtEbitda);
    const im004 = this.band('IM-004', nums.evEbitda);
    const im005 = this.band('IM-005', nums.roce);
    const im006: number | null = backlogNa ? null : this.band('IM-006', nums.backlog);
    this.band('IM-007', nums.bookToBill); // validated declared metric
    const im008 = this.band('IM-008', nums.aftermarketShare);
    const im009 = this.band('IM-009', nums.fcfYield);
    const im010 = this.band('IM-010', nums.orderGrowth);
    const im011 = this.band('IM-011', nums.operatingMargin);
    const im012 = this.band('IM-012', nums.projectRiskExposure);

    const execution = (im001 + im011) / 2;
    const quality = im008 * 0.4 + im011 * 0.35 + execution * 0.25;
    // PA-B4-NA-04: use null (never NaN) when backlog is authorized NA, renormalizing IM-010 (0.35) + IM-002 (0.25) over 0.60.
    const growth = renorm(pair(im006, 0.4), [im010, 0.35], [im002, 0.25]);
    const risk = im003 * 0.7 + im012 * 0.3;
    const profitability = im001 * 0.4 + im011 * 0.4 + im005 * 0.2;
    const capitalEfficiency = im009 * 0.5 + im005 * 0.5;
    const valuation = im004;

    const pillars: IndustrialsPillarsV2 = {
      quality,
      growth,
      risk,
      profitability,
      capitalEfficiency,
      valuation,
    };

    const seg = this.calibration.segments[subsegment];
    const archetypeMult = this.calibration.archetypeRisk[archetype];
    const w = [...seg.w];
    w[2] = w[2] * archetypeMult;

    const composite = r1h2e(
      pillars.quality * w[0] +
        pillars.growth * w[1] +
        pillars.risk * w[2] +
        pillars.profitability * w[3] +
        pillars.capitalEfficiency * w[4] +
        pillars.valuation * w[5],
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
    guard?: IndustrialsGuardContextV2,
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
    if (!subsegment || (!APPLICABLE_SUBSECTORS.has(subsegment) && !NA_SUBSECTORS.has(subsegment))) {
      throw new Error(`selector-missing-or-invalid: industrials subsegment must be closed 6-enum (got ${String(subsegment)})`);
    }

    // Independent archetype validation (closed 5-enum; never defaults to 1.0 when unlisted or missing).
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
    const archetype = distinctArchs[0];
    if (!archetype || !ALL_ARCHETYPES.has(archetype)) {
      throw new Error(`selector-missing-or-invalid: industrials archetype must be closed 5-enum (got ${String(archetype)})`);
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
        throw new Error(`unauthorized-na-field: ${field} is not authorized in PA-B4-NA-GUARD on sector.industrials`);
      }
      if (!NA_SUBSECTORS.has(subsegment)) {
        throw new Error(`na-field-not-permitted-for-subsector: backlog is NOT_APPLICABLE only for transportation (got ${subsegment})`);
      }
    }

    return { subsegment, archetype, notApplicableFields: effectiveNa };
  }
}

function pair(score: number | null, weight: number): [number, number] | null {
  return score === null ? null : [score, weight];
}

function renorm(...items: Array<[number, number] | null>): number {
  const avail = items.filter((x): x is [number, number] => x !== null);
  if (avail.length === 0) return 0;
  const wsum = avail.reduce((a, [, w]) => a + w, 0);
  return avail.reduce((a, [s, w]) => a + s * w, 0) / wsum;
}
