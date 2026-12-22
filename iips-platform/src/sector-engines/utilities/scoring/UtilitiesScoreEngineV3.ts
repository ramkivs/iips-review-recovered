/**
 * Utilities Score Engine v3.0.0 — `G-3.Utilities` (`PHASEA-IMPL-G3-UTILITIES-PERATIO-V3`), 2026-12-08.
 *
 * What changed against v2.0.0, and only this:
 *  - `peRatio` (input `028`) is banded on the dedicated `UM-PE-RATIO` family.
 *    v1.0.0 and v2.0.0 read it through `UM-003-leverage` (`<3 / 3–4.5 / 4.5–6 / >6`, descending), so a
 *    utility at `10–30×` earnings scored `30` — the leverage floor — which is the defect recorded at
 *    `W10-62` L380. `UM-003-leverage` stays in force, unchanged, for `debtEbitda`.
 *
 * Boundary provenance, stated precisely because it is easy to conflate:
 *  - the four **boundaries** (`<12 / 12–18 / 18–25 / >25`) are `PA-PH-A-05 §11.1(5)`, approved 2026-12-04;
 *  - the four **scores** (`90 / 75 / 55 / 30`, descending) are the **separate** decision
 *    `PA-W11-SCORE-04`. `PA-PH-A-05` expressly withheld numeric scores pending separate authorisation and
 *    did NOT approve these values.
 *
 * Everything else is carried forward from v2.0.0 deliberately — this grant covers one row, not a
 * recalibration of the sector:
 *  - closed 5-segment taxonomy preserved (no silent expansion per Part B §5.2);
 *  - `Candidate 24-B`: `rateBaseGrowth` NOT_APPLICABLE solely for `ipp-merchant` -> omit the growth pillar
 *    and renormalise the remaining five ÷ `(1 - w.growth)`;
 *  - `PA-B4-NA-08`: `saidi` NOT_APPLICABLE for `gas-distribution | water-utilities | ipp-merchant |
 *    multi-utility`, with `quality = r1h2e((0.40*sOm + 0.30*sFfo) / 0.70)`;
 *  - `regulated-electric` keeps `saidi` **fail-closed**, as in v2.0.0.
 *
 * Gate Revision 11 (PA-W11-VER-01, SS16.639 ratified 2026-12-22) — NA-governance extension for the
 * utilities E-06 entry, on sealed-leg evidence (SS16.572/573 locks): `omEfficiency` and `peRatio` are
 * NOT_APPLICABLE-admissible in every segment (omEfficiency is NOT_DISCLOSED in all sealed filings and
 * no percentage is manufactured; peRatio has no Ind AS filing print) with their pillars renormalised —
 * quality reads `(0.30*sSaidi + 0.30*sFfo)/0.60` when omEfficiency is omitted (`sFfo` alone when saidi
 * is also omitted) and the valuation pillar is omitted ÷ `(1 - w.valuation)`. `regulated-electric` may
 * additionally declare `saidi` (UT-001 NOT_DISCLOSED lock) and `rateBaseGrowth` (UT-003 NOT_DISCLOSED
 * lock) NOT_APPLICABLE: saidi reuses the existing NA quality formula, rateBaseGrowth reuses the
 * Candidate 24-B growth-omission. Residual bounds UT-R2 7.7 / UT-R3 4.5 / UT-R4 8.3 / UT-R5 3.1
 * (combined 21.5) are probed in `w11-ev-utilities-probes.ts`. `multi-utility` saidi stays
 * fail-closed (selector unresolved, below). Scored paths are value-identical to the pre-Rev-11 engine.
 *
 * ONE further delta, also directed by the same grant (§4) and recorded here so it is not silent:
 *  - `multi-utility` `saidi` is **fail-closed** in v3.0.0. `PA-PH-A-01 §8.1(4)` governs it through a V6
 *    `IssuerRecord` attribute `hasElectricDistribution`, which **does not exist** in this codebase. v2.0.0
 *    permitted `multi-utility` to declare `saidi` NOT_APPLICABLE outright; that silently exempts a
 *    multi-utility *with* distribution assets from SAIDI, which is precisely what §8.1(4) forbids when the
 *    attribute is `undefined | null`. The selector is therefore left unresolved and refuses, rather than
 *    resolved by assumption. No selector, segment map or taxonomy value is changed. `gas-distribution`,
 *    `water-utilities` and `ipp-merchant` keep their v2.0.0 NOT_APPLICABLE behaviour unchanged.
 *
 * `v1.0.0` and `v2.0.0` are untouched.
 */
import type { UtilitiesInput } from '../metrics/UtilitiesMetrics';
import type { UtilitiesCalibrationProfileV3 } from '../calibration/UtilitiesCalibrationV3';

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

