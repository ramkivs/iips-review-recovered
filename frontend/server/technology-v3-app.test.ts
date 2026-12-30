/**
 * Technology uses the VERIFIED v3.0.0 engine in the app (per-sector switch, 2026-12-28;
 * IES-015, VERIFIED under VR technology-2026-12-23, routingEligible per the Phase 0 PA
 * decision). The certified surface scores the verified IT-services reference subject
 * (technology-golden-reference-3.0.0, base observation INFY-FY25, composite 68.3).
 * Exercises the REAL composed server from executive-transport:
 *   - POST /api/engines/sector.technology/execute with NO apiVersion -> v3.0.0
 *     (explicit '1.0' still honoured; other engines keep their own defaults)
 *   - GET /api/company + /api/evidence + /api/executive for Technology report the live
 *     v3 reference scores (IT-services reference subject, composite 68.3, Accumulate)
 *   - the governed screener producer resolves Technology at v3.0.0, every other sector
 *     unchanged (Banking byte-identical at v1.0.0)
 *   - the V-06 refusal holds: a non-it-services subsegment is refused by v3.0.0, never
 *     silently downgraded to v1
 *   - plain VERIFIED carries NO limitations note (unlike the WITH LIMITATIONS sectors)
 */
import { describe, it, expect, afterAll } from 'vitest';
import { AddressInfo } from 'node:net';
import { server, resolveEngineApiVersion } from './executive-transport';
import { buildGovernedProducerRequests } from './screener/screener-transport';
import { produceScreenMembers } from '../../iips-platform/src/sector-engines/cross-sector/screen/ScreenProducerAdapter';

/** Verified IT-services reference subject (technology-golden-reference-3.0.0, TE-001). */
const TECH_V3: Record<string, unknown> = {
  id: 'TE-001',
  subsegment: 'it-services',
  ebitdaMargin: 26.281366955027917,
  revenueGrowth: 6.064944361293678,
  debtEbitda: 0.19205808198711363,
  evRevenue: 14.531952478880383,
  fcfYield: 5.140779356992594,
  grossMargin: 30.457696791214182,
  customerConcentration: 20.5,
  capexIntensity: 1.3724768390698816,
  notApplicableFields: ['nrr', 'recurringRevenuePct'],
};

/** The frozen v1.1 baseline's software-saas subject — refused by v3.0.0 (V-06), used only
 *  to prove the explicit apiVersion 1.0 path still answers from v1.0.0. */
const TECH_V1: Record<string, unknown> = {
  id: 'TE-001',
  subsegment: 'software-saas',
  archetype: 'subscription',
  ebitdaMargin: 24,
  revenueGrowth: 22,
  debtEbitda: 1.5,
  evRevenue: 14,
  fcfYield: 6,
  recurringRevenuePct: 80,
  nrr: 118,
  grossMargin: 75,
  rdIntensity: 12,
  customerConcentration: 20,
  capexIntensity: 8,
  usageGrowth: 25,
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
  it('defaults Technology to 3.0 and keeps Banking at 1.0', () => {
    expect(resolveEngineApiVersion('sector.technology')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.materials')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.industrials')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.banking')).toBe('1.0');
  });

  it('always honours an explicit version', () => {
    expect(resolveEngineApiVersion('sector.technology', '1.0')).toBe('1.0');
    expect(resolveEngineApiVersion('sector.technology', '2.0')).toBe('2.0');
    expect(resolveEngineApiVersion('sector.banking', '1.0')).toBe('1.0');
  });
});

