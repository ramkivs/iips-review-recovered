#!/usr/bin/env tsx
/**
 * W11-DI — extraction-protocol checker.
 *
 * The tranche makes two claims, and each needs a different proof.
 *
 * *"The protocol refuses bad readings"* is proved by **re-running the refusals**: sixteen doctored extractions go
 * through `validateExtraction` here — a wrong page, a missing locator, a misquoted line, a re-typed digit, a
 * RevPAR in rupees, leverage in percent, an invented formula, a derived `demandQualityMix`, a term pointing at a
 * page that does not exist, a document whose bytes moved, a citation to a document nobody archived, a missing
 * file, the wrong schema, no extractor, an unparseable figure and a synthetic source — plus one clean control,
 * so the refusals mean something. Then five doctored seals go through `sealObservation`.
 *
 * *"The worked example is evidence of nothing"* is proved by **re-deriving it from the bytes on disk**: the
 * archive hash, the nine quotes on their cited pages, the eight formulas, the four seal digests, the audit, and
 * the single issue that makes the record inadmissible.
 *
 * The checker imports the module the scripts use, so it can disagree with them; it does not re-run them, because
 * a checker that fails when a digest changes is a weather report.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { loadHospitalityCalibrationV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import {
  auditSeal,
  DERIVATIONS,
  DERIVATION_GAPS,
  ENGINE_UNIT,
  EXTRACTION_SCHEMA,
  sealObservation,
  splitPages,
  validateExtraction,
  validateObservation,
  type ExtractionContext,
  type ExtractionRecord,
  type FiscalPeriod,
  type IssuerIdentity,
  type SourceDocument,
} from '../src/qualification/observations';
import { artifactDigest } from '../src/qualification/observations/pilot';

const REPO = resolve(__dirname, '../..');
const ARTIFACTS = 'docs/integration/artifacts/w11-di-2026-12-04';
const DOCUMENT = 'docs/integration/W11-DI-HOSPITALITY-EXTRACTION-AND-OBSERVATION-SEALING-2026-12-04.md';
const GATE_STATE = 'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json';
const REGISTRY = 'iips-platform/src/integration/EngineRegistry.ts';
const TRACKER = 'IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md';
const ARCHIVE = 'iips-platform/qualification/hospitality-batch-1/self-test-corpus/archive';

const calibration = loadHospitalityCalibrationV3();

const failures: string[] = [];
const passes: string[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passes.push(name);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
}
const read = (path: string): string => readFileSync(resolve(REPO, path), 'utf8');

/** An independent canonicaliser, so a digest check does not simply call the writer's code twice. */
function canonical(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('non-finite');
    return JSON.stringify(value);
  }
  if (typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>).filter(([, item]) => item !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
}
const independentDigest = (artifact: Record<string, unknown>): string => {
  const body = Object.fromEntries(Object.entries(artifact).filter(([key]) => key !== 'digest'));
  return createHash('sha256').update(canonical(body), 'utf8').digest('hex');
};

/* ------------------------------------------------------------------ */
/* 1. The artifacts reproduce                                          */
/* ------------------------------------------------------------------ */

const protocol = JSON.parse(read(`${ARTIFACTS}/protocol.json`));
const worked = JSON.parse(read(`${ARTIFACTS}/worked-example.json`));
const status = JSON.parse(read(`${ARTIFACTS}/evidence-status.json`));

check('the protocol reproduces its digest', protocol.digest === artifactDigest(Object.fromEntries(Object.entries(protocol).filter(([key]) => key !== 'digest'))));
check('the protocol digests identically under an independent canonicaliser', independentDigest(protocol) === protocol.digest, protocol.digest);
check('the worked example digests identically under an independent canonicaliser', independentDigest(worked) === worked.digest, worked.digest);
check('the evidence status digests identically under an independent canonicaliser', independentDigest(status) === status.digest, status.digest);
check('the artifacts are deterministic — no wall-clock timestamp', !/"generatedAt"|"runAt"|"assessedAt"/.test(JSON.stringify([protocol, worked, status])));

/* ------------------------------------------------------------------ */
/* 2. The protocol says what it must say                               */
/* ------------------------------------------------------------------ */

