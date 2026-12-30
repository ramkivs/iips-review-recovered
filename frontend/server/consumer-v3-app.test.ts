/**
 * Consumer uses the VERIFIED v3.0.0 engine in the app (per-sector switch, 2026-12-24;
 * IES-013, VERIFIED WITH LIMITATIONS under VR v2). Exercises the REAL composed server
 * from executive-transport:
 *   - POST /api/engines/sector.consumer/execute with NO apiVersion -> v3.0.0
 *     (explicit '1.0' still honoured; other engines keep their own defaults)
 *   - GET /api/company + /api/evidence + /api/executive for Consumer report the live
 *     v3 reference scores (frozen baseline segment: luxury; PA 032 scores capital-
 *     efficiency through CM-010-fcf-yield — fcfYield re-admitted 2026-12-24)
 *   - the governed screener producer resolves Consumer at v3.0.0 via the app registry
 *     override + the producer's v3 host map (evidence emission added in this switch)
 *   - VERIFIED WITH LIMITATIONS is carried honestly (verificationNote)
 */
import { describe, it, expect, afterAll } from 'vitest';
import { AddressInfo } from 'node:net';
import { server, resolveEngineApiVersion } from './executive-transport';
import { buildGovernedProducerRequests } from './screener/screener-transport';
import { produceScreenMembers } from '../../iips-platform/src/sector-engines/cross-sector/screen/ScreenProducerAdapter';

/** Frozen v1.1 Replay Baseline input for sector.consumer (reference subject, not issuer data). */
const CONSUMER: Record<string, unknown> = {
  id: 'CS-001',
  segment: 'luxury',
  businessModel: 'branded',
  revenueGrowth: 9,
  priceContribution: 75,
  brandLoyalty: 85,
  marginResilience: 0.85,
  dtcShare: 50,
  fcfYield: 4,
  innovationIntensity: 20,
  privateLabelExposure: 5,
  ebitdaMargin: 28,
  debtEbitda: 2,
  peRatio: 25,
  roic: 18,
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
    expect(resolveEngineApiVersion('sector.telecom')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.consumer')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.banking')).toBe('1.0');
    expect(resolveEngineApiVersion('sector.technology')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.insurance')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.capital-markets')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.healthcare')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.hospitality')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.auto')).toBe('3.0');
  });

  it('always honours an explicit version', () => {
    expect(resolveEngineApiVersion('sector.consumer', '1.0')).toBe('1.0');
    expect(resolveEngineApiVersion('sector.consumer', '2.0')).toBe('2.0');
    expect(resolveEngineApiVersion('sector.banking', '1.0')).toBe('1.0');
  });
});

describe('POST /api/engines/:engineId/execute — Consumer defaults to v3', () => {
  it('no apiVersion -> v3.0.0 scores (composite 81.6, Strong Buy, VERIFIED) with an evidence ref', async () => {
    const { status, json } = await postExecute('sector.consumer', {
      engineId: 'sector.consumer', requestId: 'cs-v3-default', inputs: CONSUMER,
    });
    expect(status).toBe(200);
    expect(json.state).toBe('COMPLETED');
    expect(json.engineVersion).toBe('3.0.0');
    expect(json.composite).toBe(81.6);
    expect(json.verdict).toBe('Strong Buy');
    expect(json.verificationStatus).toBe('VERIFIED');
    expect(String(json.evidenceRef ?? '')).toMatch(/^ev_sector\.consumer_/);
    expect(json.pillars).toMatchObject({ quality: 90, growth: 75, risk: 75, capitalEfficiency: 75, valuation: 60 });
    // PA 032 / PA-PH-A-03 §9.1(7): fcfYield (4 -> CM-010 band 75) is scored again — nothing is NA.
    expect((json.notApplicableFields as string[] | undefined) ?? []).toEqual([]);
  }, 30000);

  it('explicit apiVersion 1.0 still answers from v1.0.0 (no silent swap)', async () => {
    const { status, json } = await postExecute('sector.consumer', {
      apiVersion: '1.0', engineId: 'sector.consumer', requestId: 'cs-v1-explicit', inputs: CONSUMER,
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

describe('Consumer reference surface scores on v3.0.0', () => {
  it('GET /api/company reports the live v3 decision, pillars and limitations note', async () => {
    const body = await getJson('/api/company/Consumer');
    const decision = body.decision as { verdict: string; composite: number };
    expect(decision.composite).toBe(81.6);
    expect(decision.verdict).toBe('Strong Buy');
    expect(body.calibrationVersion).toBe('3.0.0');
    expect((body.provenance as { dataSource: string }).dataSource).toContain('certified v3.0.0 platform');
    expect(body.verificationNote).toBe('WITH LIMITATIONS (VR v2)');
    const pillars = body.pillars as Record<string, number>;
    expect(pillars).toMatchObject({ quality: 90, growth: 75, risk: 75, profitability: 85.5, capitalEfficiency: 75, valuation: 60 });
    const inputs = body.inputs as Array<{ key: string; value: unknown }>;
    expect(inputs).toContainEqual({ key: 'segment', value: 'luxury' });
  }, 60000);

  it('GET /api/evidence stamps engineVersion 3.0.0 over the v3 composite', async () => {
    const body = await getJson('/api/evidence/Consumer');
    const evidence = body.evidence as {
      compositeScore: number; calibrationVersion: string;
      provenance: { engineVersion: string; methodologyVersion: string; verificationNote?: string };
    };
    expect(evidence.compositeScore).toBe(81.6);
    expect(evidence.calibrationVersion).toBe('3.0.0');
    expect(evidence.provenance.engineVersion).toBe('3.0.0');
    expect(evidence.provenance.methodologyVersion).toBe('IES-013 v3.0.0');
    expect(evidence.provenance.verificationNote).toBe('WITH LIMITATIONS (VR v2)');
  }, 60000);

  it('GET /api/executive decisions carry the v3 composite/verdict and name it in provenance', async () => {
    const body = await getJson('/api/executive');
    const decisions = body.decisions as Array<{ sector: string; verdict: string; composite: number }>;
    const consumer = decisions.find((d) => d.sector === 'Consumer');
    expect(consumer).toMatchObject({ composite: 81.6, verdict: 'Strong Buy' });
    const provenance = body.provenance as { dataSource: string };
    expect(provenance.dataSource).toContain('Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile, Technology on v3.0.0');
    expect(provenance.dataSource).toContain('Banking frozen reference on v1.0.0');
  }, 60000);
});

describe('governed screener — Consumer member produced at v3.0.0', () => {
  it('producer provenance/member show 3.0.0 + 81.6 with evidence; Banking stays 1.0.0', async () => {
    const produced = produceScreenMembers(buildGovernedProducerRequests());
    const consumer = produced.find((m) => m.provenance.sector === 'Consumer');
    expect(consumer?.provenance.engineVersion).toBe('3.0.0');
    expect(consumer?.provenance.calibrationVersion).toBe('3.0.0');
    expect(consumer?.memberInput.engineVersion).toBe('3.0.0');
    expect(consumer?.memberInput.conviction).toBe('81.6');
    expect(consumer?.memberInput.quality).toBe('90');
    expect(consumer?.evidenceId ?? consumer?.memberInput.evidenceId).toBeTruthy();
    const banking = produced.find((m) => m.provenance.sector === 'Banking');
    expect(banking?.provenance.engineVersion).toBe('1.0.0');
  }, 120000);
});
