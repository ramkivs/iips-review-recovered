#!/usr/bin/env tsx
/**
 * Prepare owner-supplied issuer sector decisions without changing a live roster.
 *
 * This is deliberately a STAGING tool, not an automatic classifier. Sector decisions are specific
 * to the supplied roster, whose size and broker provenance may change after a fresh import; company
 * names/NSE master labels are not a classification authority. Supply an owner decision file when you
 * want to apply decisions.
 *
 * Input is either an ingestion bundle containing roster.json or an identity source containing
 * eligible-roster.json. With --decisions, the complete input directory is copied to --out and only
 * the selected roster file is changed there. The source directory is never modified. The staged
 * bundle can then be passed to the existing ingest.ts / provision-identity.ts commands.
 *
 * Without --decisions the command is read-only and emits a worklist. A batch report can be supplied
 * to select exactly the rows whose mint failure was ISSUER_SECTOR_UNCLASSIFIED. Raw null rows are
 * undecided and need decisions; raw UNCLASSIFIED rows are preserved as governed absence. Missing,
 * off-vocabulary, duplicate and unknown issuer records are refused rather than repaired. The batch
 * report is a worklist filter only: applying decisions always covers every raw null in the complete
 * source roster, so an unselected null cannot be silently retained and change a rebuild's census.
 *
 * Ingestion bundles that carry governed absence states also need sector-population.json. If a
 * decision changes the census, the old IPD-exported declaration is stale: pass a fresh export with
 * --sector-population. The existing admitGovernedRoster validator checks the staged roster against
 * that declaration; this tool never recalculates or edits the IPD counts.
 *
 * Decision file shape:
 *   {
 *     "schemaVersion": "iid-sector-decisions/1",
 *     "decisionRef": "optional owner record name",
 *     "decisions": [{ "issuerId": "IN:CIN:...", "sector": "Banking" }]
 *   }
 *
 * Every selected null issuer must have exactly one decision. Decisions for canonical,
 * UNCLASSIFIED, missing, unknown or off-vocabulary records are rejected. No partial application is
 * silently accepted.
 */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

import {
  SECTOR_NAMES,
  isSectorName,
  type SectorName,
} from '../../../../iips-platform/src/investment/contracts/operatingMetrics';
import {
  SECTOR_POPULATION_FILE_NAME,
  admitGovernedRoster,
  parseSectorPopulation,
  type SectorPopulation,
} from '../../../../iips-platform/src/investment/ingestion/sectorPopulation';
import { validateRoster } from '../../../../iips-platform/src/investment/identity/sources';

export const SECTOR_DECISIONS_SCHEMA = 'iid-sector-decisions/1' as const;
export const SECTOR_CLASSIFICATION_REPORT_SCHEMA = 'iid-sector-classification/1' as const;

const USAGE =
  'usage: prepare-sector-classification.ts --input <bundle-or-identity-dir> ' +
  '[--batch-report <portfolio-batch.json>] [--decisions <decisions.json> --out <staging-dir>] ' +
  '[--sector-population <fresh-sector-population.json>] [--report <report.json>]';

class UsageError extends Error {}
class ClassificationError extends Error {}

export interface SectorClassificationArgs {
  readonly inputDir: string;
  readonly outputDir: string | null;
  readonly decisionsPath: string | null;
  readonly batchReportPath: string | null;
  readonly populationPath: string | null;
  readonly reportPath: string | null;
}

export interface SectorDecision {
  readonly issuerId: string;
  readonly sector: SectorName;
}

interface DecisionFile {
  readonly decisionRef: string | null;
  readonly decisions: readonly SectorDecision[];
}

type RawSectorState = 'CANONICAL' | 'NULL' | 'EXPLICIT_UNCLASSIFIED' | 'MISSING' | 'OFF_VOCABULARY';
type RosterKind = 'INGESTION' | 'IDENTITY';