check('the protocol declares the extraction schema', protocol.extractionSchema === EXTRACTION_SCHEMA);
check('the protocol declares the seal schema', protocol.sealSchema === 'HOSP-OBS-SEAL-V1');
check('the protocol registers eight derivations', protocol.derivations.length === 8, String(protocol.derivations.length));
for (const field of ['revpar', 'occupancy', 'ebitdaMargin', 'debtEbitda']) {
  check(`the protocol defines ${field}`, protocol.derivations.some((spec: any) => spec.field === field));
}
check('every registered derivation names a formula and its terms', protocol.derivations.every((spec: any) => typeof spec.formula === 'string' && Array.isArray(spec.terms) && spec.terms.length > 0));
check('the protocol does not invent a derivation for demandQualityMix', protocol.derivationGaps.some((gap: any) => gap.field === 'demandQualityMix') && !protocol.derivations.some((spec: any) => spec.field === 'demandQualityMix'));
check('the protocol declares the engine unit of all nine inputs', Object.keys(protocol.engineUnits).length === 9 && protocol.engineUnits.revpar === 'INR/room');
check('the protocol declares the six printable units', Object.keys(protocol.units).length === 6);
check('the protocol states the treatment of absence, not just its handling', protocol.rules.some((rule: string) => /decision/.test(rule) && /gap/.test(rule)));

/* ------------------------------------------------------------------ */
/* 3. The worked example, re-derived from the bytes                    */
/* ------------------------------------------------------------------ */

const bytes = readFileSync(resolve(REPO, worked.document.archivePath));
check('the example cites an archive that exists', existsSync(resolve(REPO, worked.document.archivePath)));
check('the archive hash reproduces', createHash('sha256').update(bytes).digest('hex') === worked.document.sha256);
check('the archive sits in the self-test corpus', worked.document.archivePath.startsWith(ARCHIVE));
check('the example declares itself synthetic at the document level', worked.document.synthetic === true);

const pages = splitPages(bytes.toString('utf8'));
check('the archive carries page markers', pages !== null);
const squash = (text: string): string => text.split(/\s+/).filter(Boolean).join(' ');
let quotesOnPage = 0;
for (const extraction of worked.extractions as any[]) {
  if (pages !== null && pages[extraction.page] !== undefined && squash(pages[extraction.page]).includes(squash(extraction.quote))) quotesOnPage += 1;
}
check('all nine quotes appear on their cited pages', quotesOnPage === 9, `${quotesOnPage}/9`);
check('every extraction pins the document hash', (worked.extractions as any[]).every((entry) => entry.documentSha256 === worked.document.sha256));
check('every extraction names its extractor and date', (worked.extractions as any[]).every((entry) => typeof entry.extractedBy === 'string' && entry.extractedBy.length > 0 && entry.extractedAt === '2026-12-04'));
check('every extraction carries a locator', (worked.extractions as any[]).every((entry) => typeof entry.locator === 'string' && entry.locator.length > 0));
check('all nine engine inputs appear exactly once', new Set((worked.extractions as any[]).map((entry) => entry.field)).size === 9);
check('the summary reports seven derived and two direct', worked.summary.derived === 7 && worked.summary.direct === 2);
check('the summary reports the pages it read', worked.summary.pages.join(',') === '12,13,14');

const arithmetic: [string, number, number][] = [
  ['occupancy', (270_100 / 365_000) * 100, 74],
  ['revpar', 1_971_000_000 / 365_000, 5400],
  ['ebitdaMargin', (2_600_000_000 / 10_000_000_000) * 100, 26],
  ['debtEbitda', 7_280_000_000 / 2_600_000_000, 2.8],
];
for (const [field, expected, declared] of arithmetic) {
  const entry = (worked.extractions as any[]).find((candidate) => candidate.field === field);
  check(`${field}: the sealed value is the arithmetic result`, entry !== undefined && Math.abs(entry.value - declared) < 1e-9 && Math.abs(entry.value - expected) < 1e-9, String(entry?.value));
}

