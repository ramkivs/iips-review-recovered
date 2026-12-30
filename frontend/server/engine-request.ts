import type { EngineApiRequest } from '../../iips-platform/src/integration/EngineApiAdapter';

const DECLARATIONS = ['subSegment', 'archetype', 'notApplicableFields', 'waivedFields'] as const;

/**
 * Default apiVersion for direct engine dispatch when the caller does not specify one.
 * Migrated sectors score on their VERIFIED v3.0.0 hosts (Materials & Metals, Industrials,
 * Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare,
 * Automobile — owner-ordered per-sector switches, 2026-12-24; Technology — 2026-12-28
 * IT-services reference subject per PA-W11-VER-01, routingEligible); every other engine
 * keeps the historic '1.0' reference default — Banking V3 is owner-locked and
 * requires explicit selection with its own evidence. The Technology v3.0.0 engine scores it-services ONLY (V-06) and refuses
 * every other subsegment; the certified surface injects the verified IT-services
 * reference subject (technology-golden-reference-3.0.0) via withReferenceSelectors.
 * Every baseline engine id has an explicit entry (Phase 3 cleanup): explicit apiVersion
 * always honoured — no fallback.
 */
export const ENGINE_DEFAULT_API_VERSION: Readonly<Record<string, string>> = {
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
  'sector.banking': '1.0', // frozen reference default; owner-locked V3 requires explicit selection and evidence
  'sector.technology': '3.0', // Technology v3 app switch (2026-12-28, PA-W11-VER-01): scores the verified IT-services reference subject; explicit apiVersion still honoured
  'sector.auto': '3.0', // Automobile app switch (2026-12-24) — Auto now scores on the v3.0.0 host by default (OEM reference subject); explicit apiVersion still honoured
};

export function resolveEngineApiVersion(engineId: string, requested?: string): string {
  return requested ?? ENGINE_DEFAULT_API_VERSION[engineId] ?? '1.0';
}

/**
 * The adapter request for a `POST /api/engines/:engineId/execute` body. Values are passed as sent; the adapter
 * validates them. The declarations are left out on '1.0', where this endpoint has always ignored them.
 */
export function engineRequestFromBody(engineId: string, body: Record<string, unknown>): EngineApiRequest {
  const apiVersion = resolveEngineApiVersion(engineId, (body.apiVersion as string | null | undefined) ?? undefined);
  const declared = apiVersion === '1.0' ? [] : DECLARATIONS.filter((key) => body[key] !== undefined);
  return {
    apiVersion,
    engineId,
    requestId: (body.requestId as string) ?? `req-${Date.now()}`,
    inputs: (body.inputs as Record<string, unknown>) ?? {},
    ...Object.fromEntries(declared.map((key) => [key, body[key]])),
  };
}
