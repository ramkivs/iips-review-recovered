/**
 * W11-EV-OBSERVATION-IHCL-FY2025 — the IHCL FY2024-25 hospitality observation (pilot).
 *
 * The second real observation, sealed through the *unmodified* W11-DI machinery (`HOSP-EXT-V1` /
 * `HOSP-OBS-SEAL-V1`) on a different document from the one that machinery was first exercised on
 * (348-page FY2025-26 report). Its purpose is to test whether the seal path generalises, not to add a
 * number to any corpus: nothing here enters `verification-state.json` and `E-06` stays NOT ENTERED.
 *
 * Every figure traces to a page of `IHCL-Annual-Report-FY2025.pdf` (195 pages, SHA-256
 * `478a6dc0…`), which is the FY2024-25 annual report already tracked in the repository and the same
 * bytes the `indian_hotels.json` footprint records for FY2024-25.
 *
 * ## Perimeter consistency (operator instruction, 2026-12-12)
 *
 * `ebitdaMargin` and `feeMix` are BOTH on the consolidated perimeter in this record:
 *   ebitdaMargin = EBITDA 2,999.79 / consolidated total income 8,565.00
 *   feeMix       = consolidated Management & Operating fees 562.39 / consolidated revenue 8,334.54
 *
 * This is deliberately unlike the FY2026 record, whose `feeMix` sits on the standalone statement
 * (644.21 / 5,379.55) while its `ebitdaMargin` sits on the consolidated one. Where the consolidated
 * note is available (Note 33, p.169) the consolidated basis is used so the two ratios share a
 * perimeter.
 *
 * ## What is MISSING and why
 *
 * `gopMargin` is `MISSING` / `NOT_REPORTED`. IHCL reports EBITDA margin, not gross operating profit
 * (GOP is a hotel-level measure the group does not publish); a search of the FY2024-25 report found no
 * "Gross Operating Profit" or GOP disclosure. It is NOT `NOT_APPLICABLE`: the metric is not undefined
 * for an owned-hotel model, it is simply not disclosed. `demandQualityMix` is `MISSING` /
 * `DERIVATION_NOT_SUPPORTED` (the registered-gap field, PA-W11-VER-02).
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-ihcl-fy2025.ts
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
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-ihcl-fy2025-2026-12-12';
const PDF = 'evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/documents/IHCL-Annual-Report-FY2025.pdf';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'IHCL-IAR-FY2025';
const SEALED_BY = 'W11-EV-OBSERVATION-IHCL-FY2025 — operator extraction, reviewed against the archived filing';
const SEALED_AT = '2026-12-12';

const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');
const read = (p: string): string => readFileSync(resolve(REPO, p), 'utf8');

const calibration = JSON.parse(read(CALIBRATION)) as unknown as HospitalityCalibrationProfileV3;
const pdfBytes = readFileSync(resolve(REPO, PDF));
const docSha = sha256(pdfBytes);

const DOCUMENTS = [
  {
    docId: DOC_ID,
    kind: 'ANNUAL_REPORT',
    title: 'The Indian Hotels Company Limited Integrated Annual Report 2024-25',
    publisher: 'The Indian Hotels Company Limited',
    publishedAt: '2025-05-05',
    retrievedAt: '2026-12-04',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: 'Consolidated financial statements pp.147-148 (PDF pp.148-149); MD&A statistical information p.58; Note 33 revenue p.169',
  },
];

const PAGES = 'docs/integration/artifacts/w11-ev-observation-ihcl-fy2025-2026-12-12/pages.json';
const pages: string[] = JSON.parse(read(PAGES));

const readBytes = (path: string): Buffer | null =>
  typeof path === 'string' && existsSync(resolve(REPO, path)) ? readFileSync(resolve(REPO, path)) : null;
/* `validateExtraction` indexes `pageText` with the record's 1-based page number, so the array is padded with a
 * leading placeholder to make index n hold page n. */
const pagesByNumber: readonly string[] = ['', ...pages];
const pageText = (path: string): readonly string[] | null => (path === PDF ? pagesByNumber : null);
const context: Omit<ExtractionContext, 'documents'> = { readBytes, pageText };

