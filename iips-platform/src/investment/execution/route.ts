/**
 * W-R5 — which engine version answers for an issuer. One route for every sector engine.
 *
 * `1.0.0` answers unless the caller asks for `3.0.0` by engine. Asking is not enough: the registry entry must
 * also be VERIFIED with `liveQualificationAllowed` and `routingEligible` both true. All three are data in
 * `CERTIFIED_ENGINES_V3` (`EngineRegistry.ts`), the sole runtime authority for these flags — calibration
 * JSON `governance.liveQualificationAllowed` fields are frozen certification records and are not read here.
 *
 * Baseline (2026-12-31): 13 VERIFIED entries — the 12 PA-W11-VER-01 sectors plus Banking under
 * `OWNER_LOCKED_V3`. Promoted (both flags true): Banking, Hospitality, Healthcare, Consumer, Technology,
 * Materials, Auto, Capital Markets, Energy, Insurance, Utilities, Telecom, Industrials (Technology
 * live-flipped §16.685; Materials §16.686; Auto §16.687; Capital Markets §16.689;
 * Energy §16.690; Insurance §16.691; Utilities §16.692; Telecom §16.693; Industrials
 * live+routing flipped 2026-12-31, owner-confirmed; all 2026-12-31).
 * Fully off (both false, refused): none — all thirteen V3 entries are routable.
 *
 * A refused `3.0.0` request stays refused. It is never answered by `1.0.0`, because that would hand back a
 * different score than the one asked for. To roll back, stop asking for `3.0.0` or turn the flags off.
 */
import { getEngineEntry, getEngineEntryV3 } from '../../integration/EngineRegistry';
import { TRACKED_ENGINE_PROFILES_V3 } from '../qualification';
import type { EngineQualificationProfile } from '../qualification/types';
import type { EngineExecutionOutcome, EngineVersionSelection, ExecutionRefusalCode, RoutableEngineVersion } from './types';

export const DEFAULT_ENGINE_VERSION: RoutableEngineVersion = '1.0.0';

export type EngineRoute =
  /** `profiles` is absent on `1.0.0`, which leaves the certified path exactly as it was. */
  | { readonly ok: true; readonly engineVersion: RoutableEngineVersion; readonly profiles?: readonly EngineQualificationProfile[] }
  | { readonly ok: false; readonly code: ExecutionRefusalCode; readonly detail: string };

export function routeEngine(engineId: string, selection: EngineVersionSelection = {}): EngineRoute {
  const requested: unknown = Object.prototype.hasOwnProperty.call(selection, engineId) ? selection[engineId] : DEFAULT_ENGINE_VERSION;
  if (requested === '1.0.0') return { ok: true, engineVersion: '1.0.0' };
  if (requested !== '3.0.0') {
    return { ok: false, code: 'ENGINE_VERSION_UNKNOWN', detail: `${engineId}: '${String(requested)}' is not a version this route can select (1.0.0 or 3.0.0).` };
  }

  const entry = getEngineEntryV3(engineId);
  if (entry === undefined || !TRACKED_ENGINE_PROFILES_V3.some((profile) => profile.engineId === engineId)) {
    return { ok: false, code: 'ENGINE_VERSION_UNKNOWN', detail: `${engineId} has no 3.0.0 engine. The 1.0.0 engine was not used instead.` };
  }
  const flags: { readonly liveQualificationAllowed: boolean; readonly routingEligible: boolean } = entry;
  const off = [
    ...(entry.verificationStatus === 'VERIFIED' ? [] : [`verificationStatus is ${entry.verificationStatus}`]),
    ...(flags.liveQualificationAllowed ? [] : ['liveQualificationAllowed is false']),
    ...(flags.routingEligible ? [] : ['routingEligible is false']),
  ];
  if (off.length > 0) {
    return {
      ok: false,
      code: 'ENGINE_VERSION_NOT_ROUTABLE',
      detail: `${engineId} 3.0.0 is switched off: ${off.join('; ')}. The 1.0.0 engine was not used instead.`,
    };
  }
  return { ok: true, engineVersion: '3.0.0', profiles: TRACKED_ENGINE_PROFILES_V3 };
}

/** The first selected engine id that is not a registered engine, or null. A typo must not run 1.0.0 unnoticed. */
export function unknownEngineInSelection(selection: EngineVersionSelection): string | null {
  return Object.keys(selection).find((engineId) => getEngineEntry(engineId) === undefined) ?? null;
}

/**
 * Why a `3.0.0` result may not be published, or null when it may.
 *
 * The result must say it came from `3.0.0`, and that this result is verified: an engine can be verified for some
 * segments only (auto reports PENDING_VERIFICATION for suppliers).
 */
export function unpublishableV3Result(outcome: EngineExecutionOutcome): string | null {
  const { engineVersion, verificationStatus } = outcome.provenance ?? {};
  if (engineVersion !== '3.0.0') return `the result came from version ${String(engineVersion)}, not 3.0.0`;
  if (verificationStatus !== 'VERIFIED') return `this result is ${String(verificationStatus)}, not VERIFIED`;
  return null;
}
