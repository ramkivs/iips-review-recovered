/**
 * Engine client apiVersion defaulting: migrated engines (Materials & Metals, Industrials,
 * Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality,
 * Automobile, Technology) execute at '3.0' when the caller does not specify a version
 * (mirrors the server rule); an explicit version is always honoured and every other
 * engine keeps the historic '1.0' reference default; Banking V3 needs explicit evidence.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { executeEngine, resolveExecuteApiVersion } from './engines';

describe('resolveExecuteApiVersion', () => {
  it('defaults migrated engines to 3.0, everything else to 1.0', () => {
    expect(resolveExecuteApiVersion('sector.materials')).toBe('3.0');
    expect(resolveExecuteApiVersion('sector.industrials')).toBe('3.0');
    expect(resolveExecuteApiVersion('sector.energy')).toBe('3.0');
    expect(resolveExecuteApiVersion('sector.utilities')).toBe('3.0');
    expect(resolveExecuteApiVersion('sector.telecom')).toBe('3.0');
    expect(resolveExecuteApiVersion('sector.consumer')).toBe('3.0');
    expect(resolveExecuteApiVersion('sector.insurance')).toBe('3.0');
    expect(resolveExecuteApiVersion('sector.capital-markets')).toBe('3.0');
    expect(resolveExecuteApiVersion('sector.healthcare')).toBe('3.0');
    expect(resolveExecuteApiVersion('sector.hospitality')).toBe('3.0');
    expect(resolveExecuteApiVersion('sector.auto')).toBe('3.0');
    expect(resolveExecuteApiVersion('sector.banking')).toBe('1.0');

    expect(resolveExecuteApiVersion('sector.technology')).toBe('3.0');
  });

  it('always honours an explicit version', () => {
    expect(resolveExecuteApiVersion('sector.materials', '1.0')).toBe('1.0');
    expect(resolveExecuteApiVersion('sector.healthcare', '1.0')).toBe('1.0');
    expect(resolveExecuteApiVersion('sector.materials', '2.0')).toBe('2.0');
    expect(resolveExecuteApiVersion('sector.banking', '1.0')).toBe('1.0');
  });
});

interface CapturedRequest {
  url: string;
  body: Record<string, unknown>;
}

function stubFetchOk(): CapturedRequest[] {
  const captured: CapturedRequest[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: unknown, init?: { body?: string }) => {
    captured.push({ url: String(url), body: JSON.parse(init?.body ?? '{}') as Record<string, unknown> });
    return {
      ok: true,
      status: 200,
      json: async () => ({ apiVersion: '3.0', engineId: 'sector.materials', state: 'COMPLETED' }),
    };
  }));
  return captured;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('executeEngine request body apiVersion', () => {
  it('materials with no version specified sends 3.0', async () => {
    const captured = stubFetchOk();
    await executeEngine('sector.materials', { 'MM-001': 65 }, 'req-mat');
    expect(captured).toHaveLength(1);
    expect(captured[0].url).toContain('/api/engines/sector.materials/execute');
    expect(captured[0].body.apiVersion).toBe('3.0');
    expect(captured[0].body.engineId).toBe('sector.materials');
  });

  it('materials with explicit 1.0 sends 1.0', async () => {
    const captured = stubFetchOk();
    await executeEngine('sector.materials', {}, 'req-mat-v1', '', '1.0');
    expect(captured[0].body.apiVersion).toBe('1.0');
  });

  it('banking with no version specified sends 1.0', async () => {
    const captured = stubFetchOk();
    await executeEngine('sector.banking', {}, 'req-bank');
    expect(captured[0].body.apiVersion).toBe('1.0');
  });
});
