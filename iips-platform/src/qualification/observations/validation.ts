/**
 * W11-DF — the observation validator.
 *
 * Validation is the only place a record becomes "admissible", and it is deliberately strict in the direction
 * that costs the programme the most: a record that cannot prove itself is rejected, never adjusted. The
 * checks run in the order a reviewer would run them —
 *
 *   1. **identity** — is this a real, identified, Hospitality issuer?
 *   2. **period** — is this a 12-month period inside the window and not stale?
 *   3. **provenance** — does every cited document exist, archived, with a matching hash?
 *   4. **values** — is each input a reported number with a unit, never an estimate or a vendor figure?
 *   5. **mapping** — does each input bind to a metric the pinned calibration declares?
 *   6. **reproduction** — does the recorded output recompute from the recorded inputs?
 *   7. **audit** — where sampled, did the independent recomputation agree?
 *
 * `synthetic: true` short-circuits everything: a self-test fixture is never admissible, whatever it proves
 * about the mechanism. That flag is what lets the pipeline be exercised without a single number entering the
 * evidence.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { HospitalityCalibrationProfileV3 } from '../../sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import {
  canonicalObservationJson,
  digestOfObservationRecord,
  HOSPITALITY_ENGINE_ID,
  HOSPITALITY_ENGINE_VERSION,
  HOSPITALITY_OBSERVATION_SCHEMA,
  isIsoDate,
  type HospitalityObservationRecord,
  type ObservationIssue,
  type ObservationIssueCode,
} from './hospitalityObservation';
import { alignPeriod, dataQualityIssues, type AcquisitionWindow } from './periodAlignment';
import { computeOutputs, metricAlignmentIssues, outputMismatches } from './engineMapping';

const LEI_SHAPE = /^[0-9A-Z]{18}[0-9]{2}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const CURRENCY = /^[A-Z]{3}$/;

export interface ValidationContext {
  readonly calibration: HospitalityCalibrationProfileV3;
  readonly window?: AcquisitionWindow;
  /** Repository root, so archive paths resolve the same way in the checker and in the tests. */
  readonly repoRoot: string;
}

export interface ValidationResult {
  readonly admissible: boolean;
  readonly issues: readonly ObservationIssue[];
  readonly synthetic: boolean;
}

const issue = (code: ObservationIssueCode, path: string, detail: string): ObservationIssue => ({ code, path, detail });

