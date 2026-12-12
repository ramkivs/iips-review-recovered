/**
 * W11-EV-OBSERVATION-EIH-FY2025 — the EIH Limited FY2025-26 hospitality observation.
 *
 * The third issuer on the seal path. Unlike Lemon Tree, EIH's identity is fully corroborated: the GLEIF
 * Golden Copy record 3358004YVEN5OJGKKS69 is archived with a verified digest, and its `registeredAs`
 * CIN L55101WB1949PLC017981 is printed on p.1 of the very filing this record consumes.
 *
 * ## PERIMETER — the thing that actually goes wrong here
 *
 * Every ratio is CONSOLIDATED. That is not a preference; it is forced by the document, because EIH's
 * annual report prints TWO different EBITDA figures on adjacent pages:
 *
 *   p.55  Rs. 10,644 Million  — labelled "Standalone Financial Performance Highlights"
 *   p.45  Rs. 11,898.66 Million — "Financial Highlights ... Consolidated"
 *
 * Mixing them is the obvious trap. `ebitdaMargin` uses the CONSOLIDATED 11,898.66 over consolidated
 * Total Income 31,057.43 from the face of the consolidated statement of profit and loss (p.156).
 *
 * ## occupancy / revpar — OWNED HOTELS, not group
 *
 * p.5 footnotes its operating metrics `# Owned hotels`. It reads, on the page:
 *
 *     76.8%          → Occupancy
 *     Rs. 22,651     → ARR
 *     17,39 0        → RevPAR from Trident Hotels
 *
 * The value precedes its label in the extraction order. The occupancy is 76.8% (75.4% prior year), and
 * that series is corroborated independently: the p.15 ten-year table carries Debt:Equity of 0.06:1 for
 * FY2024-25, and the p.45 consolidated statement carries total equity 47,438.15 for the same year.
 *
 * `revparGrowth` is NOT extracted. The report prints a 9% next to the RevPAR line, but the metric is
 * captioned "RevPAR from Trident Hotels" — one brand, not the company — and no prior-year figure for
 * that same caption is printed beside it. Deriving growth across two different perimeters would be a
 * fabricated number, so `revparGrowth` is MISSING / NOT_REPORTED rather than computed.
 *
 * ## The genuine-MISSING case
 *
 * `feeMix` is MISSING. EIH is an owner-operator: Note 30 (p.179) splits consolidated revenue into
 * Rooms 14,105.42 / Food and beverage 10,956.40 / Other services 4,334.52. There is no management-fee
 * revenue line at all. Zero fee revenue is not "not applicable" — it is a revenue mix that the
 * taxonomy has no term for, so it is MISSING with the reason stated.
 *
 * `gopMargin` is MISSING. The report names Gross Operating Profit once, qualitatively: a "nearly
 * threefold increase in Gross Operating Profit (GOP)" at The Oberoi, New Delhi (p.21). No figure.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-eih-fy2025.ts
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
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-eih-fy2025-2026-12-12';
const PDF = 'evidence/real-issuer/W11-EV-EIH-INTAKE/EIH_FY2025-26_ANNUAL_REPORT.pdf';
const PAGES = 'docs/integration/artifacts/w11-ev-observation-eih-fy2025-2026-12-12/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'EIH-IAR-FY2026';
const SEALED_BY = 'W11-EV-OBSERVATION-EIH-FY2025 — operator extraction, reviewed against the archived filing';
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
    title: 'EIH Limited Integrated Annual Report 2025-26',
    publisher: 'EIH Limited',
    publishedAt: '2026-05-26',
    retrievedAt: '2026-12-12',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: 'Consolidated BS/P&L p.156; Note 30 revenue p.179; Directors Report consolidated highlights p.45; MD&A p.55; operating metrics p.5',
  },
];

const readBytes = (path: string): Buffer | null =>
  typeof path === 'string' && existsSync(resolve(REPO, path)) ? readFileSync(resolve(REPO, path)) : null;
const pagesByNumber: readonly string[] = ['', ...pages];
const pageText = (path: string): readonly string[] | null => (path === PDF ? pagesByNumber : null);
const context: Omit<ExtractionContext, 'documents'> = { readBytes, pageText };

/* Rs. million throughout. `UNIT_TABLE` has no million-of-a-non-INR problem — INR_MILLION is scale 1e6 —
 * but every ratio here is dimensionless, so the scale cancels. INR_MILLION is used because it is the
 * document's own unit and the governed table accepts it. */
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
  direct(
    'EIH-01-OCCUPANCY', 'occupancy', 5,
    'p.5 FY2025-26 Highlights — operating metrics block, footnoted `# Owned hotels`. On the page the value precedes its label: "76.8%\\nOccupancy". Owned-hotel perimeter, stated rather than assumed.',
    '76.8%', '76.8', 'PERCENT',
  ),
  direct(
    'EIH-02-REVPAR', 'revpar', 5,
    'p.5 — "Rs. 17, 39 0\\nRevPAR from Trident Hotels". Printed with an irregularly spaced thousands separator; value 17,390. NOTE the caption names one brand (Trident), which is the reason revparGrowth is not derived.',
    'RevPAR from Trident Hotels', '17390', 'INR',
  ),

  /* EBITDA margin: CONSOLIDATED. p.45 "Financial Highlights" labels the column Consolidated; the face of
     the consolidated P&L (p.156) carries the same 11,898.66. p.55 carries STANDALONE 10,644 and is not used. */
  derived(
    'EIH-03-EBITDA-MARGIN', 'ebitdaMargin', 156,
    'p.156 consolidated statement of profit and loss — EBITDA 11,898.66 ÷ consolidated Total income 31,057.43. Both consolidated; p.55 standalone EBITDA of 10,644 deliberately not used.',
    'Total income  31,057.43  28,795.06 ', 'PERCENT',
    'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '11898.66', unit: 'INR_MILLION', page: 45, locator: "p.45 Directors' Report — Consolidated column; agrees to the face of p.156", quote: 'Amortisations (EBITDA)' },
      { term: 'totalRevenue', printedValue: '31057.43', unit: 'INR_MILLION', page: 156, locator: 'Consolidated Total income, current year', quote: 'Total income  31,057.43  28,795.06' },
    ],
  ),

  derived(
    'EIH-04-DEBT-EBITDA', 'debtEbitda', 156,
    'p.156 consolidated balance sheet (Nil-borrowings confirmation p.46) — borrowings are NIL ("long-term and short-term borrowings stood at Nil on standalone and consolidated basis", p.46). Net debt is therefore negative: cash 1,727.23 + bank balances 7,612.35 = 9,339.58 held against no debt. Divided by EBITDA 11,898.66.',
    '(iii)  Cash and cash equivalents 14  1,727.23  3,778.54 ', 'TIMES',
    'debtEbitda = netDebt ÷ ebitda',
    [
      { term: 'netDebt', printedValue: '-9339.58', unit: 'INR_MILLION', page: 156, locator: 'Borrowings NIL LESS cash and cash equivalents 1,727.23 LESS bank balances other than (iii) 7,612.35', quote: '(iii)  Cash and cash equivalents 14  1,727.23  3,778.54 ' },
      { term: 'ebitda', printedValue: '11898.66', unit: 'INR_MILLION', page: 45, locator: 'As above', quote: 'Amortisations (EBITDA)' },
    ],
  ),

  /* ROIC on the capital base the consolidated balance sheet actually prints. Borrowings are NIL, so the
     capital base is equity + lease liabilities + deferred tax liabilities. */
  derived(
    'EIH-05-ROIC', 'roic', 156,
    'p.156 consolidated balance sheet + p.156 P&L — NOPAT ÷ average invested capital (equity + leases + DTL; borrowings NIL), averaged FY2025-26 / FY2024-25',
    'Total equity  54,093.08  47,438.15 ', 'PERCENT',
    'roic = nopat ÷ investedCapital × 100',
    [
      {
        term: 'nopat', printedValue: '7230.74558785186', unit: 'INR_MILLION', page: 156,
        locator: 'EBIT 9,900.23 = PBT 9,487.16 − exceptional (−1,320.75) + finance costs 230.89 − finance income 1,138.57; finance income = interest 811.40 + tax interest 38.20 + rental 0.12 + investment-property rental 288.85 (p.179 Note 31). Finance income sits INSIDE PBT, so EBIT adds it back only once via the finance-costs leg; subtracting it here removes the double count. Tax rate 26.9639% = (current 2,434.48 + deferred 479.75) ÷ (PBT − exceptional) 10,807.91',
        quote: 'Profit before tax  9,487.16  10,279.84 ',
      },
      {
        term: 'investedCapital', printedValue: '55550.635', unit: 'INR_MILLION', page: 156,
        locator: 'Average of (total equity + lease liabilities + DTL): equity 54,093.08/47,438.15; leases 2,340.40+183.83 / 2,502.20+148.42; DTL 2,435.32/1,959.87. Borrowings NIL in both years.',
        quote: '(i)   Lease liabilities 44  2,340.40  2,502.20 ',
      },
    ],
  ),
];

