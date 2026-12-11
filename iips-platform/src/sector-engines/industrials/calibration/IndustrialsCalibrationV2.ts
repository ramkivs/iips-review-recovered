/** Industrials Calibration Loader v2.0.0 — PA-B4-NA-04 (IES-014 v2.0). */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../industrials-calibration-2.0.0.json';
import type { IndustrialsCalibrationProfile, VerdictBand } from './IndustrialsCalibration';

export type IndustrialsCalibrationProfileV2 = IndustrialsCalibrationProfile;

export function loadIndustrialsCalibrationV2(): IndustrialsCalibrationProfileV2 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    segments: Record<string, { w: number[]; leverageAlert: number }>;
    archetypeRisk: Record<string, number>;
    verdictMapping: VerdictBand[];
  };
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    segments: p.segments,
    archetypeRisk: p.archetypeRisk,
    verdictMapping: p.verdictMapping,
  });
}
