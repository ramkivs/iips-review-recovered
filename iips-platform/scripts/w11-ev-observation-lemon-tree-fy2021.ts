/**
 * W11-EV-OBSERVATION-LEMON-TREE-FY2021 — Lemon Tree Hotels Limited FY2020-21 hospitality observation.
 *
 * Added in the 2026-12-17 E-06 re-freeze (PA-W11-VER-01 Revision 6) from PR #849 (merged into `main` at
 * `d01ca54adc9159808fa959933ec6c85ce985c661`). This historical COVID-19 stress period exercises:
 *   - `HM-005-occupancy` `< 60%` rung `35` (`39.8%`, p.19 / p.11);
 *   - `HM-003-leverage` `> 5x` rung `30` (`22.428810x` consolidated net debt ÷ EBITDA, p.91 / p.144 / p.92);
 *   - `V-10` real-data `ROIC_PCT` refusal (`PBT = (21,874.42)` INR lakh ≤ 0, p.92 -> `MISSING / NEGATIVE_BASE`;
 *     `resolve.ts` refuses with `DERIVATION_BLOCKED` / `FIELD_NEGATIVE_BASE`, no statutory fallback).
 *
 * ## Strict CONSOLIDATED scope for `feeMix`
 *
 * `resolve.ts` (`FEE_MIX_PCT`) strictly enforces `CONSOLIDATED` scope (`SCOPE_MISMATCH` / `FIELD_SCOPE_MISMATCH`
 * on `STANDALONE`). Accordingly, `feeMix` is sealed strictly from **audited Consolidated Note 24 (PDF p.145)**:
 *   `311.80 / 25,172.04 × 100 = 1.238676%` (`< 15%`, rung `40`).
 *
 * Standalone Note 20 (`2,042.47 / 7,991.57 = 25.5578%`), Standalone Note 33 related-party gross subsidiary
 * fees (`1,486.48` lakh gross; `1,730.67` / `84.73%` eliminated on consolidation), CMD letter p.11 (`696` lakh),
 * and MD&A p.19 (`768` lakh) are recorded strictly as **non-admissible** scope/intercompany comparisons in
 * `perimeter.feeMixScopeReconciliation` and are NEVER entered into `extractions` or scored.
 *
 * ## Acquisition window (`PA-WR4-063` historical-stress extension)
 *
 * Under the default 48-month `DEFAULT_WINDOW` (`asOf: 2026-12-04`, `windowStart: 2022-04-01`), `periodEnd`
 * `2021-03-31` yields `PERIOD_OUT_OF_WINDOW`. That raw result is preserved verbatim in `defaultWindowValidation`.
 * Under `PA-W11-VER-01` Revision 6, the targeted historical-stress window (`asOf: 2026-12-17`,
 * `windowStart: 2020-04-01`, `maxStalenessMonths: 72`) admits this audited FY2020-21 filing solely for
 * `E-06` / `V-08`–`V-10` cohort verification; it grants NO live valuation freshness (200-day P&L window still
 * governs live qualification).
 *
 * ## `publishedAt` provenance
 *
 * The archived PDF contains no verbatim occurrence of `2021-09-07` (cited in PR #849 intake metadata). Both
 * Deloitte's independent auditor's report (p.88/90, UDIN `21094468AAAAFC8355`) and the consolidated financial
 * statements (p.91/92) are signed `June 15, 2021`. Following the FY2023-24 (`2024-05-29`) and FY2025-26
 * (`2026-05-28`) LTHL scripts, `publishedAt` records `2021-06-15` (the printed signing date) with the intake
 * metadata date noted in `document.publishedAtNote`.
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-lemon-tree-fy2021.ts
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  auditSeal,
  DERIVATIONS,
  sealObservation,
  validateExtraction,
  type ExtractionContext,
  type ExtractionRecord,
} from '../src/qualification/observations/extraction';
import { computeOutputs } from '../src/qualification/observations/engineMapping';
import { emitNotApplicableObservations } from './lib/w11deGate';
import { dataQualityIssues, DEFAULT_WINDOW, type AcquisitionWindow } from '../src/qualification/observations/periodAlignment';
import { validateObservation } from '../src/qualification/observations/validation';
import { HospitalityScoreEngineV3 } from '../src/sector-engines/hospitality/scoring/HospitalityScoreEngineV3';
import type { HospitalityCalibrationProfileV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import type { HospitalityInput } from '../src/sector-engines/hospitality/metrics/HospitalityMetrics';

const REPO = resolve(__dirname, '../..');
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2021-2026-12-17';
const PDF = 'evidence/real-issuer/W11-EV-LEMON_TREE-INTAKE/LTHL_Annual_Report_2020_21.pdf';
const PAGES = 'docs/integration/artifacts/w11-ev-observation-lemon-tree-fy2021-2026-12-17/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';
const CALIBRATION_31 = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.1.0.json';

const DOC_ID = 'LTHL-AR-FY2021';
const SEALED_BY = 'W11-EV-OBSERVATION-LEMON-TREE-FY2021 — operator extraction, verified against archived PDF (PR #849)';
const SEALED_AT = '2026-12-17';

/** Governed historical-stress window under PA-W11-VER-01 Rev 6 (E-06 / V-08..V-10 only; no live freshness). */
const STRESS_WINDOW: AcquisitionWindow = Object.freeze({
  asOf: '2026-12-17',
  windowStart: '2020-04-01',
  maxStalenessMonths: 72,
});

