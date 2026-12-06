/**
 * Consumer calibration loader v3.0.0 (W11-DB) — `consumer-calibration-3.0.0.json`.
 *
 * Additive: v1.0.0 keeps its own loader and file. The 3.0.0 profile adds `CM-005-roic` and is published
 * `PENDING_VERIFICATION` with `liveQualificationAllowed: false`.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../consumer-calibration-3.0.0.json';
import type {
  ConsumerCalibrationProfile,
  ConsumerSegmentProfile,
  VerdictBand,
} from './ConsumerCalibration';

export interface CalibrationGovernanceV3 {
  readonly status: string;
  readonly liveQualificationAllowed: boolean;
  readonly certified: boolean;
  readonly authority: string;
  readonly supersedes: string;
  readonly deviations: readonly string[];
  readonly bandScoreBasis: string;
}

export interface ConsumerCalibrationProfileV3 extends ConsumerCalibrationProfile {
  readonly governance: CalibrationGovernanceV3;
}

export function loadConsumerCalibrationV3(): ConsumerCalibrationProfileV3 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    segments: Record<string, ConsumerSegmentProfile>;
    demandDurabilityRisk: Record<string, number>;
    verdictMapping: VerdictBand[];
    governance: CalibrationGovernanceV3;
  };
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    segments: p.segments,
    demandDurabilityRisk: p.demandDurabilityRisk,
    verdictMapping: p.verdictMapping,
    governance: p.governance,
  }) as ConsumerCalibrationProfileV3;
}
