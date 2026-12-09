/** Insurance Calibration Loader v2.0.0 — PA-B4-NA-05/06 (IES-007 v2.0). */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../insurance-calibration-2.0.0.json';
import type { InsuranceCalibrationProfile, VerdictBand } from './InsuranceCalibration';

export type InsuranceCalibrationProfileV2 = InsuranceCalibrationProfile;

export function loadInsuranceCalibrationV2(): InsuranceCalibrationProfileV2 {
  const profile: InsuranceCalibrationProfileV2 = {
    profileId: calibrationProfile.profileId,
    version: calibrationProfile.version,
    engineId: calibrationProfile.engineId,
    verdictMapping: calibrationProfile.verdictMapping as VerdictBand[],
    overrideRules: calibrationProfile.overrideRules as { rule: string; description: string }[],
  };
  return deepFreeze(profile);
}
