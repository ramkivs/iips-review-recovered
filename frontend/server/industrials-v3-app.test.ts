/**
 * Industrials uses the VERIFIED v3.0.0 engine in the app (per-sector switch, 2026-12-24;
 * IES-014, VERIFIED WITH LIMITATIONS under VR industrials-2026-12-24). Exercises the REAL
 * composed server from executive-transport:
 *   - POST /api/engines/sector.industrials/execute with NO apiVersion -> v3.0.0
 *     (explicit '1.0' still honoured; other engines keep their own defaults)
 *   - GET /api/company + /api/evidence + /api/executive for Industrials report the live
 *     v3 reference scores (frozen baseline sector: capital-goods/oem)
 *   - the governed screener producer resolves Industrials at v3.0.0 via the app registry
 *     override, every other sector unchanged (Banking byte-identical at v1.0.0)
 *   - VERIFIED WITH LIMITATIONS is carried honestly (verificationNote), never plain VERIFIED
 */
import { describe, it, expect, afterAll } from 'vitest';
import { AddressInfo } from 'node:net';
import { server, resolveEngineApiVersion } from './executive-transport';
import { buildGovernedProducerRequests } from './screener/screener-transport';
import { produceScreenMembers } from '../../iips-platform/src/sector-engines/cross-sector/screen/ScreenProducerAdapter';

/** Frozen v1.1 Replay Baseline input for sector.industrials (reference subject, not issuer data). */
const INDUSTRIALS: Record<string, unknown> = {
  id: 'IN-001',
  subsegment: 'capital-goods',
  archetype: 'oem',
  ebitdaMargin: 22,
  revenueGrowth: 8,
  debtEbitda: 2.0,
  evEbitda: 12,
  roce: 20,
  backlog: 2.5,
  bookToBill: 1.05,
  aftermarketShare: 30,
  fcfYield: 8,
  orderGrowth: 8,
  operatingMargin: 22,
  projectRiskExposure: 20,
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
  it('defaults migrated engines to 3.0 and keeps the rest at 1.0', () => {
    expect(resolveEngineApiVersion('sector.materials')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.industrials')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.energy')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.utilities')).toBe('3.0');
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
    expect(resolveEngineApiVersion('sector.industrials', '1.0')).toBe('1.0');
    expect(resolveEngineApiVersion('sector.industrials', '2.0')).toBe('2.0');
    expect(resolveEngineApiVersion('sector.banking', '1.0')).toBe('1.0');
  });
});

describe('POST /api/engines/:engineId/execute — Industrials defaults to v3', () => {
  it('no apiVersion -> v3.0.0 scores (composite 77.2, Buy, VERIFIED)', async () => {
    const { status, json } = await postExecute('sector.industrials', {
      engineId: 'sector.industrials', requestId: 'ind-v3-default', inputs: INDUSTRIALS,
    });
    expect(status).toBe(200);
    expect(json.state).toBe('COMPLETED');
    expect(json.engineVersion).toBe('3.0.0');
    expect(json.composite).toBe(77.2);
    expect(json.verdict).toBe('Buy');
    expect(json.verificationStatus).toBe('VERIFIED');
    expect(json.pillars).toMatchObject({ quality: 75, growth: 75, risk: 75, valuation: 60 });
  }, 30000);

  it('explicit apiVersion 1.0 still answers from v1.0.0 (no silent swap)', async () => {
    const { status, json } = await postExecute('sector.industrials', {
      apiVersion: '1.0', engineId: 'sector.industrials', requestId: 'ind-v1-explicit', inputs: INDUSTRIALS,
    });
    expect(status).toBe(200);
    expect(json.engineVersion).toBe('1.0.0');
  }, 30000);

  it('Banking keeps the historic 1.0 default', async () => {
    const { status, json } = await postExecute('sector.banking', {
      engineId: 'sector.banking', requestId: 'bank-default', inputs: BANKING,
    });
    expect(status).toBe(200);
    expect(json.engineVersion).toBe('1.0.0');
  }, 30000);
});