const scale: Record<string, number> = { PERCENT: 1, INR: 1, INR_CRORE: 1e7, INR_MILLION: 1e6, TIMES: 1, COUNT: 1 };

const direct = (
  extractionId: string,
  field: string,
  page: number,
  locator: string,
  quote: string,
  printedValue: string,
  unit: string,
): ExtractionRecord =>
  ({
    schema: 'HOSP-EXT-V1',
    extractionId,
    docId: DOC_ID,
    documentSha256: docSha,
    field,
    method: 'DIRECT',
    page,
    locator,
    quote,
    printedValue,
    unit,
    value: Number(printedValue.replace(/,/g, '')) * scale[unit],
    extractedBy: SEALED_BY,
    extractedAt: SEALED_AT,
  }) as never;

const derived = (
  extractionId: string,
  field: string,
  page: number,
  locator: string,
  quote: string,
  unit: string,
  formula: string,
  terms: readonly { term: string; printedValue: string; unit: string; page: number; locator: string; quote: string }[],
): ExtractionRecord => {
  const spec = DERIVATIONS.find((s) => s.field === field);
  if (spec === undefined) throw new Error(`no registered derivation for ${field}`);
  if (spec.formula !== formula) throw new Error(`formula for ${field} is not the registered one`);
  const values: Record<string, number> = {};
  for (const t of terms) values[t.term] = Number(t.printedValue.replace(/,/g, '')) * scale[t.unit];
  const value = spec.compute(values);
  return {
    schema: 'HOSP-EXT-V1',
    extractionId,
    docId: DOC_ID,
    documentSha256: docSha,
    field,
    method: 'DERIVED',
    page,
    locator,
    quote,
    printedValue: String(value),
    unit,
    value,
    derivation: { formula, terms },
    extractedBy: SEALED_BY,
    extractedAt: SEALED_AT,
  } as never;
};

