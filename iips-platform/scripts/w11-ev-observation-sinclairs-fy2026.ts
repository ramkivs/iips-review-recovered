/**
 * W11-EV-OBSERVATION-SINCLAIRS-FY2026 — Sinclairs Hotels Limited FY2025-26 hospitality observation.
 *
 * Added in the 2026-12-17 E-06 re-freeze (PA-W11-VER-01 Revision 6) from PR #850 (merged into `main` at
 * `289d7b19e90895a816a3ece372ae1b127efb0e47`). This 6th distinct hospitality issuer exercises:
 *   - `V-10` real-data `NIL_BY_DISCLOSURE` borrowings (3 explicit verbatim declarations: MD&A p.12, CARO
 *     Annexure A clause 3(ix)(a)/(c) p.30, Note 36 p.62; Balance Sheet p.34 carries no borrowings line;
 *     Note 19 p.53 carries no current maturities; Note 27 p.54 finance cost 291.05 lakh is 100% lease
 *     liability interest; Ind AS 116 lease liabilities 3,199.93 NC + 238.85 C = 3,438.78 lakh);
 *   - 3rd genuine `NOT_APPLICABLE` (`feeMix`, alongside Chalet FY2025 & FY2026) — complete Note 23 p.53
 *     owner-operator revenue split with zero management/franchise fee line, sole entity per CARO 3(ix)(e).
 *
 * ## Identity (no GLEIF LEI issued)
 *
 * Sinclairs Hotels Limited carries NO LEI in the archived FY2025-26 Annual Report, and live queries against
 * the GLEIF Golden Copy API (`publishDate: 2026-12-17T00:00:00Z`) returned `total: 0` records for
 * `entity.registeredAs=L55101WB1971PLC028152`, `fulltext=Sinclairs Hotels`, and `country=IN&fulltext=SINCLAIRS`.
 * No LEI is fabricated: `issuer.lei` is left `null`, so strict LEI-only `validateObservation` honestly emits
 * the single issue `LEI_SHAPE_INVALID` (`0` other issues: schema, period, provenance, values, mapping,
 * reproduction, digest, and audit all pass). Under `PA-W11-VER-01` `OBSERVATION_RULES[0]` ("issuer identity
 * (LEI or equivalent)") and Revision 6, identity is bound via primary-filing CIN `L55101WB1971PLC028152`
 * (PDF p.34/35) plus BSE `523023` / NSE `SINCLAIR` / CSE `029074` (PDF p.1 Reg 34 cover letter).
 *
 * ## Sole entity & `pages.json` font-encoding provenance
 *
 * Per CARO 2020 clause 3(ix)(e) (PDF p.30), Sinclairs holds no subsidiaries, associates, or joint ventures,
 * so its single audited Ind AS financial statements represent the complete reporting entity.
 *
 * In PR #850, 40 pages (`[2–5, 34–69]`) lacked a `ToUnicode` CMap; raw `pypdf` output emitted 87 `/MT<n>`
 * codes (`32–151`). That raw extraction (745,531 B, sha256 `2b1123a0…`) was deterministically decoded via
 * `cp1252` into the committed `pages.json` (281,759 B, sha256 `8f808d8c…`, 80/80 non-empty, 0 leftover `/MT`
 * or C1 control codes); the raw PDF bytes are untouched.
 *
 * ## `publishedAt`
 *
 * Set to `2026-08-11` per the Reg 34 BSE/NSE/CSE cover letter on PDF p.1 (authoritative filing date, rather
 * than the `2026-12-17` retrieval date noted in PR #850's commit body; audit report signed `2026-05-21`,
 * UDIN `26055757ZURERG3701`).
 *
 * Run from `iips-platform/`:  npx tsx scripts/w11-ev-observation-sinclairs-fy2026.ts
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
import { dataQualityIssues, DEFAULT_WINDOW } from '../src/qualification/observations/periodAlignment';
import { validateObservation } from '../src/qualification/observations/validation';
import type { HospitalityCalibrationProfileV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';

const REPO = resolve(__dirname, '../..');
const ARTIFACT_DIR = 'docs/integration/artifacts/w11-ev-observation-sinclairs-fy2026-2026-12-17';
const PDF = 'evidence/real-issuer/W11-EV-SINCLAIRS-INTAKE/Sinclairs_Annual_Report_2025-26.pdf';
const PAGES = 'docs/integration/artifacts/w11-ev-observation-sinclairs-fy2026-2026-12-17/pages.json';
const CALIBRATION = 'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json';

const DOC_ID = 'SINCLAIRS-AR-FY2026';
const SEALED_BY = 'W11-EV-OBSERVATION-SINCLAIRS-FY2026 — operator extraction, verified against archived PDF (PR #850)';
const SEALED_AT = '2026-12-17';

const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');
const read = (p: string): string => readFileSync(resolve(REPO, p), 'utf8');

const calibration = JSON.parse(read(CALIBRATION)) as unknown as HospitalityCalibrationProfileV3;
const pdfBytes = readFileSync(resolve(REPO, PDF));
const docSha = sha256(pdfBytes);
const pagesBytes = readFileSync(resolve(REPO, PAGES));
const pagesSha = sha256(pagesBytes);
const pages: string[] = JSON.parse(pagesBytes.toString('utf8'));

const DOCUMENTS = [
  {
    docId: DOC_ID,
    kind: 'ANNUAL_REPORT',
    title: 'Sinclairs Hotels Limited Annual Report 2025-26',
    publisher: 'Sinclairs Hotels Limited',
    publishedAt: '2026-08-11',
    retrievedAt: '2026-12-17',
    archivePath: PDF,
    sha256: docSha,
    bytes: pdfBytes.length,
    locator:
      'Reg 34 cover letter p.1 (2026-08-11); MD&A p.11-12 (report p.8-9); Auditor report p.28 (UDIN 26055757ZURERG3701); CARO 3(ix) p.30 (report p.27); BS p.34 (report p.31); P&L p.35 (report p.32); Notes 19 & 23 p.53; Notes 24 & 27 p.54; Note 36 p.62; Note 39 leases p.64',
  },
];

const readBytes = (path: string): Buffer | null =>
  typeof path === 'string' && existsSync(resolve(REPO, path)) ? readFileSync(resolve(REPO, path)) : null;
const pagesByNumber: readonly string[] = ['', ...pages];
const pageText = (path: string): readonly string[] | null => (path === PDF ? pagesByNumber : null);
const context: Omit<ExtractionContext, 'documents'> = { readBytes, pageText };

/* All financial figures in this filing are printed in INR Lakh; `INR` carries scale 1 so dimensionless ratios
 * cancel the common lakh base cleanly (matching LTHL / Royal Orchid scripts). */
