/**
 * Personal, single-user, non-production review projection for the locked IID-61 inputs.
 *
 * This module is a test seam, not an ingestion entry point. It deliberately calls the parser/builder
 * directly instead of the production bundle loader: the roster has governed sector absences and the
 * real IPD sector-population export is absent. No sector declaration is created and no production
 * ingestion gate is changed. The result is an in-memory read port, never a published dataset.
 *
 * The Phase 2 CSV is a separate review register. It controls which cells may appear as PRESENT; raw
 * XML values from quarantined or withheld rows are never copied into this projection.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { sha256Hex } from '../fundamentals/canonical';
import { buildManifest, type DatasetManifest } from '../fundamentals/manifest';
import type {
  DatasetContent,
  IssuerRecord,
  ListingRecord,
  SecurityRecord,
} from '../fundamentals/types';
import type { NumericObservation } from '../contracts/observation';
import { buildDatasetContent, type DatasetInputs } from '../ingestion/builder';
import { parseCsv, rowAsRecord } from '../ingestion/csv';
import type { FundamentalsReadPort } from '../port/fundamentalsReadPort';
import { snapshotFileHashes, snapshotFromContent } from '../port/localSnapshotStore';

export const LOCAL_REVIEW_REPOSITORY_ROOT = resolve(__dirname, '../../../..');
export const LOCAL_REVIEW_SCRATCH_DIR = join(
  LOCAL_REVIEW_REPOSITORY_ROOT,
  'outputs',
  'iid-61-phase3-2026-12-26',
  'scratch-input',
);
export const LOCAL_REVIEW_FIELD_DISPOSITIONS = join(
  LOCAL_REVIEW_REPOSITORY_ROOT,
  'outputs',
  'iid-61-phase2-2026-12-26',
  'phase2-field-dispositions-3050.csv',
);

const DATASET_SCHEMA = 'IIPS_INVESTMENT_FUNDAMENTALS_V5' as const;
const CONFLICT_DISPOSITION = 'QUARANTINED_ISSUER_RENDERED_VERSION_CONFLICT';
const SIGN_WARNING = 'QUARANTINE_POSITIVE_MAGNITUDE_SIGN';

export interface LocalReviewSnapshotOptions {
  /** Repository root override for an isolated rehearsal; defaults to this checkout. */
  readonly repositoryRoot?: string;
  /** Manifest audit timestamp; content identity does not depend on it. */
  readonly now?: string;
}

export interface LocalReviewCandidate {
  readonly issuer_id: string;
  readonly field: string;
  readonly candidate_value_inr: string;
  readonly candidate_value_xml_scale: string;
  readonly candidate_unit_xml_scale: string;
  readonly canonical_values_accepted: number;
}

export interface LocalReviewPreviewObservation {
  readonly inClearedView: boolean;
  readonly presence: 'PRESENT' | 'MISSING' | 'NOT_IN_PREVIEW';
  readonly value: number | null;
}

/** One locked Phase 2 row, with its isolated preview state and no raw withheld value. */
export interface LocalReviewFieldDisposition {
  readonly factRowNumber: number;
  readonly requestRowNumber: number;
  readonly symbol: string;
  readonly issuerId: string;
  readonly statement: string;
  readonly field: string;
  readonly scope: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly phase2ClearStatus: 'CLEARED' | 'NULL_RETAINED' | 'QUARANTINED';
  readonly phase2Disposition: string;
  readonly quarantineReasonCodes: readonly string[];
  readonly nullReasonCodes: readonly string[];
  readonly signRuleDisposition: string;
  readonly conflictQuarantine: boolean;
  readonly canonicalValuesAccepted: 0;
  readonly reviewOnly: true;
  readonly preview: LocalReviewPreviewObservation;
}

export interface LocalReviewSummary {
  readonly issuerCount: number;
  readonly periodCount: number;
  readonly fieldRowCount: number;
  readonly clearedCandidateRows: number;
  readonly presentObservations: number;
  readonly missingObservations: number;
  readonly nullRows: number;
  readonly quarantinedRows: number;
  readonly outsideClearedViewRows: number;
  readonly conflictIssuerCount: number;
  readonly signWarningRows: number;
  readonly canonicalValuesAccepted: 0;
  readonly authoritative: false;
}

