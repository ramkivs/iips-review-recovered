/**
 * W11-DF — the governed real-issuer observation record for the Hospitality V3 engine (`HOSP-OBS-V1`).
 *
 * ## Why a record contract exists at all
 *
 * `PA-W11-VER-01` entry criterion `E-06` and exit criterion `V-09` require a *real-issuer observation set*,
 * and `W-R4` is open precisely because `operatingMetricRecords` is 0. The failure mode that keeps it open is
 * not a shortage of numbers: it is that "an observation" was never defined, so a plausible-looking table
 * could always be mistaken for one. This module defines it.
 *
 * An observation is admissible only when every one of these holds:
 *
 *  - it is a **real** issuer, identity-verified, in the **Hospitality** sector;
 *  - it covers a **12-month fiscal period** inside the acquisition window, aligned and unstale;
 *  - every input **traces to an archived source document** whose SHA-256 matches the file on disk;
 *  - nothing is estimated, imputed, interpolated or vendor-derived — those are rejected, not scored;
 *  - every absent input carries a **closed-vocabulary decision** (`Presence` / `MissingReason`), so absence is
 *    a statement rather than a zero;
 *  - the recorded engine output **reproduces** from the recorded inputs under the pinned calibration;
 *  - an **independent audit recomputation agrees exactly** (`audit.ts`).
 *
 * The vocabulary is not invented here. Values use the IID-0 `NumericObservation` / `Presence` / `MissingReason`
 * contract (`src/investment/contracts/observation.ts`) so that "reported", "nil by disclosure", "missing" and
 * "not applicable" keep the meanings the rest of the programme already refuses to blur.
 *
 * **Nothing in this module certifies, qualifies or admits anything.** It classifies records as admissible or
 * inadmissible; the corpus decides the count, and today the count is zero.
 */
import { createHash } from 'node:crypto';

import type { MissingReason, NumericObservation, Presence, SourceRef } from '../../investment/contracts/observation';

export const HOSPITALITY_OBSERVATION_SCHEMA = 'HOSP-OBS-V1' as const;
export const HOSPITALITY_ENGINE_ID = 'sector.hospitality' as const;
export const HOSPITALITY_ENGINE_VERSION = '3.0.0' as const;

/* ------------------------------------------------------------------ */
/* Closed vocabularies                                                 */
/* ------------------------------------------------------------------ */

/** The nine inputs the engine recognises. `demandQualityMix` is retained in the vocabulary so a record
 * sealed under v3.0.0 still parses, but it is no longer required — see `HOSPITALITY_REQUIRED_INPUT_FIELDS`. */
export const HOSPITALITY_INPUT_FIELDS = [
  'occupancy',
  'revpar',
  'revparGrowth',
  'gopMargin',
  'ebitdaMargin',
  'feeMix',
  'demandQualityMix',
  'debtEbitda',
  'roic',
] as const;

export type HospitalityInputField = (typeof HOSPITALITY_INPUT_FIELDS)[number];

/**
 * The eight inputs a v3.1.0 record must supply. `PA-W11-VER-02` retired `demandQualityMix`: no canonical
 * demand-quality metric exists and no issuer in the target universe discloses a quantified demand-segment
 * split, so the demandRevpar pillar is RevPAR at weight 1.0.
 *
 * The retired field stays in `HOSPITALITY_INPUT_FIELDS` so that the sealed IHCL-FY2026 record — extracted
 * and sealed under v3.0.0, when the field was still required — remains parseable and auditable. Removing it
 * from the vocabulary would make a truthful historical record unreadable, which is not the same thing as
 * making it wrong. Coverage is measured against this list, not that one.
 */
export const HOSPITALITY_REQUIRED_INPUT_FIELDS = HOSPITALITY_INPUT_FIELDS.filter(
  (field): field is Exclude<HospitalityInputField, 'demandQualityMix'> => field !== 'demandQualityMix',
);

/** Field → band family. `demandQualityMix` is retired (`PA-W11-VER-02`); it was never a band family. */
export const FIELD_TO_METRIC: Readonly<Record<HospitalityInputField, string>> = Object.freeze({
  occupancy: 'HM-005-occupancy',
  revpar: 'HM-007-revpar',
  revparGrowth: 'HM-009-revpar-growth',
  gopMargin: 'HM-008-gop',
  ebitdaMargin: 'HM-011-ebitda-margin',
  feeMix: 'HM-010-fee-mix',
  demandQualityMix: 'demand-quality-bands',
  debtEbitda: 'HM-003-leverage',
  roic: 'HM-012-roic',
});

export type DocumentKind = 'ANNUAL_REPORT' | 'RESULTS_RELEASE' | 'INVESTOR_PRESENTATION' | 'SEGMENT_NOTE' | 'REGULATORY_FILING';

export type PeriodEndKind = 'MONTH_END' | 'WEEK_END';

export type AuditStatus = 'NOT_SAMPLED' | 'PENDING' | 'PASS' | 'FAIL';

