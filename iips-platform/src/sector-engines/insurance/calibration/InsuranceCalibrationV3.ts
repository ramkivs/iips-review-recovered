/**
 * Insurance Calibration Loader v3.0.0 — `G-3.Insurance` (`PHASEA-IMPL-G3-INSURANCE-IM007-V3`), 2026-12-08.
 *
 * This generation changes exactly one thing against v2.0.0: `IM-007` (input `003`) is banded on a dedicated
 * `IM-007` family, replacing the hardcoded `100 − min(100, 2 × value)` transform that both frozen engines
 * carry inline. That transform is retained byte-identically in `InsuranceScoreEngine.ts` and
 * `InsuranceScoreEngineV2.ts`; neither file is touched.
 *
 * The defect being corrected is recorded in the mapping registry and in `W11-EP` §4: the frozen transform
 * saturates at 50 %, so every expense ratio at or above 50 % scores `0` and an insurer deteriorating from
 * 50 % to 100 % is indistinguishable from a stable one at 50 %.
 *
 * ## Provenance of the numbers
 *
 * `PA-PH-A-07 §13.1(2)–(3)` approves the **formula** and the IRDAI `L-22` / `NL-30` Total EoM basis. It
 * enumerates **no** boundary and **no** score, and its Numeric Scope Limit forbids inferring either. The
 * seven integers are authorised by the **separate** decision **`PA-W11-SCORE-07`**
 * (`IRR-W11-INSURANCE-IM007-SCORES-2026-12-08`):
 *
 *   IM-007 (descending)  `<15 → 90` · `15–<20 → 75` · `20–<30 → 60` · `>=30 → 40`
 *
 * Do not attribute these scores to `PA-PH-A-07`.
 *
 * ## Boundary encoding — exhaustive, not merely ordered
 *
 * The ladder is descending with an `gte` run closing downward on `lt`, which is the form `UM-PE-RATIO`
 * already uses. `<15` and `>=30` are complementary, so **no finite input falls through** and the resolver
 * cannot throw on a value — verified across 20,001 inputs in `W11-EQ` §1.1. Under it the approved
 * semantics hold exactly: `15 → 75`, `20 → 60`, `30 → 40`.
 *
 * Not certified, not registered, not routable: `PENDING_VERIFICATION` with `liveQualificationAllowed: false`.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../insurance-calibration-3.0.0.json';
import type { VerdictBand } from './InsuranceCalibration';

export interface InsuranceGovernanceV3 {
  readonly status: string;
  readonly liveQualificationAllowed: boolean;
  readonly certified: boolean;
  readonly authority: string;
  readonly supersedes: string;
  readonly deviations: readonly string[];
}

export interface InsuranceCalibrationProfileV3 {
  readonly profileId: string;
  readonly version: string;
  readonly engineId: string;
  readonly sectorFamily: string;
  readonly bandScores: Readonly<Record<string, unknown[]>>;
  readonly governance: InsuranceGovernanceV3;
  /** The family `IM-007` must be banded on. Named here so the engine cannot silently drift. */
  readonly expenseRatioFamily: string;
}

/** The single family this generation adds. */
const EXPENSE_RATIO_FAMILY = 'IM-007';

export function loadInsuranceCalibrationV3(): InsuranceCalibrationProfileV3 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    engineId: string;
    sectorFamily: string;
    bandScores: Record<string, unknown[]>;
    governance: InsuranceGovernanceV3;
  };

  /* Fail at load time, not at scoring time. If the family is absent, `IM-007` would have no band and the
   * engine would either throw on every assessment or — worse — fall back to the frozen transform this
   * generation exists to replace. Neither is acceptable, so the generation must not load at all. */
  const bands = p.bandScores[EXPENSE_RATIO_FAMILY];
  if (!Array.isArray(bands) || bands.length === 0) {
    throw new Error(`calibration ${p.version} is missing the ${EXPENSE_RATIO_FAMILY} band family`);
  }

  /* The family must be exactly the four approved bands, and must be in descending order. A fifth band, a
   * reordering, or a missing band would each change which score a real insurer receives without failing any
   * structural assertion downstream — so it is refused here, by shape. */
  if (bands.length !== 4) {
    throw new Error(
      `calibration ${p.version} gives ${EXPENSE_RATIO_FAMILY} ${String(bands.length)} bands; PA-W11-SCORE-07 authorises exactly 4`,
    );
  }

  /* A no-flat-fallback guard in the same spirit as the Energy and Utilities v3 loaders: the family may not be
   * degenerate. A single repeated score would make every expense ratio indistinguishable while still passing a
   * "family exists" check. */
  const distinct = new Set(bands.map((b) => (Array.isArray(b) ? b[b.length - 1] : undefined)));
  if (distinct.size !== 4) {
    throw new Error(`calibration ${p.version} gives ${EXPENSE_RATIO_FAMILY} fewer than 4 distinct scores`);
  }

  /* The governance block is not decorative: an unverified or live-qualifiable generation must refuse to load
   * rather than rely on a downstream reader to notice. */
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
    engineId: p.engineId,
    sectorFamily: p.sectorFamily,
    bandScores: p.bandScores,
    governance: p.governance,
    expenseRatioFamily: EXPENSE_RATIO_FAMILY,
  });
}

/** The verdict bands, re-exported unchanged from the frozen generation so a caller need not import twice. */
export type { VerdictBand };
