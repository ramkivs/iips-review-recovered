/**
 * W12 `DEP-9` (Option B) — valuation ingestion and reporting of the sector population.
 *
 * WHAT DEP-9 DECIDED (owner decision, 2026-12-08; IPD `W12-DEP9-UNMEASURABLE-SECTOR-POPULATION-2026-12-08`,
 * §8.2 — "IRR-side admission with disclosure"):
 *
 *   Valuation ingestion accepts the unmeasurable population as a named population, reports it beside
 *   the measurable coverage, and neither refuses the run outright nor zero-fills.
 *
 * The authority chain this suite pins:
 *
 *   - the frozen thirteen-sector vocabulary is untouched; neither absence state is a sector;
 *   - the two absence states stay DISTINCT (`UNCLASSIFIED`, an owner decision; `null`, none) and are
 *     counted and reported separately, never collapsed;
 *   - the admission is CONSUMED from `sector-population.json` — the IPD Mapping-2 export's
 *     measurability partition — and is never reconstructed from the roster. The roster is consulted
 *     only to REFUSE a bundle whose bytes contradict the declaration;
 *   - an unmeasurable holding is excluded from every sector-specific measurement and is never a
 *     zero-coverage holding; measurable semantics are unchanged;
 *   - both absence states admitted → the run writes a dataset that carries the holdings verbatim;
 *     missing/invalid/contradictory declarations → nothing is written.
 *
 * The IPD half is merged (PR #274, merge `cdbcdb6`). This file is the IRR half.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { run } from '../../src/investment/cli/ingest';
import { readDataset, COVERAGE_FILE_NAME } from '../../src/investment/ingestion/writer';
import { measureCoverage, renderCoverageSummary } from '../../src/investment/coverage/measure';
import { buildDatasetContent } from '../../src/investment/ingestion/builder';
import {
  parseSectorPopulation,
  SectorPopulationError,
  SECTOR_POPULATION_FILE_NAME,
} from '../../src/investment/ingestion/sectorPopulation';
import { SECTOR_NAMES } from '../../src/investment/contracts/operatingMetrics';
import type { IssuerSector } from '../../src/investment/fundamentals/types';

const NOW = '2026-12-08T10:00:00.000Z';

/** Synthetic identifiers; no real issuer is represented and no IPD byte is vendored here. */
const MEASURABLE_AUTO = 'IN:CIN:U34100KA1995PLC000010';
const MEASURABLE_CONSUMER = 'IN:CIN:L15140MH1988PLC000011';
const UNCLASSIFIED_A = 'IN:CIN:L72200KA1981PLC000012';
const UNCLASSIFIED_B = 'IN:CIN:L72200KA1981PLC000013';
const UNDECIDED = 'IN:CIN:L65110MH1995PLC000014';

interface SyntheticIssuer {
  readonly issuerId: string;
  readonly legalName: string;
  readonly sector: IssuerSector;
}

const FIVE: readonly SyntheticIssuer[] = [
  { issuerId: MEASURABLE_AUTO, legalName: 'Synthetic Auto Works Limited', sector: 'Auto' },
  { issuerId: MEASURABLE_CONSUMER, legalName: 'Synthetic Consumer Goods Limited', sector: 'Consumer' },
  { issuerId: UNCLASSIFIED_A, legalName: 'Synthetic Unclassified Alpha Limited', sector: 'UNCLASSIFIED' },
  { issuerId: UNCLASSIFIED_B, legalName: 'Synthetic Unclassified Beta Limited', sector: 'UNCLASSIFIED' },
  { issuerId: UNDECIDED, legalName: 'Synthetic Undecided Holdings Limited', sector: null },
];

const POPULATION = {
  schemaVersion: 'IRR_SECTOR_POPULATION_V1',
  source: {
    repository: 'ramkivs/iips-production-market-data',
    mappingVersion: 'IPD-IRR-IDENTITY-EXPORT-MAPPING-2',
    reportSchema: 'IPD_IRR_IDENTITY_SOURCE_EXPORT_V1',
  },
  totalIssuers: 5,
  measurableIssuerCount: 2,
  unmeasurableIssuerCount: 3,
  ownerApprovedMappings: 1,
  rel1AcceptedPreserved: 1,
  explicitlyUnclassified: 2,
  undecidedNull: 1,
} as const;