interface IssuerRow {
  readonly issuerId: string;
  readonly legalName: string;
  readonly rawIssuer: Record<string, unknown>;
  readonly rawSector: unknown;
  readonly state: RawSectorState;
}

interface RosterInput {
  readonly kind: RosterKind;
  readonly dir: string;
  readonly rosterPath: string;
  readonly root: Record<string, unknown>;
  readonly issuers: IssuerRow[];
}

export interface SectorClassificationReport {
  readonly schemaVersion: typeof SECTOR_CLASSIFICATION_REPORT_SCHEMA;
  readonly status: 'WORKLIST' | 'STAGED';
  readonly input: {
    readonly kind: RosterKind;
    readonly dir: string;
    readonly roster: string;
  };
  readonly outputDir: string | null;
  readonly decisionFile: { readonly path: string; readonly sha256: string; readonly decisionRef: string | null } | null;
  readonly batchReport: string | null;
  readonly targetCount: number;
  readonly counts: {
    readonly canonical: number;
    readonly null: number;
    readonly explicitUnclassified: number;
    readonly missing: number;
    readonly offVocabulary: number;
    readonly classified: number;
    readonly alreadyClassified: number;
    readonly preservedUnclassified: number;
  };
  readonly rows: readonly {
    readonly issuerId: string;
    readonly legalName: string;
    readonly state: RawSectorState;
    readonly selected: boolean;
    readonly decision: SectorName | null;
  }[];
  readonly sectorPopulation: { readonly path: string; readonly sha256: string } | null;
  readonly stagedRoster: string | null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function readJson(path: string): unknown {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    throw new ClassificationError(`cannot read ${path}: ${errorMessage(error)}`);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new ClassificationError(`cannot parse ${path} as JSON: ${errorMessage(error)}`);
  }
}

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new ClassificationError(`${label} must be a JSON object`);
  }
  return value as Record<string, unknown>;
}

function isWithin(parent: string, child: string): boolean {
  const rel = relative(resolve(parent), resolve(child));
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

export function parseSectorClassificationArgs(argv: readonly string[]): SectorClassificationArgs {
  const values = new Map<string, string>();
  const flags = new Set(['--input', '--out', '--decisions', '--batch-report', '--sector-population', '--report']);
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index]!;
    if (!flags.has(flag)) throw new UsageError(`unknown argument ${flag}\n${USAGE}`);
    if (values.has(flag)) throw new UsageError(`${flag} was supplied more than once\n${USAGE}`);
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) throw new UsageError(`${flag} requires a value\n${USAGE}`);
    values.set(flag, value);
    index += 1;
  }
  const input = values.get('--input');
  if (input === undefined || input.trim().length === 0) throw new UsageError(USAGE);
  const decisions = values.get('--decisions') ?? null;
  const out = values.get('--out') ?? null;
  if (decisions !== null && out === null) throw new UsageError(`--decisions requires --out\n${USAGE}`);
  if (decisions === null && out !== null) throw new UsageError(`--out requires --decisions; without decisions this command is read-only\n${USAGE}`);
  const population = values.get('--sector-population') ?? null;
  if (population !== null && decisions === null) throw new UsageError(`--sector-population requires --decisions\n${USAGE}`);
  const batchReport = values.has('--batch-report') ? resolve(values.get('--batch-report')!) : null;
  if (decisions !== null && batchReport !== null) {
    throw new UsageError(`--batch-report is read-only worklist input; apply decisions to the complete roster instead\n${USAGE}`);
  }
  return {
    inputDir: resolve(input),
    outputDir: out === null ? null : resolve(out),
    decisionsPath: decisions === null ? null : resolve(decisions),
    batchReportPath: batchReport,
    populationPath: population === null ? null : resolve(population),
    reportPath: values.has('--report') ? resolve(values.get('--report')!) : null,
  };
}

function rawState(value: unknown): RawSectorState {
  if (value === null) return 'NULL';
  if (value === 'UNCLASSIFIED') return 'EXPLICIT_UNCLASSIFIED';
  if (value === undefined) return 'MISSING';
  if (isSectorName(value)) return 'CANONICAL';
  return 'OFF_VOCABULARY';
}