const scale: Record<string, number> = { PERCENT: 1, INR: 1, INR_CRORE: 1e7, INR_MILLION: 1e6, TIMES: 1, COUNT: 1 };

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

/* Explicit quote verification for all 3 NIL_BY_DISCLOSURE statements + supporting lines. */
const norm = (s: string): string => s.replace(/\s+/g, ' ').trim();
const NIL_QUOTE_P12 = 'Debt-Equity ratio is not applicable since there are no Borrowings.';
const NIL_QUOTE_P30_A = 'the Company did not have any loans or borrowings from any lender during the year.';
const NIL_QUOTE_P30_C = 'the Company has not obtained any term loans.';
const NIL_QUOTE_P62 = 'Note: Solvency Ratio i.e. Debt-Equity and Debt Coverage ratio is not applicable since there is no Borrowings';
const SOLE_ENTITY_QUOTE_P30 = 'The Company does not hold any investment in any subsidiaries, associates or joint ventures';
for (const [pg, q, lbl] of [
  [12, NIL_QUOTE_P12, 'MD&A p.12 NIL'],
  [30, NIL_QUOTE_P30_A, 'CARO 3(ix)(a) p.30 NIL'],
  [30, NIL_QUOTE_P30_C, 'CARO 3(ix)(c) p.30 NIL'],
  [30, SOLE_ENTITY_QUOTE_P30, 'CARO 3(ix)(e) p.30 sole entity'],
  [62, NIL_QUOTE_P62, 'Note 36 p.62 NIL'],
] as const) {
  if (!norm(pages[pg - 1]).includes(norm(q))) {
    throw new Error(`${lbl} quote not found on PDF p.${pg}`);
  }
}

