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

export interface ConsumerCalibrationProfileV3 extends ConsumerCalibrationProfile {
  readonly governance: CalibrationGovernanceV3;
  readonly ratification: CalibrationRatificationV3;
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
    ratification: CalibrationRatificationV3;
  };
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    segments: p.segments,
    demandDurabilityRisk: p.demandDurabilityRisk,
    verdictMapping: p.verdictMapping,
    governance: p.governance,
    ratification: p.ratification,
  }) as ConsumerCalibrationProfileV3;
}
