/** @vitest-environment node */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readCloseReferenceSnapshot } from './closeReferenceValuation';
import {
  CLOSE_REFERENCE_SNAPSHOT_PATH_ENV,
  createEquicoreCloseReferenceSnapshotAdapter,
  parseCloseReferenceEnvelope,
  resolveCloseReferenceSnapshotPath,
} from './closeReferenceSnapshotAdapter';

const DIGEST_A = 'a'.repeat(64);
const DIGEST_B = 'b'.repeat(64);
const DIGEST_C = 'c'.repeat(64);
const LISTING_ID = 'SYNTH-LISTING:SYNTH:COMPANY-A:NSE';

const tempDirs: string[] = [];
afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

function bar(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    source: 'EQUICORE_NSE_DAILY', companyId: 'SYNTH:COMPANY-A', securityId: 'ISIN:INE002A01018:EQ',
    listingId: LISTING_ID, exchange: 'NSE', sessionDate: '2026-11-06', closePrice: 100.6,
    currency: 'INR', datasetVersion: 'fixture-close-v1', contentDigest: DIGEST_A,
    retrievedAt: '2026-11-06T10:03:00.000Z', publication: 'FINAL', freshness: 'CURRENT',
    adjustmentBasis: 'RAW_UNADJUSTED', corporateActionCoverage: 'COMPLETE',
    corporateActionVersion: 'fixture-actions-v1', limitations: ['fictional test data'],
    ...overrides,
  };
}

function snapshot(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    source: 'EQUICORE_NSE_DAILY', datasetVersion: 'fixture-close-v1', contentDigest: DIGEST_B,
    capturedAt: '2026-11-06T10:04:00.000Z', coveredFrom: '2026-11-04', coveredThrough: '2026-11-06',
    supportedExchanges: ['NSE'], limitations: ['Synthetic snapshot only; no live provider or owner data.'],
    observations: [bar()],
    ...overrides,
  };
}

function calendar(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    calendarId: 'synthetic-calendar', version: 'fixture-calendar-v1', digest: DIGEST_C,
    source: 'fictional calendar fixture', coveredFrom: '2026-11-04', coveredThrough: '2026-11-08',
    days: [
      { exchange: 'NSE', date: '2026-11-06', status: 'OPEN', closesAt: '2026-11-06T10:00:00.000Z' },
    ],
    ...overrides,
  };
}

function envelope(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { snapshot: snapshot(), calendar: calendar(), ...overrides };
}

async function tempEnvelopePath(content: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'close-ref-adapter-'));
  tempDirs.push(dir);
  const path = join(dir, 'envelope.json');
  await writeFile(path, content, 'utf8');
  return path;
}

describe('completed-close retained snapshot adapter (EQUICORE_NSE_DAILY, default-off)', () => {
  it('resolves the server-owned path from the environment, blank means unconfigured', () => {
    expect(resolveCloseReferenceSnapshotPath({})).toBeNull();
    expect(resolveCloseReferenceSnapshotPath({ [CLOSE_REFERENCE_SNAPSHOT_PATH_ENV]: '   ' })).toBeNull();
    expect(resolveCloseReferenceSnapshotPath({ [CLOSE_REFERENCE_SNAPSHOT_PATH_ENV]: ' /srv/close.json ' })).toBe('/srv/close.json');
  });

  it('is default-off: no path reads as unavailable through both read shapes', async () => {
    const adapter = createEquicoreCloseReferenceSnapshotAdapter(null);
    expect(adapter.source).toBe('EQUICORE_NSE_DAILY');
    expect(adapter.access).toBe('LOCAL_SNAPSHOT_ONLY');
    await expect(adapter.readContext()).resolves.toBeNull();
    await expect(readCloseReferenceSnapshot(adapter)).resolves.toBeNull();
  });

  it('reads as unavailable when the configured file is missing', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'close-ref-adapter-'));
    tempDirs.push(dir);
    const adapter = createEquicoreCloseReferenceSnapshotAdapter(join(dir, 'absent.json'));
    await expect(adapter.readContext()).resolves.toBeNull();
  });

  it('reads as unavailable on malformed JSON', async () => {
    const path = await tempEnvelopePath('{not json');
    await expect(createEquicoreCloseReferenceSnapshotAdapter(path).readContext()).resolves.toBeNull();
  });

  it('returns the validated context from a qualified envelope file', async () => {
    const path = await tempEnvelopePath(JSON.stringify(envelope()));
    const adapter = createEquicoreCloseReferenceSnapshotAdapter(path);
    const context = await adapter.readContext();
    expect(context?.snapshot.source).toBe('EQUICORE_NSE_DAILY');
    expect(context?.snapshot.supportedExchanges).toEqual(['NSE']);
    expect(context?.snapshot.observations).toHaveLength(1);
    expect(context?.calendar?.calendarId).toBe('synthetic-calendar');
    expect((await readCloseReferenceSnapshot(adapter))?.contentDigest).toBe(DIGEST_B);
  });

  it('rejects a non-EquiCore source instead of falling back to it', () => {
    const foreign = envelope({
      snapshot: snapshot({ source: 'SYNTHETIC_FIXTURE_ONLY', observations: [bar({ source: 'SYNTHETIC_FIXTURE_ONLY' })] }),
    });
    expect(parseCloseReferenceEnvelope(foreign)).toBeNull();
  });

  it('rejects a BSE declaration: EquiCore serves NSE only, so BSE rows stay UNSUPPORTED_VENUE', () => {
    expect(parseCloseReferenceEnvelope(envelope({
      snapshot: snapshot({ supportedExchanges: ['NSE', 'BSE'] }),
    }))).toBeNull();
  });

  it('rejects invalid provenance digests and incoherent coverage', () => {
    expect(parseCloseReferenceEnvelope(envelope({ snapshot: snapshot({ contentDigest: 'zz' }) }))).toBeNull();
    expect(parseCloseReferenceEnvelope(envelope({
      snapshot: snapshot({ coveredFrom: '2026-11-07', coveredThrough: '2026-11-06' }),
    }))).toBeNull();
  });

  it('accepts a snapshot with no calendar (projector then withholds on calendar coverage)', () => {
    const context = parseCloseReferenceEnvelope({ snapshot: snapshot() });
    expect(context?.snapshot.source).toBe('EQUICORE_NSE_DAILY');
    expect(context?.calendar).toBeNull();
  });

  it('rejects a structurally invalid calendar rather than partially parsing it', () => {
    expect(parseCloseReferenceEnvelope(envelope({ calendar: calendar({ digest: 'short' }) }))).toBeNull();
  });

  it('rejects structurally defective observations instead of coercing them', () => {
    expect(parseCloseReferenceEnvelope(envelope({
      snapshot: snapshot({ observations: [bar({ closePrice: '100.6' })] }),
    }))).toBeNull();
    expect(parseCloseReferenceEnvelope(envelope({
      snapshot: snapshot({ observations: [bar({ sessionDate: '2026-02-30' })] }),
    }))).toBeNull();
  });
});
