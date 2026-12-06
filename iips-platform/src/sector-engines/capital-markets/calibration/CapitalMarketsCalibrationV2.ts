/** Capital Markets Calibration Loader v2.0.0 — PA-B4-NA-02 (IES-008 v2.0). */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../capital-markets-calibration-2.0.0.json';
import type { CapitalMarketsCalibrationProfile, VerdictBand } from './CapitalMarketsCalibration';

export type CapitalMarketsCalibrationProfileV2 = CapitalMarketsCalibrationProfile;

export function loadCapitalMarketsCalibrationV2(): CapitalMarketsCalibrationProfileV2 {
  const profile: CapitalMarketsCalibrationProfileV2 = {
    profileId: calibrationProfile.profileId,
    version: calibrationProfile.version,
    engineId: calibrationProfile.engineId,
    verdictMapping: calibrationProfile.verdictMapping as VerdictBand[],
    overrideRules: calibrationProfile.overrideRules as { rule: string; description: string }[],
  };
  return deepFreeze(profile);
}
