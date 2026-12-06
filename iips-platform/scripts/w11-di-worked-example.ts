#!/usr/bin/env tsx
/**
 * W11-DI — the worked example: one document, nine extractions, one sealed record.
 *
 * ## Why the example is synthetic, and why that is the honest choice
 *
 * There is no genuine hospitality document anywhere in this repository, and none can be obtained: `W11-DG`
 * showed every issuer and regulator source refuses the connection, and `W11-DH` reports 0 documents supplied.
 * The alternative to a synthetic worked example is no worked example at all — or, far worse, a plausible one
 * with invented coat-of-paint provenance.
 *
 * So the example runs on `synthetic-paginated-annual-report.txt`, a fixture written for this purpose. It is
 * marked `synthetic: true` at every level — document, extraction, record — and `validateObservation` rejects
 * the sealed record with `SYNTHETIC_RECORD` and nothing else. **The rejection is the deliverable**: it proves
 * the protocol executes end to end while guaranteeing that not one figure from it can ever be counted.
 *
 * ## What it demonstrates
 *
 *  - seven inputs derived from printed figures through registered formulas, two read directly;
 *  - every figure pinned to a document hash, a page, a locator and a verbatim quote that is machine-checked
 *    against the page text;
 *  - a seal binding documents, extractions, record and provenance into three digests;
 *  - independent recomputation that agrees exactly, and a record that would be a real observation except for
 *    the one flag that disqualifies it.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { loadHospitalityCalibrationV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import {
  artifactDigest,
  auditSeal,
  DERIVATIONS,
  DERIVATION_GAPS,
  DERIVATION_TOLERANCE,
  ENGINE_UNIT,
  EXTRACTION_SCHEMA,
  parsePrinted,
  sealObservation,
  SEAL_SCHEMA,
  splitPages,
  summariseExtractions,
  UNIT_TABLE,
  validateExtraction,
  validateObservation,
  type ExtractionRecord,
  type FiscalPeriod,
  type IssuerIdentity,
  type SourceDocument,
} from '../src/qualification/observations';

const REPO = resolve(__dirname, '../..');
const ARCHIVE = 'iips-platform/qualification/hospitality-batch-1/self-test-corpus/archive/synthetic-paginated-annual-report.txt';
const OUT = 'docs/integration/artifacts/w11-di-2026-12-04';
const SEALED_AT = '2026-12-04';
const EXTRACTED_AT = '2026-12-04';

const calibration = loadHospitalityCalibrationV3();
const bytes = readFileSync(resolve(REPO, ARCHIVE));
const sha = createHash('sha256').update(bytes).digest('hex');
const pages = splitPages(bytes.toString('utf8'));
if (pages === null) throw new Error('the fixture lost its page markers');

const document: SourceDocument = {
  docId: 'ST-PAGINATED-AR-FY2026',
  kind: 'ANNUAL_REPORT',
  title: 'Synthetic paginated annual report (self-test)',
  publisher: 'IIPS self-test corpus',
  publishedAt: '2026-06-30',
  retrievedAt: '2026-12-04',
  archivePath: ARCHIVE,
  sha256: sha,
  bytes: bytes.length,
  locator: 'synthetic pages 12–14',
};

const period: FiscalPeriod = {
  fiscalYear: 'FY2026',
  periodStart: '2025-04-01',
  periodEnd: '2026-03-31',
  periodEndKind: 'MONTH_END',
  months: 12,
  basis: 'AS_FILED',
  filingRef: document.docId,
};

const issuer: IssuerIdentity = {
  lei: 'SYNTHETICFIXTURE0001',
  issuerId: 'FIXTURE-W11-DI',
  legalName: 'Synthetic Fixture Issuer (not a real company)',
  sector: 'Hospitality',
  subSegment: 'fixture',
  businessModel: 'owned',
  reportingCurrency: 'INR',
  identitySourceRef: { kind: 'FILING', ref: document.docId },
  identityVerifiedAt: '2026-12-04',
  identityVerifiedBy: 'W11-DI worked example (synthetic)',
};

/* The figures are read from the page markers below, not typed: the quotes are the source of truth. */
const line = (page: number, startsWith: string): string => {
  const text = pages[page];
  const found = text.split('\n').find((entry) => entry.trim().startsWith(startsWith));
  if (found === undefined) throw new Error(`the fixture no longer prints "${startsWith}" on page ${page}`);
  return found.trim();
};

