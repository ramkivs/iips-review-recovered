/**
 * Focused tests for the portfolio batch operator CLI.
 *
 * The orchestration tests use the real identity resolver and a synthetic M-1 portfolio. The final
 * test uses the real IID-3 mint and IID-4 disposition producers over a temporary governed store.
 * No owner portfolio, owner database, IPC service, or full test suite is touched.
 *
 * @vitest-environment node
 */
import { afterAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import {
  M1_ISIN,
  M1_ISSUER_ID,
  M1_SYMBOL,
  m1Dataset,
  m1DatasetV2,
  writeM1Dataset,
  writeM1IdentityDir,
} from '../demo/m1Data';
import { luhnCheckDigit } from '../../../../iips-platform/src/investment/contracts/ids';
import { M1_NOW, M1_NOW_V2, m1Sources, prepareM1Environment } from '../demo/m1Pipeline';
import { holdingOf, portfolioView, PORTFOLIO_ID } from '../dispositionTestFixtures';
import {
  parsePortfolioBatchArgs,
  runPortfolioBatch,
  type BatchOperationResult,
  type BatchOperations,
  type PortfolioBatchDependencies,
} from './generate-portfolio-dispositions';

const fixture = prepareM1Environment();
afterAll(() => fixture.cleanup());

const SECOND_ISIN = 'IN0000000300';
const SECOND_SECURITY_ID = `IN:ISIN:${SECOND_ISIN}`;

function operation(overrides: Partial<BatchOperationResult> = {}): BatchOperationResult {
  return {
    ok: true,
    outcome: 'RECORDED',
    failure: null,
    reportId: 'disposition-report',
    artifactVersion: 1,
    verb: 'AVOID',
    wrote: true,
    detail: {},
    ...overrides,
  };
}

function stopped(code: string): BatchOperationResult {
  return operation({
    ok: false,
    outcome: 'FAILED',
    failure: { code, message: `${code} fixture failure` },
    reportId: null,
    artifactVersion: null,
    verb: null,
    wrote: false,
  });
}

function sourcesWithSecondSecurity() {
  const sources = m1Sources(fixture.identityDir);
  const firstSecurity = sources.roster.securities[0]!;
  const firstListing = sources.listingMap.entries[0]!;
  const secondSecurity = {
    ...firstSecurity,
    securityId: SECOND_SECURITY_ID,
    isin: SECOND_ISIN,
  };
  const secondListing = {
    ...firstListing,
    listingId: 'IN:NSE:AARAVSYN2:EQ:EQUITY',
    securityId: SECOND_SECURITY_ID,
    symbol: 'AARAVSYN2',
  };
  return {
    ...sources,
    roster: { ...sources.roster, securities: [...sources.roster.securities, secondSecurity] },
    listingMap: { ...sources.listingMap, entries: [...sources.listingMap.entries, secondListing] },
  };
}

/**
 * Build valid, distinct synthetic ISINs without using a real issuer roster.
 *
 * The ISIN check digit is calculated with the same Luhn primitive used by the identity contract;
 * these rows are fixtures only and are never used for assessment minting.
 */
function syntheticIsin(index: number): string {
  const body = `IN${String(index).padStart(9, '0')}`;
  const expanded = [...body]
    .map((character) => (character >= '0' && character <= '9' ? character : String(character.charCodeAt(0) - 55)))
    .join('');
  return `${body}${luhnCheckDigit(expanded)}`;
}

/**
 * A portfolio larger than the historical Dhan roster, with every row resolved through the real
 * identity ladder. Broker labels are opaque provenance on the read-side holding view; they do not
 * select or limit the batch. The Angel One/Indmoney labels are synthetic here, not a claim that the
 * pinned write-side importer supports them. No financial dataset is needed because this test uses an
 * operations adapter.
 */
function futureMultiBrokerFixture(count: number) {
  const base = m1Sources(fixture.identityDir);
  const issuerTemplate = base.roster.issuers[0]!;
  const securityTemplate = base.roster.securities[0]!;
  const listingTemplate = base.listingMap.entries[0]!;
  const brokers = ['GROWW', 'ANGELONE', 'INDMONEY', 'ZERODHA'] as const;
  const rows = Array.from({ length: count }, (_, index) => {
    const isin = syntheticIsin(index);
    const issuerId = `IN:EQISIN:${isin}`;
    const securityId = `IN:ISIN:${isin}`;
    const symbol = `SYNTHETIC${index}`;
    return {
      isin,
      issuerId,
      securityId,
      symbol,
      broker: brokers[index % brokers.length]!,
      issuer: {
        ...issuerTemplate,
        issuerId,
        legalName: `Synthetic future holding ${index}`,
        cin: null,
        equityIsin: isin,
      },
      security: { ...securityTemplate, issuerId, securityId, isin },
      listing: {
        ...listingTemplate,
        listingId: `IN:NSE:${symbol}:EQ:EQUITY`,
        issuerId,
        securityId,
        symbol,
      },
    };
  });
  const sources = {
    ...base,
    roster: {
      ...base.roster,
      issuers: rows.map((row) => row.issuer),
      securities: rows.map((row) => row.security),
    },
    listingMap: { ...base.listingMap, entries: rows.map((row) => row.listing) },
  };
  const holdings = rows.map((row) => holdingOf(row.isin, {
    symbol: row.symbol,
    companyId: row.issuerId,
    sourceBroker: row.broker,
    weightPercentage: 100 / count,
  }));
  const view = {
    ...portfolioView(holdings, 41),
    portfolioId: 'pf-future-multi-broker',
    portfolioName: 'Synthetic future multi-broker portfolio',
  };
  return { view, sources };
}

function viewWith(holdings: ReturnType<typeof holdingOf>[]): ReturnType<typeof portfolioView> {
  return portfolioView(holdings);
}

function dependencies(
  view: ReturnType<typeof portfolioView>,
  operations: BatchOperations,
  sources = m1Sources(fixture.identityDir),
): PortfolioBatchDependencies {
  return {
    env: {},
    now: () => M1_NOW,
    resolveOwner: () => ({ tenantId: 'fixture-tenant', ownerUserId: 'fixture-owner' }),
    loadPortfolioView: async () => view,
    loadIdentitySources: () => ({ available: true, sources }),
    operations,
  };
}

function args(extra: readonly string[] = []): string[] {
  return ['--portfolio', PORTFOLIO_ID, '--generated-at', M1_NOW, ...extra];
}

describe('portfolio batch argument and orchestration contracts', () => {
  it('requires a portfolio and rejects unknown flags', () => {
    expect(() => parsePortfolioBatchArgs([])).toThrow(/usage:/);
    expect(() => parsePortfolioBatchArgs(['--portfolio', PORTFOLIO_ID, '--unknown'])).toThrow(/unknown argument/);
    expect(parsePortfolioBatchArgs(args(['--dry-run'])).dryRun).toBe(true);
    expect(parsePortfolioBatchArgs(args(['--rebuild'])).rebuild).toBe(true);
    expect(() => parsePortfolioBatchArgs(args(['--rebuild', '--rebuild']))).toThrow(/more than once/);
  });

  it('mints a missing assessment and retries the disposition once', async () => {
    const view = viewWith([holdingOf(M1_ISIN, { symbol: M1_SYMBOL })]);
    let dispositionCalls = 0;
    let mintCalls = 0;
    const operations: BatchOperations = {
      disposition: async () => {
        dispositionCalls += 1;
        return dispositionCalls === 1 ? stopped('ASSESSMENT_UNAVAILABLE') : operation();
      },
      mint: async () => {
        mintCalls += 1;
        return operation({ outcome: 'CREATED', reportId: 'assessment-report', wrote: true });
      },
    };
    const result = await runPortfolioBatch(args(), dependencies(view, operations));
    expect(result.exitCode).toBe(0);
    expect(result.report.status).toBe('OK');
    expect(result.report.summary).toMatchObject({ mintAttempts: 1, assessmentsWritten: 1, dispositionsRecorded: 1, failed: 0 });
    expect(result.report.holdings[0]).toMatchObject({
      mint: { attempted: true, outcome: 'CREATED' },
      disposition: { outcome: 'RECORDED' },
    });
    expect(dispositionCalls).toBe(2);
    expect(mintCalls).toBe(1);
  });

  it('does not mint when the existing assessment already produces a disposition', async () => {
    const view = viewWith([holdingOf(M1_ISIN, { symbol: M1_SYMBOL })]);
    let mintCalls = 0;
    const operations: BatchOperations = {
      disposition: async () => operation({ outcome: 'UNCHANGED', wrote: false }),
      mint: async () => {
        mintCalls += 1;
        return operation({ outcome: 'CREATED' });
      },
    };
    const result = await runPortfolioBatch(args(), dependencies(view, operations));
    expect(result.exitCode).toBe(0);
    expect(result.report.summary.mintAttempts).toBe(0);
    expect(result.report.summary.dispositionsUnchanged).toBe(1);
    expect(mintCalls).toBe(0);
  });

  it('rebuilds existing assessments only when --rebuild is explicit', async () => {
    const { view, sources } = futureMultiBrokerFixture(2);
    let dispositionCalls = 0;
    const mintIssuers: string[] = [];
    const operations: BatchOperations = {
      disposition: async () => {
        dispositionCalls += 1;
        return operation({ outcome: 'UNCHANGED', wrote: false });
      },
      mint: async (request) => {
        mintIssuers.push(request.issuerId);
        return operation({ outcome: 'APPENDED', reportId: 'assessment-report', wrote: true });
      },
    };
    const result = await runPortfolioBatch(
      ['--portfolio', view.portfolioId, '--generated-at', M1_NOW, '--rebuild'],
      dependencies(view, operations, sources),
    );

    expect(result.exitCode).toBe(0);
    expect(result.report.rebuild).toBe(true);
    expect(result.report.summary).toMatchObject({
      total: 2,
      mintAttempts: 2,
      assessmentsWritten: 2,
      dispositionsUnchanged: 2,
      failed: 0,
    });
    expect(mintIssuers).toHaveLength(2);
    // Each row reads first and then reads again because the test mint changed the assessment.
    expect(dispositionCalls).toBe(4);
    expect(result.report.holdings.every((holding) => holding.mint.attempted)).toBe(true);
  });

  it('does not mint when an existing store cannot be read', async () => {
    const view = viewWith([holdingOf(M1_ISIN, { symbol: M1_SYMBOL })]);
    let mintCalls = 0;
    const operations: BatchOperations = {
      disposition: async () => operation({
        ok: false,
        outcome: 'FAILED',
        failure: { code: 'PERSISTENCE_UNAVAILABLE', message: 'store read failed' },
        reportId: null,
        artifactVersion: null,
        verb: null,
        wrote: false,
        detail: { code: 'STORE_UNAVAILABLE' },
      }),
      mint: async () => {
        mintCalls += 1;
        return operation();
      },
    };
    const result = await runPortfolioBatch(args(), dependencies(view, operations));

    expect(result.exitCode).toBe(2);
    expect(result.report.holdings[0]?.disposition.failure?.code).toBe('PERSISTENCE_UNAVAILABLE');
    expect(mintCalls).toBe(0);
  });

  it('does not bypass an unreadable store during rebuild', async () => {
    const view = viewWith([holdingOf(M1_ISIN, { symbol: M1_SYMBOL })]);
    let dispositionCalls = 0;
    let mintCalls = 0;
    const operations: BatchOperations = {
      disposition: async () => {
        dispositionCalls += 1;
        return operation({
          ok: false,
          outcome: 'FAILED',
          failure: {
            code: 'PERSISTENCE_UNAVAILABLE',
            message: 'store read failed',
            detail: { code: 'STORE_UNAVAILABLE' },
          },
          reportId: null,
          artifactVersion: null,
          verb: null,
          wrote: false,
          detail: { code: 'STORE_UNAVAILABLE' },
        });
      },
      mint: async () => {
        mintCalls += 1;
        return operation();
      },
    };
    const result = await runPortfolioBatch(args(['--rebuild']), dependencies(view, operations));

    expect(result.exitCode).toBe(2);
    expect(result.report.holdings[0]?.disposition.failure?.code).toBe('PERSISTENCE_UNAVAILABLE');
    expect(dispositionCalls).toBe(1);
    expect(mintCalls).toBe(0);
  });

  it('allows a mint only for an explicitly missing store', async () => {
    const view = viewWith([holdingOf(M1_ISIN, { symbol: M1_SYMBOL })]);
    let dispositionCalls = 0;
    let mintCalls = 0;
    const operations: BatchOperations = {
      disposition: async () => {
        dispositionCalls += 1;
        if (dispositionCalls === 1) {
          return operation({
            ok: false,
            outcome: 'FAILED',
            failure: { code: 'PERSISTENCE_UNAVAILABLE', message: 'store is absent' },
            reportId: null,
            artifactVersion: null,
            verb: null,
            wrote: false,
            detail: { code: 'STORE_NOT_FOUND' },
          });
        }
        return operation();
      },
      mint: async () => {
        mintCalls += 1;
        return operation({ outcome: 'CREATED', wrote: true });
      },
    };
    const result = await runPortfolioBatch(args(), dependencies(view, operations));

    expect(result.exitCode).toBe(0);
    expect(result.report.summary.mintAttempts).toBe(1);
    expect(mintCalls).toBe(1);
    expect(dispositionCalls).toBe(2);
  });

  it('shares one issuer mint across two holdings and counts the write once', async () => {
    const sources = sourcesWithSecondSecurity();
    const view = viewWith([
      holdingOf(M1_ISIN, { symbol: M1_SYMBOL }),
      holdingOf(SECOND_ISIN, { symbol: 'AARAVSYN2' }),
    ]);
    const calls = new Map<number, number>();
    let mintCalls = 0;
    const operations: BatchOperations = {
      disposition: async (request) => {
        const count = (calls.get(request.holdingIndex) ?? 0) + 1;
        calls.set(request.holdingIndex, count);
        return count === 1 ? stopped('ASSESSMENT_UNAVAILABLE') : operation();
      },
      mint: async () => {
        mintCalls += 1;
        return operation({ outcome: 'CREATED', reportId: 'assessment-report', wrote: true });
      },
    };
    const result = await runPortfolioBatch(args(), dependencies(view, operations, sources));
    expect(result.exitCode).toBe(0);
    expect(result.report.holdings.map((holding) => holding.disposition.outcome)).toEqual(['RECORDED', 'RECORDED']);
    expect(result.report.summary).toMatchObject({ mintAttempts: 1, assessmentsWritten: 1, dispositionsRecorded: 2, failed: 0 });
    expect(mintCalls).toBe(1);
    expect(calls.get(0)).toBe(2);
    expect(calls.get(1)).toBe(2);
  });

  it('reports unresolved active rows and skips inactive rows without minting', async () => {
    const view = viewWith([
      holdingOf('NOT-AN-ISIN', { symbol: 'UNKNOWN', active: true }),
      holdingOf(M1_ISIN, { symbol: M1_SYMBOL, active: false }),
    ]);
    let calls = 0;
    const operations: BatchOperations = {
      disposition: async () => {
        calls += 1;
        return operation();
      },
      mint: async () => {
        calls += 1;
        return operation();
      },
    };
    const result = await runPortfolioBatch(args(), dependencies(view, operations));
    expect(result.exitCode).toBe(2);
    expect(result.report.summary).toMatchObject({ total: 2, active: 1, failed: 1, skipped: 1 });
    expect(result.report.holdings[0]?.disposition.failure?.code).toBe('IDENTITY_UNRESOLVED');
    expect(result.report.holdings[1]?.disposition.outcome).toBe('SKIPPED');
    expect(calls).toBe(0);
  });

  it('refuses duplicate active rows for one security before writing', async () => {
    const view = viewWith([
      holdingOf(M1_ISIN, { symbol: M1_SYMBOL }),
      holdingOf(M1_ISIN, { symbol: M1_SYMBOL }),
    ]);
    let calls = 0;
    const operations: BatchOperations = {
      disposition: async () => {
        calls += 1;
        return operation();
      },
      mint: async () => {
        calls += 1;
        return operation();
      },
    };
    const result = await runPortfolioBatch(args(), dependencies(view, operations));
    expect(result.exitCode).toBe(2);
    expect(result.report.summary.failed).toBe(2);
    expect(result.report.holdings.every((holding) => holding.disposition.failure?.code === 'HOLDING_AMBIGUOUS')).toBe(true);
    expect(calls).toBe(0);
  });

  it('keeps a missing-assessment dry run pending without writing or retrying', async () => {
    const view = viewWith([holdingOf(M1_ISIN, { symbol: M1_SYMBOL })]);
    let dispositionCalls = 0;
    const operations: BatchOperations = {
      disposition: async () => {
        dispositionCalls += 1;
        return stopped('ASSESSMENT_UNAVAILABLE');
      },
      mint: async () => operation({ ok: true, outcome: 'DRY_RUN', wrote: false, reportId: null, artifactVersion: null }),
    };
    const result = await runPortfolioBatch(args(['--dry-run']), dependencies(view, operations));
    expect(result.exitCode).toBe(0);
    expect(result.report.status).toBe('DRY_RUN');
    expect(result.report.summary.pending).toBe(1);
    expect(result.report.summary.failed).toBe(0);
    expect(result.report.holdings[0]?.disposition.outcome).toBe('PENDING');
    expect(dispositionCalls).toBe(1);
  });

  it('stops a holding when its required mint fails and continues the report', async () => {
    const view = viewWith([holdingOf(M1_ISIN, { symbol: M1_SYMBOL })]);
    let dispositionCalls = 0;
    const operations: BatchOperations = {
      disposition: async () => {
        dispositionCalls += 1;
        return stopped('ASSESSMENT_UNAVAILABLE');
      },
      mint: async () => stopped('ISSUER_SECTOR_UNCLASSIFIED'),
    };
    const result = await runPortfolioBatch(args(), dependencies(view, operations));
    expect(result.exitCode).toBe(2);
    expect(result.report.status).toBe('FAILED');
    expect(result.report.holdings[0]?.mint.failure?.code).toBe('ISSUER_SECTOR_UNCLASSIFIED');
    expect(result.report.holdings[0]?.disposition.outcome).toBe('SKIPPED');
    expect(dispositionCalls).toBe(1);
  });

  it('processes every holding of a different multi-broker portfolio without a fixed roster or count cap', async () => {
    const count = 120;
    const { view, sources } = futureMultiBrokerFixture(count);
    const requestedPortfolioIds: string[] = [];
    const dispositionIndexes: number[] = [];
    const mintIssuers: string[] = [];
    const operations: BatchOperations = {
      disposition: async (request) => {
        dispositionIndexes.push(request.holdingIndex);
        return operation({ outcome: 'UNCHANGED', wrote: false });
      },
      mint: async (request) => {
        mintIssuers.push(request.issuerId);
        return operation();
      },
    };
    const result = await runPortfolioBatch(
      ['--portfolio', view.portfolioId, '--generated-at', M1_NOW],
      {
        ...dependencies(view, operations, sources),
        loadPortfolioView: async (portfolioId) => {
          requestedPortfolioIds.push(portfolioId);
          return view;
        },
      },
    );

    expect(requestedPortfolioIds).toEqual([view.portfolioId]);
    expect(result.exitCode).toBe(0);
    expect(result.report.portfolio).toMatchObject({
      portfolioId: view.portfolioId,
      revision: 41,
      holdingsCount: count,
      activeHoldingsCount: count,
    });
    expect(result.report.summary).toMatchObject({
      total: count,
      active: count,
      resolved: count,
      mintAttempts: 0,
      dispositionsUnchanged: count,
      failed: 0,
    });
    expect(dispositionIndexes).toEqual(Array.from({ length: count }, (_, index) => index));
    expect(mintIssuers).toEqual([]);
    expect(result.report.holdings.map((holding) => holding.index)).toEqual(dispositionIndexes);
  });
});

describe('the real mint and held-disposition producers in one batch', () => {
  it('creates a missing assessment, records the holding, then is unchanged on rerun', async () => {
    const dataRoot = join(fixture.root, 'batch-data-root');
    writeM1IdentityDir(join(dataRoot, 'investment', 'identity'));
    writeM1Dataset(join(dataRoot, 'investment', 'dataset'), m1Dataset(), M1_NOW);
    const view = viewWith([holdingOf(M1_ISIN, {
      symbol: M1_SYMBOL,
      companyId: M1_ISSUER_ID,
      currentPrice: 2640,
      marketValue: 2_640_000,
      weightPercentage: 40,
    })]);
    const batchArgs = args([
      '--data-root', dataRoot,
      '--db', fixture.dbPath,
      '--owner-carrier', fixture.carrierPath,
    ]);
    const deps: PortfolioBatchDependencies = {
      env: { ...process.env, IIPS_DATA_DIR: dataRoot },
      now: () => M1_NOW,
      loadPortfolioView: async () => view,
    };

    const first = await runPortfolioBatch(batchArgs, deps);
    expect(first.report.failure).toBeNull();
    expect(first.exitCode).toBe(0);
    expect(first.report.summary).toMatchObject({ mintAttempts: 1, assessmentsWritten: 1, dispositionsRecorded: 1, failed: 0 });
    expect(first.report.holdings[0]?.mint.outcome).toBe('CREATED');
    expect(first.report.holdings[0]?.disposition.outcome).toBe('RECORDED');

    const second = await runPortfolioBatch(batchArgs, deps);
    expect(second.report.failure).toBeNull();
    expect(second.exitCode).toBe(0);
    expect(second.report.summary).toMatchObject({ mintAttempts: 0, assessmentsWritten: 0, dispositionsUnchanged: 1, failed: 0 });
    expect(second.report.holdings[0]?.mint.attempted).toBe(false);
    expect(second.report.holdings[0]?.disposition.outcome).toBe('UNCHANGED');
  }, 30_000);

  it('rebuilds an existing assessment through the real governed write path', async () => {
    const dataRoot = join(fixture.root, 'rebuild-data-root');
    writeM1IdentityDir(join(dataRoot, 'investment', 'identity'));
    writeM1Dataset(join(dataRoot, 'investment', 'dataset'), m1Dataset(), M1_NOW);
    const view = viewWith([holdingOf(M1_ISIN, {
      symbol: M1_SYMBOL,
      companyId: M1_ISSUER_ID,
      currentPrice: 2640,
      marketValue: 2_640_000,
      weightPercentage: 40,
    })]);
    const dbPath = join(fixture.root, 'rebuild.db');
    const batchArgs = args([
      '--data-root', dataRoot,
      '--db', dbPath,
      '--owner-carrier', fixture.carrierPath,
    ]);
    const deps: PortfolioBatchDependencies = {
      env: { ...process.env, IIPS_DATA_DIR: dataRoot },
      now: () => M1_NOW,
      loadPortfolioView: async () => view,
    };

    const first = await runPortfolioBatch(batchArgs, deps);
    expect(first.exitCode).toBe(0);
    expect(first.report.holdings[0]?.mint.outcome).toBe('CREATED');

    // Change the input, not just the clock, so the normal artifact service must append a version.
    writeM1Dataset(join(dataRoot, 'investment', 'dataset'), m1DatasetV2(), M1_NOW_V2);
    const rebuildArgs = [...batchArgs, '--rebuild'];
    rebuildArgs[rebuildArgs.indexOf('--generated-at') + 1] = M1_NOW_V2;
    const second = await runPortfolioBatch(rebuildArgs, { ...deps, now: () => M1_NOW_V2 });

    expect(second.exitCode).toBe(0);
    expect(second.report.holdings[0]?.mint.outcome).toBe('APPENDED');
    expect(second.report.holdings[0]?.disposition.failure).toBeNull();
    expect(second.report.summary).toMatchObject({ mintAttempts: 1, assessmentsWritten: 1, failed: 0 });
  }, 30_000);

  it('does not create a store during a real dry run with a missing assessment', async () => {
    const dataRoot = join(fixture.root, 'dry-run-data-root');
    const dbPath = join(fixture.root, 'dry-run.db');
    writeM1IdentityDir(join(dataRoot, 'investment', 'identity'));
    writeM1Dataset(join(dataRoot, 'investment', 'dataset'), m1Dataset(), M1_NOW);
    const view = viewWith([holdingOf(M1_ISIN, { symbol: M1_SYMBOL })]);
    const result = await runPortfolioBatch(args([
      '--dry-run',
      '--data-root', dataRoot,
      '--db', dbPath,
      '--owner-carrier', fixture.carrierPath,
    ]), {
      env: { ...process.env, IIPS_DATA_DIR: dataRoot },
      now: () => M1_NOW,
      loadPortfolioView: async () => view,
    });
    expect(result.exitCode).toBe(0);
    expect(result.report.status).toBe('DRY_RUN');
    expect(result.report.summary.pending).toBe(1);
    expect(result.report.holdings[0]?.mint.outcome).toBe('DRY_RUN');
    expect(result.report.holdings[0]?.disposition.outcome).toBe('PENDING');
    expect(existsSync(dbPath)).toBe(false);
  }, 30_000);

  it('reports missing financial evidence in a real dry run without creating an artifact or store', async () => {
    const dataRoot = join(fixture.root, 'missing-financial-data-root');
    const dbPath = join(fixture.root, 'missing-financial-data-dry-run.db');
    writeM1IdentityDir(join(dataRoot, 'investment', 'identity'));
    const dataset = m1Dataset();
    writeM1Dataset(join(dataRoot, 'investment', 'dataset'), {
      ...dataset,
      issuers: dataset.issuers.filter((issuer) => issuer.issuerId !== M1_ISSUER_ID),
    }, M1_NOW);
    const view = viewWith([holdingOf(M1_ISIN, { symbol: M1_SYMBOL, companyId: M1_ISSUER_ID })]);
    const result = await runPortfolioBatch(args([
      '--dry-run',
      '--data-root', dataRoot,
      '--db', dbPath,
      '--owner-carrier', fixture.carrierPath,
    ]), {
      env: { ...process.env, IIPS_DATA_DIR: dataRoot },
      now: () => M1_NOW,
      loadPortfolioView: async () => view,
    });

    expect(result.exitCode).toBe(2);
    expect(result.report.status).toBe('FAILED');
    expect(result.report.holdings[0]?.mint).toMatchObject({
      attempted: true,
      outcome: 'FAILED',
      reportId: null,
      artifactVersion: null,
      failure: { code: 'ISSUER_NOT_IN_DATASET' },
    });
    expect(result.report.holdings[0]?.disposition).toMatchObject({
      outcome: 'SKIPPED',
      reportId: null,
      failure: { code: 'ISSUER_NOT_IN_DATASET' },
    });
    expect(result.report.summary.assessmentsWritten).toBe(0);
    expect(result.report.summary.dispositionsRecorded).toBe(0);
    expect(existsSync(dbPath)).toBe(false);
  }, 30_000);
});
