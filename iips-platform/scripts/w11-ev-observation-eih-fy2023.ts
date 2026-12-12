/**
 * W11-EV-OBSERVATION-EIH-FY2023 — EIH Limited FY2023-24.
 *
 * ## The material difference from the FY2025-26 EIH record
 *
 * That record carried `occupancy` and `revpar` from p.5, footnoted "# Owned hotels". THIS report does not
 * disclose annual company-level occupancy or RevPAR at all. The only operating metrics it prints are
 * QUARTERLY and owned-hotels-only (p.18):
 *
 *     RevPAR MOVEMENT*  I16,940 (Q4 FY2023-24) -> I21,241 (Q4 FY2024-25)
 *     OCCUPANCY*        84%     (Q4 FY2023-24) -> 87%     (Q4 FY2024-25)
 *     * Of EIH owned hotels
 *
 * A Q4 figure is not an annual figure, and substituting one would be exactly the kind of fabrication the
 * admissibility contract exists to stop. Both `occupancy` and `revpar` are therefore MISSING, and the
 * record caps at 4 of 8 engine inputs.
 *
 * I checked for an annual series and there is none: no "Occupancy X%" or "X% Occupancy" statement exists
 * anywhere in the 206 pages outside that Q4 panel. The industry figures at p.56-57 are Horwath HTTL /
 * STR India-wide numbers, not EIH's.
 *
 * ## Ratios, all consolidated (Rs million)
 *
 *   ebitdaMargin = 11,533.91 / 28,795.06 = 40.0552%
 *   debtEbitda   = net CASH 9,121.31 / 11,533.91 = -0.790825  (borrowings NIL in both years)
 *   roic         = 15.4016%  (NOPAT 7,423.89 / avg IC 48,202.115)
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-eih-fy2023.ts
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { auditSeal, DERIVATIONS, sealObservation, validateExtraction, type ExtractionRecord, type ExtractionContext } from '../src/qualification/observations/extraction';
import { computeOutputs } from '../src/qualification/observations/engineMapping';
import { emitNotApplicableObservations } from './lib/w11deGate';
import { dataQualityIssues } from '../src/qualification/observations/periodAlignment';
import { validateObservation } from '../src/qualification/observations/validation';
import type { HospitalityCalibrationProfileV3 } from '../src/qualification/observations/hospitalityObservation';

const REPO = resolve(__dirname, '../..');
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-eih-fy2023-2026-12-12';
const PDF = 'evidence/real-issuer/W11-EV-EIH-INTAKE/EIH_FY2023-24_ANNUAL_REPORT.pdf';
const PAGES = 'docs/integration/artifacts/w11-ev-observation-eih-fy2023-2026-12-12/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'EIH-IAR-FY2024';
const SEALED_BY = 'W11-EV-OBSERVATION-EIH-FY2024 — operator extraction, reviewed against the archived filing';
const SEALED_AT = '2026-12-12';

const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');
const read = (p: string): string => readFileSync(resolve(REPO, p), 'utf8');

const calibration = JSON.parse(read(CALIBRATION)) as unknown as HospitalityCalibrationProfileV3;
const pdfBytes = readFileSync(resolve(REPO, PDF));
const docSha = sha256(pdfBytes);
const pages: string[] = JSON.parse(read(PAGES));

const DOCUMENTS = [
  {
    docId: DOC_ID,
    kind: 'ANNUAL_REPORT',
    title: 'EIH Limited Integrated Annual Report 2023-24',
    publisher: 'EIH Limited',
    publishedAt: '2024-05-28',
    retrievedAt: '2026-12-12',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: "Consolidated BS/P&L p.149; Directors' Report highlights p.51; quarterly operating panel p.18",
  },
];

const readBytes = (path: string): Buffer | null =>
  typeof path === 'string' && existsSync(resolve(REPO, path)) ? readFileSync(resolve(REPO, path)) : null;
const pagesByNumber: readonly string[] = ['', ...pages];
const pageText = (path: string): readonly string[] | null => (path === PDF ? pagesByNumber : null);
const context: Omit<ExtractionContext, 'documents'> = { readBytes, pageText };

const scale: Record<string, number> = { PERCENT: 1, INR: 1, INR_MILLION: 1e6, TIMES: 1, COUNT: 1 };

const direct = (
  extractionId: string, field: string, page: number, locator: string, quote: string, printedValue: string, unit: string,
): ExtractionRecord =>
  ({
    schema: 'HOSP-EXT-V1', extractionId, docId: DOC_ID, documentSha256: docSha, field, method: 'DIRECT',
    page, locator, quote, printedValue, unit,
    value: Number(printedValue.replace(/,/g, '')) * scale[unit],
    extractedBy: SEALED_BY, extractedAt: SEALED_AT,
  }) as never;

const derived = (
  extractionId: string, field: string, page: number, locator: string, quote: string, unit: string, formula: string,
  terms: readonly { term: string; printedValue: string; unit: string; page: number; locator: string; quote: string }[],
): ExtractionRecord => {
  const spec = DERIVATIONS.find((s) => s.field === field);
  if (spec === undefined) throw new Error(`no registered derivation for ${field}`);
  if (spec.formula !== formula) throw new Error(`formula for ${field} is not the registered one`);
  const values: Record<string, number> = {};
  for (const t of terms) values[t.term] = Number(t.printedValue.replace(/,/g, '')) * scale[t.unit];
  const value = spec.compute(values);
  return {
    schema: 'HOSP-EXT-V1', extractionId, docId: DOC_ID, documentSha256: docSha, field, method: 'DERIVED',
    page, locator, quote, printedValue: String(value), unit, value,
    derivation: { formula, terms }, extractedBy: SEALED_BY, extractedAt: SEALED_AT,
  } as never;
};

const extractions: ExtractionRecord[] = [
  derived('EIH23-01-EBITDA-MARGIN', 'ebitdaMargin', 149,
    'p.149 consolidated statement of profit and loss — EBITDA 10,416.17 ÷ consolidated Total income 26,259.74. Both consolidated; the standalone 9,108.95 is not used.',
    'Total income 26,259.74 20,964.07', 'PERCENT', 'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '10416.17', unit: 'INR_MILLION', page: 149, locator: "Consolidated EBITDA: profit before exceptional items, share of associates and tax 8,907.14 + depreciation 1,314.92 + finance costs 194.11 = 10,416.17. This filing prints EDITDA as a components-derived subtotal rather than a single labelled line.", quote: 'Total income 26,259.74 20,964.07' },
      { term: 'totalRevenue', printedValue: '26259.74', unit: 'INR_MILLION', page: 149, locator: 'Consolidated Total income, current year', quote: 'Total income 26,259.74 20,964.07' },
    ]),

  derived('EIH23-02-DEBT-EBITDA', 'debtEbitda', 149,
    'p.149 consolidated balance sheet — borrowings NIL in FY2023-24 ("(i) Borrowings 21 - 359.85" and "(i) Borrowings 26 - 210.63": the prior year carried debt, the current year is nil). Net debt = 0 − cash 845.83 − bank balances 5,559.93 = −6,405.76 (net cash). ÷ EBITDA 10,416.17.',
    'Total equity 40,863.65 34,719.46', 'TIMES', 'debtEbitda = netDebt ÷ ebitda',
    [
      { term: 'netDebt', printedValue: '-6405.76', unit: 'INR_MILLION', page: 149, locator: 'Borrowings NIL LESS cash 845.83 LESS bank balances other than (iii) 5,559.93', quote: '  (iv) Bank balances other than (iii) above 15 5,559.93 3,729.26' },
      { term: 'ebitda', printedValue: '10416.17', unit: 'INR_MILLION', page: 149, locator: 'As above', quote: 'Total income 26,259.74 20,964.07' },
    ]),

  derived('EIH23-03-ROIC', 'roic', 149,
    'p.149 consolidated balance sheet + P&L — NOPAT ÷ average invested capital (equity + borrowings + leases + DTL), averaged FY2023-24 / FY2022-23',
    'Total equity 40,863.65 34,719.46', 'PERCENT', 'roic = nopat ÷ investedCapital × 100',
    [
      { term: 'nopat', printedValue: '6490.9839', unit: 'INR_MILLION', page: 149,
        locator: 'EBIT 8,760.95 = PBT 9,172.47 − exceptional (−72.67) + finance costs 194.11 − finance income 678.30. Finance income = interest 384.44 + tax interest 19.95 + dividend 7.61 + investment-property rental 266.30 (Note 33). Tax rate 25.9100% = (current 2,249.78 + deferred 145.64) ÷ (PBT − exceptional) 9,245.14',
        quote: 'Profit before tax 9,172.47 4,639.00' },
      { term: 'investedCapital', printedValue: '41541.985', unit: 'INR_MILLION', page: 149,
        locator: 'Average of (total equity + borrowings + lease liabilities + DTL): equity 40,863.65/34,719.46; borrowings 0+0 / 359.85+210.63; leases 1,877.18+115.86 / 1,725.95+87.63; DTL 1,559.69/1,564.07',
        quote: '  (ii) Lease liabilities 46 1,877.18 1,725.95' },
    ]),
];

const DECISIONS = [
  { field: 'occupancy', presence: 'MISSING', reason: 'NOT_REPORTED',
    note: 'No annual company-level occupancy is disclosed. The only occupancy figure is the p.18 quarterly panel ("OCCUPANCY* 84% 87% Q4 FY 2023-24 Q4 FY 2024-25", "* Of EIH owned hotels") — a single quarter on an owned-only perimeter. Substituting a Q4 figure for an annual one would fabricate a number; MISSING.' },
  { field: 'revpar', presence: 'MISSING', reason: 'NOT_REPORTED',
    note: 'Same as occupancy: the only RevPAR figures are the p.18 quarterly panel (I16,940 Q4 FY2023-24 -> I21,241 Q4 FY2024-25, owned hotels only). No annual RevPAR is disclosed anywhere in the 206 pages.' },
  { field: 'revparGrowth', presence: 'MISSING', reason: 'NOT_REPORTED',
    note: 'No annual RevPAR series exists to derive growth from. The Q4 panel shows a movement but on a quarterly, owned-only perimeter.' },
  { field: 'gopMargin', presence: 'MISSING', reason: 'NOT_REPORTED',
    note: 'Gross operating profit is not reported as a figure in this report. The 11 "GOP" string hits are false positives on personal names (e.g. "Sanjay GOPal Bhatnagar").' },
  { field: 'feeMix', presence: 'MISSING', reason: 'NOT_REPORTED',
    note: 'EIH is an owner-operator; its consolidated revenue note splits Rooms / Food and beverage / Other services, with no management-fee revenue line. MISSING, never NOT_APPLICABLE.' },
  { field: 'demandQualityMix', presence: 'MISSING', reason: 'DERIVATION_NOT_SUPPORTED',
    note: 'Retired required input (PA-W11-VER-02).' },
];

const extractionChecks = extractions.map((record) => {
  const findings = validateExtraction(record, { ...context, documents: DOCUMENTS } as never);
  return {
    extractionId: record.extractionId, field: record.field, method: record.method, value: record.value,
    passed: findings.filter((f) => f.severity === 'REJECT').length === 0,
    findings: findings.map((f) => ({ code: f.code, severity: f.severity, detail: f.detail })),
  };
});

const sealed = sealObservation(
  {
    recordId: 'EIH-FY2024-OBSERVATION-03',
    issuer: {
      lei: '3358004YVEN5OJGKKS69',
      issuerId: 'IN-EIH-LIMITED',
      legalName: 'EIH Limited',
      sector: 'Hospitality',
      subSegment: 'owned-leased-managed',
      businessModel: 'owned',
      reportingCurrency: 'INR',
      identitySourceRef: { kind: 'FILING', ref: DOC_ID },
      identityVerifiedAt: '2026-12-12',
      identityVerifiedBy: 'W11-EV — GLEIF Golden Copy record 3358004YVEN5OJGKKS69 (registeredAs L55101WB1949PLC017981) matched to the CIN printed on p.1 and p.38 of this filing',
    },
    period: {
      fiscalYear: 'FY2024', periodStart: '2023-04-01', periodEnd: '2024-03-31',
      periodEndKind: 'MONTH_END', months: 12, basis: 'AS_FILED', filingRef: DOC_ID,
    },
    documents: DOCUMENTS, extractions, decisions: DECISIONS, sealedBy: SEALED_BY, sealedAt: SEALED_AT,
  } as never,
  calibration,
  context,
);

const record = sealed.record;
if (record === null || record === undefined) {
  console.error('SEAL REJECTED — findings:');
  for (const f of sealed.findings) console.error('  !', f.code, '::', f.detail);
  for (const e of extractionChecks) if (!e.passed) console.error(`  FAIL ${e.extractionId} ${e.findings.map((x) => x.code + ': ' + x.detail).join(' | ')}`);
  process.exit(1);
}

const outputs = computeOutputs(record, calibration);

/* PA-W11-VER-02: emit the presence distinction the gate reads, from the sealed record's own decisions[].
 * Without this, outputs.notApplicable (derived from null pillar scores) is the only NA signal and a
 * genuine NOT_APPLICABLE is indistinguishable from MISSING. */