const extractions: ExtractionRecord[] = [
  direct(
    'IHCL25-01-OCCUPANCY', 'occupancy', 58,
    'p.58 MD&A — Statistical Information (standalone, like-for-like basis; hotels opened after 1 April 2022 excluded)',
    'Occupancy (%) 78 77 1% point', '78', 'PERCENT',
  ),
  direct(
    'IHCL25-02-REVPAR', 'revpar', 58,
    'p.58 MD&A — Revenue per available room (standalone, like-for-like)',
    'Revenue per available room (RevPAR) of H13,448 increased by 12% from the previous year', '13448', 'INR',
  ),
  direct(
    'IHCL25-03-REVPAR-GROWTH', 'revparGrowth', 58,
    'p.58 MD&A — growth as printed, on the FY2025 like-for-like comparative',
    'Revenue per available room (RevPAR) of H13,448 increased by 12% from the previous year', '12', 'PERCENT',
  ),

  /* EBITDA margin: consolidated. EBITDA = PBT 2,578.05 − exceptional 304.80 + finance 208.38 + D&A 518.16
     = 2,999.79; the issuer itself states "EBITDA was 35.0% of turnover at I2,999.80 crores" (p.62), so the
     derivation is corroborated by the issuer's own printed figure. Denominator is consolidated TOTAL INCOME
     8,565.00 — the same base the issuer quotes 35.0% against. */
  derived(
    'IHCL25-04-EBITDA-MARGIN', 'ebitdaMargin', 148,
    'p.148 consolidated statement of profit and loss — EBITDA = PBT 2,578.05 − exceptional items 304.80 + finance costs 208.38 + depreciation and amortisation 518.16 = 2,999.79; divided by consolidated total income 8,565.00. The issuer states "EBITDA was 35.0% of turnover at I2,999.80 crores" (p.62), which corroborates the basis. CONSOLIDATED, matching feeMix below.',
    'Profit/(Loss) before tax and share of profit of equity accounted investees 2,578.05 1,665.53', 'PERCENT',
    'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '2999.79', unit: 'INR_CRORE', page: 148, locator: 'PBT 2,578.05 − exceptional items 304.80 + finance costs 208.38 + depreciation and amortisation 518.16', quote: 'Depreciation and amortisation expenses 28 518.16 454.30' },
      { term: 'totalRevenue', printedValue: '8565.00', unit: 'INR_CRORE', page: 148, locator: 'Consolidated total income, current year (not revenue from operations 8,334.54); the base the issuer quotes 35.0% against', quote: 'Total income 8,565.00 6,951.67' },
    ],
  ),

  /* feeMix: CONSOLIDATED, Note 33 p.169 — "Management & Operating fees 562.39" over "Total Revenue from
     operations 8,334.54". Unlike the FY2026 record (standalone 644.21 / 5,379.55), this ratio is on the
     consolidated perimeter, so it and ebitdaMargin share a scope. */
  derived(
    'IHCL25-05-FEE-MIX', 'feeMix', 169,
    'p.169 Note 33 — "Details of revenue from contracts with customers recognised by the Group": Management & Operating fees 562.39 ÷ Total Revenue from operations 8,334.54. CONSOLIDATED (the Group table), matching the consolidated ebitdaMargin in this record.',
    'Management & Operating fees 562.39 470.47', 'PERCENT',
    'feeMix = feeBasedRevenue ÷ totalRevenue × 100',
    [
      { term: 'feeBasedRevenue', printedValue: '562.39', unit: 'INR_CRORE', page: 169, locator: 'Note 33, revenue from contracts with customers — Management & Operating fees, consolidated', quote: 'Management & Operating fees 562.39 470.47' },
      { term: 'totalRevenue', printedValue: '8334.54', unit: 'INR_CRORE', page: 169, locator: 'Note 33 — Total Revenue from operations, consolidated (8,041.18 contracts + 293.36 other operating revenue)', quote: 'Total Revenue from operations 8,334.54 6,768.75' },
    ],
  ),

  /* debtEbitda: consolidated net debt ÷ EBITDA. Net debt is NEGATIVE (net cash), so the record carries a
     net-cash block rather than presenting a negative ratio as a contradiction. */
  derived(
    'IHCL25-06-DEBT-EBITDA', 'debtEbitda', 148,
    'p.148 consolidated balance sheet — net debt (borrowings 224.70 − cash 256.91 − other bank balances 1,924.65) ÷ EBITDA 2,999.79. Lease liabilities EXCLUDED from gross debt; see the net-cash block. Result is negative because the Group held net cash.',
    'Borrowings 19(a) 203.15 46.74', 'TIMES',
    'debtEbitda = netDebt ÷ ebitda',
    [
      { term: 'netDebt', printedValue: '-1956.86', unit: 'INR_CRORE', page: 148, locator: 'Borrowings 224.70 (non-current 203.15 + current 21.55) − cash and cash equivalents 256.91 − other balances with banks 1,924.65', quote: 'Cash and cash equivalents 15 256.91 479.34' },
      { term: 'ebitda', printedValue: '2999.79', unit: 'INR_CRORE', page: 148, locator: 'As above (IHCL25-04)', quote: 'Finance costs 27 208.38 220.22' },
    ],
  ),

  /* ROIC: the registered formula on IHCL's own published capital base (equity + borrowings + lease
     liabilities + deferred tax liabilities), averaged FY2024-25 / FY2023-24. */
  derived(
    'IHCL25-07-ROIC', 'roic', 148,
    'p.148 consolidated balance sheet + p.148 consolidated P&L — NOPAT ÷ average invested capital, capital base as IHCL defines it for ROCE (equity + borrowings + lease liabilities + deferred tax liabilities)',
    'Total equity 12,415.61 10,128.71', 'PERCENT',
    'roic = nopat ÷ investedCapital × 100',
    [
      {
        term: 'nopat', printedValue: '1808.290335', unit: 'INR_CRORE', page: 148,
        locator: 'EBIT 2,481.63 = PBT 2,578.05 − exceptional 304.80 + finance costs 208.38; × (1 − 27.1330% cash tax rate from current 614.59 + deferred 2.21 on PBT-ex-exceptional 2,273.25)',
        quote: 'Exceptional items 30 304.80 -',
      },
      {
        term: 'investedCapital', printedValue: '14328.005', unit: 'INR_CRORE', page: 148,
        locator: 'Average of (total equity + borrowings + lease liabilities + deferred tax liabilities), FY2025 and FY2024: equity 12,415.61/10,128.71; borrowings 224.70/260.49; leases 2,788.58+70.99 / 2,424.66+51.08; DTL 147.48/143.71',
        quote: 'Total equity 12,415.61 10,128.71',
      },
    ],
  ),
];

