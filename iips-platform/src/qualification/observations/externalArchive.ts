/**
 * W11-EE — external evidence archive contract.
 *
 * ## The conflict this resolves
 *
 * `W11-EA` §A7 found a genuine rule collision. `intake.ts` hard-codes
 * `EVIDENCE_ROOT = 'evidence/real-issuer/'` and states that *"anything outside this root is not governed
 * evidence"*; the hash is recomputed from the archived bytes on every run, which is the entire integrity
 * guarantee. But that path is **not git-ignored**, so a filing placed there is committed — and the standing
 * instruction is that no source document or filing text may ever enter the repository. Two hard rules, no
 * in-rule resolution.
 *
 * ## What this module does, and does not, do
 *
 * It does **not** weaken the intake rule. `EVIDENCE_ROOT` still governs *repository-relative* archive paths,
 * and `ARCHIVE_PATH_OUTSIDE_EVIDENCE_ROOT` still refuses them. Instead it adds a **second, strictly narrower**
 * contract for bytes that live outside the repository entirely:
 *
 *  - the root is supplied at run time (`IIPS_EVIDENCE_ARCHIVE_DIR`, or an explicit argument) and is **never**
 *    hard-coded, logged, or written into a committed artifact;
 *  - a document is addressed by a path that carries the marker prefix `external:`, so a record can never be
 *    silently reinterpreted as repository-relative (or the reverse);
 *  - **the identity of a document is its SHA-256**, not its location. That is what makes an external record
 *    verifiable after the fact: the path is a hint, the hash is the claim;
 *  - the digest is recomputed from the actual bytes at intake, and re-checked on every later verification, so a
 *    modified, truncated, moved or replaced file fails closed rather than being re-described;
 *  - the root must resolve **outside** the repository. A root inside the working tree would reintroduce the
 *    exact hazard this contract exists to remove, so it is refused rather than tolerated.
 *
 * ## Rights, stated as narrowly as the rules allow
 *
 * `evaluateArchiveRights` never grants anything. `OPERATOR_ASSERTED` is permitted and requires a stated basis;
 * `UNKNOWN` and an absent declaration fail closed. Every evaluation carries
 * `independentSourceRightsVerification: NOT_CLAIMED` and `redistribution: NOT_AUTHORISED` as **literal** values,
 * matching `AuthorizationReference`, so a caller cannot promote an operator's assertion into a rights review or
 * a publication right by editing a string.
 *
 * There is deliberately **no acquisition function here**. Nothing in this module retrieves, downloads, schedules
 * or scripts a source. It describes what an operator already saved by hand, and refuses to guess about the rest.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

import type { SourceRightsDeclaration, SourceRightsState } from '../../investment/fundamentals/manifest';

/* ------------------------------------------------------------------ */
/* Addresses                                                           */
/* ------------------------------------------------------------------ */

/**
 * Marks a path as living in the external archive.
 *
 * The prefix is what keeps the two worlds from being confused. A repository-relative intake archive path may
 * not carry it, and an external reference must. Without this, `external:../../etc/passwd` and
 * `evidence/real-issuer/x.pdf` would be two spellings of the same field and neither reader could tell which
 * rule applied.
 */
export const EXTERNAL_REFERENCE_PREFIX = 'external:' as const;

/**
 * Below this size a file cannot be a published filing. Matches `intake.ts` so the two contracts cannot drift
 * into disagreeing about what counts as a plausible report.
 */
export const MIN_EXTERNAL_PRIMARY_BYTES = 2048;

/** Environment variable naming the archive root. Never read from a committed file. */
export const EVIDENCE_ARCHIVE_ENV = 'IIPS_EVIDENCE_ARCHIVE_DIR' as const;

export const ARCHIVE_FIDELITY_STATES = Object.freeze(['BYTE_IDENTICAL', 'DERIVATIVE'] as const);
export type ArchiveFidelity = (typeof ARCHIVE_FIDELITY_STATES)[number];

export const ARCHIVE_PROVENANCE_CLASSES = Object.freeze(['ISSUER_PRIMARY', 'REGULATOR_ARCHIVE', 'THIRD_PARTY_MIRROR'] as const);
export type ArchiveProvenance = (typeof ARCHIVE_PROVENANCE_CLASSES)[number];

/** Provenance classes a document may be recorded under without a Gate Owner chain-of-custody attestation. */
export const ADMISSIBLE_ARCHIVE_PROVENANCE: readonly ArchiveProvenance[] = Object.freeze(['ISSUER_PRIMARY', 'REGULATOR_ARCHIVE']);

/**
 * How the operator obtained the file. CLOSED, and deliberately identical in intent to
 * `ACQUISITION_METHODS` in `rightsRecord.ts`: there is no automated, scheduled, scripted or programmatic
 * member, and none may be added by a caller. `W05` rules out scripted retrieval, so no record may claim one.
 */