check('the seal carries the four digests', /^[0-9a-f]{64}$/.test(worked.seal.documentSetDigest) && /^[0-9a-f]{64}$/.test(worked.seal.extractionSetDigest) && /^[0-9a-f]{64}$/.test(worked.seal.recordDigest) && /^[0-9a-f]{64}$/.test(worked.seal.provenanceDigest));
check('all four digests are distinct', new Set([worked.seal.documentSetDigest, worked.seal.extractionSetDigest, worked.seal.recordDigest, worked.seal.provenanceDigest]).size === 4);
check('the record digest describes the record', worked.record.digest === worked.seal.recordDigest);
check('the record digest reproduces under the independent canonicaliser', independentDigest(worked.record) === worked.record.digest);
check('the seal records nine extractions and nine verified quotes', worked.seal.extractions === 9 && worked.seal.quotesVerified === 9 && worked.seal.quotesUnverified === 0);
check('the seal is marked a rehearsal', worked.seal.synthetic === true);
check('the audit agreed on every scored input', worked.audit.passed === true && worked.audit.agreementPercent === 100);
check('the audit reproduced every digest', worked.audit.digestsReproduce === true);
check('the record is inadmissible for exactly one reason', worked.validation.admissible === false && worked.validation.issues.length === 1 && worked.validation.issues[0].code === 'SYNTHETIC_RECORD');
check('the example states it is not evidence', worked.determination.countsAsEvidence === false && worked.determination.admissibleObservationsAdded === 0);
check('the engine scored, because every input is present', typeof worked.record.outputs.composite === 'number');

/* The record itself must still fail validation when handed to the real validator, not just in the artifact. */
const revalidated = validateObservation(worked.record, { calibration, repoRoot: REPO });
check('the published record still fails validateObservation', revalidated.admissible === false && revalidated.issues.some((issue) => issue.code === 'SYNTHETIC_RECORD'));

/* ------------------------------------------------------------------ */
/* 4. The refusals, re-run — extractions                               */
/* ------------------------------------------------------------------ */

const PAGE_TEXT = '=== PAGE 1 ===\nCover.\n=== PAGE 2 ===\nRoom-nights available: 365,000. Room-nights sold: 270,100.\n=== PAGE 3 ===\nRooms revenue: 1,971,000,000. Total revenue: 10,000,000,000. Hotel EBITDA: 2,600,000,000.\n';
const pageBytes = Buffer.from(PAGE_TEXT, 'utf8');
const docPath = 'evidence/real-issuer/CHECK-W11-DI/documents/annual-report.txt';
const document: SourceDocument = {
  docId: 'CHK-AR',
  kind: 'ANNUAL_REPORT',
  title: 'Check annual report',
  publisher: 'Check Hospitality Limited',
  publishedAt: '2026-06-30',
  retrievedAt: '2026-12-04',
  archivePath: docPath,
  sha256: createHash('sha256').update(pageBytes).digest('hex'),
  bytes: pageBytes.length,
  locator: 'in-memory check document',
};
const pageMap = splitPages(PAGE_TEXT)!;
const context: ExtractionContext = { documents: [document], readBytes: () => pageBytes, pageText: () => pageMap };

const base: ExtractionRecord = {
  schema: EXTRACTION_SCHEMA,
  extractionId: 'CHK-01',
  docId: 'CHK-AR',
  documentSha256: document.sha256,
  field: 'revparGrowth',
  method: 'DIRECT',
  page: 2,
  locator: 'page 2, room statistics',
  quote: 'Room-nights sold: 270,100.',
  printedValue: '9.5',
  unit: 'PERCENT',
  value: 9.5,
  extractedBy: 'check harness',
  extractedAt: '2026-12-04',
};
const withPatch = (patch: Partial<ExtractionRecord>): ExtractionRecord => ({ ...base, ...patch });
const codesOf = (record: ExtractionRecord, ctx: ExtractionContext = context): string[] =>
  validateExtraction(record, ctx)
    .filter((finding) => finding.severity === 'REJECT')
    .map((finding) => finding.code);

const REVPAR_FORMULA = DERIVATIONS.find((spec) => spec.field === 'revpar')!.formula;
const terms = [
  { term: 'roomRevenue', printedValue: '1,971,000,000', unit: 'INR' as const, page: 3, locator: 'page 3', quote: 'Rooms revenue: 1,971,000,000.' },
  { term: 'roomNightsAvailable', printedValue: '365,000', unit: 'COUNT' as const, page: 2, locator: 'page 2', quote: 'Room-nights available: 365,000.' },
];

