/**
 * Industrials Calibration Loader v3.0.0 — Wave 4 Order 9, Rev 2 D1 flip (IES-014 v3.0).
 *
 * Generation clone of the v2.0.0 calibration (PA-B4-NA-04): `bandScores`,
 * `segments` (weights + leverageAlerts), `archetypeRisk` and `verdictMapping`
 * are IDENTICAL to `industrials-calibration-2.0.0.json`; only the header
 * (profile/version/programme/contractVersion) differs. The loader enforces
 * that identity at load time by deep-comparing those four sections against
 * the pinned v2.0.0 JSON — any drift fails closed here, never at scoring time.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfileV3 from '../industrials-calibration-3.0.0.json';
import calibrationProfileV2 from '../industrials-calibration-2.0.0.json';
import type { IndustrialsCalibrationProfile, VerdictBand } from './IndustrialsCalibration';

export interface IndustrialsCalibrationGovernanceV3 {
  readonly status?: string;
  readonly liveQualificationAllowed?: boolean;
  readonly certified?: boolean;
  readonly authority?: string;
  readonly assumptions?: readonly string[];
}

/** The v3.0.0 profile adds the declared governance posture to the shared profile shape; the
 *  v1/v2 shared loader (`IndustrialsCalibration.ts`) is untouched. */
export type IndustrialsCalibrationProfileV3 = IndustrialsCalibrationProfile & {
  readonly governance?: IndustrialsCalibrationGovernanceV3;
};

interface IndustrialsCalibrationJson {
  profile: string;
  version: string;
  bandScores: Record<string, unknown[]>;
  segments: Record<string, { w: number[]; leverageAlert: number }>;
  archetypeRisk: Record<string, number>;
  verdictMapping: VerdictBand[];
  governance?: IndustrialsCalibrationProfileV3['governance'];
}

const CARRIED_SECTIONS = ['bandScores', 'segments', 'archetypeRisk', 'verdictMapping'] as const;

/**
 * The no-silent-drift check: returns the first carried section that differs
 * from the pinned v2.0.0 baseline, or `null` when the candidate is identical.
 * Exported so the parity suite can prove the check itself fails closed.
 */
export function industrialsV3CalibrationDrift(
  candidate: Pick<IndustrialsCalibrationJson, (typeof CARRIED_SECTIONS)[number]>,
): (typeof CARRIED_SECTIONS)[number] | null {
  const baseline = calibrationProfileV2 as unknown as IndustrialsCalibrationJson;
  for (const section of CARRIED_SECTIONS) {
    if (JSON.stringify(candidate[section]) !== JSON.stringify(baseline[section])) return section;
  }
  return null;
}

export function loadIndustrialsCalibrationV3(): IndustrialsCalibrationProfileV3 {
  const p = calibrationProfileV3 as unknown as IndustrialsCalibrationJson;
  if (p.version !== '3.0.0' || p.profile !== 'industrials-calibration-3.0.0') {
    throw new Error(
      `calibration v3.0.0 header mismatch: profile=${p.profile} version=${p.version} (expected industrials-calibration-3.0.0 / 3.0.0)`,
    );
  }
  const drift = industrialsV3CalibrationDrift(p);
  if (drift !== null) {
    throw new Error(
      `calibration ${p.version} section ${drift} differs from the pinned v2.0.0 baseline (Rev 2 D1: methodology identical to v2.0.0; any band/weight drift must arrive as its own ruled change, not a silent edit)`,
    );
  }
  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    segments: p.segments,
    archetypeRisk: p.archetypeRisk,
    verdictMapping: p.verdictMapping,
    governance: p.governance,
  });
}
