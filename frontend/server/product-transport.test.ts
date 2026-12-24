/**
 * IIPS v3.0 — Product E2E — HTTP transport tests for Product APIs
 *
 * Verifies CSIP→Product data flow for the authorized 13-engine product baseline:
 *   GET /api/executive, /api/portfolio, /api/cross-sector,
 *   GET /api/company/:id, /api/evidence/:id, /api/replay/:id,
 *   provenance (SNAPSHOT, calibratedAt 2026-08-09, dataSource certified),
 *   determinism (rerun identical), honest reference replay availability,
 *   negative/boundary (404 for taxonomy-resolved + unknown sectors).
 *
 * Uses the real executive-transport handlers via HTTP (offline-safe, no mock of business logic).
 * The executive transport's computeCertified* functions are pure and deterministic (fixed clock + deterministic IdProvider);
 * we test via HTTP like engine-transport.test.ts does.
 */

import { describe, it, expect } from 'vitest';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { AddressInfo } from 'node:net';

// Import the certified product handlers directly (semantically inert, 1:1 DTO mapping).
import {
  computeCertifiedExecutive,
  computeCertifiedPortfolio,
  computeCertifiedCrossSector,
  computeCertifiedCompany,
  computeCertifiedEvidence,
  computeCertifiedReplay,
  computeCertifiedDecisionMatrix,
  computeCertifiedPlatform,
} from './executive-transport';

function startProductTestServer(): http.Server {
  return http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    try {
      if (req.url === '/api/executive' && req.method === 'GET') {
        const data = computeCertifiedExecutive() as Record<string, unknown>;
        res.writeHead(200);
        res.end(JSON.stringify(data));
        return;
      }
      if (req.url === '/api/portfolio' && req.method === 'GET') {
        const data = computeCertifiedPortfolio() as Record<string, unknown>;
        res.writeHead(200);
        res.end(JSON.stringify(data));
        return;
      }
      if (req.url === '/api/cross-sector' && req.method === 'GET') {
        const data = computeCertifiedCrossSector() as Record<string, unknown>;
        res.writeHead(200);
        res.end(JSON.stringify(data));
        return;
      }
      if (req.url?.startsWith('/api/company/') && req.method === 'GET') {
        const id = decodeURIComponent(req.url.slice('/api/company/'.length));
        try {
          const data = computeCertifiedCompany(id) as Record<string, unknown>;
          res.writeHead(200);
          res.end(JSON.stringify(data));
          return;
        } catch (e) {
          res.writeHead(404);
          res.end(JSON.stringify({ error: String(e) }));
          return;
        }
      }
      if (req.url?.startsWith('/api/evidence/') && req.method === 'GET') {
        const id = decodeURIComponent(req.url.slice('/api/evidence/'.length));
        try {
          const data = computeCertifiedEvidence(id) as Record<string, unknown>;
          res.writeHead(200);
          res.end(JSON.stringify(data));
          return;
        } catch (e) {
          res.writeHead(404);
          res.end(JSON.stringify({ error: String(e) }));
          return;
        }
      }
      if (req.url?.startsWith('/api/replay/') && req.method === 'GET') {
        const id = decodeURIComponent(req.url.slice('/api/replay/'.length));
        try {
          const data = computeCertifiedReplay(id) as Record<string, unknown>;
          res.writeHead(200);
          res.end(JSON.stringify(data));
          return;
        } catch (e) {
          res.writeHead(404);
          res.end(JSON.stringify({ error: String(e) }));
          return;
        }
      }
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'not found' }));
    } catch (e) {
      res.writeHead(500);
      res.end(JSON.stringify({ error: 'product transport error', detail: String(e) }));
    }
  });
}

async function request(path: string): Promise<{ status: number; json: unknown }> {
  const server = startProductTestServer();
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as AddressInfo).port;
  try {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json };
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
}

const CERTIFIED_SECTORS = [
  'Banking',
  'Insurance',
  'Capital Markets',
  'Healthcare',
  'Hospitality',
  'Energy',
  'Utilities',
  'Consumer',
  'Industrials',
  'Technology',
  'Telecommunications',
  'Automobile',
  'Materials & Metals',
];

