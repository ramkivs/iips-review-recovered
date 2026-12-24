import type { EngineApiRequest } from '../../iips-platform/src/integration/EngineApiAdapter';

const DECLARATIONS = ['subSegment', 'archetype', 'notApplicableFields', 'waivedFields'] as const;

/**
 * Default apiVersion for direct engine dispatch when the caller does not specify one.
 * Materials & Metals defaults to '3.0' (the VERIFIED v3.0.0 host; owner instruction
 * 2026-12-24); every other engine keeps the historic '1.0' default. An explicit
 * apiVersion is always honoured — there is no cross-generation fallback.
 */
export const ENGINE_DEFAULT_API_VERSION: Readonly<Record<string, string>> = {
  'sector.materials': '3.0',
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
