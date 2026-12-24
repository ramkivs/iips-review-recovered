/**
 * Materials & Metals uses the VERIFIED v3.0.0 engine in the app (owner instruction,
 * 2026-12-24). Exercises the REAL composed server from executive-transport:
 *   - POST /api/engines/sector.materials/execute with NO apiVersion -> v3.0.0
 *     (explicit '1.0' still honoured; other engines keep the '1.0' default)
 *   - GET /api/company + /api/evidence + /api/executive for Materials & Metals
 *     report the live v3 reference scores (frozen baseline sector: steel/integrated)
 *   - the governed screener producer resolves Materials at v3.0.0 via the app
 *     registry override, every other sector unchanged at v1.0.0
 */
import { describe, it, expect, afterAll } from 'vitest';
import { AddressInfo } from 'node:net';
import { server, resolveEngineApiVersion } from './executive-transport';
import { buildGovernedProducerRequests } from './screener/screener-transport';
import { produceScreenMembers } from '../../iips-platform/src/sector-engines/cross-sector/screen/ScreenProducerAdapter';

/** Same construction as iips-platform/tests/integration/v3-materials-api.test.ts. */
const STEEL: Record<string, unknown> = {
  subsegment: 'steel',
  archetype: 'integrated',
  'MM-001': 65,
  'MM-002': 3200,
  'MM-003': 16,
  'MM-004': 16,
  'MM-005': 2.5,
  'MM-006': 20,
  'MM-008': 6,
};

const BANKING: Record<string, unknown> = {
  'BM-001': 0.55, 'BM-002': 9.5, 'BM-003': 2.6, 'BM-004': 40.0,
  'BM-005': 6.5, 'BM-006': 3.0, 'BM-014': 11.0, 'BM-015': 13.0,
};

let baseUrl: string | null = null;
async function base(): Promise<string> {
  if (!baseUrl) {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }
  return baseUrl;
}

afterAll(async () => {
  if (baseUrl) await new Promise<void>((resolve) => server.close(() => resolve()));
});

async function postExecute(engineId: string, body: Record<string, unknown>): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await fetch(`${await base()}/api/engines/${engineId}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: (await res.json()) as Record<string, unknown> };
}

async function getJson(path: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${await base()}${path}`);
  expect(res.status).toBe(200);
  return (await res.json()) as Record<string, unknown>;
}

describe('resolveEngineApiVersion (direct-dispatch defaulting)', () => {
  it('defaults every migrated engine to 3.0 and the rest to 1.0', () => {
    expect(resolveEngineApiVersion('sector.materials')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.banking')).toBe('1.0');
    expect(resolveEngineApiVersion('sector.telecom')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.consumer')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.insurance')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.capital-markets')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.healthcare')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.hospitality')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.auto')).toBe('3.0');
  });

  it('always honours an explicit version', () => {
    expect(resolveEngineApiVersion('sector.materials', '1.0')).toBe('1.0');
    expect(resolveEngineApiVersion('sector.materials', '2.0')).toBe('2.0');
    expect(resolveEngineApiVersion('sector.banking', '1.0')).toBe('1.0');
  });
});

describe('POST /api/engines/:engineId/execute — Materials defaults to v3', () => {
  it('no apiVersion -> v3.0.0 scores (composite 79.5, Buy, VERIFIED)', async () => {
    const { status, json } = await postExecute('sector.materials', {
      engineId: 'sector.materials', requestId: 'mat-v3-default', inputs: STEEL,
    });
    expect(status).toBe(200);
    expect(json.state).toBe('COMPLETED');
    expect(json.engineVersion).toBe('3.0.0');
    expect(json.composite).toBe(79.5);
    expect(json.verdict).toBe('Buy');
    expect(json.verificationStatus).toBe('VERIFIED');
  }, 30000);

  it('explicit apiVersion 1.0 still answers from v1.0.0 (no silent swap)', async () => {
    const { status, json } = await postExecute('sector.materials', {
      apiVersion: '1.0', engineId: 'sector.materials', requestId: 'mat-v1-explicit', inputs: STEEL,
    });
    expect(status).toBe(200);
    expect(json.engineVersion).toBe('1.0.0');
  }, 30000);

  it('another engine with no apiVersion keeps the historic 1.0 default', async () => {
    const { status, json } = await postExecute('sector.banking', {
      engineId: 'sector.banking', requestId: 'bank-default', inputs: BANKING,
    });
    expect(status).toBe(200);
    expect(json.engineVersion).toBe('1.0.0');
  }, 30000);
});