/* Absence is a decision, never a zero. Neither of these is `NOT_APPLICABLE`: IHCL is an owned-hotel group
   for which both metrics are defined; the report simply does not disclose them. */
const DECISIONS = [
  {
    field: 'gopMargin',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'IHCL reports EBITDA margin, not gross operating profit. GOP is a hotel-level measure the Group does not publish; a full-text search of the FY2024-25 report found no "Gross Operating Profit" or GOP disclosure. The metric is defined for an owned-hotels model and is simply undisclosed — hence MISSING, never NOT_APPLICABLE.',
  },
  {
    field: 'demandQualityMix',
    presence: 'MISSING',
    reason: 'DERIVATION_NOT_SUPPORTED',
    note: 'Retired required input (PA-W11-VER-02): no canonical demand-quality metric exists and the report discloses no quantified demand-segment split. Recorded under the registered gap in DERIVATION_GAPS; retained in the vocabulary so a v3.0.0 record still parses.',
  },
];

/* ------------------------------------------------------------------ */
/* Execute                                                             */
/* ------------------------------------------------------------------ */

const extractionChecks = extractions.map((record) => {
  const findings = validateExtraction(record, { ...context, documents: DOCUMENTS } as never);
  return {
    extractionId: record.extractionId,
    field: record.field,
    method: record.method,
    value: record.value,
    passed: findings.filter((f) => f.severity === 'REJECT').length === 0,
    findings: findings.map((f) => ({ code: f.code, severity: f.severity, detail: f.detail })),
  };
});

const sealed = sealObservation(
  {
    recordId: 'IHCL-FY2025-OBSERVATION-01',
    issuer: {
      lei: '33580076CH5SBY5HWA22',
      issuerId: 'IN-THE-INDIAN-HOTELS-COMPANY-LIMITED',
      legalName: 'The Indian Hotels Company Limited',
      sector: 'Hospitality',
      subSegment: 'owned-leased-managed',
      businessModel: 'owned',
      reportingCurrency: 'INR',
      identitySourceRef: { kind: 'FILING', ref: DOC_ID },
      identityVerifiedAt: '2026-12-07',
      identityVerifiedBy: 'W11-DJ-IDENTITY-04 — GLEIF Golden Copy record, LOU 335800FVH4MOKZS9VH40',
    },
    period: {
      fiscalYear: 'FY2025',
      periodStart: '2024-04-01',
      periodEnd: '2025-03-31',
      periodEndKind: 'MONTH_END',
      months: 12,
      basis: 'AS_FILED',
      filingRef: DOC_ID,
    },
    documents: DOCUMENTS,
    extractions,
    decisions: DECISIONS,
    sealedBy: SEALED_BY,
    sealedAt: SEALED_AT,
  } as never,
  calibration,
  context,
);

