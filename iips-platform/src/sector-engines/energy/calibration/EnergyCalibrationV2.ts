/** Energy Calibration Loader v2.0.0 — PA-B4-NA-03 (IES-011 v2.0). */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../energy-calibration-2.0.0.json';
import type {
  EnergyCalibrationProfile,
  EnergySegmentProfile,
  VerdictBand,
} from './EnergyCalibration';

export type EnergyCalibrationProfileV2 = EnergyCalibrationProfile;

export function loadEnergyCalibrationV2(): EnergyCalibrationProfileV2 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    segments: Record<string, EnergySegmentProfile>;
    commodityExposureRisk: Record<string, number>;
    verdictMapping: VerdictBand[];
  };
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    segments: p.segments,
    commodityExposureRisk: p.commodityExposureRisk,
    verdictMapping: p.verdictMapping,
  });
}
