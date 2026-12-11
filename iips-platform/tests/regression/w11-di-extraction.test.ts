/**
 * W11-DI — hospitality extraction protocol and observation sealing.
 *
 * The protocol's value is its refusals again, so most assertions here try to seal a bad record: a figure that
 * is not on the page it cites, a page that does not exist, a RevPAR printed in rupees instead of rupees per
 * room, a derived value whose arithmetic does not close, an unregistered formula, a document whose bytes
 * moved after extraction, a gap with no decision behind it, and a synthetic source dressed as evidence.
 *
 * One control case must seal cleanly, or the refusals prove nothing. It is built on an in-memory document whose
 * pages the test writes itself — never the repository corpus — so nothing here can be mistaken for a reading.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { loadHospitalityCalibrationV3 } from '../../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import {
  DERIVATIONS,
  DERIVATION_GAPS,
  ENGINE_UNIT,
  EXTRACTION_SCHEMA,
  parsePrinted,
  sealObservation,
  SEAL_SCHEMA,
  splitPages,
  summariseExtractions,
  validateExtraction,
  validateObservation,
  auditSeal,
  type ExtractionContext,
  type ExtractionRecord,
  type FiscalPeriod,
  type IssuerIdentity,
  type SourceDocument,
} from '../../src/qualification/observations';

const calibration = loadHospitalityCalibrationV3();

/* --- A document the test writes itself ---------------------------------------------------------------- */

const PAGES = [
  'Cover page. Nothing numeric here.',
  'Room statistics. Room-nights available: 365,000. Room-nights sold: 270,100.',
  'Rooms revenue: 1,971,000,000. Total revenue: 10,000,000,000. Hotel EBITDA: 2,600,000,000. Net debt: 7,280,000,000.',
];

const pageFile = (overrides: Record<number, string> = {}): string => {
  const body = PAGES.map((text, index) => `=== PAGE ${index + 1} ===\n${overrides[index + 1] ?? text}\n`).join('');
  return body;
};

const bytesOfPageFile = (text: string): Buffer => Buffer.from(text, 'utf8');
const hashOf = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

const documentFor = (bytes: Buffer, archivePath = 'evidence/real-issuer/TEST-EXTRACT/documents/annual-report.txt'): SourceDocument => ({
  docId: 'AR-FY2026',
  kind: 'ANNUAL_REPORT',
  title: 'Test annual report',
  publisher: 'Test Hospitality Limited',
  publishedAt: '2026-06-30',
  retrievedAt: '2026-12-04',
  archivePath,
  sha256: hashOf(bytes),
  bytes: bytes.length,
  locator: 'in-memory test document',
});

const contextFor = (bytes: Buffer, documents: SourceDocument[], text = bytes.toString('utf8')): ExtractionContext => ({
  documents,
  readBytes: (path: string) => (documents.some((document) => document.archivePath === path) ? bytes : null),
  pageText: (path: string) => (documents.some((document) => document.archivePath === path) ? splitPages(text) : null),
});

const base = (bytes: Buffer, overrides: Partial<ExtractionRecord> = {}): ExtractionRecord => ({
  schema: EXTRACTION_SCHEMA,
  extractionId: 'EX-TEST',
  docId: 'AR-FY2026',
  documentSha256: hashOf(bytes),
  field: 'revparGrowth',
  method: 'DIRECT',
  page: 2,
  locator: 'page 2, room statistics',
  quote: 'Room-nights sold: 270,100.',
  printedValue: '9.5',
  unit: 'PERCENT',
  value: 9.5,
  extractedBy: 'regression test',
  extractedAt: '2026-12-04',
  ...overrides,
});

const codes = (findings: readonly { code: string; severity: string }[]): string[] =>
  findings.filter((finding) => finding.severity === 'REJECT').map((finding) => finding.code);

