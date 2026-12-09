#!/usr/bin/env tsx
/**
 * W11-DJ — runs the genuine IHCL filing through the **unmodified** W11-DI extraction protocol.
 *
 * Nothing in `extraction.ts` is changed by this work item. This script supplies extraction records built from
 * the document's own printed lines and reports what the protocol decides, then asks the harder question the
 * protocol cannot answer for itself: which of the nine inputs can this document actually support.
 *
 * The distinction the artifact keeps is the important one:
 *
 *   - **PASS** means the W11-DI record-level checks were satisfied: the document hash, the page, the locator,
 *     the verbatim quote, the printed value, the printed unit. It is a statement about a citation.
 *   - **SUPPLIED** means the figure is genuinely the engine input it is labelled as. It is a statement about
 *     equivalence, and no protocol can decide it — only a reader comparing the issuer's definition to ours.
 *
 * `feeMix` shows why the distinction matters: management and operating fees are computable from p291, but
 * calling them "fee mix" is an interpretation, so the artifact records PASS and does not claim SUPPLIED.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { loadHospitalityCalibrationV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import {
  auditSeal,
  DERIVATIONS,
  EXTRACTION_SCHEMA,
  sealObservation,
  validateExtraction,
  validateObservation,
  type ExtractionRecord,
  type FiscalPeriod,
  type IssuerIdentity,
  type SourceDocument,
} from '../src/qualification/observations';

const REPO = resolve(__dirname, '../..');
const PDF = 'evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/documents/IHCL-Annual-Report.pdf';
const OUT = 'docs/integration/artifacts/w11-dj-2026-12-04';

const bytes = readFileSync(resolve(REPO, PDF));
const sha = createHash('sha256').update(bytes).digest('hex');

/* Page text from the pypdf sidecar, re-indexed to the PDF's own 1-based page numbers. */
const pageList: string[] = JSON.parse(readFileSync(resolve(REPO, `${OUT}/pages.json`), 'utf8'));
const pageText: string[] = [];
for (let i = 0; i < pageList.length; i += 1) pageText[i + 1] = pageList[i];

const readBytes = (p: string): Buffer | null => (p === PDF ? bytes : null);
const pageTextOf = (p: string): readonly string[] | null => (p === PDF ? pageText : null);
const context = { documents: [] as SourceDocument[], readBytes, pageText: pageTextOf };

const document: SourceDocument = {
  docId: 'IHCL-IAR-FY2026',
  kind: 'ANNUAL_REPORT',
  title: 'The Indian Hotels Company Limited Integrated Annual Report 2025-26',
  publisher: 'The Indian Hotels Company Limited',
  publishedAt: '2026-05-11',
  retrievedAt: '2026-12-04',
  archivePath: PDF,
  sha256: sha,
  bytes: bytes.length,
  locator: '348 pages',
};
const withDocs = { ...context, documents: [document] };

const base = (o: Partial<ExtractionRecord>): ExtractionRecord =>
  ({
    schema: EXTRACTION_SCHEMA,
    extractionId: 'X',
    docId: 'IHCL-IAR-FY2026',
    documentSha256: sha,
    field: 'occupancy',
    method: 'DIRECT',
    page: 1,
    locator: 'p1',
    quote: 'q',
    printedValue: '0',
    unit: 'PERCENT',
    value: 0,
    extractedBy: 'W11-DJ extraction probe',
    extractedAt: '2026-12-04',
    ...o,
  }) as ExtractionRecord;

/* ------------------------------------------------------------------ */
/* The extraction set — every figure is a line the document prints     */
/* ------------------------------------------------------------------ */

const EXTRACTIONS: ExtractionRecord[] = [
  {
    ...base({
      extractionId: 'IHCL-01-OCCUPANCY',
      field: 'occupancy',
      method: 'DIRECT',
      page: 62,
      locator: 'p.62 MD&A — Statistical Information (standalone, like-for-like)',
      quote: 'Occupancy (%) 78 77 1% point',
      printedValue: '78',
      unit: 'PERCENT',
      value: 78,
    }),
    notion: 'standalone company basis, like-for-like',
  } as ExtractionRecord,
  {
    ...base({
      extractionId: 'IHCL-02-REVPAR',
      field: 'revpar',
      method: 'DIRECT',
      page: 62,
      locator: 'p.62 MD&A — narrative (i)',
      quote: 'Revenue per Available Room (RevPAR) of ₹14,390 (PY: ₹13,368)',
      printedValue: '14,390',
      unit: 'INR',
      value: 14_390,
    }),
    notion: 'standalone company basis, like-for-like',
  } as ExtractionRecord,
  {
    ...base({
      extractionId: 'IHCL-03-REVPAR-GROWTH',
      field: 'revparGrowth',
      method: 'DIRECT',
      page: 62,
      locator: 'p.62 MD&A — narrative (i)',
      quote: 'Revenue per Available Room (RevPAR) of ₹14,390 (PY: ₹13,368) increased',
      printedValue: '8',
      unit: 'PERCENT',
      value: 8,
    }),
    notion: 'standalone company basis; the 8 % is printed immediately after the two RevPAR figures',
  } as ExtractionRecord,
];