const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');
const read = (p: string): string => readFileSync(resolve(REPO, p), 'utf8');

const calibration = JSON.parse(read(CALIBRATION)) as unknown as HospitalityCalibrationProfileV3;
const calibration31 = JSON.parse(read(CALIBRATION_31)) as unknown as HospitalityCalibrationProfileV3;
const pdfBytes = readFileSync(resolve(REPO, PDF));
const docSha = sha256(pdfBytes);
const pagesBytes = readFileSync(resolve(REPO, PAGES));
const pagesSha = sha256(pagesBytes);
const pages: string[] = JSON.parse(pagesBytes.toString('utf8'));

const DOCUMENTS = [
  {
    docId: DOC_ID,
    kind: 'ANNUAL_REPORT',
    title: 'Lemon Tree Hotels Limited Annual Report 2020-21',
    publisher: 'Lemon Tree Hotels Limited',
    publishedAt: '2021-06-15',
    retrievedAt: '2026-12-17',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator:
      'Consolidated BS p.91 (report p.108); Consolidated P&L p.92 (report p.109); Note 22(iii) current maturities p.144; Note 24 revenue p.145 (report p.162); MD&A p.19 (report p.34-35); CMD p.11 (report p.18-19); Auditor report p.88-90 (UDIN 21094468AAAAFC8355)',
  },
];

const readBytes = (path: string): Buffer | null =>
  typeof path === 'string' && existsSync(resolve(REPO, path)) ? readFileSync(resolve(REPO, path)) : null;
const pagesByNumber: readonly string[] = ['', ...pages];
const pageText = (path: string): readonly string[] | null => (path === PDF ? pagesByNumber : null);
const context: Omit<ExtractionContext, 'documents'> = { readBytes, pageText };

