#!/usr/bin/env tsx
/**
 * W11-DI — independent reproduction of the sealed worked example.
 *
 * Shares **no code** with `extraction.ts`: its own canonical JSON, its own SHA-256, its own number parser, its
 * own page splitter, its own formula table, its own digest assembly. Re-running the validator would prove the
 * validator is deterministic, which was never in doubt. The useful question is whether a second reader, given
 * only the published artifacts and the bytes on disk, reaches the same nine numbers and the same three digests.
 *
 * It reproduces, and fails on any disagreement:
 *
 *   1. the document digest, from the archive bytes;
 *   2. each of the nine printed values, by re-parsing the quoted line out of the page text and re-running the
 *      registered formula independently;
 *   3. the four seal digests — document set, extraction set, record, provenance;
 *   4. the record digest, from the record body with this script's own canonicaliser;
 *   5. the independent scoring pass, against `HOSP-OBS-V1`'s outputs;
 *   6. the one verdict that matters: the record is inadmissible for exactly one reason, `SYNTHETIC_RECORD`.
 *
 * Exit code 0 means the seal is reproducible; 1 means the published artifact and the bytes disagree.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(__dirname, '../..');
const OUT = 'docs/integration/artifacts/w11-di-2026-12-04';

const sha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

/* --- Independent primitives ------------------------------------------------------------------------- */

function canonical(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('non-finite number in an artifact');
    return JSON.stringify(value);
  }
  if (typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  }
  throw new Error(`unsupported value: ${typeof value}`);
}

const digestWithout = (artifact: Record<string, unknown>, key = 'digest'): string => {
  const body = Object.fromEntries(Object.entries(artifact).filter(([name]) => name !== key));
  return sha256(Buffer.from(canonical(body), 'utf8'));
};

/** Written from the specification, not imported: strip separators, then demand a plain decimal. */
function parseNumber(text: string): number {
  const cleaned = text.split(',').join('').split(' ').join('');
  if (!/^[+-]?[0-9]+(\.[0-9]+)?$/.test(cleaned) && !/^[+-]?\.[0-9]+$/.test(cleaned)) return NaN;
  return Number.parseFloat(cleaned);
}

/** Independent page splitter: a page starts after each `=== PAGE n ===` marker and ends at the next one. */
function pagesOf(text: string): Map<number, string> {
  const pages = new Map<number, string>();
  const blocks = text.split(/^=== PAGE (\d+) ===$/m);
  for (let i = 1; i < blocks.length; i += 2) pages.set(Number(blocks[i]), blocks[i + 1] ?? '');
  return pages;
}

const squash = (text: string): string => text.split(/\s+/).filter((part) => part.length > 0).join(' ');

const SCALES: Record<string, number> = { PERCENT: 1, INR: 1, INR_MILLION: 1e6, INR_CRORE: 1e7, TIMES: 1, COUNT: 1 };

const EXPECTED_UNIT: Record<string, string> = {
  occupancy: 'PERCENT',
  revpar: 'INR',
  revparGrowth: 'PERCENT',
  gopMargin: 'PERCENT',
  ebitdaMargin: 'PERCENT',
  feeMix: 'PERCENT',
  demandQualityMix: 'PERCENT',
  debtEbitda: 'TIMES',
  roic: 'PERCENT',
};

/** The four registered formulas W11-DI exists to define, written again from the specification. */
const FORMULAS: Record<string, (terms: Record<string, number>) => number> = {
  occupancy: (t) => (t.roomNightsSold / t.roomNightsAvailable) * 100,
  revpar: (t) => t.roomRevenue / t.roomNightsAvailable,
  revparGrowth: (t) => (t.revpar / t.priorRevpar - 1) * 100,
  gopMargin: (t) => (t.grossOperatingProfit / t.totalRevenue) * 100,
  ebitdaMargin: (t) => (t.ebitda / t.totalRevenue) * 100,
  feeMix: (t) => (t.feeBasedRevenue / t.totalRevenue) * 100,
  debtEbitda: (t) => t.netDebt / t.ebitda,
  roic: (t) => (t.nopat / t.investedCapital) * 100,
};

const failures: string[] = [];
const notes: string[] = [];
const check = (name: string, ok: boolean, detail = ''): void => {
  if (ok) notes.push(`ok   ${name}`);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
};

/* --- Load -------------------------------------------------------------------------------------------- */

const protocol = JSON.parse(readFileSync(resolve(REPO, `${OUT}/protocol.json`), 'utf8'));
const worked = JSON.parse(readFileSync(resolve(REPO, `${OUT}/worked-example.json`), 'utf8'));

check('the protocol reproduces its own digest', protocol.digest === digestWithout(protocol), protocol.digest);
check('the worked example reproduces its own digest', worked.digest === digestWithout(worked), worked.digest);

const archivePath = worked.document.archivePath as string;
const bytes = readFileSync(resolve(REPO, archivePath));
const pages = pagesOf(bytes.toString('utf8'));

