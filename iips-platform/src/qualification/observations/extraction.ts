/**
 * W11-DI — the hospitality extraction protocol and observation sealing rules.
 *
 * ## Where this sits
 *
 * `W11-DF` defined what an observation *is*; `W11-DG` showed none could be obtained from this environment;
 * `W11-DH` built the offline door and nobody has walked through it. This module answers the next question:
 * **once a document is in the archive, how does a printed figure become an input that survives a reviewer?**
 *
 * The answer is a page-level extraction record. It says: *this value, printed with this unit on this page, at
 * this locator, quoted exactly as printed, taken from a document whose bytes hash to this digest.* Everything in
 * that sentence is checkable, and each part is checked:
 *
 * | Claim | Check |
 * | :--- | :--- |
 * | "this document" | the cited `docId` must be an archived document, and its bytes must still hash to the pinned digest |
 * | "this page" | the page must exist in the document's text (a page that is not there is a fabricated citation) |
 * | "at this locator" | the locator must be present, so a reviewer can find it without reading 200 pages |
 * | "quoted exactly" | the quote must appear verbatim on that page, once whitespace is normalised |
 * | "with this unit" | the printed unit must be a governed one, and it must match the engine's unit for the field |
 * | "this value" | the normalised value must equal `parse(printedValue) × unit scale`, so a re-typed digit is caught |
 *
 * ## Derivations are declared, not improvised
 *
 * Seven of the nine inputs are usually computed rather than printed: RevPAR from room revenue and room-nights,
 * margins from a numerator and a revenue denominator, leverage from net debt and EBITDA. Computing them by hand
 * and typing the answer is exactly how a corpus acquires numbers nobody can reproduce. So a derived input must
 * name a **registered formula**, and every term must itself carry a page, a locator and a quote. The validator
 * recomputes the formula from the terms and rejects the record if the declared value differs.
 *
 * Two consequences worth stating: `demandQualityMix` has **no** registered derivation, because the calibration
 * reads a single reported mix percentage and there is no defensible arithmetic to invent — a derived value for
 * that field is refused rather than accommodated. And a formula nobody registered cannot be used, no matter how
 * plausible it looks, because `DERIVATION_NOT_DEFINED` is a closed door.
 *
 * ## Absence is a decision, never a zero
 *
 * An input with no extraction must carry a decision from the IID-0 vocabulary (`MISSING` + a reason,
 * `NOT_APPLICABLE` + a reason, `NIL_BY_DISCLOSURE` with the source's wording). "Not extracted yet" is
 * **not** an admissible state for a sealed record: sealing with an unexplained gap fails, because the seal's
 * whole promise is that the record is complete-or-explicit.
 *
 * ## What a seal is
 *
 * Sealing produces two things: the `HOSP-OBS-V1` record `W11-DF` already defines, and an `HOSP-OBS-SEAL-V1`
 * block carrying three digests — the document set, the extraction set, and a provenance digest over both plus
 * the record's own digest. `verifySeal` recomputes all three; an observation edited after sealing fails even if
 * every field still looks plausible, because the record digest is inside the provenance digest.
 *
 * Nothing here certifies, admits or scores on its own: the sealed record still has to pass `validateObservation`,
 * and a synthetic seal is rejected with `SYNTHETIC_RECORD` exactly like a synthetic fixture.
 */
import { createHash } from 'node:crypto';

import type { MissingReason, NumericObservation, Presence } from '../../investment/contracts/observation';
import type { HospitalityCalibrationProfileV3 } from '../../sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { auditRecord } from './audit';
import { computeOutputs } from './engineMapping';
import {
  canonicalObservationJson,
  digestOfObservationRecord,
  HOSPITALITY_ENGINE_ID,
  HOSPITALITY_ENGINE_VERSION,
  HOSPITALITY_OBSERVATION_SCHEMA,
  type FiscalPeriod,
  type HospitalityInputField,
  type HospitalityObservationRecord,
  type InputObservation,
  type IssuerIdentity,
  type ObservationIssue,
  type ObservationIssueCode,
  type SourceDocument,
} from './hospitalityObservation';
import { calibrationDigest } from './validation';

export const EXTRACTION_SCHEMA = 'HOSP-EXT-V1' as const;
export const SEAL_SCHEMA = 'HOSP-OBS-SEAL-V1' as const;

/** Absolute tolerance for a recomputed derivation. Values here are ratios and percentages, not money. */
export const DERIVATION_TOLERANCE = 1e-6;

/* ------------------------------------------------------------------ */
/* Units                                                               */
/* ------------------------------------------------------------------ */

/** The units a document can print. Closed: a unit the protocol does not know cannot be normalised. */
export type RawUnit = 'PERCENT' | 'INR' | 'INR_MILLION' | 'INR_CRORE' | 'TIMES' | 'COUNT';

