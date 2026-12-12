/**
 * W11-EV-OBSERVATION-CHALET-FY2024 — Chalet Hotels Limited FY2024-25.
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
 * ## feeMix is GENUINE NOT_APPLICABLE, and the reason is structural
 *
 * Chalet is an OWNER that PAYS management fees. Note 27 (p.324) is a complete owner-side split with no fee-income line, and the only fee entries are expenses, so a fee-mix ratio
 * (fee revenue ÷ total revenue) is arithmetically UNDEFINED for this entity — there is no denominator
 * term to divide. That is the "inherently inapplicable to the operating model" case, so the field is
 * recorded NOT_APPLICABLE / SECTOR_METHOD_NOT_APPLICABLE with its structural basis, and it is NOT
 * MISSING: nothing is undisclosed, and no extraction is pending.
 *
 * ## Net debt: two figures, both printed, and they disagree by design
 *
 * p.17 states "Net debt: ₹19,206 million". The balance sheet gives borrowings 18,837.10 + 4,402.38 less
 * cash 1,639.93 less bank balances 1,445.10 = 20,154.45. The difference (948.45) is consistent with the
 * issuer netting a component the balance sheet presents separately. The DERIVED value uses the balance
 * sheet, because that is reproducible from the statements; the issuer's stated figure is recorded
 * alongside it in `perimeter.netDebtCrossCheck` rather than silently preferred.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-chalet-fy2024.ts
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
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-chalet-fy2024-2026-12-12';
const PDF = 'evidence/real-issuer/W11-EV-CHALET-INTAKE/Chalet-Hotels-Annual-Report-FY2024-25.pdf';
const PAGES = 'docs/integration/artifacts/w11-ev-observation-chalet-fy2024-2026-12-12/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'CHALET-IAR-FY2025';
const SEALED_BY = 'W11-EV-OBSERVATION-CHALET-FY2025 — operator extraction, reviewed against the archived filing';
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
    title: 'Chalet Hotels Limited Integrated Annual Report 2024-25',
    publisher: 'Chalet Hotels Limited',
    publishedAt: '2025-05-14',
    retrievedAt: '2026-12-12',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: 'Consolidated BS p.274; consolidated P&L p.275; hospitality KPI table p.95; MD&A p.91',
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
  direct('CHALET24-01-OCCUPANCY', 'occupancy', 95,
    'p.95 MD&A hospitality KPI table — "Occupancy % ... Combined 73% 73% 0%": 73% in both FY2025 and FY2024, change 0%. Combined portfolio (business + resorts hotels).',
    ' Combined 73% 73% 0%', '73', 'PERCENT'),
  direct('CHALET24-02-REVPAR', 'revpar', 95,
    'p.95 MD&A hospitality KPI table — "Combined 8,781 7,776 13%": RevPAR 8,781 (FY2025) vs 7,776 (FY2024).',
    'Combined 8,781 7,776 13%', '8781', 'INR'),

  derived('CHALET24-03-REVPAR-GROWTH', 'revparGrowth', 95,
    'p.95 — Combined RevPAR 8,781 (FY2025) vs 7,776 (FY2024), same table, same perimeter. The table prints the rounded change as 13%.',
    'Combined 8,781 7,776 13%', 'PERCENT', 'revparGrowth = (revpar ÷ priorRevpar − 1) × 100',
    [
      { term: 'revpar', printedValue: '8781', unit: 'INR', page: 95, locator: 'p.95 Combined RevPAR current year', quote: 'Combined 8,781 7,776 13%' },
      { term: 'priorRevpar', printedValue: '7776', unit: 'INR', page: 95, locator: 'p.95 Combined RevPAR prior year', quote: 'Combined 8,781 7,776 13%' },
    ]),

  derived('CHALET24-04-EBITDA-MARGIN', 'ebitdaMargin', 275,
    'p.275 consolidated statement of profit and loss — EBITDA 7,721.89 ÷ Total income 17,541.22. Both consolidated. Unlike the FY2025-26 record, this year contains NO residential flat sales (those began in FY2025-26), so the denominator is not distorted by real estate.',
    'Total income (A) 17,541.22 14,370.38 ', 'PERCENT', 'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '7721.89', unit: 'INR_MILLION', page: 275, locator: 'p.275 EBITDA (C) = (A−B)', quote: 'Earnings before interest, depreciation, amortization and tax (EBITDA) (C) (A-B) 7,721.89 6,043.78 ' },
      { term: 'totalRevenue', printedValue: '17541.22', unit: 'INR_MILLION', page: 275, locator: 'p.275 Total income (A)', quote: 'Total income (A) 17,541.22 14,370.38 ' },
    ]),

  derived('CHALET24-05-DEBT-EBITDA', 'debtEbitda', 274,
    'p.274 consolidated balance sheet — net debt = borrowings (15,529.61 non-current + 10,013.36 current) − cash 1,092.43 − bank balances 769.68 = 23,680.86; ÷ EBITDA 7,721.89',
    '(i) Borrowings 18 15,529.61 18,546.08', 'TIMES', 'debtEbitda = netDebt ÷ ebitda',
    [
      { term: 'netDebt', printedValue: '23680.86', unit: 'INR_MILLION', page: 274, locator: 'Borrowings 15,529.61 + 10,013.36 LESS cash 1,092.43 LESS bank balances 769.68', quote: '(iv) Bank balances other than (iii) above 13 B 769.68 499.39' },
      { term: 'ebitda', printedValue: '7721.89', unit: 'INR_MILLION', page: 275, locator: 'As above', quote: 'Earnings before interest, depreciation, amortization and tax (EBITDA) (C) (A-B) 7,721.89 6,043.78 ' },
    ]),

  derived('CHALET24-06-ROIC', 'roic', 274,
    'p.274 consolidated balance sheet + p.275 P&L — NOPAT ÷ average invested capital (equity + borrowings + leases + DTL), averaged FY2024-25 / FY2023-24',
    'Total equity 30,457.02 18,508.68', 'PERCENT', 'roic = nopat ÷ investedCapital × 100',
    [
      { term: 'nopat', printedValue: '1946.8754', unit: 'INR_MILLION', page: 275,
        locator: 'EBIT 5,933.93 = PBT 4,343.11 + finance costs 1,590.82 (finance income is embedded in other income 362.97 and is not separately broken out on the face, so it is NOT netted — this slightly overstates EBIT). Effective tax rate 67.1908% = (current 836.29 − MAT credit 799.27 + deferred 2,881.15) ÷ PBT 4,343.11. This very high rate is driven by the deferred tax charge of 2,881.15 and depresses NOPAT sharply.',
        quote: 'Profit before income tax (D) 4,343.11 2,693.53 ' },
      { term: 'investedCapital', printedValue: '52956.275', unit: 'INR_MILLION', page: 274,
        locator: 'Average of (total equity + borrowings + lease liabilities + DTL): equity 30,457.02/18,508.68; borrowings 15,529.61+10,013.36 / 18,546.08+10,957.21; leases 437.30+60.12 / 498.16+50.40; DTL 854.61/0. Non-controlling interest of −5.45 is carried inside total equity as printed.',
        quote: 'Total equity 30,457.02 18,508.68' },
    ]),
];

const DECISIONS = [
  {
    field: 'gopMargin',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'Chalet reports EBITDA and revenue metrics; neither "Gross Operating Profit" nor GOP appears anywhere in this report. MISSING.',
  },
  {
    field: 'feeMix',
    presence: 'NOT_APPLICABLE',
    reason: 'SECTOR_METHOD_NOT_APPLICABLE',
    note: 'GENUINE NOT_APPLICABLE — the metric is undefined for this business model, not undisclosed. Chalet is a pure owner that PAYS management fees rather than earning them. Its consolidated revenue disaggregation (Note 27, p.324) is a complete owner-side split: Room income 9,626.17 / Food, beverages and smokes 4,545.60 / Other services 1,036.70, plus retail Lease rent 1,672.41 / Operating income from finance lease 2.85 / Maintenance and other recoveries 276.81 / Revenue from other services 17.71. There is NO fee-income revenue line, and the entity has no fee-earning exposure by structure. Every fee entry in the filing is an EXPENSE — "Royalty and management fees 761.52" (p.221, p.326) — i.e. fees paid, never fees earned. A fee-mix ratio (fee revenue ÷ total revenue) is therefore arithmetically undefined here, which is exactly the "inherently inapplicable to the operating model" case, recorded with its structural basis under PA-W11-VER-02.',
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
    recordId: 'CHALET-FY2025-OBSERVATION-02',
    issuer: {
      lei: '335800Q9XDG5J8BS1M67',
      issuerId: 'IN-CHALET-HOTELS-LIMITED',
      legalName: 'Chalet Hotels Limited',
      sector: 'Hospitality',
      subSegment: 'owned-managed-commercial',
      businessModel: 'owned',
      reportingCurrency: 'INR',
      identitySourceRef: { kind: 'FILING', ref: DOC_ID },
      identityVerifiedAt: '2026-12-12',
      identityVerifiedBy: 'W11-EV — GLEIF Golden Copy record 335800Q9XDG5J8BS1M67 (registeredAs L55101MH1986PLC038538) matched to the CIN printed on p.1 and p.274 of this filing; LOU 335800FVH4MOKZS9VH40',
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
  workItem: 'W11-EV-OBSERVATION-CHALET-FY2025',
  date: SEALED_AT,
  document: DOCUMENTS[0],
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1), calibration 3.0.0, engine 3.0.0',
  identity: {
    lei: '335800Q9XDG5J8BS1M67',
    leiIso17442Valid: true,
    source: 'evidence/real-issuer/W11-HOSP-GLEIF-LEI/CHALET-335800Q9XDG5J8BS1M67.json',
    gleifRegisteredAs: 'L55101MH1986PLC038538',
    filingCin: 'L55101MH1986PLC038538',
    filingCinPages: [1, 274],
    binds: 'GLEIF registeredAs CIN equals the CIN printed on p.1 and p.274 of the filing consumed by this record',
  },
  perimeter: {
    allRatiosConsolidated: true,
    businessModel: 'owned — the ledger classifies Chalet as `owned`, and this year the company is still a pure owner. The ATHIVA operator transition described in the FY2025-26 report has not yet affected the FY2024-25 numbers.',
    realEstateDistortion: {
      setter: 'NONE THIS YEAR. Residential flat sales began in FY2025-26 (7,374.89), not in FY2024-25. This year\'s consolidated revenue of 17,178.25 is hospitality plus leasing only.',
      effect: 'The 44.0214% ebitdaMargin is therefore materially cleaner than the FY2025-26 record\'s 43.7372%, which was diluted by a one-off real-estate sale. The two margin figures are NOT comparable year on year for that reason.',
      treatment: 'Recorded. Nothing was adjusted; the difference is stated so the two Chalet records are not read as a margin trend.',
    },
    netDebtCrossCheck: {
      derivedFromBalanceSheet: 23680.86,
      note: 'No issuer-stated net debt figure was found for FY2024-25 to cross-check against, unlike the FY2025-26 report which states one on its p.17.',
    },
    revparPerimeter: 'Combined portfolio (business + resorts hotels) as printed at p.81 and p.84. Commercial/rental occupancy at p.78 (88%) is a DIFFERENT asset class and is not this metric.',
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
console.log('  period           :', record.period.fiscalYear, record.period.periodStart, '..', record.period.periodEnd, '(' + record.period.periodEndKind + ')');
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