export interface LocalReviewSnapshot {
  readonly content: DatasetContent;
  readonly manifest: DatasetManifest;
  readonly port: FundamentalsReadPort;
  readonly reviewRegister: readonly LocalReviewFieldDisposition[];
  readonly summary: LocalReviewSummary;
  readonly canonicalValuesAccepted: 0;
  readonly authoritative: false;
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object`);
  }
  return value as Record<string, unknown>;
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8')) as unknown;
}

function verifyFileHash(path: string, expected: string): void {
  const actual = sha256Hex(readFileSync(path, 'utf8'));
  if (actual !== expected) throw new Error(`locked input hash mismatch for ${path}`);
}

function requiredText(record: Record<string, string>, key: string): string {
  const value = record[key];
  if (value === undefined || value.trim() === '') throw new Error(`Phase 2 row is missing ${key}`);
  return value;
}

function rowNumber(record: Record<string, string>, key: string): number {
  const text = requiredText(record, key);
  if (!/^\d+$/.test(text)) throw new Error(`Phase 2 ${key} is not an integer`);
  return Number(text);
}

function codes(value: string | undefined): readonly string[] {
  return value === undefined || value === ''
    ? []
    : value.split(';').map((code) => code.trim()).filter((code) => code.length > 0);
}

function isConflictRow(row: Record<string, string>): boolean {
  return row.phase2_disposition === CONFLICT_DISPOSITION ||
    codes(row.phase2_quarantine_reason_codes).includes('RENDERED_VERSION_CONFLICT');
}

function candidateValueOf(row: {
  readonly candidate_value_inr: string;
  readonly candidate_value_xml_scale: string;
  readonly candidate_unit_xml_scale: string;
}): number {
  const unit = row.candidate_unit_xml_scale;
  const text = unit === 'INR_PER_SHARE' || unit === 'COUNT'
    ? row.candidate_value_xml_scale
    : row.candidate_value_inr;
  // Number('') would silently turn a blank into zero. Blank candidate values are never valid here.
  if (text === undefined || text.trim() === '') throw new Error(`cleared candidate ${unit} has a blank value`);
  const value = Number(text);
  if (!Number.isFinite(value)) throw new Error(`cleared candidate ${unit} is not finite`);
  return value;
}

function parseExpectedCandidates(value: unknown): readonly LocalReviewCandidate[] {
  if (!Array.isArray(value)) throw new Error('expected-candidates.json must contain an array');
  return value.map((entry, index) => {
    const row = asRecord(entry, `expected candidate ${index}`);
    if (row.canonical_values_accepted !== 0) {
      throw new Error(`expected candidate ${index} claims canonical admission`);
    }
    for (const key of [
      'issuer_id',
      'field',
      'candidate_value_inr',
      'candidate_value_xml_scale',
      'candidate_unit_xml_scale',
    ]) {
      if (typeof row[key] !== 'string') throw new Error(`expected candidate ${index} has invalid ${key}`);
    }
    return {
      issuer_id: row.issuer_id as string,
      field: row.field as string,
      candidate_value_inr: row.candidate_value_inr as string,
      candidate_value_xml_scale: row.candidate_value_xml_scale as string,
      candidate_unit_xml_scale: row.candidate_unit_xml_scale as string,
      canonical_values_accepted: 0,
    };
  });
}

function periodKey(
  issuerId: string,
  periodStart: string,
  periodEnd: string,
  scope: string,
  field: string,
): string {
  return `${issuerId}|${periodStart}|${periodEnd}|${scope}|${field}`;
}

function candidateKey(issuerId: string, field: string): string {
  return `${issuerId}|${field}`;
}

/**
 * Project the locked Phase 2 dispositions onto an in-memory dataset. Cleared rows must agree with
 * the filed numeric observation; every other row in the 54-issuer view must be blank/MISSING. A
 * conflict issuer is refused if it appears in the content at all.
 */
export function projectLocalReviewRegister(
  content: DatasetContent,
  dispositionsCsv: string,
  expectedCandidates?: readonly LocalReviewCandidate[],
): readonly LocalReviewFieldDisposition[] {
  const table = parseCsv(dispositionsCsv);
  const requiredColumns = [
    'fact_row_number',
    'request_row_number',
    'symbol',
    'issuer_id',
    'statement',
    'field',
    'scope',
    'period_start',
    'period_end',
    'phase2_clear_status',
    'phase2_disposition',
    'phase2_quarantine_reason_codes',
    'phase2_null_reason_codes',
    'sign_rule_disposition',
    'canonical_values_accepted',
  ];
  for (const column of requiredColumns) {
    if (!table.header.includes(column)) throw new Error(`Phase 2 CSV is missing column ${column}`);
  }
  const rows = table.rows.map((row) => rowAsRecord(table.header, row));
  // Quarantine is issuer-level: once any row establishes the rendered-version conflict, every row
  // for that issuer is outside the cleared view, including rows whose own disposition is NULL.
  const conflictIssuerIds = new Set(rows.filter(isConflictRow).map((row) => row.issuer_id));
  for (const issuer of content.issuers) {
    if (conflictIssuerIds.has(issuer.issuerId)) {
      throw new Error(`rendered-conflict issuer ${issuer.issuerId} leaked into the cleared content`);
    }
  }

  const hasExpectedCandidates = expectedCandidates !== undefined;
  const expectedByKey = new Map<string, LocalReviewCandidate>();
  if (expectedCandidates !== undefined) {
    for (const candidate of expectedCandidates) {
      if (candidate.canonical_values_accepted !== 0) throw new Error('expected candidate claims canonical admission');
      const key = candidateKey(candidate.issuer_id, candidate.field);
      if (expectedByKey.has(key)) throw new Error(`duplicate expected candidate ${key}`);
      expectedByKey.set(key, candidate);
    }
  }

  const issuerIds = new Set(content.issuers.map((issuer) => issuer.issuerId));
  const periods = new Map<string, (typeof content.periods)[number]>();
  for (const period of content.periods) {
    const key = periodKey(
      period.issuerId,
      period.period.periodStart,
      period.period.periodEnd,
      period.period.statementScope,
      '',
    );
    if (periods.has(key)) throw new Error(`duplicate preview period ${key}`);
    periods.set(key, period);
  }
  const clearedPeriodKeys = new Set<string>();
  const visitedExpected = new Set<string>();
  const register: LocalReviewFieldDisposition[] = [];

  for (const row of rows) {
    const issuerId = requiredText(row, 'issuer_id');
    const field = requiredText(row, 'field');
    const periodStart = requiredText(row, 'period_start');
    const periodEnd = requiredText(row, 'period_end');
    const scope = requiredText(row, 'scope');
    const symbol = requiredText(row, 'symbol');
    const clearStatus = row.phase2_clear_status;
    if (clearStatus !== 'CLEARED' && clearStatus !== 'NULL_RETAINED' && clearStatus !== 'QUARANTINED') {
      throw new Error(`unknown Phase 2 clear status ${JSON.stringify(clearStatus)}`);
    }
    if (row.canonical_values_accepted !== '0') throw new Error(`Phase 2 row ${row.fact_row_number} claims canonical admission`);
    const conflict = conflictIssuerIds.has(issuerId);
    if (conflict && clearStatus === 'CLEARED') throw new Error(`conflict issuer ${symbol} has a cleared row`);
    const signWarning = row.sign_rule_disposition === SIGN_WARNING;
    if (signWarning && clearStatus === 'CLEARED') throw new Error(`sign-warning row ${symbol}/${field} is cleared`);

    const key = periodKey(issuerId, periodStart, periodEnd, scope, field);
    const periodKeyWithoutField = periodKey(issuerId, periodStart, periodEnd, scope, '');
    const period = periods.get(periodKeyWithoutField);
    const inRoster = issuerIds.has(issuerId);
    let preview: LocalReviewPreviewObservation;

    if (conflict) {
      if (inRoster || period !== undefined) throw new Error(`conflict row ${symbol}/${field} is in the preview`);
      preview = { inClearedView: false, presence: 'NOT_IN_PREVIEW', value: null };
    } else if (!inRoster || period === undefined) {
      throw new Error(`non-conflict row ${symbol}/${field} is outside the cleared preview`);
    } else {
      const values = period.values as unknown as Readonly<Record<string, NumericObservation | undefined>>;
      const derived = period.derived as unknown as Readonly<Record<string, NumericObservation | undefined>>;
      const observation = values[field];
      if (observation === undefined) throw new Error(`preview cell ${key} is absent rather than MISSING`);
      if (clearStatus === 'CLEARED') {
        if (observation.presence !== 'PRESENT' || typeof observation.value !== 'number' || !Number.isFinite(observation.value)) {
          throw new Error(`cleared cell ${key} is not a finite PRESENT observation`);
        }
        const candidateKeyValue = candidateKey(issuerId, field);
        const expected = expectedByKey.get(candidateKeyValue);
        if (hasExpectedCandidates && expected === undefined) {
          throw new Error(`cleared row ${key} has no locked expected candidate`);
        }
        const expectedValue = candidateValueOf(expected ?? {
          candidate_value_inr: row.candidate_value_inr ?? '',
          candidate_value_xml_scale: row.candidate_value_xml_scale ?? '',
          candidate_unit_xml_scale: row.candidate_unit_xml_scale ?? '',
        });
        if (observation.value !== expectedValue) throw new Error(`cleared cell ${key} does not match its locked candidate`);
        preview = { inClearedView: true, presence: 'PRESENT', value: observation.value };
        clearedPeriodKeys.add(key);
        visitedExpected.add(candidateKeyValue);
      } else {
        if (observation.presence !== 'MISSING' || observation.value !== null) {
          throw new Error(`non-cleared cell ${key} is not blank/MISSING`);
        }
        const derivedObservation = derived[field];
        if (derivedObservation?.presence === 'PRESENT' && derivedObservation.value !== null) {
          throw new Error(`non-cleared cell ${key} leaks through a derived PRESENT value`);
        }
        if (hasExpectedCandidates && expectedByKey.has(candidateKey(issuerId, field))) {
          throw new Error(`non-cleared cell ${key} has a cleared expected candidate`);
        }
        preview = { inClearedView: true, presence: 'MISSING', value: null };
      }
    }

    register.push({
      factRowNumber: rowNumber(row, 'fact_row_number'),
      requestRowNumber: rowNumber(row, 'request_row_number'),
      symbol,
      issuerId,
      statement: requiredText(row, 'statement'),
      field,
      scope,
      periodStart,
      periodEnd,
      phase2ClearStatus: clearStatus,
      phase2Disposition: requiredText(row, 'phase2_disposition'),
      quarantineReasonCodes: codes(row.phase2_quarantine_reason_codes),
      nullReasonCodes: codes(row.phase2_null_reason_codes),
      signRuleDisposition: row.sign_rule_disposition ?? '',
      conflictQuarantine: conflict,
      canonicalValuesAccepted: 0,
      reviewOnly: true,
      preview,
    });
  }

  // No filed PRESENT value may be outside the explicitly cleared row set, even if a CSV row was
  // omitted or a new builder field appeared. This is a fail-closed isolation check.
  for (const period of content.periods) {
    const values = period.values as unknown as Readonly<Record<string, NumericObservation | undefined>>;
    for (const [field, observation] of Object.entries(values)) {
      const key = periodKey(
        period.issuerId,
        period.period.periodStart,
        period.period.periodEnd,
        period.period.statementScope,
        field,
      );
      if (observation?.presence === 'PRESENT' && observation.value !== null && !clearedPeriodKeys.has(key)) {
        throw new Error(`uncleared filed value leaked into preview cell ${key}`);
      }
    }
  }
  if (hasExpectedCandidates) {
    for (const key of expectedByKey.keys()) {
      if (!visitedExpected.has(key)) throw new Error(`locked expected candidate ${key} was not projected`);
    }
  }
  return register;
}

/** Compute counts from the register, never from a hand-written preview total. */
export function summarizeLocalReviewRegister(
  content: DatasetContent,
  register: readonly LocalReviewFieldDisposition[],
): LocalReviewSummary {
  const conflictSymbols = new Set(register.filter((row) => row.conflictQuarantine).map((row) => row.symbol));
  return {
    issuerCount: content.issuers.length,
    periodCount: content.periods.length,
    fieldRowCount: register.length,
    clearedCandidateRows: register.filter((row) => row.phase2ClearStatus === 'CLEARED').length,
    presentObservations: register.filter((row) => row.preview.presence === 'PRESENT').length,
    missingObservations: register.filter((row) => row.preview.presence === 'MISSING').length,
    nullRows: register.filter((row) => row.phase2ClearStatus === 'NULL_RETAINED').length,
    quarantinedRows: register.filter((row) => row.phase2ClearStatus === 'QUARANTINED').length,
    outsideClearedViewRows: register.filter((row) => !row.preview.inClearedView).length,
    conflictIssuerCount: conflictSymbols.size,
    signWarningRows: register.filter((row) => row.signRuleDisposition === SIGN_WARNING).length,
    canonicalValuesAccepted: 0,
    authoritative: false,
  };
}

function verifyScratchInputs(scratchDir: string): void {
  const manifest = asRecord(readJson(join(scratchDir, 'scratch-manifest.json')), 'scratch manifest');
  if (manifest.authoritative !== false || manifest.sectorPopulationFilePresent !== false) {
    throw new Error('scratch manifest is not explicitly non-authoritative with no population declaration');
  }
  const files = asRecord(manifest.files, 'scratch manifest files');
  for (const [name, expected] of Object.entries(files)) {
    if (name.includes('/') || name.includes('\\') || typeof expected !== 'string') {
      throw new Error(`invalid scratch manifest file entry ${name}`);
    }
    verifyFileHash(join(scratchDir, name), expected);
  }
  for (const name of ['roster.json', 'periods.csv', 'expected-candidates.json', 'scratch-provenance.json']) {
    if (typeof files[name] !== 'string') throw new Error(`scratch manifest does not pin ${name}`);
  }
  const provenance = asRecord(readJson(join(scratchDir, 'scratch-provenance.json')), 'scratch provenance');
  if (
    provenance.authoritative !== false ||
    provenance.canonical_values_accepted !== 0 ||
    provenance.sectorPopulationDeclaration !== null ||
    provenance.writerWriteInvoked !== false ||
    provenance.liveDataRootWritten !== false ||
    provenance.windowsDataRootWritten !== false
  ) {
    throw new Error('scratch provenance is not explicitly non-authoritative and write-free');
  }
  if (existsSync(join(scratchDir, 'sector-population.json'))) {
    throw new Error('the review projection must not contain a sector-population declaration');
  }
}

function verifyPhase2Dispositions(dispositionsPath: string): void {
  const sumsPath = join(dirname(dispositionsPath), 'SHA256SUMS.txt');
  const sums = readFileSync(sumsPath, 'utf8').split(/\r?\n/);
  const line = sums.find((entry) => entry.endsWith('  phase2-field-dispositions-3050.csv'));
  if (line === undefined) throw new Error('Phase 2 CSV is not pinned by SHA256SUMS.txt');
  const expected = line.trim().split(/\s+/)[0];
  if (expected === undefined) throw new Error('Phase 2 CSV hash is blank');
  verifyFileHash(dispositionsPath, expected);
  const manifest = asRecord(
    readJson(join(dirname(dispositionsPath), 'phase2-manifest.json')),
    'Phase 2 manifest',
  );
  const admission = asRecord(manifest.fieldAdmission, 'Phase 2 field admission');
  if (admission.canonicalValuesAccepted !== 0 || admission.installationReady !== false || admission.productionReady !== false) {
    throw new Error('Phase 2 manifest is not review-only and non-installed');
  }
}

function assertLockedBaseline(snapshot: LocalReviewSnapshot): void {
  const actual = snapshot.summary;
  const expected = {
    issuerCount: 54,
    periodCount: 54,
    fieldRowCount: 3050,
    clearedCandidateRows: 1777,
    presentObservations: 1777,
    missingObservations: 923,
    nullRows: 1031,
    quarantinedRows: 242,
    outsideClearedViewRows: 350,
    conflictIssuerCount: 7,
    signWarningRows: 6,
  } as const;
  for (const [key, value] of Object.entries(expected)) {
    if (actual[key as keyof typeof expected] !== value) {
      throw new Error(`locked review baseline mismatch for ${key}: ${String(actual[key as keyof typeof expected])} !== ${value}`);
    }
  }
  if (snapshot.content.issues.some((issue) => issue.severity === 'ERROR')) {
    throw new Error('the review builder returned an ERROR issue');
  }
  if (snapshot.content.issues.some((issue) => issue.code === 'SIGN_RULE_VIOLATION')) {
    throw new Error('the review builder returned a sign-rule issue');
  }
  let present = 0;
  let missing = 0;
  for (const period of snapshot.content.periods) {
    for (const observation of Object.values(period.values)) {
      if (observation?.presence === 'PRESENT' && observation.value !== null) present += 1;
      if (observation?.presence === 'MISSING' && observation.value === null) missing += 1;
    }
  }
  if (present !== expected.presentObservations || missing !== expected.missingObservations) {
    throw new Error(`preview observation partition mismatch: ${present} PRESENT / ${missing} MISSING`);
  }
}

/**
 * Build the personal non-production review snapshot. This function performs reads and in-memory
 * computation only; it never invokes the ingestion CLI, writer, installer, scorer, or a data root.
 */
export function createLocalReviewSnapshot(
  options: LocalReviewSnapshotOptions = {},
): LocalReviewSnapshot {
  const root = options.repositoryRoot ?? LOCAL_REVIEW_REPOSITORY_ROOT;
  const scratchDir = join(root, 'outputs', 'iid-61-phase3-2026-12-26', 'scratch-input');
  const dispositionsPath = join(
    root,
    'outputs',
    'iid-61-phase2-2026-12-26',
    'phase2-field-dispositions-3050.csv',
  );
  verifyScratchInputs(scratchDir);
  verifyPhase2Dispositions(dispositionsPath);

  const roster = asRecord(readJson(join(scratchDir, 'roster.json')), 'scratch roster');
  if (!Array.isArray(roster.issuers) || !Array.isArray(roster.securities) || !Array.isArray(roster.listings)) {
    throw new Error('scratch roster must contain issuers, securities and listings arrays');
  }
  const inputs: DatasetInputs = {
    datasetSchema: DATASET_SCHEMA,
    issuers: roster.issuers as IssuerRecord[],
    securities: roster.securities as SecurityRecord[],
    listings: roster.listings as ListingRecord[],
    corporateActions: [],
    prices: [],
    periodCsv: { name: 'periods.csv', text: readFileSync(join(scratchDir, 'periods.csv'), 'utf8') },
    operatingMetricsCsv: null,
    xbrlFiles: [],
  };
  const content = buildDatasetContent(inputs, { exactDecimalScaling: true });
  const dispositionsCsv = readFileSync(dispositionsPath, 'utf8');
  const expectedCandidates = parseExpectedCandidates(readJson(join(scratchDir, 'expected-candidates.json')));
  const reviewRegister = projectLocalReviewRegister(content, dispositionsCsv, expectedCandidates);
  const manifest = buildManifest(content, {
    provider: 'local-review-snapshot-test-only',
    licence: 'personal-non-production-review-only',
    now: options.now ?? new Date().toISOString(),
    importRunId: 'iid-61-local-review-snapshot',
    quality: 'partial',
    datasetSchema: content.datasetSchema,
    sourceRights: {
      state: 'UNKNOWN',
      basis: '',
      note: 'Personal single-user non-production review only; no rights or canonical admission asserted.',
    },
    files: snapshotFileHashes(content),
  });
  const port = snapshotFromContent(content, manifest);
  const snapshot: LocalReviewSnapshot = {
    content,
    manifest,
    port,
    reviewRegister,
    summary: summarizeLocalReviewRegister(content, reviewRegister),
    canonicalValuesAccepted: 0,
    authoritative: false,
  };
  assertLockedBaseline(snapshot);
  return snapshot;
}

/** Descriptive alias for callers that prefer a builder-style name. */
export const buildLocalReviewSnapshot = createLocalReviewSnapshot;
