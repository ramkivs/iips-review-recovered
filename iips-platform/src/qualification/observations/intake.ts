/**
 * W11-DH — governed intake of operator-supplied issuer documents.
 *
 * ## The problem this solves
 *
 * `W11-DG` measured the environment and found that **no issuer or identity source is reachable**: every
 * regulator, exchange and investor-relations host refuses the connection. That leaves the acquisition blocked
 * on a permission, not on code — and a permission may never arrive.
 *
 * There is a second path that needs no egress at all: a named person downloads the document themselves and
 * places it in the repository. That path has always been possible and has always been *ungoverned*, which is
 * why `W11-DF` refused to accept anything from it. This module governs it.
 *
 * ## What an attestation is, and is not
 *
 * An operator declaration is **accountability, not authentication**. It says: *this named person states that
 * these bytes are what the source published, retrieved at this time from this URL*. It does not make that
 * true. The rules below are therefore built so that the declaration is the *weakest* thing a document relies
 * on, and every claim that can be checked by machine is checked by machine:
 *
 *  - the **bytes** are hashed from disk on every run — a later edit is caught even though the declaration is
 *    unchanged;
 *  - the **period** must be 12 months, inside the window, and consistent with its own `FY` label;
 *  - the document must be **primary bytes**: a text extraction, an HTML render or a screenshot is refused,
 *    because hashing a derivative proves nothing about the document it was derived from;
 *  - the retrieval timestamp must fall **after** publication and **before** the declaration, so the story the
 *    record tells is at least chronologically possible;
 *  - a **third-party mirror** is refused without a Gate Owner chain-of-custody attestation, on the same
 *    reasoning as `W11-DG`: a hash proves the file did not change after download, not that the issuer
 *    published it.
 *
 * ## The rule that keeps this honest
 *
 * `validateIntake` can only ever **subtract**. It takes what an operator supplied and removes what cannot be
 * defended. It cannot create a document, infer a value or fill a gap, and when there is nothing to validate it
 * says `EMPTY` and the pilot reports `NO_DOCUMENT_SUPPLIED`. That is the state of the world today.
 *
 * Nothing here certifies, admits or scores. It decides which archived bytes may be *cited*, and records why.
 */
import { createHash } from 'node:crypto';

import type { AcquisitionWindow } from './periodAlignment';
import {
  monthsBetween,
  isIsoDate,
  type DocumentKind,
  type HospitalityInputField,
  type SourceDocument,
} from './hospitalityObservation';
import { DEFAULT_WINDOW } from './periodAlignment';
import type { PilotDocument, PilotIdentity } from './pilot';

export const DOCUMENT_INTAKE_SCHEMA = 'HOSP-DOC-INTAKE-V1' as const;

/**
 * Below this size a file cannot be a published annual report, and is almost always an error page, a
 * redirect body or a placeholder the operator saved by accident. Rejected rather than archived.
 */
export const MIN_PRIMARY_BYTES = 2048;

/**
 * Where a **repository-relative** archived copy may live. Anything else in the tree is not governed evidence.
 *
 * This root governs paths that are *in the repository*, and it is not git-ignored, so a filing placed here is
 * committed. `W11-EA` §A7 found that this collides with the standing rule that no source document may ever
 * enter the repository, and `W11-EE` resolved it **outside** this module: bytes that must not be committed are
 * addressed through `externalArchive.ts`, which requires a root outside the tree and records digest-only
 * metadata. Neither rule is relaxed — this root keeps refusing in-tree paths, and the external contract refuses
 * `external:` references that resolve back inside. See `docs/integration/W11-EF-EXTERNAL-EVIDENCE-ARCHIVE-2026-12-08.md`.
 */
export const EVIDENCE_ROOT = 'evidence/real-issuer/' as const;

export const DOCUMENT_KINDS: readonly DocumentKind[] = Object.freeze([
  'ANNUAL_REPORT',
  'RESULTS_RELEASE',
  'INVESTOR_PRESENTATION',
  'SEGMENT_NOTE',
  'REGULATORY_FILING',
]);

/** Filing kinds that can carry an issuer's identity. A slide deck cannot. */
export const IDENTITY_KINDS: readonly DocumentKind[] = Object.freeze(['ANNUAL_REPORT', 'REGULATORY_FILING']);

export type IntakeProvenance = 'ISSUER_PRIMARY' | 'REGULATOR_ARCHIVE' | 'THIRD_PARTY_MIRROR';

export const ADMISSIBLE_INTAKE_PROVENANCE: readonly IntakeProvenance[] = Object.freeze(['ISSUER_PRIMARY', 'REGULATOR_ARCHIVE']);

/** What the operator actually saved. Only primary bytes can be verified against a publication. */
export type SourceBytesClass = 'PRIMARY_BYTES' | 'TEXT_EXTRACTION' | 'SCREENSHOT';

export type RetrievalMethod = 'MANUAL_DOWNLOAD' | 'REGULATOR_DOWNLOAD' | 'ISSUER_EMAIL' | 'OTHER';