export interface UnitRule {
  /** Multiplier applied to the printed number to reach the base unit (INR, count, percentage point). */
  readonly scale: number;
  /** Base unit after scaling. */
  readonly canonical: string;
  readonly label: string;
}

export const UNIT_TABLE: Readonly<Record<RawUnit, UnitRule>> = Object.freeze({
  PERCENT: { scale: 1, canonical: '%', label: 'percent' },
  INR: { scale: 1, canonical: 'INR', label: 'rupees (absolute)' },
  INR_MILLION: { scale: 1_000_000, canonical: 'INR', label: 'rupees in millions' },
  INR_CRORE: { scale: 10_000_000, canonical: 'INR', label: 'rupees in crores' },
  TIMES: { scale: 1, canonical: 'x', label: 'multiple' },
  COUNT: { scale: 1, canonical: 'count', label: 'count' },
});

/** The unit each engine input must carry in the sealed record — the contract `dataQualityIssues` enforces. */
export const ENGINE_UNIT: Readonly<Record<HospitalityInputField, string>> = Object.freeze({
  occupancy: '%',
  revpar: 'INR/room',
  revparGrowth: '%',
  gopMargin: '%',
  ebitdaMargin: '%',
  feeMix: '%',
  demandQualityMix: '%',
  debtEbitda: 'x',
  roic: '%',
});

