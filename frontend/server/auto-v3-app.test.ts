/**
 * Automobile uses the VERIFIED v3.0.0 engine in the app (per-sector switch,
 * 2026-12-24; IES-017, cal 3.0.0, VERIFIED WITH LIMITATIONS — VR auto-2026-12-23,
 * carmakers only). Exercises the REAL composed server from executive-transport:
 *   - POST /api/engines/sector.auto/execute with NO apiVersion -> v3.0.0
 *     (explicit '1.0' still honoured; other engines keep their own defaults)
 *   - the governed selector source: the frozen baseline carries NO subSegment, so
 *     the raw dispatch fails closed (selector-missing) — app surfaces inject 'oem'
 *     via withReferenceSelectors' exact-input match against the automobile golden
 *     reference (AU-001 "Auto OEM Leader", byte-identical inputs; the 2.0.0 golden
 *     declares the subject's subSegment). Never a guessed segment.
 *   - GET /api/company + /api/evidence + /api/executive for Automobile report the
 *     live v3 reference scores (68.8 Accumulate vs 71.6 Buy on v1)
 *   - the governed screener producer resolves Automobile at v3.0.0 via the app
 *     registry override + the producer's v3 host map (evidence emission added here)
 *   - VERIFIED WITH LIMITATIONS is carried honestly (verificationNote)
 */
import { describe, it, expect, afterAll } from 'vitest';
import { AddressInfo } from 'node:net';
import { server, resolveEngineApiVersion } from './executive-transport';
import { buildGovernedProducerRequests } from './screener/screener-transport';
import { produceScreenMembers } from '../../iips-platform/src/sector-engines/cross-sector/screen/ScreenProducerAdapter';

/** Frozen v1.1 Replay Baseline input for sector.auto — NOTE: no subSegment (v3 fails closed without it). */
const AUTO_RAW: Record<string, unknown> = {
  'AU-001': 125000, 'AU-002': 8.2, 'AU-003': 22, 'AU-004': 18,
  'AU-005': 45, 'AU-006': 9.5, 'AU-007': 14, 'AU-008': 3.1,
};
/** The governed selector source resolves the OEM reference subject (byte-identical to AU-001). */
const AUTO_OEM: Record<string, unknown> = { ...AUTO_RAW, subSegment: 'oem' };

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
    expect(resolveEngineApiVersion('sector.auto', '1.0')).toBe('1.0');
    expect(resolveEngineApiVersion('sector.auto', '2.0')).toBe('2.0');
    expect(resolveEngineApiVersion('sector.banking', '1.0')).toBe('1.0');
  });
});

