/**
 * Healthcare Score Engine v3.0.0 (W11-DB corrections, W11-DD calibration declaration).
 *
 * What changed against `v1.0.0`, and why (both defects are recorded in the W11-DA-B5 report §3.1/§3.2):
 *  - `HC-007` is read **once**, as trade-receivable days, by the efficiency pillar only. v1.0.0 read the
 *    same number in two opposite directions and also let it substitute for `HC-012`, so one observation
 *    could not satisfy both.
 *  - `HC-012` owns the revenue-quality pillar alone. When the issuer's subsector has no recurring base
 *    the field is `NOT_APPLICABLE` and the pillar is dropped, with the composite renormalised.
 *  - A missing pillar is dropped and renormalised instead of taking a neutral default (v1.0.0 used
 *    occupancy 75, revenue quality 55, profitability 60, efficiency 60, clinical quality 90).
 *
 * What changed in `W11-DD` (`HC-R3`): the band tables, the two clinical-quality scores and the pillar
 * weights moved out of this file and into `healthcare-calibration-3.0.0.json`, read through the typed
 * loader. Nothing else moved: every threshold and every score is the frozen `v1.0.0` constant, the
 * evaluation order is the same (`gt` strict, `lt` strict, `range` inclusive), and the acceptance suite
 * proves behavioural identity against the pre-`W11-DD` inlined implementation across a dense sweep.
 * The constructor's default keeps every existing caller working unchanged.
 *
 * `v1.0.0` is untouched and remains the live frozen engine; this file is additive and its calibration is
 * `PENDING_VERIFICATION` with `liveQualificationAllowed: false`. Score ratification (`PA-W11-SCORE-01`) is
 * a separate field on the calibration and does not lift that posture.
 */
import type { HealthcareMetricValues } from '../metrics/HealthcareMetrics';
import {
  loadHealthcareCalibrationV3,
  type HealthcareBandTuple,
  type HealthcareCalibrationProfileV3,
} from '../calibration/HealthcareCalibrationV3';

export type ClinicalQualityStanding = 'PASS' | 'FAIL' | null;

export interface HealthcarePillarsV3 {
  utilization: number;
  'revenue-quality': number;
  profitability: number;
  'clinical-quality': number;
  efficiency: number;
}

export interface HealthcareScoreResultV3 {
  pillars: HealthcarePillarsV3;
  composite: number;
  clinicalQualityFail: boolean;
  /** Pillars dropped because the input is absent or NOT_APPLICABLE for this issuer. */
  notApplicable: readonly string[];
}

/** Round-half-to-even at one decimal, the frozen v1.0.0 basis. */
function roundHalfEven(x: number): number {
  const scaled = x * 10;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (Math.abs(frac - 0.5) < 1e-9) {
    return floor % 2 === 0 ? floor / 10 : (floor + 1) / 10;
  }
  return Math.round(scaled) / 10;
}
const r2 = roundHalfEven;

const PILLARS = ['utilization', 'revenue-quality', 'profitability', 'clinical-quality', 'efficiency'] as const;
type PillarName = (typeof PILLARS)[number];

export class HealthcareScoreEngineV3 {
  constructor(private readonly calibration: HealthcareCalibrationProfileV3 = loadHealthcareCalibrationV3()) {}

  /**
   * @param metrics frozen interface values; `HC-007` is days, `HC-012` is a percentage.
   * @param quality governed clinical/regulatory standing; `null` means the flag is not governed and the
   *   pillar is dropped rather than scored as a pass.
   */
  score(metrics: HealthcareMetricValues, quality: ClinicalQualityStanding): HealthcareScoreResultV3 {
    const get = (id: string): number | null => {
      const raw = (metrics as Record<string, number | undefined>)[id];
      return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
    };

    const notApplicable: string[] = [];
    const banded = (metricId: string, value: number | null): number => {
      if (value === null) return 0;
      return this.band(metricId, value);
    };

    const utilization = banded('HC-001-utilization', get('HC-001'));
    if (get('HC-001') === null) notApplicable.push('utilization');

    // W11-DB: no HC-007 fallback. Revenue quality is HC-012 or nothing.
    const revenueQuality = banded('HC-012-revenue-quality', get('HC-012'));
    if (get('HC-012') === null) notApplicable.push('revenue-quality');

    const profitability = banded('HC-004-profitability', get('HC-004'));
    if (get('HC-004') === null) notApplicable.push('profitability');

    const clinicalQuality = quality === null ? 0 : quality === 'FAIL' ? this.calibration.clinicalQuality.fail : this.calibration.clinicalQuality.pass;
    if (quality === null) notApplicable.push('clinical-quality');

    const efficiency = banded('HC-007-efficiency', get('HC-007'));
    if (get('HC-007') === null) notApplicable.push('efficiency');

    const pillars: HealthcarePillarsV3 = {
      utilization: r2(utilization),
      'revenue-quality': r2(revenueQuality),
      profitability: r2(profitability),
      'clinical-quality': r2(clinicalQuality),
      efficiency: r2(efficiency),
    };

    const weights = this.calibration.weights;
    const applicable = PILLARS.filter((name: PillarName) => !notApplicable.includes(name));
    const weightSum = applicable.reduce((sum, name) => sum + weights[name], 0);
    const composite =
      weightSum === 0 ? 0 : r2(applicable.reduce((sum, name) => sum + pillars[name] * weights[name], 0) / weightSum);

    return { pillars, composite, clinicalQualityFail: quality === 'FAIL', notApplicable };
  }

  /**
   * The frozen evaluation order: bands are tested in declaration order, `gt` and `lt` are strict, `range` is
   * inclusive at both ends. An undeclared family or an unreachable value throws rather than scoring zero.
   */
  private band(metricId: string, value: number): number {
    const bands: readonly HealthcareBandTuple[] | undefined = this.calibration.bandScores[metricId];
    if (bands === undefined) {
      throw new Error(`calibration ${this.calibration.version} does not declare the band family ${metricId}`);
    }
    for (const band of bands) {
      if (band[0] === 'gt') {
        if (value > band[1]) return band[2];
        continue;
      }
      if (band[0] === 'lt') {
        if (value < band[1]) return band[2];
        continue;
      }
      if (band[0] === 'range' && value >= band[1] && value <= band[2]) return band[3];
    }
    throw new Error(`no band for ${metricId} value ${value}`);
  }
}