function readRoster(inputDir: string): RosterInput {
  const ingestionPath = join(inputDir, 'roster.json');
  const identityPath = join(inputDir, 'eligible-roster.json');
  const hasIngestion = existsSync(ingestionPath);
  const hasIdentity = existsSync(identityPath);
  if (hasIngestion === hasIdentity) {
    throw new ClassificationError(
      `expected exactly one of roster.json or eligible-roster.json in ${inputDir}; nothing was changed`,
    );
  }
  const kind: RosterKind = hasIngestion ? 'INGESTION' : 'IDENTITY';
  const rosterPath = hasIngestion ? ingestionPath : identityPath;
  const root = asObject(readJson(rosterPath), rosterPath);
  if (!Array.isArray(root.issuers)) throw new ClassificationError(`${rosterPath}: issuers must be an array`);
  const seen = new Set<string>();
  const issuers = root.issuers.map((value, index): IssuerRow => {
    const row = asObject(value, `${rosterPath}: issuers[${index}]`);
    if (typeof row.issuerId !== 'string' || row.issuerId.length === 0) {
      throw new ClassificationError(`${rosterPath}: issuers[${index}].issuerId must be a non-empty string`);
    }
    if (seen.has(row.issuerId)) throw new ClassificationError(`${rosterPath}: duplicate issuerId ${row.issuerId}`);
    seen.add(row.issuerId);
    return {
      issuerId: row.issuerId,
      legalName: typeof row.legalName === 'string' ? row.legalName : row.issuerId,
      rawIssuer: row,
      rawSector: row.sector,
      state: rawState(row.sector),
    };
  });
  return { kind, dir: inputDir, rosterPath, root, issuers };
}

function readBatchTargets(path: string | null): readonly string[] | null {
  if (path === null) return null;
  const report = asObject(readJson(path), path);
  if (!Array.isArray(report.holdings)) throw new ClassificationError(`${path}: holdings must be an array`);
  const targets = new Set<string>();
  for (const [index, value] of report.holdings.entries()) {
    const holding = asObject(value, `${path}: holdings[${index}]`);
    const mint = holding.mint;
    if (mint === null || typeof mint !== 'object' || Array.isArray(mint)) continue;
    const failure = (mint as Record<string, unknown>).failure;
    if (failure === null || typeof failure !== 'object' || Array.isArray(failure)) continue;
    if ((failure as Record<string, unknown>).code !== 'ISSUER_SECTOR_UNCLASSIFIED') continue;
    const issuerId = holding.issuerId;
    if (typeof issuerId !== 'string' || issuerId.length === 0) {
      throw new ClassificationError(`${path}: holdings[${index}] has ISSUER_SECTOR_UNCLASSIFIED but no issuerId`);
    }
    targets.add(issuerId);
  }
  return [...targets].sort();
}

function readDecisions(path: string | null): DecisionFile | null {
  if (path === null) return null;
  const root = asObject(readJson(path), path);
  if (root.schemaVersion !== SECTOR_DECISIONS_SCHEMA) {
    throw new ClassificationError(`${path}: schemaVersion must be ${JSON.stringify(SECTOR_DECISIONS_SCHEMA)}`);
  }
  if (!Array.isArray(root.decisions)) throw new ClassificationError(`${path}: decisions must be an array`);
  const seen = new Set<string>();
  const decisions = root.decisions.map((value, index): SectorDecision => {
    const row = asObject(value, `${path}: decisions[${index}]`);
    if (typeof row.issuerId !== 'string' || row.issuerId.length === 0) {
      throw new ClassificationError(`${path}: decisions[${index}].issuerId must be a non-empty string`);
    }
    if (seen.has(row.issuerId)) throw new ClassificationError(`${path}: duplicate decision for ${row.issuerId}`);
    seen.add(row.issuerId);
    if (!isSectorName(row.sector)) {
      throw new ClassificationError(
        `${path}: decisions[${index}].sector must be one of the exact canonical values: ${SECTOR_NAMES.join(', ')}`,
      );
    }
    return { issuerId: row.issuerId, sector: row.sector };
  });
  const decisionRef = root.decisionRef === undefined ? null : root.decisionRef;
  if (decisionRef !== null && (typeof decisionRef !== 'string' || decisionRef.length === 0)) {
    throw new ClassificationError(`${path}: decisionRef must be a non-empty string when supplied`);
  }
  return { decisionRef: decisionRef as string | null, decisions };
}

