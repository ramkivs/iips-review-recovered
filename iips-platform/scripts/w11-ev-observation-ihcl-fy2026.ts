/**
 * W11-EV-OBSERVATION-IHCL-FY2026 — the IHCL FY2024-25 hospitality observation (pilot).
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
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-ihcl-fy2026-2026-12-12';
const PDF = 'evidence/real-issuer/IHCL-FY2026/IHCL-Annual-Report-2025-26.pdf';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'IHCL-IAR-FY2026';
const SEALED_BY = 'W11-EV-OBSERVATION-IHCL-FY2026 — operator extraction, reviewed against the archived filing';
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
    title: 'The Indian Hotels Company Limited Integrated Annual Report 2025-26',
    publisher: 'The Indian Hotels Company Limited',
    publishedAt: '2026-05-11',
    retrievedAt: '2026-12-04',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: 'Consolidated balance sheet p.250 and statement of profit and loss p.251; Note 34 revenue p.291; MD&A statistical information p.62; MD&A EBITDA statement p.67',
  },
];

const PAGES = 'docs/integration/artifacts/w11-ev-observation-ihcl-fy2026-2026-12-12/pages.json';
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
    'IHCL26-01-OCCUPANCY', 'occupancy', 62,
    'p.62 MD&A — Statistical Information (standalone, like-for-like basis). The FY2026 report no longer prints the explicit LFL footnote that the FY2025 report carried at p.58; it states instead, in the prose immediately below the table, "All statistics mentioned in the table above are on a like-for-like basis."',
    'Occupancy (%) 78 77 1% point', '78', 'PERCENT',
  ),
  direct(
    'IHCL26-02-REVPAR', 'revpar', 62,
    'p.62 MD&A — Revenue per Available Room, current year, standalone like-for-like',
    'Room (RevPAR) of ₹14,390 (PY: ₹13,368) increased', '14390', 'INR',
  ),
  direct(
    'IHCL26-03-REVPAR-GROWTH', 'revparGrowth', 62,
    'p.62 MD&A — growth as printed, on the FY2026 report own like-for-like comparative',
    'Room (RevPAR) of ₹14,390 (PY: ₹13,368) increased', '8', 'PERCENT',
  ),

  /* EBITDA margin: CONSOLIDATED. EBITDA = PBT 2,925.86 − exceptional items 275.51 + finance costs 221.35
     + depreciation and amortisation 605.16 = 3,476.86. The issuer itself states, at p.67, "At the
     consolidated level, EBITDA was maintained at 35% of turnover at ₹3,476.86 crores for the year."
     The derivation reproduces the issuer's own printed figure to the paisa (difference 0.00), which is
     the strongest available anchor for this ratio. Denominator is consolidated TOTAL INCOME 9,971.43,
     the same base the issuer quotes 35% against. CONSOLIDATED, matching feeMix below. */
  derived(
    'IHCL26-04-EBITDA-MARGIN', 'ebitdaMargin', 251,
    'p.251 consolidated statement of profit and loss — EBITDA = PBT 2,925.86 − exceptional items 275.51 + finance costs 221.35 + depreciation and amortisation 605.16 = 3,476.86; divided by consolidated total income 9,971.43. p.67 confirms: "At the consolidated level, EBITDA was maintained at 35% of turnover at ₹3,476.86 crores for the year" — an exact reproduction. CONSOLIDATED, matching feeMix in this record.',
    'Exceptional items 30  275.51  304.80', 'PERCENT',
    'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '3476.86', unit: 'INR_CRORE', page: 251, locator: 'PBT 2,925.86 − exceptional items 275.51 + finance costs 221.35 + depreciation and amortisation 605.16', quote: 'Finance costs 27  221.35  208.38' },
      { term: 'totalRevenue', printedValue: '9971.43', unit: 'INR_CRORE', page: 251, locator: 'Consolidated total income, current year (not revenue from operations 9,689.22); the base the issuer quotes 35% against at p.67', quote: 'Total income  9,971.43  8,565.00' },
    ],
  ),

  /* feeMix: CONSOLIDATED, Note 34 p.291 — "Management & Operating fees 685.27" over "Total Revenue from
     operations 9,689.22". The prior-year column of the same table prints 562.39 / 8,334.54, which is
     precisely the pair the sealed IHCL FY2025 record extracted, so the two IHCL records agree on the
     comparative. CONSOLIDATED, so this ratio and ebitdaMargin share a scope. */
  derived(
    'IHCL26-05-FEE-MIX', 'feeMix', 291,
    'p.291 Note 34 — "Details of revenue from contracts with customers recognized by the Group": Management & Operating fees 685.27 ÷ Total Revenue from operations 9,689.22. CONSOLIDATED (the Group table), matching the consolidated ebitdaMargin in this record. The prior-year column prints 562.39 / 8,334.54, identical to the pair the IHCL FY2025 record extracted.',
    'Management & Operating fees 685.27 562.39', 'PERCENT',
    'feeMix = feeBasedRevenue ÷ totalRevenue × 100',
    [
      { term: 'feeBasedRevenue', printedValue: '685.27', unit: 'INR_CRORE', page: 291, locator: 'Note 34, revenue from contracts with customers — Management & Operating fees, consolidated', quote: 'Management & Operating fees 685.27 562.39' },
      { term: 'totalRevenue', printedValue: '9689.22', unit: 'INR_CRORE', page: 291, locator: 'Note 34 — Total Revenue from operations, consolidated (9,306.68 contracts + 382.54 other operating revenue)', quote: 'Total Revenue from operations 9,689.22 8,334.54' },
    ],
  ),

  /* debtEbitda: consolidated net debt ÷ EBITDA. Net debt is NEGATIVE (net cash), so the record carries a
     net-cash block rather than presenting a negative ratio as a contradiction. */
  derived(
    'IHCL26-06-DEBT-EBITDA', 'debtEbitda', 250,
    'p.250 consolidated balance sheet — net debt (borrowings 46.60 + 4.68 − cash 406.33 − other balances with banks 1,424.86) ÷ EBITDA 3,476.86. Lease liabilities EXCLUDED from gross debt, as on every other record in this set. Result is negative because the Group held net cash of 1,779.91.',
    'Borrowings 19(a) 46.60 203.15', 'TIMES',
    'debtEbitda = netDebt ÷ ebitda',
    [
      { term: 'netDebt', printedValue: '-1779.91', unit: 'INR_CRORE', page: 250, locator: 'Borrowings 51.28 (non-current 46.60 + current 4.68) − cash and cash equivalents 406.33 − other balances with banks 1,424.86', quote: 'Cash and cash equivalents 15 406.33 256.91' },
      { term: 'ebitda', printedValue: '3476.86', unit: 'INR_CRORE', page: 251, locator: 'As above (IHCL26-04)', quote: 'Depreciation and amortisation expenses 28  605.16  518.16' },
    ],
  ),

  /* ROIC: the registered formula on IHCL's own published capital base (equity + borrowings + lease
     liabilities + deferred tax liabilities), averaged FY2025-26 / FY2024-25. */
  derived(
    'IHCL26-07-ROIC', 'roic', 251,
    'p.250 consolidated balance sheet + p.251 consolidated P&L — NOPAT ÷ average invested capital, capital base as IHCL defines it for ROCE (equity + borrowings + lease liabilities + deferred tax liabilities), averaged FY2025-26 / FY2024-25.',
    'Exceptional items 30  275.51  304.80', 'PERCENT',
    'roic = nopat ÷ investedCapital × 100',
    [
      {
        term: 'nopat', printedValue: '2123.325456', unit: 'INR_CRORE', page: 251,
        locator: 'EBIT 2,871.70 = PBT 2,925.86 − exceptional 275.51 + finance costs 221.35; × (1 − 26.0603% tax rate from current 658.05 + deferred 32.64 on PBT-ex-exceptional 2,650.35). Tax on exceptional items 40.03 is excluded because the exceptional gain itself is excluded from EBIT.',
        quote: 'Profit/(Loss) before exceptional items, tax and share of profit of equity accounted investees  2,650.35  2,273.25',
      },
      {
        term: 'investedCapital', printedValue: '16791.935', unit: 'INR_CRORE', page: 250,
        locator: 'Average of (total equity + borrowings + lease liabilities + deferred tax liabilities), FY2026 and FY2025: equity 14,939.32/12,415.61; borrowings 51.28/224.70; leases 2,703.47+81.80 / 2,788.58+70.99; DTL 160.64/147.48',
        quote: 'Total equity 14,939.32 12,415.61',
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
    recordId: 'IHCL-FY2026-OBSERVATION-01',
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
      fiscalYear: 'FY2026',
      periodStart: '2025-04-01',
      periodEnd: '2026-03-31',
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
  workItem: 'W11-EV-OBSERVATION-IHCL-FY2026',
  date: SEALED_AT,
  document: DOCUMENTS[0],
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1), calibration 3.0.0, engine 3.0.0',
  perimeter: {
    ebitdaMargin: "CONSOLIDATED (EBITDA 3,476.86 / total income 9,971.43)",
    feeMix: "CONSOLIDATED (Management & Operating fees 685.27 / revenue from operations 9,689.22)",
    note: "Both ratios share the consolidated perimeter. Note 34 (p.291) is the Group table, so no scope difference is carried — matching the treatment on the IHCL FY2025 record.",
    ebitdaCorroboration:
      "The derivation is not merely arithmetic: p.67 states At the consolidated level, EBITDA was maintained at 35% of turnover at Rs 3,476.86 crores for the year. PBT 2,925.86 less exceptional 275.51 plus finance costs 221.35 plus D&A 605.16 reproduces 3,476.86 exactly, a difference of 0.00, so the issuer and the record agree to the paisa.",
  },
  revparGrowthBasis: {
    input: 8,
    note:
      "The FY2026 report prints RevPAR of Rs 14,390 (PY: Rs 13,368) increased by 8% from the previous year, and states below the table that all statistics are on a like-for-like basis. The printed percentage is recorded directly rather than recomputed.",
    likeForLikeRebasing:
      "MATERIAL PERIMETER CAVEAT. The two IHCL reports disagree on the FY2025 comparative, because the like-for-like pool was rebased. The FY2025 report (p.58) printed ARR 17,216, occupancy 78 and RevPAR 13,448, and that 13,448 is the value the sealed IHCL FY2025 record carries. The FY2026 report restates the same year as ARR 17,315, occupancy 77 and RevPAR 13,368. The FY2026 growth of 8% is therefore measured against 13,368, NOT against the 13,448 in the FY2025 record: 14,390/13,448 is 7.00%, not 8%. Neither figure is wrong; they are different pools. The two IHCL records must not be chained into a single RevPAR growth series, and no figure was adjusted to force them to agree.",
    occupancyRebasing:
      "The same rebasing moves the FY2025 occupancy comparative from 78 to 77. FY2026 occupancy of 78 is recorded as printed; it should not be read as flat against the FY2025 record on a strict like-for-like basis.",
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
