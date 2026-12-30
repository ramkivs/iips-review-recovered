/**
 * Telecommunications uses the VERIFIED v3.0.0 engine in the app (per-sector switch,
 * 2026-12-24; IES-016, VERIFIED WITH LIMITATIONS under VR telecom-2026-12-23). Exercises
 * the REAL composed server from executive-transport:
 *   - POST /api/engines/sector.telecom/execute with NO apiVersion -> v3.0.0
 *     (explicit '1.0' still honoured; other engines keep their own defaults)
 *   - GET /api/company + /api/evidence + /api/executive for Telecommunications report
 *     the live v3 reference scores (frozen baseline, TL-005 8.5 -> 51-A Watch cap)
 *   - the governed screener producer resolves Telecommunications at v3.0.0 via the app
 *     registry override + the producer's v3 host map (evidence emission added here)
 *   - VERIFIED WITH LIMITATIONS is carried honestly (verificationNote)
 */
import { describe, it, expect, afterAll } from 'vitest';
import { AddressInfo } from 'node:net';
import { server, resolveEngineApiVersion } from './executive-transport';
import { buildGovernedProducerRequests } from './screener/screener-transport';
import { produceScreenMembers } from '../../iips-platform/src/sector-engines/cross-sector/screen/ScreenProducerAdapter';

/** Frozen v1.1 Replay Baseline input for sector.telecom (reference subject, not issuer data). */
const TELECOM: Record<string, unknown> = {
  'TL-001': 72,
  'TL-002': 4500,
  'TL-003': 15.2,
  'TL-004': 38,
  'TL-005': 8.5,
  'TL-006': 12,
  'TL-007': 28,
  'TL-008': 4.2,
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
    expect(resolveEngineApiVersion('sector.insurance')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.capital-markets')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.healthcare')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.hospitality')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.auto')).toBe('3.0');
    expect(resolveEngineApiVersion('sector.banking')).toBe('1.0');
    expect(resolveEngineApiVersion('sector.technology')).toBe('3.0');
  });

  it('always honours an explicit version', () => {
    expect(resolveEngineApiVersion('sector.telecom', '1.0')).toBe('1.0');
    expect(resolveEngineApiVersion('sector.telecom', '2.0')).toBe('2.0');
    expect(resolveEngineApiVersion('sector.banking', '1.0')).toBe('1.0');
  });
});

describe('POST /api/engines/:engineId/execute — Telecommunications defaults to v3', () => {
  it('no apiVersion -> v3.0.0 scores (composite 70.3, Watch, VERIFIED) with an evidence ref', async () => {
    const { status, json } = await postExecute('sector.telecom', {
      engineId: 'sector.telecom', requestId: 'tl-v3-default', inputs: TELECOM,
    });
    expect(status).toBe(200);
    expect(json.state).toBe('COMPLETED');
    expect(json.engineVersion).toBe('3.0.0');
    expect(json.composite).toBe(70.3);
    expect(json.verdict).toBe('Watch'); // TL-005 8.5 >= 5.5 -> 51-A leverage cap
    expect(json.verificationStatus).toBe('VERIFIED');
    expect(String(json.evidenceRef ?? '')).toMatch(/^ev_sector\.telecom_/);
    expect(json.pillars).toMatchObject({ quality: 68.4, capitalEfficiency: 90, valuation: 68.4 });
  }, 30000);

  it('explicit apiVersion 1.0 still answers from v1.0.0 (no silent swap)', async () => {
    const { status, json } = await postExecute('sector.telecom', {
      apiVersion: '1.0', engineId: 'sector.telecom', requestId: 'tl-v1-explicit', inputs: TELECOM,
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

describe('Telecommunications reference surface scores on v3.0.0', () => {
  it('GET /api/company reports the live v3 decision, overrides and limitations note', async () => {
    const body = await getJson('/api/company/Telecommunications');
    const decision = body.decision as { verdict: string; composite: number };
    expect(decision.composite).toBe(70.3);
    expect(decision.verdict).toBe('Watch');
    expect(body.calibrationVersion).toBe('3.0.0');
    expect((body.provenance as { dataSource: string }).dataSource).toContain('certified v3.0.0 platform');
    expect(body.verificationNote).toBe('WITH LIMITATIONS (VR telecom-2026-12-23 1b32e53c...)');
    expect((body.overrides as string[] | undefined) ?? []).toContain('leverage-alert');
    const pillars = body.pillars as Record<string, number>;
    expect(pillars).toMatchObject({ quality: 68.4, profitability: 79.2, capitalEfficiency: 90, valuation: 68.4 });
  }, 60000);

  it('GET /api/evidence stamps engineVersion 3.0.0 over the v3 composite with the decision rule', async () => {
    const body = await getJson('/api/evidence/Telecommunications');
    const evidence = body.evidence as {
      compositeScore: number; calibrationVersion: string;
      decisionRulesApplied?: string[];
      provenance: { engineVersion: string; methodologyVersion: string; verificationNote?: string };
    };
    expect(evidence.compositeScore).toBe(70.3);
    expect(evidence.calibrationVersion).toBe('3.0.0');
    expect(evidence.provenance.engineVersion).toBe('3.0.0');
    expect(evidence.provenance.methodologyVersion).toBe('IES-016 v3.0.0');
    expect(evidence.provenance.verificationNote).toBe('WITH LIMITATIONS (VR telecom-2026-12-23 1b32e53c...)');
    expect(evidence.decisionRulesApplied ?? []).toContain('leverage-alert');
  }, 60000);

  it('GET /api/executive decisions carry the v3 composite/verdict and name it in provenance', async () => {
    const body = await getJson('/api/executive');
    const decisions = body.decisions as Array<{ sector: string; verdict: string; composite: number }>;
    const tel = decisions.find((d) => d.sector === 'Telecommunications');
    expect(tel).toMatchObject({ composite: 70.3, verdict: 'Watch' });
    const provenance = body.provenance as { dataSource: string };
    expect(provenance.dataSource).toContain('Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile, Technology on v3.0.0');
    expect(provenance.dataSource).toContain('Banking frozen reference on v1.0.0');
  }, 60000);
});

describe('governed screener — Telecommunications member produced at v3.0.0', () => {
  it('producer provenance/member show 3.0.0 + 70.3 with evidence; Banking stays 1.0.0', async () => {
    const produced = produceScreenMembers(buildGovernedProducerRequests());
    const tel = produced.find((m) => m.provenance.sector === 'Telecommunications');
    expect(tel?.provenance.engineVersion).toBe('3.0.0');
    expect(tel?.provenance.calibrationVersion).toBe('3.0.0');
    expect(tel?.memberInput.engineVersion).toBe('3.0.0');
    expect(tel?.memberInput.conviction).toBe('70.3');
    expect(tel?.memberInput.quality).toBe('68.4');
    expect(tel?.evidenceId ?? tel?.memberInput.evidenceId).toBeTruthy();
    const banking = produced.find((m) => m.provenance.sector === 'Banking');
    expect(banking?.provenance.engineVersion).toBe('1.0.0');
  }, 120000);
});