function inventoryFor(
  roster: RosterInput,
  targets: readonly string[] | null,
  applyingDecisions: boolean,
): IssuerRow[] {
  const byId = new Map(roster.issuers.map((row) => [row.issuerId, row]));
  if (targets !== null) {
    const missing = targets.filter((id) => !byId.has(id));
    if (missing.length > 0) {
      throw new ClassificationError(`batch report issuer(s) absent from ${roster.rosterPath}: ${missing.join(', ')}`);
    }
    return targets.map((id) => byId.get(id)!);
  }
  if (applyingDecisions) {
    // No silent partial census change: canonical rows matter for an identical no-op rerun, and every
    // other non-canonical row must be explicitly resolved or refused.
    return roster.issuers;
  }
  return roster.issuers.filter((row) => row.state !== 'CANONICAL');
}

function validateDecisions(
  roster: RosterInput,
  rows: readonly IssuerRow[],
  decisions: DecisionFile | null,
): ReadonlyMap<string, SectorName> {
  const byId = new Map(rows.map((row) => [row.issuerId, row]));
  const result = new Map<string, SectorName>();
  if (decisions === null) return result;
  for (const decision of decisions.decisions) {
    const row = byId.get(decision.issuerId);
    if (row === undefined) {
      throw new ClassificationError(`decision names ${decision.issuerId}, which is not a selected issuer in ${roster.rosterPath}`);
    }
    if (row.state === 'CANONICAL' && row.rawSector === decision.sector) {
      // Re-running the same decision is a no-op, not a request to overwrite a canonical classification.
      result.set(decision.issuerId, decision.sector);
      continue;
    }
    if (row.state !== 'NULL') {
      throw new ClassificationError(
        `decision for ${decision.issuerId} is refused because its current state is ${row.state}; ` +
          'only raw null/undecided sectors may be classified, and an identical canonical decision is a no-op',
      );
    }
    result.set(decision.issuerId, decision.sector);
  }
  const missing = rows.filter((row) => row.state === 'NULL' && !result.has(row.issuerId));
  if (missing.length > 0) {
    throw new ClassificationError(
      `missing ${missing.length} owner decision(s): ${missing.map((row) => row.issuerId).join(', ')}. ` +
        'No staged roster was written.',
    );
  }
  return result;
}

function assertNoNestedPaths(inputDir: string, outputDir: string, reportPath: string | null): void {
  if (isWithin(inputDir, outputDir) || isWithin(outputDir, inputDir)) {
    throw new ClassificationError('--out must be separate from --input; refusing to copy a directory into itself');
  }
  if (reportPath !== null && isWithin(inputDir, reportPath)) {
    throw new ClassificationError('--report must not be inside --input; the source directory is read-only');
  }
}