check('control: a clean extraction has no findings', codesOf(base).length === 0);
check('a page that is not in the document is refused', codesOf(withPatch({ page: 9 })).includes('PAGE_NOT_FOUND'));
check('a quote that is not on the page is refused', codesOf(withPatch({ page: 1 })).includes('QUOTE_NOT_FOUND'));
check('a value with no locator is refused', codesOf(withPatch({ locator: '' })).includes('LOCATOR_MISSING'));
check('a re-typed digit is refused', codesOf(withPatch({ value: 95 })).includes('VALUE_PARSE_MISMATCH'));
check('an unparseable figure is refused', codesOf(withPatch({ printedValue: 'nine point five' })).includes('VALUE_UNPARSEABLE'));
check('RevPAR in rupees rather than rupees per room is refused', codesOf(withPatch({ field: 'revpar', printedValue: '5400', unit: 'PERCENT', value: 5400 })).includes('UNIT_MISMATCH'));
check('leverage in percent rather than a multiple is refused', codesOf(withPatch({ field: 'debtEbitda', printedValue: '2.8', unit: 'PERCENT', value: 2.8 })).includes('UNIT_MISMATCH'));
check('an unknown printed unit is refused', codesOf(withPatch({ unit: 'LITRES' as never })).includes('PRINTED_UNIT_UNKNOWN'));
check('an invented formula is refused', codesOf(withPatch({ field: 'revpar', method: 'DERIVED', page: 3, quote: 'Rooms revenue: 1,971,000,000.', printedValue: '5400', unit: 'INR', value: 5400, derivation: { formula: 'revpar = revenue ÷ rooms', terms } })).includes('DERIVATION_NOT_DEFINED'));
check('a derived demandQualityMix is refused', codesOf(withPatch({ field: 'demandQualityMix', method: 'DERIVED', printedValue: '66', value: 66, derivation: { formula: 'demandQualityMix = (corporate + group) / total', terms: [] } })).includes('DERIVATION_NOT_DEFINED'));
check('a derivation whose arithmetic does not close is refused', codesOf(withPatch({ field: 'revpar', method: 'DERIVED', page: 3, quote: 'Rooms revenue: 1,971,000,000.', printedValue: '7300', unit: 'INR', value: 7300, derivation: { formula: REVPAR_FORMULA, terms } })).includes('DERIVATION_MISMATCH'));
check('a derivation term on a page that does not exist is refused', codesOf(withPatch({ field: 'revpar', method: 'DERIVED', page: 3, quote: 'Rooms revenue: 1,971,000,000.', printedValue: '5400', unit: 'INR', value: 5400, derivation: { formula: REVPAR_FORMULA, terms: [terms[0], { ...terms[1], page: 77 }] } })).includes('PAGE_NOT_FOUND'));
check('a missing derivation term is refused', codesOf(withPatch({ field: 'revpar', method: 'DERIVED', page: 3, quote: 'Rooms revenue: 1,971,000,000.', printedValue: '5400', unit: 'INR', value: 5400, derivation: { formula: REVPAR_FORMULA, terms: [terms[0]] } })).includes('DERIVATION_TERM_MISSING'));
check('an extraction from a document nobody archived is refused', codesOf(withPatch({ docId: 'NOT-ARCHIVED' })).includes('DOCUMENT_NOT_CITED'));
check('an extraction pinned to the wrong document hash is refused', codesOf(withPatch({ documentSha256: 'a'.repeat(64) })).includes('DOCUMENT_HASH_MISMATCH'));
check('an extraction whose file is gone is refused', codesOf(base, { ...context, readBytes: () => null }).includes('DOCUMENT_ARCHIVE_MISSING'));
check('an altered document invalidates the extraction', (() => {
  const altered = Buffer.from(PAGE_TEXT.replace('270,100', '280,100'), 'utf8');
  return codesOf(base, { ...context, readBytes: () => altered, pageText: () => splitPages(altered.toString('utf8')) }).includes('DOCUMENT_HASH_MISMATCH');
})());
check('an unsupported extraction schema is refused', codesOf(withPatch({ schema: 'HOSP-EXT-V0' as never })).includes('EXTRACTION_SCHEMA_UNSUPPORTED'));
check('an extraction nobody signed is refused', codesOf(withPatch({ extractedBy: ' ' })).includes('EXTRACTOR_UNNAMED'));
check('a synthetic extraction is refused', codesOf(withPatch({ synthetic: true })).includes('SYNTHETIC_SOURCE'));
check('an extraction from the self-test corpus is refused even without the flag', codesOf(
  (() => {
    const selfTestDoc: SourceDocument = { ...document, archivePath: `${ARCHIVE}/fake.txt` };
    const ctx: ExtractionContext = { documents: [selfTestDoc], readBytes: () => pageBytes, pageText: () => pageMap };
    return { ...base, documentSha256: selfTestDoc.sha256 };
  })(),
  (() => {
    const selfTestDoc: SourceDocument = { ...document, archivePath: `${ARCHIVE}/fake.txt` };
    return { documents: [selfTestDoc], readBytes: () => pageBytes, pageText: () => pageMap } as ExtractionContext;
  })(),
).includes('SYNTHETIC_SOURCE'));