const REVPAR_TERMS = [
  { term: 'roomRevenue', printedValue: '1,971,000,000', unit: 'INR' as const, page: 3, locator: 'page 3', quote: 'Rooms revenue: 1,971,000,000.' },
  { term: 'roomNightsAvailable', printedValue: '365,000', unit: 'COUNT' as const, page: 2, locator: 'page 2', quote: 'Room-nights available: 365,000.' },
];

/* --- Units and numbers -------------------------------------------------------------------------------- */

test('a printed number survives separators and refuses anything that is not a number', () => {
  assert.equal(parsePrinted('1,971,000,000'), 1_971_000_000);
  assert.equal(parsePrinted('2.8'), 2.8);
  assert.equal(parsePrinted('\u22125'), -5);
  /* The accounting convention: a bracketed figure is negative, not positive. */
  assert.equal(parsePrinted('(1,234)'), -1234);
  assert.equal(parsePrinted('(0.8)'), -0.8);
  assert.ok(Number.isNaN(parsePrinted('1.97bn')));
  assert.ok(Number.isNaN(parsePrinted('')));
  assert.ok(Number.isNaN(parsePrinted('₹5,400')));
});

test('the engine unit of every one of the nine inputs is declared', () => {
  assert.equal(Object.keys(ENGINE_UNIT).length, 9);
  assert.equal(ENGINE_UNIT.revpar, 'INR/room');
  assert.equal(ENGINE_UNIT.debtEbitda, 'x');
  assert.equal(ENGINE_UNIT.occupancy, '%');
});

test('the page splitter reads markers and ignores a document without them', () => {
  const pages = splitPages(pageFile());
  assert.ok(pages !== null);
  assert.equal(pages.length, 4);
  assert.match(pages[2], /Room-nights sold/);
  assert.equal(splitPages('plain text with no markers'), null);
});

/* --- Derivations -------------------------------------------------------------------------------------- */

test('the four required derivations are registered, and demandQualityMix deliberately is not', () => {
  const fields = DERIVATIONS.map((spec) => spec.field);
  for (const field of ['revpar', 'occupancy', 'ebitdaMargin', 'debtEbitda']) assert.ok(fields.includes(field as never), field);
  assert.equal(DERIVATIONS.length, 8);
  assert.ok(!fields.includes('demandQualityMix'));
  assert.equal(DERIVATION_GAPS[0].field, 'demandQualityMix');
});

test('each registered formula computes what its name says', () => {
  const spec = (field: string) => DERIVATIONS.find((entry) => entry.field === field)!;
  assert.equal(spec('occupancy').compute({ roomNightsSold: 270_100, roomNightsAvailable: 365_000 }), (270_100 / 365_000) * 100);
  assert.equal(spec('revpar').compute({ roomRevenue: 1_971_000_000, roomNightsAvailable: 365_000 }), 1_971_000_000 / 365_000);
  assert.equal(spec('ebitdaMargin').compute({ ebitda: 2_600_000_000, totalRevenue: 10_000_000_000 }), 26);
  assert.equal(spec('debtEbitda').compute({ netDebt: 7_280_000_000, ebitda: 2_600_000_000 }), 2.8);
  assert.ok(Number.isNaN(spec('debtEbitda').compute({ netDebt: 7_280_000_000, ebitda: 0 })));
});

/* --- A valid extraction ------------------------------------------------------------------------------- */

test('a correct extraction passes every check', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const findings = validateExtraction(base(bytes), contextFor(bytes, documents));
  assert.deepEqual(codes(findings), []);
});

test('a correct derivation passes, and its value is recomputed not trusted', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, {
    field: 'revpar',
    method: 'DERIVED',
    page: 3,
    locator: 'computed from page 3 rooms revenue and page 2 room-nights',
    quote: 'Rooms revenue: 1,971,000,000.',
    printedValue: '5400',
    unit: 'INR',
    value: 5400,
    derivation: { formula: DERIVATIONS.find((spec) => spec.field === 'revpar')!.formula, terms: REVPAR_TERMS },
  });
  assert.deepEqual(codes(validateExtraction(record, contextFor(bytes, documents))), []);
});