const extraction = (input: {
  id: string;
  field: ExtractionRecord['field'];
  method: ExtractionRecord['method'];
  page: number;
  locator: string;
  quote?: string;
  printedValue: string;
  unit: ExtractionRecord['unit'];
  value: number;
  terms?: ExtractionRecord['derivation'];
}): ExtractionRecord => ({
  schema: EXTRACTION_SCHEMA,
  extractionId: input.id,
  docId: document.docId,
  documentSha256: sha,
  field: input.field,
  method: input.method,
  page: input.page,
  locator: input.locator,
  quote: input.quote ?? line(input.page, 'Segment performance'),
  printedValue: input.printedValue,
  unit: input.unit,
  value: input.value,
  ...(input.terms === undefined ? {} : { derivation: input.terms }),
  extractedBy: 'W11-DI worked example (synthetic)',
  extractedAt: EXTRACTED_AT,
  synthetic: true,
});

const formulaOf = (field: ExtractionRecord['field']): string => DERIVATIONS.find((spec) => spec.field === field)?.formula ?? '';

const roomNightsSold = { term: 'roomNightsSold', printedValue: '270,100', unit: 'COUNT' as const, page: 12, locator: 'page 12, room statistics', quote: line(12, 'Room-nights sold') };
const roomNightsAvailable = { term: 'roomNightsAvailable', printedValue: '365,000', unit: 'COUNT' as const, page: 12, locator: 'page 12, room statistics', quote: line(12, 'Room-nights available') };
const roomRevenue = { term: 'roomRevenue', printedValue: '1,971,000,000', unit: 'INR' as const, page: 12, locator: 'page 12, rooms revenue', quote: line(12, 'Rooms revenue') };
const totalRevenue = { term: 'totalRevenue', printedValue: '10,000,000,000', unit: 'INR' as const, page: 13, locator: 'page 13, statement of profit and loss', quote: line(13, 'Total revenue') };
const ebitda = { term: 'ebitda', printedValue: '2,600,000,000', unit: 'INR' as const, page: 13, locator: 'page 13, EBITDA line', quote: line(13, 'Hotel EBITDA') };
const gop = { term: 'grossOperatingProfit', printedValue: '2,800,000,000', unit: 'INR' as const, page: 13, locator: 'page 13, GOP line', quote: line(13, 'Gross operating profit') };
const feeRevenue = { term: 'feeBasedRevenue', printedValue: '3,200,000,000', unit: 'INR' as const, page: 13, locator: 'page 13, fee-based revenue line', quote: line(13, 'Fee-based revenue') };
const netDebt = { term: 'netDebt', printedValue: '7,280,000,000', unit: 'INR' as const, page: 13, locator: 'page 13, net debt line', quote: line(13, 'Net debt') };
const nopat = { term: 'nopat', printedValue: '1,140,000,000', unit: 'INR' as const, page: 13, locator: 'page 13, NOPAT line', quote: line(13, 'NOPAT') };
const investedCapital = { term: 'investedCapital', printedValue: '10,000,000,000', unit: 'INR' as const, page: 13, locator: 'page 13, invested capital line', quote: line(13, 'Invested capital') };

