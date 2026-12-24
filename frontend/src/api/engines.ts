/**
 * IIPS v3.0 — E2E-025 Engine Integration — Typed API client for the Engine Registry / Dispatch.
 *
 * Mirrors the additive `GET /api/engines` and `POST /api/engines/:engineId/execute` surfaces
 * exposed by the EngineApiAdapter (certified-engine dispatch, not a scoring recomputation).
 * Semantically inert — maps governed fields only; never computes scores or thresholds.
 */
import { noAuthFetch } from '../core/network/noAuthFetch';

export interface EngineRegistryEntry {
  readonly engineId: string;
  readonly ies: string;
  readonly iesTitle: string;
  readonly sectorFamily: string;
  readonly engineVersion: string;
  readonly secVersion: string;
  readonly semcVersion: string;
  readonly calibrationProfile: string;
  readonly calibrationVersion: string;
  readonly capabilities: readonly string[];
  /** Present on apiVersion '2.0' / '3.0' listings (registry posture, mapped 1:1). */
  readonly verificationStatus?: string;
}

export interface EngineListData {
  readonly apiVersion: string;
  readonly engines: readonly EngineRegistryEntry[];
  readonly provenance: {
    readonly certifiedCount: number;
    readonly source: string;
    readonly freshness: 'FROZEN' | 'PENDING_VERIFICATION';
    readonly runtimeConfig: { readonly clock: string; readonly idProvider: string };
  };
}

/** What a '2.0' or '3.0' request may state besides its inputs. '1.0' does not read these. */
export interface EngineDeclarations {
  readonly subSegment?: string;
  readonly archetype?: string;
  readonly notApplicableFields?: readonly string[];
  readonly waivedFields?: readonly string[];
}

export interface EngineExecuteRequest extends EngineDeclarations {
  readonly apiVersion: '1.0' | '2.0' | '3.0';
  readonly engineId: string;
  readonly requestId: string;
  readonly inputs: Record<string, unknown>;
}

export interface EngineExecuteResponse {
  readonly apiVersion: string;
  readonly engineId: string;
  readonly requestId: string;
  readonly ies: string;
  readonly engineVersion: string;
  readonly state: 'COMPLETED' | 'DENIED' | 'FAILED';
  readonly verdict?: string;
  readonly composite?: number;
  readonly snapshotRef?: string;
  readonly evidenceRef?: string;
  readonly provenance: {
    readonly engineId: string;
    readonly ies: string;
    readonly engineVersion: string;
    readonly secVersion: string;
    readonly semcVersion: string;
    readonly calibrationProfile: string;
    readonly calibrationVersion: string;
    readonly snapshotId?: string;
    readonly evidenceId?: string;
    readonly deterministic: true;
    readonly runtimeConfig: {
      readonly clock: string;
      readonly idProvider: string;
      readonly schemaVersion: string;
      readonly transportVersion: string;
    };
  };
  readonly reason?: string;
}

const BASE = '/api/engines';

/**
 * Per-engine default apiVersion when a caller does not specify one (Phase 3
 * consolidation — every baseline engine id has an explicit entry). Migrated sectors
 * default to '3.0' on their VERIFIED v3.0.0 hosts (Materials & Metals through
 * Automobile — all eleven approved sectors, owner-ordered per-sector switches,
 * 2026-12-24); Banking stays '1.0' permanently (no v3 engine); Technology stays
 * '1.0' by recorded deferral (v3 calibration scores only it-services and refuses
 * software-saas — the frozen reference subject TE-001 is software-saas; a
 * governance decision, never a selector injection). An explicit version is always
 * honoured — the server applies the same rule, so client and server agree for raw
 * API callers.
 */
export const ENGINE_DEFAULT_API_VERSION: Readonly<Record<string, '1.0' | '2.0' | '3.0'>> = {
  'sector.materials': '3.0',
  'sector.industrials': '3.0',
  'sector.energy': '3.0',
  'sector.utilities': '3.0',
  'sector.telecom': '3.0',
  'sector.consumer': '3.0',
  'sector.insurance': '3.0',
  'sector.capital-markets': '3.0',
  'sector.healthcare': '3.0',
  'sector.hospitality': '3.0',
  'sector.banking': '1.0', // no v3 engine — permanent v1 control sector
  'sector.technology': '1.0', // deferred by design: v3.0.0 calibration scores only it-services and refuses software-saas (subsegment-not-supported) — the frozen reference subject TE-001 is software-saas; switching needs a governance decision (new reference subject/baseline revision or recalibration + re-verification), never a selector injection
  'sector.auto': '3.0', // Automobile app switch (2026-12-24) — Auto now scores on the v3.0.0 host by default (OEM reference subject); explicit apiVersion still honoured
};

export function defaultApiVersionForEngine(engineId: string): '1.0' | '2.0' | '3.0' {
  return ENGINE_DEFAULT_API_VERSION[engineId] ?? '1.0';
}

export function resolveExecuteApiVersion(
  engineId: string,
  apiVersion?: '1.0' | '2.0' | '3.0',
): '1.0' | '2.0' | '3.0' {
  return apiVersion ?? defaultApiVersionForEngine(engineId);
}

export async function fetchEngines(
  baseUrl = '',
  apiVersion: '1.0' | '2.0' | '3.0' = '1.0',
): Promise<EngineListData> {
  const query = apiVersion === '1.0' ? '' : `?apiVersion=${encodeURIComponent(apiVersion)}`;
  const res = await noAuthFetch(`${baseUrl}${BASE}${query}`);
  if (!res.ok) throw new Error(`engines transport returned ${res.status}`);
  return (await res.json()) as EngineListData;
}

export async function executeEngine(
  engineId: string,
  inputs: Record<string, unknown>,
  requestId?: string,
  baseUrl = '',
  apiVersion?: '1.0' | '2.0' | '3.0',
  declarations: EngineDeclarations = {},
): Promise<EngineExecuteResponse> {
  const body: EngineExecuteRequest = {
    ...declarations,
    apiVersion: resolveExecuteApiVersion(engineId, apiVersion),
    engineId,
    requestId: requestId ?? `req-${Date.now()}`,
    inputs,
  };
  const res = await noAuthFetch(`${baseUrl}${BASE}/${encodeURIComponent(engineId)}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.status === 400 || res.status === 404 || res.status === 422) {
    const err = (await res.json().catch(() => ({}))) as { error?: string; reason?: string };
    throw new Error(err.error ?? err.reason ?? `engine execute returned ${res.status}`);
  }
  if (!res.ok) throw new Error(`engine execute returned ${res.status}`);
  return (await res.json()) as EngineExecuteResponse;
}
