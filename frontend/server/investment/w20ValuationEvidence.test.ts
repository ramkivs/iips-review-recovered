import { describe, expect, it } from 'vitest';
import type { PositionValuationInput } from './positionValuation';
import { measureW20WithEvidence } from './w20ValuationEvidence';
import type { CurrentListingEvidenceLoad } from './currentListingEvidence';
import type { ValuationReaders } from './portfolioValuationReaders';

const NOW = '2026-12-17T04:15:00.000Z';
const ISIN = 'INE415A01038'; // synthetic test; not an assertion about a real listing
const stored: PositionValuationInput = { rowId: 'synthetic', companyId: 'SYNTHETIC', securityId: `ISIN:${ISIN}:EQ`, exchangeSegment: 'NSE_EQ', quantity: 2, storedCurrentPrice: 1, storedMarketValue: 2, storedWeightPercentage: 1, active: true };
const capture = { portfolioId: 'SYNTHETIC', revision: 1, provenanceDigest: 'a'.repeat(64), capturedAt: NOW };
const entry = { isin: ISIN, exchange: 'NSE' as const, series: 'BE', effectiveFrom: '2026-01-01', effectiveTo: null, evidenceRef: 'synthetic', evidenceDigest: 'a'.repeat(64) };
const usable = (): Extract<CurrentListingEvidenceLoad, { state: 'USABLE' }> => ({ state: 'USABLE', path: '/synthetic', digest: 'b'.repeat(64), retrievedAt: '2026-12-16T00:00:00.000Z', validUntil: '2026-12-18T00:00:00.000Z', asOfDate: '2026-12-17', entries: [entry] });
function fake(afterQuote?: () => void) {
  const scopes: string[] = [];
  let freshness = 0;
  const readers: ValuationReaders = {
    readId: 'synthetic', beginRead: () => {}, entriesByIdentity: () => new Map(),
    readers: {
      now: () => new Date(NOW),
      readQuote: async scope => {
        scopes.push(`${scope.exchangeSegment}|${scope.securityId}`); afterQuote?.();
        return { ok: true, view: { freshness: 'SNAPSHOT', qualityState: 'GOOD', asOf: NOW, receivedAt: NOW, evaluatedAt: NOW,
          quote: { companyId: 'SYNTHETIC', symbol: 'SYNTHETIC', exchange: 'NSE', currency: 'INR', ltp: 10, open: 10, high: 10, low: 10, previousClose: 10, volume: 0, change: 0, pctChange: 0, bid: null, ask: null },
          securityId: scope.securityId, provenance: { sourceClassification: 'EXCHANGE', dataVersion: 'v1', lineageHash: 'abc', vendorTier: 'T1' }, providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED', freshnessStatus: null, freshnessStatusFailure: null } } as never;
      },
      readFreshness: async () => { freshness++; return { ok: true, status: { domain: 'D01_QUOTES', cacheState: 'HIT', asOf: NOW, timestampEvidence: 'PROVIDER', receivedAt: NOW, evaluatedAt: NOW, observationEvaluatedAt: null, thresholdSeconds: 900, ageSeconds: 0, verdict: 'GOOD', staleConcessionActive: false, suppressExecution: false, eligibleForUse: true, lastRefresh: { outcome: 'SUCCESS', lastFailure: null } } as never }; },
    },
    diagnostics: () => ({ calls: scopes.map(s => { const [exchangeSegment, securityId] = s.split('|'); return { companyId: 'SYNTHETIC', exchangeSegment: exchangeSegment as 'NSE_EQ'|'BSE_EQ', securityId: securityId!, quoteOutcome: 'CURRENT' as const, failureCode: null, dispatched: true, notAttempted: false, freshnessRead: freshness > 0 }; }), quoteDispatches: scopes.length, transportConfigured: true, transportFailureCode: null, rateLimited: false }),
  };
  return { readers, scopes, freshness: () => freshness };
}
async function run(positions: readonly PositionValuationInput[], evidence: CurrentListingEvidenceLoad, now = () => new Date(NOW), afterQuote?: () => void) {
  const base = fake(afterQuote);
  const prepared = await measureW20WithEvidence({ capture, stored: positions, evidence, decidedAt: NOW, baseReaders: base.readers, now });
  if (!prepared.measured.ok) throw new Error(prepared.measured.code);
  return { ...prepared, base, report: prepared.measured.report, disclosure: prepared.policy.disclosure(prepared.readers.diagnostics()) };
}
describe('W20 shared current-listing policy, offline', () => {
  it('uses evidenced BE, values only a GOOD observation, and never mutates the holding', async () => {
    const r = await run([stored], usable());
    expect(stored.securityId).toBe(`ISIN:${ISIN}:EQ`);
    expect(r.base.scopes).toEqual([`NSE_EQ|ISIN:${ISIN}:BE`]);
    expect(r.report.positions[0]).toMatchObject({ status: 'VALUED', securityId: `ISIN:${ISIN}:BE` });
    expect(r.disclosure.rows[0]).toMatchObject({ decision: 'TRANSITIONED', reason: 'CURRENT_SERIES_DIFFERS' });
  });
  it('does not infer a BE mapping on a different venue', async () => {
    const r = await run([{ ...stored, exchangeSegment: 'BSE_EQ' }], usable());
    expect(r.base.scopes).toEqual([`BSE_EQ|ISIN:${ISIN}:EQ`]);
  });
  it('withholds ambiguous evidence without a quote or freshness call', async () => {
    const e = usable(); const r = await run([stored], { ...e, entries: [entry, { ...entry, series: 'EQ' }] });
    expect(r.base.scopes).toEqual([]); expect(r.base.freshness()).toBe(0);
    expect(r.report.positions[0]).toMatchObject({ status: 'OBSERVATION_UNREADABLE', readError: { code: 'EVIDENCE_AMBIGUOUS' } });
    expect(r.disclosure.rows[0]).toMatchObject({ decision: 'WITHHELD' });
  });
  it('withholds stale evidence without any call', async () => {
    const r = await run([stored], { ...usable(), state: 'STALE', issues: [{ code: 'EVIDENCE_STALE', subject: 'FILE', detail: 'synthetic' }] });
    expect(r.base.scopes).toEqual([]); expect(r.report.positions[0]).toMatchObject({ readError: { code: 'EVIDENCE_STALE' } });
  });
  it('refuses expired evidence at dispatch and discloses the withholding', async () => {
    const r = await run([stored], usable(), () => new Date('2026-12-19T00:00:00.000Z'));
    expect(r.base.scopes).toEqual([]); expect(r.report.positions[0]).toMatchObject({ readError: { code: 'EVIDENCE_EXPIRED' } });
    expect(r.disclosure.rows[0]).toMatchObject({ decision: 'WITHHELD', planned: { decision: 'TRANSITIONED' } });
  });
  it('discards a quote if evidence expires while it is being read', async () => {
    let now = NOW;
    const r = await run([stored], usable(), () => new Date(now), () => { now = '2026-12-19T00:00:00.000Z'; });
    expect(r.base.scopes).toHaveLength(1); expect(r.base.freshness()).toBe(0);
    expect(r.report.positions[0]).toMatchObject({ status: 'OBSERVATION_UNREADABLE', readError: { code: 'EVIDENCE_EXPIRED' } });
    expect(r.disclosure.rows[0]).toMatchObject({ decision: 'WITHHELD', planned: { decision: 'TRANSITIONED' } });
  });
});

describe('W20 CLI evidence preflight', () => {
  it('rejects a missing explicit data root before touching market data', async () => {
    const { spawnSync } = await import('node:child_process');
    const { resolve } = await import('node:path');
    const root = resolve(__dirname, '../..');
    const env = { ...process.env }; delete env.IIPS_DATA_DIR;
    const p = spawnSync(process.execPath, [resolve(root, 'node_modules/tsx/dist/cli.mjs'), 'server/investment/cli/w20-gate.ts', 'run', '--out', 'unused'], { cwd: root, env, encoding: 'utf8' });
    expect(p.status).toBe(2);
    expect(p.stderr).toContain('requires IIPS_DATA_DIR');
    expect(p.stderr).toContain('No market data requested');
  });
  it('rejects an absent evidence file before touching market data', async () => {
    const { spawnSync } = await import('node:child_process');
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { join, resolve } = await import('node:path');
    const { tmpdir } = await import('node:os');
    const dir = mkdtempSync(join(tmpdir(), 'w20-evidence-test-'));
    try {
      const root = resolve(__dirname, '../..');
      const p = spawnSync(process.execPath, [resolve(root, 'node_modules/tsx/dist/cli.mjs'), 'server/investment/cli/w20-gate.ts', 'run', '--out', 'unused'], { cwd: root, env: { ...process.env, IIPS_DATA_DIR: dir }, encoding: 'utf8' });
      expect(p.status).toBe(2); expect(p.stderr).toContain('evidence is ABSENT'); expect(p.stderr).toContain('no market data requested');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