const record = sealed.record;
if (record === null || record === undefined) {
  console.error('SEAL REJECTED — findings:');
  for (const f of sealed.findings) console.error('  !', f.code, '::', f.detail);
  for (const e of extractionChecks) {
    if (!e.passed) console.error(`  FAIL ${e.extractionId} ${e.findings.map((x) => x.code + ': ' + x.detail).join(' | ')}`);
  }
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
  workItem: 'W11-EV-OBSERVATION-IHCL-FY2025',
  date: SEALED_AT,
  document: DOCUMENTS[0],
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1), calibration 3.0.0, engine 3.0.0',
  perimeter: {
    ebitdaMargin: 'CONSOLIDATED (EBITDA 2,999.79 / total income 8,565.00)',
    feeMix: 'CONSOLIDATED (Management & Operating fees 562.39 / revenue from operations 8,334.54)',
    note: 'Both ratios share the consolidated perimeter, unlike the FY2026 record whose feeMix is standalone. Consolidated Note 33 was available, so no scope difference is carried.',
  },
  revparGrowthBasis: {
    input: 12,
    note: 'The FY2025 report prints "RevPAR of H13,448 increased by 12% from the previous year" on its own like-for-like perimeter (hotels opened after 1 April 2022 excluded). The printed percentage is recorded directly rather than recomputed, because the prior-period RevPAR on that same perimeter is not printed in this report.',
  },
  extractions: extractionChecks,
  /* The sealed record's own business model, surfaced explicitly. Eight of the twelve artifacts
   * recorded it only inside the sealed record, so the freeze could not read it from the summary. */
  businessModel: record.issuer.businessModel,
  notApplicableObservations: naEmission.notApplicableObservations,
  missingObservations: naEmission.missingObservations,
  seal: { sealed: sealed.sealed, findings: sealed.findings, sealBlock: sealed.seal },
  outputs,
  dataQuality: quality,
  validation,
  audit,
  boundary: 'Provenance only. Creates no observation in verification-state.json; E-06 remains NOT ENTERED.',
};

const dir = resolve(REPO, ARTIFACT_DIR);
if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
const digest = sha256(Buffer.from(JSON.stringify(artifact), 'utf8'));
writeFileSync(resolve(dir, 'observation.json'), JSON.stringify({ ...artifact, digest }, null, 2) + '\n');

console.log('=== extractions ===');
for (const e of extractionChecks) {
  console.log(`  ${e.passed ? 'OK  ' : 'FAIL'} ${e.extractionId.padEnd(24)} ${String(e.value).padStart(18)}  ${e.method}  ${e.findings.map((f) => f.code).join(',')}`);
}
console.log('\n=== seal ===');
console.log('  sealed:', sealed.sealed, '| findings:', sealed.findings.length);
if (sealed.seal !== null) {
  console.log('  recordId        :', sealed.seal.recordId);
  console.log('  documentSetDig  :', sealed.seal.documentSetDigest.slice(0, 16) + '…');
  console.log('  extractionSetDig:', sealed.seal.extractionSetDigest.slice(0, 16) + '…');
  console.log('  recordDigest    :', sealed.seal.recordDigest.slice(0, 16) + '…');
}
for (const f of sealed.findings) console.log('   !', f.code, f.detail);

console.log('\n=== outputs ===');
console.log('  composite        :', outputs.composite);
console.log('  verdict          :', outputs.verdict);
console.log('  qualifiedVerdict :', outputs.qualifiedVerdict);
console.log('  coverage         :', outputs.coverage.present + '/' + outputs.coverage.required, '| missing:', outputs.coverage.missingFields.join(',') || '(none)');
console.log('  notApplicable    :', outputs.notApplicable.join(',') || '(none)');
console.log('  pillars          :', JSON.stringify(outputs.pillars));
for (const a of outputs.absences) console.log(`     absence ${a.pillar.padEnd(16)} <- ${String(a.missingInput).padEnd(18)} w=${a.expectedWeight} reason=${a.reason}`);
console.log('  netCash          :', outputs.netCash === undefined ? 'none' : `${outputs.netCash.marker} grossDebt=${outputs.netCash.grossDebt} netDebt=${outputs.netCash.netDebt} x=${outputs.netCash.netDebtToEbitda} leasesIncluded=${outputs.netCash.leaseLiabilitiesIncluded}`);

console.log('\n=== validation ===');
console.log('  admissible:', validation.admissible, '| issues:', validation.issues.length);
for (const i of validation.issues) console.log('   !', i.code, i.detail);

console.log('\n=== data quality ===');
console.log('  issues:', quality.length);
for (const i of quality) console.log('   !', i.code, i.detail);

console.log('\n=== audit ===');
console.log(' ', JSON.stringify(audit).slice(0, 400));

console.log('\nartifact digest:', digest);
console.log('written:', ARTIFACT_DIR + '/observation.json');