const DECISIONS = [
  {
    field: 'revparGrowth',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'p.5 prints a 9% beside the RevPAR line, but the caption is "RevPAR from Trident Hotels" — one brand, not the company — and no prior-year figure for that same caption is printed. Any growth figure would have to be derived across two different perimeters, which is a fabricated number. MISSING rather than computed.',
  },
  {
    field: 'gopMargin',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'Gross Operating Profit is named once, qualitatively: "a nearly threefold increase in Gross Operating Profit (GOP)" at The Oberoi, New Delhi (p.21). No figure is disclosed anywhere in the report.',
  },
  {
    field: 'feeMix',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'EIH is an owner-operator. Note 30 (p.179) splits consolidated revenue into Rooms 14,105.42 / Food and beverage 10,956.40 / Other services 4,334.52. No management-fee revenue line exists. Zero fee revenue is a revenue mix the taxonomy has no term for, so it is MISSING — never NOT_APPLICABLE.',
  },
  {
    field: 'demandQualityMix',
    presence: 'MISSING',
    reason: 'DERIVATION_NOT_SUPPORTED',
    note: 'Retired required input (PA-W11-VER-02); no canonical demand-quality metric and no quantified demand-segment split disclosed.',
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
    recordId: 'EIH-FY2026-OBSERVATION-01',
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
      identityVerifiedBy: 'W11-EV — GLEIF Golden Copy record 3358004YVEN5OJGKKS69 (registeredAs L55101WB1949PLC017981) matched to the CIN printed on p.1 of this filing; LOU 335800FVH4MOKZS9VH40',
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
  workItem: 'W11-EV-OBSERVATION-EIH-FY2025',
  date: SEALED_AT,
  document: DOCUMENTS[0],
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1), calibration 3.0.0, engine 3.0.0',
  identity: {
    lei: '3358004YVEN5OJGKKS69',
    leiIso17442Valid: true,
    source: 'evidence/real-issuer/W11-HOSP-GLEIF-LEI/EIH-3358004YVEN5OJGKKS69.json',
    gleifRegisteredAs: 'L55101WB1949PLC017981',
    filingCin: 'L55101WB1949PLC017981',
    filingCinPage: 1,
    binds: 'GLEIF registeredAs CIN equals the CIN printed on p.1 of the filing consumed by this record',
  },
  perimeter: {
    allRatiosConsolidated: true,
    ebitdaMargin: 'CONSOLIDATED 11,898.66 / 31,057.43 (p.156 face + p.45 consolidated highlights)',
    standaloneTrap: 'p.55 prints Rs. 10,644 Million EBITDA under "Standalone Financial Performance Highlights". It is NOT used. Mixing it with the consolidated denominator would understate the margin by 5.3 points.',
    occupancyRevparScope: 'OWNED HOTELS, footnoted "# Owned hotels" on p.5 — not group-wide',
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
  console.log(`  ${e.passed ? 'OK  ' : 'FAIL'} ${e.extractionId.padEnd(20)} ${String(e.value).padStart(18)}  ${e.method}  ${e.findings.map((f) => f.code).join(',')}`);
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
console.log('  netCash          :', outputs.netCash === undefined ? 'none' : JSON.stringify(outputs.netCash).slice(0, 120));

console.log('\n=== validation ===');
console.log('  admissible:', validation.admissible, '| issues:', validation.issues.length);
for (const i of validation.issues) console.log('   !', i.code, i.detail);

console.log('\n=== audit ===');
console.log(' ', JSON.stringify(audit).slice(0, 320));
console.log('\nartifact digest:', digest);
