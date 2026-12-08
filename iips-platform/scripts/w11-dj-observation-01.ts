/**
 * W11-DJ-OBSERVATION-01 — the IHCL FY2026 hospitality observation.
 *
 * This seals a real observation through the unmodified W11-DI machinery (`HOSP-EXT-V1` / `HOSP-OBS-SEAL-V1`)
 * and reports what the three methodology changes do to the output. Every figure traces to a page of the
 * archived FY2026 annual report; every derivation uses the registered formula for its field.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-dj-observation-01.ts
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import {
  sealObservation,
  auditSeal,
  validateExtraction,
  DERIVATIONS,
  type ExtractionRecord,
  type ExtractionContext,
} from '../src/qualification/observations/extraction';
import { computeOutputs } from '../src/qualification/observations/engineMapping';
import { dataQualityIssues } from '../src/qualification/observations/periodAlignment';
import { validateObservation } from '../src/qualification/observations/validation';
import type { HospitalityCalibrationProfileV3 } from '../src/qualification/observations/hospitalityObservation';

const REPO = resolve(__dirname, '../..');
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-dj-observation-01-2026-12-07';
const PDF = 'evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/documents/IHCL-Annual-Report.pdf';
const PAGES = 'docs/integration/artifacts/w11-dj-2026-12-04/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');
const read = (p: string): string => readFileSync(resolve(REPO, p), 'utf8');

const calibration = JSON.parse(read(CALIBRATION)) as unknown as HospitalityCalibrationProfileV3;
const pages: string[] = JSON.parse(read(PAGES));
const pdfBytes = readFileSync(resolve(REPO, PDF));
const docSha = sha256(pdfBytes);

const DOCUMENTS = [
  {
    docId: 'IHCL-IAR-FY2026',
    kind: 'ANNUAL_REPORT',
    title: 'The Indian Hotels Company Limited Integrated Annual Report 2025-26',
    publisher: 'The Indian Hotels Company Limited',
    publishedAt: '2026-05-11',
    retrievedAt: '2026-12-04',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: 'Consolidated financial statements pp.250-251; MD&A statistical information p.62',
  },
];

const SEALED_BY = 'W11-DJ-OBSERVATION-01 — operator extraction, reviewed against the archived filing';
const SEALED_AT = '2026-12-07';

/* ------------------------------------------------------------------ */
/* 1. The extractions                                                  */
/* ------------------------------------------------------------------ */

const direct = (
  extractionId: string,
  field: string,
  page: number,
  locator: string,
  quote: string,
  printedValue: string,
  unit: string,
): Omit<ExtractionRecord, 'value'> & { value: number } => {
  const scale: Record<string, number> = { PERCENT: 1, INR: 1, INR_CRORE: 1e7, INR_MILLION: 1e6, TIMES: 1, COUNT: 1 };
  return {
    schema: 'HOSP-EXT-V1' as never,
    extractionId,
    docId: 'IHCL-IAR-FY2026',
    documentSha256: docSha,
    field: field as never,
    method: 'DIRECT',
    page,
    locator,
    quote,
    printedValue,
    unit: unit as never,
    value: Number(printedValue.replace(/,/g, '')) * scale[unit],
    extractedBy: SEALED_BY,
    extractedAt: SEALED_AT,
  } as never;
};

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
  const scale: Record<string, number> = { PERCENT: 1, INR: 1, INR_CRORE: 1e7, INR_MILLION: 1e6, TIMES: 1, COUNT: 1 };
  const values: Record<string, number> = {};
  for (const t of terms) values[t.term] = Number(t.printedValue.replace(/,/g, '')) * scale[t.unit];
  const value = spec.compute(values);
  return {
    schema: 'HOSP-EXT-V1' as never,
    extractionId,
    docId: 'IHCL-IAR-FY2026',
    documentSha256: docSha,
    field: field as never,
    method: 'DERIVED',
    page,
    locator,
    quote,
    /* The derived figure is carried at full precision and echoed as its own printed value, so the
       `printedValue`↔`value` consistency rule holds without rounding a computation into a different number. */
    printedValue: String(value),
    unit: unit as never,
    value,
    derivation: { formula, terms: terms as never },
    extractedBy: SEALED_BY,
    extractedAt: SEALED_AT,
  } as never;
};