export const ARCHIVE_ACQUISITION_METHODS = Object.freeze([
  'MANUAL_PERSONAL_LOCAL',
  'OPERATOR_SUPPLIED_FILE',
  'SYNTHETIC_GENERATION',
  'UNKNOWN',
] as const);
export type ArchiveAcquisitionMethod = (typeof ARCHIVE_ACQUISITION_METHODS)[number];

/** A `sha256:`-prefixed digest, the same shape the dataset manifests use for their input digests. */
const SHA256_HEX = /^[0-9a-f]{64}$/;

/* ------------------------------------------------------------------ */
/* Rejection vocabulary (closed)                                       */
/* ------------------------------------------------------------------ */

export type ExternalArchiveCode =
  /* configuration */
  | 'ARCHIVE_ROOT_NOT_CONFIGURED'
  | 'ARCHIVE_ROOT_NOT_ABSOLUTE'
  | 'ARCHIVE_ROOT_INSIDE_REPOSITORY'
  | 'ARCHIVE_ROOT_MISSING'
  | 'ARCHIVE_ROOT_NOT_DIRECTORY'
  | 'ARCHIVE_ROOT_UNRESOLVABLE'
  /* reference shape */
  | 'EXTERNAL_PREFIX_MISSING'
  | 'REFERENCE_EMPTY'
  | 'REFERENCE_ABSOLUTE_PATH'
  | 'REFERENCE_TRAVERSAL'
  | 'REFERENCE_BACKSLASH'
  | 'REFERENCE_INSIDE_REPOSITORY'
  /* bytes */
  | 'SOURCE_FILE_ABSENT'
  | 'SOURCE_FILE_NOT_REGULAR'
  | 'SOURCE_FILE_UNREADABLE'
  | 'DIGEST_MALFORMED'
  | 'DIGEST_MISMATCH'
  | 'SOURCE_FILE_RESIZED'
  | 'SOURCE_TOO_SMALL'
  /* fidelity and provenance */
  | 'FIDELITY_NOT_BYTE_IDENTICAL'
  | 'PROVENANCE_UNKNOWN'
  | 'MIRROR_NOT_ATTESTED'
  /* rights */
  | 'RIGHTS_ABSENT'
  | 'RIGHTS_STATE_UNKNOWN'
  | 'RIGHTS_BASIS_MISSING'
  | 'RIGHTS_ACQUISITION_METHOD_INVALID'
  /* metadata */
  | 'METADATA_INCOMPLETE'
  | 'LOCATOR_MISSING'
  /* archive-tree layout, raised by the operator-facing walk in `scripts/w11-ev-register-external.ts`.
   *
   * These describe the *folder tree* rather than a reference or its bytes: a slot with no file, a slot with two,
   * a folder named for a document kind the contract does not govern, a fiscal-year folder that is not a fiscal
   * year. They were emitted for two revisions while absent from this union, which cost nothing only because no
   * `tsc` run typechecked `scripts/`; the moment `include` was widened they became a compile error. Listing them
   * here makes the vocabulary closed in fact as well as in name — a walker cannot invent a code that the rest of
   * the system has never heard of.
   *
   * `UNREGISTERED_DOCUMENT` belongs to the same walk: it is what `--verify` reports for a file on disk that the
   * recorded footprint does not mention, which is the difference between "the archive grew" and "the archive
   * still matches what we registered". */
  | 'DOC_FOLDER_EMPTY'
  | 'DOC_SLOT_AMBIGUOUS'
  | 'DOC_TYPE_UNRECOGNISED'
  | 'FY_FOLDER_EMPTY'
  | 'FY_FOLDER_UNRECOGNISED'
  | 'NOT_A_PDF'
  | 'UNREGISTERED_DOCUMENT';

export type ExternalArchiveSeverity = 'REJECT' | 'WARN';

export interface ExternalArchiveFinding {
  readonly code: ExternalArchiveCode;
  readonly path: string;
  readonly detail: string;
  readonly severity: ExternalArchiveSeverity;
}

const reject = (code: ExternalArchiveCode, path: string, detail: string): ExternalArchiveFinding => ({
  code,
  path,
  detail,
  severity: 'REJECT',
});
const warn = (code: ExternalArchiveCode, path: string, detail: string): ExternalArchiveFinding => ({
  code,
  path,
  detail,
  severity: 'WARN',
});

/* ------------------------------------------------------------------ */
/* Digests                                                             */
/* ------------------------------------------------------------------ */