export interface OperatorDeclaration {
  /** Named person or role who placed the file. Anonymous declarations are refused. */
  readonly declaredBy: string;
  readonly declaredRole: string;
  /** ISO date the declaration was made. Must not precede the retrieval it describes. */
  readonly declaredAt: string;
  readonly method: RetrievalMethod;
  /**
   * The attestation in the operator's own words. Required to be a real sentence (>= 40 characters), because
   * "ok" is not an attestation and an empty string is not an absence of doubt.
   */
  readonly statement: string;
  readonly witness?: string;
}

export interface IntakeDocument {
  readonly intakeId: string;
  readonly kind: DocumentKind;
  readonly fiscalYear: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly title: string;
  readonly publisher: string;
  /** Repository-relative path of the archived bytes, under `evidence/real-issuer/`. */
  readonly archivePath: string;
  readonly declaredSha256: string;
  readonly declaredBytes: number;
  readonly provenance: IntakeProvenance;
  readonly sourceBytesClass: SourceBytesClass;
  readonly sourceUrl: string;
  readonly publishedAt: string;
  readonly retrievedAt: string;
  readonly declaration: OperatorDeclaration;
  /** Page / note / table locator, carried into the observation's `SourceDocument`. */
  readonly locator?: string;
  /** Required only for `THIRD_PARTY_MIRROR`; must name the Gate Owner of `PA-W11-VER-01`. */
  readonly attestation?: { readonly attestedBy: string; readonly attestedAt: string; readonly reference: string };
}

export interface IntakeIssuer {
  readonly legalName: string;
  readonly sector: string;
  readonly subSegment: string;
  readonly businessModel: string;
  readonly reportingCurrency: string;
  readonly lei: string | null;
  readonly leiSourceUrl: string | null;
  readonly leiVerifiedAt: string | null;
  readonly leiVerifiedBy: string | null;
  readonly cin: string | null;
  readonly registeredOffice?: string | null;
  /** `intakeId` of the filing that names the legal entity. An identity with no document is an assertion. */
  readonly identitySourceIntakeId: string | null;
}

export interface DocumentIntakeManifest {
  readonly schema: string;
  readonly manifestId: string;
  readonly workItem: string;
  readonly createdAt: string;
  readonly issuer: IntakeIssuer | null;
  readonly documents: readonly IntakeDocument[];
  readonly notes?: string;
}

/* ------------------------------------------------------------------ */
/* Closed rejection vocabulary                                         */
/* ------------------------------------------------------------------ */

export type IntakeCode =
  /* manifest */
  | 'MANIFEST_SCHEMA_UNSUPPORTED'
  | 'MANIFEST_MALFORMED'
  | 'MANIFEST_EMPTY'
  /* issuer */
  | 'ISSUER_UNDECLARED'
  | 'SECTOR_NOT_HOSPITALITY'
  | 'LEI_NOT_RECORDED'
  | 'LEI_SHAPE_INVALID'
  | 'LEI_SOURCE_MISSING'
  | 'IDENTITY_UNVERIFIED'
  | 'IDENTITY_DOCUMENT_UNRESOLVED'
  | 'CURRENCY_MALFORMED'
  /* document shape */
  | 'DOCUMENT_ID_MISSING'
  | 'DOCUMENT_ID_DUPLICATE'
  | 'DOCUMENT_DUPLICATE_CONTENT'
  | 'DOCUMENT_KIND_UNKNOWN'
  | 'TITLE_MISSING'
  | 'PUBLISHER_MISSING'
  /* source and declaration */
  | 'SOURCE_URL_MALFORMED'
  | 'SOURCE_URL_NOT_HTTPS'
  | 'SOURCE_URL_HOST_MISSING'
  | 'PUBLISHED_AT_MALFORMED'
  | 'PUBLISHED_BEFORE_PERIOD_END'
  | 'RETRIEVED_AT_MALFORMED'
  | 'RETRIEVAL_PRECEDES_PUBLICATION'
  | 'DECLARATION_MISSING'
  | 'DECLARATION_NOT_ATTRIBUTED'
  | 'DECLARATION_STATEMENT_INSUFFICIENT'
  | 'DECLARATION_PREDATES_RETRIEVAL'
  /* provenance */
  | 'PROVENANCE_UNKNOWN'
  | 'MIRROR_NOT_ATTESTED'
  | 'SOURCE_BYTES_NOT_PRIMARY'
  /* period */
  | 'FISCAL_PERIOD_MALFORMED'
  | 'FISCAL_PERIOD_NOT_TWELVE_MONTHS'
  | 'FISCAL_PERIOD_OUT_OF_WINDOW'
  | 'FISCAL_YEAR_LABEL_MISMATCH'
  /* archive */
  | 'ARCHIVE_PATH_INVALID'
  | 'ARCHIVE_PATH_OUTSIDE_EVIDENCE_ROOT'
  | 'ARCHIVE_FILE_ABSENT'
  | 'DOCUMENT_TOO_SMALL'
  | 'DECLARED_BYTES_MALFORMED'
  | 'DECLARED_BYTES_MISMATCH'
  | 'DECLARED_HASH_MALFORMED'
  | 'DECLARED_HASH_MISMATCH';

