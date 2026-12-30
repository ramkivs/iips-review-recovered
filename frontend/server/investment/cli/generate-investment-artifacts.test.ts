/**
 * IID-3 — operator CLI tests.
 *
 * The CLI is the ONLY way an investment artifact is created or versioned. These tests drive it end to end
 * against a real store in a temporary directory:
 *
 *   create → re-run (UNCHANGED) → changed input (version 2) → both versions readable
 *
 * The fail-closed paths matter as much as the happy path: no owner context, no boundary, no dataset and no
 * identity sources must each stop the run with a machine-readable reason and leave the store untouched.
 *
 * @vitest-environment node
 */
import { afterAll, describe, expect, it } from 'vitest';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { runCli, writeSummary, type CliSummary } from './generate-investment-artifacts';
import { openDatabase, GovernedArtifactStore } from 'iips-np04-governed-persistence/persistence';
import { loadAuthoritativeNp04Persistence } from '../../reports/persistence-port';
import { createInvestmentArtifactService } from '../investmentArtifacts';
import { readDataset } from '../../../../iips-platform/src/investment/ingestion/writer';
import { M1_ISSUER_ID, writeM1Dataset } from '../demo/m1Data';
import { M1_NOW, M1_NOW_V2, prepareM1Environment } from '../demo/m1Pipeline';

const env = prepareM1Environment();
afterAll(() => env.cleanup());

function baseArgs(overrides: { readonly datasetDir?: string; readonly generatedAt?: string; readonly dbPath?: string } = {}): string[] {
  return [
    '--issuer',
    M1_ISSUER_ID,
    '--data-dir',
    overrides.datasetDir ?? env.datasetV1Dir,
    '--identity-dir',
    env.identityDir,
    '--db',
    overrides.dbPath ?? env.dbPath,
    '--owner-carrier',
    env.carrierPath,
    '--generated-at',
    overrides.generatedAt ?? M1_NOW,
  ];
}

function steps(summary: CliSummary): Record<string, string> {
  return Object.fromEntries(summary.steps.map((step) => [step.step, step.status]));
}

function rowCount(dbPath: string): number {
  if (!existsSync(dbPath)) return 0;
  const database = openDatabase({ path: dbPath, createDirectory: false, migrate: false });
  try {
    const port = createInvestmentArtifactService({
      port: (() => {
        const store = new GovernedArtifactStore(database);
        // Reuse the production adapter shape rather than reaching for SQL in a test.
        return {
          createInstance: store.createInstance.bind(store),
          appendVersion: store.appendVersion.bind(store),
          resolveById: store.resolveById.bind(store),
          queryByOwner: store.queryByOwner.bind(store),
          listSupersededBy: store.listSupersededBy.bind(store),
        };
      })(),
      owner: { tenantId: 'irr-reports-personal', userId: 'owner-irr-reports-personal' },
    });
    return port.inventory().reduce((total, entry) => total + entry.versionCount, 0);
  } finally {
    (database as { close?: () => void }).close?.();
  }
}

