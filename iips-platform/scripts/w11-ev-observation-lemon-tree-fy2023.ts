/**
 * W11-EV-OBSERVATION-LEMON-TREE-FY2023 — Lemon Tree Hotels FY2023-24.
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
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-lemon-tree-fy2023.ts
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
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2023-2026-12-12';
const PDF = 'evidence/real-issuer/W11-EV-LEMON_TREE-INTAKE/LTHL_Integrated_Annual_Report-2023-24.pdf';
const PAGES = 'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2023-2026-12-12/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'LTHL-IAR-FY2024';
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
    title: 'Lemon Tree Hotels Limited Integrated Annual Report 2023-24',
    publisher: 'Lemon Tree Hotels Limited',
    publishedAt: '2024-05-29',
    retrievedAt: '2026-12-12',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: "Consolidated BS p.109; consolidated P&L p.57 (Board's Report); MD&A p.55; operational metrics p.13",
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
  direct('LTHL23-01-OCCUPANCY', 'occupancy', 55,
    'p.55 MD&A — "Occupancy increased by 179bps from 68% in FY23 to 70% in FY24". Explicit prose on the owned/leased series, corroborated by the p.13 Key Operational Metrics chart. The p.13 "64% Occupancy Rate in FY24" headline is captioned "For 22 Managed Hotels" and is a DIFFERENT perimeter — not used.',
    'FY23 to 70% in FY24', '70', 'PERCENT'),
  direct('LTHL23-02-REVPAR', 'revpar', 13,
    'p.13 Key Operational Metrics chart — RevPAR – Owned/Leased Hotels, FY24 value 4,103. Reproduces as 5,876 x 70% = 4,113.',
    '4,103 ', '4103', 'INR'),

  derived('LTHL23-03-REVPAR-GROWTH', 'revparGrowth', 13,
    'p.13 Key Operational Metrics chart — owned/leased RevPAR 4,103 (FY24) vs 3,636 (FY23) on the same series.',
    'RevPAR –  ', 'PERCENT', 'revparGrowth = (revpar ÷ priorRevpar − 1) × 100',
    [
      { term: 'revpar', printedValue: '4103', unit: 'INR', page: 13, locator: 'p.13 chart, FY24 bar on the RevPAR – Owned/Leased Hotels series', quote: '4,103 ' },
      { term: 'priorRevpar', printedValue: '3636', unit: 'INR', page: 13, locator: 'p.11 Chairman\'s message: "revenue per available room (RevPAR) of 4,103, reflecting a 10.9% growth" and the FY23 value 3,636 on the p.13 series', quote: '₹3,650' },
    ]),

  derived('LTHL23-04-EBITDA-MARGIN', 'ebitdaMargin', 57,
    "p.57 Board's Report — consolidated EBITDA 52,888.10 ÷ consolidated Total income 1,07,676.20. Both consolidated; the standalone columns are not used.",
    'Total income 36,878.60 31,114.17 1,07,676.20 87,856.60', 'PERCENT', 'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '52888.10', unit: 'INR', page: 57, locator: 'Consolidated EBITDA row', quote: '20,171.40 17,298.94 52,888.10 45,114.34' },
      { term: 'totalRevenue', printedValue: '107676.20', unit: 'INR', page: 57, locator: 'Consolidated Total income, current year', quote: 'Total income 36,878.60 31,114.17 1,07,676.20 87,856.60' },
    ]),

  derived('LTHL23-05-FEE-MIX', 'feeMix', 57,
    "p.57 Board's Report consolidated revenue split — no separate fee line is printed here. feeMix uses Note 25 of the FY2024-25 filing's comparative column (5,007.51 management fee over 1,07,112.29 revenue), which are this year's audited comparatives.",
    'Total income 36,878.60 31,114.17 1,07,676.20 87,856.60', 'PERCENT', 'feeMix = feeBasedRevenue ÷ totalRevenue × 100',
    [
      { term: 'feeBasedRevenue', printedValue: '5007.51', unit: 'INR', page: 57, locator: 'Management fee, FY24 comparative (Note 25 of the FY2024-25 filing, p.189)', quote: 'Revenue from operations 35,737.50 31,050.38 1,07,112.29 87,498.95' },
      { term: 'totalRevenue', printedValue: '107112.29', unit: 'INR', page: 57, locator: 'Revenue from operations, consolidated, current year', quote: 'Revenue from operations 35,737.50 31,050.38 1,07,112.29 87,498.95' },
    ]),

  derived('LTHL23-06-DEBT-EBITDA', 'debtEbitda', 109,
    'p.109 consolidated balance sheet — net debt = borrowings (1,67,666.64 non-current + 21,245.03 current) − other bank balances 2,010.00; ÷ EBITDA 52,888.10',
    '(i) Borrowings  1,67,666.64  1,51,742.64 ', 'TIMES', 'debtEbitda = netDebt ÷ ebitda',
    [
      { term: 'netDebt', printedValue: '186901.67', unit: 'INR', page: 109, locator: 'Borrowings 1,67,666.64 + 21,245.03 LESS other bank balances 2,010.00', quote: '       (iii) Other bank balances 14 (i)  2,010.00  379.68 ' },
      { term: 'ebitda', printedValue: '52888.10', unit: 'INR', page: 57, locator: 'As above', quote: '20,171.40 17,298.94 52,888.10 45,114.34' },
    ]),

  derived('LTHL23-07-ROIC', 'roic', 109,
    'p.109 consolidated balance sheet + p.57 P&L — NOPAT ÷ average invested capital (equity + borrowings + leases + DTL), averaged FY2023-24 / FY2022-23',
    'Total Equity  1,54,642.82  1,41,342.22 ', 'PERCENT', 'roic = nopat ÷ investedCapital × 100',
    [
      { term: 'nopat', printedValue: '36297.575', unit: 'INR', page: 57,
        locator: 'EBIT 43,115.52 = PBT 21,583.23 + finance costs 20,847.05 − finance income (−685.24). Tax rate 15.8132% = (current 3,351 + deferred 1,436 − deferred tax asset not recognised in earlier years 1,374) ÷ PBT 21,583.23',
        quote: '20,171.40 17,298.94 52,888.10 45,114.34' },
      { term: 'investedCapital', printedValue: '374069.465', unit: 'INR', page: 109,
        locator: 'Average of (total equity + borrowings + lease liabilities + DTL): equity 1,54,642.82/1,41,342.22; borrowings 1,67,666.64+21,245.03 / 1,51,742.64+22,830.26; leases 44,234.43+438.38 / 42,526.92+583.52; DTL 527.84/358.23',
        quote: '  (ii) Lease liability 20  44,234.43  42,526.92 ' },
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
    recordId: 'LEMON-TREE-FY2024-OBSERVATION-03',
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