export type IntakeSeverity = 'REJECT' | 'WARN';

export interface IntakeFinding {
  readonly code: IntakeCode;
  readonly path: string;
  readonly detail: string;
  readonly severity: IntakeSeverity;
}

export interface IntakeDecision {
  readonly intakeId: string;
  readonly accepted: boolean;
  /** Hash of the bytes actually on disk, or null when no bytes were found. */
  readonly observedSha256: string | null;
  readonly observedBytes: number | null;
  readonly findings: readonly IntakeFinding[];
}

export type IntakeStatus = 'EMPTY' | 'REJECTED' | 'PARTIALLY_ACCEPTED' | 'ACCEPTED';

export interface IntakeOutcome {
  readonly status: IntakeStatus;
  readonly decisions: readonly IntakeDecision[];
  readonly accepted: readonly SourceDocument[];
  readonly issuerFindings: readonly IntakeFinding[];
  readonly counts: { readonly received: number; readonly accepted: number; readonly rejected: number };
  /** True only when identity is verified and both required fiscal years are covered by annual reports. */
  readonly readyForObservation: boolean;
  readonly missingFiscalYears: readonly string[];
}

export interface IntakeContext {
  readonly window?: AcquisitionWindow;
  readonly requiredFiscalYears: readonly string[];
  readonly gateOwner: string;
  readonly minPrimaryBytes?: number;
  /** Reads the bytes at a repository-relative path, or null when nothing is there. Injected for testability. */
  readonly readBytes: (relativePath: string) => Buffer | null;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const LEI_SHAPE = /^[0-9A-Z]{18}[0-9]{2}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const CURRENCY = /^[A-Z]{3}$/;
const FY_LABEL = /^FY\d{4}$/;

const reject = (code: IntakeCode, path: string, detail: string): IntakeFinding => ({ code, path, detail, severity: 'REJECT' });
const warn = (code: IntakeCode, path: string, detail: string): IntakeFinding => ({ code, path, detail, severity: 'WARN' });

const hostOf = (url: string): string | null => {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return null;
  }
};

/** A fiscal-year label must agree with the period it names: `FY2025` cannot end in 2024 or 2026. */
const fiscalYearYear = (label: string): number | null => (FY_LABEL.test(label) ? Number(label.slice(2)) : null);

/* ------------------------------------------------------------------ */
/* Document validation                                                 */
/* ------------------------------------------------------------------ */

/**
 * Validate one supplied document against the bytes on disk.
 *
 * Ordering matters for the quality of the rejection message: shape first (so a typo does not read as a hash
 * failure), then provenance, then period, then the bytes — because hashing a file whose path is wrong tells
 * the operator nothing.
 */
