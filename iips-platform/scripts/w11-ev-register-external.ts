#!/usr/bin/env tsx
/**
 * W11-EV — register hospitality E-06 source documents with the external evidence archive.
 *
 * ## Why this exists, and why it is not a copy
 *
 * The operator holds filings in a folder tree outside the repository
 * (`G:\W05_Filings\hospitality_e06\docs\<ISSUER>\<FY>\<DOC_TYPE>\…`). The obvious move — copy them under
 * `evidence/real-issuer/` and commit — is **refused by two standing rules at once**:
 *
 *  1. `intake.ts` `EVIDENCE_ROOT` governs repository-relative archived bytes, and `evidence/` is **not**
 *     git-ignored (`git check-ignore` returns nothing), so anything placed there is committed;
 *  2. no source document or filing text may ever enter the repository.
 *
 * `W11-EE` / `W11-EF` resolved exactly this collision with `externalArchive.ts`: the identity of a document is
 * its **SHA-256**, not its location, so the bytes stay where the operator saved them and the repository carries a
 * **digest-only** reference. This script is the operational front door to that contract for the hospitality batch.
 *
 * It does not move, copy, download or rewrite a byte of evidence. It:
 *
 *  - walks `<root>/<ISSUER>/<FY>/<DOC_TYPE>/` and classifies every file;
 *  - recomputes each SHA-256 **from the bytes on disk** — never from a manifest, never from the operator's word;
 *  - validates each document against the `externalArchive` contract (shape, bytes, digest, fidelity, provenance,
 *    rights) and reports every refusal with its closed-vocabulary code;
 *  - writes a **committed footprint** that contains only `external:` references, digests and byte counts — no
 *    absolute path, no root, no document text;
 *  - reports what is missing per fiscal year against the `FIELD_SOURCES` document-kind coverage the extraction
 *    layer actually needs.
 *
 * ## What it deliberately does not do
 *
 * It does not admit an observation, satisfy `E-06`, or claim a document is sufficient evidence. Registration is a
 * provenance act: it says "these bytes existed, hashed to this, and the operator asserts the right to hold them".
 * Every gate floor — 12 observations, 2 fiscal years, 8 band families, ≥2 business models — is untouched.
 *
 * Usage:
 *   IIPS_EVIDENCE_ARCHIVE_DIR=/path/to/hospitality_e06/docs \
 *     tsx scripts/w11-ev-register-external.ts LEMON_TREE
 *
 *   # verify an existing register against the bytes on disk, without rewriting:
 *     tsx scripts/w11-ev-register-external.ts LEMON_TREE --verify
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve, resolve as pathResolve, sep } from 'node:path';

import {
  EXTERNAL_REFERENCE_PREFIX,
  HOSPITALITY_REQUIRED_INPUT_FIELDS,
  buildExternalArchiveRegister,
  evaluateArchiveRights,
  resolveExternalArchiveRoot,
  verifyExternalArchiveDocument,
  type DocumentKind,
  type ExternalArchiveCode,
  type ExternalArchiveReference,
} from '../src/qualification/observations';
import type { SourceRightsDeclaration } from '../src/investment/fundamentals/manifest';

const REPO = resolve(__dirname, '../..');
const OUT_ROOT = 'iips-platform/qualification/hospitality-batch-1/external-registers';

/* The document kinds the extraction layer can consume. Anything else in the tree is reported, not silently
 * dropped, because an operator who saved a `SEGMENT_NOTE` into `INVESTOR_PRESENTATION` needs to know. */
const KNOWN_DOC_TYPES = new Set(['ANNUAL_REPORT', 'RESULTS_RELEASE', 'INVESTOR_PRESENTATION', 'SEGMENT_NOTE', 'REGULATORY_FILING']);

/* The eight inputs a v3.1.0 record must supply — `demandQualityMix` is retired by `PA-W11-VER-02` and is not part
 * of the coverage question this script answers. Derived from the engine's own list rather than restated, so this
 * script cannot drift from the sealing path without a type error. */
type RequiredInputField = (typeof HOSPITALITY_REQUIRED_INPUT_FIELDS)[number];

/** Fiscal-year folder -> period end. Indian issuers close 31 March. A folder that does not match is refused. */
const FY_PATTERN = /^FY(\d{4})-(\d{2})$/;
const periodEndFor = (folder: string): string | null => {
  const m = FY_PATTERN.exec(folder);
  if (m === null) return null;
  const startYear = Number(m[1]);
  const endSuffix = Number(m[2]);
  // FY2022-23 -> starts 2022, ends 2023. A mismatch means the folder name is inconsistent with itself.
  if (endSuffix !== (startYear + 1) % 100) return null;
  return `${startYear + 1}-03-31`;
};

const periodStartFor = (periodEnd: string): string => `${Number(periodEnd.slice(0, 4)) - 1}-04-01`;

const sha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

interface Candidate {
  readonly fiscalYear: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly docType: string;
  readonly fileName: string;
  readonly absolutePath: string;
  readonly externalRef: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly isPdf: boolean;
}

interface Refusal {
  readonly path: string;
  readonly code: ExternalArchiveCode;
  readonly detail: string;
}

