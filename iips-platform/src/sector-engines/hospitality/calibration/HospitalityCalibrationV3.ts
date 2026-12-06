/**
 * Hospitality calibration loader v3.0.0 (W11-DB) — `hospitality-calibration-3.0.0.json`.
 *
 * Additive: v1.0.0 keeps its own loader and file. The 3.0.0 profile adds `HM-011-ebitda-margin` and
 * `HM-012-roic` and is published `PENDING_VERIFICATION` with `liveQualificationAllowed: false`.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../hospitality-calibration-3.0.0.json';
import type {
  BusinessModelProfile,
  DemandQualityBand,
  HospitalityCalibrationProfile,
  VerdictBand,
} from './HospitalityCalibration';

export interface CalibrationGovernanceV3 {
  readonly status: string;
  readonly liveQualificationAllowed: boolean;
  readonly certified: boolean;
  readonly authority: string;
  readonly supersedes: string;
  readonly deviations: readonly string[];
  readonly bandScoreBasis: string;
}

export interface CalibrationRatificationV3 {
  readonly instrument: string;
  readonly ratifier: string;
  readonly ratifiedAt: string;
  readonly workItem: string;
  readonly scope: string;
  readonly ladderBasis: string;
  readonly ratifiedScores: readonly number[];
  readonly thresholdRulings: readonly string[];
  readonly declaration: string;
}

export interface HospitalityCalibrationProfileV3 extends HospitalityCalibrationProfile {
  readonly governance: CalibrationGovernanceV3;
  readonly ratification: CalibrationRatificationV3;
}

export function loadHospitalityCalibrationV3(): HospitalityCalibrationProfileV3 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    demandQualityBands: Record<string, DemandQualityBand>;
    businessModels: Record<string, BusinessModelProfile>;
    verdictMapping: VerdictBand[];
    governance: CalibrationGovernanceV3;
    ratification: CalibrationRatificationV3;
  };
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    demandQualityBands: p.demandQualityBands,
    businessModels: p.businessModels,
    verdictMapping: p.verdictMapping,
    governance: p.governance,
    ratification: p.ratification,
  }) as HospitalityCalibrationProfileV3;
}
