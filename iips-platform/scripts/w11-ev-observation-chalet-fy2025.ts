/**
 * W11-EV-OBSERVATION-CHALET-FY2025 — the Chalet Hotels Limited FY2025-26 hospitality observation.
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
 * Chalet is an OWNER that PAYS management fees. Note 29 (p.203) is a complete owner-side split with no fee-income line, and the only fee entries are expenses, so a fee-mix ratio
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
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-chalet-fy2025.ts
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
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-chalet-fy2025-2026-12-12';
const PDF = 'evidence/real-issuer/W11-EV-CHALET-INTAKE/ChaletHotelsLimitedAnnualReportFY2026.pdf';
const PAGES = 'docs/integration/artifacts/w11-ev-observation-chalet-fy2025-2026-12-12/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'CHALET-IAR-FY2026';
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
    title: 'Chalet Hotels Limited Integrated Annual Report 2025-26',
    publisher: 'Chalet Hotels Limited',
    publishedAt: '2026-05-14',
    retrievedAt: '2026-12-12',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: 'Consolidated BS p.254; consolidated P&L p.255; Note 27 revenue p.303; KPI table p.81 and p.84; value-creation p.17',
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
  direct(
    'CHALET-01-OCCUPANCY', 'occupancy', 81,
    'p.81 MD&A hospitality KPI table — "Occupancy (%) ... Combined Portfolio 67.2%", corroborated at p.84 ("Combined 67.2%" / prior 72.6% / change −5.4%) and at p.44 ("Occupancy 67%"). Combined portfolio = business + resorts hotels.',
    'Occupancy', '67.2', 'PERCENT',
  ),
  direct(
    'CHALET-02-REVPAR', 'revpar', 81,
    'p.81 MD&A hospitality KPI table — "RevPAR (₹) ... Combined Portfolio 9,226", corroborated at p.84 ("Combined 9,226") and p.17 ("RevPAR: ₹9,226").',
    'RevPAR', '9226', 'INR',
  ),

  /* revparGrowth: DERIVED from the two printed RevPAR values on the same table and the same perimeter.
     Unlike EIH — where the caption named a single brand — p.81 prints Combined Portfolio 9,226 (FY2025-26)
     and 8,778 (FY2024-25) on one line, so the growth is a genuine like-for-like derivation. */
  derived(
    'CHALET-03-REVPAR-GROWTH', 'revparGrowth', 81,
    'p.81 — Combined Portfolio RevPAR 9,226 (FY2025-26) vs 8,778 (FY2024-25), same table, same perimeter. p.84 independently prints the change as 5%.',
    'RevPAR', 'PERCENT',
    'revparGrowth = (revpar ÷ priorRevpar − 1) × 100',
    [
      { term: 'revpar', printedValue: '9226', unit: 'INR', page: 84, locator: 'p.84 Combined RevPAR current year', quote: 'Combined 9,226 8,778 5%' },
      { term: 'priorRevpar', printedValue: '8778', unit: 'INR', page: 84, locator: 'p.84 Combined RevPAR prior year', quote: 'Combined 9,226 8,778 5%' },
    ],
  ),

  derived(
    'CHALET-04-EBITDA-MARGIN', 'ebitdaMargin', 255,
    'p.255 consolidated statement of profit and loss — EBITDA before exceptional items 12,300.76 ÷ Total income 28,124.25. Both consolidated. NOTE the denominator contains 7,374.89 of residential flat sales that are not hotel operations (see perimeter.realEstateDistortion).',
    'Earnings before interest, depreciation, amortisation and tax (EBITDA) ', 'PERCENT',
    'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '12300.76', unit: 'INR_MILLION', page: 255, locator: 'p.255 EBITDA before exceptional items (C) = (A−B)', quote: 'before exceptional items (C) (A-B) 12,300.76 7,721.89' },
      { term: 'totalRevenue', printedValue: '28124.25', unit: 'INR_MILLION', page: 255, locator: 'p.255 Total income (A)', quote: 'Total income (A) 28,124.25 17,541.22' },
    ],
  ),

  derived(
    'CHALET-05-DEBT-EBITDA', 'debtEbitda', 254,
    'p.254 consolidated balance sheet — net debt = borrowings (18,837.10 non-current + 4,402.38 current) − cash 1,639.93 − bank balances 1,445.10 = 20,154.45; ÷ EBITDA 12,300.76. The issuer states "Net debt: ₹19,206 million" on p.17; the 948.45 difference is recorded, not reconciled away.',
    'Total equity 36,971.56 30,457.02', 'TIMES',
    'debtEbitda = netDebt ÷ ebitda',
    [
      { term: 'netDebt', printedValue: '20154.45', unit: 'INR_MILLION', page: 254, locator: 'Borrowings 18,837.10 + 4,402.38 LESS cash 1,639.93 LESS bank balances other than (iii) 1,445.10', quote: '(i) Borrowings 18 18,837.10 15,529.61' },
      { term: 'ebitda', printedValue: '12300.76', unit: 'INR_MILLION', page: 255, locator: 'As above', quote: 'before exceptional items (C) (A-B) 12,300.76 7,721.89' },
    ],
  ),

  derived(
    'CHALET-06-ROIC', 'roic', 254,
    'p.254 consolidated balance sheet + p.255 P&L — NOPAT ÷ average invested capital (equity + borrowings + leases + DTL), averaged FY2025-26 / FY2024-25',
    '(i) Borrowings 18 18,837.10 15,529.61', 'PERCENT',
    'roic = nopat ÷ investedCapital × 100',
    [
      {
        term: 'nopat', printedValue: '6643.281511', unit: 'INR_MILLION', page: 255,
        locator: 'EBIT 10,001.24 = PBT 8,186.53 − exceptional (−10.21) + finance costs 1,804.50. Finance income is not separately stated on the face of the consolidated P&L and is not netted, which slightly overstates EBIT; no allocation was invented to avoid it. Tax rate 33.5754% = (current 1,484.73 + deferred 1,267.36) ÷ (PBT − exceptional) 8,196.74',
        quote: 'Profit before income tax (F) (D+E) 8,186.53 4,343.11',
      },
      {
        term: 'investedCapital', printedValue: '60099.48', unit: 'INR_MILLION', page: 254,
        locator: 'Average of (total equity + borrowings + lease liabilities + DTL): equity 36,971.56/30,457.02; borrowings 18,837.10+4,402.38 / 15,529.61+10,013.36; leases 372.14+65.16 / 437.30+60.12; DTL 2,198.60/854.61. Non-controlling interest of −6.37 is carried inside total equity as printed.',
        quote: 'Total equity 36,971.56 30,457.02',
      },
    ],
  ),
];