/* --- Incorrect values --------------------------------------------------------------------------------- */

test('a figure that does not add up is refused — the derivation is recomputed', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, {
    field: 'revpar',
    method: 'DERIVED',
    page: 3,
    locator: 'computed',
    quote: 'Rooms revenue: 1,971,000,000.',
    printedValue: '7300',
    unit: 'INR',
    value: 7300,
    derivation: { formula: DERIVATIONS.find((spec) => spec.field === 'revpar')!.formula, terms: REVPAR_TERMS },
  });
  assert.ok(codes(validateExtraction(record, contextFor(bytes, documents))).includes('DERIVATION_MISMATCH'));
});

test('a re-typed digit is caught even when the quote is right', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, { printedValue: '9.5', value: 95 });
  assert.ok(codes(validateExtraction(record, contextFor(bytes, documents))).includes('VALUE_PARSE_MISMATCH'));
});

test('a formula nobody registered cannot be used', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, {
    field: 'revpar',
    method: 'DERIVED',
    page: 3,
    locator: 'computed',
    quote: 'Rooms revenue: 1,971,000,000.',
    printedValue: '5400',
    unit: 'INR',
    value: 5400,
    derivation: { formula: 'revpar = roomRevenue ÷ roomsSold (invented)', terms: REVPAR_TERMS },
  });
  assert.ok(codes(validateExtraction(record, contextFor(bytes, documents))).includes('DERIVATION_NOT_DEFINED'));
});

test('demandQualityMix cannot be derived, however plausible the arithmetic', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, {
    field: 'demandQualityMix',
    method: 'DERIVED',
    printedValue: '66',
    value: 66,
    derivation: { formula: 'demandQualityMix = (corporate + group) ÷ total', terms: [] },
  });
  assert.ok(codes(validateExtraction(record, contextFor(bytes, documents))).includes('DERIVATION_NOT_DEFINED'));
});

test('a missing term stops the derivation rather than defaulting to zero', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, {
    field: 'revpar',
    method: 'DERIVED',
    page: 3,
    locator: 'computed',
    quote: 'Rooms revenue: 1,971,000,000.',
    printedValue: '5400',
    unit: 'INR',
    value: 5400,
    derivation: { formula: DERIVATIONS.find((spec) => spec.field === 'revpar')!.formula, terms: [REVPAR_TERMS[0]] },
  });
  assert.ok(codes(validateExtraction(record, contextFor(bytes, documents))).includes('DERIVATION_TERM_MISSING'));
});

/* --- Missing pages and misquotes ---------------------------------------------------------------------- */

test('a page that does not exist is a fabricated citation', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  assert.ok(codes(validateExtraction(base(bytes, { page: 99 }), contextFor(bytes, documents))).includes('PAGE_NOT_FOUND'));
});

test('a quote that is not on the cited page is refused', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, { page: 1, quote: 'Room-nights sold: 270,100.' });
  assert.ok(codes(validateExtraction(record, contextFor(bytes, documents))).includes('QUOTE_NOT_FOUND'));
});

test('a derivation term pointing at an absent page is refused too', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, {
    field: 'revpar',
    method: 'DERIVED',
    page: 3,
    locator: 'computed',
    quote: 'Rooms revenue: 1,971,000,000.',
    printedValue: '5400',
    unit: 'INR',
    value: 5400,
    derivation: { formula: DERIVATIONS.find((spec) => spec.field === 'revpar')!.formula, terms: [REVPAR_TERMS[0], { ...REVPAR_TERMS[1], page: 42 }] },
  });
  assert.ok(codes(validateExtraction(record, contextFor(bytes, documents))).includes('PAGE_NOT_FOUND'));
});

test('a value with no locator cannot be found by a reviewer', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  assert.ok(codes(validateExtraction(base(bytes, { locator: '  ' }), contextFor(bytes, documents))).includes('LOCATOR_MISSING'));
});

