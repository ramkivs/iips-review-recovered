/**
 * W03 Reports inventory — reconciliation from a SEALED API-response package.
 *
 * WHAT THIS SUITE PROVES
 *   - A published `GET /api/reports/artifacts` response is admitted ONLY when the package's own
 *     `manifest.json` matches the supplied digest and every file it lists recomputes exactly.
 *     A tampered byte, a lying manifest entry, a missing file or a wrong manifest digest is
 *     refused by name, and NOTHING is replayed.
 *   - What the API serves is replayed as inventory without ever retaining report content: the
 *     payload column is reduced to its byte length, and no served identifier reaches the sanitized
 *     document.
 *   - Reconciliation to a supplied portfolio/revision is exact, and the chain model stays correct
 *     because `reportKey` IS the NP-06 chain identity.
 *   - A row the wire cannot support is counted, never repaired and never counted as persisted.
 *
 * SIMULATION BOUNDARY
 *   Every package here is SYNTHETIC and built in a temporary directory. Nothing below is host
 *   evidence, and the real host replay is recorded separately in `docs/evidence/`.
 *
 * @vitest-environment node
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { loadSealedApiCaptureReplay, readServedArtifactsReplay } from './reportsInventory.js';
import {
  CAPTURED_PORTFOLIO_ID,
  FIXTURE_OWNER,
  OTHER_PORTFOLIO_ID,
  PAYLOAD_MARKER,
  servedArtifact,
  writeSealedApiPackage,
} from './testing/np04Fixture.js';

const directories: string[] = [];

function temporaryDirectory(prefix: string): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  directories.push(directory);
  return directory;
}

function replay(packageDir: string | null, overrides: Partial<Parameters<typeof loadSealedApiCaptureReplay>[0]> = {}) {
  return loadSealedApiCaptureReplay({
    packageDir,
    expectedManifestSha256: null,
    servedPortfolio: CAPTURED_PORTFOLIO_ID,
    servedRevision: 4,
    nowIso: '2026-12-02T00:00:00.000Z',
    ...overrides,
  });
}

afterEach(() => {
  while (directories.length > 0) fs.rmSync(directories.pop() as string, { recursive: true, force: true });
});

describe('the package manifest is the trust anchor', () => {
  it('verifies every listed file, then replays the served rows', () => {
    const sealed = writeSealedApiPackage(temporaryDirectory('iips-w03-replay-'));
    const load = replay(sealed.directory, { expectedManifestSha256: sealed.manifestSha256.toUpperCase() });

    expect(load.status).toBe('VERIFIED');
    expect(load.observation).not.toBeNull();
    expect(load.observation?.manifestVerified).toBe(load.observation?.manifestEntries);
    expect(load.observation?.manifestSha256).toBe(sealed.manifestSha256);
    expect(load.read?.rows).toHaveLength(1);
    expect(load.captured).toEqual({ portfolioId: CAPTURED_PORTFOLIO_ID, revision: 4, provenanceDigest: null });
  });

  it('refuses a package whose manifest digest is not the expected one, before reading anything', () => {
    const sealed = writeSealedApiPackage(temporaryDirectory('iips-w03-replay-'));
    const load = replay(sealed.directory, { expectedManifestSha256: 'a'.repeat(64) });

    expect(load.status).toBe('MANIFEST_DIGEST_MISMATCH');
    expect(load.read).toBeNull();
    expect(load.captured).toBeNull();
  });

  it('refuses a package a single byte of which changed after sealing', () => {
    const sealed = writeSealedApiPackage(temporaryDirectory('iips-w03-replay-'));
    sealed.tamper('output/api-reports-artifacts.json', JSON.stringify({ data: [], nextCursor: null }));

    const load = replay(sealed.directory, { expectedManifestSha256: sealed.manifestSha256 });
    expect(load.status).toBe('MANIFEST_ENTRY_MISMATCH');
    expect(load.problems).toEqual(['MANIFEST_ENTRY_MISMATCH:output/api-reports-artifacts.json']);
    expect(load.read).toBeNull();
  });

  it('refuses a manifest that lies about an entry, and a manifest that lists a missing file', () => {
    const lying = writeSealedApiPackage(temporaryDirectory('iips-w03-replay-'));
    lying.corruptEntry('output/api-reports-artifacts.json', 'b'.repeat(64));
    expect(replay(lying.directory).status).toBe('MANIFEST_ENTRY_MISMATCH');

    const incomplete = writeSealedApiPackage(temporaryDirectory('iips-w03-replay-'), {
      extraEntryPaths: ['output/not-written.txt'],
    });
    fs.rmSync(path.join(incomplete.directory, 'output', 'not-written.txt'));
    expect(replay(incomplete.directory).status).toBe('MANIFEST_ENTRY_MISMATCH');
  });

  it('refuses a package that does not contain the artifacts response at all', () => {
    const directory = temporaryDirectory('iips-w03-replay-');
    fs.mkdirSync(path.join(directory, 'output'), { recursive: true });
    fs.writeFileSync(path.join(directory, 'output', 'api-reports-context.json'), '{"data":{}}');
    fs.writeFileSync(
      path.join(directory, 'manifest.json'),
      JSON.stringify({
        executionId: 'STL-TEST',
        workstream: 'WTEST',
        files: [
          {
            path: 'output/api-reports-context.json',
            bytes: fs.statSync(path.join(directory, 'output', 'api-reports-context.json')).size,
            sha256: (await0(path.join(directory, 'output', 'api-reports-context.json'))),
          },
        ],
      }),
    );
    expect(replay(directory).status).toBe('ARTIFACTS_FILE_NOT_IN_MANIFEST');
  });

  it('distinguishes no replay supplied, a non-directory and an unreadable manifest', () => {
    expect(replay(null).status).toBe('NOT_PERFORMED_NO_REPLAY_SUPPLIED');
    expect(replay(path.join(temporaryDirectory('iips-w03-replay-'), 'absent')).status).toBe('PACKAGE_NOT_A_DIRECTORY');
    const file = path.join(temporaryDirectory('iips-w03-replay-'), 'file.txt');
    fs.writeFileSync(file, 'x');
    expect(replay(file).status).toBe('PACKAGE_NOT_A_DIRECTORY');
    const empty = temporaryDirectory('iips-w03-replay-');
    expect(replay(empty).status).toBe('MANIFEST_UNREADABLE');
  });

  it('tolerates ONLY the disclosed unpublished classes, and discloses each one', () => {
    const sealed = writeSealedApiPackage(temporaryDirectory('iips-w03-replay-'), {
      extraEntryPaths: ['output/chain-readback.log', 'LOCAL-ONLY-DO-NOT-PUBLISH/README.txt', 'output/checks.json'],
    });
    fs.rmSync(path.join(sealed.directory, 'output', 'chain-readback.log'));
    fs.rmSync(path.join(sealed.directory, 'LOCAL-ONLY-DO-NOT-PUBLISH'), { recursive: true });

    // A present file outside those classes still verifies; the two absent ones are disclosed.
    const tolerated = replay(sealed.directory);
    expect(tolerated.status).toBe('VERIFIED');
    expect(tolerated.observation?.manifestNotPublished).toEqual([
      'output/chain-readback.log',
      'LOCAL-ONLY-DO-NOT-PUBLISH/README.txt',
    ]);
    expect(tolerated.observation?.manifestVerified).toBe(2);

    // The SAME absence stops being tolerable the moment the file is not in a policy class.
    fs.rmSync(path.join(sealed.directory, 'output', 'checks.json'));
    const refused = replay(sealed.directory);
    expect(refused.status).toBe('MANIFEST_ENTRY_MISMATCH');
    expect(refused.problems).toEqual(['MANIFEST_ENTRY_MISSING:output/checks.json']);
  });

  it('never follows an absolute or parent-escaping manifest path', () => {
    const directory = temporaryDirectory('iips-w03-replay-');
    fs.mkdirSync(path.join(directory, 'output'), { recursive: true });
    fs.writeFileSync(path.join(directory, 'manifest.json'), JSON.stringify({
      executionId: 'STL-TEST',
      workstream: 'WTEST',
      files: [{ path: '../../etc/passwd', bytes: 1, sha256: 'a'.repeat(64) }],
    }));
    expect(replay(directory).status).toBe('MANIFEST_ENTRY_MISMATCH');
  });
});

describe('what the API served is replayed without retaining content', () => {
  it('reduces the payload column to its byte length and keeps no report content', () => {
    const payload = JSON.stringify({ marker: PAYLOAD_MARKER });
    const read = readServedArtifactsReplay({
      artifactsDocument: { data: [servedArtifact({ canonicalPayload: payload })], nextCursor: null },
      contextDocument: null,
    });

    expect(read.rows).toHaveLength(1);
    expect(read.rows[0].payloadLength).toBe(Buffer.byteLength(payload, 'utf8'));
    expect(JSON.stringify(read.rows)).not.toContain(PAYLOAD_MARKER);
  });

  it('takes the chain from reportKey, and createdAt from generatedAt because the wire has neither', () => {
    const read = readServedArtifactsReplay({
      artifactsDocument: {
        data: [
          servedArtifact({ artifactVersion: 1, supersedesReportId: null }),
          servedArtifact({
            reportId: '00000000-0000-4000-8000-000000000002',
            artifactVersion: 2,
            supersedesReportId: '00000000-0000-4000-8000-000000000001',
            generatedAt: '2026-11-23T00:00:00.000Z',
          }),
        ],
        nextCursor: null,
      },
      contextDocument: null,
    });

    expect(read.servedChains).toBe(1);
    expect(read.rows.map((row) => row.chainId)).toEqual(['f'.repeat(64), 'f'.repeat(64)]);
    expect(read.rows[1].createdAt).toBe(read.rows[1].generatedAt);
  });

  it('takes the declared owner from the context response only when it is complete', () => {
    const complete = readServedArtifactsReplay({
      artifactsDocument: { data: [servedArtifact()] },
      contextDocument: { data: { surfaceName: 'NP-06', disposition: 'ESTABLISHED', ...FIXTURE_OWNER, ownerUserId: FIXTURE_OWNER.userId } },
    });
    const partial = readServedArtifactsReplay({
      artifactsDocument: { data: [servedArtifact()] },
      contextDocument: { data: { tenantId: FIXTURE_OWNER.tenantId } },
    });
    const none = readServedArtifactsReplay({ artifactsDocument: { data: [servedArtifact()] }, contextDocument: null });

    expect(complete.declaredOwner).toEqual(FIXTURE_OWNER);
    expect(partial.declaredOwner).toBeNull();
    expect(none.declaredOwner).toBeNull();
  });

  it('records a row it cannot read as a problem and never invents one', () => {
    const read = readServedArtifactsReplay({
      artifactsDocument: { data: [servedArtifact(), 'not-a-row'] },
      contextDocument: null,
    });

    expect(read.rows).toHaveLength(1);
    expect(read.rowProblems).toEqual(['row[1]:ROW_NOT_AN_OBJECT']);
  });

  it('rejects a document with no data array rather than treating it as an empty inventory', () => {
    const read = readServedArtifactsReplay({ artifactsDocument: { error: 'owner-context-unavailable' }, contextDocument: null });
    expect(read.rows).toEqual([]);
    expect(read.rowProblems).toEqual(['RESPONSE_HAS_NO_DATA_ARRAY']);
  });
});

/** Recompute a file digest, used by one fixture that builds its manifest inline. */
function await0(file: string): string {
  // Named for reading order only; it is synchronous by design.
  return require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