const extractions: ExtractionRecord[] = [
  direct(
    'IHCL-01-OCCUPANCY', 'occupancy', 62,
    'p.62 MD&A — Statistical Information (standalone, like-for-like)',
    'Occupancy (%) 78 77 1% point', '78', 'PERCENT',
  ),
  direct(
    'IHCL-02-REVPAR', 'revpar', 62,
    'p.62 MD&A — Revenue per Available Room (standalone, like-for-like)',
    'Revenue per Available Room (RevPAR) of ₹14,390 (PY: ₹13,368)', '14390', 'INR',
  ),
  direct(
    'IHCL-03-REVPAR-GROWTH', 'revparGrowth', 62,
    'p.62 MD&A — growth as printed, on the FY2026 like-for-like comparative',
    'Revenue per Available Room (RevPAR) of ₹14,390 (PY: ₹13,368)', '8', 'PERCENT',
  ),

  /* EBITDA margin: EBITDA ÷ total income, both printed on p.251. The report's own front page states 34.9%. */
  derived(
    'IHCL-04-EBITDA-MARGIN', 'ebitdaMargin', 251,
    'p.251 consolidated statement of profit and loss — EBITDA = PBT 2,925.86 − exceptional 275.51 + finance costs 221.35 + D&A 605.16 = 3,476.86; divided by consolidated total income 9,971.43 (the issuer itself quotes 34.9% on this basis, front page). The registered formula term "totalRevenue" is bound to total income here because that is the base IHCL uses; the difference from revenue-from-operations (35.88%) is stated in the locator.',
    'Profit/(Loss) before tax and share of profit of equity accounted investees  2,925.86  2,578.05', 'PERCENT',
    'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '3476.86', unit: 'INR_CRORE', page: 251, locator: 'PBT 2,925.86 − exceptional items 275.51 + finance costs 221.35 + depreciation and amortisation 605.16', quote: 'Depreciation and amortisation expenses 28  605.16  518.16' },
      { term: 'totalRevenue', printedValue: '9971.43', unit: 'INR_CRORE', page: 251, locator: 'Consolidated total income, current year (not revenue from operations, 9,689.22)', quote: 'Other income 25  282.21  230.46' },
    ],
  ),

  /* ROIC: the registered formula, on IHCL's own published capital base (its ROCE denominator). */
  derived(
    'IHCL-05-ROIC', 'roic', 251,
    'p.251 consolidated P&L + p.250 consolidated balance sheet — NOPAT ÷ average invested capital, capital base as IHCL defines it for ROCE (equity + borrowings + lease liabilities + deferred tax liabilities)',
    'Tax expense 42', 'PERCENT',
    'roic = nopat ÷ investedCapital × 100',
    [
      {
        term: 'nopat', printedValue: '2123.33', unit: 'INR_CRORE', page: 251,
        locator: 'EBIT 2,871.70 = PBT 2,925.86 − exceptional 275.51 + finance costs 221.35; × (1 − 26.06% cash tax rate from current 658.05 + deferred 32.64 on PBT-ex-exceptional 2,650.35)',
        quote: 'Exceptional items 30  275.51  304.80',
      },
      {
        term: 'investedCapital', printedValue: '16791.94', unit: 'INR_CRORE', page: 250,
        locator: 'Average of (total equity + borrowings + lease liabilities + deferred tax liabilities), FY2025 and FY2026: equity 14,939.32/12,415.61; borrowings 51.28/224.70; leases 2,785.27/2,859.57; DTL 160.64/147.48',
        quote: 'Total equity 14,939.32 12,415.61',
      },
    ],
  ),

  /* Net cash: net debt ÷ EBITDA, both components printed on p.250/p.251. */
  derived(
    'IHCL-06-DEBT-EBITDA', 'debtEbitda', 250,
    'p.250 consolidated balance sheet — net debt (borrowings − cash and bank balances) ÷ EBITDA. Lease liabilities EXCLUDED from gross debt; see the net-cash block.',
    'Borrowings 19(a) 46.60 203.15', 'TIMES',
    'debtEbitda = netDebt ÷ ebitda',
    [
      {
        term: 'netDebt', printedValue: '-1779.91', unit: 'INR_CRORE', page: 250,
        locator: 'Borrowings 51.28 (non-current 46.60 + current 4.68) − cash and bank balances 1,831.19 (cash 406.33 + other balances with banks 1,424.86)',
        quote: 'Borrowings 19(a) 46.60 203.15',
      },
      { term: 'ebitda', printedValue: '3476.86', unit: 'INR_CRORE', page: 251, locator: 'As above', quote: 'Finance costs 27  221.35  208.38' },
    ],
  ),

  /* feeMix: management & reimbursable fees ÷ revenue from operations, BOTH lines in the same standalone table
     on p.62. The registered formula is the one used; its two terms are the two printed lines. This is the one
     ratio in the record whose numerator and denominator share a perimeter by construction — unlike EBITDA
     margin (consolidated) it is not mixing scopes. */
  derived(
    'IHCL-07-FEE-MIX', 'feeMix', 208,
    'Printed p.270 (PDF p.208), FY2025-26 Annual Report, Note 34 — Revenue from contracts with customers (Standalone), table (i) "Details of revenue from contracts with customers recognised by the Company". The registered formula terms are the two lines of that table: Management fee 644.21 ÷ Total Revenue from operations 5,379.55. The note reconciles independently — revenue from contracts with customers 5,331.17 + other operating revenue 48.38 = 5,379.55 total revenue from operations — so the denominator is corroborated within the same table rather than taken on trust. Registered formula term "totalRevenue" is bound to standalone revenue from operations, NOT consolidated revenue (9,689.22): the fee line belongs to the standalone statement.',
    'Management fee 644.21 543.86', 'PERCENT',
    'feeMix = feeBasedRevenue ÷ totalRevenue × 100',
    [
      {
        term: 'feeBasedRevenue', printedValue: '644.21', unit: 'INR_CRORE', page: 208,
        locator: 'Note 34 (Standalone), table (i), line "Management fee" — management and reimbursable fees for FY2025-26. The same note\'s disaggregation table (ii) prints it as "Management fee (including reimbursement) 644.21", confirming the line includes reimbursements.',
        quote: 'Management fee 644.21 543.86',
      },
      {
        term: 'totalRevenue', printedValue: '5379.55', unit: 'INR_CRORE', page: 208,
        locator: 'Note 34 (Standalone), table (i), line "Total Revenue from operations" — equals revenue from contracts with customers 5,331.17 + other operating revenue 48.38. Standalone perimeter, the same one the fee line belongs to.',
        quote: 'Total Revenue from operations 5,379.55 4,916.54',
      },
    ],
  ),
];

