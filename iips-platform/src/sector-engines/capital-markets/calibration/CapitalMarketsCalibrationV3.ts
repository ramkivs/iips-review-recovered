/**
 * Capital Markets Calibration Loader v3.0.0 — `G-3.Capital-Markets` (`PHASEA-IMPL-G3-CM-V3`), 2026-12-08.
 *
 * This generation implements `PA-W11-SCORE-02` for exactly one row and nothing else:
 *  - `CM-001` (input `004`) replaces the defective inline `bandShare` — which applied **percentage**
 *    thresholds 5/10/15 to a rupee-crore amount, pinning every AMC above ₹15 crore to 90 — with
 *    explicit `INR_CRORE` level bands `<50000 → 40 / 50000–200000 → 60 / 200000–500000 → 75 /
 *    ≥500000 → 90`. Boundaries are lower-inclusive, upper-exclusive.
 *
 * `v1.0.0` and `v2.0.0` are untouched and remain the frozen generations. This profile is
 * `PENDING_VERIFICATION` with `liveQualificationAllowed: false` — it is not certified, not
 * registered and not routable.
 *
 * `CM-001` cites `PA-W11-SCORE-02`, **not** `PA-W11-SCORE-01`. That earlier instrument ratified the
 * three W11-DD ladders (consumer, hospitality, healthcare) and did not cover capital markets;
 * claiming it here would manufacture a ratification the authority never gave.
 *
 * Every other Capital Markets row keeps its `v2.0.0` bands: this grant covers `CM-001` only.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../capital-markets-calibration-3.0.0.json';

export interface CapitalMarketsGovernanceV3 {
  readonly status: string;
  readonly liveQualificationAllowed: boolean;
  readonly certified: boolean;
  readonly authority: string;
  readonly supersedes: string;
  readonly deviations: readonly string[];
  readonly bandScoreBasis?: string;
}

export interface CapitalMarketsSubsegmentsV3 {
  readonly applicable: readonly string[];
  readonly notApplicable: readonly string[];
}

export interface CapitalMarketsNaPolicyV3 {
  readonly allowedNaFields: readonly string[];
  readonly cm001NonAmcRenormalisation: string;
  readonly source: string;
}

export interface CapitalMarketsScoreWeightsV3 {
  readonly scoreId: string;
  readonly weight: number;
}

export interface CapitalMarketsVerdictBandV3 {
  readonly minScore: number;
  readonly maxScore: number;
  readonly verdict: string;
}

export interface CapitalMarketsCalibrationProfileV3 {
  readonly profileId: string;
  readonly version: string;
  readonly bandScores: Readonly<Record<string, ReadonlyArray<ReadonlyArray<string | number>>>>;
  readonly scoreWeights: readonly CapitalMarketsScoreWeightsV3[];
  readonly subsegments: CapitalMarketsSubsegmentsV3;
  readonly naPolicy: CapitalMarketsNaPolicyV3;
  readonly verdictMapping: readonly CapitalMarketsVerdictBandV3[];
  readonly governance: CapitalMarketsGovernanceV3;
  readonly ontologyDimensions: number;
}

export function loadCapitalMarketsCalibrationV3(): CapitalMarketsCalibrationProfileV3 {
  const p = calibrationProfile as unknown as {
    profileId: string;
    version: string;
    bandScores: Record<string, Array<Array<string | number>>>;
    scoreWeights: CapitalMarketsScoreWeightsV3[];
    subsegments: CapitalMarketsSubsegmentsV3;
    naPolicy: CapitalMarketsNaPolicyV3;
    verdictMapping: CapitalMarketsVerdictBandV3[];
    governance: CapitalMarketsGovernanceV3;
    ontologyDimensions?: number;
  };

  /* `CM-001` must be present and must be a level scale, not a percentage one. A missing `CM-001`
   * family would silently fall back to the defective v2.0.0 inline constant, so fail at load. */
  if (p.bandScores['CM-001'] === undefined) {
    throw new Error(`calibration ${p.version} omits CM-001; the ${'G-3'} Capital Markets tranche is not loadable`);
  }

  /* The approved boundaries and scores, asserted at load time so a later edit to the JSON cannot
   * silently re-price the ladder. Any change here requires a new authority instrument. */
  const approved = JSON.stringify([
    ['lt', 50000, 40],
    ['lt', 200000, 60],
    ['lt', 500000, 75],
    ['gte', 500000, 90],
  ]);
  if (JSON.stringify(p.bandScores['CM-001']) !== approved) {
    throw new Error(
      `calibration ${p.version} CM-001 ladder does not match PA-W11-SCORE-02 (<50000:40 / 50000-200000:60 / 200000-500000:75 / >=500000:90)`,
    );
  }

  /* The non-AMC enumeration is the PA-B4-NA-02 list, extended to CM-001. If a subsegment were added
   * here without authority, CM-001 would resolve NOT_APPLICABLE for an issuer the PA never excluded. */
  const expectedNa = [
    'brokerage',
    'broking',
    'depository',
    'distribution-wealth',
    'exchange',
    'infrastructure',
    'investment-banking',
    'wealth',
    'wealth-management',
  ];
  const actualNa = [...(p.subsegments?.notApplicable ?? [])].sort();
  if (JSON.stringify(actualNa) !== JSON.stringify(expectedNa)) {
    throw new Error(
      `calibration ${p.version} non-AMC enumeration drifted from PA-B4-NA-02: got ${actualNa.join(', ')}`,
    );
  }

  return deepFreeze({
    profileId: p.profileId,
    version: p.version,
    bandScores: p.bandScores,
    scoreWeights: p.scoreWeights,
    subsegments: p.subsegments,
    naPolicy: p.naPolicy,
    verdictMapping: p.verdictMapping,
    governance: p.governance,
    ontologyDimensions: p.ontologyDimensions ?? 8,
  });
}