describe('the documented sequence runs end to end', () => {
  it('creates version 1 from a snapshot, with every step recorded', async () => {
    const { exitCode, summary } = await runCli(baseArgs());
    expect(exitCode).toBe(0);
    expect(summary.status).toBe('OK');
    expect(summary.failure).toBeNull();
    expect(steps(summary)).toMatchObject({
      snapshot: 'OK',
      identity: 'OK',
      assessment: 'OK',
      compose: 'OK',
      validate: 'OK',
      'chain-head': 'OK',
      compare: 'SKIPPED',
      persist: 'OK',
      verify: 'OK',
    });
    expect(summary.identity).toMatchObject({ state: 'RESOLVED', issuerId: M1_ISSUER_ID });
    expect(summary.dataset).toMatchObject({ datasetClass: 'SYNTHETIC_REFERENCE' });
    expect(summary.artifact).toMatchObject({ outcome: 'CREATED', wrote: true, artifactVersion: 1, versionCount: 1 });
    expect(summary.chain?.versionCount).toBe(1);
    expect(summary.artifact?.scopeToken).toBe(`co:${M1_ISSUER_ID}`);
    expect(summary.limitations.some((entry) => entry.startsWith('L-009'))).toBe(true);
  });

  it('reports UNCHANGED and writes nothing when the same inputs are re-run', async () => {
    const before = rowCount(env.dbPath);
    const { exitCode, summary } = await runCli(baseArgs());
    expect(exitCode).toBe(0);
    expect(summary.artifact).toMatchObject({ outcome: 'UNCHANGED', wrote: false, versionCount: 1 });
    expect(steps(summary).compare).toBe('OK');
    expect(steps(summary).persist).toBe('OK');
    expect(rowCount(env.dbPath)).toBe(before);
  });

  it('appends version 2 in the SAME chain when the input changes, and version 1 stays readable', async () => {
    const first = await runCli(baseArgs());
    const firstDigest = first.summary.artifact!.payloadDigest;

    const second = await runCli(baseArgs({ datasetDir: env.datasetV2Dir, generatedAt: M1_NOW_V2 }));
    expect(second.exitCode).toBe(0);
    expect(second.summary.artifact).toMatchObject({ outcome: 'APPENDED', wrote: true, artifactVersion: 2, versionCount: 2 });
    expect(second.summary.artifact?.reportKey).toBe(first.summary.artifact?.reportKey);
    expect(second.summary.artifact?.chainRootReportId).toBe(first.summary.artifact?.chainRootReportId);
    expect(second.summary.artifact?.payloadDigest).not.toBe(firstDigest);
    // The chain view the CLI prints still carries version 1, unchanged.
    expect(second.summary.chain?.versions[0]?.payloadDigest).toBe(firstDigest);

    // Independently readable, through the same boundary the transport uses.
    process.env['IIPS_NP04_DATABASE_PATH'] = env.dbPath;
    try {
      // `G-11`: a read-back states READ. Against a store the CLI already created, this proves the
      // read-intent open works on a real NP-04 store without creating or migrating anything.
      const port = await loadAuthoritativeNp04Persistence('READ');
      const service = createInvestmentArtifactService({
        port,
        owner: { tenantId: 'irr-reports-personal', userId: 'owner-irr-reports-personal' },
      });
      const chain = service.readChain(`co:${M1_ISSUER_ID}`);
      expect(chain.versionCount).toBe(2);
      expect(chain.versions[0]!.payloadDigest).toBe(firstDigest);
      expect(chain.versions[1]!.payloadDigest).toBe(second.summary.artifact?.payloadDigest);
    } finally {
      delete process.env['IIPS_NP04_DATABASE_PATH'];
    }
  });
});

