/**
 * Energy Calibration Loader v3.0.0 — `G-3.Energy` (`PHASEA-IMPL-G3-ENERGY-V3`), 2026-12-08.
 *
 * This generation changes exactly two things against v2.0.0:
 *  - `roce` (input `020`) is banded on the dedicated `EM-ROCE` family, replacing the wiring that read it
 *    through `EM-006-production-growth` — under which, as the mapping registry records, *"a 12% ROCE would be
 *    read as 12% production growth"*;
 *  - `evEbitda` (input `023`) is banded on the dedicated `EM-EV-EBITDA` family, replacing the wiring that read
 *    it through `EM-003-leverage`.
 *
 * Both `EM-006-production-growth` and `EM-003-leverage` stay in force, unchanged, for the rows that legitimately
 * use them (`productionGrowth`/`fcfYield` and `debtEbitda` respectively).
 *
 * Every other family, segment profile, weight, `commodityExposureRisk` entry and verdict band is carried forward
 * from v2.0.0 byte-for-byte. `v1.0.0` and `v2.0.0` remain untouched as the frozen generations.
 *
 * ## Provenance of the numbers
 *
 * `PA-PH-A-06 §12.1(1)–(2)` approves the **metric bindings** and directs that a dedicated `EM-ROCE`
 * calibration be used for Energy. It enumerates **no Energy band value**, and `§12.1(5)` forbids inferring one.
 * The boundaries and scores are authorised by the **separate** decision
 * **`PA-W11-SCORE-05`** (`IRR-W11-G3-ENERGY-SCORES-2026-12-08`):
 *
 *   EM-ROCE      (ascending)  `<8 → 40` · `8–12 → 60` · `12–18 → 75` · `>18 → 90`
 *   EM-EV-EBITDA (descending) `<5 → 90` · `5–8 → 75` · `8–12 → 55` · `>12 → 30`
 *
 * Do not attribute these scores to `PA-PH-A-06`.
 *
 * ## Boundary encoding — why `gte`, and not `gt` last
 *
 * The predicate list is evaluated in order and the first match wins. Encoded as
 * `[lt 8][range 8 12][range 12 18][gt 18]`, the value `18.00` matches **nothing** (`range 12 18` requires
 * `x < 18`; `gt 18` requires `x > 18`) and the resolver throws. The descending form below — `gt` on the open
 * top band, `gte` beneath it — is the pattern `UM-PE-RATIO` already uses, and leaves no hole. Under it the
 * approved boundary semantics hold exactly: `18.00 → 75`, `18.01 → 90`; `12.00 → 55`, `12.01 → 30`.
 *
 * Not certified, not registered, not routable: `PENDING_VERIFICATION` with `liveQualificationAllowed: false`.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../energy-calibration-3.0.0.json';
import type {
  EnergyCalibrationProfile,
  EnergySegmentProfile,
  VerdictBand,
} from './EnergyCalibration';

export interface EnergyGovernanceV3 {
  readonly status: string;
  readonly liveQualificationAllowed: boolean;
  readonly certified: boolean;
  readonly authority: string;
  readonly supersedes: string;
  readonly deviations: readonly string[];
}

export interface EnergyCalibrationProfileV3 extends EnergyCalibrationProfile {
  readonly governance: EnergyGovernanceV3;
  /** The family `roce` must be banded on. Named here so the engine cannot silently drift. */
  readonly roceFamily: string;
  /** The family `evEbitda` must be banded on. */
  readonly evEbitdaFamily: string;
  /** The family `fcfYield` must be banded on (W11-EM tranche). */
  readonly fcfYieldFamily: string;
  /** The family that keeps serving `productionGrowth`; asserted so it is not repointed. */
  readonly productionGrowthFamily: string;
  /** The family that keeps serving `debtEbitda`; asserted so it is not repointed. */
  readonly leverageFamily: string;
}

/** The family `roce` must be banded on. */
const ROCE_FAMILY = 'EM-ROCE';
/** The family `evEbitda` must be banded on. */
const EV_EBITDA_FAMILY = 'EM-EV-EBITDA';
/** The family `fcfYield` must be banded on. */
const FCF_YIELD_FAMILY = 'EM-FCF-YIELD';
/** The family that continues to serve `productionGrowth`. */
const PRODUCTION_GROWTH_FAMILY = 'EM-006-production-growth';
/** The family that continues to serve `debtEbitda`. */
const LEVERAGE_FAMILY = 'EM-003-leverage';

export function loadEnergyCalibrationV3(): EnergyCalibrationProfileV3 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    segments: Record<string, EnergySegmentProfile>;
    commodityExposureRisk: Record<string, number>;
    verdictMapping: VerdictBand[];
    governance: EnergyGovernanceV3;
  };

  /* Fail at load time, not at scoring time. A generation whose whole purpose is to separate two pairs of band
   * families must not ship if any is missing — otherwise `roce` silently falls back to the production-growth
   * family and the defect this tranche removes is reintroduced without a single failing test. */
  for (const family of [ROCE_FAMILY, EV_EBITDA_FAMILY, FCF_YIELD_FAMILY, PRODUCTION_GROWTH_FAMILY, LEVERAGE_FAMILY]) {
    const bands = p.bandScores[family];
    if (!Array.isArray(bands) || bands.length === 0) {
      throw new Error(`calibration ${p.version} is missing the ${family} band family`);
    }
  }

  /* A no-flat-fallback guard, in the same spirit as the Utilities v3 check: a re-pointed family may not be an
   * alias of the family it was separated from. If `EM-ROCE` ever carried the production-growth ladder, `roce`
   * would be scoring on production-growth thresholds again while every structural assertion still passed. */
  const aliases: readonly (readonly [string, string])[] = [
    [ROCE_FAMILY, PRODUCTION_GROWTH_FAMILY],
    [EV_EBITDA_FAMILY, LEVERAGE_FAMILY],
    [FCF_YIELD_FAMILY, PRODUCTION_GROWTH_FAMILY],
  ];
  for (const [repointed, incumbent] of aliases) {
    if (JSON.stringify(p.bandScores[repointed]) === JSON.stringify(p.bandScores[incumbent])) {
      throw new Error(
        `calibration ${p.version} gives ${repointed} the same ladder as ${incumbent}; ` +
          'a row may not be re-pointed onto the family it was separated from',
      );
    }
  }

  /* The governance block is not decorative: an unverified or live-qualifiable generation must refuse to
   * load rather than rely on a downstream reader to notice. */
  if (p.governance === undefined) {
    throw new Error(`calibration ${p.version} declares no governance block`);
  }
  if (p.governance.status !== 'PENDING_VERIFICATION') {
    throw new Error(`calibration ${p.version} must ship PENDING_VERIFICATION (found ${String(p.governance.status)})`);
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
    commodityExposureRisk: p.commodityExposureRisk,
    verdictMapping: p.verdictMapping,
    governance: p.governance,
    roceFamily: ROCE_FAMILY,
    evEbitdaFamily: EV_EBITDA_FAMILY,
    fcfYieldFamily: FCF_YIELD_FAMILY,
    productionGrowthFamily: PRODUCTION_GROWTH_FAMILY,
    leverageFamily: LEVERAGE_FAMILY,
  });
}