const extractions: ExtractionRecord[] = [
  extraction({ id: 'EX-01-OCCUPANCY', field: 'occupancy', method: 'DERIVED', page: 12, locator: 'computed from page 12 room statistics', printedValue: '74.0', unit: 'PERCENT', value: 74, terms: { formula: formulaOf('occupancy'), terms: [roomNightsSold, roomNightsAvailable] } }),
  extraction({ id: 'EX-02-REVPAR', field: 'revpar', method: 'DERIVED', page: 12, locator: 'computed from page 12 rooms revenue and room-nights', printedValue: '5400', unit: 'INR', value: 5400, terms: { formula: formulaOf('revpar'), terms: [roomRevenue, roomNightsAvailable] } }),
  extraction({ id: 'EX-03-REVPAR-GROWTH', field: 'revparGrowth', method: 'DIRECT', page: 14, locator: 'page 14, key performance indicators', quote: line(14, 'RevPAR growth'), printedValue: '9.5', unit: 'PERCENT', value: 9.5 }),
  extraction({ id: 'EX-04-GOP-MARGIN', field: 'gopMargin', method: 'DERIVED', page: 13, locator: 'computed from page 13 GOP and total revenue', quote: line(13, 'Consolidated statement'), printedValue: '28', unit: 'PERCENT', value: 28, terms: { formula: formulaOf('gopMargin'), terms: [gop, totalRevenue] } }),
  extraction({ id: 'EX-05-EBITDA-MARGIN', field: 'ebitdaMargin', method: 'DERIVED', page: 13, locator: 'computed from page 13 EBITDA and total revenue', quote: line(13, 'Consolidated statement'), printedValue: '26', unit: 'PERCENT', value: 26, terms: { formula: formulaOf('ebitdaMargin'), terms: [ebitda, totalRevenue] } }),
  extraction({ id: 'EX-06-FEE-MIX', field: 'feeMix', method: 'DERIVED', page: 13, locator: 'computed from page 13 fee-based revenue and total revenue', quote: line(13, 'Consolidated statement'), printedValue: '32', unit: 'PERCENT', value: 32, terms: { formula: formulaOf('feeMix'), terms: [feeRevenue, totalRevenue] } }),
  extraction({ id: 'EX-07-DEMAND-QUALITY', field: 'demandQualityMix', method: 'DIRECT', page: 14, locator: 'page 14, key performance indicators', quote: line(14, 'Demand quality mix'), printedValue: '66', unit: 'PERCENT', value: 66 }),
  extraction({ id: 'EX-08-DEBT-EBITDA', field: 'debtEbitda', method: 'DERIVED', page: 13, locator: 'computed from page 13 net debt and EBITDA', quote: line(13, 'Consolidated statement'), printedValue: '2.8', unit: 'TIMES', value: 2.8, terms: { formula: formulaOf('debtEbitda'), terms: [netDebt, ebitda] } }),
  extraction({ id: 'EX-09-ROIC', field: 'roic', method: 'DERIVED', page: 13, locator: 'computed from page 13 NOPAT and invested capital', quote: line(13, 'Consolidated statement'), printedValue: '11.4', unit: 'PERCENT', value: 11.4, terms: { formula: formulaOf('roic'), terms: [nopat, investedCapital] } }),
];

const context = {
  readBytes: (relativePath: string) => {
    try {
      return readFileSync(resolve(REPO, relativePath));
    } catch {
      return null;
    }
  },
  pageText: (relativePath: string) => {
    try {
      return splitPages(readFileSync(resolve(REPO, relativePath), 'utf8'));
    } catch {
      return null;
    }
  },
};

/*
 * `extractions` stays byte-for-byte what was sealed — the extraction-set digest is taken over it. `readings`
 * rides alongside with the validator's verdict on each record, so a reader can see the quote and the check.
 */
const readings = extractions.map((record) => ({
  extractionId: record.extractionId,
  field: record.field,
  findings: validateExtraction(record, { documents: [document], ...context }),
}));

const sealResult = sealObservation(
  {
    recordId: 'ST-SEALED-OWNED-FY2026',
    issuer,
    period,
    documents: [document],
    extractions,
    decisions: [],
    sealedBy: 'W11-DI worked example (synthetic)',
    sealedAt: SEALED_AT,
    synthetic: true,
  },
  calibration,
  context,
);

if (!sealResult.sealed || sealResult.record === null || sealResult.seal === null) {
  console.error('the worked example failed to seal:', sealResult.findings);
  process.exit(1);
}

const validation = validateObservation(sealResult.record, { calibration, repoRoot: REPO });
const audit = auditSeal(sealResult.record, sealResult.seal, extractions, { documents: [document], ...context }, calibration);

