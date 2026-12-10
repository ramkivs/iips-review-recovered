/**
 * Hospitality calibration loader v3.1.0 (W11-DE / `PA-W11-VER-02`).
 *
 * Additive: v1.0.0 keeps its own loader and file. The 3.1.0 profile supersedes the 3.0.0 profile, which
 * stays on disk frozen and unmodified as history.
 *
 * **What 3.1.0 changes, and what it does not.** `PA-W11-VER-02` retired the `demandQualityMix` input: no
 * canonical demand-quality metric exists and no issuer in the target universe discloses a quantified
 * demand-segment split, so the `demandRevpar` pillar is now RevPAR at weight 1.0. `demandQualityBands` is
 * therefore **optional** here — a 3.1.0 profile does not carry it, and a 3.0.0 profile still does.
 *
 * Everything else is unchanged: the eight `bandScores` families, every band cut, the whole 40/60/75/90
 * ladder, all six pillar weights per business model, and the governance posture.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../hospitality-calibration-3.1.0.json';
import type {
  BusinessModelProfile,
  DemandQualityBand,
  HospitalityCalibrationProfile,
  VerdictBand,
} from './HospitalityCalibration';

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

/** The retired demand-quality input, recorded so a reader can see what was removed and why. */
export interface RetiredDemandQualityInput {
  readonly field: string;
  readonly wasWeight: number;
  readonly wasBandedBy: string;
  readonly reason: string;
  readonly disposition: string;
  readonly preservedAlternative: string;
}

export interface DemandRevparBasis {
  readonly revision: string;
  readonly instrument: string;
  readonly decision: string;
  readonly members: readonly { readonly metric: string; readonly weight: number }[];
  readonly retiredInputs: readonly RetiredDemandQualityInput[];
  readonly retiredBands: Readonly<Record<string, DemandQualityBand>>;
  readonly note: string;
}

/**
 * A 3.1.0 profile is a base profile **minus** the retired demand-quality ladder. It is built with `Omit`
 * rather than by widening the base, so the v1.0.0 contract stays exactly as published: v1.0.0 really does
 * carry the ladder and really does read it, and weakening that type to `?` would hide a live dependency.
 */
export interface HospitalityCalibrationProfileV3
  extends Omit<HospitalityCalibrationProfile, 'demandQualityBands'> {
  readonly governance: CalibrationGovernanceV3;
  readonly ratification: CalibrationRatificationV3;
  /**
   * Present on a 3.0.0 profile, absent from 3.1.0 where the input is retired. Kept optional so the loader
   * can serve both generations from one type; the 3.1.0 engine no longer reads it, and the loader refuses
   * a 3.1.0 file that reintroduces it without a ratification.
   */
  readonly demandQualityBands?: Readonly<Record<string, DemandQualityBand>>;
  readonly demandRevparBasis?: DemandRevparBasis;
}

export function loadHospitalityCalibrationV3(): HospitalityCalibrationProfileV3 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    demandQualityBands?: Record<string, DemandQualityBand>;
    demandRevparBasis?: DemandRevparBasis;
    businessModels: Record<string, BusinessModelProfile>;
    verdictMapping: VerdictBand[];
    governance: CalibrationGovernanceV3;
    ratification: CalibrationRatificationV3;
  };

  /* The profile must not claim a demand-quality ladder it does not run. A 3.1.0 file that reintroduced
   * `demandQualityBands` would silently restore a retired weight without a ratification, so we refuse
   * to load that combination rather than trusting the caller to notice. */
  if (p.version === '3.1.0' && p.demandQualityBands !== undefined) {
    throw new Error(
      'hospitality calibration 3.1.0 declares demandQualityBands, which PA-W11-VER-02 retired; a reinstated ladder needs its own ratification',
    );
  }

  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    ...(p.demandQualityBands === undefined ? {} : { demandQualityBands: p.demandQualityBands }),
    ...(p.demandRevparBasis === undefined ? {} : { demandRevparBasis: p.demandRevparBasis }),
    businessModels: p.businessModels,
    verdictMapping: p.verdictMapping,
    governance: p.governance,
    ratification: p.ratification,
  }) as HospitalityCalibrationProfileV3;
}