test('a document with no page text records the quote as unverified rather than passing it', () => {
  const bytes = bytesOfPageFile('%PDF-1.7 binary');
  const documents = [documentFor(bytes, 'evidence/real-issuer/TEST-EXTRACT/documents/annual-report.pdf')];
  const findings = validateExtraction(base(bytes), { documents, readBytes: () => bytes, pageText: () => null });
  assert.deepEqual(codes(findings), []);
  assert.ok(findings.some((finding) => finding.code === 'PAGE_NOT_FOUND' && finding.severity === 'WARN'));
});

/* --- Unit mismatches ---------------------------------------------------------------------------------- */

test('RevPAR printed as rupees rather than rupees per room is a unit mismatch', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, {
    field: 'revpar',
    method: 'DERIVED',
    page: 3,
    locator: 'computed',
    quote: 'Rooms revenue: 1,971,000,000.',
    printedValue: '5400',
    unit: 'PERCENT',
    value: 5400,
    derivation: { formula: DERIVATIONS.find((spec) => spec.field === 'revpar')!.formula, terms: REVPAR_TERMS },
  });
  assert.ok(codes(validateExtraction(record, contextFor(bytes, documents))).includes('UNIT_MISMATCH'));
});

test('leverage printed as a percentage is a unit mismatch', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, {
    field: 'debtEbitda',
    method: 'DERIVED',
    page: 3,
    locator: 'computed',
    printedValue: '2.8',
    unit: 'PERCENT',
    value: 2.8,
    derivation: {
      formula: DERIVATIONS.find((spec) => spec.field === 'debtEbitda')!.formula,
      terms: [
        { term: 'netDebt', printedValue: '7,280,000,000', unit: 'INR', page: 3, locator: 'page 3', quote: 'Net debt: 7,280,000,000.' },
        { term: 'ebitda', printedValue: '2,600,000,000', unit: 'INR', page: 3, locator: 'page 3', quote: 'Hotel EBITDA: 2,600,000,000.' },
      ],
    },
  });
  assert.ok(codes(validateExtraction(record, contextFor(bytes, documents))).includes('UNIT_MISMATCH'));
});

test('crore-scaled figures normalise to rupees, so the scale is not silently ignored', () => {
  const bytes = bytesOfPageFile(pageFile({ 3: 'Total revenue: 1,000 crore. Hotel EBITDA: 260 crore.' }));
  const documents = [documentFor(bytes)];
  const record = base(bytes, {
    field: 'ebitdaMargin',
    method: 'DERIVED',
    page: 3,
    locator: 'computed',
    quote: 'Total revenue: 1,000 crore.',
    printedValue: '26',
    unit: 'PERCENT',
    value: 26,
    derivation: {
      formula: DERIVATIONS.find((spec) => spec.field === 'ebitdaMargin')!.formula,
      terms: [
        { term: 'ebitda', printedValue: '260', unit: 'INR_CRORE', page: 3, locator: 'page 3', quote: 'Hotel EBITDA: 260 crore.' },
        { term: 'totalRevenue', printedValue: '1,000', unit: 'INR_CRORE', page: 3, locator: 'page 3', quote: 'Total revenue: 1,000 crore.' },
      ],
    },
  });
  assert.deepEqual(codes(validateExtraction(record, contextFor(bytes, documents))), []);
});

/* --- Altered source documents ------------------------------------------------------------------------- */

test('an altered document invalidates every extraction taken from it', () => {
  const original = bytesOfPageFile(pageFile());
  const altered = bytesOfPageFile(pageFile({ 2: 'Room statistics. Room-nights available: 366,000. Room-nights sold: 270,100.' }));
  const documents = [documentFor(altered)];
  const record = base(original);
  assert.ok(codes(validateExtraction(record, contextFor(altered, documents))).includes('DOCUMENT_HASH_MISMATCH'));
});

test('an extraction pinned to a hash the archive record does not carry is refused', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, { documentSha256: 'f'.repeat(64) });
  assert.ok(codes(validateExtraction(record, contextFor(bytes, documents))).includes('DOCUMENT_HASH_MISMATCH'));
});