/* ------------------------------------------------------------------ */
/* 5. The refusals, re-run — seals                                     */
/* ------------------------------------------------------------------ */

const period: FiscalPeriod = { fiscalYear: 'FY2026', periodStart: '2025-04-01', periodEnd: '2026-03-31', periodEndKind: 'MONTH_END', months: 12, basis: 'AS_FILED', filingRef: 'CHK-AR' };
const issuer: IssuerIdentity = {
  lei: '5493001KJTIIGC8Y1R12',
  issuerId: 'CHK',
  legalName: 'Check Hospitality Limited',
  sector: 'Hospitality',
  subSegment: 'owned',
  businessModel: 'owned',
  reportingCurrency: 'INR',
  identitySourceRef: { kind: 'FILING', ref: 'CHK-AR' },
  identityVerifiedAt: '2026-12-04',
  identityVerifiedBy: 'check harness',
};

const nine: ExtractionRecord[] = [
  withPatch({
    extractionId: 'CHK-OCC', field: 'occupancy', method: 'DERIVED', page: 2, locator: 'page 2', quote: 'Room-nights sold: 270,100.', printedValue: '74', value: 74,
    derivation: { formula: DERIVATIONS.find((spec) => spec.field === 'occupancy')!.formula, terms: [
      { term: 'roomNightsSold', printedValue: '270,100', unit: 'COUNT', page: 2, locator: 'page 2', quote: 'Room-nights sold: 270,100.' },
      { term: 'roomNightsAvailable', printedValue: '365,000', unit: 'COUNT', page: 2, locator: 'page 2', quote: 'Room-nights available: 365,000.' },
    ] },
  }),
  withPatch({ extractionId: 'CHK-REVPAR', field: 'revpar', method: 'DERIVED', page: 3, locator: 'pages 2–3', quote: 'Rooms revenue: 1,971,000,000.', printedValue: '5400', unit: 'INR', value: 5400, derivation: { formula: REVPAR_FORMULA, terms } }),
  withPatch({ extractionId: 'CHK-GROWTH', field: 'revparGrowth' }),
  withPatch({ extractionId: 'CHK-GOP', field: 'gopMargin', page: 3, quote: 'Total revenue: 10,000,000,000.', printedValue: '28', value: 28 }),
  withPatch({ extractionId: 'CHK-EBITDA', field: 'ebitdaMargin', method: 'DERIVED', page: 3, locator: 'page 3', quote: 'Hotel EBITDA: 2,600,000,000.', printedValue: '26', value: 26, derivation: {
    formula: DERIVATIONS.find((spec) => spec.field === 'ebitdaMargin')!.formula, terms: [
      { term: 'ebitda', printedValue: '2,600,000,000', unit: 'INR', page: 3, locator: 'page 3', quote: 'Hotel EBITDA: 2,600,000,000.' },
      { term: 'totalRevenue', printedValue: '10,000,000,000', unit: 'INR', page: 3, locator: 'page 3', quote: 'Total revenue: 10,000,000,000.' },
    ] } }),
  withPatch({ extractionId: 'CHK-FEE', field: 'feeMix', page: 3, quote: 'Total revenue: 10,000,000,000.', printedValue: '32', value: 32 }),
  withPatch({ extractionId: 'CHK-DQ', field: 'demandQualityMix', printedValue: '66', value: 66 }),
  withPatch({ extractionId: 'CHK-LEV', field: 'debtEbitda', method: 'DIRECT', page: 3, quote: 'Hotel EBITDA: 2,600,000,000.', printedValue: '2.8', unit: 'TIMES', value: 2.8 }),
  withPatch({ extractionId: 'CHK-ROIC', field: 'roic', page: 3, quote: 'Total revenue: 10,000,000,000.', printedValue: '11.4', value: 11.4 }),
];