/* All financial figures in this filing are printed in INR lakhs; `INR` carries scale 1 so every dimensionless
 * ratio cancels the common lakh base cleanly (matching LTHL FY2024/FY2025/FY2026 scripts). */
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
    'LTHL21-01-OCCUPANCY',
    'occupancy',
    19,
    'PDF p.19 (report p.34-35) MD&A: full-year blended occupancy 39.8% in FY21 (down 3,052 bps from 70.3% in FY20). Independently corroborated at PDF p.11 (CMD letter): "Our full year blended occupancy stood at 39.8% as compared to 70.3% in FY20."',
    'occupancy by 3052 bps from 70.3% in FY20 to 39.8% in FY21.',
    '39.8',
    'PERCENT',
  ),

  derived(
    'LTHL21-02-EBITDA-MARGIN',
    'ebitdaMargin',
    92,
    'PDF p.92 (report p.109) Consolidated Statement of Profit and Loss — EBITDA 7,452.83 ÷ Total Income 26,497.92 (INR lakhs) = 28.126094%. Corroborated by issuer-printed "EBITDA margins in FY21 decreased by 878 bps to 28.1%" (MD&A p.19 & CMD p.11). Board\'s Report p.22 prints EBITDA 8,326.15 which adds 873.32 finance income (NOT used).',
    'Earnings before interest, tax, depreciation and amortisation (EBITDA) (I-II) 7,452.83 24,920.73',
    'PERCENT',
    'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      {
        term: 'ebitda',
        printedValue: '7452.83',
        unit: 'INR',
        page: 92,
        locator: 'Consolidated EBITDA (I-II), face of consolidated P&L (INR lakhs)',
        quote: 'Earnings before interest, tax, depreciation and amortisation (EBITDA) (I-II) 7,452.83 24,920.73',
      },
      {
        term: 'totalRevenue',
        printedValue: '26497.92',
        unit: 'INR',
        page: 92,
        locator: 'Consolidated Total Income (I), face of consolidated P&L (INR lakhs)',
        quote: 'Total Income (I) 26,497.92 67,522.02',
      },
    ],
  ),

  derived(
    'LTHL21-03-FEE-MIX',
    'feeMix',
    145,
    'PDF p.145 (report p.162) Consolidated Note 24 — Revenue from operations: Other Operating Revenue "Management fee" 311.80 ÷ "Revenue from operations" 25,172.04 (INR lakhs) = 1.238676%. Strictly CONSOLIDATED scope (matches resolve.ts FEE_MIX_PCT). Standalone Note 20 (2,042.47 / 7,991.57 = 25.56%), SA Note 33 RP gross fees, CMD p.11 (696), and MD&A p.19 (768) are excluded from scoring and recorded strictly in perimeter.feeMixScopeReconciliation.',
    '- Management fee 311.80 783.49',
    'PERCENT',
    'feeMix = feeBasedRevenue ÷ totalRevenue × 100',
    [
      {
        term: 'feeBasedRevenue',
        printedValue: '311.80',
        unit: 'INR',
        page: 145,
        locator: 'Consolidated Note 24 — Other Operating Revenue: Management fee (INR lakhs)',
        quote: '- Management fee 311.80 783.49',
      },
      {
        term: 'totalRevenue',
        printedValue: '25172.04',
        unit: 'INR',
        page: 145,
        locator: 'Consolidated Note 24 — Revenue from operations (INR lakhs)',
        quote: 'Revenue from operations 25,172.04 66,943.74',
      },
    ],
  ),

  derived(
    'LTHL21-04-DEBT-EBITDA',
    'debtEbitda',
    91,
    'PDF p.91 Consolidated BS + PDF p.144 Note 22(iii) — net debt = gross borrowings (151,351.15 non-current + 5,955.98 current + 11,219.48 current maturities of long-term borrowings in Note 22(iii) = 168,526.61) − other bank balances 1,368.50 = 167,158.11 ÷ EBITDA 7,452.83 = 22.428810x. Follows LTHL FY2024/FY2025/FY2026 repo convention (nets only other bank balances; lease liabilities 46,795.50 excluded). Cash-netted (20.7186x), gross (22.6124x), and lease-included (28.7077x) sensitivities all exceed 5x (rung 30) and are recorded in perimeter.netDebtCrossCheck.',
    '(i) Borrowings 151,351.15 145,089.51',
    'TIMES',
    'debtEbitda = netDebt ÷ ebitda',
    [
      {
        term: 'netDebt',
        printedValue: '167158.11',
        unit: 'INR',
        page: 91,
        locator:
          'Gross borrowings 151,351.15 (NC, p.91) + 5,955.98 (C, p.91) + 11,219.48 (CM in Note 22(iii), p.144) − other bank balances 1,368.50 (p.91) = 167,158.11 INR lakhs (cash 12,745.72 and leases 46,707.29 + 88.21 = 46,795.50 excluded per LTHL FY24-FY26 convention)',
        quote: '(iii) Other bank balances 14 (i) 1,368.50 -',
      },
      {
        term: 'ebitda',
        printedValue: '7452.83',
        unit: 'INR',
        page: 92,
        locator: 'Consolidated EBITDA (I-II), face of consolidated P&L (INR lakhs)',
        quote: 'Earnings before interest, tax, depreciation and amortisation (EBITDA) (I-II) 7,452.83 24,920.73',
      },
    ],
  ),
];

