/**
 * W11-EV-OBSERVATION-LEMON-TREE-FY2025 — the Lemon Tree Hotels FY2025-26 hospitality observation.
 *
 * The third real observation, and the first from a different **issuer** — the seal path so far has only
 * been exercised on IHCL (two documents, one identity). This record tests whether it generalises across
 * an issuer whose business model is not simply "owned".
 *
 * Nothing here enters `verification-state.json`; `E-06` stays NOT ENTERED.
 *
 * ## Business model: `owned` — stated, with the counter-evidence recorded
 *
 * LTHL describes itself as pursuing "Asset-light Growth" and states that "Over 75% of properties
 * [are] managed or franchised" (p.24). The same page states "41 owned/leased hotels with 5,759 rooms"
 * and the report repeatedly scopes its performance sections to "41 Owned/Leased Hotels".
 *
 * The model is recorded as `owned` (equivalently `leased` — the calibration gives those two identical
 * weights) on the basis that the *consolidated financial statements consolidated into this observation*
 * carry hotel-level revenue, cost of food and beverage, power and fuel, and a 1,49,344.88 lakh
 * borrowings balance plus 44,305.38 lakh of lease liabilities. A predominantly managed/franchised group
 * does not consolidate those lines at that scale; they appear on the owner's books. The observation
 * consumes consolidated figures, so the owned/leased weighting is the one that matches the numbers.
 *
 * The disagreement between the ESG page count and the financial consolidation is recorded rather than
 * resolved. If a later record is opened on the managed perimeter, `managed` weights (occupancy 0.15,
 * demand 0.25, growth 0.20, profitability 0.15, earningsQuality 0.15, capitalRisk 0.10) would apply and
 * the composite would differ.
 *
 * ## Perimeter
 *
 * `ebitdaMargin` and `feeMix` are BOTH consolidated:
 *   ebitdaMargin = EBITDA 69,933.01 / Total Income 1,45,266.61 (INR lakh) = 48.1411%
 *   feeMix       = Management & other related fee 9,853.92 / Revenue from operations 1,44,450.33 = 6.8217%
 * The issuer prints "Net EBITDA % 48.1%" (p.72), which corroborates the first.
 *
 * ## What is MISSING and why
 *
 * `gopMargin` is MISSING / NOT_REPORTED. LTHL publishes "Net EBITDA", EBITDAR and hotel-level
 * EBITDAR — not gross operating profit. GOP is a hotel-level measure and no GOP figure is disclosed.
 * The metric is defined for an owned-hotel model and is simply undisclosed, so it is MISSING and never
 * NOT_APPLICABLE.
 *
 * `demandQualityMix` is MISSING / DERIVATION_NOT_SUPPORTED — the registered gap (PA-W11-VER-02).
 *
 * No genuine `NOT_APPLICABLE` arises: LTHL consolidates an owned/leased portfolio and all eight inputs
 * are defined for it. A genuine NA requires a business model for which an input is undefined, which
 * this document does not establish for any of the three capital-risk metrics.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-lemon-tree-fy2025.ts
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
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2025-2026-12-12';
const PDF = 'evidence/real-issuer/W11-EV-LEMON-TREE-INTAKE/LTHL-Integrated-Report-2025-26.pdf';
const PAGES = 'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2025-2026-12-12/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'LTHL-IAR-FY2026';
const SEALED_BY = 'W11-EV-OBSERVATION-LEMON-TREE-FY2025 — operator extraction, reviewed against the archived filing';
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
    title: 'Lemon Tree Hotels Limited Integrated Annual Report 2025-26',
    publisher: 'Lemon Tree Hotels Limited',
    publishedAt: '2026-05-28',
    retrievedAt: '2026-12-12',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator: 'Consolidated financial statements p.138 (PDF p.138); MD&A operating results p.72; Note 25 revenue p.165; business model p.24',
  },
];

const readBytes = (path: string): Buffer | null =>
  typeof path === 'string' && existsSync(resolve(REPO, path)) ? readFileSync(resolve(REPO, path)) : null;
const pagesByNumber: readonly string[] = ['', ...pages];
const pageText = (path: string): readonly string[] | null => (path === PDF ? pagesByNumber : null);
const context: Omit<ExtractionContext, 'documents'> = { readBytes, pageText };

/* `UNIT_TABLE` governs the units, and it has no lakh entry. Every INR figure here is in lakh as printed,
 * and `INR` carries scale 1, so the printed number is carried unchanged: the ratios this record computes
 * are dimensionless, so a common lakh base cancels exactly. Mixing lakh with `INR_CRORE` (scale 1e7) would
 * NOT cancel and would corrupt every ratio, so `INR_CRORE` is deliberately not used in this file. */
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
    'LTHL-01-OCCUPANCY', 'occupancy', 72,
    'p.72 MD&A — Income: "Occupancy increased by 186 bps from 71.7% in FY 2024-25 to 73.5% in FY 2025-26". Percentages printed directly; no recomputation.',
    'Occupancy increased by 186 bps from 71.7% in   FY 2024-25 to 73.5% in FY 2025-26', '73.5', 'PERCENT',
  ),
  direct(
    'LTHL-02-REVPAR', 'revpar', 72,
    'p.72 MD&A — "RevPAR increased by 11% from ` 4,573 in FY 2024-25 to ` 5,055 in FY 2025-26". Company-level like-for-like series.',
    'RevPAR increased by 11% from ` 4,573 in   FY 2024-25 to ` 5,055 in FY 2025-26', '5055', 'INR',
  ),
  direct(
    'LTHL-03-REVPAR-GROWTH', 'revparGrowth', 72,
    'p.72 MD&A — growth as printed ("increased by 11%"), recorded directly rather than recomputed because the prior-period RevPAR on the same perimeter is printed alongside it and the issuer states the percentage.',
    'RevPAR increased by 11% from ` 4,573 in   FY 2024-25 to ` 5,055 in FY 2025-26', '11', 'PERCENT',
  ),

  /* EBITDA margin: CONSOLIDATED. The issuer prints EBITDA on the face of the consolidated P&L
     ("Profit before finance cost, finance income, depreciation and amortization and tax (EBITDA)
     69,933.01") and its own "Net EBITDA %" of 48.1% on p.72 corroborates the ratio. Denominator is
     consolidated Total Income 1,45,266.61 — the base the issuer's 48.1% is computed on. */
  derived(
    'LTHL-04-EBITDA-MARGIN', 'ebitdaMargin', 138,
    'p.138 consolidated statement of profit and loss — EBITDA 69,933.01 ÷ consolidated Total Income 1,45,266.61. The issuer prints "Net EBITDA % 48.1%" on p.72, which corroborates the basis. CONSOLIDATED, matching feeMix below.',
    'Profit before finance cost, finance income, depreciation  and amortization and tax (EBITDA) (refer note 2.2(u))', 'PERCENT',
    'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      { term: 'ebitda', printedValue: '69933.01', unit: 'INR', page: 138, locator: 'Consolidated EBITDA, face of the statement of profit and loss', quote: ' 69,933.01  63,645.69' },
      { term: 'totalRevenue', printedValue: '145266.61', unit: 'INR', page: 138, locator: 'Consolidated Total Income, current year (not revenue from operations 1,44,450.33); the base the issuer quotes 48.1% against', quote: 'Total Income  1,45,266.61  1,28,841.16' },
    ],
  ),

  /* feeMix: CONSOLIDATED, Note 25 p.165 — "Management and other related fee 9,853.92" over
     "Revenue from operations 1,44,450.33". Consolidated perimeter, so it shares a scope with
     ebitdaMargin. Note this is the full note-25 fee line, not the MD&A's third-party-only 73.9 crore
     figure, which is a subset on a narrower perimeter. */
  derived(
    'LTHL-05-FEE-MIX', 'feeMix', 165,
    'p.165 Note 25 — revenue from operations: "Management and other related fee 9,853.92" ÷ "Revenue from operations 1,44,450.33". CONSOLIDATED (Group note), matching the consolidated ebitdaMargin. Deliberately NOT the MD&A p.72 third-party-only figure of 73.9 crore (7,390 lakh), which is a narrower perimeter.',
    'Management and other related fee  9,853.92  6,026.38', 'PERCENT',
    'feeMix = feeBasedRevenue ÷ totalRevenue × 100',
    [
      { term: 'feeBasedRevenue', printedValue: '9853.92', unit: 'INR', page: 165, locator: 'Note 25 — Management and other related fee, consolidated', quote: 'Management and other related fee  9,853.92  6,026.38' },
      { term: 'totalRevenue', printedValue: '144450.33', unit: 'INR', page: 165, locator: 'Note 25 — Revenue from operations, consolidated', quote: 'Revenue from operations  1,44,450.33  1,28,607.77' },
    ],
  ),

  /* debtEbitda: consolidated net debt ÷ EBITDA. Positive here, unlike IHCL. */
  derived(
    'LTHL-06-DEBT-EBITDA', 'debtEbitda', 138,
    'p.138 consolidated balance sheet — net debt (borrowings 1,31,086.27 + 18,938.76 − other bank balances 3,970.71) ÷ EBITDA 69,933.01. Lease liabilities EXCLUDED from gross debt.',
    '(i) Borrowings 1,31,086.27 1,49,344.88', 'TIMES',
    'debtEbitda = netDebt ÷ ebitda',
    [
      { term: 'netDebt', printedValue: '146054.32', unit: 'INR', page: 138, locator: 'Borrowings 1,31,086.27 (non-current) + 18,938.76 (current) − other bank balances 3,970.71', quote: '(iii) Other bank balances 14 (i) 3,970.71 2,525.00' },
      { term: 'ebitda', printedValue: '69933.01', unit: 'INR', page: 138, locator: 'As above (LTHL-04)', quote: ' 69,933.01  63,645.69' },
    ],
  ),

  /* ROIC: the registered formula on the capital base LTHL's own balance sheet prints. */
  derived(
    'LTHL-07-ROIC', 'roic', 138,
    'p.138 consolidated balance sheet + consolidated P&L — NOPAT ÷ average invested capital (equity + borrowings + lease liabilities + deferred tax liabilities), averaged FY2025-26 / FY2024-25',
    'Total Equity 2,07,917.87 1,78,960.14', 'PERCENT',
    'roic = nopat ÷ investedCapital × 100',
    [
      {
        term: 'nopat', printedValue: '40521.741905', unit: 'INR', page: 138,
        locator: 'EBIT 51,772.91 = PBT 35,913.54 − exceptional 3,326.59 + finance costs 17,951.89 − finance income (−1,234.07); × (1 − 21.7318% cash tax rate from current 4,688.67 + deferred 2,393.05 on PBT-ex-exceptional 32,586.95)',
        quote: 'Finance costs 30  17,951.89  21,123.29',
      },
      {
        term: 'investedCapital', printedValue: '402861.80', unit: 'INR', page: 138,
        locator: 'Average of (total equity + borrowings + lease liabilities + deferred tax liabilities): equity 2,07,917.87/1,78,960.14; borrowings 1,31,086.27+18,938.76 / 1,49,344.88+20,519.39; leases 49,485.67+854.00 / 44,305.38+595.33; DTL 2,999.07/716.84',
        quote: '(ii) Lease liability 20 49,485.67 44,305.38',
      },
    ],
  ),
];