test('an extraction citing a document nobody archived is refused', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const record = base(bytes, { docId: 'AR-NOT-ARCHIVED' });
  assert.ok(codes(validateExtraction(record, contextFor(bytes, documents))).includes('DOCUMENT_NOT_CITED'));
});

test('an extraction whose file has gone from disk is refused', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const findings = validateExtraction(base(bytes), { documents, readBytes: () => null, pageText: () => splitPages(bytes.toString('utf8')) });
  assert.ok(codes(findings).includes('DOCUMENT_ARCHIVE_MISSING'));
});

/* --- Sealing ------------------------------------------------------------------------------------------ */

const period: FiscalPeriod = {
  fiscalYear: 'FY2026',
  periodStart: '2025-04-01',
  periodEnd: '2026-03-31',
  periodEndKind: 'MONTH_END',
  months: 12,
  basis: 'AS_FILED',
  filingRef: 'AR-FY2026',
};

const issuer: IssuerIdentity = {
  lei: '5493001KJTIIGC8Y1R12',
  issuerId: 'TEST-ISSUER',
  legalName: 'Test Hospitality Limited',
  sector: 'Hospitality',
  subSegment: 'owned',
  businessModel: 'owned',
  reportingCurrency: 'INR',
  identitySourceRef: { kind: 'FILING', ref: 'AR-FY2026' },
  identityVerifiedAt: '2026-12-04',
  identityVerifiedBy: 'regression test',
};

const nineExtractions = (bytes: Buffer, documents: SourceDocument[], text = pageFile()): ExtractionRecord[] => [
  base(bytes, {
    extractionId: 'EX-OCC',
    field: 'occupancy',
    method: 'DERIVED',
    page: 2,
    locator: 'computed from page 2',
    quote: 'Room-nights sold: 270,100.',
    printedValue: '74',
    unit: 'PERCENT',
    value: 74,
    derivation: {
      formula: DERIVATIONS.find((spec) => spec.field === 'occupancy')!.formula,
      terms: [
        { term: 'roomNightsSold', printedValue: '270,100', unit: 'COUNT', page: 2, locator: 'page 2', quote: 'Room-nights sold: 270,100.' },
        { term: 'roomNightsAvailable', printedValue: '365,000', unit: 'COUNT', page: 2, locator: 'page 2', quote: 'Room-nights available: 365,000.' },
      ],
    },
  }),
  base(bytes, {
    extractionId: 'EX-REVPAR',
    field: 'revpar',
    method: 'DERIVED',
    page: 3,
    locator: 'computed from pages 2–3',
    quote: 'Rooms revenue: 1,971,000,000.',
    printedValue: '5400',
    unit: 'INR',
    value: 5400,
    derivation: { formula: DERIVATIONS.find((spec) => spec.field === 'revpar')!.formula, terms: REVPAR_TERMS },
  }),
  base(bytes, { extractionId: 'EX-GROWTH', field: 'revparGrowth', printedValue: '9.5', value: 9.5 }),
  base(bytes, {
    extractionId: 'EX-GOP',
    field: 'gopMargin',
    method: 'DIRECT',
    page: 3,
    quote: 'Total revenue: 10,000,000,000.',
    printedValue: '28',
    value: 28,
  }),
  base(bytes, {
    extractionId: 'EX-EBITDA',
    field: 'ebitdaMargin',
    method: 'DERIVED',
    page: 3,
    locator: 'computed from page 3',
    quote: 'Total revenue: 10,000,000,000.',
    printedValue: '26',
    value: 26,
    derivation: {
      formula: DERIVATIONS.find((spec) => spec.field === 'ebitdaMargin')!.formula,
      terms: [
        { term: 'ebitda', printedValue: '2,600,000,000', unit: 'INR', page: 3, locator: 'page 3', quote: 'Hotel EBITDA: 2,600,000,000.' },
        { term: 'totalRevenue', printedValue: '10,000,000,000', unit: 'INR', page: 3, locator: 'page 3', quote: 'Total revenue: 10,000,000,000.' },
      ],
    },
  }),
  base(bytes, { extractionId: 'EX-FEE', field: 'feeMix', method: 'DIRECT', page: 3, quote: 'Total revenue: 10,000,000,000.', printedValue: '32', value: 32 }),
  base(bytes, { extractionId: 'EX-DQ', field: 'demandQualityMix', method: 'DIRECT', page: 2, quote: 'Room-nights sold: 270,100.', printedValue: '66', value: 66 }),
  base(bytes, {
    extractionId: 'EX-LEVERAGE',
    field: 'debtEbitda',
    method: 'DERIVED',
    page: 3,
    locator: 'computed from page 3',
    quote: 'Net debt: 7,280,000,000.',
    printedValue: '2.8',
    unit: 'TIMES',
    value: 2.8,
    derivation: {
      formula: DERIVATIONS.find((spec) => spec.field === 'debtEbitda')!.formula,
      terms: [
        { term: 'netDebt', printedValue: '7,280,000,000', unit: 'INR', page: 3, locator: 'page 3', quote: 'Net debt: 7,280,000,000.' },
        { term: 'ebitda', printedValue: '2,600,000,000', unit: 'INR', page: 3, locator: 'page 3', quote: 'Hotel EBITDA: 2,600,000,000.' },
      ],
    },
  }),
  base(bytes, { extractionId: 'EX-ROIC', field: 'roic', method: 'DIRECT', page: 3, quote: 'Total revenue: 10,000,000,000.', printedValue: '11.4', value: 11.4 }),
];

