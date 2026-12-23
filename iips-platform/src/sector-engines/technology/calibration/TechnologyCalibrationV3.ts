/**
 * Technology Calibration Loader v3.0.0 — IT services only (user decision, 2026-12-23).
 *
 * Bands, pillar weights, leverage alert and verdicts are the v1.0.0 `it-services` values. What is gone:
 * the archetype multiplier, `TM-006`/`TM-007` (not applicable), `TM-009` (left out) and `TM-012` (no
 * source). The loader refuses a profile that brings any of them back. v1.0.0 is untouched.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../technology-calibration-3.0.0.json';
import type { VerdictBand } from './TechnologyCalibration';

/** Engine input field for each scored metric. `evRevenue` carries EV/EBITDA for IT services, as in v1.0.0. */
export const TECHNOLOGY_V3_FIELDS = Object.freeze({
  'TM-001': 'ebitdaMargin',
  'TM-002': 'revenueGrowth',
  'TM-003': 'debtEbitda',
  'TM-004': 'evRevenue',
  'TM-005': 'fcfYield',
  'TM-008': 'grossMargin',
  'TM-010': 'customerConcentration',
  'TM-011': 'capexIntensity',
} as const);
export type TechnologyV3Metric = keyof typeof TECHNOLOGY_V3_FIELDS;

export const TECHNOLOGY_V3_PILLARS = ['quality', 'growth', 'risk', 'profitability', 'capitalEfficiency', 'valuation'] as const;
export type TechnologyV3Pillar = (typeof TECHNOLOGY_V3_PILLARS)[number];

export interface TechnologyCalibrationProfileV3 {
  readonly profileId: string;
  readonly version: string;
  readonly subsegment: string;
  readonly bandScores: Readonly<Record<TechnologyV3Metric, readonly (readonly (string | number)[])[]>>;
  readonly weights: Readonly<Record<TechnologyV3Pillar, number>>;
  readonly leverageAlert: number;
  readonly verdictMapping: readonly VerdictBand[];
  readonly governance: {
    readonly status: string;
    readonly liveQualificationAllowed: boolean;
    readonly certified: boolean;
    readonly authority: string;
    readonly deviations: readonly string[];
  };
}

export function loadTechnologyCalibrationV3(): TechnologyCalibrationProfileV3 {
  const p = calibrationProfile;
  const families = Object.keys(p.bandScores).sort().join();
  const expected = Object.keys(TECHNOLOGY_V3_FIELDS).sort().join();
  if (families !== expected) throw new Error(`calibration ${p.version} must declare exactly ${expected} (got ${families})`);
  if ('archetypeRisk' in p) throw new Error(`calibration ${p.version} must not carry an archetype multiplier`);
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    subsegment: p.subsegment,
    bandScores: p.bandScores as TechnologyCalibrationProfileV3['bandScores'],
    weights: p.weights,
    leverageAlert: p.leverageAlert,
    verdictMapping: p.verdictMapping,
    governance: p.governance,
  });
}