export interface UtilitiesInputV3 extends Omit<UtilitiesInput, 'rateBaseGrowth' | 'saidi' | 'allowedRoe' | 'demandGrowth' | 'transitionCapexIntensity' | 'revenueGrowth' | 'roe'> {
  rateBaseGrowth?: number;
  saidi?: number;
  allowedRoe?: number;
  demandGrowth?: number;
  transitionCapexIntensity?: number;
  revenueGrowth?: number;
  roe?: number;
  readonly [key: string]: unknown;
}

export interface UtilitiesPillarsV3 {
  quality: number;
  growth: number | null;
  risk: number;
  profitability: number;
  capitalEfficiency: number;
  valuation: number | null; // null iff peRatio declared NOT_APPLICABLE (Rev 11, SS16.639 R4)
}

export interface UtilitiesScoreResultV3 {
  pillars: UtilitiesPillarsV3;
  activeScores: Readonly<Record<string, number>>;
  composite: number;
  notApplicableFields: readonly string[];
  omittedPillars: readonly string[];
}

export interface UtilitiesGuardContextV3 {
  readonly segment?: string | null;
  readonly notApplicableFields?: readonly string[];
}

const CLOSED_SEGMENTS = new Set(['regulated-electric', 'gas-distribution', 'water-utilities', 'ipp-merchant', 'multi-utility']);
const RATE_BASE_NA_SEGMENTS = new Set(['ipp-merchant', 'regulated-electric']); // Rev 11 (SS16.639 R3): UT-003 NOT_DISCLOSED lock on regulated-electric
const SAIDI_NA_SEGMENTS = new Set(['gas-distribution', 'water-utilities', 'ipp-merchant', 'regulated-electric']); // Rev 11 (SS16.639 R2): UT-001 NOT_DISCLOSED lock on regulated-electric
/**
 * v3.0.0 only. `multi-utility` `saidi` cannot resolve NOT_APPLICABLE because the V6
 * `hasElectricDistribution` attribute that `PA-PH-A-01 §8.1(4)` requires for the decision is not
 * implemented. Failing closed is the only lawful outcome; assuming either value would invent the selector.
 */
const SAIDI_SELECTOR_UNRESOLVED_SEGMENTS = new Set(['multi-utility']);
const ALLOWED_NA_FIELDS = new Set(['rateBaseGrowth', 'saidi', 'omEfficiency', 'peRatio']); // Rev 11 (SS16.639 R1/R4): omEfficiency + peRatio NA-admissible in every segment
const REQUIRED_NUMERIC_ALWAYS = ['ffoDebt', 'ebitdaMargin', 'debtEbitda'] as const; // omEfficiency/peRatio required unless declared NOT_APPLICABLE (Rev 11)
const OPTIONAL_DECLARED_UNUSED = ['allowedRoe', 'demandGrowth', 'transitionCapexIntensity', 'revenueGrowth', 'roe'] as const;

export class UtilitiesScoreEngineV3 {
  constructor(private readonly calibration: UtilitiesCalibrationProfileV3) {}