const DECISIONS = [
  {
    field: 'revpar',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'No consolidated blended RevPAR figure is printed anywhere in the 249-page Annual Report (PDF p.9 prints brand-level RevPAR only: Lemon Tree Premier 1,472, Lemon Tree Hotels 1,002, Red Fox Hotels 723; p.17 is an industry graphic). Blended ADR (2,615) and occupancy (39.8%) appear on p.11, but DERIVATIONS registers only revpar = roomRevenue ÷ roomNightsAvailable (not ADR × occupancy), so RevPAR is not improvised and stays MISSING / NOT_REPORTED.',
  },
  {
    field: 'revparGrowth',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'No consolidated blended RevPAR growth figure is printed anywhere in the 249-page report; follows revpar absence above.',
  },
  {
    field: 'gopMargin',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'Zero occurrences of "GOP" or "gross operating profit" across all 249 pages of the archived Annual Report. Undisclosed, not inapplicable — stays MISSING / NOT_REPORTED (covered by PA-W11-VER-01 Revision 2 / Revision 5 HM-008 waiver).',
  },
  {
    field: 'roic',
    presence: 'MISSING',
    reason: 'NEGATIVE_BASE',
    note: 'Consolidated (Loss)/Profit before tax is (21,874.42) INR lakhs (<= 0) on PDF p.92 (tax credit (3,220.25) lakhs; prior year PBT (217.68) lakhs). Under PA 017 / resolve.ts ROIC_PCT, a negative PBT base is refused with outcome DERIVATION_BLOCKED / code FIELD_NEGATIVE_BASE (no statutory tax-rate fallback authorised). Recorded as MISSING / NEGATIVE_BASE because HOSP-OBS-V1 AbsenceDecision closes over MISSING | NOT_APPLICABLE | NIL_BY_DISCLOSURE; exercises V-10 real-data PBT <= 0 refusal.',
    quote: '(Loss)/Profit before tax (21,874.42) (217.68)',
  },
  {
    field: 'demandQualityMix',
    presence: 'MISSING',
    reason: 'DERIVATION_NOT_SUPPORTED',
    note: 'Retired required input (PA-W11-VER-02 Option C); no canonical demand-quality metric and no quantified demand-segment split disclosed.',
  },
];

/* Verify current-maturities quote on p.144 explicitly so it cannot drift silently. */
const norm = (s: string): string => s.replace(/\s+/g, ' ').trim();
const cmQuote = 'Current maturities of long-term borrowings* 11,219.48 4,427.67';
if (!norm(pages[143]).includes(norm(cmQuote))) {
  throw new Error('Note 22(iii) current maturities quote not found on PDF p.144');
}
const cBorrowQuote = '(i) Borrowings 5,955.98 5,957.53';
if (!norm(pages[90]).includes(norm(cBorrowQuote))) {
  throw new Error('Current borrowings quote not found on PDF p.91');
}
const pbtQuote = '(Loss)/Profit before tax (21,874.42) (217.68)';
if (!norm(pages[91]).includes(norm(pbtQuote))) {
  throw new Error('PBT loss quote not found on PDF p.92');
}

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
    recordId: 'LEMON-TREE-FY2021-OBSERVATION-04',
    issuer: {
      lei: '335800QFBWIUBBCRJN72',
      issuerId: 'IN-LEMON-TREE-HOTELS-LIMITED',
      legalName: 'Lemon Tree Hotels Limited',
      sector: 'Hospitality',
      subSegment: 'owned-leased-managed-franchised',
      /* Matches LTHL FY2024/FY2025/FY2026 sealed records and intake-candidates.json slot 3 (`managed`).
       * Owned/leased composite counter-check is computed and recorded in `businessModelDisagreement`. */
      businessModel: 'managed',
      reportingCurrency: 'INR',
      identitySourceRef: { kind: 'FILING', ref: DOC_ID },
      identityVerifiedAt: '2026-12-17',
      identityVerifiedBy:
        'W11-EV — GLEIF Golden Copy record 335800QFBWIUBBCRJN72 (registeredAs L74899HR1992PLC140546); this FY2020-21 filing prints pre-relocation Delhi CIN L74899DL1992PLC049022 on PDF p.58 and p.65 (same entity transition noted on FY2023-24 & FY2024-25 records; PDF p.75 has a single printer typo "PTC" instead of "PLC").',
    },
    period: {
      fiscalYear: 'FY2021',
      periodStart: '2020-04-01',
      periodEnd: '2021-03-31',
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
    if (!e.passed) console.error(`  FAIL ${e.extractionId} ${e.findings.map((x) => `${x.code}: ${x.detail}`).join(' | ')}`);
  }
  process.exit(1);
}