const extractions: ExtractionRecord[] = [
  derived(
    'SINC26-01-EBITDA-MARGIN',
    'ebitdaMargin',
    35,
    'PDF p.35 P&L + PDF p.12 MD&A — EBITDA 2,215.39 (= PBT 1,193.90 + Finance costs 291.05 + D&A 730.44; also Total Income 6,241.90 − operating expenses 4,026.51; printed verbatim at MD&A p.12 as "EBIDTA of ` 2215.39 lakh") ÷ Total Income 6,241.90 = 35.492238%.',
    'Total Income 6,241.90 5,961.36',
    'PERCENT',
    'ebitdaMargin = ebitda ÷ totalRevenue × 100',
    [
      {
        term: 'ebitda',
        printedValue: '2215.39',
        unit: 'INR',
        page: 12,
        locator: 'MD&A p.12 (report p.9) printed EBIDTA 2,215.39 lakh; equals P&L p.35 PBT 1,193.90 + FC 291.05 + D&A 730.44',
        quote: 'total revenue of ` 6241.90 lakh (` 5961.36 lakh) and EBIDTA of ` 2215.39 lakh',
      },
      {
        term: 'totalRevenue',
        printedValue: '6241.90',
        unit: 'INR',
        page: 35,
        locator: 'P&L p.35 (report p.32) Total Income (INR Lakh)',
        quote: 'Total Income 6,241.90 5,961.36',
      },
    ],
  ),

  derived(
    'SINC26-02-ROIC',
    'roic',
    34,
    'PDF p.34 BS + PDF p.35 P&L — NOPAT ÷ average invested capital (equity + borrowings[0 via NIL_BY_DISCLOSURE] + lease liabilities + DTL), averaged FY2025-26 / FY2024-25. Follows Chalet FY2025/FY2026 precedent: finance income is not separately stated on the P&L face and is not netted (sensitivities netting Note 24 interest/investment income recorded in perimeter.roicSensitivity).',
    'a) Equity share capital 14 1,025.20 1,025.20',
    'PERCENT',
    'roic = nopat ÷ investedCapital × 100',
    [
      {
        term: 'nopat',
        printedValue: '1126.169000',
        unit: 'INR',
        page: 35,
        locator:
          'EBIT 1,484.95 = PBT 1,193.90 + finance costs 291.05 (100% lease liability interest per Note 27); tax rate 24.161153% = tax expense 288.46 (current 409.18 + deferred (120.72)) ÷ PBT 1,193.90; NOPAT = 1,484.95 × (1 − 288.46/1,193.90) = 1,126.1689999… (rounded 6 dp)',
        quote: 'Profit before tax 1,193.90 1,781.46',
      },
      {
        term: 'investedCapital',
        printedValue: '14996.91',
        unit: 'INR',
        page: 34,
        locator:
          'Average of (equity + borrowings[NIL=0] + lease liabilities + DTL): FY26 = (1,025.20 + 11,091.45) + 0 + (3,199.93 + 238.85) + 324.15 = 15,879.58; FY25 = (1,025.20 + 10,582.58) + 0 + (1,900.75 + 160.84) + 444.87 = 14,114.24; average = 14,996.91 INR Lakh',
        quote: 'i) Lease liabilities 3,199.93 1,900.75',
      },
    ],
  ),
];