describe('POST /api/engines/:engineId/execute — Automobile defaults to v3', () => {
  it('raw frozen baseline (no subSegment) fails closed — never a guessed segment', async () => {
    const { status, json } = await postExecute('sector.auto', {
      engineId: 'sector.auto', requestId: 'auto-v3-raw', inputs: AUTO_RAW,
    });
    expect(status).toBe(400);
    expect(json.state).toBe('FAILED');
    expect(String(json.reason ?? json.error)).toMatch(/selector-missing: subSegment must be oem or supplier/);
    expect(json.engineVersion).toBe('3.0.0', 'the refusal is attributed to v3');
  }, 30000);

  it('governed OEM selector -> v3.0.0 scores (composite 68.8, Accumulate, VERIFIED) with an evidence ref', async () => {
    const { status, json } = await postExecute('sector.auto', {
      engineId: 'sector.auto', requestId: 'auto-v3-oem', inputs: AUTO_OEM,
    });
    expect(status).toBe(200);
    expect(json.state).toBe('COMPLETED');
    expect(json.engineVersion).toBe('3.0.0');
    expect(json.composite).toBe(68.8);
    expect(json.verdict).toBe('Accumulate');
    expect(json.verificationStatus).toBe('VERIFIED');
    expect(String(json.evidenceRef ?? '')).toMatch(/^ev_sector\.auto_/);
    expect(json.pillars).toMatchObject({ quality: 71.6, growth: 55.8, risk: 71.6, profitability: 71.6, capitalEfficiency: 71.6, valuation: 71.6 });
  }, 30000);

  it('explicit apiVersion 1.0 still answers from v1.0.0 (no silent swap)', async () => {
    const { status, json } = await postExecute('sector.auto', {
      apiVersion: '1.0', engineId: 'sector.auto', requestId: 'auto-v1-explicit', inputs: AUTO_RAW,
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

describe('Automobile reference surface scores on v3.0.0 (governed selector injected)', () => {
  it('GET /api/company reports the live v3 decision, pillars and limitations note', async () => {
    const body = await getJson('/api/company/Automobile');
    const decision = body.decision as { verdict: string; composite: number };
    expect(decision.composite).toBe(68.8);
    expect(decision.verdict).toBe('Accumulate');
    expect(body.calibrationVersion).toBe('3.0.0');
    expect((body.provenance as { dataSource: string }).dataSource).toContain('certified v3.0.0 platform');
    expect(body.verificationNote).toBe('WITH LIMITATIONS (VR auto-2026-12-23)');
    const pillars = body.pillars as Record<string, number>;
    expect(pillars).toMatchObject({ quality: 71.6, growth: 55.8, risk: 71.6, profitability: 71.6, capitalEfficiency: 71.6, valuation: 71.6 });
    // Traceable: the governed selector travels on the scored inputs.
    const inputs = (body.inputs as Array<{ key: string; value: unknown }>).map((i) => [i.key, i.value]);
    expect(inputs).toContainEqual(['subSegment', 'oem']);
  }, 60000);

  it('GET /api/evidence stamps engineVersion 3.0.0 over the v3 composite', async () => {
    const body = await getJson('/api/evidence/Automobile');
    const evidence = body.evidence as {
      compositeScore: number; calibrationVersion: string;
      provenance: { engineVersion: string; methodologyVersion: string; verificationNote?: string };
    };
    expect(evidence.compositeScore).toBe(68.8);
    expect(evidence.calibrationVersion).toBe('3.0.0');
    expect(evidence.provenance.engineVersion).toBe('3.0.0');
    expect(evidence.provenance.methodologyVersion).toBe('IES-017 v3.0.0');
    expect(evidence.provenance.verificationNote).toBe('WITH LIMITATIONS (VR auto-2026-12-23)');
  }, 60000);

  it('GET /api/executive decisions carry the v3 composite/verdict and name it in provenance', async () => {
    const body = await getJson('/api/executive');
    const decisions = body.decisions as Array<{ sector: string; verdict: string; composite: number }>;
    const auto = decisions.find((d) => d.sector === 'Automobile');
    expect(auto).toMatchObject({ composite: 68.8, verdict: 'Accumulate' });
    const provenance = body.provenance as { dataSource: string };
    expect(provenance.dataSource).toContain('Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile, Technology on v3.0.0');
    expect(provenance.dataSource).toContain('Banking frozen reference on v1.0.0');
  }, 60000);
});

describe('governed screener — Automobile member produced at v3.0.0', () => {
  it('producer provenance/member show 3.0.0 + 68.8 with evidence; Banking stays 1.0.0', async () => {
    const produced = produceScreenMembers(buildGovernedProducerRequests());
    const auto = produced.find((m) => m.provenance.sector === 'Automobile');
    expect(auto?.provenance.engineVersion).toBe('3.0.0');
    expect(auto?.provenance.calibrationVersion).toBe('3.0.0');
    expect(auto?.memberInput.engineVersion).toBe('3.0.0');
    expect(auto?.memberInput.conviction).toBe('68.8');
    // Governed quality axis for Automobile = quality pillar (71.6 live).
    expect(auto?.memberInput.quality).toBe('71.6');
    expect(auto?.evidenceId ?? auto?.memberInput.evidenceId).toBeTruthy();
    const banking = produced.find((m) => m.provenance.sector === 'Banking');
    expect(banking?.provenance.engineVersion).toBe('1.0.0');
  }, 120000);
});
