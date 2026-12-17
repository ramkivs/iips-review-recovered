/**
 * Hospitality Score Engine v3.0.0 (W11-DB) — the PA 014 / PA 017 corrections.
 *
 * What changed against v1.0.0, and why (both defects are recorded in the W11-DA-B5 report §3.3/§3.4):
 *  - EBITDA margin is banded **once**, undoubled, through `HM-011-ebitda-margin`. v1.0.0 evaluated
 *    `ebitdaMargin × 2` against the GOP table, so a 20 % margin scored the 90 ceiling.
 *  - ROIC is banded through `HM-012-roic` on a return scale. v1.0.0 evaluated `roic × 2` against
 *    `HM-009-revpar-growth`, scoring a 9 % ROIC as 90.
 *  - A missing input is `NOT_APPLICABLE` and the pillar renormalises over what is present, instead of
 *    silently reaching a neutral default.
 *
 * v1.0.0 is untouched and remains the live frozen engine; this file is additive and its calibration is
 * `PENDING_VERIFICATION` with `liveQualificationAllowed: false`.
 */
import type { HospitalityInput } from '../metrics/HospitalityMetrics';
import type { HospitalityCalibrationProfileV3 } from '../calibration/HospitalityCalibrationV3';

export interface HospitalityPillarsV3 {
  occupancy: number;
  demandRevpar: number;
  growth: number;
  profitability: number;
  earningsQuality: number;
  capitalRisk: number;
}

export interface HospitalityScoreResultV3 {
  pillars: HospitalityPillarsV3;
  composite: number;
  /** Pillars that could not be computed because every component input was absent. */
  notApplicable: readonly string[];
}

/** Round-half-to-even at one decimal, matching the frozen v1.0.0 basis. */
function r1h2e(x: number): number {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (frac === 0.5) return (floor % 2 === 0 ? floor : floor + 1) / 10;
  return Math.round(scaled) / 10;
}

type Pair = readonly [number, number] | null;

/** Weighted mean over the components that exist; `null` when none do. */
function renorm(...items: readonly Pair[]): number | null {
  const available = items.filter((item): item is readonly [number, number] => item !== null);
  if (available.length === 0) return null;
  const weight = available.reduce((sum, [, w]) => sum + w, 0);
  return available.reduce((sum, [score, w]) => sum + score * w, 0) / weight;
}

export class HospitalityScoreEngineV3 {
  constructor(private readonly calibration: HospitalityCalibrationProfileV3) {}

  score(input: HospitalityInput): HospitalityScoreResultV3 {
    const notApplicable: string[] = [];
    const readonlyInput = input as unknown as Record<string, number | undefined>;

    const value = (key: string): number | null => {
      const raw = readonlyInput[key];
      return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
    };

    const sOcc = this.maybeBand('HM-005-occupancy', value('occupancy'));
    const sRev = this.maybeBand('HM-007-revpar', value('revpar'));
    const sGop = this.maybeBand('HM-008-gop', value('gopMargin'));
    // W11-DB: undoubled, dedicated EBITDA band family.
    const sEbitda = this.maybeBand('HM-011-ebitda-margin', value('ebitdaMargin'));
    const sG = this.maybeBand('HM-009-revpar-growth', value('revparGrowth'));
    const sFee = this.maybeBand('HM-010-fee-mix', value('feeMix'));
    const sLev = this.maybeBand('HM-003-leverage', value('debtEbitda'));
    // W11-DB: undoubled, dedicated ROIC band family.
    const sRoic = this.maybeBand('HM-012-roic', value('roic'));
    const occupancy = sOcc ?? 0;
    if (sOcc === null) notApplicable.push('occupancy');

    /* PA-W11-VER-02 (v3.1.0): demandQualityMix is retired. The demandRevpar pillar is RevPAR at
     * weight 1.0 for every business model. The retired input carried 0.3 against a metric no issuer
     * discloses, so `renorm` collapsed to RevPAR 1.0 on every observation ever produced; this line
     * states that outcome instead of recomputing it from an input that is always absent. Absence of a
     * demand-quality disclosure is MISSING, never NOT_APPLICABLE — a missing input is not a finding
     * that the metric does not apply. Only an absent RevPAR makes the pillar inapplicable. */
    const demandRevparRaw = sRev;
    if (demandRevparRaw === null) notApplicable.push('demand-revpar');

    const profitabilityRaw = renorm(
      sGop === null ? null : [sGop, 0.6],
      sEbitda === null ? null : [sEbitda, 0.4],
    );
    if (profitabilityRaw === null) notApplicable.push('profitability');

    const growth = sG ?? 0;
    if (sG === null) notApplicable.push('growth');
    const earningsQuality = sFee ?? 0;
    if (sFee === null) notApplicable.push('earnings-quality');

    const capitalRiskRaw = renorm(
      sLev === null ? null : [sLev, 0.7],
      sRoic === null ? null : [sRoic, 0.3],
    );
    if (capitalRiskRaw === null) notApplicable.push('capital-risk');

    const pillars: HospitalityPillarsV3 = {
      occupancy,
      demandRevpar: demandRevparRaw === null ? 0 : r1h2e(demandRevparRaw),
      growth,
      profitability: profitabilityRaw === null ? 0 : r1h2e(profitabilityRaw),
      earningsQuality,
      capitalRisk: capitalRiskRaw === null ? 0 : r1h2e(capitalRiskRaw),
    };

    const weights = this.calibration.businessModels[input.businessModel].weights;
    const contributions: readonly (readonly [number, number])[] = [
      [pillars.occupancy, weights.occupancy],
      [pillars.demandRevpar, weights.demand],
      [pillars.growth, weights.growth],
      [pillars.profitability, weights.profitability],
      [pillars.earningsQuality, weights.earningsQuality],
      [pillars.capitalRisk, weights.capitalRisk],
    ];
    const applicable = contributions.filter(([, w], index) => {
      if (w === 0) return false;
      const name = ['occupancy', 'demand-revpar', 'growth', 'profitability', 'earnings-quality', 'capital-risk'][index];
      return !notApplicable.includes(name);
    });
    const weightSum = applicable.reduce((sum, [, w]) => sum + w, 0);
    const weightedSum = applicable.reduce((sum, [score, w]) => sum + score * w, 0);
    /* SM-14: when applicable weights already sum to 1 within IEEE-754 rounding (e.g. franchised sums
     * to 0.9999999999999999), skip dividing by weightSum so exact .x5 ties (such as HP-008 73.05 -> 73.0)
     * are not perturbed past 0.5 before round-half-to-even. 0/12 change on real-issuer observations. */
    const composite =
      weightSum === 0
        ? 0
        : r1h2e(Math.abs(weightSum - 1) <= 1e-12 ? weightedSum : weightedSum / weightSum);

    return { pillars, composite, notApplicable };
  }

  private maybeBand(metricId: string, value: number | null): number | null {
    if (value === null) return null;
    return this.band(metricId, value);
  }

  private band(metricId: string, value: number): number {
    const bands = this.calibration.bandScores[metricId] as unknown as Array<string | number>[];
    if (bands === undefined) {
      throw new Error(`calibration ${this.calibration.version} does not declare the band family ${metricId}`);
    }
    for (const b of bands) {
      const op = b[0] as string;
      if (op === 'gt' && value > (b[1] as number)) return b[2] as number;
      if (op === 'lt' && value < (b[1] as number)) return b[2] as number;
      if (op === 'range' && value >= (b[1] as number) && value <= (b[2] as number)) return b[3] as number;
    }
    throw new Error(`no band for ${metricId} value ${value}`);
  }

}