const DECISIONS = [
  {
    field: 'occupancy',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'No numeric occupancy percentage is disclosed anywhere in the 80-page Annual Report ("occupancy" appears once in qualitative industry prose on PDF p.11).',
  },
  {
    field: 'revpar',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'Zero occurrences of "RevPAR" across all 80 pages of the Annual Report; no room-nights-available count disclosed.',
  },
  {
    field: 'revparGrowth',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'No RevPAR or RevPAR growth disclosed anywhere in the 80-page Annual Report.',
  },
  {
    field: 'gopMargin',
    presence: 'MISSING',
    reason: 'NOT_REPORTED',
    note: 'Zero occurrences of "GOP" or "gross operating profit" across all 80 pages. Undisclosed, not inapplicable — stays MISSING / NOT_REPORTED (covered by PA-W11-VER-01 Revision 2 / Revision 5 HM-008 waiver).',
  },
  {
    field: 'feeMix',
    presence: 'NOT_APPLICABLE',
    reason: 'SECTOR_METHOD_NOT_APPLICABLE',
    note: 'GENUINE NOT_APPLICABLE — owner-operator model with zero management/franchise fee income stream. Note 23 (PDF p.53) prints the complete revenue disaggregation totalling 5,923.91 INR Lakh: Room 3,362.05, Food and Beverages 2,312.89, Car Hire Income 63.35, Other services 185.62. No management or franchise fee revenue line exists; per CARO 3(ix)(e) (PDF p.30) the Company has no subsidiaries, associates, or joint ventures and operates owned/leased properties directly. Matches Chalet FY2025/FY2026 precedent.',
  },
  {
    field: 'debtEbitda',
    presence: 'NIL_BY_DISCLOSURE',
    reason: 'DECLARED_NIL_IN_SOURCE',
    quote: NIL_QUOTE_P62,
    note: 'NIL_BY_DISCLOSURE for borrowings (positive issuer & auditor declarations at 3 locations): (1) MD&A p.12: "Debt-Equity ratio is not applicable since there are no Borrowings."; (2) CARO 2020 Annexure A clause 3(ix)(a)/(c) p.30: "the Company did not have any loans or borrowings from any lender during the year ... the Company has not obtained any term loans."; (3) Note 36 p.62: "Note: Solvency Ratio i.e. Debt-Equity and Debt Coverage ratio is not applicable since there is no Borrowings". Balance Sheet p.34 carries no borrowings line; Note 19 (143.99) carries no current maturities; Note 27 finance cost (291.05) is 100% lease liability interest. Ind AS 116 lease liabilities (3,199.93 NC + 238.85 C = 3,438.78 INR Lakh) are disclosed separately and excluded from the borrowings-based HOSP-OBS-V1 ratio (matching IHCL/LTHL/Chalet convention); lease-inclusive W07 capital-structure cross-check (3,438.78 / 2,215.39 = 1.5522x) is recorded in perimeter.borrowingsAndLeases.',
  },
  {
    field: 'demandQualityMix',
    presence: 'MISSING',
    reason: 'DERIVATION_NOT_SUPPORTED',
    note: 'Retired required input (PA-W11-VER-02 Option C); no canonical demand-quality metric and no quantified demand-segment split disclosed.',
  },
];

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
    recordId: 'SINCLAIRS-FY2026-OBSERVATION-01',
    issuer: {
      /* No LEI issued for Sinclairs Hotels Limited (confirmed 0 matches in GLEIF Golden Copy 2026-12-17).
       * Never fabricated; validateObservation records LEI_SHAPE_INVALID as sole issue, and PA-W11-VER-01
       * OBSERVATION_RULES[0] ("LEI or equivalent") + Rev 6 govern CIN/exchange identity equivalence. */
      lei: null as unknown as string,
      issuerId: 'IN-SINCLAIRS-HOTELS-LIMITED',
      legalName: 'Sinclairs Hotels Limited',
      sector: 'Hospitality',
      subSegment: 'owned-leased-leisure',
      businessModel: 'owned',
      reportingCurrency: 'INR',
      identitySourceRef: { kind: 'FILING', ref: DOC_ID },
      identityVerifiedAt: '2026-12-17',
      identityVerifiedBy:
        'W11-EV — primary-filing CIN L55101WB1971PLC028152 (PDF p.34/35), BSE 523023 / NSE SINCLAIR / CSE 029074 (PDF p.1 Reg 34 cover letter); GLEIF Golden Copy 2026-12-17T00:00:00Z confirmed 0 LEI matches.',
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
    if (!e.passed) console.error(`  FAIL ${e.extractionId} ${e.findings.map((x) => `${x.code}: ${x.detail}`).join(' | ')}`);
  }
  process.exit(1);
}