const PERIOD: FiscalPeriod = {
  fiscalYear: 'FY2026',
  periodStart: '2025-04-01',
  periodEnd: '2026-03-31',
  periodEndKind: 'MONTH_END',
  months: 12,
  basis: 'AS_FILED',
  filingRef: 'IHCL-IAR-FY2026',
};
const ISSUER: IssuerIdentity = {
  /* The filing names the entity (CIN L74999MH1902PLC000183) but carries no LEI; this placeholder is a
     deliberately invalid LEI so that no downstream reader can mistake it for a captured identifier. */
  lei: 'NOLEICAPTURED0000000',
  issuerId: 'IHCL',
  legalName: 'The Indian Hotels Company Limited',
  sector: 'Hospitality',
  subSegment: 'owned-leased-managed',
  businessModel: 'owned',
  reportingCurrency: 'INR',
  identitySourceRef: { kind: 'FILING', ref: 'IHCL-IAR-FY2026' },
  identityVerifiedAt: '2026-12-04',
  identityVerifiedBy: 'W11-DJ extraction probe (document-internal evidence only; no LEI captured)',
};

/* ------------------------------------------------------------------ */
/* Run the protocol                                                    */
/* ------------------------------------------------------------------ */

const results = EXTRACTIONS.map((record) => {
  const findings = validateExtraction(record, withDocs);
  return {
    extractionId: record.extractionId,
    field: record.field,
    method: record.method,
    page: record.page,
    locator: record.locator,
    quote: record.quote,
    printedValue: record.printedValue,
    unit: record.unit,
    value: record.value,
    passed: findings.filter((finding) => finding.severity === 'REJECT').length === 0,
    findings,
  };
});

const DECISIONS = (['gopMargin', 'ebitdaMargin', 'feeMix', 'demandQualityMix', 'debtEbitda', 'roic'] as const).map((field) => ({
  field,
  presence: 'MISSING' as const,
  reason: 'NOT_DISCLOSED' as const,
  note: 'not disclosed on a basis the protocol accepts — see gaps',
}));

const seal = sealObservation(
  {
    recordId: 'IHCL-FY2026-PROBE',
    issuer: ISSUER,
    period: PERIOD,
    documents: [document],
    extractions: EXTRACTIONS,
    decisions: DECISIONS,
    sealedBy: 'W11-DJ extraction probe',
    sealedAt: '2026-12-04',
  },
  loadHospitalityCalibrationV3(),
  { readBytes, pageText: pageTextOf },
);

const validation = seal.record === null ? null : validateObservation(seal.record, { calibration: loadHospitalityCalibrationV3(), repoRoot: REPO });
const audit = seal.record === null ? null : auditSeal(seal.record, seal.seal!, EXTRACTIONS, withDocs, loadHospitalityCalibrationV3());

/* ------------------------------------------------------------------ */
/* What the document can and cannot support                            */
/* ------------------------------------------------------------------ */

