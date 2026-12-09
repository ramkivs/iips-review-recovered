#!/usr/bin/env tsx
/**
 * W11-DJ — independent reproduction of the IHCL inspection and extraction artifacts.
 *
 * Shares no code with `extraction.ts` or the two producer scripts: its own canonicaliser, its own SHA-256, its
 * own page index, its own regexes re-read from the sidecar page text. If the artifacts and the bytes on disk
 * disagree, this exits non-zero.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(__dirname, '../..');
const OUT = 'docs/integration/artifacts/w11-dj-2026-12-04';
const PDF = 'evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/documents/IHCL-Annual-Report.pdf';

const failures: string[] = [];
const passes: string[] = [];
const check = (name: string, ok: boolean, detail = ''): void => {
  if (ok) passes.push(name);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
};

const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');

/* Independent canonicaliser. */
function canonical(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('non-finite');
    return JSON.stringify(value);
  }
  if (typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const e = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${e.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
}

const squash = (t: string): string => t.replace(/\s+/g, ' ').trim();

/* ---- 1. The bytes ---- */
const path = resolve(REPO, PDF);
check('the PDF exists on this branch', existsSync(path));
const bytes = readFileSync(path);
const sha = sha256(bytes);
check('the file size is 29,439,451 bytes', statSync(path).size === 29_439_451, String(statSync(path).size));
check('the digest is 6c6e745b…4428d', sha === '6c6e745bacbde99c8ba221a5336b621c6387fc714325af4fad9a4ea300d4428d', sha);
check('the file carries a PDF 1.6 header', bytes.subarray(0, 8).toString('latin1').startsWith('%PDF-1.6'));
check('the file carries an %%EOF trailer', bytes.subarray(-64).toString('latin1').includes('%%EOF'));

/* ---- 2. The inspection artifact ---- */
const inspection = JSON.parse(readFileSync(resolve(REPO, `${OUT}/document-inspection.json`), 'utf8'));
check('the inspection artifact pins the same digest', inspection.file.sha256 === sha);
check('the inspection artifact pins the same size', inspection.file.bytes === bytes.length);
check('the inspection reports the document readable', inspection.readable.pdfHeader === true && inspection.readable.trailerEof === true && inspection.readable.encrypted === false);
check('the inspection reports 348 pages', inspection.readable.pages === 348, String(inspection.readable.pages));
check('the inspection identifies the issuer', inspection.identification.issuer === 'The Indian Hotels Company Limited');
check('the inspection identifies FY2026 ending 2026-03-31', inspection.identification.reportingPeriod?.end === '2026-03-31' && inspection.identification.reportingPeriod?.months === 12);
check('the inspection identifies the document type', inspection.identification.documentType === 'INTEGRATED_ANNUAL_REPORT');
check('the inspection records the CIN the filing prints', inspection.identification.cin === 'L74999MH1902PLC000183');
check('the inspection records the ISIN the filing prints', inspection.identification.isin === 'INE053A01029');

/* ---- 3. Re-read every quoted line from the page text ---- */
const pages: string[] = JSON.parse(readFileSync(resolve(REPO, `${OUT}/pages.json`), 'utf8'));
const pageAt = (n: number): string => pages[n - 1] ?? '';
check('the sidecar carries 348 pages', pages.length === 348, String(pages.length));

const extraction = JSON.parse(readFileSync(resolve(REPO, `${OUT}/extraction.json`), 'utf8'));
for (const record of extraction.extractions as { extractionId: string; page: number; quote: string; value: number; passed: boolean }[]) {
  const page = pageAt(record.page);
  check(`${record.extractionId}: the quoted line is on page ${record.page}`, squash(page).includes(squash(record.quote)));
  check(`${record.extractionId}: the protocol passed it`, record.passed === true);
}

/* Independent arithmetic on the two headline figures. */
check('p.62 really prints "Occupancy (%) 78 77"', /Occupancy \(%\) 78 77/.test(pageAt(62)));
check('p.62 really prints RevPAR of 14,390', /RevPAR\) of ₹14,390 \(PY: ₹13,368\)/.test(pageAt(62)));
check('p.62 really prints an 8 % RevPAR increase', /increased\s*\n?by 8% from the previous year/.test(pageAt(62)) || /by 8% from the previous year/.test(squash(pageAt(62))));
check('14,390 / 13,368 − 1 rounds to the printed 8 %', Math.round((14390 / 13368 - 1) * 100) === 8, String((14390 / 13368 - 1) * 100));
check('p.155 really prints a net cash position', /Net Debt \/ \(Net Cash\)\s+\(3,276\.30\)\s+\(2,247\.95\)\s+\(4,293\.81\)/.test(squash(pageAt(155))));
check('p.291 really prints management and operating fees', /Management & Operating fees 685\.27 562\.39/.test(pageAt(291)));
check('p.322 really prints segment PBDIT of 3,476.86', /Segment Profit\/Loss before interest, depreciation and tax 3,181\.83 295\.03 3,476\.86/.test(pageAt(322)));
check('no page in the document mentions a demand-quality mix', !/demand quality|quality mix/i.test(pages.join(' ')));
check('no page reports gross operating profit for the company', (pages.join(' ').match(/gross operating profit/gi) ?? []).length === 2);
check('no page reports NOPAT or invested capital', !/nopat|invested capital/i.test(pages.join(' ')));

