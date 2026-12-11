/** Materials Calibration Loader v2.0.0 — PA-B4-CAL-059 (59-Scale-A + 59-Div-1 + 59-Pillar-1). */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../materials-metals-calibration-2.0.0.json';
import type {
  MaterialsCalibrationProfile,
  MaterialsSegmentProfile,
  MaterialsWeights,
  VerdictBand,
} from './MaterialsCalibration';

export interface MaterialsCalibrationProfileV2 extends MaterialsCalibrationProfile {
  readonly bandScoresBySubsegment: Readonly<Record<string, Readonly<Record<string, unknown[]>>>>;
  readonly plausibilityThresholds: Readonly<Record<string, { readonly maxPlausibleKt: number }>>;
}

export function loadMaterialsCalibrationV2(): MaterialsCalibrationProfileV2 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    bandScoresBySubsegment: Record<string, Record<string, unknown[]>>;
    plausibilityThresholds: Record<string, { maxPlausibleKt: number }>;
    segments: Record<string, MaterialsSegmentProfile>;
    archetypeRisk: Record<string, number>;
    weights?: MaterialsWeights;
    verdictMapping: VerdictBand[];
    ontologyDimensions?: number;
  };
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    bandScoresBySubsegment: p.bandScoresBySubsegment ?? {},
    plausibilityThresholds: p.plausibilityThresholds ?? { 'MM-002': { maxPlausibleKt: 500000 } },
    segments: p.segments ?? {},
    archetypeRisk: p.archetypeRisk ?? {},
    weights: p.weights,
    verdictMapping: p.verdictMapping,
    ontologyDimensions: p.ontologyDimensions ?? 8,
  });
}
