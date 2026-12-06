/**
 * Healthcare calibration loader v3.0.0 (W11-DD) — `healthcare-calibration-3.0.0.json`.
 *
 * `W11-DB` left the healthcare bands inlined as frozen `v1.0.0` constants inside `HealthcareScoreEngineV3`,
 * so no artifact declared the engine's governance posture; `W11-DC` recorded that gap as requirement `HC-R3`
 * and its acceptance criterion `AC-08` was the single criterion that could not pass.
 *
 * This loader closes `HC-R3` the way the other two sectors already work: the bands become data, the engine
 * reads this profile, and the posture (`PENDING_VERIFICATION`, `liveQualificationAllowed: false`,
 * `certified: false`) is declared where a reviewer looks for it. The **values are unchanged** — every
 * threshold and score is the `v1.0.0` constant, and the acceptance suite proves behavioural identity
 * against the pre-`W11-DD` inlined implementation.
 *
 * Ratification of a score ladder is not certification: `ratification` (PA-W11-SCORE-01) and `governance`
 * (`PENDING_VERIFICATION`) are deliberately separate fields.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../healthcare-calibration-3.0.0.json';

export type HealthcareBandTuple =
  | readonly ['gt' | 'lt', number, number]
  | readonly ['range', number, number, number];

export interface HealthcareCalibrationGovernanceV3 {
  readonly status: string;
  readonly liveQualificationAllowed: boolean;
  readonly certified: boolean;
  readonly authority: string;
  readonly supersedes: string;
  readonly deviations: readonly string[];
  readonly bandScoreBasis: string;
}

export interface HealthcareCalibrationRatificationV3 {
  readonly instrument: string;
  readonly ratifier: string;
  readonly ratifiedAt: string;
  readonly workItem: string;
  readonly scope: string;
  readonly ladderBasis: string;
  readonly thresholdRulings: readonly string[];
  readonly declaration: string;
}

export interface HealthcareCalibrationProfileV3 {
  readonly profileId: string;
  readonly version: string;
  readonly bandScores: Readonly<Record<string, readonly HealthcareBandTuple[]>>;
  readonly clinicalQuality: Readonly<{ pass: number; fail: number }>;
  readonly weights: Readonly<Record<string, number>>;
  readonly governance: HealthcareCalibrationGovernanceV3;
  readonly ratification: HealthcareCalibrationRatificationV3;
}

export function loadHealthcareCalibrationV3(): HealthcareCalibrationProfileV3 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, HealthcareBandTuple[]>;
    clinicalQuality: { pass: number; fail: number };
    weights: Record<string, number>;
    governance: HealthcareCalibrationGovernanceV3;
    ratification: HealthcareCalibrationRatificationV3;
  };
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    clinicalQuality: p.clinicalQuality,
    weights: p.weights,
    governance: p.governance,
    ratification: p.ratification,
  }) as HealthcareCalibrationProfileV3;
}