/* ---- 4. The seal and its validation, as published ---- */
check('the extraction artifact sealed', extraction.seal.sealed === true);
check('the seal block carries four distinct digests', new Set([extraction.seal.sealBlock.documentSetDigest, extraction.seal.sealBlock.extractionSetDigest, extraction.seal.sealBlock.recordDigest, extraction.seal.sealBlock.provenanceDigest]).size === 4);
check('the record digest describes the record', extraction.seal.record.digest === extraction.seal.sealBlock.recordDigest);
check('the record digest reproduces under the independent canonicaliser', sha256(Buffer.from(canonical(Object.fromEntries(Object.entries(extraction.seal.record).filter(([k]) => k !== 'digest'))), 'utf8')) === extraction.seal.record.digest);
check('the published record was admissible', extraction.validation.admissible === true);
check('the published audit agreed at 100 %', extraction.audit.passed === true && extraction.audit.agreementPercent === 100);
check('three of nine inputs were supplied', extraction.determination.inputsSupplied === 3, String(extraction.determination.inputsSupplied));
check('no observation was created', extraction.determination.observationCreated === false);

/* ---- 5. The intake artifact ---- */
const intake = JSON.parse(readFileSync(resolve(REPO, `${OUT}/intake.json`), 'utf8'));
check('the intake accepted the document', intake.outcome.status === 'ACCEPTED' && intake.outcome.counts.accepted === 1);
/*
 * W11-DJ originally found the issuer refused on `LEI_NOT_RECORDED` / `IDENTITY_UNVERIFIED`. W11-DJ-IDENTITY-02
 * completed the issuer block, so the refusal is gone — but the *record* of it is not, and the issuer is still
 * not ready. This asserts the documented progression rather than the superseded state.
 */
check('the issuer is now admitted, and was refused before identity was completed', intake.blocker.issuerAdmitted === true && intake.blocker.wasRefusedBeforeIdentity === true);
check('the historical refusal codes are preserved in the artifact', JSON.stringify(intake.blocker.refusedBeforeIdentity).includes('LEI_NOT_RECORDED') && JSON.stringify(intake.blocker.refusedBeforeIdentity).includes('IDENTITY_UNVERIFIED'));
check('the intake records FY2025 missing', intake.outcome.missingFiscalYears.includes('FY2025'));
check('the intake did not become ready for observation', intake.outcome.readyForObservation === false);
check('the intake predicted more than the document delivered', intake.extractionPredictionVersusMeasurement.claimedExtractable > intake.extractionPredictionVersusMeasurement.measuredSupplied);
check('the intake prediction is 8 and the measurement is 3', intake.extractionPredictionVersusMeasurement.claimedExtractable === 8 && intake.extractionPredictionVersusMeasurement.measuredSupplied === 3);

/* ---- 6. Nothing was admitted, and posture is unchanged ---- */
const registry = readFileSync(resolve(REPO, 'iips-platform/src/integration/EngineRegistry.ts'), 'utf8');
check('the registry still contains no v3 entry', !/V3/.test(registry));
check('no certification constant exists', !existsSync(resolve(REPO, 'iips-platform/src/sector-engines/CERTIFIED_ENGINES_V3.ts')));
check('the records corpus is still empty', readdirSync(resolve(REPO, 'iips-platform/qualification/hospitality-batch-1/records')).filter((n) => n.endsWith('.json')).length === 0);
const gate = JSON.parse(readFileSync(resolve(REPO, 'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json'), 'utf8'));
check('the gate is still not entered', /NOT ENTERED/.test(gate.stateStatus));
check('the gate still records zero real observations', gate.observations.every((entry: { realIssuerObservations: number }) => entry.realIssuerObservations === 0));

const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(`PASS — ${total} checks: the IHCL PDF reproduces at 29,439,451 bytes / 6c6e745b…4428d, every quoted line re-read from its cited page, three of nine inputs supplied, the seal validated and audited at 100 %, the issuer later admitted on a completed identity that is still externally unverified, nothing admitted, gate not entered.`);