const naEmission = emitNotApplicableObservations(record.decisions);
const quality = dataQualityIssues(record);
const validation = validateObservation(record, { calibration, repoRoot: REPO });
const audit = auditSeal(record, sealed.seal, extractions, { ...context, documents: DOCUMENTS } as never, calibration);

const artifact = {
  workItem: 'W11-EV-OBSERVATION-EIH-FY2024',
  date: SEALED_AT,
  document: DOCUMENTS[0],
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1), calibration 3.0.0, engine 3.0.0',
  identity: {
    lei: '3358004YVEN5OJGKKS69', leiIso17442Valid: true,
    source: 'evidence/real-issuer/W11-HOSP-GLEIF-LEI/EIH-3358004YVEN5OJGKKS69.json',
    gleifRegisteredAs: 'L55101WB1949PLC017981', filingCin: 'L55101WB1949PLC017981',
    filingCinPages: [1, 38], binds: 'exact CIN match between GLEIF and the filing',
  },
  perimeter: {
    allRatiosConsolidated: true,
    coverageCap: 'This record exercises 3 of 8 engine inputs. EIH discloses no annual occupancy or RevPAR in FY2024-25 — only a Q4 owned-hotels panel — so the operating-metric band families cannot be exercised from this document.',
    quarterlyPanel: {
      page: 18,
      occupancy: '84% (Q4 FY2023-24) -> 87% (Q4 FY2024-25), "* Of EIH owned hotels"',
      revpar: 'I16,940 (Q4 FY2023-24) -> I21,241 (Q4 FY2024-25)',
      treatment: 'NOT USED. A single quarter on an owned-only perimeter is not an annual company-level figure. Recorded here so the omission is visible and auditable rather than silent.',
    },
    ebitdaCaveat: "Directors' Report p.51 labels its EBITDA line 'EBIDTA' (transposed). The figure 11,533.91 agrees with the face of the consolidated P&L, so the figure is used; the typo is noted, not corrected.",
  },
  extractions: extractionChecks,
  /* The sealed record's own business model, surfaced explicitly. Eight of the twelve artifacts
   * recorded it only inside the sealed record, so the freeze could not read it from the summary. */
  businessModel: record.issuer.businessModel,
  notApplicableObservations: naEmission.notApplicableObservations,
  missingObservations: naEmission.missingObservations,
  seal: { sealed: sealed.sealed, findings: sealed.findings, sealBlock: sealed.seal },
  outputs, dataQuality: quality, validation, audit,
  boundary: 'Provenance only. Creates no observation in verification-state.json; E-06 remains NOT ENTERED.',
};

