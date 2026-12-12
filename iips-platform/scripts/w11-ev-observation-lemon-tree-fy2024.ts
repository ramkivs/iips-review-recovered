/**
 * W11-EV-OBSERVATION-LEMON-TREE-FY2024 — Lemon Tree Hotels FY2024-25.
 *
 * Second Lemon Tree year. The document is the FY2024-25 annual report, which for LTHL is filed as
 * `LEMONTREE_03092025192920_Notice_Annual_Report.pdf`. Its CIN is **L74899DL1992PLC049022** — Delhi —
 * NOT the Haryana CIN L74899HR1992PLC140546 printed in the FY2025-26 report and asserted by GLEIF.
 * The company moved its registered office between the two filings. See `identity` in the artifact.
 *
 * ## Same issuer, different perimeter — the trap
 *
 * LTHL's p46 highlights panel reports, under "FY25 KEY HIGHLIGHTS":
 *     J6,381 Average Room Rate | 71.7% Occupancy² | J4,573 RevPAR
 * with footnote ² = "For 41 owned/leased hotels".
 *
 * The prose at p106 then gives the year-on-year movement on the SAME series:
 *     "Occupancy increased by 178 bps from 69.9% in FY24 to 71.7% in FY25"
 *
 * So FY25 owned/leased occupancy is 71.7% and RevPAR 4,573 — and FY24 was 69.9%, not 70% exactly.
 * The p59 chart's rounded "70" bar and this 69.9% disagree in the last digit; the PROSE is used
 * because it is explicit and dated, and 4,573 / 71.7% reproduce each other (6,381 x 71.7% = 4,575).
 *
 * ## Ratios, all consolidated
 *
 *   ebitdaMargin = 63,645.69 / 1,28,841.16 = 49.3986%   (MD&A p107 prints 49.4%)
 *   feeMix       =   6,026.38 / 1,28,607.77 =  4.6859%   (Note 25, p189)
 *   roic         = 10.8581%, debtEbitda = 2.629232 (cash = other bank balances 2,525.00 only)
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-lemon-tree-fy2024.ts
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
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2024-2026-12-12';
const PDF = 'evidence/real-issuer/W11-EV-LEMON_TREE-INTAKE/LEMONTREE_03092025192920_Notice_Annual_Report.pdf';
const PAGES = 'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2024-2026-12-12/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'LTHL-IAR-FY2025';
const SEALED_BY = 'W11-EV-OBSERVATION-LEMON-TREE-FY2024 — operator extraction, reviewed against the archived filing';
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
    title: 'Lemon Tree Hotels Limited Integrated Annual Report 2024-25',
    publisher: 'Lemon Tree Hotels Limited',
    publishedAt: '2025-09-03',
    retrievedAt: '2026-12-12',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: 'Consolidated BS p.162; consolidated P&L p.108; Note 25 revenue p.189; MD&A p.106-107; FY25 highlights p.46',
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
  direct('LTHL24-01-OCCUPANCY', 'occupancy', 46,
    'p.46 FY25 key highlights — "71.7% Occupancy²" where footnote ² = "For 41 owned/leased hotels". Corroborated by the prose at p.106: "Occupancy increased by 178 bps from 69.9% in FY24 to 71.7% in FY25".',
    '71.7%', '71.7', 'PERCENT'),
  direct('LTHL24-02-REVPAR', 'revpar', 46,
    'p.46 FY25 key highlights — "J4,573 RevPAR" (J is this document\'s rendering of the rupee sign). Reproduces as 6,381 x 71.7% = 4,575.',
    'J4,573', '4573', 'INR'),

  /* revparGrowth DERIVED from the two printed RevPAR values on the same owned/leased series. */
  derived('LTHL24-03-REVPAR-GROWTH', 'revparGrowth', 59,
    'p.59 Key Operational Metrics chart — owned/leased RevPAR 4,573 (FY25) vs 4,103 (FY24). The prose at p.106 gives the occupancy move on the same series.',
    'RevPAR – Owned/Leased Hotels (in L)Average Room Rate – Owned/Leased Hotels ', 'PERCENT', 'revparGrowth = (revpar ÷ priorRevpar − 1) × 100',
    [
      { term: 'revpar', printedValue: '4573', unit: 'INR', page: 46, locator: 'p.46 FY25 highlights, owned/leased', quote: 'J4,573' },
      { term: 'priorRevpar', printedValue: '4103', unit: 'INR', page: 59, locator: 'p.59 Key Operational Metrics chart; FY24 value on the RevPAR – Owned/Leased Hotels series', quote: '4,099 4,103' },
    ]),

  derived('LTHL24-04-EBITDA-MARGIN', 'ebitdaMargin', 108,
    'p.108 Board\'s Report — consolidated EBITDA 63,645.69 ÷ consolidated Total Income 1,28,841.16. The MD&A at p.107 prints the resulting 49.4% margin, corroborating the basis.',
    '1,28,841.16', 'PERCENT', 'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '63645.69', unit: 'INR', page: 108, locator: 'Consolidated EBITDA, Board\'s Report', quote: 'Profit before finance cost, finance income, depreciation and amortization and tax (EBITDA) 19,853.33 20,171.40 63,645.69 52,888.10' },
      { term: 'totalRevenue', printedValue: '128841.16', unit: 'INR', page: 108, locator: 'Consolidated Total Income, current year', quote: 'Total Income 38,549.45 36,878.60 1,28,841.16 1,07,676.20' },
    ]),

  derived('LTHL24-05-FEE-MIX', 'feeMix', 189,
    'p.189 Note 25 Revenue from Operations — "Management fee 6,026.38" ÷ "Revenue from operations 1,28,607.77". CONSOLIDATED, sharing scope with ebitdaMargin above.',
    'Management fee', 'PERCENT', 'feeMix = feeBasedRevenue ÷ totalRevenue × 100',
    [
      { term: 'feeBasedRevenue', printedValue: '6026.38', unit: 'INR', page: 189, locator: 'Note 25 — Management fee, consolidated, current year', quote: 'Management fee 6,026.38 5,007.51' },
      { term: 'totalRevenue', printedValue: '128607.77', unit: 'INR', page: 189, locator: 'Note 25 — Revenue from operations, consolidated, current year', quote: 'Revenue from operations 1,28,607.77 1,07,112.29' },
    ]),

  derived('LTHL24-06-DEBT-EBITDA', 'debtEbitda', 162,
    'p.162 consolidated balance sheet — net debt = borrowings (1,49,344.88 non-current + 20,519.39 current) − other bank balances 2,525.00; ÷ EBITDA 63,645.69. Cash and cash equivalents of 5,542.32 are NOT netted: the derivation nets only balances the issuer classifies as "other bank balances", matching the treatment used for the FY2025-26 record.',
    '(i) Borrowings 1,49,344.88 1,67,666.64', 'TIMES', 'debtEbitda = netDebt ÷ ebitda',
    [
      { term: 'netDebt', printedValue: '167339.27', unit: 'INR', page: 162, locator: 'Borrowings 1,49,344.88 + 20,519.39 LESS other bank balances 2,525.00', quote: '(iii) Other bank balances 14 (i) 2,525.00 2,010.00' },
      { term: 'ebitda', printedValue: '63645.69', unit: 'INR', page: 108, locator: 'As above', quote: 'Profit before finance cost, finance income, depreciation and amortization and tax (EBITDA) 19,853.33 20,171.40 63,645.69 52,888.10' },
    ]),

  derived('LTHL24-07-ROIC', 'roic', 162,
    'p.162 consolidated balance sheet + p.108 P&L — NOPAT ÷ average invested capital (equity + borrowings + leases + DTL), averaged FY2024-25 / FY2023-24',
    'Total Equity 1,78,960.14 1,54,642.82', 'PERCENT', 'roic = nopat ÷ investedCapital × 100',
    [
      { term: 'nopat', printedValue: '42519.993', unit: 'INR', page: 108,
        locator: 'EBIT 51,802.52 = PBT 29,622.64 + finance costs 21,123.29 − finance income (−1,056.59). Tax rate 17.9191% = (current 3,632.78 + deferred 1,675.32) ÷ PBT 29,622.64',
        quote: 'Net Profit before tax and share of associate 14,219.21 13,577.18 29,649.34 21,513.19' },
      { term: 'investedCapital', printedValue: '391598.55', unit: 'INR', page: 162,
        locator: 'Average of (total equity + borrowings + lease liabilities + DTL): equity 1,78,960.14/1,54,642.82; borrowings 1,49,344.88+20,519.39 / 1,67,666.64+21,245.03; leases 44,305.38+595.33 / 44,234.43+438.38; DTL 716.84/527.84',
        quote: '(ii) Lease liability 20 44,305.38 44,234.43' },
    ]),
];

