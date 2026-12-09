#!/usr/bin/env tsx
/**
 * W11-DJ-IDENTITY-03 — capture helper for operator-supplied external evidence.
 *
 * ## What was already there, and what was missing
 *
 * The validation half of the route exists and is unchanged: `HOSP-DOC-INTAKE-V1` already carries every field an
 * external corroboration document needs (`kind`, `provenance`, `sourceUrl`, `publishedAt`, `retrievedAt`,
 * `declaration`, and `attestation` for a mirror), `validateIntake` already accepts four documents with three
 * different provenance classes, and `scripts/w11-dh-check.ts` already re-runs the refusals. Nothing in that
 * layer needed to change, and nothing in it was changed.
 *
 * What was missing is the step between "the operator has saved four files" and "the manifest is correct". Today
 * that step is manual, and its two easy mistakes are a mistyped digest and a mistyped byte count — both of which
 * the intake refuses, correctly, but only after the operator has already committed the entry. This script closes
 * that gap. It hashes what is actually on disk, refuses a file that cannot be primary evidence, and emits the
 * manifest entry for the operator to paste.
 *
 * ## What it will not do
 *
 * It does not fetch anything, does not invent a date, a URL or a declarant, and will not emit an entry for a file
 * under `MIN_PRIMARY_BYTES` — an error page saved as a PDF. Every fact it writes comes either from the bytes on
 * disk (digest, size) or from arguments the operator typed (provenance, URL, dates, declaration). It cannot tell
 * whether the operator is telling the truth; that is what the attestation is for, and the intake says so.
 *
 * ## Usage
 *
 *   # hash the files that were actually saved
 *   npx tsx scripts/w11-dj-identity-03-capture.ts hash <file> [<file>...]
 *
 *   # build one manifest entry (writes JSON to stdout)
 *   npx tsx scripts/w11-dj-identity-03-capture.ts entry \
 *     --bundle  evidence/real-issuer/W11-DJ-IDENTITY-03 \
 *     --file    documents/IHCL-Application-Form.pdf \
 *     --id      IHCL-AF-2026 --kind REGULATORY_FILING \
 *     --url     https://investor.ihcltata.com/files/Application_Form.pdf \
 *     --published 2026-05-11 --retrieved 2026-12-04 \
 *     --provenance ISSUER_PRIMARY --by "Ramki" --role "Principal / Program Authority"
 *
 *   # validate the staged bundle against the real intake, read-only
 *   npx tsx scripts/w11-dj-identity-03-capture.ts check --bundle evidence/real-issuer/W11-DJ-IDENTITY-03
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';

import {
  DOCUMENT_KINDS,
  EVIDENCE_ROOT,
  MIN_PRIMARY_BYTES,
  validateIntake,
  type DocumentIntakeManifest,
  type DocumentKind,
  type IntakeContext,
  type IntakeProvenance,
} from '../src/qualification/observations';

const REPO = resolve(__dirname, '../..');
const GATE_OWNER = 'Principal / Program Authority (Ramki)';
const PROVENANCES: readonly IntakeProvenance[] = ['ISSUER_PRIMARY', 'REGULATOR_ARCHIVE', 'THIRD_PARTY_MIRROR'];

const sha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

/* ------------------------------------------------------------------ */
/* hash                                                               */
/* ------------------------------------------------------------------ */

interface HashedFile {
  readonly path: string;
  readonly filename: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly primarySizeOk: boolean;
  readonly looksLikePdf: boolean;
  readonly looksLikeXml: boolean;
}

function hashFile(relativePath: string): HashedFile {
  const absolute = resolve(REPO, relativePath);
  if (!existsSync(absolute)) throw new Error(`no file at ${relativePath} — nothing was captured`);
  const bytes = readFileSync(absolute);
  const head = bytes.subarray(0, 5).toString('latin1');
  const textHead = bytes.subarray(0, 200).toString('utf8').trimStart();
  return {
    path: relativePath,
    filename: basename(relativePath),
    bytes: bytes.length,
    sha256: sha256(bytes),
    primarySizeOk: bytes.length >= MIN_PRIMARY_BYTES,
    looksLikePdf: head === '%PDF-',
    looksLikeXml: /^(<\?xml|<[A-Za-z])/.test(textHead),
  };
}

/* ------------------------------------------------------------------ */
/* entry                                                              */
/* ------------------------------------------------------------------ */

function flag(argv: readonly string[], name: string): string | undefined {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? undefined : argv[index + 1];
}