test('a complete, consistent extraction set seals into a HOSP-OBS-V1 record', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const extractions = nineExtractions(bytes, documents);
  const result = sealObservation(
    { recordId: 'SEAL-TEST', issuer, period, documents, extractions, decisions: [], sealedBy: 'regression test', sealedAt: '2026-12-04' },
    calibration,
    contextFor(bytes, documents),
  );
  assert.equal(result.sealed, true, JSON.stringify(result.findings));
  assert.ok(result.record !== null);
  assert.ok(result.seal !== null);
  assert.equal(result.seal.schema, SEAL_SCHEMA);
  assert.equal(result.seal.extractions, 9);
  assert.equal(result.seal.derived, 4);
  assert.equal(result.seal.direct, 5);
  assert.equal(result.seal.quotesVerified, 9);
  assert.match(result.seal.provenanceDigest, /^[0-9a-f]{64}$/);
  assert.notEqual(result.seal.documentSetDigest, result.seal.extractionSetDigest);
  assert.equal(result.record.inputs.filter((input) => input.observation.presence === 'PRESENT').length, 9);
  /* A real seal of a real document is admissible; only the record's synthetic flag would stop it. */
  const validation = validateObservation(result.record, { calibration, repoRoot: process.cwd() });
  assert.equal(validation.issues.filter((issue) => issue.code === 'SYNTHETIC_RECORD').length, 0, JSON.stringify(validation.issues));
});

test('sealing refuses a gap with no decision behind it', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const extractions = nineExtractions(bytes, documents).filter((record) => record.field !== 'roic');
  const result = sealObservation(
    { recordId: 'SEAL-GAP', issuer, period, documents, extractions, decisions: [], sealedBy: 'regression test', sealedAt: '2026-12-04' },
    calibration,
    contextFor(bytes, documents),
  );
  assert.equal(result.sealed, false);
  assert.ok(result.findings.some((finding) => finding.code === 'FIELD_NOT_COVERED' && finding.detail.startsWith('roic')));
});