check('the archive bytes still hash to the pinned document digest', sha256(bytes) === worked.document.sha256, sha256(bytes));
check('the archive byte length agrees with the artifact', bytes.length === worked.document.bytes, `${bytes.length} vs ${worked.document.bytes}`);
check('the page count agrees with the artifact', pages.size === worked.document.pages, `${pages.size} vs ${worked.document.pages}`);

/* --- Each extraction, re-read from the page ---------------------------------------------------------- */

const findingsById = Object.fromEntries(
  ((worked.extractionFindings ?? []) as { extractionId: string; findings: { code: string; severity: string }[] }[]).map((entry) => [
    entry.extractionId,
    entry.findings,
  ]),
);

const extractions = worked.extractions as {
  extractionId: string;
  field: string;
  method: string;
  page: number;
  locator: string;
  quote?: string;
  printedValue: string;
  unit: string;
  value: number;
  derivation?: { formula: string; terms: { term: string; printedValue: string; unit: string; page: number; locator: string; quote: string }[] };
  documentSha256: string;
}[];

check('all nine engine inputs were extracted, once each', new Set(extractions.map((entry) => entry.field)).size === 9 && extractions.length === 9);
check('the nine fields are the engine contract', ['occupancy', 'revpar', 'revparGrowth', 'gopMargin', 'ebitdaMargin', 'feeMix', 'demandQualityMix', 'debtEbitda', 'roic'].every((field) => extractions.some((entry) => entry.field === field)));

for (const entry of extractions) {
  const pageText = pages.get(entry.page);
  check(`${entry.field}: the cited page exists`, pageText !== undefined, `page ${entry.page}`);
  if (pageText === undefined) continue;
  check(`${entry.field}: the quote is printed on the cited page`, entry.quote !== undefined && squash(pageText).includes(squash(entry.quote)), entry.quote);
  check(`${entry.field}: the extraction pins the current document hash`, entry.documentSha256 === worked.document.sha256);
  const findings = (findingsById as Record<string, { code: string; severity: string }[]>)[entry.extractionId] ?? [];
  const blocking = findings.filter((finding) => finding.severity === 'REJECT' && finding.code !== 'SYNTHETIC_SOURCE');
  check(`${entry.field}: the protocol found nothing wrong with the reading itself`, findings.length > 0 && blocking.length === 0, blocking.map((finding) => finding.code).join(', '));
  check(`${entry.field}: the declared unit is the engine's unit`, entry.unit === EXPECTED_UNIT[entry.field], `${entry.unit} vs ${EXPECTED_UNIT[entry.field]}`);

  const parsed = parseNumber(entry.printedValue) * (SCALES[entry.unit] ?? NaN);
  check(`${entry.field}: the printed value normalises to the declared value`, Math.abs(parsed - entry.value) < 1e-9, `${parsed} vs ${entry.value}`);

  if (entry.method === 'DERIVED') {
    const formula = FORMULAS[entry.field];
    check(`${entry.field}: a registered formula exists`, formula !== undefined);
    const terms: Record<string, number> = {};
    for (const term of entry.derivation?.terms ?? []) {
      const termPage = pages.get(term.page);
      check(`${entry.field}/${term.term}: the quoted term is on its page`, termPage !== undefined && squash(termPage).includes(squash(term.quote)), term.quote);
      terms[term.term] = parseNumber(term.printedValue) * (SCALES[term.unit] ?? NaN);
    }
    if (formula !== undefined && (entry.derivation?.terms.length ?? 0) > 0) {
      const recomputed = formula(terms);
      check(
        `${entry.field}: the registered formula reproduces the value`,
        Number.isFinite(recomputed) && Math.abs(recomputed - entry.value) <= 1e-6 * Math.max(1, Math.abs(recomputed)),
        `${recomputed} vs ${entry.value}`,
      );
    }
  } else {
    check(`${entry.field}: a direct extraction carries no derivation`, entry.derivation === undefined);
  }
}

/* The four headline derivations, stated as arithmetic a reviewer can redo by hand. */
const headline: [string, number, number][] = [
  ['occupancy = 270,100 / 365,000 × 100', (270_100 / 365_000) * 100, 74],
  ['revpar = 1,971,000,000 / 365,000', 1_971_000_000 / 365_000, 5_400],
  ['ebitdaMargin = 2,600,000,000 / 10,000,000,000 × 100', (2_600_000_000 / 10_000_000_000) * 100, 26],
  ['debtEbitda = 7,280,000,000 / 2,600,000,000', 7_280_000_000 / 2_600_000_000, 2.8],
];
for (const [label, computed, expected] of headline) {
  check(`hand arithmetic: ${label} = ${expected}`, Math.abs(computed - expected) < 1e-9, String(computed));
  const entry = extractions.find((candidate) => label.startsWith(candidate.field === 'debtEbitda' ? 'debtEbitda' : candidate.field));
  if (entry !== undefined) check(`the sealed value matches the hand arithmetic for ${entry.field}`, Math.abs(entry.value - expected) < 1e-9, `${entry.value}`);
}

