/**
 * Focused tests for the owner-decision sector staging CLI.
 * These use synthetic directories only; no owner roster, dataset, store or full suite is touched.
 *
 * @vitest-environment node
 */
import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import {
  prepareSectorClassification,
  parseSectorClassificationArgs,
  SECTOR_DECISIONS_SCHEMA,
  type SectorClassificationArgs,
} from './prepare-sector-classification';

const NULL_A = 'IN:CIN:L51433WB1960PLC024539';
const NULL_B = 'IN:CIN:L28245KA1992PLC013306';
const EXPLICIT = 'IN:CIN:L74999DL1996PLC076375';
const CANONICAL = 'IN:CIN:L85110KA1981PLC013115';
const roots: string[] = [];

afterEach(() => {
  while (roots.length > 0) rmSync(roots.pop()!, { recursive: true, force: true });
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'sector-classification-'));
  roots.push(dir);
  return dir;
}

function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function issuer(issuerId: string, sector: unknown): Record<string, unknown> {
  return { issuerId, legalName: `Issuer ${issuerId}`, sector, preserved: 'yes' };
}

function ingestion(dir: string, issuers: Record<string, unknown>[], population?: unknown): void {
  writeJson(join(dir, 'roster.json'), { issuers });
  if (population !== undefined) writeJson(join(dir, 'sector-population.json'), population);
}

function decisions(dir: string, rows: { issuerId: string; sector: string }[]): string {
  const path = join(dir, 'decisions.json');
  writeJson(path, { schemaVersion: SECTOR_DECISIONS_SCHEMA, decisionRef: 'synthetic-owner-decision', decisions: rows });
  return path;
}

function args(inputDir: string, extra: Partial<SectorClassificationArgs> = {}): SectorClassificationArgs {
  return {
    inputDir,
    outputDir: null,
    decisionsPath: null,
    batchReportPath: null,
    populationPath: null,
    reportPath: null,
    ...extra,
  };
}

function population(total: number, measurable: number, explicit: number, undecided: number, preserved = 0): Record<string, unknown> {
  return {
    schemaVersion: 'IRR_SECTOR_POPULATION_V1',
    totalIssuers: total,
    measurableIssuerCount: measurable,
    unmeasurableIssuerCount: explicit + undecided,
    ownerApprovedMappings: measurable - preserved,
    rel1AcceptedPreserved: preserved,
    explicitlyUnclassified: explicit,
    undecidedNull: undecided,
  };
}