describe('Materials & Metals reference surface scores on v3.0.0', () => {
  it('GET /api/company reports the live v3 decision, pillars and calibration', async () => {
    const body = await getJson('/api/company/Materials%20%26%20Metals');
    const decision = body.decision as { verdict: string; composite: number };
    expect(decision.composite).toBe(68.3);
    expect(decision.verdict).toBe('Accumulate');
    expect(body.calibrationVersion).toBe('3.0.0');
    expect(body.resolvedSubsegment).toBe('steel');
    expect(body.resolvedArchetype).toBe('integrated');
    expect((body.provenance as { dataSource: string }).dataSource).toContain('certified v3.0.0 platform');
    const pillars = body.pillars as Record<string, number>;
    expect(pillars).toMatchObject({ quality: 74.9, growth: 67.4, risk: 60, profitability: 82.4, capitalEfficiency: 74.9, valuation: 35 });
    const inputs = body.inputs as Array<{ key: string; value: unknown }>;
    expect(inputs).toContainEqual({ key: 'subsegment', value: 'steel' });
    expect(inputs).toContainEqual({ key: 'archetype', value: 'integrated' });
  }, 60000);

  it('GET /api/evidence stamps engineVersion 3.0.0 over the v3 composite', async () => {
    const body = await getJson('/api/evidence/Materials%20%26%20Metals');
    const evidence = body.evidence as {
      compositeScore: number; calibrationVersion: string;
      keyMetrics: Array<{ id: string; value: unknown }>;
      provenance: { engineVersion: string; methodologyVersion: string };
    };
    expect(evidence.compositeScore).toBe(68.3);
    expect(evidence.calibrationVersion).toBe('3.0.0');
    expect(evidence.provenance.engineVersion).toBe('3.0.0');
    expect(evidence.provenance.methodologyVersion).toBe('IES-020 v3.0.0');
    // Selectors are not metrics: no coerced 0 rows for subsegment/archetype.
    expect(evidence.keyMetrics.every((m) => typeof m.value === 'number')).toBe(true);
    expect(evidence.keyMetrics.map((m) => m.id)).not.toContain('subsegment');
    expect(evidence.keyMetrics.map((m) => m.id)).not.toContain('archetype');
    expect(evidence.keyMetrics.map((m) => m.id)).toContain('MM-001');
  }, 60000);

  it('GET /api/executive decisions carry the v3 Materials composite/verdict', async () => {
    const body = await getJson('/api/executive');
    const decisions = body.decisions as Array<{ sector: string; verdict: string; composite: number }>;
    const materials = decisions.find((d) => d.sector === 'Materials & Metals');
    expect(materials).toMatchObject({ composite: 68.3, verdict: 'Accumulate' });
  }, 60000);
});

describe('governed screener — Materials member produced at v3.0.0', () => {
  it('producer provenance/member show 3.0.0 + 68.3; Banking stays 1.0.0', async () => {
    const produced = produceScreenMembers(buildGovernedProducerRequests());
    const materials = produced.find((m) => m.provenance.sector === 'Materials & Metals');
    expect(materials?.provenance.engineVersion).toBe('3.0.0');
    expect(materials?.provenance.calibrationVersion).toBe('3.0.0');
    expect(materials?.memberInput.engineVersion).toBe('3.0.0');
    expect(materials?.memberInput.conviction).toBe('68.3');
    expect(materials?.memberInput.quality).toBe('74.9');
    const banking = produced.find((m) => m.provenance.sector === 'Banking');
    expect(banking?.provenance.engineVersion).toBe('1.0.0');
  }, 120000);
});