/** Closed rejection vocabulary. Every code names one way a record can be inadmissible. */
export type ObservationIssueCode =
  | 'SCHEMA_VERSION_UNSUPPORTED'
  | 'SECTOR_NOT_HOSPITALITY'
  | 'ENGINE_VERSION_MISMATCH'
  | 'CALIBRATION_DIGEST_MISMATCH'
  | 'LEI_SHAPE_INVALID'
  | 'IDENTITY_UNVERIFIED'
  | 'SYNTHETIC_RECORD'
  | 'PERIOD_MALFORMED'
  | 'PERIOD_NOT_TWELVE_MONTHS'
  | 'PERIOD_OUT_OF_WINDOW'
  | 'PERIOD_BEFORE_LATEST'
  | 'DUPLICATE_ISSUER_PERIOD'
  | 'DOCUMENT_MISSING'
  | 'DOCUMENT_HASH_MALFORMED'
  | 'DOCUMENT_HASH_MISMATCH'
  | 'DOCUMENT_ARCHIVE_MISSING'
  | 'SOURCE_REF_UNRESOLVED'
  | 'ESTIMATED_VALUE'
  | 'VENDOR_DERIVED_VALUE'
  | 'UNIT_MISSING'
  | 'UNIT_MISMATCH'
  | 'CURRENCY_MISMATCH'
  | 'METRIC_NOT_IN_CALIBRATION'
  | 'INPUT_WITHOUT_DECISION'
  | 'DECISION_CODE_UNKNOWN'
  | 'VALUE_OUT_OF_RANGE'
  | 'BUSINESS_MODEL_UNKNOWN'
  | 'OUTPUT_MISMATCH'
  | 'AUDIT_DISAGREEMENT'
  | 'DIGEST_MISMATCH';

export interface ObservationIssue {
  readonly code: ObservationIssueCode;
  readonly path: string;
  readonly detail: string;
}

/* ------------------------------------------------------------------ */
/* Record shape                                                        */
/* ------------------------------------------------------------------ */

export interface SourceDocument {
  readonly docId: string;
  readonly kind: DocumentKind;
  readonly title: string;
  readonly publisher: string;
  readonly publishedAt: string;
  readonly retrievedAt: string;
  /** Repository-relative path of the archived copy. A document that is not archived cannot be cited. */
  readonly archivePath: string;
  readonly sha256: string;
  readonly bytes: number;
  /** Page / note / table locator, so a reviewer can find the figure without reading the whole document. */
  readonly locator?: string;
}

export interface IssuerIdentity {
  readonly lei: string;
  readonly issuerId: string;
  readonly legalName: string;
  readonly sector: 'Hospitality';
  readonly subSegment: string;
  readonly businessModel: string;
  readonly reportingCurrency: string;
  readonly identitySourceRef: SourceRef;
  readonly identityVerifiedAt: string;
  readonly identityVerifiedBy: string;
}

export interface FiscalPeriod {
  readonly fiscalYear: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly periodEndKind: PeriodEndKind;
  readonly months: number;
  readonly basis: 'AS_FILED' | 'RESTATED';
  readonly filingRef: string;
  /** For a restatement: the period it supersedes, which must be the same period end. */
  readonly restatementOf?: string;
}

export interface InputObservation {
  readonly field: HospitalityInputField;
  readonly metricId: string;
  readonly unit: string;
  readonly observation: NumericObservation;
  /** Present when the value is derived (RevPAR = ADR × occupancy, margins from statements, …). */
  readonly derivation?: {
    readonly formula: string;
    readonly terms: readonly { readonly field: string; readonly value: number; readonly docRef: string }[];
  };
}

/**
 * One component that the methodology expected but the issuer did not disclose.
 *
 * The score is computed on whatever basis survived — the pillar still has a number — and this register is
 * what stops that number from being read as full coverage. Without it, a renormalised pillar and a fully
 * populated one are indistinguishable to every downstream reader.
 */
export interface AbsenceEntry {
  /** Pillar in `EngineOutputs.pillars` whose score was computed without this input. */
  readonly pillar: string;
  /** The input that is missing. */
  readonly missingInput: HospitalityInputField;
  /** What the pillar was actually scored on. Empty only when nothing usable remained. */
  readonly basisUsed: readonly HospitalityInputField[];
  /** The weight the missing input would have carried, so a reader can see what was renormalised away. */
  readonly expectedWeight: number;
  /** Closed-vocabulary reason, taken from the input's own decision. */
  readonly reason: MissingReason | null;
}

/** What fraction of the nine declared inputs the record actually supplies. */
export interface InputCoverage {
  readonly present: number;
  readonly required: number;
  readonly ratio: number;
  readonly missingFields: readonly HospitalityInputField[];
}

/**
 * A net-cash balance sheet is a *condition*, not a missing measurement. Where `debtEbitda` is negative the
 * record carries this block so that gross debt, net debt and the lease treatment stay separable and the
 * negative ratio is not read as a contradiction.
 */