describe('Product transport (E2E Product HTTP)', () => {
  it('GET /api/executive returns 13 holdings with SNAPSHOT provenance (no fabrication)', async () => {
    const { status, json } = await request('/api/executive');
    expect(status).toBe(200);
    const body = json as {
      portfolio: { holdings: number; avgConviction: number };
      ranking: Array<{ sector: string; conviction: number }>;
      opportunity: Array<{ sector: string }>;
      correlation: { flags: string[] };
      decisions: Array<{ sector: string; verdict: string; composite: number }>;
      provenance: { dataSource: string; freshness: string; calibratedAt: string; transportSemantics: string };
    };
    expect(body.portfolio.holdings).toBe(13);
    expect(typeof body.portfolio.avgConviction).toBe('number');
    expect(body.ranking.length).toBe(13);
    expect(body.decisions.length).toBe(13);
    expect(body.provenance.freshness).toBe('SNAPSHOT');
    expect(body.provenance.calibratedAt).toBe('2026-08-09T00:00:00.000Z');
    expect(body.provenance.dataSource).toMatch(/v1\.0\.0 sector engines \(not V3-verified — Banking: no v3 engine; Technology: deferred subject mismatch\), Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile on v3\.0\.0/);
    expect(body.provenance.transportSemantics).toMatch(/1:1 mapping/);
    const sectors = body.decisions.map((d) => d.sector);
    // All 13 certified sectors present
    for (const s of CERTIFIED_SECTORS) expect(sectors).toContain(s);
  });

  it('GET /api/portfolio returns 13 holdings with allocation and SNAPSHOT provenance', async () => {
    const { status, json } = await request('/api/portfolio');
    expect(status).toBe(200);
    const body = json as {
      portfolio: { holdings: number };
      holdings: Array<{ sector: string; decision: string; composite: number; weight: number }>;
      allocation: { strategy: string; recommendation: string };
      evidenceRefs: Array<{ evidenceId: string; engineId: string }>;
      provenance: { freshness: string; calibratedAt: string };
    };
    expect(body.portfolio.holdings).toBe(13);
    expect(body.holdings.length).toBe(13);
    expect(body.evidenceRefs.length).toBe(13);
    expect(body.allocation.strategy).toBe('Balanced');
    expect(typeof body.allocation.recommendation).toBe('string');
    expect(body.provenance.freshness).toBe('SNAPSHOT');
    expect(body.provenance.calibratedAt).toBe('2026-08-09T00:00:00.000Z');
    const sectors = body.holdings.map((h) => h.sector);
    for (const s of CERTIFIED_SECTORS) expect(sectors).toContain(s);
  });

  it('GET /api/cross-sector returns 13 ranking with SNAPSHOT provenance', async () => {
    const { status, json } = await request('/api/cross-sector');
    expect(status).toBe(200);
    const body = json as {
      portfolio: { holdings: number };
      ranking: Array<{ sector: string; conviction: number }>;
      decisions: Array<{ sector: string }>;
      provenance: { freshness: string };
    };
    expect(body.portfolio.holdings).toBe(13);
    expect(body.ranking.length).toBe(13);
    expect(body.decisions.length).toBe(13);
    expect(body.provenance.freshness).toBe('SNAPSHOT');
    const sectors = body.ranking.map((r) => r.sector);
    for (const s of CERTIFIED_SECTORS) expect(sectors).toContain(s);
  });

  it('GET /api/company/:id returns certified company for all 13 certified sectors', async () => {
    for (const sector of CERTIFIED_SECTORS) {
      const { status, json } = await request(`/api/company/${encodeURIComponent(sector)}`);
      expect(status).toBe(200);
      const body = json as { sector: string; decision: { verdict: string; composite: number } };
      expect(body.sector).toBe(sector);
      expect(typeof body.decision.verdict).toBe('string');
      expect(typeof body.decision.composite).toBe('number');
    }
  });

  it('GET /api/company/:id returns 404 for taxonomy-resolved categories and unknown sectors', async () => {
    for (const bad of ['IT', 'Chemicals', 'Realty', 'UnknownSector', 'sector.unknown']) {
      const { status } = await request(`/api/company/${encodeURIComponent(bad)}`);
      expect(status).toBe(404);
    }
  });

  it('GET /api/evidence/:id and /api/replay/:id return reference metadata and truthful replay availability for all 13', async () => {
    for (const sector of CERTIFIED_SECTORS) {
      const ev = await request(`/api/evidence/${encodeURIComponent(sector)}`);
      expect(ev.status).toBe(200);
      const evb = ev.json as { referenceOnly: boolean; evidence: { evidenceId: string; replayReference: string | null }; provenance: { freshness: string } };
      expect(evb.evidence.evidenceId).toBe(`ev_${sector}`);
      expect(evb.evidence.replayReference).toBeNull();
      expect(evb.referenceOnly).toBe(true);
      expect(evb.provenance.freshness).toBe('SNAPSHOT');

      const rep = await request(`/api/replay/${encodeURIComponent(sector)}`);
      expect(rep.status).toBe(200);
      const repb = rep.json as { original: null; replay: { state: string }; evidenceRefs: string[]; differenceAvailable: boolean };
      expect(repb.original).toBeNull();
      expect(repb.replay.state).toBe('NOT_PERFORMED');
      expect(repb.replay).not.toHaveProperty('reproduced');
      expect(repb.replay).not.toHaveProperty('byteIdentical');
      expect(repb.evidenceRefs).toEqual([]);
      expect(repb.differenceAvailable).toBe(false);
    }
  });

  it('GET /api/evidence/:id and /api/replay/:id return 404 for taxonomy-resolved and unknown sectors', async () => {
    for (const bad of ['IT', 'Chemicals', 'Realty', 'UnknownSector', 'sector.unknown']) {
      const { status: es } = await request(`/api/evidence/${encodeURIComponent(bad)}`);
      expect(es).toBe(404);
      const { status: rs } = await request(`/api/replay/${encodeURIComponent(bad)}`);
      expect(rs).toBe(404);
    }
  });

  it('Product determinism — rerun identical holdings/ranking/provenance via HTTP', async () => {
    const a = await request('/api/executive');
    const b = await request('/api/executive');
    const ja = a.json as { portfolio: { holdings: number; avgConviction: number }; ranking: Array<{ sector: string; conviction: number }>; provenance: { freshness: string; calibratedAt: string } };
    const jb = b.json as typeof ja;
    expect(ja.portfolio.holdings).toBe(jb.portfolio.holdings);
    expect(ja.portfolio.avgConviction).toBe(jb.portfolio.avgConviction);
    expect(ja.ranking).toEqual(jb.ranking);
    expect(ja.provenance).toEqual(jb.provenance);

    const pa = await request('/api/portfolio');
    const pb = await request('/api/portfolio');
    const pja = pa.json as { holdings: Array<unknown>; allocation: unknown; provenance: unknown };
    const pjb = pb.json as typeof pja;
    expect(pja.holdings).toEqual(pjb.holdings);
    expect(pja.allocation).toEqual(pjb.allocation);
    expect(pja.provenance).toEqual(pjb.provenance);

    const ca = await request('/api/cross-sector');
    const cb = await request('/api/cross-sector');
    expect((ca.json as { ranking: unknown }).ranking).toEqual((cb.json as { ranking: unknown }).ranking);
  });

  it('Product responses reject taxonomy-resolved categories while permitting all certified engines', async () => {
    const ex = await request('/api/executive');
    const body = ex.json as { decisions: Array<{ sector: string }>; ranking: Array<{ sector: string }>; opportunity: Array<{ sector: string }> };
    const allSectors = [...body.decisions.map((d) => d.sector), ...body.ranking.map((r) => r.sector), ...body.opportunity.map((o) => o.sector)];
    for (const forbidden of ['IT', 'Chemicals', 'Realty']) {
      expect(allSectors).not.toContain(forbidden);
    }
    const pf = await request('/api/portfolio');
    const pfb = pf.json as { evidenceRefs: Array<{ engineId: string }> };
    const engineIds = pfb.evidenceRefs.map((ref) => ref.engineId);
    for (const forbidden of ['sector.it', 'sector.chemicals', 'sector.realty']) {
      expect(engineIds).not.toContain(forbidden);
    }
    for (const certified of ['sector.telecom', 'sector.auto', 'sector.materials', 'sector.capital-markets']) {
      expect(engineIds).toContain(certified);
    }
    // Regression protection (main-health remediation): engine IDs are the governed
    // taxonomy (D42/baseline), never display-sector interpolations.
    for (const fabricated of ['sector.telecommunications', 'sector.automobile', 'sector.materials & metals', 'sector.capital markets']) {
      expect(engineIds).not.toContain(fabricated);
    }
  });

  it('Product CSIP→DTO preserves certified 13-engine baseline — holdings/ranking traceable', async () => {
    // Holdings weight comes from CSIP sectorExposure which sums from 13 engine outputs; ranking is CSIP ranking.
    const ex = await request('/api/executive');
    const pf = await request('/api/portfolio');
    const cs = await request('/api/cross-sector');
    const exb = ex.json as { portfolio: { holdings: number }; ranking: Array<{ sector: string }> };
    const pfb = pf.json as { portfolio: { holdings: number }; holdings: Array<{ sector: string }> };
    const csb = cs.json as { portfolio: { holdings: number }; ranking: Array<{ sector: string }> };
    // All three surfaces agree: 13 holdings
    expect(exb.portfolio.holdings).toBe(13);
    expect(pfb.portfolio.holdings).toBe(13);
    expect(csb.portfolio.holdings).toBe(13);
    // Holdings sectors equal ranking sectors (same CSIP source)
    expect(new Set(pfb.holdings.map((h) => h.sector))).toEqual(new Set(exb.ranking.map((r) => r.sector)));
    expect(new Set(csb.ranking.map((r) => r.sector))).toEqual(new Set(exb.ranking.map((r) => r.sector)));
  });
});

