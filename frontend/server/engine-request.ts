import type { EngineApiRequest } from '../../iips-platform/src/integration/EngineApiAdapter';

const DECLARATIONS = ['subSegment', 'archetype', 'notApplicableFields', 'waivedFields'] as const;

/**
 * The adapter request for a `POST /api/engines/:engineId/execute` body. Values are passed as sent; the adapter
 * validates them. The declarations are left out on '1.0', where this endpoint has always ignored them.
 */
export function engineRequestFromBody(engineId: string, body: Record<string, unknown>): EngineApiRequest {
  const apiVersion = (body.apiVersion as string) ?? '1.0';
  const declared = apiVersion === '1.0' ? [] : DECLARATIONS.filter((key) => body[key] !== undefined);
  return {
    apiVersion,
    engineId,
    requestId: (body.requestId as string) ?? `req-${Date.now()}`,
    inputs: (body.inputs as Record<string, unknown>) ?? {},
    ...Object.fromEntries(declared.map((key) => [key, body[key]])),
  };
}
