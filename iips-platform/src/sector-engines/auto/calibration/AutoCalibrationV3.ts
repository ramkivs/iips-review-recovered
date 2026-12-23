/**
 * Auto Calibration Loader v3.0.0 — `G-3.Auto`, score instrument `PA-W11-SCORE-09` (2026-12-23).
 *
 * The profile carries the seven v2.0.0 ladders that survive, `AU-002` on its approved bands
 * (`PA-B4-CAL-055`); `AU-007` was removed (`PA-PH-A-18`) and the loader refuses a profile that
 * reinstates it. `v1.0.0` and `v2.0.0` are untouched. This profile is `PENDING_VERIFICATION` with
 * `liveQualificationAllowed: false`.
 *
 * There is one set of pillar weights for both segments. The v1/v2 files also carry an unused supplier
 * weight set and per-segment leverage alerts; neither is read by v3, so neither is copied into it.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../automobile-calibration-3.0.0.json';
import type { AutoWeights, VerdictBand } from './AutoCalibration';

export const AUTO_V3_FIELDS = ['AU-001', 'AU-002', 'AU-003', 'AU-004', 'AU-005', 'AU-006', 'AU-008'] as const;
export type AutoV3Field = (typeof AUTO_V3_FIELDS)[number];

export interface AutoGovernanceV3 {
  readonly status: string;
  readonly liveQualificationAllowed: boolean;
  readonly certified: boolean;
  readonly authority: string;
  readonly supersedes: string;
  readonly deviations: readonly string[];
}

export interface AutoCalibrationProfileV3 {
  readonly profileId: string;
  readonly version: string;
  readonly bandScores: Readonly<Record<AutoV3Field, readonly (readonly (string | number)[])[]>>;
  readonly weights: Readonly<AutoWeights>;
  readonly verdictMapping: readonly VerdictBand[];
  readonly governance: AutoGovernanceV3;
}

export function loadAutoCalibrationV3(): AutoCalibrationProfileV3 {
  const p = calibrationProfile;
  const families = Object.keys(p.bandScores).sort();
  if (families.join() !== [...AUTO_V3_FIELDS].sort().join()) {
    throw new Error(`calibration ${p.version} must declare exactly ${AUTO_V3_FIELDS.join(', ')} (got ${families.join(', ')})`);
  }
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores as AutoCalibrationProfileV3['bandScores'],
    weights: p.weights,
    verdictMapping: p.verdictMapping,
    governance: p.governance,
  });
}