  score(input: UtilitiesInputV3, guard?: UtilitiesGuardContextV3): UtilitiesScoreResultV3 {
    const raw = input as Record<string, unknown>;
    const { segment, regulatoryPosture, notApplicableFields } = this.validateGuard(raw, guard);
    const rateBaseNa = notApplicableFields.includes('rateBaseGrowth');
    const saidiNa = notApplicableFields.includes('saidi');
    const omNa = notApplicableFields.includes('omEfficiency');
    const peNa = notApplicableFields.includes('peRatio');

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

    if (omNa) {
      if (raw.omEfficiency !== undefined) {
        throw new Error('na-field-value-contradiction: omEfficiency declared NOT_APPLICABLE but value was supplied');
      }
    } else {
      const om = raw.omEfficiency;
      if (typeof om !== 'number' || !Number.isFinite(om)) {
        throw new Error('missing-or-invalid required field omEfficiency: must be finite number');
      }
      nums.omEfficiency = om;
    }

    if (peNa) {
      if (raw.peRatio !== undefined) {
        throw new Error('na-field-value-contradiction: peRatio declared NOT_APPLICABLE but value was supplied');
      }
    } else {
      const pe = raw.peRatio;
      if (typeof pe !== 'number' || !Number.isFinite(pe)) {
        throw new Error('missing-or-invalid required field peRatio: must be finite number');
      }
      nums.peRatio = pe;
    }

    const sEb = this.band('UM-001-ebitda-margin', nums.ebitdaMargin);
    const sFfo = this.band('UM-008-ffo-debt', nums.ffoDebt);
    const sOm = omNa ? undefined : this.band('UM-009-om-efficiency', nums.omEfficiency);
    const sLev = this.band('UM-003-leverage', nums.debtEbitda);
    // G-3.Utilities: peRatio moves to its own family. `debtEbitda` keeps `UM-003-leverage` above.
    const sVal = peNa ? undefined : this.band(this.calibration.peRatioFamily, nums.peRatio);

    // Rev 11 (SS16.639 R1): omEfficiency omission renormalises quality over the surviving reads;
    // saidi omission keeps the PA-B4-NA-08 formula. Both omitted -> sFfo alone.
    const quality = !omNa && !saidiNa
      ? r1h2e(sOm! * 0.4 + this.band('UM-011-saidi', nums.saidi) * 0.3 + sFfo * 0.3)
      : !omNa && saidiNa
        ? r1h2e((sOm! * 0.4 + sFfo * 0.3) / 0.7)
        : omNa && !saidiNa
          ? r1h2e((this.band('UM-011-saidi', nums.saidi) * 0.3 + sFfo * 0.3) / 0.6)
          : r1h2e(sFfo);

    const risk = r1h2e(sLev);
    const profitability = r1h2e(sEb * 0.6 + sFfo * 0.4);
    const capitalEfficiency = r1h2e(sFfo);
    const valuation = sVal ?? null;

    const seg = this.calibration.segments[segment];
    const w = seg.weights;

    // Candidate 24-B (growth omission on rateBaseGrowth NA) generalised at Rev 11: the valuation
    // pillar is likewise omitted when peRatio is declared NOT_APPLICABLE. Both legacy paths are
    // arithmetically identical to this form (full path denominator sums to 1.0).
    const growth = rateBaseNa ? null : r1h2e(this.band('UM-006-rate-base-growth', nums.rateBaseGrowth) * 0.8 + sEb * 0.2);

    const pillars: UtilitiesPillarsV3 = {
      quality,
      growth,
      risk,
      profitability,
      capitalEfficiency,
      valuation,
    };

    let denom = w.quality + w.risk + w.profitability + w.capitalEfficiency;
    let numer = quality * w.quality + risk * w.risk + profitability * w.profitability + capitalEfficiency * w.capitalEfficiency;
    if (growth !== null) { denom += w.growth; numer += growth * w.growth; }
    if (valuation !== null) { denom += w.valuation; numer += valuation * w.valuation; }
    const composite = r1h2e(numer / denom);

    const omittedPillars: string[] = [];
    if (growth === null) omittedPillars.push('growth');
    if (valuation === null) omittedPillars.push('valuation');
    const activeScores: Record<string, number> = { quality, risk, profitability, capitalEfficiency };
    if (growth !== null) activeScores.growth = growth;
    if (valuation !== null) activeScores.valuation = valuation;

    return {
      pillars,
      activeScores: Object.freeze(activeScores),
      composite,
      notApplicableFields: Object.freeze(notApplicableFields),
      omittedPillars: Object.freeze(omittedPillars),
    };
  }

  /**
   * Resolve one band, first match wins. Ops are evaluated in declaration order.
   *
   * `range` stays **inclusive at both ends**, exactly as in v1.0.0/v2.0.0. That is deliberate and load
   * bearing: all six inherited families (`UM-001`, `UM-003`, `UM-006`, `UM-008`, `UM-009`, `UM-011`) are
   * written as `lt` / `range` / `range` / `gt`, and making `range` half-open would leave their upper
   * boundaries (`45`, `6`, `8`, `20`, `35`, `300`) matching **no** band at all. `gte` is added for the
   * `UM-PE-RATIO` family only, so the approved half-open boundaries can be expressed without disturbing
   * the inherited ones.
   *
   * A missing family throws rather than iterating `undefined`.
   */
  private band(metricId: string, value: number): number {
    const bands = this.calibration.bandScores[metricId] as unknown as Array<string | number>[] | undefined;
    if (!Array.isArray(bands)) throw new Error(`unknown metric band: ${metricId}`);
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
    guard?: UtilitiesGuardContextV3,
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
        throw new Error(`na-field-not-permitted-for-subsector: rateBaseGrowth is NOT_APPLICABLE only for ipp-merchant | regulated-electric (got ${segment})`);
      }
      if (field === 'saidi' && SAIDI_SELECTOR_UNRESOLVED_SEGMENTS.has(segment)) {
        throw new Error(
          `FIELD_SELECTOR_UNRESOLVED: saidi applicability for ${segment} requires the V6 hasElectricDistribution ` +
            'attribute, which is not implemented; the selector is left unresolved rather than assumed',
        );
      }
      if (field === 'saidi' && !SAIDI_NA_SEGMENTS.has(segment)) {
        throw new Error(
          `na-field-not-permitted-for-subsector: saidi cannot be declared NOT_APPLICABLE for ${segment}`,
        );
      }
    }

    return { segment, regulatoryPosture, notApplicableFields: effectiveNa };
  }
}
