/**
 * Utilities Calibration Loader v3.0.0 — `G-3.Utilities` (`PHASEA-IMPL-G3-UTILITIES-PERATIO-V3`), 2026-12-08.
 *
 * This generation changes exactly one thing against v2.0.0:
 *  - `peRatio` (input `028`) is banded on the dedicated `UM-PE-RATIO` family, replacing the wiring that
 *    read it through `UM-003-leverage`. `UM-003-leverage` stays in force, unchanged, for `debtEbitda`.
 *
 * Every other family, segment profile, weight, `regulatoryPostureRisk` entry and verdict band is carried
 * forward from v2.0.0 byte-for-byte. `v1.0.0` and `v2.0.0` remain untouched as the frozen generations.
 *
 * The boundaries of `UM-PE-RATIO` are `PA-PH-A-05 §11.1(5)`. **The scores are not**: that ruling withheld
 * numeric scores pending separate authorisation. They are authorised by the separate decision
 * **`PA-W11-SCORE-04`** (`IRR-W11-UTIL-PERATIO-SCORES-2026-12-08`), descending
 * `<12 → 90 / 12–18 → 75 / 18–25 → 55 / >25 → 30`. Do not attribute these scores to `PA-PH-A-05`.
 *
 * Not certified, not registered, not routable: `PENDING_VERIFICATION` with `liveQualificationAllowed: false`.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../utilities-calibration-3.0.0.json';
import type {
  UtilitiesCalibrationProfile,
  UtilitiesSegmentProfile,
  VerdictBand,
} from './UtilitiesCalibration';

export interface UtilitiesGovernanceV3 {
  readonly status: string;
  readonly liveQualificationAllowed: boolean;
  readonly certified: boolean;
  readonly authority: string;
  readonly supersedes: string;
  readonly deviations: readonly string[];
}

export interface UtilitiesCalibrationProfileV3 extends UtilitiesCalibrationProfile {
  readonly governance: UtilitiesGovernanceV3;
  /** Families this generation re-points. Must resolve through `bandScores`, never by fallback. */
  readonly peRatioFamily: string;
  /** The family that keeps serving `debtEbitda`; asserted so the two never collapse back into one. */
  readonly leverageFamily: string;
}

/** The family `peRatio` must be banded on. Named here so the engine cannot silently drift. */
const PE_RATIO_FAMILY = 'UM-PE-RATIO';
/** The family that continues to serve `debtEbitda`. */
const LEVERAGE_FAMILY = 'UM-003-leverage';

export function loadUtilitiesCalibrationV3(): UtilitiesCalibrationProfileV3 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    segments: Record<string, UtilitiesSegmentProfile>;
    regulatoryPostureRisk: Record<string, number>;
    verdictMapping: VerdictBand[];
    governance: UtilitiesGovernanceV3;
  };

  /* Fail at load time, not at scoring time. A generation whose whole purpose is to separate two bands
   * must not ship if either is missing — otherwise `peRatio` silently falls back to the leverage family
   * and the defect this tranche removes is reintroduced without a single failing test. */
  for (const family of [PE_RATIO_FAMILY, LEVERAGE_FAMILY]) {
    const bands = p.bandScores[family];
    if (!Array.isArray(bands) || bands.length === 0) {
      throw new Error(`calibration ${p.version} is missing the ${family} band family`);
    }
  }

  /* A no-flat-fallback guard, in the same spirit as the Materials v3 subsegment check: one family may not
   * be an alias of the other. If both families ever carried the same ladder, `peRatio` would be scoring on
   * leverage thresholds again while every structural assertion still passed. */
  if (JSON.stringify(p.bandScores[PE_RATIO_FAMILY]) === JSON.stringify(p.bandScores[LEVERAGE_FAMILY])) {
    throw new Error(
      `calibration ${p.version} gives ${PE_RATIO_FAMILY} the same ladder as ${LEVERAGE_FAMILY}; ` +
        'a valuation multiple may not be scored on leverage thresholds',
    );
  }

  /* The governance block is not decorative: an unverified or live-qualifiable generation must refuse to
   * load rather than rely on a downstream reader to notice. */
  if (p.governance === undefined) {
    throw new Error(`calibration ${p.version} declares no governance block`);
  }
  if (p.governance.status !== 'PENDING_VERIFICATION') {
    throw new Error(`calibration ${p.version} must ship PENDING_VERIFICATION (found ${p.governance.status})`);
  }
  if (p.governance.liveQualificationAllowed !== false) {
    throw new Error(`calibration ${p.version} may not authorise live qualification`);
  }
  if (p.governance.certified !== false) {
    throw new Error(`calibration ${p.version} may not claim certification`);
  }

  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    segments: p.segments,
    regulatoryPostureRisk: p.regulatoryPostureRisk,
    verdictMapping: p.verdictMapping,
    governance: p.governance,
    peRatioFamily: PE_RATIO_FAMILY,
    leverageFamily: LEVERAGE_FAMILY,
  });
}