describe('POST /api/engines/:engineId/execute — Technology defaults to v3', () => {
  it('no apiVersion -> v3.0.0 scores (composite 68.3, Accumulate, VERIFIED)', async () => {
    const { status, json } = await postExecute('sector.technology', {
      engineId: 'sector.technology', requestId: 'tech-v3-default', inputs: TECH_V3,
    });
    expect(status).toBe(200);
    expect(json.state).toBe('COMPLETED');
    expect(json.engineVersion).toBe('3.0.0');
    expect(json.composite).toBe(68.3);
    expect(json.verdict).toBe('Accumulate');
    expect(json.verificationStatus).toBe('VERIFIED');
    expect(json.pillars).toMatchObject({ quality: 60, growth: 60, risk: 84.75, profitability: 67.5, capitalEfficiency: 75, valuation: 60 });
  }, 30000);

  it('explicit apiVersion 1.0 still answers from v1.0.0 (no silent swap)', async () => {
    const { status, json } = await postExecute('sector.technology', {
      apiVersion: '1.0', engineId: 'sector.technology', requestId: 'tech-v1-explicit', inputs: TECH_V1,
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

  it('V-06 refusal: a non-it-services subsegment is refused by v3.0.0, never downgraded', async () => {
    const { status, json } = await postExecute('sector.technology', {
      engineId: 'sector.technology', requestId: 'tech-v3-refusal', inputs: TECH_V1,
    });
    // The v3 engine throws on software-saas; the adapter must not fall back to v1.
    expect(json.state).not.toBe('COMPLETED');
    expect(json.engineVersion).toBe('3.0.0');
    expect(status).not.toBe(200);
  }, 30000);
});

describe('Technology reference surface scores on v3.0.0', () => {
  it('GET /api/company reports the live v3 decision, pillars, selectors (no limitations note)', async () => {
    const body = await getJson('/api/company/Technology');
    const decision = body.decision as { verdict: string; composite: number };
    expect(decision.composite).toBe(68.3);
    expect(decision.verdict).toBe('Accumulate');
    expect(body.calibrationVersion).toBe('3.0.0');
    expect(body.resolvedSubsegment).toBe('it-services');
    expect((body.provenance as { dataSource: string }).dataSource).toContain('certified v3.0.0 platform');
    // Plain VERIFIED: no limitations note (Technology is not a WITH LIMITATIONS sector).
    expect(body.verificationNote).toBeUndefined();
    const pillars = body.pillars as Record<string, number>;
    expect(pillars).toMatchObject({ quality: 60, growth: 60, risk: 84.75, profitability: 67.5, capitalEfficiency: 75, valuation: 60 });
    const inputs = body.inputs as Array<{ key: string; value: unknown }>;
    expect(inputs).toContainEqual({ key: 'subsegment', value: 'it-services' });
    expect(inputs).toContainEqual({ key: 'ebitdaMargin', value: 26.281366955027917 });
  }, 60000);

  it('GET /api/evidence stamps engineVersion 3.0.0 over the v3 composite', async () => {
    const body = await getJson('/api/evidence/Technology');
    const evidence = body.evidence as {
      compositeScore: number; calibrationVersion: string;
      keyMetrics: Array<{ id: string; value: unknown }>;
      provenance: { engineVersion: string; methodologyVersion: string; verificationNote?: string };
    };
    expect(evidence.compositeScore).toBe(68.3);
    expect(evidence.calibrationVersion).toBe('3.0.0');
    expect(evidence.provenance.engineVersion).toBe('3.0.0');
    expect(evidence.provenance.methodologyVersion).toBe('IES-015 v3.0.0');
    expect(evidence.provenance.verificationNote).toBeUndefined();
    // Selectors/ids are not metrics: no coerced 0 rows for subsegment/id.
    expect(evidence.keyMetrics.every((m) => typeof m.value === 'number')).toBe(true);
    expect(evidence.keyMetrics.map((m) => m.id)).not.toContain('subsegment');
    expect(evidence.keyMetrics.map((m) => m.id)).toContain('ebitdaMargin');
  }, 60000);

  it('GET /api/executive decisions carry the v3 Technology composite/verdict and name it in provenance', async () => {
    const body = await getJson('/api/executive');
    const decisions = body.decisions as Array<{ sector: string; verdict: string; composite: number }>;
    const technology = decisions.find((d) => d.sector === 'Technology');
    expect(technology).toMatchObject({ composite: 68.3, verdict: 'Accumulate' });
    const provenance = body.provenance as { dataSource: string };
    expect(provenance.dataSource).toContain('Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile, Technology on v3.0.0');
    expect(provenance.dataSource).toContain('Banking frozen reference on v1.0.0'); // Banking remains v1
  }, 60000);
});

describe('governed screener — Technology member produced at v3.0.0', () => {
  it('producer provenance/member show 3.0.0 + 68.3; Banking stays 1.0.0', async () => {
    const produced = produceScreenMembers(buildGovernedProducerRequests());
    const technology = produced.find((m) => m.provenance.sector === 'Technology');
    expect(technology?.provenance.engineVersion).toBe('3.0.0');
    expect(technology?.provenance.calibrationVersion).toBe('3.0.0');
    expect(technology?.memberInput.engineVersion).toBe('3.0.0');
    expect(technology?.memberInput.conviction).toBe('68.3');
    expect(technology?.memberInput.quality).toBe('60');
    expect(technology?.evidenceId ?? technology?.memberInput.evidenceId).toBeTruthy();
    const banking = produced.find((m) => m.provenance.sector === 'Banking');
    expect(banking?.provenance.engineVersion).toBe('1.0.0');
    const materials = produced.find((m) => m.provenance.sector === 'Materials & Metals');
    expect(materials?.provenance.engineVersion).toBe('3.0.0');
  }, 120000);
});