/** Lower-case hex SHA-256 of the exact bytes. The one primitive every check below rests on. */
export function sha256OfBytes(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** `sha256:<hex>` — the prefixed form used in manifests and evidence records. */
export function prefixedDigest(hex: string): string {
  return `sha256:${hex}`;
}

/* ------------------------------------------------------------------ */
/* Root resolution                                                     */
/* ------------------------------------------------------------------ */

export interface ExternalArchiveRoot {
  /** Absolute, real path of the configured root. **Never** written into a committed artifact. */
  readonly absoluteRoot: string;
  /** Where the root came from, so a record can say how it was configured without naming it. */
  readonly source: 'ARGUMENT' | 'ENVIRONMENT';
}

export interface ExternalRootResolution {
  readonly root: ExternalArchiveRoot | null;
  readonly findings: readonly ExternalArchiveFinding[];
}

/** Is `candidate` the repository root or anywhere beneath it? */
function isInsideRepository(candidate: string, repoRoot: string): boolean {
  let realCandidate: string;
  let realRepo: string;
  try {
    realRepo = realpathSync(resolve(repoRoot));
  } catch {
    realRepo = resolve(repoRoot);
  }
  try {
    realCandidate = realpathSync(candidate);
  } catch {
    realCandidate = resolve(candidate);
  }
  if (realCandidate === realRepo) return true;
  const rel = relative(realRepo, realCandidate);
  return rel.length > 0 && !rel.startsWith('..') && !isAbsolute(rel);
}

/**
 * Resolve and vet the archive root.
 *
 * Fails closed on every axis that matters: unconfigured, not absolute (a relative root would drift with the
 * working directory and quietly point somewhere else), missing, not a directory, or **inside the repository**.
 * The last is the one that would resurrect the `W11-EA` conflict, so it is a rejection and not a warning.
 */
export function resolveExternalArchiveRoot(
  repoRoot: string,
  explicitRoot?: string | null,
  env: Record<string, string | undefined> = process.env,
): ExternalRootResolution {
  const fromEnv = env[EVIDENCE_ARCHIVE_ENV];
  const configured = typeof explicitRoot === 'string' && explicitRoot.trim().length > 0 ? explicitRoot.trim() : fromEnv;
  const source: ExternalArchiveRoot['source'] = typeof explicitRoot === 'string' && explicitRoot.trim().length > 0 ? 'ARGUMENT' : 'ENVIRONMENT';

  if (configured === undefined || configured === null || configured.trim().length === 0) {
    return {
      root: null,
      findings: [
        reject(
          'ARCHIVE_ROOT_NOT_CONFIGURED',
          `${EVIDENCE_ARCHIVE_ENV}`,
          `no external evidence root is configured; set ${EVIDENCE_ARCHIVE_ENV} or pass one explicitly. A missing root is not an empty archive — it is an unconfigured one`,
        ),
      ],
    };
  }

  const findings: ExternalArchiveFinding[] = [];
  if (!isAbsolute(configured)) {
    findings.push(
      reject('ARCHIVE_ROOT_NOT_ABSOLUTE', 'archiveRoot', 'the external root must be an absolute path; a relative root moves with the working directory'),
    );
    return { root: null, findings };
  }
  if (isInsideRepository(configured, repoRoot)) {
    findings.push(
      reject(
        'ARCHIVE_ROOT_INSIDE_REPOSITORY',
        'archiveRoot',
        'the external root resolves inside the repository — that is the W11-EA conflict, not a resolution of it',
      ),
    );
    return { root: null, findings };
  }
  if (!existsSync(configured)) {
    findings.push(reject('ARCHIVE_ROOT_MISSING', 'archiveRoot', 'the configured external root does not exist on this machine'));
    return { root: null, findings };
  }
  let isDir = false;
  try {
    isDir = statSync(configured).isDirectory();
  } catch {
    findings.push(reject('ARCHIVE_ROOT_UNRESOLVABLE', 'archiveRoot', 'the configured root cannot be inspected'));
    return { root: null, findings };
  }
  if (!isDir) {
    findings.push(reject('ARCHIVE_ROOT_NOT_DIRECTORY', 'archiveRoot', 'the configured root is not a directory'));
    return { root: null, findings };
  }

  let absoluteRoot: string;
  try {
    absoluteRoot = realpathSync(configured);
  } catch {
    findings.push(reject('ARCHIVE_ROOT_UNRESOLVABLE', 'archiveRoot', 'the configured root cannot be resolved to a real path'));
    return { root: null, findings };
  }
  return { root: { absoluteRoot, source }, findings };
}

/* ------------------------------------------------------------------ */
/* References                                                          */
/* ------------------------------------------------------------------ */

export interface ParsedExternalReference {
  /** Path relative to the archive root, POSIX separators. `null` when the reference is unusable. */
  readonly relativePath: string | null;
  readonly findings: readonly ExternalArchiveFinding[];
}

/**
 * Parse an `external:` reference into a path relative to the archive root.
 *
 * Refuses absolute paths, `..` traversal, backslashes, an empty remainder and anything that resolves back
 * inside the repository. This is the containment check: a reference may only ever name a file *beneath* the
 * configured root, and the root itself was already proven to be outside the tree.
 */
export function parseExternalReference(reference: string, repoRoot: string, absoluteRoot?: string | null): ParsedExternalReference {
  const findings: ExternalArchiveFinding[] = [];
  const raw = typeof reference === 'string' ? reference.trim() : '';
  if (!raw.startsWith(EXTERNAL_REFERENCE_PREFIX)) {
    findings.push(
      reject(
        'EXTERNAL_PREFIX_MISSING',
        'reference',
        `an external archive reference must start with "${EXTERNAL_REFERENCE_PREFIX}"; a bare path would be read as repository-relative and a repository path would be read as external`,
      ),
    );
    return { relativePath: null, findings };
  }
  const remainder = raw.slice(EXTERNAL_REFERENCE_PREFIX.length);
  if (remainder.length === 0) {
    findings.push(reject('REFERENCE_EMPTY', 'reference', 'the reference names no file'));
    return { relativePath: null, findings };
  }
  if (remainder.includes('\\')) {
    findings.push(reject('REFERENCE_BACKSLASH', 'reference', 'the reference uses a backslash separator, which is not portable and is never written'));
    return { relativePath: null, findings };
  }
  if (isAbsolute(remainder) || /^[A-Za-z]:/.test(remainder)) {
    findings.push(
      reject('REFERENCE_ABSOLUTE_PATH', 'reference', 'the reference is an absolute path; references are relative to the configured root and a personal absolute path is never recorded'),
    );
    return { relativePath: null, findings };
  }
  const segments = remainder.split('/');
  if (segments.some((segment) => segment === '..')) {
    findings.push(reject('REFERENCE_TRAVERSAL', 'reference', 'the reference escapes the archive root'));
    return { relativePath: null, findings };
  }
  const normalised = segments.filter((segment) => segment.length > 0 && segment !== '.').join('/');
  if (normalised.length === 0) {
    findings.push(reject('REFERENCE_EMPTY', 'reference', 'the reference names no file'));
    return { relativePath: null, findings };
  }

  /* Belt and braces: even with the checks above, confirm the joined path is still beneath the root and still
   * outside the repository. A symlink or an odd segment should not be able to undo the containment. */
  if (absoluteRoot) {
    const joined = resolve(absoluteRoot, ...normalised.split('/'));
    const rel = relative(resolve(absoluteRoot), joined);
    if (rel.startsWith('..') || isAbsolute(rel)) {
      findings.push(reject('REFERENCE_TRAVERSAL', 'reference', 'the reference resolves outside the archive root'));
      return { relativePath: null, findings };
    }
    if (isInsideRepository(joined, repoRoot)) {
      findings.push(reject('REFERENCE_INSIDE_REPOSITORY', 'reference', 'the reference resolves inside the repository'));
      return { relativePath: null, findings };
    }
  }
  return { relativePath: normalised, findings };
}

/* ------------------------------------------------------------------ */
/* Reading and verifying                                               */
/* ------------------------------------------------------------------ */

export type ExternalReadOutcome =
  | { readonly status: 'READ'; readonly bytes: Buffer; readonly absolutePath: string }
  | { readonly status: 'ABSENT' | 'NOT_REGULAR' | 'UNREADABLE'; readonly finding: ExternalArchiveFinding };

/**
 * Read the bytes a parsed reference names, or say precisely why it could not.
 *
 * A missing file, a directory, a socket and an unreadable file are **different** outcomes, because "the file
 * is gone" and "the file is not a file" are different things to tell an operator who is trying to fix it.
 */
export function readExternalBytes(relativePath: string, absoluteRoot: string): ExternalReadOutcome {
  const absolutePath = resolve(absoluteRoot, ...relativePath.split('/'));
  if (!existsSync(absolutePath)) {
    return {
      status: 'ABSENT',
      finding: reject('SOURCE_FILE_ABSENT', 'reference', 'no file at the referenced path — the record describes a document that is not there'),
    };
  }
  try {
    if (!statSync(absolutePath).isFile()) {
      return { status: 'NOT_REGULAR', finding: reject('SOURCE_FILE_NOT_REGULAR', 'reference', 'the referenced path is not a regular file') };
    }
  } catch {
    return { status: 'UNREADABLE', finding: reject('SOURCE_FILE_UNREADABLE', 'reference', 'the referenced path cannot be inspected') };
  }
  try {
    return { status: 'READ', bytes: readFileSync(absolutePath), absolutePath };
  } catch {
    return { status: 'UNREADABLE', finding: reject('SOURCE_FILE_UNREADABLE', 'reference', 'the referenced file cannot be read') };
  }
}

/* ------------------------------------------------------------------ */
/* Rights                                                              */
/* ------------------------------------------------------------------ */

/**
 * The one shape a rights evaluation may take.
 *
 * `independentSourceRightsVerification` and `redistribution` are **literal** types with a single permitted
 * value each, mirroring `AuthorizationReference`. A record cannot claim an independent review or a
 * redistribution right because there is nowhere to write one.
 */
export interface ArchiveRightsEvaluation {
  readonly state: SourceRightsState;
  readonly basis: string;
  /** Always `NOT_CLAIMED`. An operator's assertion is accountability, not authentication. */
  readonly independentSourceRightsVerification: 'NOT_CLAIMED';
  /** Always `NOT_AUTHORISED`. Nothing here conveys a publication or redistribution right. */
  readonly redistribution: 'NOT_AUTHORISED';
  readonly acquisitionMethod: ArchiveAcquisitionMethod;
  readonly findings: readonly ExternalArchiveFinding[];
}

/**
 * Evaluate the rights declaration attached to an external document.
 *
 * `OPERATOR_ASSERTED` is the only state that can pass, and only with a non-empty basis — the same rule
 * `assertSourceRights` enforces, applied here so that an external record cannot sidestep it by carrying its own
 * copy of the logic. `UNKNOWN`, an absent declaration, and a `SYNTHETIC` state on a real filing all fail closed.
 */
export function evaluateArchiveRights(
  declaration: SourceRightsDeclaration | null | undefined,
  acquisitionMethod: ArchiveAcquisitionMethod | string | null | undefined,
): ArchiveRightsEvaluation {
  const findings: ExternalArchiveFinding[] = [];
  const method = typeof acquisitionMethod === 'string' ? acquisitionMethod : 'UNKNOWN';
  if (!ARCHIVE_ACQUISITION_METHODS.includes(method as ArchiveAcquisitionMethod)) {
    findings.push(
      reject(
        'RIGHTS_ACQUISITION_METHOD_INVALID',
        'rights.acquisitionMethod',
        `"${method}" is not a recorded acquisition method; there is no automated-retrieval member and none may be claimed`,
      ),
    );
  }

  if (declaration === null || declaration === undefined) {
    findings.push(
      reject('RIGHTS_ABSENT', 'rights', 'no rights declaration was supplied; an absent declaration is UNKNOWN, and nothing is not permission'),
    );
    return {
      state: 'UNKNOWN',
      basis: '',
      independentSourceRightsVerification: 'NOT_CLAIMED',
      redistribution: 'NOT_AUTHORISED',
      acquisitionMethod: method as ArchiveAcquisitionMethod,
      findings,
    };
  }

  const state = declaration.state;
  const basis = typeof declaration.basis === 'string' ? declaration.basis.trim() : '';
  if (state === 'UNKNOWN') {
    findings.push(reject('RIGHTS_STATE_UNKNOWN', 'rights.state', 'the declaration states UNKNOWN; unknown rights fail closed rather than being treated as permission'));
  } else if (state === 'SYNTHETIC') {
    findings.push(
      reject('RIGHTS_STATE_UNKNOWN', 'rights.state', 'a real filing cannot be declared SYNTHETIC; that state describes generated data, not a source document'),
    );
  } else if (state !== 'OPERATOR_ASSERTED') {
    findings.push(reject('RIGHTS_STATE_UNKNOWN', 'rights.state', `"${String(state)}" is not a governed rights state`));
  }
  if (state === 'OPERATOR_ASSERTED' && basis.length === 0) {
    findings.push(reject('RIGHTS_BASIS_MISSING', 'rights.basis', 'an OPERATOR_ASSERTED declaration must state the basis on which the operator holds the right'));
  }

  return {
    state,
    basis,
    independentSourceRightsVerification: 'NOT_CLAIMED',
    redistribution: 'NOT_AUTHORISED',
    acquisitionMethod: method as ArchiveAcquisitionMethod,
    findings,
  };
}

/* ------------------------------------------------------------------ */
/* The contract                                                        */
/* ------------------------------------------------------------------ */

/**
 * What a committed record may say about an externally held source document.
 *
 * Everything here is **metadata**: a digest, a size, a locator, a date, a provenance class and a rights
 * evaluation. No field can hold filing text, and none holds an absolute path — the path is written as a
 * root-relative reference plus the *fact* that the root is externally configured, never the root itself.
 */
export interface ExternalArchiveReference {
  readonly externalRef: string;
  readonly sha256: string;
  readonly bytes: number;
  readonly capturedAt: string;
  readonly fidelity: ArchiveFidelity;
  readonly provenance: ArchiveProvenance;
  readonly acquisitionMethod: ArchiveAcquisitionMethod;
  readonly locator: string;
  readonly rights: ArchiveRightsEvaluation;
  readonly attestation?: { readonly attestedBy: string; readonly attestedAt: string; readonly reference: string };
  readonly notes?: string;
}

export interface ExternalArchiveDocumentInput {
  readonly externalRef: string;
  readonly expectedSha256: string;
  readonly expectedBytes?: number;
  readonly capturedAt: string;
  readonly fidelity: ArchiveFidelity | string;
  readonly provenance: ArchiveProvenance | string;
  readonly acquisitionMethod: ArchiveAcquisitionMethod | string;
  readonly locator: string;
  readonly rights: SourceRightsDeclaration | null | undefined;
  readonly attestation?: { readonly attestedBy: string; readonly attestedAt: string; readonly reference: string };
  readonly notes?: string;
}

export interface ExternalArchiveEvaluation {
  readonly accepted: boolean;
  /** Hex digest of the bytes actually read, or `null` when nothing could be read. */
  readonly observedSha256: string | null;
  readonly observedBytes: number | null;
  readonly findings: readonly ExternalArchiveFinding[];
  /** Present only when the document was accepted. */
  readonly reference: ExternalArchiveReference | null;
}

export interface ExternalArchiveContext {
  readonly repoRoot: string;
  readonly absoluteRoot: string;
  readonly gateOwner: string;
  readonly minBytes?: number;
}

/**
 * Verify one externally held source document against the bytes on disk.
 *
 * Order: reference shape, then bytes, then digest, then fidelity, then provenance, then rights, then metadata.
 * Hashing a path that is wrong tells an operator nothing useful, so the cheap structural refusals come first.
 *
 * The digest is recomputed **from the actual bytes** on every call. A file edited after capture, truncated,
 * swapped for another or re-pointed by a moved symlink therefore fails here rather than being silently
 * re-described — which is the whole reason the digest, not the path, is the document's identity.
 */
export function verifyExternalArchiveDocument(
  input: ExternalArchiveDocumentInput,
  context: ExternalArchiveContext,
): ExternalArchiveEvaluation {
  const findings: ExternalArchiveFinding[] = [];
  const minBytes = context.minBytes ?? MIN_EXTERNAL_PRIMARY_BYTES;

  const parsed = parseExternalReference(input.externalRef, context.repoRoot, context.absoluteRoot);
  findings.push(...parsed.findings);

  const rights = evaluateArchiveRights(input.rights, input.acquisitionMethod);
  findings.push(...rights.findings);

  if (!ARCHIVE_FIDELITY_STATES.includes(input.fidelity as ArchiveFidelity)) {
    findings.push(reject('FIDELITY_NOT_BYTE_IDENTICAL', 'fidelity', `"${String(input.fidelity)}" is not a governed fidelity state`));
  } else if (input.fidelity !== 'BYTE_IDENTICAL') {
    findings.push(
      reject(
        'FIDELITY_NOT_BYTE_IDENTICAL',
        'fidelity',
        'only byte-identical primary bytes may be cited: hashing a derivative proves nothing about the document it was made from',
      ),
    );
  }

  if (!ARCHIVE_PROVENANCE_CLASSES.includes(input.provenance as ArchiveProvenance)) {
    findings.push(reject('PROVENANCE_UNKNOWN', 'provenance', `"${String(input.provenance)}"`));
  } else if (!ADMISSIBLE_ARCHIVE_PROVENANCE.includes(input.provenance as ArchiveProvenance)) {
    const attestation = input.attestation;
    const attested =
      attestation !== undefined &&
      attestation.attestedBy === context.gateOwner &&
      typeof attestation.reference === 'string' &&
      attestation.reference.trim().length > 0 &&
      typeof attestation.attestedAt === 'string' &&
      attestation.attestedAt.trim().length > 0;
    if (!attested) {
      findings.push(
        reject(
          'MIRROR_NOT_ATTESTED',
          'provenance',
          'a third-party mirror needs a Gate Owner chain-of-custody attestation — a hash proves the file did not change, not that the issuer published it',
        ),
      );
    }
  }

  if (typeof input.expectedSha256 !== 'string' || !SHA256_HEX.test(input.expectedSha256)) {
    findings.push(reject('DIGEST_MALFORMED', 'expectedSha256', `"${String(input.expectedSha256)}" is not 64 lower-case hex characters`));
  }
  if (typeof input.locator !== 'string' || input.locator.trim().length === 0) {
    findings.push(reject('LOCATOR_MISSING', 'locator', 'a document with no page or section locator cannot be checked by a reviewer'));
  }
  if (typeof input.capturedAt !== 'string' || input.capturedAt.trim().length === 0) {
    findings.push(reject('METADATA_INCOMPLETE', 'capturedAt', 'the capture date is not recorded'));
  }

  let observedSha256: string | null = null;
  let observedBytes: number | null = null;

  if (parsed.relativePath !== null) {
    const read = readExternalBytes(parsed.relativePath, context.absoluteRoot);
    if (read.status !== 'READ') {
      findings.push(read.finding);
    } else {
      observedBytes = read.bytes.length;
      observedSha256 = sha256OfBytes(read.bytes);
      if (observedBytes < minBytes) {
        findings.push(
          reject(
            'SOURCE_TOO_SMALL',
            'reference',
            `${observedBytes} bytes is below ${minBytes} — this is an error page or a placeholder, not a published filing`,
          ),
        );
      }
      if (typeof input.expectedSha256 === 'string' && SHA256_HEX.test(input.expectedSha256) && observedSha256 !== input.expectedSha256) {
        findings.push(
          reject(
            'DIGEST_MISMATCH',
            'expectedSha256',
            `the file hashes to ${observedSha256.slice(0, 12)}…, the record says ${input.expectedSha256.slice(0, 12)}… — the bytes are not the bytes that were captured`,
          ),
        );
      }
      if (typeof input.expectedBytes === 'number') {
        if (!Number.isInteger(input.expectedBytes) || input.expectedBytes <= 0) {
          findings.push(reject('METADATA_INCOMPLETE', 'expectedBytes', `"${String(input.expectedBytes)}" is not a positive integer`));
        } else if (input.expectedBytes !== observedBytes) {
          findings.push(reject('SOURCE_FILE_RESIZED', 'expectedBytes', `recorded ${input.expectedBytes} bytes, found ${observedBytes}`));
        }
      }
    }
  }

  const accepted = !findings.some((finding) => finding.severity === 'REJECT');
  const reference: ExternalArchiveReference | null = accepted
    ? {
        externalRef: `${EXTERNAL_REFERENCE_PREFIX}${parsed.relativePath ?? ''}`,
        sha256: observedSha256 ?? input.expectedSha256,
        bytes: observedBytes ?? 0,
        capturedAt: input.capturedAt,
        fidelity: input.fidelity as ArchiveFidelity,
        provenance: input.provenance as ArchiveProvenance,
        acquisitionMethod: rights.acquisitionMethod,
        locator: input.locator.trim(),
        rights: { ...rights, findings: [] },
        ...(input.attestation === undefined ? {} : { attestation: input.attestation }),
        ...(input.notes === undefined ? {} : { notes: input.notes }),
      }
    : null;

  return { accepted, observedSha256, observedBytes, findings, reference };
}

/* ------------------------------------------------------------------ */
/* Re-verification                                                     */
/* ------------------------------------------------------------------ */

export interface ExternalReverification {
  readonly ok: boolean;
  readonly findings: readonly string[];
}

/**
 * Re-check previously accepted references against the archive as it is **now**.
 *
 * Run on every reuse. This is what makes an external record durable: the committed artifact holds a digest, and
 * the file is re-hashed at read time, so a file that was replaced between two runs is caught by the run that
 * would otherwise have relied on it.
 */
export function reverifyExternalArchive(
  references: readonly ExternalArchiveReference[],
  context: ExternalArchiveContext,
): ExternalReverification {
  const findings: string[] = [];
  for (const reference of references) {
    const parsed = parseExternalReference(reference.externalRef, context.repoRoot, context.absoluteRoot);
    if (parsed.relativePath === null) {
      findings.push(`${reference.externalRef}: reference is no longer usable (${parsed.findings.map((f) => f.code).join(', ')})`);
      continue;
    }
    const read = readExternalBytes(parsed.relativePath, context.absoluteRoot);
    if (read.status !== 'READ') {
      findings.push(`${reference.externalRef}: ${read.finding.code} — the source file is no longer present`);
      continue;
    }
    const actual = sha256OfBytes(read.bytes);
    if (actual !== reference.sha256) {
      findings.push(`${reference.externalRef}: bytes changed since capture (${reference.sha256.slice(0, 12)}… → ${actual.slice(0, 12)}…)`);
      continue;
    }
    if (read.bytes.length !== reference.bytes) {
      findings.push(`${reference.externalRef}: size changed from ${reference.bytes} to ${read.bytes.length}`);
    }
  }
  return { ok: findings.length === 0, findings };
}

/* ------------------------------------------------------------------ */
/* The committed artifact                                              */
/* ------------------------------------------------------------------ */

export const EXTERNAL_ARCHIVE_REGISTER_SCHEMA = 'W11-EE-EXTERNAL-ARCHIVE-V1' as const;

/**
 * Build the register that **may** be committed.
 *
 * This is where the no-commit rule is enforced by construction rather than by convention:
 *
 *  - no field holds bytes, a base64 payload, or document text;
 *  - no field holds the archive root, an absolute path, or any component of one — a reader learns *that* a root
 *    is externally configured and *which file relative to it*, which is all a reviewer needs to re-check;
 *  - the root's configuration source (`ENVIRONMENT` / `ARGUMENT`) is recorded as an enum, so a reviewer can see
 *    the root was supplied at run time without learning where it is.
 */
export interface ExternalArchiveRegister {
  readonly schema: typeof EXTERNAL_ARCHIVE_REGISTER_SCHEMA;
  readonly generatedFor: string;
  readonly rootConfigured: boolean;
  readonly rootSource: 'ARGUMENT' | 'ENVIRONMENT' | null;
  /** True because this contract *requires* the root to resolve outside the repository. */
  readonly documentsOutsideRepository: true;
  readonly rightsPolicy: {
    readonly operatorAssertionIs: 'accountability, not authentication';
    readonly independentSourceRightsVerification: 'NOT_CLAIMED';
    readonly redistribution: 'NOT_AUTHORISED';
    readonly unknownRightsFailClosed: true;
    readonly automatedRetrievalSupported: false;
  };
  readonly documents: readonly ExternalArchiveReference[];
}

export function buildExternalArchiveRegister(
  references: readonly ExternalArchiveReference[],
  options: { readonly generatedFor: string; readonly root: ExternalArchiveRoot | null; readonly findings?: readonly ExternalArchiveFinding[] },
): ExternalArchiveRegister {
  return {
    schema: EXTERNAL_ARCHIVE_REGISTER_SCHEMA,
    generatedFor: options.generatedFor,
    rootConfigured: options.root !== null,
    rootSource: options.root?.source ?? null,
    documentsOutsideRepository: true,
    rightsPolicy: {
      operatorAssertionIs: 'accountability, not authentication',
      independentSourceRightsVerification: 'NOT_CLAIMED',
      redistribution: 'NOT_AUTHORISED',
      unknownRightsFailClosed: true,
      automatedRetrievalSupported: false,
    },
    documents: [...references],
  };
}

/* ------------------------------------------------------------------ */
/* Committed-artifact guard                                            */
/* ------------------------------------------------------------------ */

/** Extensions that can only ever be a source document, never a reviewable text artifact. */
const BINARY_DOCUMENT_EXTENSIONS = Object.freeze([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.zip',
  '.rar',
  '.7z',
  '.gz',
  '.tar',
  '.png',
  '.jpg',
  '.jpeg',
  '.tif',
  '.tiff',
] as const);

/**
 * One path that was already committed before `W11-EE`, pinned by digest.
 *
 * Grandfathering is recorded rather than assumed. A digest makes the exception **inert**: if the file at that
 * path changes, the pinned value no longer matches and the guard starts refusing it again. An exception that
 * cannot silently admit new bytes is not a loophole; it is a receipt for a debt.
 */
export interface GrandfatheredDocument {
  readonly path: string;
  readonly sha256: string;
  readonly bytes: number;
  /** Why this file is here and what it is. Recorded so remediation never has to re-derive it. */
  readonly classification: 'SOURCE_DOCUMENT' | 'EXCHANGE_CAPTURE' | 'UNCLASSIFIED';
  readonly remediation: string;
}

/** The shape of the committed exception register. */
export interface GrandfatheringRegister {
  readonly schema: 'W11-EE-GRANDFATHERED-SOURCE-DOCUMENTS-V1';
  /**
   * The number of files found by the sweep, restated so a reader can check the list was not quietly shortened.
   * The guard verifies `entries.length === expectedCount` and refuses if the two disagree.
   */
  readonly expectedCount: number;
  readonly baselineCommit: string;
  readonly policy: string;
  readonly entries: readonly GrandfatheredDocument[];
}

export interface LeakFinding {
  readonly path: string;
  readonly reason: string;
}

/**
 * Guard a list of committed paths: refuse a source document placed under the governed evidence root.
 *
 * This exists because the resolution to `W11-EA` must be **checkable**, not merely documented. `EVIDENCE_ROOT`
 * is the one directory whose purpose is to hold governed primary bytes, and it is not git-ignored, so a binary
 * document there is exactly the mistake this contract is meant to prevent.
 *
 * The guard is deliberately narrow in three ways, and each narrowness is a decision:
 *  - it polices `evidence/real-issuer/` only — `evidence/integration/` holds UI screenshots and capability
 *    workbooks that are legitimate review artifacts, and widening the net would bury the finding that matters;
 *  - it does not police `.txt`/`.json`/`.md` review artifacts, which legitimately live under the root;
 *  - it honours a **digest-pinned** grandfather list, so the 40 files committed before this contract are
 *    recorded as debt rather than deleted, while any *new* file — and any *change* to an old one — still fails.
 */
export function assertNoSourceDocumentsCommitted(
  paths: readonly string[],
  evidenceRoot = 'evidence/real-issuer/',
  grandfathering?: GrandfatheringRegister | null,
  digestOf?: (path: string) => string | null,
): LeakFinding[] {
  const findings: LeakFinding[] = [];

  if (grandfathering !== undefined && grandfathering !== null && grandfathering.entries.length !== grandfathering.expectedCount) {
    findings.push({
      path: '<grandfathering register>',
      reason: `the register lists ${grandfathering.entries.length} entries but declares ${grandfathering.expectedCount} — a shortened exception list is not an exception list`,
    });
  }

  const pinned = new Map<string, GrandfatheredDocument>();
  for (const entry of grandfathering?.entries ?? []) pinned.set(entry.path.toLowerCase(), entry);

  for (const path of paths) {
    const lower = path.toLowerCase();
    const extension = BINARY_DOCUMENT_EXTENSIONS.find((candidate) => lower.endsWith(candidate));
    if (extension === undefined) continue;
    if (!lower.startsWith(evidenceRoot.toLowerCase())) continue;

    const exception = pinned.get(lower);
    if (exception !== undefined) {
      /* The exception only holds while the bytes are the ones that were grandfathered. If a digest reader is
       * supplied and disagrees, the file is refused: a pinned path is not a licence to change a file. */
      if (digestOf !== undefined) {
        const actual = digestOf(path);
        if (actual !== null && actual !== exception.sha256) {
          findings.push({
            path,
            reason: `grandfathered bytes have changed (pinned ${exception.sha256.slice(0, 12)}…, found ${actual.slice(0, 12)}…) — the exception does not extend to new bytes`,
          });
        }
      }
      continue;
    }

    findings.push({
      path,
      reason: `a ${extension} document under the governed evidence root would be committed; source documents live in the external archive, not in the tree`,
    });
  }
  return findings;
}

/** Convenience: the POSIX-separated path segments of a reference, for readers that need to walk one. */
export function referenceSegments(reference: ExternalArchiveReference): string[] {
  return reference.externalRef
    .slice(EXTERNAL_REFERENCE_PREFIX.length)
    .split(sep === '/' ? '/' : '/')
    .filter((segment) => segment.length > 0);
}