const argv = process.argv.slice(2);
const verifyOnly = argv.includes('--verify');
const positional = argv.filter((a) => !a.startsWith('--'));
const issuerArg = positional[0];
const rightsBasisArg = argv.includes('--rights-basis') ? argv[argv.indexOf('--rights-basis') + 1] : undefined;
/** Optional: the operator's own audit bundle. When supplied, its digests and byte counts are checked against the
 *  bytes on disk, and its PDF screening is used for CONTENT-level coverage instead of kind-level coverage. */
const bundleArg = argv.includes('--bundle') ? argv[argv.indexOf('--bundle') + 1] : undefined;

if (issuerArg === undefined) {
  console.error('usage: tsx scripts/w11-ev-register-external.ts <ISSUER_FOLDER> [--verify] [--rights-basis "<basis>"]');
  console.error('  the archive root comes from IIPS_EVIDENCE_ARCHIVE_DIR (or --root), never from a committed file');
  process.exit(2);
}

const resolution = resolveExternalArchiveRoot(REPO, argv.includes('--root') ? argv[argv.indexOf('--root') + 1] : undefined);
if (resolution.root === null) {
  console.error('REFUSED — no external archive root.');
  for (const f of resolution.findings) console.error(`  ${f.code}: ${f.detail}`);
  console.error('\nSet IIPS_EVIDENCE_ARCHIVE_DIR to the directory holding <ISSUER>/<FY>/<DOC_TYPE>/.');
  process.exit(2);
}

const issuerDir = join(resolution.root.absoluteRoot, issuerArg);
if (!existsSync(issuerDir) || !statSync(issuerDir).isDirectory()) {
  console.error(`REFUSED — ${issuerArg} is not a directory under the configured archive root.`);
  process.exit(2);
}

const gateOwner = 'Principal / Program Authority (Ramki)';

/* ---------------------------------------------------------------- */
/* 1. Walk the tree                                                  */
/* ---------------------------------------------------------------- */

const candidates: Candidate[] = [];
const refusals: Refusal[] = [];

