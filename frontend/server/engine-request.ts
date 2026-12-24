import type { EngineApiRequest } from '../../iips-platform/src/integration/EngineApiAdapter';

const DECLARATIONS = ['subSegment', 'archetype', 'notApplicableFields', 'waivedFields'] as const;

/**
 * Default apiVersion for direct engine dispatch when the caller does not specify one.
 * Migrated sectors score on their VERIFIED v3.0.0 hosts (Materials & Metals, Industrials,
 * Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets — owner-ordered
 * per-sector switches, 2026-12-24); every other engine keeps the historic '1.0'
 * default — Banking has no v3 engine and stays '1.0' permanently. Explicit apiVersion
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