const DECISIONS = [
  {
    field: 'gopMargin',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'Chalet reports EBITDA and revenue metrics; the string "Gross Operating Profit" and the acronym GOP appear nowhere in the 346-page report (0 hits). MISSING.',
  },
  {
    field: 'feeMix',
    presence: 'NOT_APPLICABLE',
    reason: 'SECTOR_METHOD_NOT_APPLICABLE',
    note: 'GENUINE NOT_APPLICABLE — the metric is undefined for this business model, not undisclosed. Chalet is a pure owner that PAYS management fees rather than earning them. Note 29 (p.203) prints a complete owner-side revenue split: Room income 9,880.10 / Food, beverages and smokes 4,324.74 / Other services 1,055.79, plus retail Lease rent 2,545.49 / Operating income from finance lease 57.34 / Maintenance and other recoveries 418.82 / Revenue from other services 36.51. There is NO fee-income revenue line and no fee-earning exposure by structure. The only fee-like entry is an expense or a related-party recovery (80.85 million, p.225), never an operating fee stream; the ATHIVA launch (p.16) is explicitly about REDUCING third-party management fees. A fee-mix ratio is therefore arithmetically undefined here, recorded with its structural basis under PA-W11-VER-02.',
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
    recordId: 'CHALET-FY2026-OBSERVATION-01',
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
      identityVerifiedBy: 'W11-EV — GLEIF Golden Copy record 335800Q9XDG5J8BS1M67 (registeredAs L55101MH1986PLC038538) matched to the CIN printed on p.64 and p.254 of this filing; LOU 335800FVH4MOKZS9VH40',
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
    filingCinPages: [64, 254],
    binds: 'GLEIF registeredAs CIN equals the CIN printed on p.64 and p.254 of the filing consumed by this record',
  },
  perimeter: {
    allRatiosConsolidated: true,
    businessModel: 'owned — "transitioning from a pure ownership model to an owner-operator framework" (p.16). The ledger classifies Chalet as `owned`; the document agrees it is an owner in transition.',
    realEstateDistortion: {
      setter: 'Note 27 (p.303) — "Sale of residential flats 7,374.89" for FY2025-26 against NIL in FY2024-25, inside Revenue from operations.',
      effect: 'Total income grew 60.3% (17,541.22 → 28,124.25) while room income grew only 8.4% (9,626.17 → 11,038.82). ebitdaMargin of 43.7372% is therefore NOT an operating margin: roughly a quarter of the denominator is a one-off real-estate sale that will not recur.',
      treatment: 'Recorded, not removed. The registered derivation is defined on total revenue, so that is what is used; the distortion is disclosed so no reader mistakes the ratio for hotel-operating profitability.',
    },
    netDebtCrossCheck: {
      issuerStated: 19206,
      issuerStatedPage: 17,
      derivedFromBalanceSheet: 20154.45,
      difference: 948.45,
      note: 'The derived figure is used because it reproduces from p.254. The issuer figure is retained here rather than reconciled by assertion — the 948.45 gap is consistent with a netting component the balance sheet presents separately, but that was NOT verified.',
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