describe('sector classification worklist and staged decisions', () => {
  it('selects batch failures, preserves explicit absence, and is read-only without decisions', () => {
    const dir = tempDir();
    const input = join(dir, 'input');
    const reportPath = join(dir, 'worklist.json');
    ingestion(input, [issuer(NULL_A, null), issuer(EXPLICIT, 'UNCLASSIFIED'), issuer(CANONICAL, 'Technology')]);
    const batchReport = join(dir, 'batch.json');
    writeJson(batchReport, {
      holdings: [
        { issuerId: NULL_A, mint: { failure: { code: 'ISSUER_SECTOR_UNCLASSIFIED' } } },
        { issuerId: EXPLICIT, mint: { failure: { code: 'ISSUER_SECTOR_UNCLASSIFIED' } } },
        { issuerId: CANONICAL, mint: { failure: null } },
      ],
    });
    const before = readFileSync(join(input, 'roster.json'), 'utf8');
    const report = prepareSectorClassification(args(input, { batchReportPath: batchReport, reportPath }));
    expect(report.status).toBe('WORKLIST');
    expect(report.targetCount).toBe(2);
    expect(report.counts).toMatchObject({ null: 1, explicitUnclassified: 1, classified: 0, preservedUnclassified: 1 });
    expect(report.stagedRoster).toBeNull();
    expect(readFileSync(join(input, 'roster.json'), 'utf8')).toBe(before);
    expect(JSON.parse(readFileSync(reportPath, 'utf8')).status).toBe('WORKLIST');
  });

  it('stages only null-to-canonical changes and treats an identical rerun as a no-op', () => {
    const dir = tempDir();
    const input = join(dir, 'input');
    const firstOut = join(dir, 'first');
    const secondOut = join(dir, 'second');
    ingestion(input, [issuer(NULL_A, null), issuer(NULL_B, null), issuer(CANONICAL, 'Technology')]);
    const decisionPath = decisions(dir, [
      { issuerId: NULL_A, sector: 'Banking' },
      { issuerId: NULL_B, sector: 'Technology' },
    ]);
    const before = readFileSync(join(input, 'roster.json'), 'utf8');
    const first = prepareSectorClassification(args(input, { decisionsPath: decisionPath, outputDir: firstOut }));
    expect(first.status).toBe('STAGED');
    expect(first.counts).toMatchObject({ classified: 2, alreadyClassified: 0 });
    const staged = JSON.parse(readFileSync(join(firstOut, 'roster.json'), 'utf8')) as { issuers: Record<string, unknown>[] };
    expect(staged.issuers.find((row) => row.issuerId === NULL_A)?.sector).toBe('Banking');
    expect(staged.issuers.find((row) => row.issuerId === NULL_B)?.sector).toBe('Technology');
    expect(staged.issuers.find((row) => row.issuerId === NULL_A)?.preserved).toBe('yes');
    expect(readFileSync(join(input, 'roster.json'), 'utf8')).toBe(before);

    const second = prepareSectorClassification(args(firstOut, { decisionsPath: decisionPath, outputDir: secondOut }));
    expect(second.counts).toMatchObject({ classified: 0, alreadyClassified: 2 });
    expect(readFileSync(join(secondOut, 'roster.json'), 'utf8')).toBe(readFileSync(join(firstOut, 'roster.json'), 'utf8'));
  });

  it('uses a batch report for worklists but refuses it during application', () => {
    const dir = tempDir();
    const input = join(dir, 'input');
    const out = join(dir, 'out');
    ingestion(input, [issuer(NULL_A, null), issuer(NULL_B, null)]);
    const batchReport = join(dir, 'batch.json');
    writeJson(batchReport, {
      holdings: [{ issuerId: NULL_A, mint: { failure: { code: 'ISSUER_SECTOR_UNCLASSIFIED' } } }],
    });
    const worklist = prepareSectorClassification(args(input, { batchReportPath: batchReport }));
    expect(worklist.targetCount).toBe(1);
    expect(worklist.counts.null).toBe(1);
    const decisionPath = decisions(dir, [{ issuerId: NULL_A, sector: 'Banking' }]);
    expect(() => parseSectorClassificationArgs([
      '--input', input, '--decisions', decisionPath, '--out', out, '--batch-report', batchReport,
    ])).toThrow(/read-only worklist input/);
    expect(existsSync(out)).toBe(false);
  });

  it('refuses missing decisions and decisions for governed absence without writing output', () => {
    const dir = tempDir();
    const input = join(dir, 'input');
    ingestion(input, [issuer(NULL_A, null), issuer(NULL_B, null), issuer(EXPLICIT, 'UNCLASSIFIED')]);
    const missing = decisions(dir, [{ issuerId: NULL_A, sector: 'Banking' }]);
    expect(() => prepareSectorClassification(args(input, { decisionsPath: missing, outputDir: join(dir, 'out-1') })))
      .toThrow(/missing 1 owner decision.*IN:CIN:L28245KA1992PLC013306/);
    expect(existsSync(join(dir, 'out-1'))).toBe(false);

    const forbidden = decisions(dir, [{ issuerId: EXPLICIT, sector: 'Consumer' }]);
    expect(() => prepareSectorClassification(args(input, { decisionsPath: forbidden, outputDir: join(dir, 'out-2') })))
      .toThrow(/EXPLICIT_UNCLASSIFIED/);
    expect(existsSync(join(dir, 'out-2'))).toBe(false);
  });

  it('requires a fresh IPD population after a census change and validates the replacement', () => {
    const dir = tempDir();
    const input = join(dir, 'input');
    ingestion(
      input,
      [issuer(NULL_A, null), issuer(EXPLICIT, 'UNCLASSIFIED')],
      population(2, 0, 1, 1),
    );
    const decisionPath = decisions(dir, [{ issuerId: NULL_A, sector: 'Banking' }]);
    expect(() => prepareSectorClassification(args(input, { decisionsPath: decisionPath, outputDir: join(dir, 'stale') })))
      .toThrow(/no longer matches the staged census.*--sector-population/);
    expect(existsSync(join(dir, 'stale'))).toBe(false);

    const fresh = join(dir, 'fresh-population.json');
    writeJson(fresh, population(2, 1, 1, 0));
    const report = prepareSectorClassification(args(input, {
      decisionsPath: decisionPath,
      outputDir: join(dir, 'staged'),
      populationPath: fresh,
    }));
    expect(report.sectorPopulation?.path).toBe(fresh);
    expect(JSON.parse(readFileSync(join(dir, 'staged', 'sector-population.json'), 'utf8')).measurableIssuerCount).toBe(1);
    expect(JSON.parse(readFileSync(join(input, 'sector-population.json'), 'utf8')).measurableIssuerCount).toBe(0);
  });

  it('refuses to apply a subset when a raw null remains outside that subset', () => {
    const dir = tempDir();
    const input = join(dir, 'input');
    ingestion(input, [issuer(NULL_A, null), issuer(NULL_B, null)]);
    const decisionPath = decisions(dir, [{ issuerId: NULL_A, sector: 'Banking' }]);
    expect(() => prepareSectorClassification(args(input, { decisionsPath: decisionPath, outputDir: join(dir, 'out') })))
      .toThrow(/missing 1 owner decision.*IN:CIN:L28245KA1992PLC013306/);
    expect(existsSync(join(dir, 'out'))).toBe(false);
  });

  it('accepts an unchanged IPD declaration on a no-op rerun but rejects a census-changing one', () => {
    const dir = tempDir();
    const input = join(dir, 'input');
    const out = join(dir, 'out');
    ingestion(input, [issuer(NULL_A, 'Banking'), issuer(EXPLICIT, 'UNCLASSIFIED')], population(2, 1, 1, 0));
    const decisionPath = decisions(dir, [{ issuerId: NULL_A, sector: 'Banking' }]);
    const report = prepareSectorClassification(args(input, { decisionsPath: decisionPath, outputDir: out }));
    expect(report.counts).toMatchObject({ classified: 0, alreadyClassified: 1, preservedUnclassified: 1 });

    const changedInput = join(dir, 'changed-input');
    ingestion(changedInput, [issuer(NULL_B, null), issuer(EXPLICIT, 'UNCLASSIFIED')], population(2, 0, 1, 1));
    const changingDecision = decisions(dir, [{ issuerId: NULL_B, sector: 'Banking' }]);
    // Copy the original declaration into the new source so the stale-detection branch is exercised.
    writeJson(join(changedInput, 'sector-population.json'), population(2, 0, 1, 1));
    expect(() => prepareSectorClassification(args(changedInput, {
      decisionsPath: changingDecision,
      outputDir: join(dir, 'changed-out'),
    }))).toThrow(/SECTOR_POPULATION_MISMATCH/);
  });

  it('stages an identity roster without changing its explicit UNCLASSIFIED row', () => {
    const dir = tempDir();
    const input = join(dir, 'identity');
    const root = {
      schemaVersion: 'IIPS_INVESTMENT_IDENTITY_V1',
      rosterLabel: 'synthetic-classification-fixture',
      issuers: [
        {
          issuerId: NULL_A,
          legalName: 'Null Issuer',
          cin: NULL_A.slice('IN:CIN:'.length),
          equityIsin: null,
          issuerKeyBasis: 'CIN',
          sector: null,
          subSegment: null,
          status: 'ELIGIBLE',
          statusReason: null,
          foreignIssuer: false,
        },
        {
          issuerId: EXPLICIT,
          legalName: 'Explicit Issuer',
          cin: EXPLICIT.slice('IN:CIN:'.length),
          equityIsin: null,
          issuerKeyBasis: 'CIN',
          sector: 'UNCLASSIFIED',
          subSegment: null,
          status: 'ELIGIBLE',
          statusReason: null,
          foreignIssuer: false,
        },
      ],
      securities: [{
        securityId: 'IN:ISIN:INE009A01021',
        issuerId: NULL_A,
        isin: 'INE009A01021',
        instrumentType: 'EQUITY',
        status: 'ASSESSABLE',
        statusReason: null,
      }],
    };
    writeJson(join(input, 'eligible-roster.json'), root);
    const decisionPath = decisions(dir, [{ issuerId: NULL_A, sector: 'Banking' }]);
    const report = prepareSectorClassification(args(input, { decisionsPath: decisionPath, outputDir: join(dir, 'staged') }));
    expect(report.input.kind).toBe('IDENTITY');
    const staged = JSON.parse(readFileSync(join(dir, 'staged', 'eligible-roster.json'), 'utf8')) as typeof root;
    expect(staged.issuers[0]?.sector).toBe('Banking');
    expect(staged.issuers[1]?.sector).toBe('UNCLASSIFIED');
    expect(root.issuers[0]?.sector).toBeNull();
  });
});

describe('sector classification arguments', () => {
  it('requires an output directory only when decisions are supplied', () => {
    expect(() => parseSectorClassificationArgs(['--input', 'in', '--decisions', 'd.json'])).toThrow(/--out/);
    expect(() => parseSectorClassificationArgs(['--input', 'in', '--out', 'out'])).toThrow(/read-only/);
    expect(parseSectorClassificationArgs(['--input', 'in']).inputDir).toBe(resolve('in'));
  });
});