function writeBundle(
  root: string,
  name: string,
  issuers: readonly SyntheticIssuer[],
  population?: unknown,
): string {
  const dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  const roster = {
    issuers: issuers.map((issuer) => ({
      issuerId: issuer.issuerId,
      legalName: issuer.legalName,
      issuerKeyBasis: 'CIN',
      sector: issuer.sector,
      subSegment: null,
      reportingCurrency: 'INR',
      fiscalYearEnd: '03-31',
    })),
    securities: issuers.map((issuer) => ({
      securityId: issuer.issuerId.replace('IN:CIN:', 'IN:ISIN:'),
      issuerId: issuer.issuerId,
      instrumentType: 'EQUITY',
      status: 'ASSESSABLE',
      statusReason: null,
    })),
    listings: issuers.map((issuer) => ({
      listingId: `IN:NSE:${issuer.issuerId.slice(-6)}:EQ:EQUITY`,
      securityId: issuer.issuerId.replace('IN:CIN:', 'IN:ISIN:'),
      issuerId: issuer.issuerId,
      exchange: 'NSE',
      symbol: issuer.issuerId.slice(-6),
      series: 'EQ',
      instrumentType: 'EQUITY',
      effectiveFrom: '2020-01-01',
      effectiveTo: null,
    })),
  };
  writeFileSync(join(dir, 'roster.json'), `${JSON.stringify(roster, null, 2)}\n`, 'utf8');
  if (population !== undefined) {
    writeFileSync(
      join(dir, SECTOR_POPULATION_FILE_NAME),
      `${JSON.stringify(population, null, 2)}\n`,
      'utf8',
    );
  }
  return dir;
}

function ingestInto(root: string, dir: string): string {
  const datasetDir = join(root, 'dataset');
  const code = run(['--input', dir, '--dataset-dir', datasetDir, '--now', NOW]);
  assert.equal(code, 0, 'the admission must succeed');
  return datasetDir;
}

function readCoverage(datasetDir: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(datasetDir, COVERAGE_FILE_NAME), 'utf8')) as Record<string, unknown>;
}

describe('DEP-9 — the vocabulary is untouched and the absence states are distinct', () => {
  test('SECTOR_NAMES is still exactly the thirteen canonical sectors', () => {
    assert.equal(SECTOR_NAMES.length, 13);
    assert.equal((SECTOR_NAMES as readonly string[]).includes('UNCLASSIFIED'), false);
    assert.equal((SECTOR_NAMES as readonly string[]).includes('Services'), false, 'NSE Services must not enter the vocabulary');
  });

  test('parseSectorPopulation consumes the IPD-exported partition verbatim (bare form)', () => {
    const parsed = parseSectorPopulation(JSON.stringify(POPULATION), 'sector-population.json');
    assert.equal(parsed.totalIssuers, 5);
    assert.equal(parsed.measurableIssuerCount, 2);
    assert.equal(parsed.unmeasurableIssuerCount, 3);
    assert.equal(parsed.explicitlyUnclassified, 2);
    assert.equal(parsed.undecidedNull, 1);
    assert.equal(parsed.source?.mappingVersion, 'IPD-IRR-IDENTITY-EXPORT-MAPPING-2');
  });

  test('parseSectorPopulation accepts the IPD export report fragment shape (coverage.sectors nested)', () => {
    const ipdReportFragment = {
      schemaVersion: 'IPD_IRR_IDENTITY_SOURCE_EXPORT_V1',
      result: 'PASS',
      coverage: { sectors: { ...POPULATION } },
    };
    delete (ipdReportFragment.coverage.sectors as Record<string, unknown>).schemaVersion;
    delete (ipdReportFragment.coverage.sectors as Record<string, unknown>).source;
    const parsed = parseSectorPopulation(JSON.stringify(ipdReportFragment), 'provisioning-report.json');
    assert.equal(parsed.totalIssuers, 5);
    assert.equal(parsed.measurableIssuerCount, 2);
    assert.equal(parsed.unmeasurableIssuerCount, 3);
  });
});