export interface NetCashPosition {
  readonly marker: 'NET_CASH_POSITION';
  readonly grossDebt: number;
  readonly netDebt: number;
  readonly cashAndBalances: number;
  readonly netDebtToEbitda: number;
  /** Whether lease liabilities are inside `grossDebt`. Stated, never implied. */
  readonly leaseLiabilitiesIncluded: boolean;
  readonly leaseLiabilities: number;
  readonly currency: string;
  readonly note: string;
}

export interface EngineOutputs {
  readonly pillars: Readonly<Record<string, number>>;
  readonly composite: number;
  readonly notApplicable: readonly string[];
  /**
   * The composite computed on the inputs that are present, banded as usual. It is NOT capped — capping
   * would change a score that the calibration did not sanction changing. Retained for transparency; it is
   * a description of the score, not the recommendation.
   */
  readonly verdict: string;
  /**
   * The recommendation. It equals `verdict` only when every required input is present. When any is absent
   * it is the closed token `PARTIAL` — band names such as `Buy` are withheld entirely, because a complete
   * assessment is not available and no part of the verdict may imply one. `composite`, `verdict` and
   * `coverage` carry the score and the shortfall alongside it.
   */
  readonly qualifiedVerdict: string;
  readonly coverage: InputCoverage;
  readonly absences: readonly AbsenceEntry[];
  /** Present only when the leverage input is negative. */
  readonly netCash?: NetCashPosition;
  readonly inputDigest: string;
}

export interface AuditBlock {
  readonly sampled: boolean;
  readonly status: AuditStatus;
  readonly auditedAt: string | null;
  readonly auditedBy: string | null;
  readonly agreementPercent: number | null;
  readonly findings: readonly string[];
}

export interface HospitalityObservationRecord {
  readonly schema: typeof HOSPITALITY_OBSERVATION_SCHEMA;
  readonly recordId: string;
  readonly engineId: typeof HOSPITALITY_ENGINE_ID;
  readonly engineVersion: string;
  readonly calibrationDigest: string;
  readonly issuer: IssuerIdentity;
  readonly period: FiscalPeriod;
  readonly documents: readonly SourceDocument[];
  readonly inputs: readonly InputObservation[];
  readonly decisions: readonly {
    readonly field: HospitalityInputField;
    readonly presence: Presence;
    readonly reason: MissingReason | null;
    readonly note: string;
  }[];
  readonly outputs: EngineOutputs;
  readonly audit: AuditBlock;
  /** Set only by the self-test corpus. Such a record is never admissible, whatever else it looks like. */
  readonly synthetic?: boolean;
  readonly digest: string;
}

/* ------------------------------------------------------------------ */
/* Digest                                                              */
/* ------------------------------------------------------------------ */

/** Canonical JSON: object keys sorted, `undefined` dropped, non-finite numbers refused. */
export function canonicalObservationJson(value: unknown): string {
  const canonical = (input: unknown): string => {
    if (input === null || input === undefined) return 'null';
    if (typeof input === 'number') {
      if (!Number.isFinite(input)) throw new Error('a non-finite number cannot enter an observation digest');
      return JSON.stringify(input);
    }
    if (typeof input === 'boolean' || typeof input === 'string') return JSON.stringify(input);
    if (Array.isArray(input)) return `[${input.map(canonical).join(',')}]`;
    if (typeof input === 'object') {
      const record = input as Record<string, unknown>;
      const keys = Object.keys(record)
        .filter((key) => record[key] !== undefined)
        .sort();
      return `{${keys.map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(',')}}`;
    }
    throw new Error(`unsupported value in an observation: ${typeof input}`);
  };
  return canonical(value);
}

export function digestOfObservationRecord(record: Omit<HospitalityObservationRecord, 'digest'> | HospitalityObservationRecord): string {
  const { digest: _dropped, ...body } = record as HospitalityObservationRecord;
  return createHash('sha256').update(canonicalObservationJson(body)).digest('hex');
}

/** The digest of the inputs alone — what the engine actually saw, independent of its own output. */
export function digestOfInputs(inputs: readonly InputObservation[]): string {
  return createHash('sha256').update(canonicalObservationJson(inputs)).digest('hex');
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const LEI_SHAPE = /^[0-9A-Z]{18}[0-9]{2}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const CURRENCY = /^[A-Z]{3}$/;

export const isIsoDate = (value: unknown): value is string => typeof value === 'string' && ISO_DATE.test(value) && !Number.isNaN(Date.parse(value));

/** Whole months between two ISO dates, by calendar month, not by day count. */
export function monthsBetween(start: string, end: string): number {
  const from = new Date(`${start}T00:00:00Z`);
  const to = new Date(`${end}T00:00:00Z`);
  return (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth()) + 1;
}

export const observedValue = (input: InputObservation): number | null =>
  input.observation.presence === 'PRESENT' && typeof input.observation.value === 'number' ? input.observation.value : null;

export function inputOf(record: HospitalityObservationRecord, field: HospitalityInputField): InputObservation | undefined {
  return record.inputs.find((input) => input.field === field);
}
