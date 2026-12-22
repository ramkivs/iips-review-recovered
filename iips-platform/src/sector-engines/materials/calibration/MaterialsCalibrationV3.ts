/**
 * Materials Calibration Loader v3.0.0 — `G-3.Materials` (`PHASEA-IMPL-G3-MATERIALS-V3`), 2026-12-08.
 *
 * `G-3.Materials` implemented `PA-PH-A-06 §12.1` for exactly two rows:
 *  - `MM-004` (input `060`) recalibrated to the approved cyclical ladder
 *    `<8 → 40 / 8–14 → 60 / 14–20 → 75 / ≥20 → 90` and bound to `ROCE_CLOSING_PCT`.
 *  - `MM-008` (input `062`) re-specified as `EV_TO_TRAILING_EBITDA_X` with dedicated
 *    `steel`/`aluminium`, `cement` and `diversified` subsegment ladders, replacing a
 *    single undeclared multiple.
 *
 * `PA-W11-SCORE-08` (2026-12-22) then removed the `MM-007` family (`PA-PH-A-19`) and is the score
 * instrument for this generation. The loader refuses a profile that reinstates the family.
 *
 * `v1.0.0` and `v2.0.0` are untouched and remain the frozen generations. This profile is
 * `PENDING_VERIFICATION` with `liveQualificationAllowed: false` — it is not certified,
 * not registered and not routable.
 *
 * `MM-003` deliberately keeps its v2.0.0 growth table: it is not part of this grant.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../materials-metals-calibration-3.0.0.json';
import type {
  MaterialsCalibrationProfile,
  MaterialsSegmentProfile,
  MaterialsWeights,
  VerdictBand,
} from './MaterialsCalibration';

export interface MaterialsGovernanceV3 {
  readonly status: string;
  readonly liveQualificationAllowed: boolean;
  readonly certified: boolean;
  readonly authority: string;
  readonly supersedes: string;
  readonly deviations: readonly string[];
}

export interface MaterialsCalibrationProfileV3 extends MaterialsCalibrationProfile {
  /** Subsegment-keyed ladders. `MM-002` (volume scale) and `MM-008` (valuation) both live here. */
  readonly bandScoresBySubsegment: Readonly<Record<string, Readonly<Record<string, unknown[]>>>>;
  readonly plausibilityThresholds: Readonly<Record<string, { readonly maxPlausibleKt: number }>>;
  readonly governance: MaterialsGovernanceV3;
  /** Metrics whose band family is subsegment-dependent and therefore MUST NOT resolve flat. */
  readonly subsegmentBandedMetrics: readonly string[];
}

export function loadMaterialsCalibrationV3(): MaterialsCalibrationProfileV3 {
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
    governance: MaterialsGovernanceV3;
  };

  const bySubsegment = p.bandScoresBySubsegment ?? {};

  if (p.bandScores['MM-007'] !== undefined || bySubsegment['MM-007'] !== undefined) {
    throw new Error(`calibration ${p.version} declares MM-007, which PA-PH-A-19 removed from materials v3`);
  }

  /* A metric that has a subsegment ladder must not also carry a flat one: a flat entry would let a
   * caller score `MM-008` without declaring a subsegment and silently get a ladder that belongs to
   * no segment. Fail at load time rather than at scoring time. */
  for (const metricId of Object.keys(bySubsegment)) {
    if (p.bandScores[metricId] !== undefined) {
      throw new Error(
        `calibration ${p.version} declares ${metricId} both flat and per-subsegment; a subsegment-banded metric must have no flat ladder`,
      );
    }
  }

  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    bandScoresBySubsegment: bySubsegment,
    plausibilityThresholds: p.plausibilityThresholds ?? { 'MM-002': { maxPlausibleKt: 500000 } },
    segments: p.segments ?? {},
    archetypeRisk: p.archetypeRisk ?? {},
    weights: p.weights,
    verdictMapping: p.verdictMapping,
    ontologyDimensions: p.ontologyDimensions ?? 8,
    governance: p.governance,
    subsegmentBandedMetrics: Object.freeze(Object.keys(bySubsegment)),
  });
}
