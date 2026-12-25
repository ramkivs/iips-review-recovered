/**
 * IID-1 — runtime adapters used by the frontend server.
 *
 * These are the only two things the transport asks IRR for: the versioned identity files, and the
 * financial-coverage disclosure for the dataset it serves. Both are read-only, and both must fail
 * honestly rather than invent a source or a coverage number.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  financialCoverageFromLocalDataset,
  investmentCoverageFromLocalDataset,
  loadRuntimeIdentitySources,
  runtimeIdentityDir,
} from '../../src/investment/identity/runtime';
import { IDENTITY_FILE_NAMES } from '../../src/investment/identity/sources';
import { annualCompletenessDetail, completenessOf } from '../../src/investment/fundamentals/manifest';
import { itemsPermittedBy } from '../../src/investment/contracts/lineItems';
import { writeDataset } from '../../src/investment/ingestion/writer';
import { IDENTITY_FIXTURES } from './identityFixture';

describe('runtime identity sources', () => {
  test('loads the versioned files from the identity directory of the data domain', () => {
    const dataRoot = mkdtempSync(join(tmpdir(), 'iid-runtime-'));
    const identityDir = runtimeIdentityDir(dataRoot);
    mkdirSync(identityDir, { recursive: true });
    for (const [key, name] of Object.entries(IDENTITY_FILE_NAMES)) {
      writeFileSync(join(identityDir, name), readFileSync(join(IDENTITY_FIXTURES, name), 'utf8'));
      assert.ok(key.length > 0);
    }
    const loaded = loadRuntimeIdentitySources(dataRoot);
    assert.equal(loaded.available, true);
    if (loaded.available) {
      assert.match(loaded.sources.versions.rosterVersion, /^sha256:/);
      assert.match(loaded.sources.versions.listingMapVersion, /^sha256:/);
      assert.match(loaded.sources.versions.corporateActionTableVersion, /^sha256:/);
      assert.equal(loaded.sources.roster.issuers.length, 8);
      assert.equal(loaded.sources.rosterDataClass, 'SYNTHETIC_FIXTURE');
    }
  });

  test('a missing identity directory is unavailable, with the file named — never an empty roster', () => {
    const emptyRoot = mkdtempSync(join(tmpdir(), 'iid-runtime-empty-'));
    const loaded = loadRuntimeIdentitySources(emptyRoot);
    assert.equal(loaded.available, false);
    if (!loaded.available) {
      assert.ok(loaded.issues.length > 0);
      assert.ok(loaded.issues.every((issue) => issue.code === 'IDENTITY_SOURCE_MISSING'));
    }
  });
});

describe('runtime financial-coverage disclosure', () => {
  test('an absent dataset is disclosed as NONE rather than as coverage', () => {
    const emptyRoot = mkdtempSync(join(tmpdir(), 'iid-runtime-nodata-'));
    const disclosure = financialCoverageFromLocalDataset(emptyRoot);
    assert.equal(disclosure.datasetClass, 'NONE');
    assert.equal(disclosure.measuredSectors, 0);
    // The IID-0 limits stay visible even with no dataset: they describe the mechanism, not a dataset.
    // 20 tags before `L-036`/V2; the associates/JV caption adds the two component tags (22).
    assert.equal(disclosure.xbrlMappedTags, 22);
    assert.equal(disclosure.derivationItems, 8);
    assert.match(disclosure.note, /Identity coverage says whether a row has a defensible issuer/);
  });

  test('evaluates real issuerIdentityState when identity sources are available, and throws on corrupt dataset files', () => {
    const dataRoot = mkdtempSync(join(tmpdir(), 'iid-runtime-phase1-'));
    const datasetDir = join(dataRoot, 'investment', 'dataset');
    const identityDir = runtimeIdentityDir(dataRoot);
    mkdirSync(identityDir, { recursive: true });
    for (const name of Object.values(IDENTITY_FILE_NAMES)) {
      writeFileSync(join(identityDir, name), readFileSync(join(IDENTITY_FIXTURES, name), 'utf8'));
    }

    const roster = JSON.parse(readFileSync(join(IDENTITY_FIXTURES, IDENTITY_FILE_NAMES.roster), 'utf8')) as {
      issuers: Array<{ issuerId: string; legalName: string; sector: string; subSegment: string | null; status: string; foreignIssuer: boolean }>;
      securities: Array<{ securityId: string; issuerId: string; status: string }>;
    };
    const eligibleIssuer = roster.issuers.find((i) => i.status === 'ELIGIBLE' && !i.foreignIssuer)!;
    writeDataset({
      dir: datasetDir,
      content: {
        issuers: [
          {
            issuerId: eligibleIssuer.issuerId,
            legalName: eligibleIssuer.legalName,
            issuerKeyBasis: 'CIN',
            sector: eligibleIssuer.sector as never,
            subSegment: eligibleIssuer.subSegment,
            reportingCurrency: 'INR',
            fiscalYearEnd: '03-31',
          },
          {
            issuerId: 'IN:CIN:U99999KA2099PLC999999',
            legalName: 'Unrostered Example Ltd',
            issuerKeyBasis: 'CIN',
            sector: 'Technology',
            subSegment: null,
            reportingCurrency: 'INR',
            fiscalYearEnd: '03-31',
          },
        ],
        securities: [],
        listings: [],
        periods: [],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      provider: 'synthetic-test-fixture',
      licence: 'synthetic-test-fixture',
      sourceRights: { state: 'SYNTHETIC', basis: '', note: 'phase 1 runtime identity test' },
      importRunId: 'run-phase1-identity',
      now: '2026-11-10T00:00:00.000Z',
    });

    const report = investmentCoverageFromLocalDataset('2026-11-10', dataRoot);
    assert.equal(report.identitySourcesAvailable, true);
    const matched = report.issuers.find((row) => row.issuerId === eligibleIssuer.issuerId);
    const unmatched = report.issuers.find((row) => row.issuerId === 'IN:CIN:U99999KA2099PLC999999');
    assert.equal(matched?.identityDependency, 'RESOLVED');
    assert.equal(unmatched?.identityDependency, 'UNRESOLVED');
    assert.notEqual(report.dataset.statementCompleteness, null);
    assert.equal(report.dataset.statementCompleteness?.denominator, 'SCHEMA_PERMITTED_LINE_ITEMS');

    // Corrupt a digested content file — must throw rather than masquerade as NONE.
    writeFileSync(join(datasetDir, 'issuers.json'), '{corrupt json', 'utf8');
    assert.throws(() => investmentCoverageFromLocalDataset('2026-11-10', dataRoot));
  });

  test('evaluates listing expiry against the report asOf (2026-12-25), not an older dataAsOf', () => {
    const dataRoot = mkdtempSync(join(tmpdir(), 'iid-runtime-asof-'));
    const datasetDir = join(dataRoot, 'investment', 'dataset');
    const identityDir = runtimeIdentityDir(dataRoot);
    mkdirSync(identityDir, { recursive: true });

    const roster = JSON.parse(readFileSync(join(IDENTITY_FIXTURES, IDENTITY_FILE_NAMES.roster), 'utf8')) as {
      issuers: Array<{ issuerId: string; legalName: string; sector: string; subSegment: string | null; status: string; foreignIssuer: boolean }>;
      securities: Array<{ securityId: string; issuerId: string; status: string }>;
    };
    const eligibleIssuer = roster.issuers.find((i) => i.status === 'ELIGIBLE' && !i.foreignIssuer)!;
    const issuerSecurityIds = new Set(
      roster.securities.filter((s) => s.issuerId === eligibleIssuer.issuerId).map((s) => s.securityId),
    );
    const listingMap = JSON.parse(readFileSync(join(IDENTITY_FIXTURES, IDENTITY_FILE_NAMES.listingMap), 'utf8')) as {
      entries: Array<{ securityId: string; effectiveFrom: string; effectiveTo: string | null }>;
    };
    const expiringListingMap = {
      ...listingMap,
      entries: listingMap.entries.map((entry) =>
        issuerSecurityIds.has(entry.securityId) ? { ...entry, effectiveTo: '2026-10-31' } : entry,
      ),
    };
    writeFileSync(join(identityDir, IDENTITY_FILE_NAMES.roster), readFileSync(join(IDENTITY_FIXTURES, IDENTITY_FILE_NAMES.roster), 'utf8'));
    writeFileSync(join(identityDir, IDENTITY_FILE_NAMES.listingMap), JSON.stringify(expiringListingMap, null, 2));
    writeFileSync(join(identityDir, IDENTITY_FILE_NAMES.corporateActions), readFileSync(join(IDENTITY_FIXTURES, IDENTITY_FILE_NAMES.corporateActions), 'utf8'));

    writeDataset({
      dir: datasetDir,
      content: {
        issuers: [
          {
            issuerId: eligibleIssuer.issuerId,
            legalName: eligibleIssuer.legalName,
            issuerKeyBasis: 'CIN',
            sector: eligibleIssuer.sector as never,
            subSegment: eligibleIssuer.subSegment,
            reportingCurrency: 'INR',
            fiscalYearEnd: '03-31',
          },
        ],
        securities: [],
        listings: [],
        periods: [],
        prices: [],
        corporateActions: [],
        operatingMetrics: [],
        issues: [],
      },
      provider: 'synthetic-test-fixture',
      licence: 'synthetic-test-fixture',
      sourceRights: { state: 'SYNTHETIC', basis: '', note: 'phase 2 asOf expiry test' },
      importRunId: 'run-phase2-asof',
      now: '2026-09-30T00:00:00.000Z',
    });

    const atOlderDataDate = investmentCoverageFromLocalDataset('2026-09-30', dataRoot);
    assert.equal(atOlderDataDate.issuers[0]?.identityDependency, 'RESOLVED');

    const atReportAsOf = investmentCoverageFromLocalDataset('2026-12-25', dataRoot);
    assert.equal(atReportAsOf.issuers[0]?.identityDependency, 'UNRESOLVED');
  });

  test('annualCompletenessDetail uses schema-permitted line items and separates PRESENT from IMPUTED', () => {
    const content = {
      issuers: [],
      securities: [],
      listings: [],
      periods: [
        {
          period: { periodType: 'ANNUAL' },
          values: {
            REVENUE_FROM_OPERATIONS: { presence: 'PRESENT', value: 100 },
            FINANCE_COSTS: { presence: 'IMPUTED', value: 20 },
            NOT_IN_SCHEMA_EXTRA: { presence: 'PRESENT', value: 999 },
          },
        },
      ],
      prices: [],
      corporateActions: [],
      operatingMetrics: [],
      issues: [],
    };
    const detail = annualCompletenessDetail(content, 'IIPS_INVESTMENT_FUNDAMENTALS_V1');
    const v1Count = itemsPermittedBy('IIPS_INVESTMENT_FUNDAMENTALS_V1').length;
    assert.equal(detail.schemaItemCount, v1Count);
    assert.equal(detail.populatedAnnualCells, 1);
    assert.equal(detail.imputedAnnualCells, 1);
    assert.equal(detail.expectedAnnualCells, v1Count);
    assert.equal(detail.excludesPricesAndMetrics, true);
    assert.equal(detail.completenessPct, completenessOf(content, 'IIPS_INVESTMENT_FUNDAMENTALS_V1'));
  });
});