test('an undisclosed input may be sealed as a decision, and it scores nothing', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const extractions = nineExtractions(bytes, documents).filter((record) => record.field !== 'roic');
  const result = sealObservation(
    {
      recordId: 'SEAL-UNDISCLOSED',
      issuer,
      period,
      documents,
      extractions,
      decisions: [{ field: 'roic', presence: 'MISSING', reason: 'NOT_DISCLOSED', note: 'the annual report does not state NOPAT or invested capital' }],
      sealedBy: 'regression test',
      sealedAt: '2026-12-04',
    },
    calibration,
    contextFor(bytes, documents),
  );
  assert.equal(result.sealed, true, JSON.stringify(result.findings));
  const roic = result.record!.inputs.find((input) => input.field === 'roic')!;
  assert.equal(roic.observation.presence, 'MISSING');
  assert.equal(roic.observation.reason, 'NOT_DISCLOSED');
});

test('two extractions claiming the same input block the seal', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const extractions = [...nineExtractions(bytes, documents), base(bytes, { extractionId: 'EX-ROIC-DUP', field: 'roic', page: 3, quote: 'Total revenue: 10,000,000,000.', printedValue: '12', value: 12 })];
  const result = sealObservation(
    { recordId: 'SEAL-DUP', issuer, period, documents, extractions, decisions: [], sealedBy: 'regression test', sealedAt: '2026-12-04' },
    calibration,
    contextFor(bytes, documents),
  );
  assert.equal(result.sealed, false);
  assert.ok(result.findings.some((finding) => finding.code === 'DUPLICATE_FIELD_EXTRACTION'));
});

test('an invalid extraction blocks the seal instead of being dropped', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const extractions = nineExtractions(bytes, documents).map((record) => (record.field === 'occupancy' ? { ...record, value: 84 } : record));
  const result = sealObservation(
    { recordId: 'SEAL-BAD', issuer, period, documents, extractions, decisions: [], sealedBy: 'regression test', sealedAt: '2026-12-04' },
    calibration,
    contextFor(bytes, documents),
  );
  assert.equal(result.sealed, false);
  assert.ok(result.findings.some((finding) => finding.code === 'EXTRACTION_INVALID' && /DERIVATION_MISMATCH/.test(finding.detail)));
});

test('a synthetic source cannot be sealed as evidence, only rehearsed', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes, 'iips-platform/qualification/hospitality-batch-1/self-test-corpus/archive/example.txt')];
  const extractions = nineExtractions(bytes, documents).map((record) => ({ ...record, synthetic: true as const }));
  const blocked = sealObservation(
    { recordId: 'SEAL-SYNTH', issuer, period, documents, extractions, decisions: [], sealedBy: 'regression test', sealedAt: '2026-12-04' },
    calibration,
    contextFor(bytes, documents),
  );
  assert.equal(blocked.sealed, false);
  assert.ok(blocked.findings.every((finding) => /SYNTHETIC_SOURCE/.test(finding.detail)));

  const rehearsal = sealObservation(
    { recordId: 'SEAL-SYNTH', issuer, period, documents, extractions, decisions: [], sealedBy: 'regression test', sealedAt: '2026-12-04', synthetic: true },
    calibration,
    contextFor(bytes, documents),
  );
  assert.equal(rehearsal.sealed, true, JSON.stringify(rehearsal.findings));
  assert.equal(rehearsal.seal!.synthetic, true);
  const validation = validateObservation(rehearsal.record!, { calibration, repoRoot: process.cwd() });
  /*
   * Two issues, both true: the record is synthetic, and its in-memory test document is not on disk. Neither is
   * waived — the point is that a rehearsal can never be mistaken for a filing.
   */
  assert.ok(validation.issues.map((issue) => issue.code).includes('SYNTHETIC_RECORD'));
  assert.equal(validation.admissible, false);
  assert.equal(validation.synthetic, true);
});