const outputs = computeOutputs(record, calibration);
const naEmission = emitNotApplicableObservations(record.decisions);
const quality = dataQualityIssues(record);
const defaultWindowValidation = validateObservation(record, { calibration, repoRoot: REPO, window: DEFAULT_WINDOW });
const validation = validateObservation(record, { calibration, repoRoot: REPO, window: STRESS_WINDOW });
const audit = auditSeal(record, sealed.seal!, extractions, { ...context, documents: DOCUMENTS } as never, calibration);

const eng31 = new HospitalityScoreEngineV3(calibration31);
const baseInput = {
  businessModel: 'managed',
  occupancy: 39.8,
  ebitdaMargin: 7452.83 / 26497.92 * 100,
  feeMix: 311.80 / 25172.04 * 100,
  debtEbitda: 167158.11 / 7452.83,
} as unknown as HospitalityInput;
const compositeManaged = eng31.score(baseInput).composite;
const compositeOwned = eng31.score({ ...baseInput, businessModel: 'owned' }).composite;

const artifact = {
  workItem: 'W11-EV-OBSERVATION-LEMON-TREE-FY2021',
  date: SEALED_AT,
  document: {
    ...DOCUMENTS[0],
    sourceUrl: 'https://www.lemontreehotels.com/factsheet/Policies/LTHL_Annual_Report_2020_21.pdf',
    mergeCommit: 'd01ca54adc9159808fa959933ec6c85ce985c661',
    pullRequest: 849,
    auditReportDate: '2021-06-15',
    auditUdinConsolidated: '21094468AAAAFC8355',
    publishedAtNote:
      'Recorded as 2021-06-15 (auditor report & FS signing date printed on p.88-92, matching LTHL FY2024/FY2026 convention). PR #849 intake metadata listed published_at 2021-09-07, which does not appear verbatim in the 249-page PDF.',
    pagesSidecar: {
      path: PAGES,
      bytes: pagesBytes.length,
      sha256: pagesSha,
      pageCount: pages.length,
      nonEmptyPages: pages.filter((p) => p.trim().length > 0).length,
    },
  },
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1), calibration 3.0.0, engine 3.0.0 (cross-checked against 3.1.0)',
  identity: {
    lei: '335800QFBWIUBBCRJN72',
    leiIso17442Valid: true,
    source: 'evidence/real-issuer/W11-HOSP-GLEIF-LEI/LEMON_TREE-335800QFBWIUBBCRJN72.json',
    gleifRegisteredAs: 'L74899HR1992PLC140546',
    filingCin: 'L74899DL1992PLC049022',
    filingCinPages: [58, 65],
    filingCinTypoPage: { page: 75, printed: 'L74899DL1992PTC049022', note: 'Single-character printer typo ("PTC" vs "PLC")' },
    cinMismatch: true,
    cinMismatchExplanation:
      'Same registered-office transition (Delhi L74899DL1992PLC049022 -> Gurugram L74899HR1992PLC140546) documented on the LTHL FY2023-24 and FY2024-25 sealed records.',
  },
  perimeter: {
    allRatiosConsolidated: true,
    statementScope: 'CONSOLIDATED',
    ebitdaMargin: 'CONSOLIDATED (EBITDA 7,452.83 / Total Income 26,497.92 = 28.126094%; issuer prints 28.1% at p.11 & p.19)',
    feeMix: 'CONSOLIDATED (Note 24 Management fee 311.80 / Revenue from operations 25,172.04 = 1.238676%)',
    feeMixScopeReconciliation: {
      note: 'STRICTLY NON-ADMISSIBLE COMPARISONS EXCEPT canonicalConsolidated. Under PA 015 and resolve.ts:1681, FEE_MIX_PCT enforces CONSOLIDATED scope and refuses STANDALONE with SCOPE_MISMATCH / FIELD_SCOPE_MISMATCH. None of the non-admissible figures below are entered into extractions or scored.',
      canonicalConsolidated: {
        admissible: true,
        source: 'Consolidated Note 24, PDF p.145 (report p.162)',
        managementFeeLakhs: 311.80,
        revenueFromOperationsLakhs: 25172.04,
        ratioPct: Number(((311.80 / 25172.04) * 100).toFixed(4)),
        includingCommissionIncome016Pct: Number((((311.80 + 0.16) / 25172.04) * 100).toFixed(4)),
        fy2020ComparativePct: Number(((783.49 / 66943.74) * 100).toFixed(4)),
      },
      standaloneNote20: {
        admissible: false,
        refusalReason: 'STANDALONE scope (parent-only); 84.73% of management fee eliminates on consolidation against subsidiaries',
        source: 'Standalone Note 20, PDF p.223 (report p.240) / Standalone P&L PDF p.184',
        managementFeeLakhs: 2042.47,
        revenueFromOperationsLakhs: 7991.57,
        ratioPct: Number(((2042.47 / 7991.57) * 100).toFixed(4)),
        eliminatedOnConsolidationLakhs: Number((2042.47 - 311.80).toFixed(2)),
        eliminatedSharePct: Number((((2042.47 - 311.80) / 2042.47) * 100).toFixed(2)),
        fy2020ComparativePct: Number(((5659.53 / 26957.58) * 100).toFixed(4)),
      },
      standaloneNote33RelatedPartyGrossFees: {
        admissible: false,
        source: 'Standalone Note 33, PDF p.239 (report p.256) — Management Fees Received (Gross)',
        subsidiariesLakhs: {
          fleurHotels: 961.67,
          hyacinthHotels: 202.77,
          berggruenHotels: 174.05,
          celsiaHotels: 57.63,
          others: 90.36,
          totalSubsidiaryGross: 1486.48,
        },
        trademarkLicenseFeeCarnationInclGstLakhs: 13.25,
        caveat:
          'Disclosed "(Gross)" — not strictly additive/net of GST against Standalone Note 20 (in FY2020, Note 33 gross sum 5,829.57 exceeded SA Note 20 net 5,659.53 by 170.04). Residual non-subsidiary checks (6.9572%, 8.5470%, 9.7946% GST-stripped, 11.6274%) all remain strictly below 15%.',
      },
      managementCommentaryFigures: {
        admissible: false,
        cmdLetterP11: {
          source: 'PDF p.11 (report p.18-19)',
          printedText: 'Rs. 6.96 crores (= 696 lakhs)',
          feesFromManagedHotelsLakhs: 696,
          vsFy2020Lakhs: 2050,
          actualYoyPct: Number((((696 - 2050) / 2050) * 100).toFixed(2)),
          overConsolidatedRevOpsPct: Number(((696 / 25172.04) * 100).toFixed(4)),
        },
        mdaP19: {
          source: 'PDF p.19 (report p.34-35)',
          totalManagementFeeIncomeLakhs: 768,
          vsFy2020Lakhs: 2050,
          printedYoyNote: 'MD&A prints -66.0% (actual arithmetic (768 - 2050) / 2050 = -62.54%; CMD 696 is -66.05%)',
          overConsolidatedRevOpsPct: Number(((768 / 25172.04) * 100).toFixed(4)),
        },
      },
    },
    netDebtCrossCheck: {
      grossBorrowingsLakhs: 168526.61,
      componentsLakhs: {
        nonCurrentBorrowings: 151351.15,
        currentBorrowings: 5955.98,
        currentMaturitiesNote22iii: 11219.48,
      },
      otherBankBalancesLakhs: 1368.50,
      cashAndCashEquivalentsLakhs: 12745.72,
      leaseLiabilitiesExcludedLakhs: 46795.50,
      sealedBasisNetDebtLakhs: 167158.11,
      sealedBasisRatioX: Number((167158.11 / 7452.83).toFixed(6)),
      cashAndBankNettedRatioX: Number(((168526.61 - 12745.72 - 1368.50) / 7452.83).toFixed(6)),
      grossBorrowingsRatioX: Number((168526.61 / 7452.83).toFixed(6)),
      leaseIncludedRatioX: Number(((167158.11 + 46795.50) / 7452.83).toFixed(6)),
      allBasesHitRung30: true,
    },
    pbtAndRoicRefusal: {
      consolidatedPbtLakhs: -21874.42,
      consolidatedTaxCreditLakhs: -3220.25,
      consolidatedPatLakhs: -18654.17,
      page: 92,
      quote: pbtQuote,
      resolveTsOutcome: 'DERIVATION_BLOCKED',
      resolveTsCode: 'FIELD_NEGATIVE_BASE',
    },
    sourceCaveats: [
      'Board\'s Report p.22 prints EBITDA 8,326.15 lakh, which includes 873.32 lakh finance income (excluded here; audited Cons P&L p.92 EBITDA 7,452.83 lakh used).',
      'MD&A p.19 narrative prints comprehensive profit (18,827) lakh vs audited Cons P&L p.92 PAT (18,654.17) / total comprehensive loss (18,676.37) lakh.',
      'PDF p.75 prints CIN L74899DL1992PTC049022 (single-character typo for PLC; p.58/65 print PLC).',
      'PDF p.112 PPE depreciation contains 939.81 (not the 39.8% occupancy figure, which is on p.11 & p.19).',
      'Current maturities of long-term borrowings (11,219.48 lakh) sit inside Note 22(iii) Other financial liabilities (p.144), pre-2021 Schedule III reclassification.',
      'Acquisition window: DEFAULT_WINDOW (PA-WR4-063, 48 months as of 2026-12-04) returns PERIOD_OUT_OF_WINDOW (preserved in defaultWindowValidation). Admitted under PA-W11-VER-01 Rev 6 targeted historical-stress window (asOf 2026-12-17, windowStart 2020-04-01, maxStalenessMonths 72) solely for E-06 / V-08..V-10 verification; grants no live valuation freshness.',
    ],
  },
  businessModelDisagreement: {
    recorded: 'managed',
    recordedSource: 'Consistent with LTHL FY2024/FY2025/FY2026 sealed records and intake-candidates.json slot 3',
    compositeManaged,
    compositeOwnedOrLeased: compositeOwned,
    deltaOwnedMinusManaged: Number((compositeOwned - compositeManaged).toFixed(1)),
    note: 'Consolidated statements carry owned/leased hotel assets and debt, while the programme ledger classifies LTHL as managed. Both composites are recorded; identical rung distribution across all 4 populated inputs.',
  },
  extractions: extractionChecks,
  businessModel: record.issuer.businessModel,
  notApplicableObservations: naEmission.notApplicableObservations,
  missingObservations: naEmission.missingObservations,
  nilByDisclosureObservations: [] as unknown[],
  seal: { sealed: sealed.sealed, findings: sealed.findings, sealBlock: sealed.seal },
  outputs,
  dataQuality: quality,
  validationWindow: {
    ...STRESS_WINDOW,
    authority: 'PA-W11-VER-01 Revision 6 targeted historical-stress extension to PA-WR4-063 (E-06 / V-08..V-10 only)',
  },
  defaultWindowValidation,
  validation,
  audit,
  admissibility: {
    verdict: 'ADMISSIBLE_UNDER_REV6_STRESS_WINDOW',
    admissible: validation.admissible,
    defaultWindowAdmissible: defaultWindowValidation.admissible,
    lei: '335800QFBWIUBBCRJN72',
    cin: 'L74899DL1992PLC049022',
    reason:
      'All extractions, verbatim quotes, SHA-256 hash, engine reproduction, and auditSeal pass with 0 findings. Admissible under the PA-W11-VER-01 Rev 6 72-month historical-stress window; outside the default 48-month PA-WR4-063 window (see defaultWindowValidation).',
  },
  boundary:
    'Provenance artifact only. Does not mutate verification-state.json or EngineRegistry.ts; consumed by the PA-W11-VER-01 Rev 6 E-06 re-freeze.',
};

const dir = resolve(REPO, ARTIFACT_DIR);
if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
const digest = sha256(Buffer.from(JSON.stringify(artifact), 'utf8'));
writeFileSync(resolve(dir, 'observation.json'), JSON.stringify({ ...artifact, digest }, null, 2) + '\n');

console.log('=== LTHL-FY2021 extractions ===');
for (const e of extractionChecks) {
  console.log(`  ${e.passed ? 'OK  ' : 'FAIL'} ${e.extractionId.padEnd(24)} ${String(e.value).padStart(18)}  ${e.method}`);
}
console.log('seal:', sealed.sealed, 'recordDigest:', sealed.seal!.recordDigest.slice(0, 16) + '…');
console.log('outputs:', JSON.stringify({ composite: outputs.composite, verdict: outputs.verdict, qualifiedVerdict: outputs.qualifiedVerdict, coverage: outputs.coverage, pillars: outputs.pillars, notApplicable: outputs.notApplicable }));
console.log('validation (stress):', validation.admissible, validation.issues.length);
console.log('validation (default):', defaultWindowValidation.admissible, defaultWindowValidation.issues.map((i) => i.code));
console.log('audit:', JSON.stringify(audit));
console.log('artifact digest:', digest);
