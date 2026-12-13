import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { buildExactCaptureDocument, captureOwnerBoundPortfolio, type CaptureTransport } from '../user-portfolio/capture/ownerBoundPortfolioCapture';
import { syntheticRegistrySnapshot } from './registrySnapshot';
import { replaySavedCapture, verifyCaptureSummary } from './replaySavedCapture';

const ID = 'SENTINEL-PRIVATE-PORTFOLIO';
const NAME = 'SENTINEL-PRIVATE-NAME';
const COMPANY = 'C-RL';
const ISIN = 'INE002A01018';
const DIGEST = 'a'.repeat(64);
const BROKER = 'SENTINEL-PRIVATE-BROKER';
const ops = ['portfolio.list', 'portfolio.get', 'portfolio.revisions', 'portfolio.get'];

async function syntheticCapture(holdingOverrides: Record<string, unknown> = {}): Promise<Record<string, any>> {
  const holding = { symbol: 'SENTINEL-PRIVATE-SYMBOL', companyId: COMPANY, isin: ISIN, exchange: 'NSE', quantity: 10,
    averageBuyPrice: 100, currentPrice: 110, marketValue: 1100, weightPercentage: 100, active: true,
    sourceBroker: BROKER, lineageDigest: DIGEST, identityStatus: 'RESOLVED', resolutionDisposition: 'CANONICAL_P04',
    securityIdentity: { securityId: `ISIN:${ISIN}:EQ`, isin: ISIN, series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE' }, ...holdingOverrides };
  const summary = { portfolioId: ID, portfolioName: NAME, revision: 5, holdingsCount: 1, totalMarketValue: 1100,
    lastUpdated: '2026-11-01T03:04:05.000Z', weightSumPercentage: 100, provenanceDigest: DIGEST, isSaved: true };
  const detail = { ...summary, holdings: [holding], contributions: [] };
  const revision = { revision: 5, operation: 'MERGE', committedAt: '2026-11-01T03:04:04.000Z', totalMarketValue: 1100, provenanceDigest: DIGEST, holdingsCount: 1 };
  const data = [[summary], detail, [revision], detail]; let n = 0;
  const transport: CaptureTransport = async (op) => {
    if (op !== ops[n]) throw new Error('test sequence');
    return { kind: 'SUCCESS', frame: { v: 1, ok: true, op, result: structuredClone(data[n++]) }, bytesReceived: 1 };
  };
  const result = await captureOwnerBoundPortfolio({ env: { IIPS_G2_IPC_ENDPOINT: '/fake', IIPS_G3_IPC_BINDING_PROVISIONED: 'true' }, platform: 'linux', transport, maxAttempts: 1 });
  expect(result.outcome).toBe('CONSISTENT_CAPTURE');
  return JSON.parse(JSON.stringify(buildExactCaptureDocument(result, {})));
}

function companion(doc: Record<string, any>, bytes: Buffer) {
  return { schema: 'iips.w11-dep1.owner-bound-portfolio-capture.summary/v1', outcome: 'CONSISTENT_CAPTURE', captureId: doc.captureId,
    exactCapture: { written: true, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') },
    portfolio: { revision: doc.irrMirror.firstView.revision, holdingsArrayLength: doc.irrMirror.firstView.holdings.length,
      holdingsCountReported: doc.irrMirror.firstView.totalHoldingsCount }, consistency: { consistent: true }, consumerObservation: doc.consumerObservation };
}

describe('saved capture offline replay', () => {
  it('checks bytes and companion summary, without claiming authenticity', async () => {
    const doc = await syntheticCapture(); const bytes = Buffer.from(JSON.stringify(doc)); const summary = companion(doc, bytes);
    expect(() => verifyCaptureSummary(bytes, doc, summary)).not.toThrow();
    expect(() => verifyCaptureSummary(Buffer.concat([bytes, Buffer.from(' ')]), doc, summary)).toThrow();
    expect(() => verifyCaptureSummary(bytes, doc, { ...summary, captureId: 'wrong' })).toThrow();
    expect(() => verifyCaptureSummary(bytes, doc, { ...summary, portfolio: { ...summary.portfolio, revision: 8 } })).toThrow();
    expect(() => verifyCaptureSummary(bytes, doc, { ...summary, exactCapture: { ...summary.exactCapture, sha256: 'wrong' } })).toThrow();
  });
  it('replays one consistent capture and outputs only owner-local aggregates', async () => {
    const doc = await syntheticCapture();
    const result = await replaySavedCapture(doc, syntheticRegistrySnapshot());
    expect(result.summary.totalHoldings).toBe(1);
    expect(result.summary.holdingsWithQualifiedMappings).toBe(1);
    expect(result.summary.unresolvedHoldings).toBe(0);
    expect(result.revision).toBe(5);
    expect(result.captureOriginAuthenticated).toBe(false);
    expect(result.runtimeRegistryEquivalenceEstablished).toBe(false);
    const out = JSON.stringify(result);
    for (const secret of [ID, NAME, COMPANY, ISIN, DIGEST, BROKER, 'SENTINEL-PRIVATE-SYMBOL']) expect(out).not.toContain(secret);
  });
  it('leaves missing persisted exchange unresolved; never derives it', async () => {
    const doc = await syntheticCapture({ exchange: undefined });
    const result = await replaySavedCapture(doc, syntheticRegistrySnapshot());
    expect(result.summary.holdingsWithQualifiedMappings).toBe(0);
    expect(result.summary.unresolvedReasons.UNSUPPORTED_EXCHANGE).toBe(1);
  });
  it('rejects malformed schema, mismatched saved mirror, inconsistent second read and wrong history', async () => {
    const original = await syntheticCapture();
    for (const modify of [
      (x: any) => { x.schema = 'wrong'; },
      (x: any) => { x.outcome = 'INCONSISTENT_READ'; },
      (x: any) => { x.reads[1].responseProtocolVersion = 2; },
      (x: any) => { x.reads[2].operation = 'portfolio.get'; },
      (x: any) => { x.reads[3].wireResult.revision = 6; },
      (x: any) => { x.reads[2].wireResult[0].holdingsCount = 99; },
      (x: any) => { x.irrMirror.firstView.holdings[0].exchange = 'BSE'; },
      (x: any) => { x.selection.portfolioId = 'some-other-portfolio'; },
      (x: any) => { x.consistency.consistent = false; },
    ]) {
      const mutated = structuredClone(original); modify(mutated);
      await expect(replaySavedCapture(mutated, syntheticRegistrySnapshot())).rejects.toThrow();
    }
  });
  it('counts inactive rows separately and does not silently drop them', async () => {
    const result = await replaySavedCapture(await syntheticCapture({ active: false }), syntheticRegistrySnapshot());
    expect(result.summary.totalHoldings).toBe(1);
    expect(result.summary.inactiveHoldings).toBe(1);
  });
});

const manifestPath = process.env.W28_MANIFEST_PATH;
describe.skipIf(!manifestPath)('offline CLI with pinned public manifest and synthetic capture', () => {
  it('prints aggregate-only counts, refuses bad inputs, and creates no files', async () => {
    const root = mkdtempSync(join(tmpdir(), 'w28-synthetic-'));
    try {
      const manifest = JSON.parse(readFileSync(manifestPath!, 'utf8')) as { registryEntries: string[] };
      const [companyId, , securityId] = manifest.registryEntries.find(x => x.includes('|NSE_EQ|'))!.split('|');
      const [, isin, series] = securityId.split(':');
      const doc = await syntheticCapture({ companyId, isin, exchange: 'NSE', securityIdentity: { securityId, isin, series, isinAuthority: 'NON_AUTHORITATIVE' } });
      const path = join(root, 'SENTINEL-PRIVATE-CAPTURE.json');
      const bytes = Buffer.from(JSON.stringify(doc));
      writeFileSync(path, bytes);
      const summaryPath = join(root, 'SENTINEL-PRIVATE-SUMMARY.json');
      writeFileSync(summaryPath, JSON.stringify(companion(doc, bytes)));
      const cli = resolve(process.cwd(), 'server/w28/replaySavedCaptureCli.ts');
      const run = (capturePath: string, manifestFile: string) => spawnSync(process.execPath, ['--import', 'tsx', cli, '--capture', capturePath, '--summary', summaryPath, '--manifest', manifestFile], { cwd: process.cwd(), encoding: 'utf8', timeout: 30000 });
      const ok = run(path, manifestPath!);
      expect(ok.status).toBe(0);
      const report = JSON.parse(ok.stdout);
      expect(report.summary.holdingsWithQualifiedMappings).toBe(1);
      expect(report.summary.totalHoldings).toBe(1);
      for (const secret of [ID, NAME, companyId, isin, DIGEST, BROKER, path]) expect(ok.stdout + ok.stderr).not.toContain(secret);
      const fail = run(path, join(root, 'SENTINEL-PRIVATE-NONEXISTENT'));
      expect(fail.status).toBe(2);
      expect(fail.stderr).not.toContain('SENTINEL');
      expect(fail.stdout).toBe('');
      // Even JSON-preserving whitespace changes fail the recorded byte-hash check.
      writeFileSync(path, Buffer.concat([bytes, Buffer.from(' ')]));
      const tampered = run(path, manifestPath!);
      expect(tampered.status).toBe(2);
      expect(tampered.stdout).toBe('');
      expect(tampered.stderr).not.toContain('SENTINEL');
      const { readdirSync } = await import('node:fs');
      expect(readdirSync(root)).toEqual(['SENTINEL-PRIVATE-CAPTURE.json', 'SENTINEL-PRIVATE-SUMMARY.json']);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});