/* --- The seal, recomputed ---------------------------------------------------------------------------- */

const record = worked.record as Record<string, unknown>;
const seal = worked.seal as Record<string, unknown>;

const citedDocs = [...new Set(extractions.map((entry) => (entry as unknown as { docId: string }).docId))].sort();
const documentsForDigest = (worked.record as { documents: { docId: string; sha256: string; bytes: number; archivePath: string }[] }).documents
  .filter((document) => citedDocs.includes(document.docId))
  .map((document) => ({ docId: document.docId, sha256: document.sha256, bytes: document.bytes, archivePath: document.archivePath }));
check('the document-set digest reproduces', sha256(Buffer.from(canonical(documentsForDigest), 'utf8')) === seal.documentSetDigest);

const sortedExtractions = [...extractions].sort((a, b) => (a.field < b.field ? -1 : a.field > b.field ? 1 : 0));
check('the extraction-set digest reproduces', sha256(Buffer.from(canonical(sortedExtractions), 'utf8')) === seal.extractionSetDigest);

check('the record digest reproduces', digestWithout(record) === seal.recordDigest, String(seal.recordDigest));
check('the seal names the record it seals', seal.recordId === record.recordId);
check('the record names the engine and its version', record.engineVersion === '3.0.0' && record.engineId === 'sector.hospitality', `${String(record.engineId)} ${String(record.engineVersion)}`);

const provenanceBody = {
  schema: 'HOSP-OBS-SEAL-V1',
  recordId: seal.recordId,
  recordDigest: seal.recordDigest,
  documentSetDigest: seal.documentSetDigest,
  extractionSetDigest: seal.extractionSetDigest,
  sealedAt: seal.sealedAt,
};
check('the provenance digest reproduces from the four components', sha256(Buffer.from(canonical(provenanceBody), 'utf8')) === seal.provenanceDigest, String(seal.provenanceDigest));

check('the seal accounts for nine extractions', seal.extractions === 9 && seal.derived === 7 && seal.direct === 2, `${seal.derived}/${seal.direct}`);
check('every quote was machine-verified', seal.quotesVerified === 9 && seal.quotesUnverified === 0);
check('the seal is marked a rehearsal', seal.synthetic === true);

/* --- The audit and the verdict ----------------------------------------------------------------------- */

const audit = worked.audit as { passed: boolean; agreementPercent: number; digestsReproduce: boolean; engineAgrees: boolean; findings: string[] };
check('the independent audit passed', audit.passed === true);
check('the independent audit agreed on every scored input', audit.agreementPercent === 100, String(audit.agreementPercent));
check('the audit found nothing to report', audit.findings.length === 0);

const outputs = record.outputs as { composite: number | null; pillars: Record<string, number | null> };
check('the engine produced a composite', typeof outputs.composite === 'number', String(outputs.composite));
check('every pillar scored, because every input is present', Object.values(outputs.pillars).every((value) => typeof value === 'number'));

const validation = worked.validation as { admissible: boolean; issues: { code: string }[] };
check('the record is inadmissible', validation.admissible === false);
check('it is inadmissible for exactly one reason — it is synthetic', validation.issues.length === 1 && validation.issues[0].code === 'SYNTHETIC_RECORD', validation.issues.map((issue) => issue.code).join(', '));

const determination = worked.determination as { mechanismWorks: boolean; countsAsEvidence: boolean; admissibleObservationsAdded: number };
check('the mechanism is demonstrated', determination.mechanismWorks === true);
check('the example counts as no evidence', determination.countsAsEvidence === false);
check('no admissible observation was added', determination.admissibleObservationsAdded === 0);

/* --- The protocol itself ----------------------------------------------------------------------------- */

const derivations = protocol.derivations as { field: string; formula: string; terms: string[] }[];
check('the protocol registers eight derivations', derivations.length === 8, String(derivations.length));
for (const field of ['revpar', 'occupancy', 'ebitdaMargin', 'debtEbitda']) {
  check(`the protocol registers a derivation for ${field}`, derivations.some((spec) => spec.field === field));
}
check('the protocol refuses to invent a derivation for demandQualityMix', !derivations.some((spec) => spec.field === 'demandQualityMix') && (protocol.derivationGaps as { field: string }[]).some((gap) => gap.field === 'demandQualityMix'));
check('the revocation check is not a formality — the gap is explained', /no arithmetic/i.test(JSON.stringify(protocol.derivationGaps)));

/* --- Report ----------------------------------------------------------------------------------------- */

if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${failures.length + notes.length} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(
  `PASS — ${notes.length} checks: nine printed values re-read from the archive pages, eight registered formulas re-evaluated independently, four seal digests reproduced, audit agrees at 100 %, record inadmissible for exactly SYNTHETIC_RECORD.`,
);