export const ENGINE_METRIC: Readonly<Record<HospitalityInputField, string>> = Object.freeze({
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

/* ------------------------------------------------------------------ */
/* Derivations                                                         */
/* ------------------------------------------------------------------ */

export interface DerivationTerm {
  readonly term: string;
  /** The number exactly as printed, including thousands separators. */
  readonly printedValue: string;
  readonly unit: RawUnit;
  readonly page: number;
  readonly locator: string;
  readonly quote: string;
}

export interface DerivationSpec {
  readonly field: HospitalityInputField;
  /** Readable identity of the rule, stable across records. */
  readonly formula: string;
  /** The arithmetic in words, so a reviewer can check it without reading code. */
  readonly expression: string;
  readonly terms: readonly string[];
  readonly outputUnit: string;
  readonly note: string;
  /** Terms arrive already scaled to base units (INR, count, percentage point). */
  readonly compute: (terms: Readonly<Record<string, number>>) => number;
}

const ratio = (numerator: number, denominator: number): number => {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return Number.NaN;
  return numerator / denominator;
};

export const DERIVATIONS: readonly DerivationSpec[] = Object.freeze([
  {
    field: 'occupancy',
    formula: 'occupancy = roomNightsSold ÷ roomNightsAvailable × 100',
    expression: '(room-nights sold / room-nights available) × 100',
    terms: ['roomNightsSold', 'roomNightsAvailable'],
    outputUnit: '%',
    note: 'Rooms sold over rooms available for the same period. A 52/53-week year must use its own night count, not 365.',
    compute: (terms) => ratio(terms.roomNightsSold, terms.roomNightsAvailable) * 100,
  },
  {
    field: 'revpar',
    formula: 'revpar = roomRevenue ÷ roomNightsAvailable',
    expression: 'rooms revenue / room-nights available',
    terms: ['roomRevenue', 'roomNightsAvailable'],
    outputUnit: 'INR/room',
    note: 'Revenue per available room. Dividing by rooms available — not rooms sold — is what distinguishes RevPAR from ADR.',
    compute: (terms) => ratio(terms.roomRevenue, terms.roomNightsAvailable),
  },
  {
    field: 'revparGrowth',
    formula: 'revparGrowth = (revpar ÷ priorRevpar − 1) × 100',
    expression: '((current RevPAR / prior-period RevPAR) − 1) × 100',
    terms: ['revpar', 'priorRevpar'],
    outputUnit: '%',
    note: 'Growth needs both periods. An issuer that reports growth only as a printed percentage should record it as a direct extraction instead.',
    compute: (terms) => (ratio(terms.revpar, terms.priorRevpar) - 1) * 100,
  },
  {
    field: 'gopMargin',
    formula: 'gopMargin = grossOperatingProfit ÷ totalRevenue × 100',
    expression: '(gross operating profit / total revenue) × 100',
    terms: ['grossOperatingProfit', 'totalRevenue'],
    outputUnit: '%',
    note: 'GOP is a hotel-level measure; the denominator must be the revenue the issuer pairs it with, not group revenue of a different scope.',
    compute: (terms) => ratio(terms.grossOperatingProfit, terms.totalRevenue) * 100,
  },
  {
    field: 'ebitdaMargin',
    formula: 'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    expression: '(EBITDA / total revenue) × 100',
    terms: ['ebitda', 'totalRevenue'],
    outputUnit: '%',
    note: 'EBITDA as the issuer defines it. A different definition is a different number and must be recorded as such, not reconciled silently.',
    compute: (terms) => ratio(terms.ebitda, terms.totalRevenue) * 100,
  },
  {
    field: 'feeMix',
    formula: 'feeMix = feeBasedRevenue ÷ totalRevenue × 100',
    expression: '(fee-based revenue / total revenue) × 100',
    terms: ['feeBasedRevenue', 'totalRevenue'],
    outputUnit: '%',
    note: 'Management and franchise income over total revenue. The segment note usually states the numerator; a silently recomputed one is refused.',
    compute: (terms) => ratio(terms.feeBasedRevenue, terms.totalRevenue) * 100,
  },
  {
    field: 'debtEbitda',
    formula: 'debtEbitda = netDebt ÷ ebitda',
    expression: 'net debt / EBITDA',
    terms: ['netDebt', 'ebitda'],
    outputUnit: 'x',
    note: 'Net, not gross, when the issuer states net debt; the covenant basis in the notes should be quoted so the difference is visible.',
    compute: (terms) => ratio(terms.netDebt, terms.ebitda),
  },
  {
    field: 'roic',
    formula: 'roic = nopat ÷ investedCapital × 100',
    expression: '(NOPAT / invested capital) × 100',
    terms: ['nopat', 'investedCapital'],
    outputUnit: '%',
    note: 'NOPAT over invested capital. Where an issuer reports a different capital base, the quoted basis is the record and the difference is stated.',
    compute: (terms) => ratio(terms.nopat, terms.investedCapital) * 100,
  },
]);

/**
 * `demandQualityMix` deliberately has no derivation.
 *
 * The calibration scores a single reported mix percentage; there is no arithmetic connecting two printed
 * figures to it that would not be an invention. Recording the gap is cheaper than defending a formula nobody
 * can check.
 */
export const DERIVATION_GAPS: readonly { readonly field: HospitalityInputField; readonly reason: string }[] = Object.freeze([
  {
    field: 'demandQualityMix',
    reason: 'the calibration scores a reported mix percentage; no arithmetic connects printed figures to it without inventing a definition',
  },
]);

export const derivationFor = (field: HospitalityInputField): DerivationSpec | undefined => DERIVATIONS.find((spec) => spec.field === field);

/* ------------------------------------------------------------------ */
/* Extraction record                                                   */
/* ------------------------------------------------------------------ */

export type ExtractionMethod = 'DIRECT' | 'DERIVED';

export interface ExtractionRecord {
  readonly schema: typeof EXTRACTION_SCHEMA;
  readonly extractionId: string;
  /** The archived document this figure was read from. */
  readonly docId: string;
  /** The document's bytes as they hashed when the figure was read. An edit invalidates the extraction. */
  readonly documentSha256: string;
  readonly field: HospitalityInputField;
  readonly method: ExtractionMethod;
  readonly page: number;
  readonly locator: string;
  /** The line exactly as printed, whitespace aside. */
  readonly quote: string;
  readonly printedValue: string;
  readonly unit: RawUnit;
  /** Normalised value: printed number × unit scale. */
  readonly value: number;
  /** For DERIVED: the registered formula and its quoted terms. */
  readonly derivation?: {
    readonly formula: string;
    readonly terms: readonly DerivationTerm[];
  };
  readonly extractedBy: string;
  readonly extractedAt: string;
  /** Marks an extraction taken from the self-test corpus. Such a record can never be evidence. */
  readonly synthetic?: boolean;
}

export type ExtractionCode =
  | 'EXTRACTION_SCHEMA_UNSUPPORTED'
  | 'EXTRACTION_ID_MISSING'
  | 'EXTRACTOR_UNNAMED'
  | 'FIELD_UNKNOWN'
  | 'METRIC_MISMATCH'
  | 'DOCUMENT_NOT_CITED'
  | 'DOCUMENT_ARCHIVE_MISSING'
  | 'DOCUMENT_HASH_MISMATCH'
  | 'PAGE_OUT_OF_RANGE'
  | 'PAGE_NOT_FOUND'
  | 'LOCATOR_MISSING'
  | 'QUOTE_MISSING'
  | 'QUOTE_NOT_FOUND'
  | 'PRINTED_UNIT_UNKNOWN'
  | 'UNIT_MISMATCH'
  | 'VALUE_UNPARSEABLE'
  | 'VALUE_PARSE_MISMATCH'
  | 'METHOD_MISMATCH'
  | 'DERIVATION_NOT_DEFINED'
  | 'DERIVATION_TERM_MISSING'
  | 'DERIVATION_MISMATCH'
  | 'DUPLICATE_FIELD_EXTRACTION'
  | 'SYNTHETIC_SOURCE';

export interface ExtractionFinding {
  readonly code: ExtractionCode;
  readonly extractionId: string;
  readonly detail: string;
  /** `REJECT` blocks sealing; `WARN` is recorded and surfaced by the seal. */
  readonly severity: 'REJECT' | 'WARN';
}

export interface ExtractionContext {
  /** Archived documents the sealing record will cite. */
  readonly documents: readonly SourceDocument[];
  /** Bytes of an archived file, so the pinned hash can be re-checked. */
  readonly readBytes: (archivePath: string) => Buffer | null;
  /**
   * Page text of an archived document, one entry per page, or `null` when the document is not text-extractable.
   * Without it a quote cannot be machine-verified, which the seal records rather than hides.
   */
  readonly pageText: (archivePath: string) => readonly string[] | null;
}

const sha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

/** The one path no admissible extraction may come from. */
export const SELF_TEST_PATH = /(^|\/)self-test-corpus\//;

const normalise = (text: string): string => text.replace(/\s+/g, ' ').trim();

/**
 * Parse a printed number.
 *
 * Accepts what filings actually print: thousands separators, a leading sign, either the hyphen-minus or the
 * typographic minus an annual report typesets, and the accounting convention where a bracketed figure is a
 * negative — `(1,234)` is −1,234, and silently reading it as +1,234 would flatter an issuer's loss.
 */
export function parsePrinted(printed: string): number {
  const raw = String(printed).trim();
  const bracketed = /^\((.*)\)$/.test(raw);
  const cleaned = (bracketed ? raw.slice(1, -1) : raw).replace(/[,\s\u00a0\u2009]/g, '').replace(/[\u2212\u2013\u2014]/g, '-');
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(cleaned)) return Number.NaN;
  const value = Number(cleaned);
  return bracketed ? -Math.abs(value) : value;
}

/** Split a text archive into pages on `=== PAGE n ===` markers. Returns null when there are no markers. */
export function splitPages(text: string): readonly string[] | null {
  const marker = /^=== PAGE (\d+) ===$/gm;
  const positions: { page: number; index: number }[] = [];
  for (let match = marker.exec(text); match !== null; match = marker.exec(text)) {
    positions.push({ page: Number(match[1]), index: match.index });
  }
  if (positions.length === 0) return null;
  const pages: string[] = [];
  for (let i = 0; i < positions.length; i += 1) {
    const start = positions[i].index + text.slice(positions[i].index).indexOf('\n') + 1;
    const end = i + 1 < positions.length ? positions[i + 1].index : text.length;
    pages[positions[i].page] = text.slice(start, end);
  }
  return pages;
}

/* ------------------------------------------------------------------ */
/* Extraction validation                                               */
/* ------------------------------------------------------------------ */

export function validateExtraction(record: ExtractionRecord, context: ExtractionContext): ExtractionFinding[] {
  const findings: ExtractionFinding[] = [];
  const id = typeof record.extractionId === 'string' && record.extractionId.length > 0 ? record.extractionId : '<unnamed>';
  const reject = (code: ExtractionCode, detail: string): void => void findings.push({ code, extractionId: id, detail, severity: 'REJECT' });
  const warn = (code: ExtractionCode, detail: string): void => void findings.push({ code, extractionId: id, detail, severity: 'WARN' });

  if (record.schema !== EXTRACTION_SCHEMA) reject('EXTRACTION_SCHEMA_UNSUPPORTED', `"${String(record.schema)}" is not ${EXTRACTION_SCHEMA}`);
  if (typeof record.extractionId !== 'string' || record.extractionId.trim().length === 0) reject('EXTRACTION_ID_MISSING', 'an extraction with no id cannot be audited');
  if (typeof record.extractedBy !== 'string' || record.extractedBy.trim().length === 0) reject('EXTRACTOR_UNNAMED', 'nobody is accountable for this reading');
  if (!(record.field in ENGINE_METRIC)) {
    reject('FIELD_UNKNOWN', `"${String(record.field)}" is not one of the nine engine inputs`);
    return findings;
  }

  /* 1. The document. */
  const document = context.documents.find((entry) => entry.docId === record.docId);
  if (document === undefined) {
    reject('DOCUMENT_NOT_CITED', `"${String(record.docId)}" is not among the archived documents`);
    return findings;
  }
  if (record.documentSha256 !== document.sha256) {
    reject('DOCUMENT_HASH_MISMATCH', `extraction pins ${String(record.documentSha256).slice(0, 12)}…, the record cites ${document.sha256.slice(0, 12)}…`);
  }
  const bytes = context.readBytes(document.archivePath);
  if (bytes === null) {
    reject('DOCUMENT_ARCHIVE_MISSING', `${document.archivePath} is not on disk`);
  } else if (sha256(bytes) !== document.sha256) {
    reject('DOCUMENT_HASH_MISMATCH', `${document.archivePath} now hashes to ${sha256(bytes).slice(0, 12)}…, the record cites ${document.sha256.slice(0, 12)}…`);
  }

  /* 2. The page and the quote. */
  const pages = context.pageText(document.archivePath);
  if (pages === null) {
    warn('PAGE_NOT_FOUND', `${document.archivePath} has no page text, so the quote cannot be machine-verified; a text sidecar would close this`);
  } else {
    if (!Number.isInteger(record.page) || record.page < 1) reject('PAGE_OUT_OF_RANGE', `page ${String(record.page)}`);
    else if (pages[record.page] === undefined) reject('PAGE_NOT_FOUND', `page ${record.page} does not exist in a document with pages ${Object.keys(pages).join(', ')}`);
    else if (typeof record.quote !== 'string' || normalise(record.quote).length === 0) reject('QUOTE_MISSING', 'a value with no quoted line cannot be checked against the page');
    else if (!normalise(pages[record.page]).includes(normalise(record.quote))) {
      reject('QUOTE_NOT_FOUND', `the quoted line does not appear on page ${record.page}`);
    }
  }
  if (typeof record.locator !== 'string' || record.locator.trim().length === 0) reject('LOCATOR_MISSING', 'a reviewer must be able to find the figure without reading the whole document');

  /* 3. The printed value and its unit. */
  if (!(record.unit in UNIT_TABLE)) reject('PRINTED_UNIT_UNKNOWN', `"${String(record.unit)}" is not a governed unit`);
  const parsed = parsePrinted(record.printedValue);
  if (!Number.isFinite(parsed)) {
    reject('VALUE_UNPARSEABLE', `"${String(record.printedValue)}" is not a number`);
  } else if (record.unit in UNIT_TABLE) {
    const normalised = parsed * UNIT_TABLE[record.unit].scale;
    if (!Number.isFinite(record.value) || Math.abs(normalised - record.value) > 1e-9) {
      reject('VALUE_PARSE_MISMATCH', `printed "${record.printedValue}" ${record.unit} normalises to ${normalised}, the record says ${String(record.value)}`);
    }
  }
  const expectedUnit = ENGINE_UNIT[record.field];
  const isRightUnit =
    expectedUnit === '%' ? record.unit === 'PERCENT' : expectedUnit === 'x' ? record.unit === 'TIMES' : ['INR', 'INR_MILLION', 'INR_CRORE'].includes(record.unit);
  if (record.unit in UNIT_TABLE && !isRightUnit) {
    reject('UNIT_MISMATCH', `${record.field} requires ${expectedUnit}, the extraction carries ${record.unit}`);
  }

  /* 4. Method and derivation. */
  if (record.method === 'DERIVED') {
    const spec = derivationFor(record.field);
    if (spec === undefined) {
      reject('DERIVATION_NOT_DEFINED', `no derivation is registered for ${record.field}; record it as a direct extraction if the issuer prints it`);
    } else if (record.derivation === undefined) {
      reject('DERIVATION_NOT_DEFINED', `${record.field} claims to be derived but names no formula`);
    } else {
      if (record.derivation.formula !== spec.formula) {
        reject('DERIVATION_NOT_DEFINED', `"${record.derivation.formula}" is not the registered formula for ${record.field}`);
      }
      const values: Record<string, number> = {};
      for (const termName of spec.terms) {
        const term = record.derivation.terms.find((entry) => entry.term === termName);
        if (term === undefined) {
          reject('DERIVATION_TERM_MISSING', `${spec.formula} needs "${termName}"`);
          continue;
        }
        const termValue = parsePrinted(term.printedValue);
        if (!Number.isFinite(termValue)) {
          reject('VALUE_UNPARSEABLE', `term "${termName}" prints "${term.printedValue}"`);
          continue;
        }
        if (!(term.unit in UNIT_TABLE)) {
          reject('PRINTED_UNIT_UNKNOWN', `term "${termName}" carries "${String(term.unit)}"`);
          continue;
        }
        values[termName] = termValue * UNIT_TABLE[term.unit].scale;
        /* A term is a citation: it must point at a page that exists and a line that is really there. */
        if (typeof term.locator !== 'string' || term.locator.trim().length === 0) reject('LOCATOR_MISSING', `term "${termName}" has no locator`);
        if (pages !== null) {
          const pageText = pages[term.page];
          if (pageText === undefined) reject('PAGE_NOT_FOUND', `term "${termName}" cites page ${term.page}`);
          else if (typeof term.quote !== 'string' || !normalise(pageText).includes(normalise(term.quote))) {
            reject('QUOTE_NOT_FOUND', `term "${termName}" quotes a line that is not on page ${term.page}`);
          }
        }
      }
      if (spec.terms.every((termName) => Number.isFinite(values[termName]))) {
        const recomputed = spec.compute(values);
        if (!Number.isFinite(recomputed) || Math.abs(recomputed - record.value) > DERIVATION_TOLERANCE * Math.max(1, Math.abs(recomputed))) {
          reject(
            'DERIVATION_MISMATCH',
            `${spec.formula} computes ${Number.isFinite(recomputed) ? recomputed : 'NaN'}, the record declares ${String(record.value)}`,
          );
        }
      }
    }
  } else if (record.derivation !== undefined) {
    reject('METHOD_MISMATCH', 'a DIRECT extraction carries a derivation block; a printed figure was read, not computed');
  }

  /*
   * The synthetic flag is belt-and-braces: the path is the braces. An extraction cannot escape the corpus by
   * omitting a boolean, because the document it cites lives under the self-test archive by construction.
   */
  if (record.synthetic === true) {
    reject('SYNTHETIC_SOURCE', 'an extraction from the self-test corpus can prove the protocol but may never enter the evidence');
  } else if (SELF_TEST_PATH.test(document.archivePath)) {
    reject('SYNTHETIC_SOURCE', `${document.archivePath} sits in the self-test corpus, so no extraction from it can enter the evidence`);
  }
  return findings;
}

/* ------------------------------------------------------------------ */
/* Sealing                                                             */
/* ------------------------------------------------------------------ */

export type SealCode = 'NO_PRESENT_INPUT' | 'FIELD_NOT_COVERED' | 'DECISION_MISSING' | 'DECISION_UNKNOWN' | 'EXTRACTION_INVALID' | 'DUPLICATE_FIELD_EXTRACTION';

export interface SealFinding {
  readonly code: SealCode;
  readonly detail: string;
}

export interface AbsenceDecision {
  readonly field: HospitalityInputField;
  readonly presence: Extract<Presence, 'MISSING' | 'NOT_APPLICABLE' | 'NIL_BY_DISCLOSURE'>;
  readonly reason: MissingReason;
  readonly note: string;
  readonly quote?: string;
}

export interface SealRequest {
  readonly recordId: string;
  readonly issuer: IssuerIdentity;
  readonly period: FiscalPeriod;
  readonly documents: readonly SourceDocument[];
  readonly extractions: readonly ExtractionRecord[];
  readonly decisions: readonly AbsenceDecision[];
  readonly sealedBy: string;
  readonly sealedAt: string;
  readonly synthetic?: boolean;
}

export interface ObservationSeal {
  readonly schema: typeof SEAL_SCHEMA;
  readonly recordId: string;
  readonly sealedAt: string;
  readonly sealedBy: string;
  readonly documentSetDigest: string;
  readonly extractionSetDigest: string;
  readonly recordDigest: string;
  readonly provenanceDigest: string;
  readonly extractions: number;
  readonly derived: number;
  readonly direct: number;
  readonly quotesVerified: number;
  readonly quotesUnverified: number;
  /** Set only on a rehearsal seal. A seal carrying this flag is evidence of nothing. */
  readonly synthetic?: true;
}

export interface SealResult {
  readonly sealed: boolean;
  readonly findings: readonly SealFinding[];
  readonly record: HospitalityObservationRecord | null;
  readonly seal: ObservationSeal | null;
}

const digestOfDocuments = (documents: readonly SourceDocument[], cited: readonly string[]): string =>
  createHash('sha256')
    .update(canonicalObservationJson(documents.filter((document) => cited.includes(document.docId)).map((document) => ({ docId: document.docId, sha256: document.sha256, bytes: document.bytes, archivePath: document.archivePath }))))
    .digest('hex');

const digestOfExtractions = (extractions: readonly ExtractionRecord[]): string =>
  createHash('sha256')
    .update(canonicalObservationJson([...extractions].sort((a, b) => (a.field < b.field ? -1 : a.field > b.field ? 1 : 0))))
    .digest('hex');

/** The provenance digest binds the record, the documents it cites and the extractions that produced it. */
export function provenanceDigest(input: {
  readonly recordDigest: string;
  readonly documentSetDigest: string;
  readonly extractionSetDigest: string;
  readonly recordId: string;
  readonly sealedAt: string;
}): string {
  return createHash('sha256')
    .update(
      canonicalObservationJson({
        schema: SEAL_SCHEMA,
        recordId: input.recordId,
        recordDigest: input.recordDigest,
        documentSetDigest: input.documentSetDigest,
        extractionSetDigest: input.extractionSetDigest,
        sealedAt: input.sealedAt,
      }),
    )
    .digest('hex');
}

/**
 * Seal a set of extractions into a `HOSP-OBS-V1` record.
 *
 * Sealing is the point at which reading stops being reading: the nine inputs are fixed, the engine runs once,
 * and the digests bind the record to the pages it came from. It refuses — rather than papering over — a field
 * with no extraction and no decision, an invalid extraction, and two extractions claiming the same input.
 */
export function sealObservation(request: SealRequest, calibration: HospitalityCalibrationProfileV3, context: Omit<ExtractionContext, 'documents'>): SealResult {
  const findings: SealFinding[] = [];
  const extractionContext: ExtractionContext = { ...context, documents: request.documents };

  /*
   * A synthetic extraction is a hard reject on a real seal — that is the rule that stops the self-test corpus
   * leaking into the evidence. On a rehearsal seal (`request.synthetic === true`) the same finding is carried
   * instead of thrown, because the point of a rehearsal is to exercise the machinery; the sealed record is
   * flagged synthetic and `validateObservation` then refuses it with `SYNTHETIC_RECORD`.
   */
  let syntheticExtractions = 0;
  for (const extraction of request.extractions) {
    for (const finding of validateExtraction(extraction, extractionContext)) {
      if (finding.severity !== 'REJECT') continue;
      if (finding.code === 'SYNTHETIC_SOURCE' && request.synthetic === true) {
        syntheticExtractions += 1;
        continue;
      }
      findings.push({ code: 'EXTRACTION_INVALID', detail: `${finding.code} at ${finding.extractionId}: ${finding.detail}` });
    }
  }

  const byField = new Map<HospitalityInputField, ExtractionRecord>();
  for (const extraction of request.extractions) {
    if (byField.has(extraction.field)) {
      findings.push({ code: 'DUPLICATE_FIELD_EXTRACTION', detail: `${extraction.field} is extracted twice (${byField.get(extraction.field)?.extractionId} and ${extraction.extractionId})` });
      continue;
    }
    byField.set(extraction.field, extraction);
  }

  const decisionFields = new Set(request.decisions.map((decision) => decision.field));
  const inputs: InputObservation[] = [];
  const decisions: HospitalityObservationRecord['decisions'][number][] = [];

  for (const field of Object.keys(ENGINE_UNIT) as HospitalityInputField[]) {
    const extraction = byField.get(field);
    if (extraction !== undefined) {
      const sourceRef = extraction.docId;
      const observation: NumericObservation = {
        value: extraction.value,
        presence: 'PRESENT',
        source: { kind: 'FILING', ref: sourceRef },
        periodEnd: request.period.periodEnd,
        filingRef: sourceRef,
        note: `page ${extraction.page} · ${extraction.locator}`,
      };
      inputs.push({
        field,
        metricId: ENGINE_METRIC[field],
        unit: ENGINE_UNIT[field],
        observation,
        ...(extraction.method === 'DERIVED' && extraction.derivation !== undefined
          ? {
              derivation: {
                formula: extraction.derivation.formula,
                terms: extraction.derivation.terms.map((term) => ({
                  field: term.term,
                  value: parsePrinted(term.printedValue) * UNIT_TABLE[term.unit].scale,
                  docRef: extraction.docId,
                })),
              },
            }
          : {}),
      });
      decisions.push({ field, presence: 'PRESENT', reason: null, note: `${extraction.method.toLowerCase()} extraction ${extraction.extractionId}` });
      continue;
    }

    const decision = request.decisions.find((entry) => entry.field === field);
    if (decision === undefined) {
      findings.push({ code: 'FIELD_NOT_COVERED', detail: `${field} has no extraction and no recorded decision` });
      continue;
    }
    if (!decisionFields.has(field)) findings.push({ code: 'DECISION_MISSING', detail: `${field}` });
    const observation: NumericObservation = {
      value: null,
      presence: decision.presence,
      reason: decision.reason,
      source: decision.quote === undefined ? undefined : { kind: 'FILING', ref: request.documents[0]?.docId ?? '' },
      periodEnd: request.period.periodEnd,
      note: decision.note,
    };
    inputs.push({ field, metricId: ENGINE_METRIC[field], unit: ENGINE_UNIT[field], observation });
    decisions.push({ field, presence: decision.presence, reason: decision.reason, note: decision.note });
  }

  if (!inputs.some((input) => input.observation.presence === 'PRESENT')) {
    findings.push({ code: 'NO_PRESENT_INPUT', detail: 'a record with no present input scores nothing and is not an observation' });
  }

  if (findings.length > 0) return { sealed: false, findings, record: null, seal: null };

  const skeleton = {
    schema: HOSPITALITY_OBSERVATION_SCHEMA,
    recordId: request.recordId,
    engineId: HOSPITALITY_ENGINE_ID,
    engineVersion: HOSPITALITY_ENGINE_VERSION,
    calibrationDigest: calibrationDigest(calibration),
    issuer: request.issuer,
    period: request.period,
    documents: request.documents,
    inputs,
    decisions,
    ...(request.synthetic === true ? { synthetic: true as const } : {}),
  } as unknown as HospitalityObservationRecord;

  const outputs = computeOutputs(skeleton, calibration);
  const body = {
    ...skeleton,
    outputs,
    audit: { sampled: false as const, status: 'NOT_SAMPLED' as const, auditedAt: null, auditedBy: null, agreementPercent: null, findings: [] as string[] },
  } as Omit<HospitalityObservationRecord, 'digest'>;
  const record: HospitalityObservationRecord = { ...body, digest: digestOfObservationRecord(body) } as HospitalityObservationRecord;

  const cited = [...new Set(request.extractions.map((extraction) => extraction.docId))];
  const documentSetDigest = digestOfDocuments(request.documents, cited);
  const extractionSetDigest = digestOfExtractions(request.extractions);
  const quotesVerified = request.extractions.filter((extraction) => context.pageText(request.documents.find((document) => document.docId === extraction.docId)?.archivePath ?? '') !== null).length;

  const seal: ObservationSeal = {
    schema: SEAL_SCHEMA,
    recordId: request.recordId,
    sealedAt: request.sealedAt,
    sealedBy: request.sealedBy,
    documentSetDigest,
    extractionSetDigest,
    recordDigest: record.digest,
    provenanceDigest: provenanceDigest({ recordDigest: record.digest, documentSetDigest, extractionSetDigest, recordId: request.recordId, sealedAt: request.sealedAt }),
    extractions: request.extractions.length,
    derived: request.extractions.filter((extraction) => extraction.method === 'DERIVED').length,
    direct: request.extractions.filter((extraction) => extraction.method === 'DIRECT').length,
    quotesVerified,
    quotesUnverified: request.extractions.length - quotesVerified,
    ...(syntheticExtractions > 0 ? { synthetic: true as const } : {}),
  };

  return { sealed: true, findings: [], record, seal };
}

/* ------------------------------------------------------------------ */
/* Independent verification of a seal                                  */
/* ------------------------------------------------------------------ */

export interface SealAudit {
  readonly passed: boolean;
  readonly agreementPercent: number;
  readonly findings: readonly string[];
  readonly digestsReproduce: boolean;
  readonly engineAgrees: boolean;
  /** True when the seal being audited is a rehearsal over the self-test corpus. */
  readonly rehearsal: boolean;
}

/**
 * Re-derive the seal and re-run the independent recomputation.
 *
 * Three questions, in order: are the digests still true of the bytes on disk and the record they describe; does
 * the record still validate as a record; and does a second implementation of the scoring rules reach the same
 * numbers as the engine. Any "no" fails the audit — it never averages.
 */
export function auditSeal(
  record: HospitalityObservationRecord,
  seal: ObservationSeal,
  extractions: readonly ExtractionRecord[],
  context: ExtractionContext,
  calibration: HospitalityCalibrationProfileV3,
): SealAudit {
  const findings: string[] = [];

  const cited = [...new Set(extractions.map((extraction) => extraction.docId))];
  const documentSetDigest = digestOfDocuments(context.documents, cited);
  if (documentSetDigest !== seal.documentSetDigest) findings.push('the document set no longer digests to the sealed value');

  const extractionSetDigest = digestOfExtractions(extractions);
  if (extractionSetDigest !== seal.extractionSetDigest) findings.push('the extraction set no longer digests to the sealed value');

  if (record.digest !== digestOfObservationRecord(record)) findings.push('the record digest does not describe the record');
  if (record.digest !== seal.recordDigest) findings.push('the record has changed since it was sealed');

  const recomputedProvenance = provenanceDigest({ recordDigest: seal.recordDigest, documentSetDigest, extractionSetDigest, recordId: seal.recordId, sealedAt: seal.sealedAt });
  if (recomputedProvenance !== seal.provenanceDigest) findings.push('the provenance digest does not reproduce');

  /* A rehearsal is audited on its arithmetic; the synthetic flag is answered by validateObservation, not here. */
  const rehearsal = seal.synthetic === true && record.synthetic === true;
  for (const extraction of extractions) {
    for (const finding of validateExtraction(extraction, context)) {
      if (finding.severity !== 'REJECT') continue;
      if (finding.code === 'SYNTHETIC_SOURCE' && rehearsal) continue;
      findings.push(`${finding.code} at ${finding.extractionId}: ${finding.detail}`);
    }
  }

  const engineAudit = auditRecord(record, calibration);
  findings.push(...engineAudit.findings);

  const digestsReproduce = findings.length === 0;
  return {
    passed: findings.length === 0,
    agreementPercent: engineAudit.agreementPercent,
    findings,
    digestsReproduce: digestsReproduce && findings.length === 0,
    engineAgrees: engineAudit.passed,
    rehearsal,
  };
}

/* ------------------------------------------------------------------ */
/* Summary                                                             */
/* ------------------------------------------------------------------ */

export function summariseExtractions(extractions: readonly ExtractionRecord[]): {
  readonly total: number;
  readonly direct: number;
  readonly derived: number;
  readonly fields: readonly string[];
  readonly pages: readonly number[];
  readonly documents: readonly string[];
} {
  return {
    total: extractions.length,
    direct: extractions.filter((extraction) => extraction.method === 'DIRECT').length,
    derived: extractions.filter((extraction) => extraction.method === 'DERIVED').length,
    fields: [...new Set(extractions.map((extraction) => extraction.field))].sort(),
    pages: [...new Set(extractions.map((extraction) => extraction.page))].sort((a, b) => a - b),
    documents: [...new Set(extractions.map((extraction) => extraction.docId))].sort(),
  };
}