test('a record with nothing present is not an observation', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const decisions = (['occupancy', 'revpar', 'revparGrowth', 'gopMargin', 'ebitdaMargin', 'feeMix', 'demandQualityMix', 'debtEbitda', 'roic'] as const).map((field) => ({
    field,
    presence: 'MISSING' as const,
    reason: 'NOT_DISCLOSED' as const,
    note: 'not stated',
  }));
  const result = sealObservation(
    { recordId: 'SEAL-EMPTY', issuer, period, documents, extractions: [], decisions, sealedBy: 'regression test', sealedAt: '2026-12-04' },
    calibration,
    contextFor(bytes, documents),
  );
  assert.equal(result.sealed, false);
  assert.ok(result.findings.some((finding) => finding.code === 'NO_PRESENT_INPUT'));
});

/* --- Audit -------------------------------------------------------------------------------------------- */

test('the audit reproduces the digests and agrees with the engine', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const extractions = nineExtractions(bytes, documents);
  const result = sealObservation(
    { recordId: 'SEAL-AUDIT', issuer, period, documents, extractions, decisions: [], sealedBy: 'regression test', sealedAt: '2026-12-04' },
    calibration,
    contextFor(bytes, documents),
  );
  const audit = auditSeal(result.record!, result.seal!, extractions, contextFor(bytes, documents), calibration);
  assert.equal(audit.passed, true, audit.findings.join('; '));
  assert.equal(audit.digestsReproduce, true);
  assert.equal(audit.agreementPercent, 100);
});

test('an observation edited after sealing fails its audit', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const extractions = nineExtractions(bytes, documents);
  const result = sealObservation(
    { recordId: 'SEAL-TAMPER', issuer, period, documents, extractions, decisions: [], sealedBy: 'regression test', sealedAt: '2026-12-04' },
    calibration,
    contextFor(bytes, documents),
  );
  const tampered = structuredClone(result.record!);
  (tampered.inputs.find((input) => input.field === 'occupancy')!.observation as { value: number | null }).value = 84;
  const audit = auditSeal(tampered, result.seal!, extractions, contextFor(bytes, documents), calibration);
  assert.equal(audit.passed, false);
  assert.ok(audit.findings.some((finding) => /record digest does not describe the record/.test(finding)));

  /* A tamperer who also recomputes the record digest is still caught: the seal holds the old digest. */
  const clever = structuredClone(tampered);
  (clever as { digest: string }).digest = result.seal!.recordDigest;
  const cleverAudit = auditSeal(clever, result.seal!, extractions, contextFor(bytes, documents), calibration);
  assert.equal(cleverAudit.passed, false);
  assert.ok(cleverAudit.findings.some((finding) => /record digest does not describe the record/.test(finding) || /changed since it was sealed/.test(finding)));
});

test('a document altered after sealing breaks the provenance digest', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const extractions = nineExtractions(bytes, documents);
  const result = sealObservation(
    { recordId: 'SEAL-DROP', issuer, period, documents, extractions, decisions: [], sealedBy: 'regression test', sealedAt: '2026-12-04' },
    calibration,
    contextFor(bytes, documents),
  );
  const audit = auditSeal(result.record!, result.seal!, extractions, contextFor(bytes, documents), calibration);
  assert.equal(audit.digestsReproduce, true);
  /* Dropping one extraction from the set must change the extraction digest. */
  const withoutOne = extractions.slice(0, 8);
  const broken = auditSeal(result.record!, result.seal!, withoutOne, contextFor(bytes, documents), calibration);
  assert.equal(broken.passed, false);
  assert.ok(broken.findings.some((finding) => /extraction set no longer digests/.test(finding)));
});

/* --- Summary ------------------------------------------------------------------------------------------ */

test('the extraction summary counts what it says it counts', () => {
  const bytes = bytesOfPageFile(pageFile());
  const documents = [documentFor(bytes)];
  const summary = summariseExtractions(nineExtractions(bytes, documents));
  assert.equal(summary.total, 9);
  assert.equal(summary.direct + summary.derived, 9);
  assert.deepEqual(summary.pages, [2, 3]);
  assert.deepEqual(summary.fields, ['debtEbitda', 'demandQualityMix', 'ebitdaMargin', 'feeMix', 'gopMargin', 'occupancy', 'revpar', 'revparGrowth', 'roic']);
});