const fiscalYearFolders = readdirSync(issuerDir, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();

if (fiscalYearFolders.length === 0) {
  console.error(`REFUSED — ${issuerArg} contains no fiscal-year folders.`);
  process.exit(2);
}

for (const fyFolder of fiscalYearFolders) {
  const periodEnd = periodEndFor(fyFolder);
  if (periodEnd === null) {
    refusals.push({ path: `${issuerArg}/${fyFolder}`, code: 'FY_FOLDER_UNRECOGNISED', detail: `"${fyFolder}" is not an Indian fiscal-year folder (expected FYYYYY-YY ending in a consistent year)` });
    continue;
  }
  const fyDir = join(issuerDir, fyFolder);
  const docTypeFolders = readdirSync(fyDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();

  if (docTypeFolders.length === 0) {
    refusals.push({ path: `${issuerArg}/${fyFolder}`, code: 'FY_FOLDER_EMPTY', detail: 'no document-kind folder inside this fiscal year' });
    continue;
  }

  for (const docType of docTypeFolders) {
    if (!KNOWN_DOC_TYPES.has(docType)) {
      refusals.push({ path: `${issuerArg}/${fyFolder}/${docType}`, code: 'DOC_TYPE_UNRECOGNISED', detail: `"${docType}" is not a governed document kind (${[...KNOWN_DOC_TYPES].join(', ')})` });
      continue;
    }
    const docDir = join(fyDir, docType);
    const entries = readdirSync(docDir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name).sort();

    if (entries.length === 0) {
      refusals.push({ path: `${issuerArg}/${fyFolder}/${docType}`, code: 'DOC_FOLDER_EMPTY', detail: 'the document-kind folder holds no file' });
      continue;
    }
    if (entries.length > 1) {
      refusals.push({ path: `${issuerArg}/${fyFolder}/${docType}`, code: 'DOC_SLOT_AMBIGUOUS', detail: `${entries.length} files in one slot (${entries.join(', ')}); one document per issuer-period-kind. Split or remove rather than leaving the choice implicit` });
    }

    for (const fileName of entries) {
      const absolutePath = join(docDir, fileName);
      const stat = statSync(absolutePath);
      const relToRoot = relative(resolution.root.absoluteRoot, absolutePath);
      // The contract refuses a Windows drive letter, a backslash and traversal; normalise to forward slashes.
      const normalised = relToRoot.split(sep).join('/');
      candidates.push({
        fiscalYear: fyFolder,
        periodStart: periodStartFor(periodEnd),
        periodEnd,
        docType,
        fileName,
        absolutePath,
        externalRef: `${EXTERNAL_REFERENCE_PREFIX}${normalised}`,
        bytes: stat.size,
        sha256: sha256(readFileSync(absolutePath)),
        isPdf: readFileSync(absolutePath).subarray(0, 5).toString('latin1') === '%PDF-',
      });
    }
  }
}

/* ---------------------------------------------------------------- */
/* 2. Verify each document against the external archive contract      */
/* ---------------------------------------------------------------- */

/**
 * The operator's rights declaration. `OPERATOR_ASSERTED` is the only state that can pass, and it needs a stated
 * basis. The default records the honest position for filings an operator saved by hand from an issuer's public
 * disclosures — it is an assertion of accountability, never a verification, and the contract stamps
 * `NOT_CLAIMED` / `NOT_AUTHORISED` on every evaluation regardless.
 */
const rightsDeclaration: SourceRightsDeclaration = Object.freeze({
  state: 'OPERATOR_ASSERTED',
  basis:
    rightsBasisArg ??
    'Public disclosure published by the issuer on its own website and saved by the operator for personal local analysis; no redistribution is made or claimed',
  note: 'Registered under the single-user local personal application determination (PA-DECISION-PERSONAL-USE, 2026-11-08).',
});

/**
 * In `--verify` mode the expected digest comes from the **previously recorded** footprint, never from the bytes
 * currently on disk. This is the difference between verifying a reference and re-hashing a file: if the digest is
 * recomputed and then compared to itself, every tampered file passes, which is exactly the failure this mode
 * exists to catch. Registration establishes the reference; verification holds it.
 */
const priorByRef = new Map<string, { sha256: string; bytes: number }>();
if (verifyOnly) {
  const priorPath = resolve(REPO, OUT_ROOT, `${issuerArg.toLowerCase()}.json`);
  if (!existsSync(priorPath)) {
    console.error(`REFUSED — --verify found no prior footprint at ${OUT_ROOT}/${issuerArg.toLowerCase()}.json.`);
    console.error('  Register first (without --verify) so there is a recorded digest to verify against.');
    process.exit(2);
  }
  const prior = JSON.parse(readFileSync(priorPath, 'utf8')) as {
    documents?: ReadonlyArray<{ externalRef: string; sha256: string; bytes: number }>;
  };
  for (const doc of prior.documents ?? []) priorByRef.set(doc.externalRef, { sha256: doc.sha256, bytes: doc.bytes });
  if (priorByRef.size === 0) {
    console.error('REFUSED — the prior footprint records no documents to verify.');
    process.exit(2);
  }
}

const references: ExternalArchiveReference[] = [];
const findings: Refusal[] = [...refusals];

for (const candidate of candidates) {
  const prior = priorByRef.get(candidate.externalRef);
  if (verifyOnly && prior === undefined) {
    findings.push({
      path: `${issuerArg}/${candidate.fiscalYear}/${candidate.docType}/${candidate.fileName}`,
      code: 'UNREGISTERED_DOCUMENT',
      detail: 'this file is on disk but was not in the recorded footprint; run without --verify to register it',
    });
    continue;
  }

  const evaluation = verifyExternalArchiveDocument(
    {
      externalRef: candidate.externalRef,
      // Verify against the recorded digest; register with the digest measured now.
      expectedSha256: prior?.sha256 ?? candidate.sha256,
      expectedBytes: prior?.bytes ?? candidate.bytes,
      capturedAt: '2026-12-10',
      fidelity: 'BYTE_IDENTICAL',
      provenance: 'ISSUER_PRIMARY',
      acquisitionMethod: 'OPERATOR_SUPPLIED_FILE',
      locator: `${candidate.docType} for ${candidate.fiscalYear}, saved as ${candidate.fileName}`,
      rights: rightsDeclaration,
      notes: candidate.isPdf ? undefined : 'the file does not begin with the %PDF- signature',
    },
    { repoRoot: REPO, absoluteRoot: resolution.root.absoluteRoot, gateOwner },
  );

  for (const f of evaluation.findings) {
    findings.push({ path: `${issuerArg}/${candidate.fiscalYear}/${candidate.docType}/${candidate.fileName}`, code: f.code, detail: f.detail });
  }
  if (evaluation.accepted && evaluation.reference !== null) references.push(evaluation.reference);

  if (evaluation.accepted && !candidate.isPdf) {
    findings.push({ path: `${issuerArg}/${candidate.fiscalYear}/${candidate.docType}/${candidate.fileName}`, code: 'NOT_A_PDF', detail: 'accepted by the archive contract, but not a PDF — a filing saved as HTML or a proxy page is not primary bytes' });
  }
}

/* ---------------------------------------------------------------- */
/* 2b. Cross-check against the operator's audit bundle, if supplied    */
/* ---------------------------------------------------------------- */

/* Kind-level coverage answers "could a document of this kind carry the input". Content-level coverage answers
 * "does this PDF actually contain it". They are different questions and the second one is the operative one: a
 * 190-page annual report that never prints a like-for-like growth figure cannot supply `revparGrowth` no matter
 * what kind of document it is. When the operator supplies their screening bundle, the stronger check is used. */
const bundleCrossCheck: {
  supplied: boolean;
  digestMatches: number;
  digestMismatches: string[];
  byteMismatches: string[];
  absentInBundle: Set<string>;
  acquiredButNotInBundle: string[];
  screening: Map<string, Record<string, boolean>>;
  unscreened: Map<string, string>;
  recordsInFile: number;
  recordsForIssuer: number;
  duplicateSlots: number;
  bundleIssuer?: string;
  /** Which part of the bundle supplied the declared digests. `register_rows` is preferred; the manifest records
   *  are used when the register has none, which would otherwise make the comparison silently vacuous. */
  digestSource?: 'register_rows' | 'manifest_slice.records';
} = {
  supplied: bundleArg !== undefined,
  digestMatches: 0,
  digestMismatches: [],
  byteMismatches: [],
  absentInBundle: new Set<string>(),
  acquiredButNotInBundle: [],
  screening: new Map<string, Record<string, boolean>>(),
  unscreened: new Map<string, string>(),
  recordsInFile: 0,
  recordsForIssuer: 0,
  duplicateSlots: 0,
};

if (bundleArg !== undefined) {
  const bundlePath = resolve(process.cwd(), bundleArg);
  if (!existsSync(bundlePath)) {
    console.error(`REFUSED — --bundle path does not exist: ${bundleArg}`);
    process.exit(2);
  }
  const bundle = JSON.parse(readFileSync(bundlePath, 'utf8')) as {
    issuer?: string;
    register_rows?: ReadonlyArray<{
      candidate_key?: string;
      financial_year: string;
      doc_type: string;
      sha256?: string;
      byte_length?: string | number;
    }>;
    manifest_slice?: {
      records?: ReadonlyArray<{
        candidate_key?: string;
        financial_year: string;
        doc_type: string;
        /* `manifest_slice.records` carries the same digest and size as `register_rows` — it is the opportunity
         * set with acquisition state attached, not just screening metadata. */
        sha256?: string;
        byte_length?: string | number;
        pdf_screening?: { screened?: boolean; reason?: string | null; hits?: Record<string, { matched?: boolean }> };
      }>;
    };
  };

  /* A missing document is recorded by the acquisition tool as `sha256: ''` and `byte_length: ''` — an empty
   * string, not `undefined`. Treating the empty string as a value compared "" against a real digest and
   * `Number('') === 0` against a real byte count, so every absent slot was reported as a *mismatch*. Absence is
   * not a disagreement: a slot the bundle says is missing and the register says is missing agree with each
   * other, and must be counted as absent, never as a discrepancy. */
  const isPresent = (v: string | null | undefined): v is string => typeof v === 'string' && v.trim() !== '';

  /* ---------------------------------------------------------------- */
  /* Which issuer's records are we looking at?                          */
  /* ---------------------------------------------------------------- */
  /* `manifest_slice.records` is the OPPORTUNITY SET — every candidate × every slot, 144 rows for twelve issuers.
   * It is not an issuer slice despite the name. Keying its records by `${financial_year}|${doc_type}` alone
   * therefore let the LAST candidate in the file decide the screening verdict for every other candidate: for
   * CHALET that was a candidate whose every slot is unscreened, so `occupancy`, `revpar` and `revparGrowth` were
   * reported `TERM_ABSENT_IN_ALL_CANDIDATES` even though the operator's own screening of Chalet's own PDFs said
   * all three were present. The slice has to be narrowed to the issuer being registered before anything is read
   * from it. `issuer` on the bundle is the operator's declared identity; `register_rows` is the purchased slice
   * and is authoritative when present. A disagreement between the two is a finding, not a silent choice. */
  const declaredIssuer = isPresent(bundle.issuer) ? bundle.issuer.toUpperCase() : undefined;
  const rowIssuers = [
    ...new Set((bundle.register_rows ?? []).map((r) => r.candidate_key).filter((k): k is string => isPresent(k))),
  ].map((k) => k.toUpperCase());

  if (rowIssuers.length > 1) {
    console.error(`REFUSED — ${bundleArg} carries register_rows for more than one issuer (${rowIssuers.join(', ')}).`);
    console.error('  One bundle is one issuer slice; a mixed bundle cannot say whose bytes a digest belongs to.');
    process.exit(2);
  }

  const bundleIssuer = rowIssuers[0] ?? declaredIssuer;
  if (bundleIssuer !== undefined && bundleIssuer !== issuerArg.toUpperCase()) {
    console.error(`REFUSED — ${bundleArg} is ${bundleIssuer}, but ${issuerArg} is being registered.`);
    console.error('  Cross-checking another issuer\'s bundle would compare your bytes against theirs.');
    process.exit(2);
  }

  /* Which rows carry the declared digest?
   *
   * `register_rows` is the purchased slice — the operator's availability register, one row per slot it tracked.
   * `manifest_slice.records` is the opportunity set with acquisition state attached, and it carries the same
   * `sha256` and `byte_length`. The two are usually redundant, so the cross-check read only `register_rows`.
   *
   * That made the whole digest comparison silently vacuous whenever the availability register had no rows for the
   * issuer — which is exactly what happened for INDIAN_HOTELS: the bundle had twelve fully-populated manifest
   * records and an empty `register_rows`, so the report printed `digestsMatching: 0` with no mismatch and no
   * explanation. Zero matches and zero mismatches reads as "clean" when it actually means "nothing was compared",
   * which is the same class of defect as the empty-string digests this cross-check was fixed for earlier.
   *
   * The manifest records are therefore used whenever `register_rows` yields no comparable slot. `register_rows`
   * stays authoritative when it has content: a disagreement between the two sources is a finding about the
   * bundle's own consistency, not something to paper over by preferring one silently.
   *
   * `byte_length` is a string in the CSV-derived `register_rows` and a number in `manifest_slice.records`; both
   * are accepted, because that difference is a property of the packer's two output shapes, not of the documents. */
  const declaredByteCount = (raw: unknown): number | undefined => {
    if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : undefined;
    if (typeof raw === 'string' && raw.trim() !== '') {
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
    }
    return undefined;
  };

  type DeclaredSlot = { sha256?: string; bytes?: number };
  const collect = (
    rows: ReadonlyArray<{ financial_year: string; doc_type: string; sha256?: string; byte_length?: string | number }>,
  ): { bySlot: Map<string, DeclaredSlot>; absentInBundle: Set<string> } => {
    const slots = new Map<string, DeclaredSlot>();
    const absent = new Set<string>();
    for (const row of rows) {
      const key = `${row.financial_year}|${row.doc_type}`;
      if (!isPresent(row.sha256)) {
        absent.add(key);
        continue;
      }
      slots.set(key, { sha256: row.sha256, bytes: declaredByteCount(row.byte_length) });
    }
    return { bySlot: slots, absentInBundle: absent };
  };

  const registerRowCount = (bundle.register_rows ?? []).length;
  const fromRegisterRows = collect(bundle.register_rows ?? []);

  /* Fall back only when the register said NOTHING AT ALL — no rows, not merely no digests.
   *
   * The distinction is load-bearing. A register whose rows all declare `sha256: ''` is making a positive claim
   * that those slots are empty, and a file on disk for such a slot must be reported as ACQUIRED BUT NOT IN THE
   * BUNDLE. Falling back on `bySlot.size === 0` alone conflated "the register has no rows" with "the register
   * says every slot is empty", and turned that warning into silence. */
  const useManifestFallback = registerRowCount === 0 && (bundle.manifest_slice?.records ?? []).length > 0;
  const comparable = useManifestFallback
    ? collect(
        (bundle.manifest_slice?.records ?? []).filter(
          (r) => bundleIssuer === undefined || !isPresent(r.candidate_key) || r.candidate_key.toUpperCase() === bundleIssuer,
        ),
      )
    : fromRegisterRows;

  const bySlot = comparable.bySlot;
  const absentInBundle = comparable.absentInBundle;
  bundleCrossCheck.digestSource = useManifestFallback ? 'manifest_slice.records' : 'register_rows';

  for (const candidate of candidates) {
    const key = `${candidate.fiscalYear}|${candidate.docType}`;
    const declared = bySlot.get(key);
    if (declared?.sha256 !== undefined) {
      if (declared.sha256 === candidate.sha256) bundleCrossCheck.digestMatches += 1;
      else bundleCrossCheck.digestMismatches.push(`${key}: bundle ${declared.sha256.slice(0, 12)}… vs disk ${candidate.sha256.slice(0, 12)}…`);
    }
    if (declared !== undefined && declared.bytes !== undefined && declared.bytes !== candidate.bytes) {
      bundleCrossCheck.byteMismatches.push(`${key}: bundle ${declared.bytes} vs disk ${candidate.bytes}`);
    }
  }

  bundleCrossCheck.absentInBundle = absentInBundle;
  bundleCrossCheck.bundleIssuer = bundleIssuer;

  /* A slot the bundle declares absent but which has bytes on disk is a genuine discrepancy worth naming: the
   * operator acquired something the bundle does not record. The reverse (bundle absent, disk absent) agrees. */
  for (const candidate of candidates) {
    const key = `${candidate.fiscalYear}|${candidate.docType}`;
    if (absentInBundle.has(key)) {
      bundleCrossCheck.acquiredButNotInBundle.push(`${key}: ${candidate.bytes} bytes on disk, bundle records the slot as missing`);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Screening, narrowed to this issuer                                 */
  /* ---------------------------------------------------------------- */
  /* A record counts only when it belongs to the issuer being registered. Records with no `candidate_key` (a
   * single-issuer bundle) are accepted, because there is nothing for them to collide with. */
  const belongsToIssuer = (record: { candidate_key?: string }): boolean =>
    !isPresent(record.candidate_key) ||
    bundleIssuer === undefined ||
    record.candidate_key.toUpperCase() === bundleIssuer;

  const allRecords = bundle.manifest_slice?.records ?? [];
  const issuerRecords = allRecords.filter(belongsToIssuer);
  bundleCrossCheck.recordsInFile = allRecords.length;
  bundleCrossCheck.recordsForIssuer = issuerRecords.length;

  let duplicates = 0;
  for (const record of issuerRecords) {
    const hitting = record.pdf_screening?.hits;
    const key = `${record.financial_year}|${record.doc_type}`;

    /* A slot that was never screened carries no verdict. Storing `{}` for it would be indistinguishable from
     * "screened, and every term was absent", which is a claim the operator never made — and it is exactly the
     * shape that produced the false `TERM_ABSENT_IN_ALL_CANDIDATES` verdicts. Unscreened is recorded as
     * unscreened, with the reason the packer gave. */
    if (record.pdf_screening?.screened !== true) {
      const reason = isPresent(record.pdf_screening?.reason ?? undefined) ? record.pdf_screening!.reason : 'not_screened';
      bundleCrossCheck.unscreened.set(key, String(reason));
      continue;
    }

    const flags: Record<string, boolean> = {};
    for (const [term, info] of Object.entries(hitting ?? {})) flags[term] = info.matched === true;
    /* Within one issuer a slot must be unique. If it is not, the later record would silently replace the earlier
     * verdict — the same class of defect as the cross-issuer overwrite, so it is counted and refused loudly. */
    if (bundleCrossCheck.screening.has(key)) duplicates += 1;
    bundleCrossCheck.screening.set(key, flags);
  }
  bundleCrossCheck.duplicateSlots = duplicates;
}

/* ---------------------------------------------------------------- */
/* 3. Coverage against FIELD_SOURCES                                  */
/* ---------------------------------------------------------------- */

/* The accepted source kinds per input, for the eight inputs a v3.1.0 hospitality record must supply.
 *
 * Two things this comment previously got wrong, both now fixed:
 *
 *  1. It claimed to mirror `FIELD_SOURCES` in `intake.ts`. It does not, and should not. `FIELD_SOURCES` lists all
 *     nine governed fields, including `demandQualityMix`; that field was retired by `PA-W11-VER-02` and is absent
 *     from `HOSPITALITY_REQUIRED_INPUT_FIELDS`, which is what the sealing path measures coverage against
 *     (`engineMapping.ts` computes `present / HOSPITALITY_REQUIRED_INPUT_FIELDS.length` and withholds the band
 *     name entirely — verdict `PARTIAL` — when any required input is missing). This table therefore tracks the
 *     REQUIRED set, and the denominators in this report are `/8`.
 *
 *  2. It claimed "a test pins the two lists together." No such test existed. It does now:
 *     `tests/regression/w11-ev-input-sources-contract.test.ts` pins every key and every accepted kind here to
 *     `FIELD_SOURCES`, and pins the key set to `HOSPITALITY_REQUIRED_INPUT_FIELDS`. A drift in either direction
 *     fails the build rather than producing a report that quietly disagrees with the engine.
 *
 * Typing the map by `HospitalityInputField`-minus-retired is what makes (2) enforceable: a missing key is a
 * compile error, not a silent `/8` that is really `/7`.
 */
const INPUT_SOURCES: Readonly<Record<RequiredInputField, readonly DocumentKind[]>> = Object.freeze({
  occupancy: ['RESULTS_RELEASE', 'ANNUAL_REPORT', 'INVESTOR_PRESENTATION'],
  revpar: ['RESULTS_RELEASE', 'ANNUAL_REPORT', 'INVESTOR_PRESENTATION'],
  revparGrowth: ['RESULTS_RELEASE', 'INVESTOR_PRESENTATION'],
  gopMargin: ['ANNUAL_REPORT', 'INVESTOR_PRESENTATION'],
  ebitdaMargin: ['ANNUAL_REPORT', 'REGULATORY_FILING'],
  feeMix: ['SEGMENT_NOTE', 'ANNUAL_REPORT'],
  debtEbitda: ['ANNUAL_REPORT', 'REGULATORY_FILING'],
  roic: ['ANNUAL_REPORT', 'REGULATORY_FILING'],
});

/**
 * Map an input field to the screening term the operator's bundle uses, where one exists. Only inputs with a
 * direct screening term can be checked at content level; the rest stay kind-level and are labelled as such
 * rather than being reported as verified when they are not.
 */
const SCREENING_TERM: Readonly<Record<string, string>> = Object.freeze({
  revpar: 'revpar',
  revparGrowth: 'revpar_growth',
  occupancy: 'occupancy',
});

const fiscalYears = [...new Set(candidates.map((c) => c.fiscalYear))].sort();
const coverage = fiscalYears.map((fy) => {
  const present = new Set(candidates.filter((c) => c.fiscalYear === fy).map((c) => c.docType));

  /* A field is supported when at least one document of an accepted kind exists AND, if the operator supplied
   * screening, that document actually contains the term. Screening absent => kind-level only, which the row
   * records explicitly so a reader can tell "checked" from "assumed". */
  const perField = Object.entries(INPUT_SOURCES).map(([field, kinds]) => {
    const eligible = candidates.filter((c) => c.fiscalYear === fy && kinds.includes(c.docType as DocumentKind));
    if (eligible.length === 0) {
      return { field, supported: false, basis: 'NO_ACCEPTED_DOCUMENT' as const, documents: [] as string[] };
    }
    const term = SCREENING_TERM[field];
    if (!bundleCrossCheck.supplied || term === undefined) {
      return { field, supported: true, basis: 'KIND_LEVEL_ONLY' as const, documents: eligible.map((c) => c.docType) };
    }
    const hitting = eligible.filter((c) => bundleCrossCheck.screening.get(`${c.fiscalYear}|${c.docType}`)?.[term] === true);
    if (hitting.length > 0) {
      return { field, supported: true, basis: 'CONTENT_CONFIRMED' as const, documents: hitting.map((c) => c.docType) };
    }

    /* Distinguish "we looked and it was not there" from "nobody looked".
     *
     * `TERM_ABSENT_IN_ALL_CANDIDATES` is a real, negative finding about the documents — it is only true when every
     * eligible document was actually screened and the term was absent from each. When some (or all) of them were
     * never screened, the honest answer is that the content is unknown: the input is unsupported, but for a
     * reason that another run could remove. Reporting the two identically is how a screening gap turns into a
     * phantom content gap that sends the operator hunting for a document they already have. */
    const verdicts = eligible.map((c) => bundleCrossCheck.screening.get(`${c.fiscalYear}|${c.docType}`));
    const unscanned = eligible.filter((c) => verdicts[eligible.indexOf(c)] === undefined);
    if (unscanned.length > 0) {
      return {
        field,
        supported: false,
        basis: 'NOT_SCREENED' as const,
        documents: eligible.map((c) => c.docType),
        detail: `${unscanned.length}/${eligible.length} candidate(s) carry no screening verdict in the bundle`,
      };
    }
    return { field, supported: false, basis: 'TERM_ABSENT_IN_ALL_CANDIDATES' as const, documents: eligible.map((c) => c.docType) };
  });

  const supported = perField.filter((f) => f.supported).map((f) => f.field);
  const unsupported = perField.filter((f) => !f.supported).map((f) => f.field);
  const largest = candidates.filter((c) => c.fiscalYear === fy).reduce((max, c) => Math.max(max, c.bytes), 0);

  return {
    fiscalYear: fy,
    periodEnd: periodEndFor(fy),
    docTypesPresent: [...present].sort(),
    inputsSupported: supported.length,
    inputsUnsupported: unsupported,
    /* Only meaningful when screening was supplied. Without it, every supported row is `KIND_LEVEL_ONLY`. */
    contentConfirmed: perField.filter((f) => f.basis === 'CONTENT_CONFIRMED').length,
    coverageBasis: bundleCrossCheck.supplied ? 'CONTENT' : 'KIND',
    perField,
    largestDocumentBytes: largest,
  };
});

/* ---------------------------------------------------------------- */
/* 4. Write the committed footprint (digest-only)                     */
/* ---------------------------------------------------------------- */

const totalBytes = references.reduce((sum, r) => sum + r.bytes, 0);

const register = buildExternalArchiveRegister(references, {
  generatedFor: `Hospitality E-06 batch-1 external archive — ${issuerArg}`,
  root: resolution.root,
  /* `severity` is required by `ExternalArchiveFinding`, and every finding this walk produces is a rejection:
   * a folder that is empty, a document kind that is not governed, or a slot holding more than one file. None of
   * them is advisory. Note that `buildExternalArchiveRegister` accepts this array and does not read it — the
   * field is required by the type and discarded by the implementation — so supplying it changes no byte of the
   * committed footprint. It is stated rather than omitted because a required field that is quietly missing is
   * exactly the kind of thing a widened `include` is meant to stop. */
  findings: findings.map((f) => ({ code: f.code, path: f.path, detail: f.detail, severity: 'REJECT' as const })),
});

const footprint = {
  schema: 'W11-EV-HOSPITALITY-EXTERNAL-FOOTPRINT-V1',
  workItem: 'W11-EV',
  issuerFolder: issuerArg,
  generatedAt: '2026-12-04',
  authority: 'PA-WR4-063 — 48-month admissibility window (FY2022-23 … FY2025-26). Registration is provenance, not admissibility.',
  contract: 'W11-EE / W11-EF external archive contract (externalArchive.ts). No bytes, no absolute paths, no root.',
  rights: {
    state: rightsDeclaration.state,
    basis: rightsDeclaration.basis,
    independentSourceRightsVerification: 'NOT_CLAIMED',
    redistribution: 'NOT_AUTHORISED',
  },
  counts: {
    documentsRegistered: references.length,
    documentsRefused: findings.length,
    fiscalYears: fiscalYears.length,
    totalBytes,
    totalMiB: Math.round((totalBytes / (1024 * 1024)) * 100) / 100,
  },
  coverage,
  coverageBasis: bundleCrossCheck.supplied ? 'CONTENT' : 'KIND',
  bundleCrossCheck: bundleCrossCheck.supplied
    ? {
        digestsMatching: bundleCrossCheck.digestMatches,
        digestsDiffering: bundleCrossCheck.digestMismatches,
        byteCountsDiffering: bundleCrossCheck.byteMismatches,
        slotsRecordedAbsentInBundle: bundleCrossCheck.absentInBundle.size,
        acquiredButNotInBundle: bundleCrossCheck.acquiredButNotInBundle,
        bundleIssuer: bundleCrossCheck.bundleIssuer ?? null,
        digestSource: bundleCrossCheck.digestSource ?? null,
        manifestRecordsInFile: bundleCrossCheck.recordsInFile,
        manifestRecordsForIssuer: bundleCrossCheck.recordsForIssuer,
        duplicateSlots: bundleCrossCheck.duplicateSlots,
        slotsWithoutScreeningVerdict: bundleCrossCheck.unscreened.size,
      }
    : null,
  documents: references.map((r) => {
    const c = candidates.find((x) => x.externalRef === r.externalRef);
    if (c === undefined) throw new Error(`reference ${r.externalRef} has no candidate`);
    return {
      externalRef: r.externalRef,
      fiscalYear: c.fiscalYear,
      periodStart: c.periodStart,
      periodEnd: c.periodEnd,
      docType: c.docType,
      sha256: r.sha256,
      bytes: r.bytes,
      fidelity: r.fidelity,
      provenance: r.provenance,
      acquisitionMethod: r.acquisitionMethod,
      locator: r.locator,
      isPdf: c.isPdf,
    };
  }),
  refusals: findings,
  registerDigest: '',
};
const footprintWithDigest = {
  ...footprint,
  registerDigest: sha256(Buffer.from(JSON.stringify({ ...footprint, registerDigest: undefined }), 'utf8')),
};

/* ---------------------------------------------------------------- */
/* 5. Report                                                          */
/* ---------------------------------------------------------------- */

console.log(`\nW11-EV — external archive registration: ${issuerArg}`);
console.log(`  root configured: yes (source: ${resolution.root.source}) — the root itself is never printed or recorded`);
console.log(`  fiscal years   : ${fiscalYears.join(', ')}`);
console.log(`  documents      : ${references.length} registered, ${findings.length} finding(s)`);
console.log(`  volume         : ${totalBytes.toLocaleString()} bytes (${footprint.counts.totalMiB} MiB) — held OUTSIDE the repository, not committed\n`);

console.log('  FY          kind                    bytes     MiB   pdf  digest');
for (const d of footprint.documents) {
  console.log(
    `  ${d.fiscalYear.padEnd(10)}  ${d.docType.padEnd(22)} ${String(d.bytes).padStart(9)}  ${(d.bytes / 1048576).toFixed(1).padStart(5)}  ${d.isPdf ? 'yes' : 'NO '}  ${d.sha256.slice(0, 16)}…`,
  );
}

if (bundleCrossCheck.supplied) {
  console.log(`\n  Bundle cross-check (${bundleArg}):`);
  console.log(
    `    bundle issuer                     : ${bundleCrossCheck.bundleIssuer ?? '(undeclared)'}` +
      (bundleCrossCheck.recordsInFile > 0
        ? ` — ${bundleCrossCheck.recordsForIssuer} of ${bundleCrossCheck.recordsInFile} manifest records belong to it`
        : ''),
  );
  if (bundleCrossCheck.digestSource !== undefined) {
    console.log(`    declared digests read from           : ${bundleCrossCheck.digestSource}`);
  }
  console.log(`    digests matching the bytes on disk : ${bundleCrossCheck.digestMatches}`);
  console.log(`    digests DIFFERING                  : ${bundleCrossCheck.digestMismatches.length}`);
  for (const m of bundleCrossCheck.digestMismatches) console.log(`      ${m}`);
  console.log(`    byte counts DIFFERING              : ${bundleCrossCheck.byteMismatches.length}`);
  for (const m of bundleCrossCheck.byteMismatches) console.log(`      ${m}`);
  /* Slots the bundle itself records as missing. Agreeing absences are not a discrepancy and must not be
   * reported as one — that was the defect this line exists to prevent. */
  console.log(`    slots bundle records as missing (agreed, not a mismatch) : ${bundleCrossCheck.absentInBundle.size}`);
  if (bundleCrossCheck.duplicateSlots > 0) {
    console.log(`    DUPLICATE SLOTS within this issuer (later verdict replaced an earlier one) : ${bundleCrossCheck.duplicateSlots}`);
  }
  if (bundleCrossCheck.unscreened.size > 0) {
    console.log(`    slots with no screening verdict (content unknown, NOT "term absent") : ${bundleCrossCheck.unscreened.size}`);
  }
  if (bundleCrossCheck.acquiredButNotInBundle.length > 0) {
    console.log(`    ACQUIRED BUT NOT IN THE BUNDLE : ${bundleCrossCheck.acquiredButNotInBundle.length}`);
    for (const m of bundleCrossCheck.acquiredButNotInBundle) console.log(`      ${m}`);
  }
}

console.log(`\n  Coverage by fiscal year (against FIELD_SOURCES) — basis: ${bundleCrossCheck.supplied ? 'CONTENT (screened)' : 'KIND (no screening supplied)'}:`);
for (const row of coverage) {
  console.log(`    ${row.fiscalYear}  ${row.inputsSupported}/8 inputs   present: ${row.docTypesPresent.join(', ')}`);
  if (row.inputsUnsupported.length > 0) {
    const detail = row.perField
      .filter((f: { supported: boolean }) => !f.supported)
      .map((f: { field: string; basis: string }) => `${f.field} (${f.basis})`);
    console.log(`                 UNSUPPORTED: ${detail.join(', ')}`);
  }
}

/* A field that is kind-supported but content-absent is the failure mode that looks fine on paper and blocks
 * extraction later, so it is called out separately rather than buried in a per-year count. */
const contentGaps = coverage.flatMap((row) =>
  row.perField
    .filter((f: { basis: string }) => f.basis === 'TERM_ABSENT_IN_ALL_CANDIDATES')
    .map((f: { field: string }) => `${row.fiscalYear} ${f.field}`),
);
if (contentGaps.length > 0) {
  console.log('\n  CONTENT GAPS — a document of an accepted kind exists and was screened, but the term is absent from every one of them:');
  for (const gap of contentGaps) console.log(`    ${gap}`);
  console.log('    → these inputs cannot be extracted for that year without another document');
}

/* Weaker than a content gap, and deliberately reported separately: the documents may well contain the term, but
 * nothing in the bundle says so. Filing these under CONTENT GAPS would send the operator looking for another
 * filing when what is missing is a screening pass over documents already held. */
const screeningGaps = coverage.flatMap((row) =>
  row.perField
    .filter((f: { basis: string }) => f.basis === 'NOT_SCREENED')
    .map((f: { field: string }) => `${row.fiscalYear} ${f.field}`),
);
if (screeningGaps.length > 0) {
  console.log('\n  SCREENING GAPS — no verdict in the bundle, so content is UNKNOWN (not absent):');
  for (const gap of screeningGaps) console.log(`    ${gap}`);
  console.log('    → re-run the packer over these documents and pass the refreshed bundle to settle them');
}

if (findings.length > 0) {
  console.log('\n  Findings (a finding is not a failure of the transfer; it is what the contract refused):');
  for (const f of findings) console.log(`    [${f.code}] ${f.path}\n        ${f.detail}`);
}

const outDir = join(REPO, OUT_ROOT);
if (!verifyOnly) {
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, `${issuerArg.toLowerCase()}.json`);
  writeFileSync(outPath, `${JSON.stringify(footprintWithDigest, null, 2)}\n`, 'utf8');
  console.log(`\n  written: ${OUT_ROOT}/${issuerArg.toLowerCase()}.json`);
  console.log(`  digest : ${footprintWithDigest.registerDigest}`);
} else {
  console.log('\n  --verify: nothing written.');
}

console.log('\n  Registration is provenance, not admissibility. E-06 remains NOT ENTERED; no observation was created.');
process.exit(findings.length === 0 ? 0 : 1);
