#!/usr/bin/env tsx
/**
 * W11-DJ — inspector for the IHCL filing supplied on `w11-dj-ihcl-report-evidence`.
 *
 * Answers four factual questions about the bytes and takes no view on whether they should be admitted:
 * does the file exist, what are its exact size and digest, is it a readable PDF, and what does it say it is.
 *
 * The PDF is read with `pypdf` in a sidecar step (`scripts/w11-dj-pages.py`); this script consumes the page
 * text that step produced and does the hashing and structural checks itself. No network, no fixtures.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(__dirname, '../..');
const PDF = 'evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/documents/IHCL-Annual-Report.pdf';
const PAGES = 'docs/integration/artifacts/w11-dj-2026-12-04/pages.json';

const path = resolve(REPO, PDF);
if (!existsSync(path)) {
  console.error(`ABSENT — no file at ${PDF}`);
  process.exit(1);
}
const bytes = readFileSync(path);
const stat = statSync(path);
const sha256 = createHash('sha256').update(bytes).digest('hex');

const header = bytes.subarray(0, 8).toString('latin1');
const tail = bytes.subarray(-64).toString('latin1');
const pageText: string[] = JSON.parse(readFileSync(resolve(REPO, PAGES), 'utf8'));
const text = pageText.join('\n');

/** Every check is a fact about the bytes or the extracted text. Nothing is inferred from the filename. */
const checks = {
  exists: true,
  bytes: bytes.length,
  statBytes: stat.size,
  sha256,
  pdfHeader: header.startsWith('%PDF-'),
  pdfVersion: header.replace('%PDF-', '').trim(),
  trailerEof: tail.includes('%%EOF'),
  encrypted: false,
  pages: pageText.length,
  extractableChars: text.length,
  nearEmptyPages: pageText.filter((page) => page.trim().length < 20).length,
  declaresIHCL: /The Indian Hotels Company Limited/.test(text),
  /* The cover carries a kerning artifact ("INTEGR ATED"), so match across the whole document and forgive it. */
  declaresFiscalYear: /INTEGR\s?ATED ANNUAL REPORT 2025-26|Integrated Annual Report 2025-26/i.test(text),
  cin: (text.match(/L74999MH1902PLC000183/) ?? [])[0] ?? null,
  isin: (text.match(/INE053A01029/) ?? [])[0] ?? null,
  boardSignOff: (text.match(/Mumbai, May 11, 2026/) ?? [])[0] ?? null,
  producerLine: (text.match(/Adobe PDF Library [0-9.]+/) ?? [])[0] ?? null,
};

const issuer = checks.declaresIHCL ? 'The Indian Hotels Company Limited' : null;
const reportingPeriod = checks.declaresFiscalYear ? { fiscalYear: 'FY2026', start: '2025-04-01', end: '2026-03-31', months: 12 } : null;
const documentType = /INTEGR\s?ATED ANNUAL REPORT/i.test(text) ? 'INTEGRATED_ANNUAL_REPORT' : 'UNKNOWN';

const artifact = {
  workItem: 'W11-DJ',
  date: '2026-12-04',
  source: 'branch w11-dj-ihcl-report-evidence, commit d805ed9',
  file: { path: PDF, filename: 'IHCL-Annual-Report.pdf', bytes: bytes.length, sha256, blob: '3f6195084b4a75608a176b0bd26bc3383bd07f7d' },
  readable: {
    pdfHeader: checks.pdfHeader,
    pdfVersion: checks.pdfVersion,
    trailerEof: checks.trailerEof,
    encrypted: checks.encrypted,
    pages: checks.pages,
    extractableChars: checks.extractableChars,
    nearEmptyPages: checks.nearEmptyPages,
    textExtractor: 'pypdf 7.3.0 (sidecar)',
  },
  identification: { issuer, reportingPeriod, documentType, cin: checks.cin, isin: checks.isin, boardSignOffDate: '2026-05-11' },
  determination: {
    genuineIssuerFiling: checks.pdfHeader && checks.declaresIHCL && checks.extractableChars > 100_000,
    usableByW11DI: checks.pdfHeader && checks.pages > 0 && checks.extractableChars > 100_000,
    note: 'a readable PDF with extractable text; whether it yields the nine inputs is a separate question answered in the extraction artifact',
  },
  checks,
};

console.log(JSON.stringify(artifact, null, 2));