function buildEntry(argv: readonly string[]): Record<string, unknown> {
  const required = ['bundle', 'file', 'id', 'kind', 'url', 'published', 'retrieved', 'provenance', 'by', 'role', 'fiscal-year', 'period-start', 'period-end', 'title'];
  const missing = required.filter((name) => flag(argv, name) === undefined);
  if (missing.length > 0) throw new Error(`missing required --${missing.join(', --')}`);

  const bundle = flag(argv, 'bundle')!;
  const file = flag(argv, 'file')!;
  const archivePath = `${bundle}/${file}`.replace(/\/+/g, '/');
  const kind = flag(argv, 'kind') as DocumentKind;
  const provenance = flag(argv, 'provenance') as IntakeProvenance;

  if (!DOCUMENT_KINDS.includes(kind)) throw new Error(`--kind "${kind}" is not one of ${DOCUMENT_KINDS.join(', ')}`);
  if (!PROVENANCES.includes(provenance)) throw new Error(`--provenance "${provenance}" is not one of ${PROVENANCES.join(', ')}`);
  if (!archivePath.startsWith(EVIDENCE_ROOT)) throw new Error(`${archivePath} is outside ${EVIDENCE_ROOT} and is not governed evidence`);

  const hashed = hashFile(archivePath);
  if (!hashed.primarySizeOk) {
    throw new Error(`${hashed.bytes} bytes is below the ${MIN_PRIMARY_BYTES}-byte floor — this is an error page or a placeholder, not a published document`);
  }

  const sourceUrl = flag(argv, 'url')!;
  if (!sourceUrl.startsWith('https://')) throw new Error('a plaintext URL cannot establish where the bytes came from');

  const statement =
    flag(argv, 'statement') ??
    `Downloaded ${basename(archivePath)} from ${sourceUrl} on ${flag(argv, 'retrieved')} using ${flag(argv, 'method') ?? 'MANUAL_DOWNLOAD'} and placed here unmodified.`;

  const entry: Record<string, unknown> = {
    intakeId: flag(argv, 'id'),
    kind,
    fiscalYear: flag(argv, 'fiscal-year'),
    periodStart: flag(argv, 'period-start'),
    periodEnd: flag(argv, 'period-end'),
    title: flag(argv, 'title'),
    publisher: flag(argv, 'publisher') ?? 'The Indian Hotels Company Limited',
    archivePath,
    declaredSha256: hashed.sha256,
    declaredBytes: hashed.bytes,
    provenance,
    sourceBytesClass: 'PRIMARY_BYTES',
    sourceUrl,
    publishedAt: flag(argv, 'published'),
    retrievedAt: flag(argv, 'retrieved'),
    declaration: {
      declaredBy: flag(argv, 'by'),
      declaredRole: flag(argv, 'role'),
      declaredAt: flag(argv, 'retrieved'),
      method: flag(argv, 'method') ?? 'MANUAL_DOWNLOAD',
      statement,
    },
  };
  if (flag(argv, 'witness') !== undefined) (entry.declaration as Record<string, unknown>).witness = flag(argv, 'witness');
  if (provenance === 'THIRD_PARTY_MIRROR') {
    entry.attestation = {
      attestedBy: GATE_OWNER,
      attestedAt: flag(argv, 'attested-at') ?? flag(argv, 'retrieved'),
      reference: flag(argv, 'attestation-reference') ?? 'to be completed by the Gate Owner',
    };
  }
  return { entry, hashed };
}

/* ------------------------------------------------------------------ */
/* check                                                              */
/* ------------------------------------------------------------------ */

interface CheckResult {
  readonly bundle: string;
  readonly status: string;
  readonly counts: { received: number; accepted: number; rejected: number };
  readonly readyForObservation: boolean;
  readonly missingFiscalYears: readonly string[];
  readonly decisions: readonly { intakeId: string; accepted: boolean; findings: readonly { code: string; severity: string; detail: string }[] }[];
  readonly issuerFindings: readonly { code: string; severity: string; detail: string }[];
}

function checkBundle(bundle: string): CheckResult {
  const manifestPath = resolve(REPO, `${bundle}/intake-manifest.json`);
  if (!existsSync(manifestPath)) throw new Error(`no manifest at ${bundle}/intake-manifest.json`);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as DocumentIntakeManifest;
  const context: IntakeContext = {
    requiredFiscalYears: ['FY2025', 'FY2026'],
    gateOwner: GATE_OWNER,
    readBytes: (path: string) => {
      try {
        return readFileSync(resolve(REPO, path));
      } catch {
        return null;
      }
    },
  };
  const outcome = validateIntake(manifest, context);
  return {
    bundle,
    status: outcome.status,
    counts: outcome.counts,
    readyForObservation: outcome.readyForObservation,
    missingFiscalYears: outcome.missingFiscalYears,
    decisions: outcome.decisions.map((decision) => ({
      intakeId: decision.intakeId,
      accepted: decision.accepted,
      findings: decision.findings.map((f) => ({ code: f.code, severity: f.severity, detail: f.detail })),
    })),
    issuerFindings: outcome.issuerFindings.map((f) => ({ code: f.code, severity: f.severity, detail: f.detail })),
  };
}

/* ------------------------------------------------------------------ */
/* CLI                                                                */
/* ------------------------------------------------------------------ */

function main(argv: readonly string[]): number {
  const [command, ...rest] = argv;
  try {
    if (command === 'hash') {
      const files = rest.filter((value) => !value.startsWith('--'));
      if (files.length === 0) throw new Error('give at least one file to hash');
      const hashed = files.map(hashFile);
      for (const file of hashed) {
        console.log(`${file.sha256}  ${String(file.bytes).padStart(9)}  ${file.filename}${file.primarySizeOk ? '' : '   <-- BELOW THE 2048-BYTE FLOOR, will be refused'}${file.looksLikePdf ? '' : file.looksLikeXml ? '  (xml)' : '   <-- not a PDF and not XML; check this is the original bytes'}`);
      }
      return hashed.every((file) => file.primarySizeOk) ? 0 : 1;
    }
    if (command === 'entry') {
      const { entry, hashed } = buildEntry(rest);
      console.error(`hashed ${hashed.path}: ${hashed.sha256} (${hashed.bytes} bytes)`);
      console.log(JSON.stringify(entry, null, 2));
      return 0;
    }
    if (command === 'check') {
      const bundle = flag(rest, 'bundle');
      if (bundle === undefined) throw new Error('--bundle is required');
      const result = checkBundle(bundle);
      console.log(JSON.stringify(result, null, 2));
      const rejected = result.decisions.filter((decision) => !decision.accepted).length + result.issuerFindings.filter((f) => f.severity === 'REJECT').length;
      return rejected === 0 ? 0 : 1;
    }
    console.error('usage: w11-dj-identity-03-capture.ts <hash|entry|check> [options]');
    return 2;
  } catch (error) {
    console.error(`REFUSED — ${(error as Error).message}`);
    return 1;
  }
}

process.exit(main(process.argv.slice(2)));