// Captured from unmodified 37e82b7 before the strict transport-only CSIP projection change.
// Protects every unrelated response and the raw nullable reference projection, not just scores.
// Materials v3 app switch (2026-12-24): Materials & Metals now scores on the v3.0.0 host
// (68.3 Accumulate; live v3 pillars), which moves every aggregate that includes it. The
// Banking company hash below is unchanged; the baseline diff was verified Materials-only.
// Capital Markets v3 app switch (2026-12-24, re-pin): Capital Markets now scores
// on the v3.0.0 host (79.6 Buy vs 84.6 Strong Buy on v1; franchise 82.5 -> 57.5;
// ranking swap Consumer #1 <-> Capital Markets #2, avgConviction 73.4 -> 73), so
// the six hashes below are re-pinned. Banking company hash unchanged
// (f58fc01d...); dump diff touched only Capital Markets + downstream aggregates.
// Healthcare v3 app switch (2026-12-24, re-pin): Healthcare now scores on the
// v3.0.0 host (82.5 Strong Buy vs 75.5 Buy on v1; revenue-quality 40 -> 0 and
// clinical-quality 90 -> 0 as-live-value per the approved CSIP decision; ranking
// Healthcare takes #1, avgQuality 70.4 -> 67.3, avgRisk 73.6 -> 66.7,
// avgConviction 73 -> 73.6), so the six hashes below are re-pinned. Banking
// company hash unchanged (f58fc01d...); dump diff touched only Healthcare +
// downstream aggregates.
// Hospitality v3 app switch (2026-12-24, re-pin): Hospitality now scores on the
// v3.0.0 host (78 Buy vs 79 on v1, cal 3.1.0; demandRevpar 85.5 -> 90,
// profitability 90 -> 84, capitalRisk 79.5 -> 75; avgConviction 73.6 -> 73.5,
// avgRisk 66.7 -> 66.3), so the six hashes below are re-pinned. Banking company
// hash unchanged (f58fc01d...); dump diff touched only Hospitality + downstream
// aggregates.
// Automobile v3 app switch (2026-12-24, re-pin): Automobile now scores on the
// v3.0.0 host (68.8 Accumulate vs 71.6 Buy on v1, cal 3.0.0; growth 71.6 -> 55.8;
// ranking Automobile <-> Telecommunications swap, avgConviction 73.5 -> 73.3), so
// the six hashes below are re-pinned. Banking company hash unchanged
// (f58fc01d...); dump diff touched only Automobile + downstream aggregates.
// PA 032 consumer re-score (2026-12-24, re-pin): main's PA 032 / PA-PH-A-03 §9.1(7)
// ruling (landed via #922) re-admits fcfYield to Consumer v3 through CM-010-fcf-yield
// — capitalEfficiency 0 (NA, D-3) -> 75, composite 82.3 -> 81.6, ranking/CSIP bytes
// shift with it, so the six hashes below are re-pinned for main's new bytes. Banking
// company hash unchanged (f58fc01d...); this PR is assertion-only (no production
// edit) — the dump diff before/after is empty.
// Insurance v3 app switch (2026-12-24, re-pin): Insurance now scores on the v3.0.0
// host (73.2 Buy vs 72.3 on v1; underwriting 72.2 -> 75 through the LIVE governed
// CSIP axis mapping — quality <- underwriting, risk <- solvency; avgQuality
// 70.2 -> 70.4, avgConviction 73.3 -> 73.4), so the six hashes below are
// re-pinned. Banking company hash unchanged (f58fc01d...); dump diff touched only
// Insurance + downstream aggregates.
// Consumer v3 app switch (2026-12-24, re-pin): Consumer now scores on the v3.0.0
// host (82.3 Strong Buy vs 79.5 Buy on v1; capitalEfficiency 60 -> 0 (NA, D-3),
// valuation 30 -> 60, profitability 90 -> 85.5), so the six hashes below are
// re-pinned for those bytes (ranking reshuffles: Consumer -> #1, avgConviction
// 73.1 -> 73.3). Banking company hash unchanged (f58fc01d...); dump diff touched
// only Consumer + downstream aggregates.
// Telecom v3 app switch (2026-12-24, re-pin): Telecom now scores on the v3.0.0
// host (70.3 Watch vs 68.4 Accumulate on v1; leverage-alert cap applied, pillars
// genuine), so the six hashes below are re-pinned for those bytes. Banking company
// hash unchanged (f58fc01d...); dump diff touched only Telecom + downstream
// aggregates (avgConviction 73 -> 73.1, avgRisk 75.3 -> 73.6).
// Utilities v3 app switch (2026-12-24, re-pin): Utilities now scores on the v3.0.0
// host (75.4 Buy vs 74.1 on v1; valuation 30 -> 55, avgConviction 72.9 -> 73), so
// the six hashes below are re-pinned for those bytes. Banking company hash is
// unchanged (f58fc01d...); dump diff touched only Utilities + downstream aggregates.
// Energy v3 app switch (2026-12-24, re-pin): Energy now scores on the v3.0.0 host
// (73.5 Buy vs 66.9 Accumulate on v1; valuation 30 -> 75, capitalEfficiency 75 ->
// 82.5, profitability 79.5 -> 75), so the aggregates genuinely move (ranking reshuf-
// fles Energy 11th -> 7th, avgConviction 72.4 -> 72.9) and the six hashes below are
// re-pinned for those bytes. The Banking company hash is unchanged (f58fc01d…);
// the before/after DTO dump diff touched only Energy + downstream aggregates.
// Industrials v3 app switch (2026-12-24): Industrials now scores on the v3.0.0 host
// (77.2 Buy; live v3 pillars byte-identical to the golden values on the reference input),
// so only the aggregate provenance labels moved — the hashAsCaptured label substitution
// keeps every pinned hash above unchanged. The Banking company hash is unchanged; the
// before/after DTO dump diff touched only Industrials + downstream aggregates.
describe('Stage A strict import closure — unchanged certified reference values', () => {
  const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
  // The baseline was captured under these source labels. Restoring them before hashing keeps the original pins,
  // so the label is the only thing that may differ from the baseline.
  const V1 = 'v1.0.0 sector engine';
  const overBaseline = 'over frozen v1.1 Replay Baseline';
  const hashAsCaptured = (dto: unknown, current: string, captured: string) => {
    const { provenance } = dto as { provenance: { dataSource: string } };
    expect(provenance.dataSource).toBe(`${current} ${overBaseline} reference inputs`);
    return hash({ ...(dto as object), provenance: { ...provenance, dataSource: `certified v2.0 platform (${captured}) ${overBaseline} inputs` } });
  };
  it('preserves complete reference and CSIP bytes against the starting baseline', () => {
    expect(hashAsCaptured(computeCertifiedExecutive(), `${V1}s (not V3-verified — Banking: no v3 engine; Technology: deferred subject mismatch), Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile on v3.0.0 + CSIP`, 'frozen sector engines + CSIP')).toBe('20ccc0b262a7c17975c14a4cde5f469d7b0a22254f4d4f73052e48e1d90f5cb0');
    expect(hashAsCaptured(computeCertifiedPortfolio(), `${V1}s (not V3-verified — Banking: no v3 engine; Technology: deferred subject mismatch), Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile on v3.0.0 + CSIP`, 'frozen sector engines + CSIP')).toBe('b20279f77e5b138f080d50b85c5ca966ddf57e494ee8bf57c0eea73dfa4b70bb');
    expect(hashAsCaptured(computeCertifiedCrossSector(), `${V1}s (not V3-verified — Banking: no v3 engine; Technology: deferred subject mismatch), Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile on v3.0.0 + CSIP cross-sector engine`, 'CSIP cross-sector engine')).toBe('00c39450f270e41e712a55a7ef4769e53722c62e91056750d4bd7493eff05914');
    expect(hashAsCaptured(computeCertifiedDecisionMatrix(), `${V1}s (not V3-verified — Banking: no v3 engine; Technology: deferred subject mismatch), Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile on v3.0.0 + CSIP NormalizedHolding quality/valuation`, 'CSIP NormalizedHolding quality/valuation + certified engine outputs')).toBe('a58d6a69a8723ceee0d89b5a107bbe23037359cd2383369a8bb093c5e0925e00');
    expect(hashAsCaptured(computeCertifiedExecutive(), `${V1}s (not V3-verified), Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile on v3.0.0 + CSIP`, 'frozen sector engines + CSIP')).toBe('4f3218628b278f2bf397d9716fb1bcd832c91dc014db47b8a94e67ec345f0242');
    expect(hashAsCaptured(computeCertifiedPortfolio(), `${V1}s (not V3-verified), Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile on v3.0.0 + CSIP`, 'frozen sector engines + CSIP')).toBe('47b0b45ce4d27862b12e9e912c94cf7b8c5c983f407617c2e44cfe4a7f6734b8');
    expect(hashAsCaptured(computeCertifiedCrossSector(), `${V1}s (not V3-verified), Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile on v3.0.0 + CSIP cross-sector engine`, 'CSIP cross-sector engine')).toBe('faae877107c5cccc5ab3d528e17c84c749ddc44433fe93bef97a2544e48f38ee');
    expect(hashAsCaptured(computeCertifiedDecisionMatrix(), `${V1}s (not V3-verified), Materials & Metals, Industrials, Energy, Utilities, Telecom, Consumer, Insurance, Capital Markets, Healthcare, Hospitality, Automobile on v3.0.0 + CSIP NormalizedHolding quality/valuation`, 'CSIP NormalizedHolding quality/valuation + certified engine outputs')).toBe('b8b4bb93b41ae7dbe8c524c32f28b304de7e665a34b6d30a54577e5a579a6606');
    expect(hashAsCaptured(computeCertifiedCompany('Banking'), `${V1} (not V3-verified)`, 'frozen sector engine')).toBe('f58fc01d8123c65488ee44ed0e7b95843c266faff1aab06b143e544046dec02e');
    const platform = computeCertifiedPlatform();
    expect(hash(platform.engineOutputs)).toBe('127dcd79861b538f09633322bc6865180d1b1f5211c5a9298700fd51eab05f40');
    expect(hash(platform.csip)).toBe('39263057d01666d2fe928b154ab5407f03e9593a75b5e3431e83643e755cf306');
  });
});