const outputs = computeOutputs(record, calibration);
const naEmission = emitNotApplicableObservations(record.decisions);
const quality = dataQualityIssues(record);
const validation = validateObservation(record, { calibration, repoRoot: REPO, window: DEFAULT_WINDOW });
const audit = auditSeal(record, sealed.seal!, extractions, { ...context, documents: DOCUMENTS } as never, calibration);

/* Guard: strict W11-DF validation must have ONLY LEI_SHAPE_INVALID (zero other issues). */
if (validation.issues.length !== 1 || validation.issues[0]?.code !== 'LEI_SHAPE_INVALID') {
  throw new Error(`Unexpected Sinclairs validation issues: ${JSON.stringify(validation.issues)}`);
}

const nilByDisclosureObservations = record.decisions
  .filter((d) => d.presence === 'NIL_BY_DISCLOSURE')
  .map((d) => ({
    field: d.field,
    presence: d.presence,
    reason: d.reason,
    note: d.note,
    quotes: [
      { page: 12, reportPage: 9, section: 'MD&A — Key Financial Ratios', quote: NIL_QUOTE_P12 },
      { page: 30, reportPage: 27, section: 'CARO 2020 Annexure A clause 3(ix)(a)', quote: NIL_QUOTE_P30_A },
      { page: 30, reportPage: 27, section: 'CARO 2020 Annexure A clause 3(ix)(c)', quote: NIL_QUOTE_P30_C },
      { page: 62, reportPage: 59, section: 'Note 36 — Ratio Analysis', quote: NIL_QUOTE_P62 },
    ],
  }));