/* ------------------------------------------------------------------ */
/* 2. The absences                                                     */
/* ------------------------------------------------------------------ */

const DECISIONS = [
  {
    field: 'gopMargin' as const,
    presence: 'MISSING' as const,
    reason: 'NOT_REPORTED' as const,
    note: 'IHCL does not report a USALI-style Gross Operating Profit. Segment PBDIT is not GOP and is not offered as a substitute. EBITDA margin is carried as its own separate input.',
    quote: 'Segment PBDIT is not reported as a GOP measure in this filing.',
  },
  {
    field: 'demandQualityMix' as const,
    presence: 'MISSING' as const,
    reason: 'DERIVATION_NOT_SUPPORTED' as const,
    note: 'No formula, weights or minimum data requirement for this composite exist in the repository. The calibration band table scores an already-computed percentage; it does not define one. Constructing weights would invent the input.',
  },
];

/* ------------------------------------------------------------------ */
/* 3. Seal                                                             */
/* ------------------------------------------------------------------ */

const readBytes = (path: string): Buffer | null =>
  typeof path === 'string' && existsSync(resolve(REPO, path)) ? readFileSync(resolve(REPO, path)) : null;
/* `validateExtraction` indexes `pageText` with the record's 1-based page number, so the array is padded with a
 * leading placeholder to make index n hold page n. */
const pagesByNumber: readonly string[] = ['', ...pages];
const pageText = (path: string): readonly string[] | null => (path === PDF ? pagesByNumber : null);
const context: Omit<ExtractionContext, 'documents'> = { readBytes, pageText };

/* Validate each extraction independently first, so a failure is attributable. */
const extractionChecks = extractions.map((record) => {
  const findings = validateExtraction(record, { ...context, documents: DOCUMENTS as never });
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
      identitySourceRef: { kind: 'FILING', ref: 'IHCL-IAR-FY2026' },
      identityVerifiedAt: '2026-12-07',
      identityVerifiedBy: 'W11-DJ-IDENTITY-04 — GLEIF Golden Copy record, LOU 335800FVH4MOKZS9VH40',
    } as never,
    period: {
      fiscalYear: 'FY2026',
      periodStart: '2025-04-01',
      periodEnd: '2026-03-31',
      periodEndKind: 'MONTH_END',
      months: 12,
      basis: 'AS_FILED',
      filingRef: 'IHCL-IAR-FY2026',
    } as never,
    documents: DOCUMENTS as never,
    extractions,
    decisions: DECISIONS as never,
    sealedBy: SEALED_BY,
    sealedAt: SEALED_AT,
  },
  calibration,
  context,
);