const protocolBody = {
  workItem: 'W11-DI',
  date: '2026-12-04',
  extractionSchema: EXTRACTION_SCHEMA,
  sealSchema: SEAL_SCHEMA,
  units: UNIT_TABLE,
  engineUnits: ENGINE_UNIT,
  derivations: DERIVATIONS.map((spec) => ({
    field: spec.field,
    formula: spec.formula,
    expression: spec.expression,
    terms: spec.terms,
    outputUnit: spec.outputUnit,
    note: spec.note,
  })),
  derivationGaps: DERIVATION_GAPS,
  tolerances: { derivation: DERIVATION_TOLERANCE, unitScale: 1e-9 },
  rules: [
    'an input is present only when an extraction pins a document hash, a page, a locator and a verbatim quote',
    'a derived input must name a registered formula and quote every term it uses',
    'an absent input carries a decision from the IID-0 vocabulary; a gap with no decision blocks sealing',
    'a quote is machine-checked against page text when the document has any, and recorded as unverified when it does not',
    'no derivation exists for demandQualityMix, and a derived value for it is refused',
    'sealing writes a record digest, a document-set digest, an extraction-set digest and a provenance digest binding all three',
  ],
};

const workedExampleBody = {
  workItem: 'W11-DI',
  date: '2026-12-04',
  purpose:
    'executable proof that the extraction protocol and the sealing procedure run end to end, on a document that can never count as evidence',
  document: {
    docId: document.docId,
    archivePath: document.archivePath,
    sha256: document.sha256,
    bytes: document.bytes,
    pages: Object.keys(pages).length,
    synthetic: true,
  },
  extractions,
  extractionFindings: readings,
  summary: summariseExtractions(extractions),
  seal: sealResult.seal,
  record: sealResult.record,
  validation: { admissible: validation.admissible, issues: validation.issues, synthetic: validation.synthetic },
  audit: {
    passed: audit.passed,
    agreementPercent: audit.agreementPercent,
    digestsReproduce: audit.digestsReproduce,
    engineAgrees: audit.engineAgrees,
    findings: audit.findings,
  },
  determination: {
    mechanismWorks: sealResult.sealed && audit.passed,
    countsAsEvidence: false,
    reason: 'the source document is a synthetic self-test fixture; validateObservation rejects the record with SYNTHETIC_RECORD and nothing else, which is exactly the intended result',
    admissibleObservationsAdded: 0,
  },
};

const protocol = { ...protocolBody, digest: artifactDigest(protocolBody) };
const workedExample = { ...workedExampleBody, digest: artifactDigest(workedExampleBody) };

mkdirSync(resolve(REPO, OUT), { recursive: true });
writeFileSync(resolve(REPO, `${OUT}/protocol.json`), `${JSON.stringify(protocol, null, 2)}\n`, 'utf8');
writeFileSync(resolve(REPO, `${OUT}/worked-example.json`), `${JSON.stringify(workedExample, null, 2)}\n`, 'utf8');

console.log(`protocol      ${protocol.digest}`);
console.log(`worked        ${workedExample.digest}`);
console.log(`sealed        ${sealResult.sealed} · ${sealResult.seal.extractions} extractions (${sealResult.seal.derived} derived, ${sealResult.seal.direct} direct)`);
console.log(`quotes        ${sealResult.seal.quotesVerified} verified against page text · ${sealResult.seal.quotesUnverified} unverified`);
console.log(`validation    ${validation.admissible ? 'ADMISSIBLE' : 'INADMISSIBLE'} — ${validation.issues.map((issue) => issue.code).join(', ') || 'none'}`);
console.log(`audit         ${audit.passed ? 'AGREES' : 'DISAGREES'} · ${String(audit.agreementPercent)}% · digests ${audit.digestsReproduce ? 'reproduce' : 'drifted'}`);
console.log(`evidence      none — synthetic fixture, 0 admissible observations added`);
for (const reading of readings) {
  if (reading.findings.filter((finding) => finding.severity === 'REJECT').length > 0) console.error(`  ${reading.extractionId}: ${reading.findings.map((finding) => finding.code).join(', ')}`);
}
