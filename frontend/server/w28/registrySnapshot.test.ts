import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { measureCoverage } from './coverageMeasurement';
import {
  loadRegistrySnapshotFromBytes,
  loadRegistrySnapshotFromFile,
  validateManifestRegistry,
  W28_EXPECTED_PIPELINE_COMMIT,
} from './registrySnapshot';
import type { G2HoldingView } from '../user-portfolio/userPortfolioContract';

function syntheticDocument() {
  return {
    pipelineCommit: W28_EXPECTED_PIPELINE_COMMIT,
    generatedAtUtc: '2026-11-15T15:13:23.620Z',
    totals: { qualified: 4680, registrySize: 4680 },
    countsByDisposition: { QUALIFIED: 4680 },
    registryEntries: Array.from({ length: 4680 }, (_, i) => `C${i}|NSE_EQ|ISIN:INE000000000:EQ`),
  };
}

describe('W-28 manifest registry validation', () => {
  it('loads the documented registryEntries shape and exact count', () => {
    expect(validateManifestRegistry(syntheticDocument()).entries.size).toBe(4680);
  });
  it('rejects missing or wrong registry field instead of silently loading zero', () => {
    const { registryEntries, ...doc } = syntheticDocument();
    expect(() => validateManifestRegistry({ ...doc, registry: registryEntries })).toThrow();
  });
  it('rejects changed pipeline, mismatched counts, duplicate keys and malformed entries', () => {
    const doc = syntheticDocument();
    expect(() => validateManifestRegistry({ ...doc, pipelineCommit: 'wrong' })).toThrow();
    expect(() => validateManifestRegistry({ ...doc, totals: { ...doc.totals, qualified: 0 } })).toThrow();
    expect(() => validateManifestRegistry({ ...doc, countsByDisposition: { QUALIFIED: 0 } })).toThrow();
    const duplicate = [...doc.registryEntries]; duplicate[0] = duplicate[1];
    expect(() => validateManifestRegistry({ ...doc, registryEntries: duplicate })).toThrow();
    for (const entry of ['|NSE_EQ|ISIN:INE000000000:EQ', 'C|NSE_EQ_BAD|ISIN:INE000000000:EQ', 'C|BSE_EQ|WRONG', 'C|NSE_EQ|ISIN:INE000000000:EQ|extra']) {
      expect(() => validateManifestRegistry({ ...doc, registryEntries: [entry, ...doc.registryEntries.slice(1)] })).toThrow();
    }
  });
  it('never accepts a synthetic document as the pinned artifact', () => {
    expect(() => loadRegistrySnapshotFromBytes(JSON.stringify(syntheticDocument()))).toThrow(/SHA-256 mismatch/);
  });
});

// W28_MANIFEST_PATH must point to the exact public, pinned IPD artifact. No holdings involved.
const manifestPath = process.env.W28_MANIFEST_PATH;
describe.skipIf(!manifestPath)('pinned public IPD manifest integration', () => {
  it('verifies the actual artifact and measures an exact synthetic holding correctly', () => {
    const bytes = readFileSync(manifestPath!);
    const registry = loadRegistrySnapshotFromFile(manifestPath!);
    const raw = JSON.parse(bytes.toString('utf8')) as { registryEntries: string[] };
    expect(registry.qualifiedCount).toBe(4680);
    expect(registry.qualifiedRegistry).toEqual(new Set(raw.registryEntries));
    expect(registry.generatedAt).toBe('2026-11-15T15:13:23.620Z');
    const entry = raw.registryEntries.find(e => e.includes('|NSE_EQ|'))!;
    const [companyId, , securityId] = entry.split('|');
    const [, isin, series] = securityId.split(':');
    const holding = { companyId, isin, exchange: 'NSE', active: true, identityStatus: 'RESOLVED', resolutionDisposition: 'CANONICAL_P04', securityIdentity: { securityId, isin, series, isinAuthority: 'NON_AUTHORITATIVE' } } as G2HoldingView;
    const result = measureCoverage([holding], new Map(), registry).results[0];
    expect(result.result).toBe('RESOLVED');
    expect(result.reason).toBe('EXACT_QUALIFIED_MATCH');
    expect(() => loadRegistrySnapshotFromBytes(Buffer.concat([bytes, Buffer.from(' ') ]))).toThrow(/SHA-256 mismatch/);
  });
});