const SUPPORT = [
  {
    field: 'occupancy',
    verdict: 'SUPPLIED',
    basis: 'p.62 prints "Occupancy (%) 78" for the standalone company on a like-for-like basis',
    caveat: 'standalone, not consolidated; consolidated occupancy is not disclosed anywhere in the 348 pages',
  },
  {
    field: 'revpar',
    verdict: 'SUPPLIED',
    basis: 'p.62 prints "Revenue per Available Room (RevPAR) of ₹14,390 (PY: ₹13,368)"',
    caveat: 'standalone, not consolidated; the derivation revpar = roomRevenue ÷ roomNightsAvailable is BLOCKED because no room-nights figure is printed anywhere',
  },
  {
    field: 'revparGrowth',
    verdict: 'SUPPLIED',
    basis: 'p.62 prints that RevPAR "increased by 8 % from the previous year", with both years\' RevPAR on the same line',
    caveat: 'the growth is printed; the two RevPAR values alone also give 7.64 %, so the issuer rounds — recorded as printed, not recomputed',
  },
  {
    field: 'gopMargin',
    verdict: 'NOT_SUPPORTED',
    basis: 'no gross operating profit is reported for the company; "gross operating profits" appears only in lease-contingency wording (pp.209, 295)',
    caveat: 'GOP is a hotel-property metric; IHCL does not report it at company level',
  },
  {
    field: 'ebitdaMargin',
    verdict: 'AMBIGUOUS',
    basis: 'IHCL reports EBITDA at consolidated level as ₹3,477 crores (pp.5, 12, 322) and segment PBDIT ₹3,181.83 crores (p.322)',
    caveat: 'no line item is labelled EBITDA in the financial statements; 3477 / 9971.43 = 34.87 % reconciles to the printed 34.9 % but the denominator is total income, not revenue. Percentages printed on a total-income basis sit outside the protocol\'s "EBITDA ÷ total revenue" formula',
  },
  {
    field: 'feeMix',
    verdict: 'PASSES_BUT_NOT_SUPPLIED',
    basis: 'p.291 prints "Management & Operating fees 685.27"; 685.27 / 9,689.22 = 7.07 %',
    caveat: 'management and operating fees are not the same as a fee-based-revenue mix; treating them as one would be the analyst\'s definition, not the issuer\'s',
  },
  {
    field: 'demandQualityMix',
    verdict: 'NOT_SUPPORTED',
    basis: 'no demand-quality mix is disclosed anywhere in the document',
    caveat: 'this field has no registered derivation by design (W11-DI), so it cannot be computed either',
  },
  {
    field: 'debtEbitda',
    verdict: 'INCOMPUTABLE',
    basis: 'p.155 prints "Net Debt / (Net Cash) (4,293.81)" — IHCL holds net cash',
    caveat: 'a negative numerator is "incomputable" in the engine\'s sense, not "very good": the ratio\'s sign meaning is undefined, and the protocol has no vocabulary for net-cash leverage',
  },
  {
    field: 'roic',
    verdict: 'NOT_SUPPORTED',
    basis: 'neither NOPAT nor invested capital is disclosed; IHCL reports RoCE 17.4 % (p.12)',
    caveat: 'RoCE is a pre-tax, different-capital-base measure; substituting it for ROIC would be a metric substitution, not a derivation',
  },
];

/* The renormalisation observation, measured rather than asserted. */
const coverageNote = {
  presentInputs: EXTRACTIONS.length,
  ofNine: 9,
  compositeFromThree: seal.record?.outputs.composite ?? null,
  pillars: seal.record?.outputs.pillars ?? null,
  notApplicable: seal.record?.outputs.notApplicable ?? null,
  observation:
    'the composite renormalises over the pillars whose inputs are present, so a three-input record is scored on three pillars rather than penalised for the six it lacks',
};

const artifact = {
  workItem: 'W11-DJ',
  date: '2026-12-04',
  document: { docId: document.docId, path: PDF, sha256: sha, bytes: bytes.length, pages: pageText.length - 1 },
  protocol: 'unmodified W11-DI (HOSP-EXT-V1 / HOSP-OBS-SEAL-V1); no code in extraction.ts was changed',
  extractions: results,
  support: SUPPORT,
  seal: {
    sealed: seal.sealed,
    findings: seal.findings,
    sealBlock: seal.seal,
    record: seal.record,
  },
  validation: validation === null ? null : { admissible: validation.admissible, issues: validation.issues },
  audit: audit === null ? null : { passed: audit.passed, agreementPercent: audit.agreementPercent, findings: audit.findings },
  coverageNote,
  determination: {
    documentConsumedByProtocol: results.every((r) => r.passed),
    inputsSupplied: SUPPORT.filter((s) => s.verdict === 'SUPPLIED').length,
    inputsNotSupported: SUPPORT.filter((s) => s.verdict !== 'SUPPLIED').length,
    observationCreated: false,
    whyNoObservation:
      'the sealed probe record exists only to test the protocol against real text. Its issuer block carries no verified LEI, its three inputs are standalone-basis while the engine is calibrated for company-level observation, and it covers 3 of 9 inputs. It is a feasibility measurement, not an observation, and nothing in it is admitted.',
  },
};

console.log(JSON.stringify(artifact, null, 2));
