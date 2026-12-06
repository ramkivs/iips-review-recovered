/**
 * Healthcare Score Engine v3.0.0 (W11-DB) — the PA 008 / PA 009 corrections.
 *
 * What changed against v1.0.0, and why (W11-DA-B5 report §3.1/§3.2):
 *  - `HC-007` is read **once**, as trade-receivable days, by the efficiency pillar only. v1.0.0 read the
 *    same number in two opposite directions and also let it substitute for `HC-012`, so one observation
 *    could not satisfy both.
 *  - `HC-012` owns the revenue-quality pillar alone. When the issuer's subsector has no recurring base
 *    the field is `NOT_APPLICABLE` and the pillar is dropped, with the composite renormalised.
 *  - A missing pillar is dropped and renormalised instead of taking a neutral default (v1.0.0 used
 *    occupancy 75, revenue quality 55, profitability 60, efficiency 60, clinical quality 90).
 *
 * Bands are the frozen v1.0.0 thresholds, unchanged: `bandEff` already ordered days correctly
 * (<30 / <40 / <50 → 90 / 75 / 60 / 35). Only the double read is removed, so no new score value is
 * invented. v1.0.0 is untouched and remains the live frozen engine; this file is additive.
 */
import type { HealthcareMetricValues } from '../metrics/HealthcareMetrics';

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

function bandOcc(v: number): number { if (v > 80) return 90; if (v >= 70) return 75; if (v >= 60) return 60; return 35; }
function bandEbit(v: number): number { if (v > 25) return 90; if (v >= 15) return 75; if (v >= 10) return 60; return 40; }
/** Revenue quality: recurring-revenue share (HC-012) only. */
function bandRevenueQuality(v: number): number { if (v >= 70) return 90; if (v >= 50) return 70; return 40; }
/** Efficiency: trade-receivable days (HC-007), lower is better. Thresholds unchanged. */
function bandEff(v: number): number { if (v < 30) return 90; if (v < 40) return 75; if (v < 50) return 60; return 35; }

const BASE_WEIGHTS = {
  utilization: 0.25,
  'revenue-quality': 0.20,
  profitability: 0.20,
  'clinical-quality': 0.20,
  efficiency: 0.15,
} as const;

export class HealthcareScoreEngineV3 {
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
    const occ = get('HC-001');
    const utilization = occ === null ? 0 : bandOcc(occ);
    if (occ === null) notApplicable.push('utilization');

    // W11-DB: no HC-007 fallback. Revenue quality is HC-012 or nothing.
    const recurring = get('HC-012');
    const revenueQuality = recurring === null ? 0 : bandRevenueQuality(recurring);
    if (recurring === null) notApplicable.push('revenue-quality');

    const ebit = get('HC-004');
    const profitability = ebit === null ? 0 : bandEbit(ebit);
    if (ebit === null) notApplicable.push('profitability');

    const clinicalQuality = quality === null ? 0 : quality === 'FAIL' ? 0 : 90;
    if (quality === null) notApplicable.push('clinical-quality');

    const days = get('HC-007');
    const efficiency = days === null ? 0 : bandEff(days);
    if (days === null) notApplicable.push('efficiency');

    const pillars: HealthcarePillarsV3 = {
      utilization: r2(utilization),
      'revenue-quality': r2(revenueQuality),
      profitability: r2(profitability),
      'clinical-quality': r2(clinicalQuality),
      efficiency: r2(efficiency),
    };

    const entries: readonly (readonly [keyof HealthcarePillarsV3, number])[] = [
      ['utilization', pillars.utilization],
      ['revenue-quality', pillars['revenue-quality']],
      ['profitability', pillars.profitability],
      ['clinical-quality', pillars['clinical-quality']],
      ['efficiency', pillars.efficiency],
    ];
    const applicable = entries.filter(([name]) => !notApplicable.includes(name));
    const weightSum = applicable.reduce((sum, [name]) => sum + BASE_WEIGHTS[name], 0);
    const composite =
      weightSum === 0 ? 0 : r2(applicable.reduce((sum, [name, score]) => sum + score * BASE_WEIGHTS[name], 0) / weightSum);

    return { pillars, composite, clinicalQualityFail: quality === 'FAIL', notApplicable };
  }
}