const DECISIONS = [
  {
    field: 'gopMargin', presence: 'MISSING', reason: 'NOT_REPORTED',
    note: 'LTHL publishes Net EBITDA, EBITDAR and hotel-level EBITDAR; no gross operating profit figure is disclosed.',
  },
  {
    field: 'demandQualityMix', presence: 'MISSING', reason: 'DERIVATION_NOT_SUPPORTED',
    note: 'Retired required input (PA-W11-VER-02); no canonical demand-quality metric and no quantified demand-segment split.',
  },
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
    recordId: 'LEMON-TREE-FY2025-OBSERVATION-02',
    issuer: {
      lei: '335800QFBWIUBBCRJN72',
      issuerId: 'IN-LEMON-TREE-HOTELS-LIMITED',
      legalName: 'Lemon Tree Hotels Limited',
      sector: 'Hospitality',
      subSegment: 'owned-leased-managed-franchised',
      businessModel: 'managed',
      reportingCurrency: 'INR',
      identitySourceRef: { kind: 'FILING', ref: DOC_ID },
      identityVerifiedAt: '2026-12-12',
      identityVerifiedBy: 'W11-EV — GLEIF Golden Copy record 335800QFBWIUBBCRJN72 (registeredAs L74899HR1992PLC140546). This filing prints CIN L74899DL1992PLC049022 (Delhi) instead; the CIN change is documented in the artifact, NOT silently reconciled.',
    },
    period: {
      fiscalYear: 'FY2025', periodStart: '2024-04-01', periodEnd: '2025-03-31',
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
  workItem: 'W11-EV-OBSERVATION-LEMON-TREE-FY2024',
  date: SEALED_AT,
  document: DOCUMENTS[0],
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1), calibration 3.0.0, engine 3.0.0',
  identity: {
    lei: '335800QFBWIUBBCRJN72',
    leiIso17442Valid: true,
    source: 'evidence/real-issuer/W11-HOSP-GLEIF-LEI/LEMON_TREE-335800QFBWIUBBCRJN72.json',
    gleifRegisteredAs: 'L74899HR1992PLC140546',
    filingCin: 'L74899DL1992PLC049022',
    filingCinPage: 2,
    cinMismatch: true,
    cinMismatchExplanation: 'The GLEIF record asserts Haryana CIN L74899HR1992PLC140546. This FY2024-25 filing prints Delhi CIN L74899DL1992PLC049022 at p.2 ("CIN: L74899DL1992PLC049022 Regd. Office: Asset No. 6, Aerocity Hospitality District, New Delhi-110037"), and the same DL CIN recurs on 14 pages. The FY2025-26 filing prints the HR CIN throughout with a Gurugram, Haryana registered office. The company therefore changed its registered office (and consequently its CIN) between the two filings. The LEI is applied on the basis that it is the same legal entity at a different registered office — evidenced by unchanged legal name and by the FY2025-26 filing carrying over the identical FY2024-25 comparatives — but this is an INFERENCE, not a cryptographic binding, and is recorded as such rather than asserted as verified.',
    whatWouldResolveIt: 'A GLEIF record revision history or an MCA filing showing the CIN transition from L74899DL1992PLC049022 to L74899HR1992PLC140546.',
  },
  perimeter: {
    allRatiosConsolidated: true,
    operatingMetricsScope: 'OWNED/LEASED hotels (41 properties), footnote ² of the p.46 highlights panel — not group-wide',
    occupancyRevparBasis: 'p.46 prints 71.7% and 4,573 with footnote ² (owned/leased). Prose at p.106 states the movement explicitly: "Occupancy increased by 178 bps from 69.9% in FY24 to 71.7% in FY25". RevPAR reproduces: 6,381 x 71.7% = 4,575.',
    priorYearNote: 'The p59 Key Operational Metrics chart shows FY24 occupancy as a rounded "70" while the p106 prose says 69.9%. The prose is used where explicit; the 0.1pp difference is a rounding artefact, not a contradiction.',
    feeMixSource: 'Note 25 (p.189) consolidated "Management fee 6,026.38". This is the fee line proper, narrower than the FY2025-26 record\'s "Management and other related fee 9,853.92" which folds in other operating revenue. The two records are therefore NOT strictly comparable on feeMix, and that difference is stated rather than smoothed.',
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
for (const e of extractionChecks) console.log(`  ${e.passed ? 'OK  ' : 'FAIL'} ${e.extractionId.padEnd(24)} ${String(e.value).padStart(18)}  ${e.method}  ${e.findings.map((f) => f.code).join(',')}`);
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