const artifact = {
  workItem: 'W11-EV-OBSERVATION-SINCLAIRS-FY2026',
  date: SEALED_AT,
  document: {
    ...DOCUMENTS[0],
    sourceUrl: 'https://www.bseindia.com/xml-data/corpfiling/Attachhis/fc12db10-90df-4315-b58c-097583b57a83.pdf',
    mergeCommit: '289d7b19e90895a816a3ece372ae1b127efb0e47',
    pullRequest: 850,
    auditReportDate: '2026-05-21',
    auditUdin: '26055757ZURERG3701',
    publishedAtNote:
      'Set to 2026-08-11 per PDF p.1 Reg 34 BSE/NSE/CSE cover letter (authoritative filing date). PR #850 commit body listed retrieval date 2026-12-17.',
    pagesSidecarProvenance: {
      path: PAGES,
      bytes: pagesBytes.length,
      sha256: pagesSha,
      pageCount: pages.length,
      nonEmptyPages: pages.filter((p) => p.trim().length > 0).length,
      rawPypdfSha256: '2b1123a03ccde374019aa1539eef0597e13365920c6b5960332068d91104d518',
      rawPypdfBytes: 745531,
      decodingNote:
        '40 pages ([2-5, 34-69]) lacked a ToUnicode CMap in the source PDF; raw pypdf emitted 87 /MT<n> glyph codes (32-151), deterministically decoded via cp1252 in PR #850 (0 leftover /MT tokens or C1 control codes; raw PDF untouched).',
    },
  },
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1), calibration 3.0.0, engine 3.0.0 (cross-checked against 3.1.0)',
  identity: {
    lei: null,
    leiIso17442Valid: false,
    cin: 'L55101WB1971PLC028152',
    filingCinPages: [34, 35],
    bseScripCode: '523023',
    nseSymbol: 'SINCLAIR',
    cseScripCode: '029074',
    exchangeCodesPage: 1,
    isinFromExchangeMetadata: 'INE985A01022',
    isinNote: 'Present in staged exchange/evidence metadata; not printed verbatim inside the 80-page PDF.',
    gleifCheck: {
      api: 'https://api.gleif.org/api/v1/lei-records',
      publishDate: '2026-12-17T00:00:00Z',
      queries: [
        'filter[entity.registeredAs]=L55101WB1971PLC028152',
        'filter[fulltext]=Sinclairs Hotels',
        'filter[entity.legalAddress.country]=IN&filter[fulltext]=SINCLAIRS',
      ],
      totalMatches: 0,
    },
    identityEquivalence: {
      basis: 'PA-W11-VER-01 OBSERVATION_RULES[0] ("LEI or equivalent") + Revision 6',
      governedIdentifier: 'CIN:L55101WB1971PLC028152',
      corroboration: 'BSE:523023 / NSE:SINCLAIR / CSE:029074 printed on Reg 34 cover letter p.1; B S R & Co. LLP UDIN 26055757ZURERG3701',
    },
  },
  perimeter: {
    soleEntity: true,
    soleEntityBasis: 'CARO 2020 clause 3(ix)(e) (PDF p.30): no subsidiaries, associates, or joint ventures; single audited Ind AS financial statements represent the complete reporting entity.',
    statementScopeInFiling: 'STANDALONE',
    businessModel: 'owned (matches intake-candidates.json slot 8; operates 10 owned/leased properties including leased Sinclairs Palace Retreat Udaipur opened 2025-08-01; owned and leased carry identical calibration weights)',
    borrowingsAndLeases: {
      borrowingsStatus: 'NIL_BY_DISCLOSURE',
      balanceSheetTotalAssetsLakhs: 16749.01,
      totalEquityLakhs: 12116.65,
      borrowingsLineOnBalanceSheet: false,
      note19OtherFinancialLiabilitiesLakhs: 143.99,
      note19CurrentMaturitiesOfBorrowings: false,
      note27FinanceCostLakhs: 291.05,
      note27LeaseInterestSharePct: 100,
      leaseLiabilitiesLakhs: {
        nonCurrentFy26: 3199.93,
        currentFy26: 238.85,
        totalFy26: 3438.78,
        nonCurrentFy25: 1900.75,
        currentFy25: 160.84,
        totalFy25: 2061.59,
        undiscountedCashFlowsFy26Note33: 4853.80,
        totalLeaseCashOutflowsFy26Note39: 855.90,
        shortTermLeaseExpenseFy26Note39: 23.66,
      },
      cashAndBankLakhs: {
        cashAndCashEquivalents: 57.46,
        otherBankBalances: 10.88,
        currentInvestments: 6370.68,
        nonCurrentInvestments: 2369.52,
      },
      leaseInclusiveDebtEbitdaCrossCheck: {
        grossLeaseOnlyOverEbitdaX: Number((3438.78 / 2215.39).toFixed(6)),
        netOfCashAndBankOverEbitdaX: Number(((3438.78 - 57.46 - 10.88) / 2215.39).toFixed(6)),
        note: 'Excluded from HOSP-OBS-V1 debtEbitda to keep borrowings-based convention consistent with IHCL/LTHL/Chalet (both cross-checks would score rung 90, < 2x). Under W07 capitalStructure.ts (Ind AS 116 lease-inclusive), grossDebt = 3,438.78 with NIL_BY_DISCLOSURE borrowings contributing 0.',
      },
    },
    roicSensitivity: {
      sealedBasisNoFinIncomeNettingPct: Number((1126.169 / 14996.91 * 100).toFixed(4)),
      sealedBasisBand: 60,
      netInterestIncome7894Pct: Number((((1484.95 - 78.94) * (1 - 288.46 / 1193.90)) / 14996.91 * 100).toFixed(4)),
      netInterestIncomeBand: 60,
      netAllInvestmentIncome31040Pct: Number((((1484.95 - 310.40) * (1 - 288.46 / 1193.90)) / 14996.91 * 100).toFixed(4)),
      netAllInvestmentIncomeBand: 40,
      note: 'Sealed basis follows Chalet FY2025/FY2026 precedent (finance income is inside Note 24 Other Income, not on P&L face). Note 24 (p.54) interest lines sum to 78.94 (bank deposits 0.76 + corporate bonds 61.14 + security deposit unwinding 14.21 + others 2.83), plus 123.17 net gain on sale of investments + 108.29 AIF income = 310.40 total investment income.',
    },
    ebitdaMargin: 'EBITDA 2,215.39 / Total Income 6,241.90 = 35.492238% (over RevOps 5,923.91 would be 37.3974%, also > 35% rung 90).',
  },
  extractions: extractionChecks,
  businessModel: record.issuer.businessModel,
  notApplicableObservations: naEmission.notApplicableObservations,
  missingObservations: naEmission.missingObservations,
  nilByDisclosureObservations,
  seal: { sealed: sealed.sealed, findings: sealed.findings, sealBlock: sealed.seal },
  outputs,
  dataQuality: quality,
  validationWindow: DEFAULT_WINDOW,
  validation,
  audit,
  admissibility: {
    verdict: 'ADMISSIBLE_VIA_GOVERNED_NON_LEI_EQUIVALENT',
    admissibleStrictLei: validation.admissible,
    admissibleUnderRev6Equivalence: true,
    soleStrictLeiIssue: 'LEI_SHAPE_INVALID',
    cin: 'L55101WB1971PLC028152',
    reason:
      'Strict W11-DF validateObservation flags ONLY LEI_SHAPE_INVALID because Sinclairs Hotels Limited has no GLEIF-issued LEI (confirmed 0 matches on 2026-12-17). All 6 other validation checks and auditSeal pass with 0 issues. Admitted under PA-W11-VER-01 OBSERVATION_RULES[0] ("LEI or equivalent") and Gate Rev 6 via verified CIN + BSE/NSE/CSE filing binding.',
  },
  boundary:
    'Provenance artifact only. Does not mutate verification-state.json or EngineRegistry.ts; consumed by the PA-W11-VER-01 Rev 6 E-06 re-freeze.',
};