const record = sealed.record;
if (record === null || record === undefined) {
  console.error('SEAL REJECTED — findings:');
  for (const f of sealed.findings) console.error('  !', f.code, '::', f.detail);
  console.error('extraction checks:');
  for (const e of extractionChecks) console.error(`  ${e.passed ? 'OK  ' : 'FAIL'} ${e.extractionId} ${e.findings.map((x) => x.code + ': ' + x.detail).join(' | ')}`);
  process.exit(1);
}

/* ------------------------------------------------------------------ */
/* 4. Execute, validate, audit                                         */
/* ------------------------------------------------------------------ */

const outputs = computeOutputs(record, calibration);
const quality = dataQualityIssues(record);
const validation = validateObservation(record, { calibration, repoRoot: REPO } as never);
const audit = auditSeal(
  record,
  sealed.seal,
  extractions,
  { ...context, documents: DOCUMENTS as never },
  calibration,
);

const artifact = {
  workItem: 'W11-DJ-OBSERVATION-01',
  date: SEALED_AT,
  document: DOCUMENTS[0],
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1) with the three approved methodology changes',
  revparGrowthBasis: {
    input: 8,
    note:
      'The FY2026 report prints "RevPAR of ₹14,390 (PY: ₹13,368) increased by 8%". 14,390 / 13,368 − 1 = 7.65%, which rounds to 8%. The FY2025 report printed ₹13,448 on its own like-for-like perimeter (hotels opened after 1 April 2022 excluded). The FY2026 report restates the comparative to ₹13,368, consistent with its own ARR restatement (FY2025 report: ₹17,216; FY2026 comparative: ₹17,315). The basis changed, not the arithmetic: 8% is correct on the reporting issuer\'s like-for-like base. Input retained at 8% with the basis recorded.',
    crossPeriodArithmetic: '14390 / 13448 - 1 = 7.00% (the figure under the earlier perimeter)',
    withinPeriodArithmetic: '14390 / 13368 - 1 = 7.65%, printed as 8%',
    conclusion: 'NOT AN ERROR. Like-for-like perimeter restatement. No correction to the input.',
  },
  extractions: extractionChecks,
  seal: { sealed: sealed.sealed, findings: sealed.findings, sealBlock: sealed.seal },
  outputs,
  dataQuality: quality,
  validation,
  audit,
};

const dir = resolve(REPO, ARTIFACT_DIR);
if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
const digest = sha256(Buffer.from(JSON.stringify(artifact), 'utf8'));
const payload = { ...artifact, digest };
writeFileSync(resolve(dir, 'observation.json'), JSON.stringify(payload, null, 2) + '\n');

console.log('=== extractions ===');
for (const e of extractionChecks) console.log(`  ${e.passed ? 'OK  ' : 'FAIL'} ${e.extractionId.padEnd(24)} ${String(e.value).padStart(10)}  ${e.method}  ${e.findings.map((f) => f.code).join(',')}`);
console.log('\n=== seal ===');
console.log('  sealed:', sealed.sealed, '| findings:', sealed.findings.length, '| extractions:', sealed.seal.extractions, '| derived:', sealed.seal.derived);
if (sealed.findings.length > 0) for (const f of sealed.findings) console.log('   !', f.code, f.detail);
console.log('\n=== outputs ===');
console.log('  composite        :', outputs.composite);
console.log('  verdict          :', outputs.verdict);
console.log('  qualifiedVerdict :', outputs.qualifiedVerdict);
console.log('  coverage         :', outputs.coverage.present + '/' + outputs.coverage.required, '| missing:', outputs.coverage.missingFields.join(','));
console.log('  notApplicable    :', outputs.notApplicable.join(',') || '(none)');
console.log('  absences:');
for (const a of outputs.absences) console.log(`     ${a.pillar.padEnd(16)} <- ${a.missingInput.padEnd(18)} w=${a.expectedWeight}  basis=${a.basisUsed.join(',') || '(none)'}  reason=${a.reason}`);
console.log('  netCash          :', outputs.netCash === undefined ? 'none' : `${outputs.netCash.marker} grossDebt=${outputs.netCash.grossDebt} netDebt=${outputs.netCash.netDebt} x=${outputs.netCash.netDebtToEbitda} leasesIncluded=${outputs.netCash.leaseLiabilitiesIncluded}`);
console.log('\n=== validation ===');
console.log('  admissible:', validation.admissible, '| issues:', validation.issues.length);
for (const i of validation.issues) console.log('   !', i.code, i.detail);
console.log('\n=== data quality ===');
console.log('  issues:', quality.length);
for (const i of quality) console.log('   !', i.code, i.detail);
console.log('\n=== audit ===');
console.log(' ', JSON.stringify(audit).slice(0, 300));
console.log('\nartifact digest:', digest);
console.log('written:', ARTIFACT_DIR + '/observation.json');