export function validateIntakeDocument(
  document: IntakeDocument,
  context: IntakeContext,
  seenIds: Set<string>,
  seenHashes: Set<string>,
): IntakeDecision {
  const findings: IntakeFinding[] = [];
  const window = context.window ?? DEFAULT_WINDOW;
  const minBytes = context.minPrimaryBytes ?? MIN_PRIMARY_BYTES;
  const id = typeof document.intakeId === 'string' && document.intakeId.trim().length > 0 ? document.intakeId : '<unnamed>';

  /* 1. Identity of the entry itself. */
  if (typeof document.intakeId !== 'string' || document.intakeId.trim().length === 0) {
    findings.push(reject('DOCUMENT_ID_MISSING', 'intakeId', 'a document with no stable id cannot be cited by an observation'));
  } else if (seenIds.has(document.intakeId)) {
    findings.push(reject('DOCUMENT_ID_DUPLICATE', `documents.${document.intakeId}`, 'the same intakeId appears twice'));
  } else {
    seenIds.add(document.intakeId);
  }
  if (!DOCUMENT_KINDS.includes(document.kind)) {
    findings.push(reject('DOCUMENT_KIND_UNKNOWN', `documents.${id}.kind`, `"${String(document.kind)}" is not a governed document kind`));
  }
  if (typeof document.title !== 'string' || document.title.trim().length === 0) {
    findings.push(reject('TITLE_MISSING', `documents.${id}.title`, 'the document is not named, so nobody can tell which filing it is'));
  }
  if (typeof document.publisher !== 'string' || document.publisher.trim().length === 0) {
    findings.push(reject('PUBLISHER_MISSING', `documents.${id}.publisher`, 'the publishing entity is not recorded'));
  }

  /* 2. Source and chronology. A record whose timestamps are impossible is not evidence of retrieval. */
  const host = typeof document.sourceUrl === 'string' ? hostOf(document.sourceUrl) : null;
  if (host === null) {
    findings.push(reject('SOURCE_URL_MALFORMED', `documents.${id}.sourceUrl`, `"${String(document.sourceUrl)}" is not an absolute URL`));
  } else {
    if (!document.sourceUrl.startsWith('https://')) {
      findings.push(reject('SOURCE_URL_NOT_HTTPS', `documents.${id}.sourceUrl`, 'a plaintext URL cannot establish where the bytes came from'));
    }
    if (host.length === 0) findings.push(reject('SOURCE_URL_HOST_MISSING', `documents.${id}.sourceUrl`, 'the URL carries no host'));
  }
  if (!isIsoDate(document.publishedAt)) {
    findings.push(reject('PUBLISHED_AT_MALFORMED', `documents.${id}.publishedAt`, `"${String(document.publishedAt)}"`));
  }
  if (!isIsoDate(document.retrievedAt)) {
    findings.push(reject('RETRIEVED_AT_MALFORMED', `documents.${id}.retrievedAt`, `"${String(document.retrievedAt)}"`));
  }
  if (isIsoDate(document.publishedAt) && isIsoDate(document.periodEnd) && Date.parse(document.publishedAt) < Date.parse(document.periodEnd)) {
    findings.push(
      reject(
        'PUBLISHED_BEFORE_PERIOD_END',
        `documents.${id}.publishedAt`,
        `published ${document.publishedAt} for a period ending ${document.periodEnd} — a filing cannot precede its own period`,
      ),
    );
  }
  if (isIsoDate(document.publishedAt) && isIsoDate(document.retrievedAt) && Date.parse(document.retrievedAt) < Date.parse(document.publishedAt)) {
    findings.push(reject('RETRIEVAL_PRECEDES_PUBLICATION', `documents.${id}.retrievedAt`, `retrieved ${document.retrievedAt}, published ${document.publishedAt}`));
  }

  /* 3. The operator's declaration. */
  const declaration = document.declaration;
  if (declaration === null || declaration === undefined) {
    findings.push(reject('DECLARATION_MISSING', `documents.${id}.declaration`, 'an undocumented download is an anonymous file'));
  } else {
    if (typeof declaration.declaredBy !== 'string' || declaration.declaredBy.trim().length === 0 || typeof declaration.declaredRole !== 'string' || declaration.declaredRole.trim().length === 0) {
      findings.push(reject('DECLARATION_NOT_ATTRIBUTED', `documents.${id}.declaration`, 'the declaration names no person and no role'));
    }
    if (typeof declaration.statement !== 'string' || declaration.statement.trim().length < 40) {
      findings.push(
        reject(
          'DECLARATION_STATEMENT_INSUFFICIENT',
          `documents.${id}.declaration.statement`,
          'the attestation must state what was retrieved, from where and when — at least 40 characters',
        ),
      );
    }
    if (!isIsoDate(declaration.declaredAt)) {
      findings.push(reject('DECLARATION_MISSING', `documents.${id}.declaration.declaredAt`, `"${String(declaration.declaredAt)}"`));
    } else if (isIsoDate(document.retrievedAt) && Date.parse(declaration.declaredAt) < Date.parse(document.retrievedAt)) {
      findings.push(
        reject(
          'DECLARATION_PREDATES_RETRIEVAL',
          `documents.${id}.declaration.declaredAt`,
          `declared ${declaration.declaredAt}, before the retrieval it describes (${document.retrievedAt})`,
        ),
      );
    }
    if (declaration.witness === undefined) {
      findings.push(warn('DECLARATION_NOT_ATTRIBUTED', `documents.${id}.declaration.witness`, 'no second party witnessed the retrieval; recorded, not required'));
    }
  }

  /* 4. Provenance. */
  if (!['ISSUER_PRIMARY', 'REGULATOR_ARCHIVE', 'THIRD_PARTY_MIRROR'].includes(document.provenance)) {
    findings.push(reject('PROVENANCE_UNKNOWN', `documents.${id}.provenance`, `"${String(document.provenance)}"`));
  } else if (document.provenance === 'THIRD_PARTY_MIRROR') {
    const attestation = document.attestation;
    if (attestation === undefined || attestation.attestedBy !== context.gateOwner || typeof attestation.reference !== 'string' || attestation.reference.trim().length === 0) {
      findings.push(
        reject(
          'MIRROR_NOT_ATTESTED',
          `documents.${id}.provenance`,
          'a third-party mirror needs a Gate Owner chain-of-custody attestation — a hash proves the file did not change, not that the issuer published it',
        ),
      );
    }
  }
  if (document.sourceBytesClass !== 'PRIMARY_BYTES') {
    findings.push(
      reject(
        'SOURCE_BYTES_NOT_PRIMARY',
        `documents.${id}.sourceBytesClass`,
        `"${String(document.sourceBytesClass)}" is a derivative: hashing it proves nothing about the document it was made from`,
      ),
    );
  }

  /* 5. Period alignment, using the same arithmetic as the observation pipeline. */
  if (!isIsoDate(document.periodStart) || !isIsoDate(document.periodEnd)) {
    findings.push(reject('FISCAL_PERIOD_MALFORMED', `documents.${id}.period`, `periodStart=${String(document.periodStart)} periodEnd=${String(document.periodEnd)}`));
  } else {
    if (Date.parse(document.periodStart) >= Date.parse(document.periodEnd)) {
      findings.push(reject('FISCAL_PERIOD_MALFORMED', `documents.${id}.period`, 'periodStart is not before periodEnd'));
    }
    const months = monthsBetween(document.periodStart, document.periodEnd);
    if (months !== 12) {
      findings.push(
        reject(
          'FISCAL_PERIOD_NOT_TWELVE_MONTHS',
          `documents.${id}.period`,
          `the span is ${months} months — a partial year cannot be pooled with an annual one`,
        ),
      );
    }
    if (Date.parse(document.periodEnd) > Date.parse(window.asOf) || Date.parse(document.periodEnd) < Date.parse(window.windowStart)) {
      findings.push(
        reject(
          'FISCAL_PERIOD_OUT_OF_WINDOW',
          `documents.${id}.periodEnd`,
          `${document.periodEnd} is outside ${window.windowStart}…${window.asOf}`,
        ),
      );
    }
    const labelYear = typeof document.fiscalYear === 'string' ? fiscalYearYear(document.fiscalYear) : null;
    if (labelYear === null) {
      findings.push(reject('FISCAL_YEAR_LABEL_MISMATCH', `documents.${id}.fiscalYear`, `"${String(document.fiscalYear)}" is not FYnnnn`));
    } else if (labelYear !== new Date(`${document.periodEnd}T00:00:00Z`).getUTCFullYear()) {
      findings.push(
        reject(
          'FISCAL_YEAR_LABEL_MISMATCH',
          `documents.${id}.fiscalYear`,
          `${document.fiscalYear} is labelled to end in ${labelYear}, but the period ends ${document.periodEnd}`,
        ),
      );
    }
  }

  /* 6. The archive. */
  const archivePath = typeof document.archivePath === 'string' ? document.archivePath : '';
  if (archivePath.length === 0 || archivePath.startsWith('/') || archivePath.includes('..') || archivePath.includes('\\')) {
    findings.push(reject('ARCHIVE_PATH_INVALID', `documents.${id}.archivePath`, `"${archivePath}" is not a repository-relative path`));
  } else if (!archivePath.startsWith(EVIDENCE_ROOT)) {
    findings.push(
      reject(
        'ARCHIVE_PATH_OUTSIDE_EVIDENCE_ROOT',
        `documents.${id}.archivePath`,
        `"${archivePath}" is outside ${EVIDENCE_ROOT} — bytes elsewhere in the tree are not governed evidence`,
      ),
    );
  }

  let observedSha256: string | null = null;
  let observedBytes: number | null = null;

  const bytes = archivePath.length > 0 && !archivePath.includes('..') ? context.readBytes(archivePath) : null;
  if (bytes === null) {
    findings.push(reject('ARCHIVE_FILE_ABSENT', `documents.${id}.archivePath`, `no file at "${archivePath}" — the declaration describes a document that is not here`));
  } else {
    observedBytes = bytes.length;
    observedSha256 = createSha256(bytes);
    if (bytes.length < minBytes) {
      findings.push(
        reject(
          'DOCUMENT_TOO_SMALL',
          `documents.${id}.archivePath`,
          `${bytes.length} bytes is below ${minBytes} — this is an error page or a placeholder, not a published report`,
        ),
      );
    }
    if (typeof document.declaredBytes !== 'number' || !Number.isInteger(document.declaredBytes) || document.declaredBytes <= 0) {
      findings.push(reject('DECLARED_BYTES_MALFORMED', `documents.${id}.declaredBytes`, `"${String(document.declaredBytes)}"`));
    } else if (document.declaredBytes !== bytes.length) {
      findings.push(reject('DECLARED_BYTES_MISMATCH', `documents.${id}.declaredBytes`, `declared ${document.declaredBytes}, found ${bytes.length}`));
    }
    if (typeof document.declaredSha256 !== 'string' || !SHA256.test(document.declaredSha256)) {
      findings.push(reject('DECLARED_HASH_MALFORMED', `documents.${id}.declaredSha256`, `"${String(document.declaredSha256)}"`));
    } else if (document.declaredSha256 !== observedSha256) {
      findings.push(
        reject(
          'DECLARED_HASH_MISMATCH',
          `documents.${id}.declaredSha256`,
          `the file hashes to ${observedSha256.slice(0, 12)}…, the declaration says ${document.declaredSha256.slice(0, 12)}…`,
        ),
      );
    }
    if (seenHashes.has(observedSha256)) {
      findings.push(reject('DOCUMENT_DUPLICATE_CONTENT', `documents.${id}`, 'another entry archives byte-identical content'));
    } else {
      seenHashes.add(observedSha256);
    }
  }

  const accepted = !findings.some((finding) => finding.severity === 'REJECT');
  return { intakeId: typeof document.intakeId === 'string' ? document.intakeId : '<unnamed>', accepted, observedSha256, observedBytes, findings };
}