function populationForStagedRoster(
  roster: RosterInput,
  updatedIssuers: readonly Record<string, unknown>[],
  args: SectorClassificationArgs,
): { readonly population: SectorPopulation | null; readonly path: string | null; readonly sha256: string | null } {
  const originalPath = join(roster.dir, SECTOR_POPULATION_FILE_NAME);
  const hasOriginal = existsSync(originalPath);
  const freshPath = args.populationPath;
  const selectedPath = freshPath ?? (hasOriginal ? originalPath : null);
  if (freshPath === null && hasOriginal) {
    const sourcePopulation = parseSectorPopulation(readFileSync(originalPath, 'utf8'), originalPath);
    try {
      admitGovernedRoster(updatedIssuers, roster.rosterPath, sourcePopulation);
    } catch (error) {
      throw new ClassificationError(
        `the existing sector-population.json no longer matches the staged census. Supply a fresh IPD export with ` +
          `--sector-population; this tool will not recalculate the IPD counts. ${errorMessage(error)}`,
      );
    }
  }
  const hasAbsence = updatedIssuers.some((issuer) => issuer.sector === null || issuer.sector === 'UNCLASSIFIED');
  if (selectedPath === null && hasAbsence) {
    throw new ClassificationError(
      'the staged roster still has governed absence states but has no sector-population.json. ' +
        'Supply the IPD-exported declaration with --sector-population.',
    );
  }
  if (selectedPath === null) {
    // This also rejects missing/off-vocabulary values; it does not repair them.
    admitGovernedRoster(updatedIssuers, roster.rosterPath, null);
    return { population: null, path: null, sha256: null };
  }
  const text = readFileSync(selectedPath, 'utf8');
  const population = parseSectorPopulation(text, selectedPath);
  admitGovernedRoster(updatedIssuers, roster.rosterPath, population);
  return { population, path: selectedPath, sha256: sha256(text) };
}

function updatedRoster(
  roster: RosterInput,
  decisions: ReadonlyMap<string, SectorName>,
): { readonly root: Record<string, unknown>; readonly issuers: readonly Record<string, unknown>[] } {
  const root = JSON.parse(JSON.stringify(roster.root)) as Record<string, unknown>;
  const issuers = (root.issuers as unknown[]).map((value) => {
    const issuer = value as Record<string, unknown>;
    const sector = decisions.get(issuer.issuerId as string);
    return sector === undefined ? issuer : { ...issuer, sector };
  }) as Record<string, unknown>[];
  root.issuers = issuers;
  return { root, issuers };
}

function validateIdentityRoster(root: Record<string, unknown>): void {
  const text = `${JSON.stringify(root, null, 2)}\n`;
  const result = validateRoster(text);
  if (result.issues.length > 0) {
    throw new ClassificationError(
      `staged identity roster is invalid: ${result.issues.map((issue) => `${issue.code} ${issue.subject}: ${issue.detail}`).join(' | ')}`,
    );
  }
}

