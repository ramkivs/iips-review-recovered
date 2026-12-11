/** Auto Calibration Loader v2.0.0 — PA-B4-CAL-055 Candidate 55-A + PA-B4-NA-01 Candidate AU-A. */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../automobile-calibration-2.0.0.json';
import type {
  AutoCalibrationProfile,
  AutoSegmentProfile,
  AutoWeights,
  VerdictBand,
} from './AutoCalibration';

export type AutoCalibrationProfileV2 = AutoCalibrationProfile;

export function loadAutoCalibrationV2(): AutoCalibrationProfileV2 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    segments?: Record<string, AutoSegmentProfile>;
    weights?: AutoWeights;
    verdictMapping: VerdictBand[];
  };
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    segments: p.segments ?? {},
    weights: p.weights,
    verdictMapping: p.verdictMapping,
  });
}