const createSha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

/* ------------------------------------------------------------------ */
/* Issuer validation                                                   */
/* ------------------------------------------------------------------ */

/** Validate the issuer block against the documents that were accepted. */
export function validateIntakeIssuer(issuer: IntakeIssuer | null, accepted: readonly IntakeDecision[], documents: readonly IntakeDocument[]): IntakeFinding[] {
  const findings: IntakeFinding[] = [];
  if (issuer === null) {
    findings.push(reject('ISSUER_UNDECLARED', 'issuer', 'the manifest names no issuer, so no document in it can be attributed'));
    return findings;
  }
  if (issuer.sector !== 'Hospitality') {
    findings.push(reject('SECTOR_NOT_HOSPITALITY', 'issuer.sector', `"${String(issuer.sector)}" — the hospitality corpus accepts hospitality issuers`));
  }
  if (issuer.lei === null || typeof issuer.lei !== 'string' || issuer.lei.trim().length === 0) {
    findings.push(reject('LEI_NOT_RECORDED', 'issuer.lei', 'no identifier was recorded; a name and a ticker are not an identifier'));
  } else if (!LEI_SHAPE.test(issuer.lei)) {
    findings.push(reject('LEI_SHAPE_INVALID', 'issuer.lei', `"${issuer.lei}" is not a 20-character LEI-shaped identifier`));
  }
  if (issuer.lei !== null && (issuer.leiSourceUrl === null || !/^https:\/\//.test(issuer.leiSourceUrl))) {
    findings.push(reject('LEI_SOURCE_MISSING', 'issuer.leiSourceUrl', 'the identifier cannot be re-checked without the source it came from'));
  }
  if (!isIsoDate(issuer.leiVerifiedAt) || issuer.leiVerifiedBy === null || issuer.leiVerifiedBy.trim().length === 0) {
    findings.push(reject('IDENTITY_UNVERIFIED', 'issuer', 'the identifier carries no dated, named verification'));
  }
  if (typeof issuer.reportingCurrency !== 'string' || !CURRENCY.test(issuer.reportingCurrency)) {
    findings.push(reject('CURRENCY_MALFORMED', 'issuer.reportingCurrency', `"${String(issuer.reportingCurrency)}" is not an ISO-4217 code`));
  }
  const identityId = issuer.identitySourceIntakeId;
  if (identityId === null || typeof identityId !== 'string' || identityId.trim().length === 0) {
    findings.push(reject('IDENTITY_DOCUMENT_UNRESOLVED', 'issuer.identitySourceIntakeId', 'identity cites no document'));
  } else {
    const decision = accepted.find((entry) => entry.intakeId === identityId);
    const document = documents.find((entry) => entry.intakeId === identityId);
    if (decision === undefined || document === undefined) {
      findings.push(reject('IDENTITY_DOCUMENT_UNRESOLVED', 'issuer.identitySourceIntakeId', `"${identityId}" is not an accepted document`));
    } else if (!IDENTITY_KINDS.includes(document.kind)) {
      findings.push(
        reject('IDENTITY_DOCUMENT_UNRESOLVED', 'issuer.identitySourceIntakeId', `identity cites a ${document.kind}, which is not a filing`),
      );
    }
  }
  if (issuer.cin !== null && issuer.cin !== undefined && !/^[A-Z0-9]{8,25}$/.test(issuer.cin)) {
    findings.push(warn('IDENTITY_DOCUMENT_UNRESOLVED', 'issuer.cin', `"${issuer.cin}" does not look like a corporate identity number; recorded, not relied on`));
  }
  return findings;
}

/* ------------------------------------------------------------------ */
/* Manifest validation                                                 */
/* ------------------------------------------------------------------ */

/** Validate a whole manifest. The only mutating thing it does is decide what may be cited. */
export function validateIntake(manifest: DocumentIntakeManifest | null, context: IntakeContext): IntakeOutcome {
  const window = context.window ?? DEFAULT_WINDOW;
  const decisions: IntakeDecision[] = [];

  if (manifest === null) {
    return {
      status: 'EMPTY',
      decisions: [],
      accepted: [],
      issuerFindings: [reject('MANIFEST_MALFORMED', 'manifest', 'no intake manifest is present')],
      counts: { received: 0, accepted: 0, rejected: 0 },
      readyForObservation: false,
      missingFiscalYears: [...context.requiredFiscalYears],
    };
  }

  const manifestFindings: IntakeFinding[] = [];
  if (manifest.schema !== DOCUMENT_INTAKE_SCHEMA) {
    manifestFindings.push(reject('MANIFEST_SCHEMA_UNSUPPORTED', 'schema', `"${String(manifest.schema)}" is not ${DOCUMENT_INTAKE_SCHEMA}`));
  }
  if (!Array.isArray(manifest.documents)) {
    manifestFindings.push(reject('MANIFEST_MALFORMED', 'documents', 'documents is not an array'));
  }

  const documents = Array.isArray(manifest.documents) ? manifest.documents : [];
  const seenIds = new Set<string>();
  const seenHashes = new Set<string>();
  for (const document of documents) {
    decisions.push(validateIntakeDocument(document, { ...context, window }, seenIds, seenHashes));
  }

  const acceptedIds = new Set(decisions.filter((decision) => decision.accepted).map((decision) => decision.intakeId));
  const acceptedDecisions = decisions.filter((decision) => decision.accepted);
  const issuerFindings = [...manifestFindings, ...validateIntakeIssuer(manifest.issuer, acceptedDecisions, documents)];

  const acceptedDocuments: SourceDocument[] = documents
    .filter((document) => acceptedIds.has(document.intakeId))
    .map((document) => toSourceDocument(document));

  const acceptedCount = decisions.filter((decision) => decision.accepted).length;
  const rejectedCount = decisions.length - acceptedCount;

  const status: IntakeStatus =
    documents.length === 0 ? 'EMPTY' : acceptedCount === 0 ? 'REJECTED' : rejectedCount === 0 ? 'ACCEPTED' : 'PARTIALLY_ACCEPTED';

  const annualReportYears = new Set(
    documents.filter((document) => document.kind === 'ANNUAL_REPORT' && acceptedIds.has(document.intakeId)).map((document) => document.fiscalYear),
  );
  const missingFiscalYears = context.requiredFiscalYears.filter((year) => !annualReportYears.has(year));
  const issuerOk = !issuerFindings.some((finding) => finding.severity === 'REJECT');

  return {
    status,
    decisions,
    accepted: acceptedDocuments,
    issuerFindings,
    counts: { received: documents.length, accepted: acceptedCount, rejected: rejectedCount },
    readyForObservation: issuerOk && missingFiscalYears.length === 0 && acceptedCount > 0,
    missingFiscalYears,
  };
}

/* ------------------------------------------------------------------ */
/* Integration with the observation pipeline                           */
/* ------------------------------------------------------------------ */

/** Convert an accepted intake entry into the `SourceDocument` the observation record cites. */
export function toSourceDocument(document: IntakeDocument): SourceDocument {
  return {
    docId: document.intakeId,
    kind: document.kind,
    title: document.title,
    publisher: document.publisher,
    publishedAt: document.publishedAt,
    retrievedAt: document.retrievedAt,
    archivePath: document.archivePath,
    sha256: document.declaredSha256,
    bytes: document.declaredBytes,
    ...(document.locator === undefined ? {} : { locator: document.locator }),
  };
}

/**
 * Re-verify an accepted document exactly as the observation validator will, using the same bytes on disk.
 *
 * This is deliberately a second pass rather than a shared helper: the intake decides what is citable at
 * intake time, and the observation validator decides again at observation time. A file edited between the two
 * is caught, which is the whole reason both exist.
 */
export function reverifyAccepted(outcome: IntakeOutcome, readBytes: (path: string) => Buffer | null): { readonly ok: boolean; readonly findings: readonly string[] } {
  const findings: string[] = [];
  for (const document of outcome.accepted) {
    const bytes = readBytes(document.archivePath);
    if (bytes === null) {
      findings.push(`${document.docId}: ${document.archivePath} disappeared after acceptance`);
      continue;
    }
    if (createSha256(bytes) !== document.sha256) findings.push(`${document.docId}: bytes on disk no longer match the accepted hash`);
    if (bytes.length !== document.bytes) findings.push(`${document.docId}: size changed from ${document.bytes} to ${bytes.length}`);
  }
  return { ok: findings.length === 0, findings };
}

/**
 * Hand the accepted documents to the `W11-DG` pilot as its document bundle.
 *
 * This is the integration point that matters: the pilot's rule was always "identity must rest on a document in
 * the bundle", and until now there was no way to put one there without network access. An accepted intake
 * document is exactly that bundle entry, with its provenance and declaration attached.
 */
export function toPilotDocuments(outcome: IntakeOutcome, documents: readonly IntakeDocument[]): PilotDocument[] {
  const acceptedIds = new Set(outcome.accepted.map((document) => document.docId));
  return documents
    .filter((document) => acceptedIds.has(document.intakeId))
    .map((document) => ({
      docId: document.intakeId,
      kind: document.kind,
      fiscalYear: document.fiscalYear,
      sourceUrl: document.sourceUrl,
      provenanceClass: document.provenance,
      archivePath: document.archivePath,
      sha256: document.declaredSha256,
      bytes: document.declaredBytes,
      retrievedAt: document.retrievedAt,
      retrievedBy: document.declaration.declaredBy,
      ...(document.attestation === undefined ? {} : { attestation: document.attestation }),
    }));
}

/** The identity block the pilot expects, built from an accepted issuer whose filings are in the bundle. */
export function toPilotIdentity(issuer: IntakeIssuer | null, outcome: IntakeOutcome): PilotIdentity | null {
  if (issuer === null || issuer.lei === null || issuer.identitySourceIntakeId === null) return null;
  if (outcome.issuerFindings.some((finding) => finding.severity === 'REJECT')) return null;
  if (!outcome.accepted.some((document) => document.docId === issuer.identitySourceIntakeId)) return null;
  return {
    lei: issuer.lei,
    leiSourceUrl: issuer.leiSourceUrl ?? '',
    legalName: issuer.legalName,
    ...(issuer.cin === null ? {} : { cin: issuer.cin }),
    sector: issuer.sector,
    businessModel: issuer.businessModel,
    identitySourceDocId: issuer.identitySourceIntakeId,
    verifiedBy: issuer.leiVerifiedBy ?? '',
    verifiedAt: issuer.leiVerifiedAt ?? '',
  };
}

/**
 * What an accepted document set makes *possible*, per engine input.
 *
 * This is not a value and never becomes one: it says which inputs could now be extracted, and from what kind
 * of document. An input listed as possible is still absent until someone reads a page, cites a locator and
 * records the number — which is the next work item, not this one.
 */
export interface ExtractionRequirement {
  readonly field: HospitalityInputField;
  readonly metricId: string;
  readonly sourceKinds: readonly DocumentKind[];
  readonly extractionPossible: boolean;
}

/**
 * Every governed input field and the document kinds that can carry it. Exported so the external-archive
 * registration script can be *pinned* to this contract by a test instead of duplicating it on trust — the copy in
 * `scripts/w11-ev-register-external.ts` had drifted from this table while claiming in a comment that a test held
 * the two together, and no such test existed.
 *
 * Note that this table is broader than what a v3.1.0 record must supply: `demandQualityMix` is still listed, and
 * is still a field an intake may carry, but `PA-W11-VER-02` retired it from the required set. Coverage is measured
 * against `HOSPITALITY_REQUIRED_INPUT_FIELDS` (see `hospitalityObservation.ts`), not against this table.
 */
export const FIELD_SOURCES: Readonly<Record<HospitalityInputField, readonly DocumentKind[]>> = Object.freeze({
  occupancy: ['RESULTS_RELEASE', 'ANNUAL_REPORT', 'INVESTOR_PRESENTATION'],
  revpar: ['RESULTS_RELEASE', 'ANNUAL_REPORT', 'INVESTOR_PRESENTATION'],
  revparGrowth: ['RESULTS_RELEASE', 'INVESTOR_PRESENTATION'],
  gopMargin: ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION'],
  ebitdaMargin: ['ANNUAL_REPORT', 'REGULATORY_FILING'],
  feeMix: ['SEGMENT_NOTE', 'ANNUAL_REPORT'],
  demandQualityMix: ['SEGMENT_NOTE', 'ANNUAL_REPORT'],
  debtEbitda: ['ANNUAL_REPORT', 'REGULATORY_FILING'],
  roic: ['ANNUAL_REPORT', 'REGULATORY_FILING'],
});

const FIELD_METRIC: Readonly<Record<HospitalityInputField, string>> = Object.freeze({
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

export function extractionRequirements(outcome: IntakeOutcome): ExtractionRequirement[] {
  const heldKinds = new Set(outcome.accepted.map((document) => document.kind));
  const fields = Object.keys(FIELD_SOURCES) as HospitalityInputField[];
  return fields.map((field) => ({
    field,
    metricId: FIELD_METRIC[field],
    sourceKinds: FIELD_SOURCES[field],
    extractionPossible: FIELD_SOURCES[field].some((kind) => heldKinds.has(kind)),
  }));
}

/** Compact, deterministic summary for artifacts and reports. */
export function summariseIntake(outcome: IntakeOutcome): {
  readonly status: IntakeStatus;
  readonly received: number;
  readonly accepted: number;
  readonly rejected: number;
  readonly readyForObservation: boolean;
  readonly missingFiscalYears: readonly string[];
  readonly issuerRejections: readonly string[];
  readonly documentRejections: readonly { readonly intakeId: string; readonly codes: readonly string[] }[];
} {
  return {
    status: outcome.status,
    received: outcome.counts.received,
    accepted: outcome.counts.accepted,
    rejected: outcome.counts.rejected,
    readyForObservation: outcome.readyForObservation,
    missingFiscalYears: outcome.missingFiscalYears,
    issuerRejections: outcome.issuerFindings.filter((finding) => finding.severity === 'REJECT').map((finding) => `${finding.code} at ${finding.path}`),
    documentRejections: outcome.decisions
      .filter((decision) => !decision.accepted)
      .map((decision) => ({
        intakeId: decision.intakeId,
        codes: [...new Set(decision.findings.filter((finding) => finding.severity === 'REJECT').map((finding) => finding.code))],
      })),
  };
}
