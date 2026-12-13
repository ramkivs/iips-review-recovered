/**
 * W-28 — Load and validate the IPD Dhan registry snapshot (immutable manifest).
 *
 * The IPD-owned artifact is `evidence/dhan-p7/qualification-manifest.json` at the
 * immutable commit `371bf3bd4bb3eba49bbf6ae614d3edaaa04793ed` (pipeline `325266d...`),
 * SHA-256 `69a918f78791114e8fb036ddfd2a2005facdddf785a7496bc28f541fd4964769`.
 * This module verifies the artifact digest and registry shape/counts, and
 * exposes the qualified registry as a `RegistrySnapshot` for `coverageMeasurement.ts`.
 *
 * It does NOT regenerate W-27, does not call vendors, and does not open an IPD DB.
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import type { RegistrySnapshot } from './coverageMeasurement';

export const W28_EXPECTED_MANIFEST_SHA256 = '69a918f78791114e8fb036ddfd2a2005facdddf785a7496bc28f541fd4964769';
export const W28_EXPECTED_MANIFEST_COMMIT = '371bf3bd4bb3eba49bbf6ae614d3edaaa04793ed';
/** GitHub committer timestamp for the immutable artifact commit, used only to disclose snapshot age. */
export const W28_EXPECTED_MANIFEST_COMMITTED_AT = '2026-11-15T15:24:03Z';
export const W28_EXPECTED_PIPELINE_COMMIT = '325266d684f857a377d55b147e7306e02c7a495a';

/** Validate shape and counts only. This is NOT an authenticity check: callers must
 * verify the immutable artifact digest before relying on the returned entries. */
export function validateManifestRegistry(json: unknown): { entries: Set<string>; counts: Record<string, number>; generatedAt: string } {
  if (json === null || typeof json !== 'object' || Array.isArray(json)) throw new Error('Invalid manifest');
  const doc = json as Record<string, unknown>;
  if (doc.pipelineCommit !== W28_EXPECTED_PIPELINE_COMMIT) throw new Error('Manifest pipelineCommit mismatch');
  if (doc.manifestCommit !== undefined && doc.manifestCommit !== W28_EXPECTED_MANIFEST_COMMIT) throw new Error('Manifest manifestCommit mismatch');
  if (!Array.isArray(doc.registryEntries)) throw new Error('Manifest registryEntries missing or invalid');
  const totals = doc.totals as Record<string, unknown> | null | undefined;
  const dispositions = doc.countsByDisposition as Record<string, unknown> | null | undefined;
  const expected = 4680;
  if (!totals || !dispositions || totals.qualified !== expected || totals.registrySize !== expected || dispositions.QUALIFIED !== expected || doc.registryEntries.length !== expected) {
    throw new Error('Manifest qualified counts do not match the pinned artifact');
  }
  if (typeof doc.generatedAtUtc !== 'string' || !Number.isFinite(Date.parse(doc.generatedAtUtc))) throw new Error('Invalid manifest generatedAtUtc');
  const entries = new Set<string>();
  for (const entry of doc.registryEntries) {
    if (typeof entry !== 'string') throw new Error('Invalid registry entry');
    const parts = entry.split('|');
    if (parts.length !== 3 || !parts[0] || !/^(?:NSE_EQ|BSE_EQ)$/.test(parts[1]) || !/^ISIN:[A-Z0-9]{12}:[A-Z0-9]+$/.test(parts[2])) {
      throw new Error('Invalid registry entry');
    }
    if (entries.has(entry)) throw new Error('Duplicate registry entry');
    entries.add(entry);
  }
  return { entries, counts: { qualified: expected }, generatedAt: doc.generatedAtUtc };
}

export interface LoadedRegistrySnapshot extends RegistrySnapshot {
  /** Raw qualified count from manifest */
  readonly qualifiedCount: number;
  /** Manifest counts map */
  readonly counts: Readonly<Record<string, number>>;
  /** When the manifest was generated */
  readonly generatedAt: string | null;
}

export function loadRegistrySnapshotFromFile(path: string): LoadedRegistrySnapshot {
  const bytes = readFileSync(path);
  return loadRegistrySnapshotFromBytes(bytes);
}

export function loadRegistrySnapshotFromBytes(bytes: Buffer | Uint8Array | string): LoadedRegistrySnapshot {
  const rawBytes = typeof bytes === 'string' ? Buffer.from(bytes, 'utf8') : Buffer.from(bytes);
  const sha256 = createHash('sha256').update(rawBytes).digest('hex');
  if (sha256 !== W28_EXPECTED_MANIFEST_SHA256) {
    throw new Error(
      `Manifest SHA-256 mismatch: expected ${W28_EXPECTED_MANIFEST_SHA256}, got ${sha256}. ` +
        `The manifest must be the exact immutable artifact at ${W28_EXPECTED_MANIFEST_COMMIT}.`,
    );
  }
  const json: unknown = JSON.parse(rawBytes.toString('utf8'));
  const { entries: qualifiedRegistry, counts, generatedAt } = validateManifestRegistry(json);

  return {
    manifestCommit: W28_EXPECTED_MANIFEST_COMMIT,
    pipelineCommit: W28_EXPECTED_PIPELINE_COMMIT,
    manifestSha256: sha256,
    qualifiedRegistry,
    registryVersion: `${W28_EXPECTED_MANIFEST_COMMIT.slice(0, 7)}@qualified-${qualifiedRegistry.size}`,
    manifestCommittedAt: W28_EXPECTED_MANIFEST_COMMITTED_AT,
    qualifiedCount: qualifiedRegistry.size,
    counts,
    generatedAt,
  };
}

/** Build a synthetic registry snapshot for tests (no file). */
export function syntheticRegistrySnapshot(overrides: Partial<LoadedRegistrySnapshot> = {}): LoadedRegistrySnapshot {
  const qualified = new Set<string>(['C-RL|NSE_EQ|ISIN:INE002A01018:EQ']);
  return {
    manifestCommit: W28_EXPECTED_MANIFEST_COMMIT,
    pipelineCommit: W28_EXPECTED_PIPELINE_COMMIT,
    manifestSha256: W28_EXPECTED_MANIFEST_SHA256,
    qualifiedRegistry: qualified,
    qualifiedCount: qualified.size,
    counts: { qualified: qualified.size },
    generatedAt: null,
    registryVersion: 'synthetic@1',
    manifestCommittedAt: W28_EXPECTED_MANIFEST_COMMITTED_AT,
    ...overrides,
  };
}