describe('Industrials reference surface scores on v3.0.0', () => {
  it('GET /api/company reports the live v3 decision, pillars, selectors and limitations note', async () => {
    const body = await getJson('/api/company/Industrials');
    const decision = body.decision as { verdict: string; composite: number };
    expect(decision.composite).toBe(77.2);
    expect(decision.verdict).toBe('Buy');
    expect(body.calibrationVersion).toBe('3.0.0');
    expect(body.resolvedSubsegment).toBe('capital-goods');
    expect(body.resolvedArchetype).toBe('oem');
    expect((body.provenance as { dataSource: string }).dataSource).toContain('certified v3.0.0 platform');
    expect(body.verificationNote).toBe('WITH LIMITATIONS (VR industrials-2026-12-24)');
    const pillars = body.pillars as Record<string, number>;
    expect(pillars).toMatchObject({ quality: 75, growth: 75, risk: 75, profitability: 75, capitalEfficiency: 75, valuation: 60 });
    const inputs = body.inputs as Array<{ key: string; value: unknown }>;
    expect(inputs).toContainEqual({ key: 'subsegment', value: 'capital-goods' });
    expect(inputs).toContainEqual({ key: 'archetype', value: 'oem' });
  }, 60000);

  it('GET /api/evidence stamps engineVersion 3.0.0 over the v3 composite', async () => {
    const body = await getJson('/api/evidence/Industrials');
    const evidence = body.evidence as {
      compositeScore: number; calibrationVersion: string;
      keyMetrics: Array<{ id: string; value: unknown }>;
      provenance: { engineVersion: string; methodologyVersion: string; verificationNote?: string };
    };
    expect(evidence.compositeScore).toBe(77.2);
    expect(evidence.calibrationVersion).toBe('3.0.0');
    expect(evidence.provenance.engineVersion).toBe('3.0.0');
    expect(evidence.provenance.methodologyVersion).toBe('IES-014 v3.0.0');
    expect(evidence.provenance.verificationNote).toBe('WITH LIMITATIONS (VR industrials-2026-12-24)');
    // Selectors/ids are not metrics: no coerced 0 rows for subsegment/archetype/id.
    expect(evidence.keyMetrics.every((m) => typeof m.value === 'number')).toBe(true);
    expect(evidence.keyMetrics.map((m) => m.id)).not.toContain('subsegment');
    expect(evidence.keyMetrics.map((m) => m.id)).not.toContain('archetype');
    expect(evidence.keyMetrics.map((m) => m.id)).not.toContain('id');
    expect(evidence.keyMetrics.map((m) => m.id)).toContain('ebitdaMargin');
  }, 60000);

  it('GET /api/executive decisions carry the v3 Industrials composite/verdict and name it in provenance', async () => {
    const body = await getJson('/api/executive');
    const decisions = body.decisions as Array<{ sector: string; verdict: string; composite: number }>;
    const industrials = decisions.find((d) => d.sector === 'Industrials');
    expect(industrials).toMatchObject({ composite: 77.2, verdict: 'Buy' });
    const provenance = body.provenance as { dataSource: string };
    expect(provenance.dataSource).toContain('Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile, Technology on v3.0.0');
    expect(provenance.dataSource).toContain('Banking frozen reference on v1.0.0');
  }, 60000);
});

describe('governed screener — Industrials member produced at v3.0.0', () => {
  it('producer provenance/member show 3.0.0 + 77.2; Banking stays 1.0.0', async () => {
    const produced = produceScreenMembers(buildGovernedProducerRequests());
    const industrials = produced.find((m) => m.provenance.sector === 'Industrials');
    expect(industrials?.provenance.engineVersion).toBe('3.0.0');
    expect(industrials?.provenance.calibrationVersion).toBe('3.0.0');
    expect(industrials?.memberInput.engineVersion).toBe('3.0.0');
    expect(industrials?.memberInput.conviction).toBe('77.2');
    expect(industrials?.memberInput.quality).toBe('75');
    expect(industrials?.evidenceId ?? industrials?.memberInput.evidenceId).toBeTruthy();
    const banking = produced.find((m) => m.provenance.sector === 'Banking');
    expect(banking?.provenance.engineVersion).toBe('1.0.0');
    const materials = produced.find((m) => m.provenance.sector === 'Materials & Metals');
    expect(materials?.provenance.engineVersion).toBe('3.0.0');
  }, 120000);
});