export function validateObservation(record: HospitalityObservationRecord, context: ValidationContext): ValidationResult {
  const issues: ObservationIssue[] = [];

  /* 0. Schema and engine pinning. */
  if (record.schema !== HOSPITALITY_OBSERVATION_SCHEMA) {
    issues.push(issue('SCHEMA_VERSION_UNSUPPORTED', 'schema', `"${String(record.schema)}" is not ${HOSPITALITY_OBSERVATION_SCHEMA}`));
  }
  if (record.engineId !== HOSPITALITY_ENGINE_ID) {
    issues.push(issue('SECTOR_NOT_HOSPITALITY', 'engineId', `"${String(record.engineId)}" is not ${HOSPITALITY_ENGINE_ID}`));
  }
  if (record.engineVersion !== HOSPITALITY_ENGINE_VERSION) {
    issues.push(issue('ENGINE_VERSION_MISMATCH', 'engineVersion', `"${String(record.engineVersion)}" is not ${HOSPITALITY_ENGINE_VERSION}`));
  }
  const expectedCalibrationDigest = calibrationDigest(context.calibration);
  if (record.calibrationDigest !== expectedCalibrationDigest) {
    issues.push(
      issue(
        'CALIBRATION_DIGEST_MISMATCH',
        'calibrationDigest',
        `record cites ${String(record.calibrationDigest).slice(0, 12)}…, calibration is ${expectedCalibrationDigest.slice(0, 12)}…`,
      ),
    );
  }

  /* 1. Identity. */
  if (record.issuer.sector !== 'Hospitality') {
    issues.push(issue('SECTOR_NOT_HOSPITALITY', 'issuer.sector', `"${String(record.issuer.sector)}"`));
  }
  if (typeof record.issuer.lei !== 'string' || !LEI_SHAPE.test(record.issuer.lei)) {
    issues.push(issue('LEI_SHAPE_INVALID', 'issuer.lei', `"${String(record.issuer.lei)}" is not a 20-character LEI-shaped identifier`));
  }
  if (
    typeof record.issuer.identityVerifiedAt !== 'string' ||
    !isIsoDate(record.issuer.identityVerifiedAt) ||
    typeof record.issuer.identityVerifiedBy !== 'string' ||
    record.issuer.identityVerifiedBy.trim().length === 0
  ) {
    issues.push(issue('IDENTITY_UNVERIFIED', 'issuer', 'issuer identity carries no dated, named verification'));
  }
  /* The identity must be backed by a document, not by an assertion. */
  const identityKind = record.issuer.identitySourceRef?.kind;
  if (identityKind !== 'FILING' && identityKind !== 'DATASET') {
    issues.push(issue('IDENTITY_UNVERIFIED', 'issuer.identitySourceRef', `identity is sourced to "${String(identityKind)}", not to a filing`));
  }
  if (typeof record.issuer.identitySourceRef?.ref !== 'string' || record.issuer.identitySourceRef.ref.length === 0) {
    issues.push(issue('IDENTITY_UNVERIFIED', 'issuer.identitySourceRef.ref', 'identity source reference is empty'));
  }
  if (typeof record.issuer.reportingCurrency !== 'string' || !CURRENCY.test(record.issuer.reportingCurrency)) {
    issues.push(issue('CURRENCY_MISMATCH', 'issuer.reportingCurrency', `"${String(record.issuer.reportingCurrency)}" is not an ISO-4217 code`));
  }

  /* 2. Period. */
  issues.push(...alignPeriod(record, context.window));

  /* 3. Provenance. */
  if (record.documents.length === 0) {
    issues.push(issue('DOCUMENT_MISSING', 'documents', 'an observation with no archived document is an assertion'));
  }
  const docIds = new Set<string>();
  for (const document of record.documents) {
    if (docIds.has(document.docId)) issues.push(issue('DOCUMENT_MISSING', `documents.${document.docId}`, 'duplicate docId'));
    docIds.add(document.docId);
    if (!SHA256.test(document.sha256)) {
      issues.push(issue('DOCUMENT_HASH_MALFORMED', `documents.${document.docId}.sha256`, `"${String(document.sha256)}"`));
    }
    if (typeof document.bytes !== 'number' || document.bytes <= 0) {
      issues.push(issue('DOCUMENT_MISSING', `documents.${document.docId}.bytes`, 'byte count is not recorded'));
    }
    if (!isIsoDate(document.publishedAt) || !isIsoDate(document.retrievedAt)) {
      issues.push(issue('DOCUMENT_MISSING', `documents.${document.docId}`, 'publication or retrieval date is malformed'));
    }
    const archive = resolve(context.repoRoot, document.archivePath);
    if (!existsSync(archive)) {
      issues.push(issue('DOCUMENT_ARCHIVE_MISSING', `documents.${document.docId}.archivePath`, `${document.archivePath} is not in the repository`));
    } else {
      const actual = createHash('sha256').update(readFileSync(archive)).digest('hex');
      if (actual !== document.sha256) {
        issues.push(issue('DOCUMENT_HASH_MISMATCH', `documents.${document.docId}.sha256`, `archive hashes to ${actual.slice(0, 12)}…, record says ${document.sha256.slice(0, 12)}…`));
      }
    }
  }

  for (const input of record.inputs) {
    const sourceRef = input.observation.source?.ref;
    if (typeof sourceRef === 'string' && input.observation.presence === 'PRESENT' && input.observation.source?.kind === 'FILING' && !docIds.has(sourceRef)) {
      issues.push(issue('SOURCE_REF_UNRESOLVED', `inputs.${input.field}.source.ref`, `"${sourceRef}" is not among the archived documents`));
    }
    if (input.derivation !== undefined) {
      for (const term of input.derivation.terms) {
        if (!docIds.has(term.docRef)) issues.push(issue('SOURCE_REF_UNRESOLVED', `inputs.${input.field}.derivation`, `term "${term.field}" cites "${term.docRef}"`));
      }
    }
  }

  /* 4. Values and decisions. */
  if (!record.inputs.some((input) => input.observation.presence === 'PRESENT')) {
    issues.push(issue('INPUT_WITHOUT_DECISION', 'inputs', 'a record with no present input scores nothing and is not an observation'));
  }
  issues.push(...dataQualityIssues(record));

  const decisionFields = new Set(record.decisions.map((decision) => decision.field));
  for (const input of record.inputs) {
    if (input.observation.presence !== 'PRESENT' && !decisionFields.has(input.field)) {
      issues.push(issue('INPUT_WITHOUT_DECISION', `inputs.${input.field}`, `presence ${input.observation.presence} with no recorded decision`));
    }
    if (input.observation.presence !== 'PRESENT' && (input.observation.reason === undefined || input.observation.reason === null)) {
      issues.push(issue('DECISION_CODE_UNKNOWN', `inputs.${input.field}.reason`, 'absence carries no closed-vocabulary reason'));
    }
  }

  /* 5. Mapping. */
  const mappingIssues = metricAlignmentIssues(record, context.calibration);
  issues.push(...mappingIssues);

  /* 6. Reproduction — skipped when the record names a model or metric the calibration cannot score, because
        the engine would throw and a throw is not a verdict. */
  const unscorable = mappingIssues.some((entry) => entry.code === 'BUSINESS_MODEL_UNKNOWN' || entry.code === 'METRIC_NOT_IN_CALIBRATION');
  if (!unscorable) {
    try {
      const computed = computeOutputs(record, context.calibration);
      for (const mismatch of outputMismatches(record.outputs, computed)) {
        issues.push(issue('OUTPUT_MISMATCH', 'outputs', mismatch));
      }
    } catch (error) {
      issues.push(issue('OUTPUT_MISMATCH', 'outputs', `the engine refused the record: ${error instanceof Error ? error.message : String(error)}`));
    }
  }

  /* 7. Digest and audit. */
  if (record.digest !== digestOfObservationRecord(record)) {
    issues.push(issue('DIGEST_MISMATCH', 'digest', 'the record digest does not describe the record'));
  }
  if (record.audit.status === 'FAIL') {
    issues.push(issue('AUDIT_DISAGREEMENT', 'audit', record.audit.findings.join('; ') || 'audit failed'));
  }

  /* A synthetic fixture is never admissible — that is the whole point of flagging it. */
  if (record.synthetic === true) {
    issues.push(issue('SYNTHETIC_RECORD', 'synthetic', 'a self-test fixture may prove the mechanism but may never enter the evidence'));
  }

  return { admissible: issues.length === 0, issues, synthetic: record.synthetic === true };
}

/** Content digest of the calibration file, used to pin the record to the exact calibration bytes. */
export function calibrationDigest(calibration: HospitalityCalibrationProfileV3): string {
  /* Canonical (key-sorted) so the digest survives a reformat and still pins the values. */
  return createHash('sha256').update(canonicalObservationJson(calibration)).digest('hex');
}