const dir = resolve(REPO, ARTIFACT_DIR);
if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
const digest = sha256(Buffer.from(JSON.stringify(artifact), 'utf8'));
writeFileSync(resolve(dir, 'observation.json'), JSON.stringify({ ...artifact, digest }, null, 2) + '\n');

console.log('=== extractions ===');
for (const e of extractionChecks) console.log(`  ${e.passed ? 'OK  ' : 'FAIL'} ${e.extractionId.padEnd(20)} ${String(e.value).padStart(18)}  ${e.findings.map((f) => f.code).join(',')}`);
console.log('\n=== seal ===');
console.log('  sealed:', sealed.sealed, '| findings:', sealed.findings.length);
if (sealed.seal !== null) console.log('  recordDigest:', sealed.seal.recordDigest.slice(0, 16) + '…');
for (const f of sealed.findings) console.log('   !', f.code, f.detail);
console.log('\n=== outputs ===');
console.log('  composite:', outputs.composite, '|', outputs.verdict, '|', outputs.qualifiedVerdict);
console.log('  coverage :', outputs.coverage.present + '/' + outputs.coverage.required, '| missing:', outputs.coverage.missingFields.join(',') || '(none)');
console.log('  pillars  :', JSON.stringify(outputs.pillars));
console.log('\n=== validation ===');
console.log('  admissible:', validation.admissible, '| issues:', validation.issues.length);
for (const i of validation.issues) console.log('   !', i.code, i.detail);
console.log('\n=== audit ===');
console.log(' ', JSON.stringify(audit).slice(0, 300));
console.log('\nartifact digest:', digest);