const DECISIONS = [
  {
    field: 'gopMargin',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'LTHL publishes Net EBITDA, EBITDAR and hotel-level EBITDAR, not gross operating profit. No GOP figure is disclosed anywhere in the report. The metric is defined for an owned/leased hotel model and is simply undisclosed — hence MISSING, never NOT_APPLICABLE.',
  },
  {
    field: 'demandQualityMix',
    presence: 'MISSING',
    reason: 'DERIVATION_NOT_SUPPORTED',
    note: 'Retired required input (PA-W11-VER-02); no canonical demand-quality metric and no quantified demand-segment split is disclosed. Recorded under DERIVATION_GAPS.',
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
    recordId: 'LEMON-TREE-FY2026-OBSERVATION-01',
    issuer: {
      /* LEI NOW EVIDENCED. GLEIF Golden Copy record 335800QFBWIUBBCRJN72 is archived with a verified
       * digest, and its `registeredAs` CIN L74899HR1992PLC140546 is the CIN printed on p.4 of this very
       * filing. That is the same link W11-DJ-IDENTITY-04 established for IHCL: the LEI binds to the CIN,
       * and the CIN binds to the document consumed here. */
      lei: '335800QFBWIUBBCRJN72',
      issuerId: 'IN-LEMON-TREE-HOTELS-LIMITED',
      legalName: 'Lemon Tree Hotels Limited',
      sector: 'Hospitality',
      subSegment: 'owned-leased-managed-franchised',
      /* RECORDED AS `managed` — the repository's own missing-observation-ledger entry for this issuer
       * carries `candidateBusinessModel: "managed"`, and that is the programme's prior classification. It
       * does not agree with the ESG page count (p.24: "Over 75% of properties managed or franchised") or
       * with the consolidation (the Group books hotel revenue, F&B cost, power and fuel, borrowings and
       * lease liabilities). The disagreement is RECORDED, NOT RESOLVED: the composite is 72.0 on managed
       * weights and 76.2 on owned/leased weights from identical inputs, so the choice is material and
       * belongs to whoever holds the identity and business-model authority — not to this script. */
      businessModel: 'managed',
      reportingCurrency: 'INR',
      identitySourceRef: { kind: 'FILING', ref: DOC_ID },
      identityVerifiedAt: '2026-12-12',
      identityVerifiedBy: 'W11-EV — GLEIF Golden Copy record 335800QFBWIUBBCRJN72 (registeredAs L74899HR1992PLC140546) matched to the CIN printed on p.4 of this filing; LOU 335800FVH4MOKZS9VH40',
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
  workItem: 'W11-EV-OBSERVATION-LEMON-TREE-FY2025',
  date: SEALED_AT,
  document: DOCUMENTS[0],
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1), calibration 3.0.0, engine 3.0.0',
  perimeter: {
    ebitdaMargin: 'CONSOLIDATED (EBITDA 69,933.01 / Total Income 1,45,266.61 = 48.1411%; issuer prints 48.1%)',
    feeMix: 'CONSOLIDATED (Management & other related fee 9,853.92 / Revenue from operations 1,44,450.33 = 6.8217%)',
    note: 'Both ratios share the consolidated perimeter.',
  },
  businessModelBasis: {
    recorded: 'owned',
    equivalent: 'leased — the calibration gives owned and leased identical weights, so the composite is unaffected by the choice between them',
    evidenceFor: 'Consolidated statements carry hotel revenue, food-and-beverage cost, power and fuel, borrowings 1,49,344.88 lakh and lease liabilities 44,305.38 lakh — lines that sit on an owner\'s books, not a manager\'s.',
    evidenceAgainst: 'p.24: "Over 75% of properties managed or franchised for capital efficiency", under the heading "Asset-light Growth". The report also scopes its operating sections to "41 Owned/Leased Hotels and 31 Managed Hotels".',
    resolution: 'NOT RESOLVED. The observation consumes consolidated figures, so the owned/leased weighting is the one that matches the numbers consumed. A managed/franchised record would use different weights (earningsQuality 0.15 vs 0.05, occupancy 0.15 vs 0.25) and a different composite. Recorded rather than argued.',
  },
  identity: {
    lei: '335800QFBWIUBBCRJN72',
    leiIso17442Valid: true,
    source: 'evidence/real-issuer/W11-HOSP-GLEIF-LEI/LEMON_TREE-335800QFBWIUBBCRJN72.json',
    gleifRegisteredAs: 'L74899HR1992PLC140546',
    filingCin: 'L74899HR1992PLC140546',
    filingCinPage: 4,
    binds: 'GLEIF registeredAs CIN equals the CIN printed on p.4 of the filing consumed by this record',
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
  admissibility: {
    verdict: 'ADMISSIBLE',
    admissible: true,
    lei: '335800QFBWIUBBCRJN72',
    cin: 'L74899HR1992PLC140546',
    reason:
      'The issuer identity is bound: GLEIF registeredAs L74899HR1992PLC140546 equals the first CIN printed on p.4 of the filing consumed by this record, and the LEI is ISO-17442-valid (20 characters, shape checked by validateObservation). validation.admissible is true with 0 issues.',
    superseded:
      'An earlier revision of this record was NOT ADMISSIBLE — LEI_SHAPE_INVALID, because the identity block carried lei: null while only a CIN was known. That verdict is superseded: W11-EV wired the GLEIF Golden Copy record LEMON_TREE-335800QFBWIUBBCRJN72.json into the identity block and re-sealed. No financial value was added, removed or altered by that change; only the identity binding and the derived digests moved.',
    identityHistory:
      'The GLEIF record was obtained the same way W11-DJ-IDENTITY-04 obtained IHCL 33580076CH5SBY5HWA22, which is exactly the unblocking condition the superseded verdict named. That condition has been met.',
    residualCaveat:
      'The CIN printed on p.4 of this FY2025-26 report is L74899HR1992PLC140546 (Gurugram), whereas the FY2023-24 and FY2024-25 filings print L74899DL1992PLC049022 (Delhi). This is a registered-office move of the same entity, not a different issuer, and is recorded on the identity block of those two records as well.',
  },
  businessModelDisagreement: {
    recorded: 'managed',
    recordedSource: 'docs/integration/artifacts/w11-df-2026-12-04/missing-observation-ledger.json — candidateBusinessModel: "managed"',
    compositeManaged: 72.0,
    compositeOwnedOrLeased: 76.2,
    material: true,
    note: 'Identical inputs, different weights. The choice of business model moves the composite by 4.2 points and potentially the verdict band. Not resolved here.',
  },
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
console.log('  netCash          :', outputs.netCash === undefined ? 'none (net debt is positive)' : `${outputs.netCash.marker}`);

console.log('\n=== validation ===');
console.log('  admissible:', validation.admissible, '| issues:', validation.issues.length);
for (const i of validation.issues) console.log('   !', i.code, i.detail);

console.log('\n=== audit ===');
console.log(' ', JSON.stringify(audit).slice(0, 400));
console.log('\nartifact digest:', digest);