describe('DEP-9 — inconsistent denominators fail closed', () => {
  test('a partition that does not add up is refused (measurable + unmeasurable != total)', () => {
    const broken = { ...POPULATION, totalIssuers: 6 };
    assert.throws(
      () => parseSectorPopulation(JSON.stringify(broken), 'sector-population.json'),
      (error: unknown) => error instanceof SectorPopulationError && error.code === 'SECTOR_POPULATION_INVARIANT',
    );
  });

  test('a measurable count that does not equal its parts is refused', () => {
    const broken = { ...POPULATION, measurableIssuerCount: 3 };
    assert.throws(
      () => parseSectorPopulation(JSON.stringify(broken), 'sector-population.json'),
      (error: unknown) => error instanceof SectorPopulationError && error.code === 'SECTOR_POPULATION_INVARIANT',
    );
  });

  test('an unmeasurable count that does not equal its parts is refused', () => {
    const broken = { ...POPULATION, undecidedNull: 0 };
    assert.throws(
      () => parseSectorPopulation(JSON.stringify(broken), 'sector-population.json'),
      (error: unknown) => error instanceof SectorPopulationError && error.code === 'SECTOR_POPULATION_INVARIANT',
    );
  });

  test('a non-integer or negative count is refused', () => {
    const broken = { ...POPULATION, undecidedNull: -1 };
    assert.throws(
      () => parseSectorPopulation(JSON.stringify(broken), 'sector-population.json'),
      (error: unknown) => error instanceof SectorPopulationError && error.code === 'SECTOR_POPULATION_COUNT',
    );
  });

  test('an unknown schema marker is refused', () => {
    const broken = { ...POPULATION, schemaVersion: 'SOMEONE_ELSES_SCHEMA' };
    assert.throws(
      () => parseSectorPopulation(JSON.stringify(broken), 'sector-population.json'),
      (error: unknown) => error instanceof SectorPopulationError && error.code === 'SECTOR_POPULATION_SCHEMA',
    );
  });

  test('a roster that contradicts the declaration is refused, and nothing is written', () => {
    const root = mkdtempSync(join(tmpdir(), 'dep9-mismatch-'));
    try {
      // Declaration claims 2 measurable and 0 undecided; the roster holds 1 measurable and 1 undecided.
      const dir = writeBundle(root, 'bundle', FIVE.filter((i) => i.issuerId !== MEASURABLE_CONSUMER), {
        ...POPULATION,
        totalIssuers: 4,
        measurableIssuerCount: 2,
        unmeasurableIssuerCount: 2,
        ownerApprovedMappings: 1,
        rel1AcceptedPreserved: 1,
        undecidedNull: 0,
      });
      const datasetDir = join(root, 'dataset');
      assert.throws(() => run(['--input', dir, '--dataset-dir', datasetDir, '--now', NOW]));
      assert.equal(existsSync(datasetDir), false, 'a refused run writes nothing');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('a declaration whose unmeasurable count contradicts the roster is refused by name', () => {
    const root = mkdtempSync(join(tmpdir(), 'dep9-mismatch2-'));
    try {
      // Declaration says 1 undecided; roster carries the declared one — but claim 6 totals.
      const dir = writeBundle(root, 'bundle', FIVE, { ...POPULATION, totalIssuers: 6, measurableIssuerCount: 3, ownerApprovedMappings: 2 });
      const datasetDir = join(root, 'dataset');
      assert.throws(
        () => run(['--input', dir, '--dataset-dir', datasetDir, '--now', NOW]),
        (error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          assert.match(message, /SECTOR_POPULATION_MISMATCH/);
          return true;
        },
      );
      assert.equal(existsSync(datasetDir), false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('DEP-9 — both absence states are admitted as one named population, kept distinct', () => {
  test('an absence-state roster WITHOUT a declaration is refused, naming every admission', () => {
    const root = mkdtempSync(join(tmpdir(), 'dep9-nodecl-'));
    try {
      const dir = writeBundle(root, 'bundle', FIVE); // no sector-population.json
      const datasetDir = join(root, 'dataset');
      assert.throws(
        () => run(['--input', dir, '--dataset-dir', datasetDir, '--now', NOW]),
        (error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          assert.match(message, /GOVERNED_ABSENCE_REQUIRES_POPULATION_REPORT/);
          assert.match(message, /UNCLASSIFIED_A|L72200KA1981PLC000012/);
          assert.match(message, /L65110MH1995PLC000014/);
          assert.match(message, /Nothing was written/);
          return true;
        },
      );
      assert.equal(existsSync(datasetDir), false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('the governed mixed dataset is admitted end-to-end and carried verbatim', () => {
    const root = mkdtempSync(join(tmpdir(), 'dep9-admit-'));
    try {
      const dir = writeBundle(root, 'bundle', FIVE, POPULATION);
      const datasetDir = ingestInto(root, dir);

      const read = readDataset(datasetDir);
      assert.equal(read.content.issuers.length, 5, 'the unmeasurable holdings are carried, not dropped');
      const byId = new Map(read.content.issuers.map((issuer) => [issuer.issuerId, issuer.sector]));
      assert.equal(byId.get(MEASURABLE_AUTO), 'Auto');
      assert.equal(byId.get(MEASURABLE_CONSUMER), 'Consumer');
      assert.equal(byId.get(UNCLASSIFIED_A), 'UNCLASSIFIED');
      assert.equal(byId.get(UNCLASSIFIED_B), 'UNCLASSIFIED');
      assert.equal(byId.get(UNDECIDED), null, 'the null survives the round trip verbatim');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('the coverage report carries the IPD-exported denominator and the two counts, and names the population', () => {
    const root = mkdtempSync(join(tmpdir(), 'dep9-coverage-'));
    try {
      const dir = writeBundle(root, 'bundle', FIVE, POPULATION);
      const datasetDir = ingestInto(root, dir);
      const coverage = readCoverage(datasetDir) as {
        unmeasurablePopulation: {
          totalIssuers: number | null;
          measurableIssuerCount: number | null;
          unmeasurableIssuerCount: number | null;
          explicitlyUnclassified: number | null;
          undecidedNull: number | null;
          issuers: { issuerId: string; state: string }[];
        } | null;
        offVocabularyIssuers: unknown[];
        sectors: { sector: string; issuersConsidered: string[] }[];
      };
      const population = coverage.unmeasurablePopulation;
      assert.notEqual(population, null, 'the unmeasurable population is reported beside the measurable coverage');
      assert.equal(population!.totalIssuers, 5, 'the denominator is the IPD-exported value');
      assert.equal(population!.measurableIssuerCount, 2);
      assert.equal(population!.unmeasurableIssuerCount, 3);
      assert.equal(population!.explicitlyUnclassified, 2);
      assert.equal(population!.undecidedNull, 1);
      assert.deepEqual(
        population!.issuers.map((entry) => entry.state).sort(),
        ['NULL', 'UNCLASSIFIED', 'UNCLASSIFIED'],
        'the two absence states stay distinct in the report',
      );
      assert.equal(coverage.offVocabularyIssuers.length, 0, 'governed absence is not an off-vocabulary defect');
      const tech = coverage.sectors.find((sector) => sector.sector === 'Auto')!;
      assert.deepEqual(tech.issuersConsidered, [MEASURABLE_AUTO], 'sector membership is canonical-only');
      const allConsidered = coverage.sectors.flatMap((sector) => sector.issuersConsidered);
      for (const absent of [UNCLASSIFIED_A, UNCLASSIFIED_B, UNDECIDED]) {
        assert.equal(allConsidered.includes(absent), false, `${absent} must not appear in any sector measurement`);
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('measurable measurements are byte-identical to a bundle without the unmeasurable holdings (no zero-fill, no dilution)', () => {
    const root = mkdtempSync(join(tmpdir(), 'dep9-preserved-'));
    try {
      const withUnmeasurable = writeBundle(root, 'with', FIVE, POPULATION);
      const without = writeBundle(root, 'without', FIVE.filter((i) => i.sector !== 'UNCLASSIFIED' && i.sector !== null), {
        schemaVersion: 'IRR_SECTOR_POPULATION_V1',
        totalIssuers: 2,
        measurableIssuerCount: 2,
        unmeasurableIssuerCount: 0,
        ownerApprovedMappings: 1,
        rel1AcceptedPreserved: 1,
        explicitlyUnclassified: 0,
        undecidedNull: 0,
      });
      const datasetA = join(root, 'dataset-a');
      const datasetB = join(root, 'dataset-b');
      assert.equal(run(['--input', withUnmeasurable, '--dataset-dir', datasetA, '--now', NOW]), 0);
      assert.equal(run(['--input', without, '--dataset-dir', datasetB, '--now', NOW]), 0);
      const coverageA = readCoverage(datasetA) as { sectors: { sector: string; statementCoveragePct: number; operatingMetricCoveragePct: number; issuersConsidered: string[] }[] };
      const coverageB = readCoverage(datasetB) as { sectors: { sector: string; statementCoveragePct: number; operatingMetricCoveragePct: number; issuersConsidered: string[] }[] };
      const bySectorA = new Map(coverageA.sectors.map((sector) => [sector.sector, sector]));
      for (const sector of coverageB.sectors) {
        const counterpart = bySectorA.get(sector.sector)!;
        assert.deepEqual(counterpart.issuersConsidered, sector.issuersConsidered, sector.sector);
        assert.equal(counterpart.statementCoveragePct, sector.statementCoveragePct, `${sector.sector} statement coverage`);
        assert.equal(counterpart.operatingMetricCoveragePct, sector.operatingMetricCoveragePct, `${sector.sector} metric coverage`);
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('the render discloses the denominator, the exclusions and each absence state', () => {
    const root = mkdtempSync(join(tmpdir(), 'dep9-render-'));
    try {
      const content = buildDatasetContent({
        issuers: FIVE.map((issuer) => ({
          issuerId: issuer.issuerId,
          legalName: issuer.legalName,
          issuerKeyBasis: 'CIN',
          sector: issuer.sector,
          subSegment: null,
          reportingCurrency: 'INR',
          fiscalYearEnd: '03-31',
        })),
        securities: [],
        listings: [],
        corporateActions: [],
        prices: [],
        periodCsv: null,
        operatingMetricsCsv: null,
        xbrlFiles: [],
      });
      const report = measureCoverage(content, {
        datasetVersion: 'dep9-render-fixture',
        generatedAt: NOW,
        population: parseSectorPopulation(JSON.stringify(POPULATION), 'sector-population.json'),
      });
      const text = renderCoverageSummary(report);
      assert.match(text, /population       5 totalIssuers \(IPD-exported denominator\): 2 measurable \/ 3 unmeasurable \(2 UNCLASSIFIED, 1 null\)/);
      assert.match(text, /unmeasurable     3 holding\(s\) excluded from every sector measurement; not zero coverage/);
      assert.match(text, /UNCLASSIFIED_A|L72200KA1981PLC000012/);
      assert.match(text, /null/);
      assert.match(text, /sector vocabulary  no issuer carries an off-vocabulary sector/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('a genuine defect (typo) is still refused, even alongside governed absence states', () => {
    const root = mkdtempSync(join(tmpdir(), 'dep9-defect-'));
    try {
      const withTypo: SyntheticIssuer[] = [...FIVE, { issuerId: 'IN:CIN:L00000MH0000PLC000015', legalName: 'Synthetic Typo Limited', sector: 'industrials' as IssuerSector }];
      const dir = writeBundle(root, 'bundle', withTypo, { ...POPULATION, totalIssuers: 6, measurableIssuerCount: 3, ownerApprovedMappings: 2 });
      const datasetDir = join(root, 'dataset');
      assert.throws(
        () => run(['--input', dir, '--dataset-dir', datasetDir, '--now', NOW]),
        (error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          assert.match(message, /invalid sector/);
          assert.match(message, /industrials/);
          return true;
        },
      );
      assert.equal(existsSync(datasetDir), false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('an all-canonical bundle ingests exactly as before, and a supplied declaration is still enforced', () => {
    const root = mkdtempSync(join(tmpdir(), 'dep9-canonical-'));
    try {
      // (a) no declaration → unchanged behaviour, admitted.
      const plain = writeBundle(root, 'plain', FIVE.filter((i) => typeof i.sector === 'string' && i.sector !== 'UNCLASSIFIED' && i.sector !== null));
      const datasetDir = join(root, 'dataset-a');
      assert.equal(run(['--input', plain, '--dataset-dir', datasetDir, '--now', NOW]), 0);
      // (b) declaration that contradicts the canonical roster → refused.
      const contradicting = writeBundle(root, 'contradicting', FIVE.filter((i) => typeof i.sector === 'string' && i.sector !== 'UNCLASSIFIED' && i.sector !== null), POPULATION);
      assert.throws(
        () => run(['--input', contradicting, '--dataset-dir', join(root, 'dataset-b'), '--now', NOW]),
        (error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          assert.match(message, /SECTOR_POPULATION_MISMATCH/);
          return true;
        },
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('two bundles each carrying a declaration are refused, not summed', () => {
    const root = mkdtempSync(join(tmpdir(), 'dep9-multi-'));
    try {
      const a = writeBundle(root, 'a', FIVE.filter((i) => typeof i.sector === 'string' && i.sector !== 'UNCLASSIFIED' && i.sector !== null), {
        schemaVersion: 'IRR_SECTOR_POPULATION_V1', totalIssuers: 2, measurableIssuerCount: 2,
        unmeasurableIssuerCount: 0, ownerApprovedMappings: 1, rel1AcceptedPreserved: 1,
        explicitlyUnclassified: 0, undecidedNull: 0,
      });
      const b = writeBundle(root, 'b', FIVE.filter((i) => typeof i.sector === 'string' && i.sector !== 'UNCLASSIFIED' && i.sector !== null).map((i) => ({ ...i, issuerId: `${i.issuerId}B` })), {
        schemaVersion: 'IRR_SECTOR_POPULATION_V1', totalIssuers: 2, measurableIssuerCount: 2,
        unmeasurableIssuerCount: 0, ownerApprovedMappings: 2, rel1AcceptedPreserved: 0,
        explicitlyUnclassified: 0, undecidedNull: 0,
      });
      assert.throws(
        () => run(['--input', a, '--input', b, '--dataset-dir', join(root, 'dataset'), '--now', NOW]),
        (error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          assert.match(message, /more than one bundle/);
          return true;
        },
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('DEP-9 — the full governed ODR Group-1 shape (65 holdings, REL-1 preserved)', () => {
  test('6 measurable / 59 unmeasurable (4 UNCLASSIFIED + 55 null) are admitted and reported separately', () => {
    const root = mkdtempSync(join(tmpdir(), 'dep9-65-'));
    try {
      const measurable: SyntheticIssuer[] = [
        { issuerId: 'IN:CIN:U34100KA1995PLC000101', legalName: 'Synthetic Auto One Limited', sector: 'Auto' },
        ...[0, 1, 2, 3].map((n): SyntheticIssuer => ({
          issuerId: `IN:CIN:L15140MH1988PLC00020${n}`,
          legalName: `Synthetic Consumer ${n} Limited`,
          sector: 'Consumer',
        })),
        { issuerId: 'IN:CIN:L85110KA1981PLC000300', legalName: 'Synthetic Technology REL-1 Limited', sector: 'Technology' },
      ];
      const unclassified: SyntheticIssuer[] = [0, 1, 2, 3].map((n): SyntheticIssuer => ({
        issuerId: `IN:CIN:L72200KA1981PLC00040${n}`,
        legalName: `Synthetic Unclassified ${n} Limited`,
        sector: 'UNCLASSIFIED',
      }));
      const undecided: SyntheticIssuer[] = Array.from({ length: 55 }, (_, n): SyntheticIssuer => ({
        issuerId: `IN:CIN:L65110MH1995PLC${String(500 + n).padStart(7, '0')}`,
        legalName: `Synthetic Undecided ${n} Limited`,
        sector: null,
      }));
      const population = {
        schemaVersion: 'IRR_SECTOR_POPULATION_V1',
        source: {
          repository: 'ramkivs/iips-production-market-data',
          mappingVersion: 'IPD-IRR-IDENTITY-EXPORT-MAPPING-2',
          reportSchema: 'IPD_IRR_IDENTITY_SOURCE_EXPORT_V1',
        },
        totalIssuers: 65,
        measurableIssuerCount: 6,
        unmeasurableIssuerCount: 59,
        ownerApprovedMappings: 5,
        rel1AcceptedPreserved: 1,
        explicitlyUnclassified: 4,
        undecidedNull: 55,
      };
      const dir = writeBundle(root, 'bundle', [...measurable, ...unclassified, ...undecided], population);
      const datasetDir = ingestInto(root, dir);

      const read = readDataset(datasetDir);
      assert.equal(read.content.issuers.length, 65);
      assert.equal(read.content.issuers.filter((i) => i.sector === 'UNCLASSIFIED').length, 4);
      assert.equal(read.content.issuers.filter((i) => i.sector === null).length, 55);
      assert.equal(read.content.issuers.filter((i) => i.sector === 'Technology').length, 1);

      const coverage = readCoverage(datasetDir) as {
        unmeasurablePopulation: { totalIssuers: number | null; measurableIssuerCount: number | null; unmeasurableIssuerCount: number | null; issuers: { state: string }[] } | null;
        sectors: { sector: string; issuersConsidered: string[] }[];
      };
      assert.equal(coverage.unmeasurablePopulation!.totalIssuers, 65);
      assert.equal(coverage.unmeasurablePopulation!.measurableIssuerCount, 6);
      assert.equal(coverage.unmeasurablePopulation!.unmeasurableIssuerCount, 59);
      assert.equal(coverage.unmeasurablePopulation!.issuers.length, 59);
      assert.equal(coverage.unmeasurablePopulation!.issuers.filter((e) => e.state === 'UNCLASSIFIED').length, 4);
      assert.equal(coverage.unmeasurablePopulation!.issuers.filter((e) => e.state === 'NULL').length, 55);
      const considered = coverage.sectors.flatMap((s) => s.issuersConsidered);
      assert.equal(considered.length, 6, 'exactly the six measurable holdings reach sector membership');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