describe('the CLI review output exposes an unknown filing date', () => {
  it('reports FILING_DATE_UNKNOWN without writing an artifact', async () => {
    const datasetDir = join(env.root, 'dataset-unknown-knowledge-date');
    cpSync(env.datasetV1Dir, datasetDir, { recursive: true });
    const manifestPath = join(datasetDir, 'manifest.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { knownAsOf: string | null };
    manifest.knownAsOf = '';
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    const dbPath = join(env.root, 'unknown-knowledge-date.db');

    const { exitCode, summary } = await runCli([
      ...baseArgs({ datasetDir, dbPath }),
      '--dry-run',
    ]);

    // The engine exposes the refusal, but the canonical composer still rejects an empty knownAsOf.
    // That fail-closed composition contract must not be weakened to make this review case publish.
    expect(exitCode).toBe(1);
    expect(summary.status).toBe('FAILED');
    expect(summary.dataset?.knownAsOf).toBe('');
    expect(summary.steps.find((step) => step.step === 'assessment')?.detail).toContain(
      'marginOfSafety FILING_DATE_UNKNOWN',
    );
    expect(summary.failure?.code).toBe('COMPOSITION_FAILED');
    expect(existsSync(dbPath)).toBe(false);

    // A non-empty malformed date reaches the same refusal through a successful dry-run, proving the
    // actual CLI review output is not merely a unit-level assertion.
    manifest.knownAsOf = 'not-a-date';
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    const invalidDateDbPath = join(env.root, 'invalid-knowledge-date.db');
    const invalidDateRun = await runCli([
      ...baseArgs({ datasetDir, dbPath: invalidDateDbPath }),
      '--dry-run',
    ]);
    expect(invalidDateRun.exitCode).toBe(0);
    expect(invalidDateRun.summary.dataset?.knownAsOf).toBe('not-a-date');
    expect(invalidDateRun.summary.steps.find((step) => step.step === 'assessment')?.detail).toContain(
      'marginOfSafety FILING_DATE_UNKNOWN',
    );
    expect(existsSync(invalidDateDbPath)).toBe(false);
  });
});

describe('fail-closed paths write nothing', () => {
  it('stops before touching the store when no owner context is established', async () => {
    const freshDb = join(env.root, 'no-owner.db');
    const { exitCode, summary } = await runCli([
      ...baseArgs({ dbPath: freshDb }).slice(0, 6),
      '--db',
      freshDb,
      '--owner-carrier',
      join(env.root, 'absent-carrier.json'),
      '--generated-at',
      M1_NOW,
    ]);
    expect(exitCode).toBe(1);
    expect(summary.failure?.code).toBe('OWNER_CONTEXT_UNAVAILABLE');
    expect(existsSync(freshDb)).toBe(false);
  });

  it('stops with PERSISTENCE_UNAVAILABLE when the boundary cannot be resolved', async () => {
    const freshDb = join(env.root, 'no-boundary.db');
    const { exitCode, summary } = await runCli(baseArgs({ dbPath: freshDb }), { loadPort: async () => null });
    expect(exitCode).toBe(1);
    expect(summary.failure?.code).toBe('PERSISTENCE_UNAVAILABLE');
    expect(summary.artifact).toBeNull();
    expect(existsSync(freshDb)).toBe(false);
  });

  it('stops when the dataset snapshot is missing or unreadable', async () => {
    const { exitCode, summary } = await runCli(baseArgs({ datasetDir: join(env.root, 'no-such-dataset') }));
    expect(exitCode).toBe(1);
    expect(summary.failure?.code).toBe('DATASET_UNAVAILABLE');
  });

  it('stops when the identity sources are missing', async () => {
    const args = baseArgs();
    args[args.indexOf('--identity-dir') + 1] = join(env.root, 'no-such-identity');
    const { exitCode, summary } = await runCli(args);
    expect(exitCode).toBe(1);
    expect(summary.failure?.code).toBe('IDENTITY_SOURCES_MISSING');
  });

  it('stops when the requested issuer is not in the roster', async () => {
    const args = baseArgs();
    args[args.indexOf('--issuer') + 1] = 'IN:EQISIN:IN0000000045';
    const { exitCode, summary } = await runCli(args);
    expect(exitCode).toBe(1);
    expect(summary.failure?.code).toBe('ISSUER_NOT_IN_ROSTER');
  });

  it('writes nothing at all in dry-run mode', async () => {
    const freshDb = join(env.root, 'dry-run.db');
    const { exitCode, summary } = await runCli([...baseArgs({ dbPath: freshDb }), '--dry-run']);
    expect(exitCode).toBe(0);
    expect(summary.artifact).toMatchObject({ outcome: 'DRY_RUN', wrote: false, versionCount: 0 });
    expect(existsSync(freshDb)).toBe(false);
  });
});

describe('the summary is machine-readable and persistable', () => {
  it('writes the summary to a file with the same content it returns', async () => {
    const { summary } = await runCli(baseArgs());
    const path = join(env.root, 'summary.json');
    writeSummary(path, summary);
    const written = JSON.parse(readFileSync(path, 'utf8')) as CliSummary;
    expect(written).toEqual(summary);
    expect(written.schemaVersion).toBe(1);
    expect(Object.keys(written)).toEqual([
      'schemaVersion',
      'status',
      'generatedAt',
      'steps',
      'dataset',
      'identity',
      'assessment',
      'artifact',
      'chain',
      'limitations',
      'failure',
    ]);
  });
});

/**
 * The sector that drives method selection comes from the DATASET, not from the identity roster.
 *
 * The defect this pins: the mint used to read `sector` from the identity roster and cast it to
 * `SectorName` unchecked. `identity/sources.ts` maps an absent roster sector to the literal string
 * `'UNCLASSIFIED'`, and `'UNCLASSIFIED'` is not a key in `SECTOR_METHODS` — so for any issuer whose
 * roster record omits a sector the engine indexed `SECTOR_METHODS['UNCLASSIFIED']` (undefined) and the
 * run died with `UNEXPECTED: import_methodMatrix.SECTOR_METHODS[context.sector] is not iterable`. 55 of
 * the 67 issuers in the published roster carry no sector at all, so this was not an edge case.
 *
 * The dataset is the authority the rest of the product already uses for this field (`coverage/measure.ts`
 * reads the issuer sector from the dataset, where `S3-D1` validated it at ingestion).
 */
describe('the sector comes from the dataset, not the identity roster', () => {
  it('mints an issuer whose ROSTER record has no sector, using the dataset sector', async () => {
    // A roster with no sector for the issuer, and a dataset that classifies it. This is the exact
    // shape of RateGain in the published 67-issuer roster (`sector: null`, dataset `Technology`).
    const scoped = prepareM1Environment(join(env.root, 'sector-dataset-authority'));
    try {
      const identityDir = join(scoped.root, 'identity-no-sector');
      mkdirSync(identityDir, { recursive: true });
      const roster = JSON.parse(readFileSync(join(scoped.identityDir, 'eligible-roster.json'), 'utf8')) as {
        issuers: { sector?: string | null }[];
      };
      for (const issuer of roster.issuers) issuer.sector = null;
      writeFileSync(join(identityDir, 'eligible-roster.json'), `${JSON.stringify(roster, null, 2)}\n`, 'utf8');
      writeFileSync(
        join(identityDir, 'listing-map.json'),
        readFileSync(join(scoped.identityDir, 'listing-map.json'), 'utf8'),
        'utf8',
      );
      writeFileSync(
        join(identityDir, 'corporate-actions.json'),
        readFileSync(join(scoped.identityDir, 'corporate-actions.json'), 'utf8'),
        'utf8',
      );

      const dbPath = join(scoped.root, 'sector.db');
      const { exitCode, summary } = await runCli([
        '--issuer',
        M1_ISSUER_ID,
        '--data-dir',
        scoped.datasetV1Dir,
        '--identity-dir',
        identityDir,
        '--db',
        dbPath,
        '--owner-carrier',
        scoped.carrierPath,
        '--generated-at',
        M1_NOW,
      ]);

      // Before the fix this was `UNEXPECTED` with a message naming an internal module path.
      expect(summary.failure).toBeNull();
      expect(exitCode).toBe(0);
      expect(steps(summary)).toMatchObject({ assessment: 'OK', persist: 'OK', verify: 'OK' });
      expect(summary.assessment?.adequacy).toBe('SUFFICIENT');
    } finally {
      scoped.cleanup();
    }
  });

  it('refuses with a named reason when NEITHER the dataset nor the roster classifies the issuer', async () => {
    // A governed absence state is not a sector. It is never coerced and never guessed, so the run
    // stops with a code that names the issuer — instead of crashing inside the method matrix.
    const scoped = prepareM1Environment(join(env.root, 'sector-absent'));
    try {
      const identityDir = join(scoped.root, 'identity-no-sector');
      mkdirSync(identityDir, { recursive: true });
      const roster = JSON.parse(readFileSync(join(scoped.identityDir, 'eligible-roster.json'), 'utf8')) as {
        issuers: { sector?: string | null }[];
      };
      for (const issuer of roster.issuers) issuer.sector = null;
      writeFileSync(join(identityDir, 'eligible-roster.json'), `${JSON.stringify(roster, null, 2)}\n`, 'utf8');
      writeFileSync(
        join(identityDir, 'listing-map.json'),
        readFileSync(join(scoped.identityDir, 'listing-map.json'), 'utf8'),
        'utf8',
      );
      writeFileSync(
        join(identityDir, 'corporate-actions.json'),
        readFileSync(join(scoped.identityDir, 'corporate-actions.json'), 'utf8'),
        'utf8',
      );

      // And the dataset carries no sector for it either.
      const datasetDir = join(scoped.root, 'dataset-no-sector');
      const dataset = readDataset(scoped.datasetV1Dir);
      const content = {
        ...dataset.content,
        issuers: dataset.content.issuers.map((issuer) => ({ ...issuer, sector: null })),
      };
      writeM1Dataset(datasetDir, content, M1_NOW);

      const dbPath = join(scoped.root, 'absent.db');
      const { exitCode, summary } = await runCli([
        '--issuer',
        M1_ISSUER_ID,
        '--data-dir',
        datasetDir,
        '--identity-dir',
        identityDir,
        '--db',
        dbPath,
        '--owner-carrier',
        scoped.carrierPath,
        '--generated-at',
        M1_NOW,
      ]);

      expect(exitCode).toBe(1);
      expect(summary.failure?.code).toBe('ISSUER_SECTOR_UNCLASSIFIED');
      expect(summary.failure?.message).toContain(M1_ISSUER_ID);
      expect(summary.artifact).toBeNull();
      // Nothing was written.
      expect(existsSync(dbPath)).toBe(false);
    } finally {
      scoped.cleanup();
    }
  });
});

describe('financial data availability is checked before composition', () => {
  it.each([
    { caseName: 'missing issuer row', code: 'ISSUER_NOT_IN_DATASET', mutation: 'missingIssuer' },
    { caseName: 'issuer without financial periods', code: 'ISSUER_FINANCIAL_PERIODS_UNAVAILABLE', mutation: 'noPeriods' },
    { caseName: 'issuer without a usable financial period', code: 'ISSUER_FINANCIAL_PERIODS_UNAVAILABLE', mutation: 'noUsablePeriod' },
  ] as const)('refuses a $caseName without creating a store', async ({ code, mutation }) => {
    const scoped = prepareM1Environment(join(env.root, `financial-data-${code}-${mutation}`));
    try {
      const dataset = readDataset(scoped.datasetV1Dir);
      let content = {
        ...dataset.content,
        ...(mutation === 'missingIssuer'
          ? { issuers: dataset.content.issuers.filter((issuer) => issuer.issuerId !== M1_ISSUER_ID) }
          : {
              periods: dataset.content.periods.filter((period) => period.issuerId !== M1_ISSUER_ID),
            }),
      };
      if (mutation === 'noUsablePeriod') {
        // Keep actual synthetic quarter rows, but leave no annual row. With no consolidated annual row the
        // selector chooses STANDALONE and excludes these CONSOLIDATED quarters, leaving no valuation basis.
        // This exercises the empty-dataAsOf guard rather than the simpler zero-period guard above.
        const quarters = dataset.content.periods.filter(
          (period) => period.issuerId === M1_ISSUER_ID && period.period.periodType === 'QUARTER',
        );
        expect(quarters.length).toBeGreaterThan(0);
        content = {
          ...content,
          periods: [
            ...content.periods,
            ...quarters.map((period) => ({
              ...period,
              period: { ...period.period, statementScope: 'CONSOLIDATED' as const },
            })),
          ],
        };
        expect(content.periods.some((period) => period.issuerId === M1_ISSUER_ID)).toBe(true);
      }
      const datasetDir = join(scoped.root, 'dataset-without-financial-data');
      writeM1Dataset(datasetDir, content, M1_NOW);
      const dbPath = join(scoped.root, 'must-not-exist.db');

      const { exitCode, summary } = await runCli(baseArgs({ datasetDir, dbPath }));

      expect(exitCode).toBe(1);
      expect(summary.failure?.code).toBe(code);
      expect(summary.failure?.message).toContain(M1_ISSUER_ID);
      expect(summary.artifact).toBeNull();
      expect(summary.assessment).toBeNull();
      expect(steps(summary).compose).toBeUndefined();
      expect(existsSync(dbPath)).toBe(false);
    } finally {
      scoped.cleanup();
    }
  });
});
