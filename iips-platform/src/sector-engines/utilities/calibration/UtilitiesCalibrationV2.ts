/** Utilities Calibration Loader v2.0.0 — PA-B4-NA-07/08 (IES-012 v2.0). */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../utilities-calibration-2.0.0.json';
import type {
  UtilitiesCalibrationProfile,
  UtilitiesSegmentProfile,
  VerdictBand,
} from './UtilitiesCalibration';

export type UtilitiesCalibrationProfileV2 = UtilitiesCalibrationProfile;

export function loadUtilitiesCalibrationV2(): UtilitiesCalibrationProfileV2 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    segments: Record<string, UtilitiesSegmentProfile>;
    regulatoryPostureRisk: Record<string, number>;
    verdictMapping: VerdictBand[];
  };
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    segments: p.segments,
    regulatoryPostureRisk: p.regulatoryPostureRisk,
    verdictMapping: p.verdictMapping,
  });
}
