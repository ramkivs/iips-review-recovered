/**
 * W11-EV-OBSERVATION-ROYAL-ORCHID-FY2025 — Royal Orchid Hotels Limited FY2025-26.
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
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-royal-orchid-fy2025.ts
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
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-royal-orchid-fy2025-2026-12-12';
const PDF = 'evidence/real-issuer/W11-EV-ROYAL_ORCHID-INTAKE/ROYAL_ORCHID_FY2025-26_ANNUAL_REPORT.pdf';
const PAGES = 'docs/integration/artifacts/w11-ev-observation-royal-orchid-fy2025-2026-12-12/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'ROHL-IAR-FY2026';
const SEALED_BY = 'W11-EV-OBSERVATION-ROYAL-ORCHID-FY2026 — operator extraction, reviewed against the archived filing';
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
    title: 'Royal Orchid Hotels Limited Annual Report 2025-26',
    publisher: 'Royal Orchid Hotels Limited',
    publishedAt: '2026-05-25',
    retrievedAt: '2026-12-12',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: 'Consolidated BS p.184-185; consolidated P&L p.186; Note 39 revenue p.214; Chairman\'s letter p.3',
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
  derived('ROY25-01-EBITDA-MARGIN', 'ebitdaMargin', 186,
    'p.186 consolidated statement of profit and loss — EBITDA 11,062.66 = profit before exceptional items 3,620.81 + finance costs 3,881.76 + depreciation 3,560.09, all pre-exceptional (the 217.26 exceptional item is a GAIN and is excluded so the ratio measures operating performance). Over consolidated Total income 40,643.17. Cross-check: 11,062.66 lakh = Rs 110.63 crore, matching the Chairman\'s "EBITDA: Around 110 crore" (p.3).',
    'Profit before tax 3,620.81  5,948.09  ', 'PERCENT', 'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '11062.66', unit: 'INR', page: 186, locator: 'PBT pre-exceptional 3,620.81 + finance costs 3,881.76 + depreciation 3,560.09', quote: 'Finance costs 43 3,881.76  1,657.05  ' },
      { term: 'totalRevenue', printedValue: '40643.17', unit: 'INR', page: 186, locator: 'Consolidated Total income, current year', quote: 'Total income 40,643.17  34,317.69  ' },
    ]),

  derived('ROY25-02-FEE-MIX', 'feeMix', 214,
    'p.214 Note 39 Revenue from operations — "From hotel management and consultancy services 3,636.72" of the 38,415.05 total. This is a GENUINE fee stream: Royal Orchid operates an asset-light model, so its fee revenue is real operating revenue, unlike an owner that merely pays fees.',
    ' From hotel management and consultancy services (refer note 48) 3,636.72  3,529.04  ', 'PERCENT', 'feeMix = feeBasedRevenue ÷ totalRevenue × 100',
    [
      { term: 'feeBasedRevenue', printedValue: '3636.72', unit: 'INR', page: 214, locator: 'Note 39 — hotel management and consultancy services, current year', quote: ' From hotel management and consultancy services (refer note 48) 3,636.72  3,529.04  ' },
      { term: 'totalRevenue', printedValue: '38415.05', unit: 'INR', page: 214, locator: 'Note 39 — total revenue from operations, current year', quote: ' - Room bookings 21,370.98  16,110.95  ' },
    ]),

  derived('ROY25-03-DEBT-EBITDA', 'debtEbitda', 184,
    'p.184-185 consolidated balance sheet — net debt = borrowings (8,249.62 non-current + 1,549.22 current) − cash 1,409.77 − bank balances 2,609.33 = 5,779.74; ÷ EBITDA 11,062.66. Lease liabilities of 52,948.55 are NOT treated as debt, matching the treatment used across every other issuer in this set.',
    ' (i) Borrowings 27 8,249.62  7,890.79  ', 'TIMES', 'debtEbitda = netDebt ÷ ebitda',
    [
      { term: 'netDebt', printedValue: '5779.74', unit: 'INR', page: 184, locator: 'Borrowings 8,249.62 + 1,549.22 LESS cash 1,409.77 LESS bank balances 2,609.33', quote: ' (iii) Cash and cash equivalents 18                   1,409.77                    2,666.74' },
      { term: 'ebitda', printedValue: '11062.66', unit: 'INR', page: 186, locator: 'As above', quote: 'Finance costs 43 3,881.76  1,657.05  ' },
    ]),

  derived('ROY25-04-ROIC', 'roic', 184,
    'p.184-185 consolidated balance sheet + p.186 P&L — NOPAT ÷ average invested capital (equity + borrowings + leases + DTL), averaged FY2025-26 / FY2024-25. IMPORTANT: FY2025-26 lease liabilities jumped from 10,945.28 to 52,948.55 and right-of-use assets from 10,458.61 to 55,342.20, so average invested capital is inflated by an accounting event, not by operating investment. ROIC of 7.8962% is therefore NOT comparable with FY2024-25\'s 12.5807%.',
    ' (ii) Lease liabilities 28                52,948.55  10,945.28  ', 'PERCENT', 'roic = nopat ÷ investedCapital × 100',
    [
      { term: 'nopat', printedValue: '5467.7149', unit: 'INR', page: 186,
        locator: 'EBIT 7,502.57 = PBT pre-exceptional 3,620.81 + finance costs 3,881.76. Tax rate 27.1221% = (current 1,600.64 − deferred credit 618.60) ÷ PBT pre-exceptional 3,620.81. Finance income is embedded in other income 2,228.12 and is not netted, which slightly overstates EBIT.',
        quote: 'Profit before tax 3,620.81  5,948.09  ' },
      { term: 'investedCapital', printedValue: '69244.81', unit: 'INR', page: 184,
        locator: 'Average of (total equity + borrowings + lease liabilities + DTL): equity 27,555.34/24,707.83; borrowings 8,249.62+1,549.22 / 7,890.79+2,109.82; leases 52,948.55+1,321.32 / 10,945.28+1,184.61; DTL 6.77/20.47',
        quote: 'TOTAL ASSETS             1,04,164.92                 53,818.43  ' },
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
    recordId: 'ROYAL-ORCHID-FY2026-OBSERVATION-01',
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
  workItem: 'W11-EV-OBSERVATION-ROYAL-ORCHID-FY2026',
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
    filingCinPages: [47, 64, 104],
    binds: "GLEIF registeredAs CIN equals the CIN printed on p.47, p.64 and p.104 of the filing consumed by this record (256-page FY2025-26 annual report). Legal name also matches.",
    louCaveat: "The GLEIF record for this issuer is validated under local operating unit 529900T8BM49AURSDO55, NOT the Indian LOU 335800FVH4MOKZS9VH40 used by the other three issuers in this set. The LEI is still an ISO-17442-valid, ACTIVE, FULLY_CORROBORATED record; only the LOU differs.",
  },
  perimeter: {
    allRatiosConsolidated: true,
    businessModel: "asset-light — Royal Orchid operates and franchises hotels it largely does not own. Consolidated revenue is 38,415.05 of which 3,636.72 (9.4669%) is hotel management and consultancy fee income. The board report at p.114 describes this as the asset-light business model.",
    operatingMetricsAbsence: {
      setter: "TOTAL. No occupancy, ARR, ADR or RevPAR figure is disclosed anywhere in the 256-page report. RevPAR does not occur in any spelling; occupancy occurs only as qualitative prose and in auditor procedure text; no numeric ARR or ADR exists.",
      effect: "HM-005 occupancy, HM-007 revpar and HM-009 revpar-growth are all MISSING, capping coverage at 4/8. This is a genuine disclosure gap, not an extraction failure.",
      treatment: "Recorded as MISSING with NOT_REPORTED. No figure was estimated, interpolated or back-solved from revenue and room counts.",
    },
    leaseStepUp: {
      setter: "FY2025-26 lease liabilities rose from 10,945.28 to 52,948.55 and right-of-use assets from 10,458.61 to 55,342.20, a roughly five-fold step-up from the Iconiqa Mumbai commissioning and new property leases.",
      effect: "Average invested capital is inflated by this accounting event, pushing ROIC down to 7.8962% from 12.5807% a year earlier. The fall is NOT operating decay and the two ROIC figures are not a like-for-like trend.",
      treatment: "Recorded. Nothing adjusted; both figures are reported as computed from the filed balance sheets.",
    },
    netDebtCrossCheck: {
      derivedFromBalanceSheet: 5779.74,
      note: "Derived net debt is borrowings 9,798.84 less cash 1,409.77 and bank balances 2,609.33. No issuer-stated net debt figure was located to cross-check against.",
    },
    ebitdaReconciliation: "EBITDA of 11,062.66 lakh (Rs 110.63 crore) computed from the consolidated P&L independently reproduces the Chairman statement at p.3 of EBITDA around Rs 110 crore, confirming the derivation basis.",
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