function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export function prepareSectorClassification(args: SectorClassificationArgs): SectorClassificationReport {
  const roster = readRoster(args.inputDir);
  const targets = readBatchTargets(args.batchReportPath);
  const decisions = readDecisions(args.decisionsPath);
  const rows = inventoryFor(roster, targets, decisions !== null);
  const decisionMap = validateDecisions(roster, rows, decisions);
  const counts = {
    canonical: roster.issuers.filter((row) => row.state === 'CANONICAL').length,
    null: rows.filter((row) => row.state === 'NULL').length,
    explicitUnclassified: rows.filter((row) => row.state === 'EXPLICIT_UNCLASSIFIED').length,
    missing: rows.filter((row) => row.state === 'MISSING').length,
    offVocabulary: rows.filter((row) => row.state === 'OFF_VOCABULARY').length,
    classified: rows.filter((row) => row.state === 'NULL' && decisionMap.has(row.issuerId)).length,
    alreadyClassified: rows.filter((row) => row.state === 'CANONICAL' && decisionMap.has(row.issuerId)).length,
    preservedUnclassified: rows.filter((row) => row.state === 'EXPLICIT_UNCLASSIFIED').length,
  };
  const base: SectorClassificationReport = {
    schemaVersion: SECTOR_CLASSIFICATION_REPORT_SCHEMA,
    status: decisions === null ? 'WORKLIST' : 'STAGED',
    input: { kind: roster.kind, dir: roster.dir, roster: roster.rosterPath },
    outputDir: args.outputDir,
    decisionFile: decisions === null || args.decisionsPath === null ? null : {
      path: args.decisionsPath,
      sha256: sha256(readFileSync(args.decisionsPath, 'utf8')),
      decisionRef: decisions.decisionRef,
    },
    batchReport: args.batchReportPath,
    targetCount: rows.length,
    counts,
    rows: rows.map((row) => ({
      issuerId: row.issuerId,
      legalName: row.legalName,
      state: row.state,
      selected: true,
      decision: decisionMap.get(row.issuerId) ?? null,
    })),
    sectorPopulation: null,
    stagedRoster: null,
  };
  if (args.reportPath !== null && isWithin(args.inputDir, args.reportPath)) {
    throw new ClassificationError('--report must not be inside --input; the source directory is read-only');
  }
  if (decisions === null) {
    if (args.reportPath !== null) writeJson(args.reportPath, base);
    return base;
  }
  if (args.outputDir === null) throw new UsageError(USAGE);
  assertNoNestedPaths(args.inputDir, args.outputDir, args.reportPath);
  if (counts.missing + counts.offVocabulary > 0) {
    throw new ClassificationError(
      `refusing to stage ${counts.missing} missing and ${counts.offVocabulary} off-vocabulary sector record(s); ` +
        'correct the source through the governed process first',
    );
  }
  const unresolved = rows.filter((row) => row.state !== 'CANONICAL' && row.state !== 'EXPLICIT_UNCLASSIFIED' && !decisionMap.has(row.issuerId));
  if (unresolved.length > 0) {
    throw new ClassificationError(
      `refusing to stage ${unresolved.length} unresolved governed-absence record(s); ` +
        `preserve or explicitly resolve each one before staging: ${unresolved.map((row) => `${row.issuerId}=${row.state}`).join(', ')}`,
    );
  }

  const updated = updatedRoster(roster, decisionMap);
  let population: ReturnType<typeof populationForStagedRoster> = { population: null, path: null, sha256: null };
  if (args.populationPath !== null && roster.kind !== 'INGESTION') {
    throw new ClassificationError('--sector-population is only valid for an ingestion bundle containing roster.json');
  }
  if (roster.kind === 'INGESTION') {
    population = populationForStagedRoster(roster, updated.issuers, args);
  } else {
    validateIdentityRoster(updated.root);
  }

  cpSync(args.inputDir, args.outputDir, { recursive: true, force: false, errorOnExist: true });
  const stagedRoster = join(args.outputDir, basename(roster.rosterPath));
  writeJson(stagedRoster, updated.root);
  if (roster.kind === 'INGESTION' && population.path !== null) {
    const stagedPopulation = join(args.outputDir, SECTOR_POPULATION_FILE_NAME);
    writeFileSync(stagedPopulation, readFileSync(population.path, 'utf8'), 'utf8');
  }
  const report: SectorClassificationReport = {
    ...base,
    sectorPopulation: population.path === null ? null : { path: population.path, sha256: population.sha256! },
    stagedRoster,
  };
  if (args.reportPath !== null) writeJson(args.reportPath, report);
  return report;
}

function main(argv: readonly string[]): number {
  let args: SectorClassificationArgs;
  try {
    args = parseSectorClassificationArgs(argv);
  } catch (error) {
    process.stderr.write(`${errorMessage(error)}\n`);
    return 2;
  }
  try {
    const report = prepareSectorClassification(args);
    const text = `${JSON.stringify(report, null, 2)}\n`;
    if (args.reportPath === null) process.stdout.write(text);
    else process.stdout.write(`${report.status === 'STAGED' ? 'staged' : 'worklist'} report: ${args.reportPath}\n`);
    return 0;
  } catch (error) {
    process.stderr.write(`ERROR ${errorMessage(error)}\n`);
    return 1;
  }
}

const invokedDirectly = process.argv[1] !== undefined && /prepare-sector-classification\.(ts|js)$/.test(process.argv[1]);
if (invokedDirectly) process.exitCode = main(process.argv.slice(2));
