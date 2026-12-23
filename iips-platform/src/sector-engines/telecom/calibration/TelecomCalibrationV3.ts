/**
 * Telecom Calibration Loader v3.0.0 — local build, 2026-12-23.
 *
 * Deltas against v2.0.0, and only these:
 *  - `TL-002` (subscribers) is banded in MILLIONS of subscribers
 *    (`<100:40 / 100-<200:60 / 200-<350:75 / >=350:90`). The v1/v2 bands
 *    (`1,000 / 3,000 / 6,000`) had no declared scale; v3.0.0 declares one.
 *    Input is the issuer-reported subscriber base as filed (active where the
 *    filing states active, else total subscriber base; scope as filed).
 *  - `TL-006` (FCF yield) is banded on its own `<0:40 / 0-3:60 / 3-6:75 / >=6:90`
 *    family, replacing the frozen `<2/2-4/4-15/>=15` ladder.
 *  - `TL-007` (network quality) is REMOVED: no band family exists in v3.0.0.
 *  - `TL-005` is carried forward verbatim from v2.0.0 (51-A descending,
 *    uniform `leverageAlert = 5.5`).
 *
 * Segment pillar weights and the verdict mapping are carried forward
 * unchanged. `v1.0.0` and `v2.0.0` remain untouched.
 *
 * The loader fails at load time, not at scoring time, if any of the above
 * is violated — a v3.0.0 calibration missing a family, carrying `TL-007`,
 * or with a re-tuned `TL-005` ladder must refuse to load rather than score
 * on the wrong numbers.
 */
import { deepFreeze } from '../../../infrastructure/deepFreeze';
import calibrationProfile from '../telecommunications-calibration-3.0.0.json';
import type {
  TelecomCalibrationProfile,
  TelecomSegmentProfile,
  TelecomWeights,
  VerdictBand,
} from './TelecomCalibration';

export interface TelecomGovernanceV3 {
  readonly status: string;
  readonly liveQualificationAllowed: boolean;
  readonly certified: boolean;
  readonly assumptions: readonly string[];
}

export interface TelecomCalibrationProfileV3 extends TelecomCalibrationProfile {
  readonly governance: TelecomGovernanceV3;
}

const REQUIRED_FAMILIES = ['TL-001', 'TL-002', 'TL-003', 'TL-004', 'TL-005', 'TL-006', 'TL-008'] as const;

/** The v2.0.0 (51-A) TL-005 ladder, reproduced exactly. */
const TL005_51A: readonly (readonly unknown[])[] = [
  ['lt', 2.0, 90],
  ['range', 2.0, 3.5, 75],
  ['range', 3.5, 5.5, 55],
  ['gte', 5.5, 30],
];

export function loadTelecomCalibrationV3(): TelecomCalibrationProfileV3 {
  const p = calibrationProfile as unknown as {
    profile: string;
    version: string;
    bandScores: Record<string, unknown[]>;
    segments?: Record<string, TelecomSegmentProfile>;
    weights?: TelecomWeights;
    verdictMapping: VerdictBand[];
    governance: TelecomGovernanceV3;
  };

  for (const family of REQUIRED_FAMILIES) {
    const bands = p.bandScores[family];
    if (!Array.isArray(bands) || bands.length === 0) {
      throw new Error(`calibration ${p.version} is missing the ${family} band family`);
    }
  }
  if (p.bandScores['TL-007'] !== undefined) {
    throw new Error(`calibration ${p.version} must not carry a TL-007 band family (removed in v3.0.0)`);
  }
  if (JSON.stringify(p.bandScores['TL-005']) !== JSON.stringify(TL005_51A)) {
    throw new Error(`calibration ${p.version} TL-005 ladder differs from the v2.0.0 51-A ladder`);
  }
  for (const segment of Object.values(p.segments ?? {})) {
    if (segment.leverageAlert !== 5.5) {
      throw new Error(`calibration ${p.version} segment leverageAlert must be uniformly 5.5`);
    }
  }

  return deepFreeze({
    profileId: p.profile,
    version: p.version,
    bandScores: p.bandScores,
    segments: p.segments ?? {},
    weights: p.weights,
    verdictMapping: p.verdictMapping,
    governance: p.governance,
  });
}