const dir = resolve(REPO, ARTIFACT_DIR);
if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
const digest = sha256(Buffer.from(JSON.stringify(artifact), 'utf8'));
writeFileSync(resolve(dir, 'observation.json'), JSON.stringify({ ...artifact, digest }, null, 2) + '\n');

console.log('=== SINCLAIRS-FY2026 extractions ===');
for (const e of extractionChecks) {
  console.log(`  ${e.passed ? 'OK  ' : 'FAIL'} ${e.extractionId.padEnd(24)} ${String(e.value).padStart(18)}  ${e.method}`);
}
console.log('seal:', sealed.sealed, 'recordDigest:', sealed.seal!.recordDigest.slice(0, 16) + '…');
console.log('outputs:', JSON.stringify({ composite: outputs.composite, verdict: outputs.verdict, qualifiedVerdict: outputs.qualifiedVerdict, coverage: outputs.coverage, pillars: outputs.pillars, notApplicable: outputs.notApplicable }));
console.log('validation (strict LEI):', validation.admissible, validation.issues.map((i) => i.code));
console.log('audit:', JSON.stringify(audit));
console.log('notApplicableObservations:', naEmission.notApplicableObservations.map((x) => `${x.field}:${x.genuine}`));
console.log('nilByDisclosureObservations:', nilByDisclosureObservations.map((x) => `${x.field}:${x.reason}`));
console.log('artifact digest:', digest);
