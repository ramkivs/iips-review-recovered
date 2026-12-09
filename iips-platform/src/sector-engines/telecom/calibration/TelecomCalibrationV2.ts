/** Telecom Calibration Loader v2.0.0 — PA-B4-CAL-051 (TL-005 descending + uniform leverageAlert >= 5.5). */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../telecommunications-calibration-2.0.0.json';
import type {
  TelecomCalibrationProfile,
  TelecomSegmentProfile,
  TelecomWeights,
  VerdictBand,
} from './TelecomCalibration';

export type TelecomCalibrationProfileV2 = TelecomCalibrationProfile;

export function loadTelecomCalibrationV2(): TelecomCalibrationProfileV2 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    segments?: Record<string, TelecomSegmentProfile>;
    weights?: TelecomWeights;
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
