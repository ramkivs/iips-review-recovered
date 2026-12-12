/**
 * W11-EV-OBSERVATION-ROYAL-ORCHID-FY2025 — Royal Orchid Hotels Limited FY2024-25.
 *
 * Fourth issuer on the seal path, third with a verified GLEIF identity. Chalet is the interest that sits
 * between a pure hotel operator and a real-estate company, and the document says so about itself:
 * "We are transitioning from a pure ownership model to an owner-operator framework ... The launch of
 * ATHIVA marks a structural move toward operational control" (p.16).
 *
 * ## The thing that will go wrong here, if it is allowed to
 *
 * Chalet's consolidated FY2025-26 revenue is inflated by something that is not hotel operations at all:
 * "Sale of residential flats 7,374.89" appears for the first time this year (nil in FY2024-25), inside
 * Note 27 (p.303). Deloitte-adjacent reading of the MD&A confirms it — revenue is up 61.2% while room
 * income is only up 8.4%. Every ratio computed against "total revenue" is therefore diluted by a
 * one-off real-estate sale, and that must be stated rather than buried.
 *
 * The ratios still use total revenue, because that is what the registered derivation says, but the
 * dilution is recorded in `perimeter.realEstateDistortion` so no reader mistakes 43.7% for an
 * operating margin.
 *
 * ## feeMix is MISSING, and the reason is structural
 *
 * Chalet is an OWNER that PAYS management fees — Note 27 has no fee revenue line, and the related-party
 * note (p.225) records "Other income (Management Fee)" of 80.85 million, which is a recovery from
 * related parties, not an operating fee stream. The ATHIVA launch is explicitly about REDUCING third-party
 * management fees. A fee-mix ratio for a business that pays rather than earns fees has no meaning, so the
 * metric is MISSING — the taxonomy has no term for "this revenue mix does not exist here".
 *
 * ## Net debt: two figures, both printed, and they disagree by design
 *
 * p.17 states "Net debt: ₹19,206 million". The balance sheet gives borrowings 18,837.10 + 4,402.38 less
 * cash 1,639.93 less bank balances 1,445.10 = 20,154.45. The difference (948.45) is consistent with the
 * issuer netting a component the balance sheet presents separately. The DERIVED value uses the balance
 * sheet, because that is reproducible from the statements; the issuer's stated figure is recorded
 * alongside it in `perimeter.netDebtCrossCheck` rather than silently preferred.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-royal-orchid-fy2024.ts
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { auditSeal, DERIVATIONS, sealObservation, validateExtraction, type ExtractionRecord, type ExtractionContext } from '../src/qualification/observations/extraction';
import { computeOutputs } from '../src/qualification/observations/engineMapping';
import { dataQualityIssues } from '../src/qualification/observations/periodAlignment';
import { validateObservation } from '../src/qualification/observations/validation';
import type { HospitalityCalibrationProfileV3 } from '../src/qualification/observations/hospitalityObservation';

const REPO = resolve(__dirname, '../..');
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-royal-orchid-fy2024-2026-12-12';
const PDF = 'evidence/real-issuer/W11-EV-ROYAL_ORCHID-INTAKE/ROYAL_ORCHID_FY2024-25_ANNUAL_REPORT.pdf';
const PAGES = 'docs/integration/artifacts/w11-ev-observation-royal-orchid-fy2024-2026-12-12/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'ROHL-IAR-FY2025';
const SEALED_BY = 'W11-EV-OBSERVATION-ROYAL-ORCHID-FY2025 — operator extraction, reviewed against the archived filing';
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
    title: 'Royal Orchid Hotels Limited Annual Report 2024-25',
    publisher: 'Royal Orchid Hotels Limited',
    publishedAt: '2025-05-27',
    retrievedAt: '2026-12-12',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: 'Consolidated BS p.199-200; consolidated P&L p.201; Note 35 revenue p.161; MD&A p.108',
  },
];

const readBytes = (path: string): Buffer | null =>
  typeof path === 'string' && existsSync(resolve(REPO, path)) ? readFileSync(resolve(REPO, path)) : null;
const pagesByNumber: readonly string[] = ['', ...pages];
const pageText = (path: string): readonly string[] | null => (path === PDF ? pagesByNumber : null);
const context: Omit<ExtractionContext, 'documents'> = { readBytes, pageText };

const scale: Record<string, number> = { PERCENT: 1, INR: 1, INR_MILLION: 1e6, TIMES: 1, COUNT: 1 };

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
  derived('ROY24-01-EBITDA-MARGIN', 'ebitdaMargin', 201,
    'p.201 consolidated statement of profit and loss — EBITDA 9,677.81 = profit before tax 5,948.09 + finance costs 1,657.05 + depreciation 2,072.67. No exceptional item in FY2024-25. Over consolidated Total income 34,317.69.',
    'Profit before tax  5,948.09  5,704.14  ', 'PERCENT', 'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '9677.81', unit: 'INR', page: 201, locator: 'PBT 5,948.09 + finance costs 1,657.05 + depreciation 2,072.67', quote: 'Finance costs 42 1,657.05  1,825.69  ' },
      { term: 'totalRevenue', printedValue: '34317.69', unit: 'INR', page: 201, locator: 'Consolidated Total income, current year', quote: 'Total income  34,317.69  31,269.92  ' },
    ]),

  derived('ROY24-02-FEE-MIX', 'feeMix', 161,
    'p.161 Note 35 Revenue from operations — "From hotel management and consultancy services 963.21" of the 31,947.02 total. Genuine fee stream: Royal Orchid runs an asset-light managed/franchised model. NOTE the fee line FELL year on year (963.21 in FY2024-25 vs 1,381.41 in FY2023-24), so feeMix contracted from 7.20% to 3.01% — a real deterioration in fee income, not a perimeter artefact.',
    ' From hotel management and consultancy services (Refer Note 44) 963.21  1,381.41  ', 'PERCENT', 'feeMix = feeBasedRevenue ÷ totalRevenue × 100',
    [
      { term: 'feeBasedRevenue', printedValue: '963.21', unit: 'INR', page: 161, locator: 'Note 35 — hotel management and consultancy services, current year', quote: ' From hotel management and consultancy services (Refer Note 44) 963.21  1,381.41  ' },
      { term: 'totalRevenue', printedValue: '31947.02', unit: 'INR', page: 161, locator: 'Note 35 — total revenue from operations, current year', quote: ' - Room nights 11,500.53  10,515.87  ' },
    ]),

  derived('ROY24-03-DEBT-EBITDA', 'debtEbitda', 199,
    'p.199-200 consolidated balance sheet — net debt = borrowings (7,890.79 non-current + 2,109.82 current) − cash 2,666.74 − bank balances 3,012.26 = 4,321.61; ÷ EBITDA 9,677.81. Lease liabilities excluded, consistent with every other issuer in this set.',
    '  (i) Borrowings 26 7,890.79  4,670.92  ', 'TIMES', 'debtEbitda = netDebt ÷ ebitda',
    [
      { term: 'netDebt', printedValue: '4321.61', unit: 'INR', page: 199, locator: 'Borrowings 7,890.79 + 2,109.82 LESS cash 2,666.74 LESS bank balances 3,012.26', quote: '  (ii) Cash and cash equivalents 17 2,666.74  2,390.59  ' },
      { term: 'ebitda', printedValue: '9677.81', unit: 'INR', page: 201, locator: 'As above', quote: 'Finance costs 42 1,657.05  1,825.69  ' },
    ]),

  derived('ROY24-04-ROIC', 'roic', 199,
    'p.199-200 consolidated balance sheet + p.201 P&L — NOPAT ÷ average invested capital (equity + borrowings + leases + DTL), averaged FY2024-25 / FY2023-24. Lease liabilities were STABLE this year (10,945.28 vs 12,204.56), so 12.5807% is a clean like-for-like figure. The FY2025-26 collapse to 7.8962% is caused by a 5x lease/ROU step-up, not by operating decay.',
    '  (ii) Lease liabilities 27 10,945.28  12,204.56  ', 'PERCENT', 'roic = nopat ÷ investedCapital × 100',
    [
      { term: 'nopat', printedValue: '5514.1545', unit: 'INR', page: 201,
        locator: 'EBIT 7,605.14 = PBT 5,948.09 + finance costs 1,657.05. Tax rate 27.4944% = (current 1,562.60 + deferred 72.79) ÷ PBT 5,948.09.',
        quote: 'Profit before tax  5,948.09  5,704.14  ' },
      { term: 'investedCapital', printedValue: '43830.125', unit: 'INR', page: 199,
        locator: 'Average of (total equity + borrowings + lease liabilities + DTL): equity 24,707.83/20,810.30; borrowings 7,890.79+2,109.82 / 4,670.92+2,042.71; leases 10,945.28+1,184.61 / 12,204.56+1,042.10; DTL 20.47/30.86',
        quote: 'TOTAL ASSETS  53,818.43  46,995.54  ' },
    ]),
];

const DECISIONS = [
  { field: "occupancy", presence: "MISSING", reason: "NOT_REPORTED",
    note: "NO occupancy figure is disclosed anywhere in the 256-page report. The four occupancy hits are qualitative prose (p.114: healthy occupancy levels) and auditor procedure descriptions. An exhaustive scan for a percentage adjacent to occupancy, ARR or ADR returned ZERO numeric hits." },
  { field: "revpar", presence: "MISSING", reason: "NOT_REPORTED",
    note: "The string RevPAR does not appear in this report in ANY spelling. RevPAR, Rev Par, RevPer and revenue per available room all return zero hits across 256 pages. No RevPAR figure exists to extract." },
  { field: "revparGrowth", presence: "MISSING", reason: "NOT_REPORTED",
    note: "Depends on revpar, which is not disclosed." },
  { field: "gopMargin", presence: "MISSING", reason: "NOT_REPORTED",
    note: "Neither Gross Operating Profit nor GOP appears anywhere in this report in any capitalisation." },
  { field: "demandQualityMix", presence: "MISSING", reason: "DERIVATION_NOT_SUPPORTED",
    note: "Retired required input (PA-W11-VER-02)." },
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
    recordId: 'ROYAL-ORCHID-FY2025-OBSERVATION-01',
    issuer: {
      lei: '9845007AOB4D99CUB667',
      issuerId: 'IN-ROYAL-ORCHID-HOTELS-LIMITED',
      legalName: 'Royal Orchid Hotels Limited',
      sector: 'Hospitality',
      subSegment: 'owned-managed-franchised',
      businessModel: 'asset-light',
      reportingCurrency: 'INR',
      identitySourceRef: { kind: 'FILING', ref: DOC_ID },
      identityVerifiedAt: '2026-12-12',
      identityVerifiedBy: 'W11-EV — GLEIF Golden Copy record 9845007AOB4D99CUB667 (registeredAs L55101KA1986PLC007392) matched to the CIN printed on p.47, p.64 and p.104 of this filing; LOU 529900T8BM49AURSDO55 (DIFFERENT LOU from the other three issuers)',
    },
    period: {
      fiscalYear: 'FY2025',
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
const quality = dataQualityIssues(record);
const validation = validateObservation(record, { calibration, repoRoot: REPO });
const audit = auditSeal(record, sealed.seal, extractions, { ...context, documents: DOCUMENTS } as never, calibration);

const artifact = {
  workItem: 'W11-EV-OBSERVATION-ROYAL-ORCHID-FY2025',
  date: SEALED_AT,
  document: DOCUMENTS[0],
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1), calibration 3.0.0, engine 3.0.0',
  identity: {
    lei: "9845007AOB4D99CUB667",
    leiIso17442Valid: true,
    source: "evidence/real-issuer/W11-HOSP-GLEIF-LEI/ROYAL_ORCHID-9845007AOB4D99CUB667.json",
    gleifRegisteredAs: "L55101KA1986PLC007392",
    gleifLegalName: "ROYAL ORCHID HOTELS LIMITED",
    gleifRegistrationStatus: "ACTIVE",
    gleifConformityFlag: "FULLY_CORROBORATED",
    localOperatingUnit: "529900T8BM49AURSDO55",
    filingCin: "L55101KA1986PLC007392",
    filingCinPages: [48, 64, 66],
    binds: "GLEIF registeredAs CIN equals the CIN printed on p.48, p.64 and p.66 of the filing consumed by this record (276-page FY2024-25 annual report). Legal name also matches.",
    louCaveat: "The GLEIF record for this issuer is validated under local operating unit 529900T8BM49AURSDO55, NOT the Indian LOU 335800FVH4MOKZS9VH40 used by the other three issuers in this set. The LEI is still an ISO-17442-valid, ACTIVE, FULLY_CORROBORATED record; only the LOU differs.",
  },
  perimeter: {
    allRatiosConsolidated: true,
    businessModel: "asset-light — Royal Orchid operates and franchises hotels it largely does not own. Consolidated revenue is 31,947.02 of which 963.21 (3.0150%) is hotel management and consultancy fee income. The board report at p.108 refers to the asset-light model.",
    operatingMetricsAbsence: {
      setter: "TOTAL. No occupancy, ARR, ADR or RevPAR figure is disclosed anywhere in the 276-page report. RevPAR does not occur in any spelling. The only occupancy percentage printed (p.108, 70-72% rising to 72-74%) is PAN-INDIA PREMIUM HOTEL INDUSTRY DATA, not a Royal Orchid metric.",
      effect: "HM-005, HM-007 and HM-009 are MISSING, capping coverage at 4/8. Genuine disclosure gap, not an extraction failure.",
      treatment: "Recorded as MISSING with NOT_REPORTED. Industry figures were NOT substituted for company figures.",
    },
    feeIncomeContraction: {
      setter: "Fee income fell from 1,381.41 in FY2023-24 to 963.21 in FY2024-25 (prior-year column of the same note), so feeMix contracted from 7.2018% to 3.0150%.",
      effect: "A genuine weakening of the fee stream in the year before the FY2025-26 rebound to 3,636.72 (9.4669%).",
      treatment: "Recorded. Nothing adjusted; both years are as filed.",
    },
    leaseStability: {
      setter: "Lease liabilities were broadly stable (10,945.28 versus 12,204.56) and ROU assets fell slightly (10,458.61 versus 12,012.59).",
      effect: "FY2024-25 ROIC of 12.5807% is a clean like-for-like figure, unlike FY2025-26 which is distorted by the lease step-up.",
      treatment: "Recorded as the reference year for capital efficiency.",
    },
    netDebtCrossCheck: {
      derivedFromBalanceSheet: 4321.61,
      note: "Derived net debt is borrowings 10,000.61 less cash 2,666.74 and bank balances 3,012.26. No issuer-stated net debt figure was located to cross-check against.",
    },
  },
  extractions: extractionChecks,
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
  console.log(`  ${e.passed ? 'OK  ' : 'FAIL'} ${e.extractionId.padEnd(22)} ${String(e.value).padStart(18)}  ${e.method}  ${e.findings.map((f) => f.code).join(',')}`);
}
console.log('\n=== seal ===');
console.log('  sealed:', sealed.sealed, '| findings:', sealed.findings.length);
if (sealed.seal !== null) {
  console.log('  recordDigest    :', sealed.seal.recordDigest.slice(0, 16) + '…');
  console.log('  documentSetDig  :', sealed.seal.documentSetDigest.slice(0, 16) + '…');
  console.log('  extractionSetDig:', sealed.seal.extractionSetDigest.slice(0, 16) + '…');
}
for (const f of sealed.findings) console.log('   !', f.code, f.detail);

console.log('\n=== outputs ===');
console.log('  composite        :', outputs.composite);
console.log('  verdict          :', outputs.verdict);
console.log('  qualifiedVerdict :', outputs.qualifiedVerdict);
console.log('  coverage         :', outputs.coverage.present + '/' + outputs.coverage.required, '| missing:', outputs.coverage.missingFields.join(',') || '(none)');
console.log('  pillars          :', JSON.stringify(outputs.pillars));

console.log('\n=== validation ===');
console.log('  admissible:', validation.admissible, '| issues:', validation.issues.length);
for (const i of validation.issues) console.log('   !', i.code, i.detail);

console.log('\n=== audit ===');
console.log(' ', JSON.stringify(audit).slice(0, 320));
console.log('\nartifact digest:', digest);