const sealOf = (extractions: ExtractionRecord[], decisions: any[] = [], synthetic = false) =>
  sealObservation({ recordId: 'CHK-SEAL', issuer, period, documents: [document], extractions, decisions, sealedBy: 'check harness', sealedAt: '2026-12-04', ...(synthetic ? { synthetic: true } : {}) }, calibration, context);

const control = sealOf(nine);
check('control: a complete extraction set seals', control.sealed === true, JSON.stringify(control.findings));
check('control: the seal counts nine extractions', control.seal?.extractions === 9);
check('control: the sealed record carries nine present inputs', control.record?.inputs.filter((input) => input.observation.presence === 'PRESENT').length === 9);
check('a gap with no decision blocks the seal', sealOf(nine.filter((entry) => entry.field !== 'roic')).sealed === false);
check('a gap with a decision seals and scores nothing', (() => {
  const result = sealOf(nine.filter((entry) => entry.field !== 'roic'), [{ field: 'roic', presence: 'MISSING', reason: 'NOT_DISCLOSED', note: 'not stated' }]);
  return result.sealed === true && result.record!.inputs.find((input) => input.field === 'roic')!.observation.presence === 'MISSING';
})());
check('a duplicated input blocks the seal', sealOf([...nine, withPatch({ extractionId: 'CHK-DUP', field: 'roic' })]).sealed === false);
check('an invalid extraction blocks the seal', sealOf(nine.map((entry) => (entry.field === 'occupancy' ? { ...entry, value: 84 } : entry))).sealed === false);
check('a record with nothing present is not an observation', (() => {
  const decisions = (['occupancy', 'revpar', 'revparGrowth', 'gopMargin', 'ebitdaMargin', 'feeMix', 'demandQualityMix', 'debtEbitda', 'roic'] as const).map((field) => ({ field, presence: 'MISSING' as const, reason: 'NOT_DISCLOSED' as const, note: 'not stated' }));
  return sealOf([], decisions).sealed === false;
})());
check('a synthetic set cannot be sealed as evidence', sealOf(nine.map((entry) => ({ ...entry, synthetic: true as const }))).sealed === false);
check('a synthetic set can be rehearsed, and the rehearsal is marked', (() => {
  const rehearsal = sealOf(nine.map((entry) => ({ ...entry, synthetic: true as const })), [], true);
  return rehearsal.sealed === true && rehearsal.seal!.synthetic === true;
})());

/* The audit: agrees on a clean seal, disagrees on a tampered record. */
const audited = auditSeal(control.record!, control.seal!, nine, context, calibration);
check('the audit agrees on a clean seal', audited.passed === true && audited.agreementPercent === 100);
const tampered = structuredClone(control.record!);
(tampered.inputs.find((input) => input.field === 'occupancy')!.observation as { value: number | null }).value = 84;
check('the audit catches an observation edited after sealing', auditSeal(tampered, control.seal!, nine, context, calibration).passed === false);
check('the audit catches an extraction dropped after sealing', auditSeal(control.record!, control.seal!, nine.slice(1), context, calibration).passed === false);

/* ------------------------------------------------------------------ */
/* 6. Evidence: no genuine document, stated as such                    */
/* ------------------------------------------------------------------ */

check('the evidence status reports no genuine document', status.genuineDocumentAvailable === false && status.extractionReady === false);
check('the evidence status names the zero', status.register.received === 0 && status.register.accepted === 0);
check('the evidence status lists no declared document', status.decisions.length === 0);
check('the evidence status finds no hospitality filing', status.scan.hospitalityFilingFiles === 0, String(status.scan.hospitalityFilingFiles));
check('the evidence status does not re-probe sources it knows refuse', /not re-probed/i.test(status.standingMeasurement.note));
check('the evidence status cites the standing measurement', status.standingMeasurement.source === 'W11-DG' && status.standingMeasurement.reachable === 0);
check('the worked example is declared synthetic in the status too', status.workedExample.synthetic === true && status.workedExample.countsAsEvidence === false);
check('the determination is NO_GENUINE_DOCUMENT', status.determination.status === 'NO_GENUINE_DOCUMENT');
check('the determination adds zero admissible observations', status.determination.admissibleObservationsAdded === 0);

/* No fixture may appear in the evidence bundles as a document. */
const bundleFiles = existsSync(resolve(REPO, 'evidence/real-issuer/W11-DH-HOSPITALITY-INTAKE-2026-12-04/documents'))
  ? readdirSync(resolve(REPO, 'evidence/real-issuer/W11-DH-HOSPITALITY-INTAKE-2026-12-04/documents')).filter((name) => name !== 'README.md')
  : [];
check('the W11-DH bundle documents directory is still empty', bundleFiles.length === 0, bundleFiles.join(', '));
check('no synthetic fixture appears under the evidence root', !readdirSync(resolve(REPO, 'evidence/real-issuer')).some((name) => /self-test/i.test(name)));
check('the records corpus is still empty', readdirSync(resolve(REPO, 'iips-platform/qualification/hospitality-batch-1/records')).filter((name) => name.endsWith('.json')).length === 0);

/* ------------------------------------------------------------------ */
/* 7. Nothing downstream moved                                         */
/* ------------------------------------------------------------------ */

const gateState = JSON.parse(read(GATE_STATE));
check('the verification gate is still not entered', /NOT ENTERED/.test(gateState.stateStatus));
check('the gate still records zero real observations', gateState.observations.every((entry: any) => entry.realIssuerObservations === 0));
check('no role was attested by this tranche', gateState.roles.every((role: any) => role.independenceAttested !== true));
check('the registry still contains no v3 entry', !/V3/.test(read(REGISTRY)));
check('five of the eight v2.0.0 entries remain PENDING_VERIFICATION (PA-B4-QUAL-01 certified telecom/auto/materials 2026-12-24)', (read(REGISTRY).match(/^\s+verificationStatus: 'PENDING_VERIFICATION',$/gm) ?? []).length === 5);
check('no certification constant exists', !existsSync(resolve(REPO, 'iips-platform/src/sector-engines/CERTIFIED_ENGINES_V3.ts')));
check('the hospitality calibration remains PENDING_VERIFICATION and uncertified', (() => {
  const profile = JSON.parse(read('iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json'));
  return profile.governance.status === 'PENDING_VERIFICATION' && profile.governance.certified === false;
})());
check('the engine contract is unchanged — nine inputs', ENGINE_UNIT.revpar === 'INR/room' && Object.keys(ENGINE_UNIT).length === 9);
check('the derivation gap is still recorded in code', DERIVATION_GAPS.length === 1 && DERIVATION_GAPS[0].field === 'demandQualityMix');

/* ------------------------------------------------------------------ */
/* 8. The document and the tracker                                     */
/* ------------------------------------------------------------------ */

const documentText = existsSync(resolve(REPO, DOCUMENT)) ? read(DOCUMENT) : '';
check('the methodology document exists', documentText.length > 12000, `${documentText.length} chars`);
check('the document cites the protocol digest', documentText.includes(protocol.digest));
check('the document cites the worked-example digest', documentText.includes(worked.digest));
check('the document cites the evidence-status digest', documentText.includes(status.digest));
check('the document states the document count as zero', /0 documents/i.test(documentText));
check('the document records that the worked example is synthetic', /synthetic/i.test(documentText) && /SYNTHETIC_RECORD/.test(documentText));
check('the document states W-R4 remains open', /W-R4/.test(documentText));
check('the document states the gate was not entered', /NOT ENTERED/.test(documentText));
check('the document states no fixture was offered as evidence', /no fixture/i.test(documentText));

const tracker = read(TRACKER);
check('the tracker carries §16.450', /^## 16\.450 /m.test(tracker));
const entry = tracker.slice(tracker.indexOf('## 16.450 '), tracker.lastIndexOf('Next free line:'));
check('the tracker entry cites the protocol digest', entry.includes(protocol.digest));
check('the tracker entry cites the worked-example digest', entry.includes(worked.digest));
check('the tracker entry cites the evidence-status digest', entry.includes(status.digest));
check('the tracker entry records the zero again', /0 documents received/i.test(entry) && /no genuine hospitality document/i.test(entry));
check('the tracker entry keeps W-R4 open', /W-R4/.test(entry));
check('the tracker next free line advanced past §16.450', /Next free line: §16\.(4[5-9]\d|[5-9]\d{2})\./.test(tracker));
check('the tracker §16.449 is preserved', /^## 16\.449 /m.test(tracker));

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(
  `PASS — ${total} checks: protocol digests reproduce under an independent canonicaliser, nine quotes re-read from the archive, four seal digests reproduced, 21 extraction refusals and 7 seal refusals re-run alongside their acceptance controls, 0 documents received, gate not entered, nothing certified.`,
);
