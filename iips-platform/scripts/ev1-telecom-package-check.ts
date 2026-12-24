/**
 * EV-1 telecom subscriber evidence — collection package checker.
 *
 * WHAT THIS IS FOR. `docs/integration/artifacts/ev-1-telecom/collection-template.csv` is the manual
 * capture sheet for the nine issuer-year observations the owner requires (decision D7: all nine, or no
 * EV-1). This script does not collect anything, does not read a filing and does not know a subscriber
 * count. It checks only that the sheet is structurally sound, so that a partially completed or
 * silently narrowed corpus cannot be mistaken for an assembled one.
 *
 * TWO MODES.
 *
 *   `--mode=template` (default) — the package as prepared. Every value field must be blank, every row
 *   `MISSING EVIDENCE`, and the manifest must say `NOT_ASSEMBLED`. A number appearing here means
 *   somebody populated a template without evidence, which is the failure this mode exists to catch.
 *
 *   `--mode=filled` — after the owner's manual capture. A `FOUND` row must then carry a whole count, a
 *   page/table reference, a filing date, both digests, and `PASS` on the scope and basis checks. A
 *   `MISSING EVIDENCE` row must still be blank. A `CONFLICT` row must name its conflict group.
 *
 * WHAT IT CANNOT CHECK. Whether the cited page actually says what the row claims, whether the VLR
 * basis is real, and whether the document digest matches a file this repository does not hold. Those
 * are the owner's checks (the package's checklist B and D); this script only refuses to accept a sheet
 * whose own fields contradict each other.
 *
 * USAGE. `npx tsx scripts/ev1-telecom-package-check.ts [--mode=filled] [--csv=<path>] [--manifest=<path>]`
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(__dirname, '../..');
const DEFAULT_CSV = resolve(REPO, 'docs/integration/artifacts/ev-1-telecom/collection-template.csv');
const DEFAULT_MANIFEST = resolve(REPO, 'docs/integration/artifacts/ev-1-telecom/manifest-template.json');

const COLUMNS = [
  'observation_id', 'issuer_name', 'listing_entity', 'issuer_identifier_cin', 'financial_year',
  'period_end', 'reporting_date', 'measure', 'vlr_count', 'reported_unit', 'conversion_applied',
  'figure_status', 'correction_statement', 'filing_title', 'filing_date', 'filing_reference',
  'source_locator', 'page_table_reference', 'document_sha256', 'page_text_sha256', 'document_bytes',
  'capture_date', 'captured_by', 'check_india_scope', 'check_vlr_basis', 'check_jio_attribution',
  'verification_status', 'conflict_group', 'notes',
] as const;

const VALUE_COLUMNS = [
  'vlr_count', 'reported_unit', 'conversion_applied', 'figure_status', 'correction_statement',
  'filing_title', 'filing_date', 'filing_reference', 'source_locator', 'page_table_reference',
  'document_sha256', 'page_text_sha256', 'document_bytes', 'capture_date', 'captured_by',
  'check_india_scope', 'check_vlr_basis', 'check_jio_attribution', 'conflict_group', 'notes',
] as const;

const STATUS = ['FOUND', 'MISSING EVIDENCE', 'CONFLICT', 'PENDING REVIEW'] as const;
const FIGURE_STATUS = ['ORIGINAL', 'REVISED_OFFICIAL'] as const;
const CHECKS = ['PASS', 'FAIL', 'PENDING', 'NA'] as const;
const CONVERSIONS = ['NONE', 'MILLIONS_x1E6', 'THOUSANDS_x1E3'] as const;
const MEASURE = 'India-only active subscribers (VLR), whole count';

const EXPECTED: Array<{ id: string; issuer: string; fy: string; periodEnd: string; jio: boolean }> = [];
for (const [key, issuer, jio] of [
  ['AIRTEL', 'Bharti Airtel Ltd', false],
  ['JIO', 'Reliance Jio (Jio Platforms Ltd)', true],
  ['VI', 'Vodafone Idea Ltd', false],
] as Array<[string, string, boolean]>) {
  for (const [fy, periodEnd] of [
    ['FY2023-24', '2024-03-31'],
    ['FY2024-25', '2025-03-31'],
    ['FY2025-26', '2026-03-31'],
  ] as Array<[string, string]>) {
    EXPECTED.push({ id: `EV1-TL002-${key}-${fy.replace('-', '')}`, issuer, fy, periodEnd, jio });
  }
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; } else { quoted = false; }
      } else { field += ch; }
      continue;
    }
    if (ch === '"') { quoted = true; continue; }
    if (ch === ',') { row.push(field); field = ''; continue; }
    if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; continue; }
    if (ch === '\r') { continue; }
    field += ch;
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

const args = new Map(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'] as [string, string];
  }),
);
const mode = args.get('mode') === 'filled' ? 'filled' : 'template';
const csvPath = args.get('csv') ? resolve(args.get('csv') as string) : DEFAULT_CSV;
const manifestPath = args.get('manifest') ? resolve(args.get('manifest') as string) : DEFAULT_MANIFEST;

const failures: string[] = [];
const notes: string[] = [];
const fail = (m: string) => failures.push(m);

const table = parseCsv(readFileSync(csvPath, 'utf8'));
if (table.length === 0) fail('collection sheet is empty');
const header = table[0] ?? [];
if (header.length !== COLUMNS.length) fail(`header has ${header.length} columns, expected ${COLUMNS.length}`);
COLUMNS.forEach((c, i) => { if (header[i] !== c) fail(`column ${i + 1} is '${header[i] ?? ''}', expected '${c}'`); });

const dataRows = table.slice(1);
if (dataRows.length !== 9) fail(`sheet has ${dataRows.length} observation rows, expected 9 (D7: all nine required)`);

const rows = dataRows.map((cells) => {
  const rec: Record<string, string> = {};
  COLUMNS.forEach((c, i) => { rec[c] = (cells[i] ?? '').trim(); });
  return rec;
});

const seenIds = new Set<string>();
for (const row of rows) {
  const id = row.observation_id;
  const expected = EXPECTED.find((e) => e.id === id);
  if (!expected) { fail(`unknown observation id '${id}'`); continue; }
  if (seenIds.has(id)) fail(`duplicate observation id '${id}'`);
  seenIds.add(id);

  if (row.issuer_name !== expected.issuer) fail(`${id}: issuer_name '${row.issuer_name}' != '${expected.issuer}'`);
  if (row.financial_year !== expected.fy) fail(`${id}: financial_year '${row.financial_year}' != '${expected.fy}'`);
  if (row.period_end !== expected.periodEnd) fail(`${id}: period_end '${row.period_end}' != '${expected.periodEnd}'`);
  if (row.measure !== MEASURE) fail(`${id}: measure must be exactly '${MEASURE}'`);

  const status = row.verification_status;
  if (!(STATUS as readonly string[]).includes(status)) fail(`${id}: verification_status '${status}' is not one of ${STATUS.join(' | ')}`);

  if (row.figure_status && !(FIGURE_STATUS as readonly string[]).includes(row.figure_status)) {
    fail(`${id}: figure_status '${row.figure_status}' is not one of ${FIGURE_STATUS.join(' | ')}`);
  }
  if (row.conversion_applied && !(CONVERSIONS as readonly string[]).includes(row.conversion_applied)) {
    fail(`${id}: conversion_applied '${row.conversion_applied}' is not one of ${CONVERSIONS.join(' | ')}`);
  }
  for (const c of ['check_india_scope', 'check_vlr_basis', 'check_jio_attribution'] as const) {
    if (row[c] && !(CHECKS as readonly string[]).includes(row[c])) fail(`${id}: ${c} '${row[c]}' is not one of ${CHECKS.join(' | ')}`);
  }

  if (status === 'MISSING EVIDENCE') {
    const dirty = VALUE_COLUMNS.filter((c) => row[c] !== '');
    if (dirty.length > 0) fail(`${id}: MISSING EVIDENCE rows must carry no value fields (found: ${dirty.join(', ')})`);
  }

  if (status === 'FOUND') {
    const required = [
      'issuer_identifier_cin', 'reporting_date', 'vlr_count', 'reported_unit', 'conversion_applied',
      'figure_status', 'filing_title', 'filing_date', 'filing_reference', 'source_locator',
      'page_table_reference', 'document_sha256', 'page_text_sha256', 'document_bytes',
      'capture_date', 'captured_by',
    ] as const;
    for (const c of required) if (row[c] === '') fail(`${id}: FOUND row is missing '${c}'`);
    if (row.vlr_count && !/^[0-9]+$/.test(row.vlr_count)) fail(`${id}: vlr_count '${row.vlr_count}' is not a whole count (D8: no separators, no decimals)`);
    if (row.document_sha256 && !/^[a-f0-9]{64}$/.test(row.document_sha256)) fail(`${id}: document_sha256 is not 64 lowercase hex characters`);
    if (row.page_text_sha256 && !/^[a-f0-9]{64}$/.test(row.page_text_sha256)) fail(`${id}: page_text_sha256 is not 64 lowercase hex characters`);
    if (row.document_bytes && !/^[0-9]+$/.test(row.document_bytes)) fail(`${id}: document_bytes is not a byte count`);
    if (row.figure_status === 'REVISED_OFFICIAL' && row.correction_statement === '') {
      fail(`${id}: REVISED_OFFICIAL requires the filing's own correction wording (D9: a later figure is a correction only when the filing says so)`);
    }
    if (row.check_india_scope !== 'PASS') fail(`${id}: FOUND requires check_india_scope = PASS`);
    if (row.check_vlr_basis !== 'PASS') fail(`${id}: FOUND requires check_vlr_basis = PASS`);
    const jioExpected = expected.jio ? 'PASS' : 'NA';
    if (row.check_jio_attribution !== jioExpected) fail(`${id}: check_jio_attribution must be '${jioExpected}'`);
  }

  if (status === 'CONFLICT' && row.conflict_group === '') {
    fail(`${id}: CONFLICT requires a conflict_group id so the preserved figures stay linked (D6/D9)`);
  }
  if (status === 'PENDING REVIEW' && row.notes === '') {
    notes.push(`${id}: PENDING REVIEW with no note explaining what review is outstanding`);
  }
}

for (const e of EXPECTED) if (!seenIds.has(e.id)) fail(`missing observation '${e.id}'`);

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
  schema?: string;
  state?: string;
  admissionGate?: { observationsRequired?: number; observationsPresent?: number; admissionState?: string; ev1Admitted?: boolean; calibrationAuthorised?: boolean };
  observations?: Array<{ observationId?: string; verificationStatus?: string }>;
  ownerDecisions?: Array<{ id?: string }>;
  authority?: { nseAcknowledgement?: string };
};

if (manifest.schema !== 'iips-ev-1-telecom-subscriber-manifest/1') fail(`manifest schema is '${manifest.schema ?? ''}'`);
if (!manifest.ownerDecisions || manifest.ownerDecisions.length !== 9) fail('manifest must record the nine owner decisions D1-D9');
if (!manifest.authority?.nseAcknowledgement) fail('manifest must carry the NSE acknowledgement basis sentence (W05 section 6.4)');

const manifestObs = manifest.observations ?? [];
if (manifestObs.length !== 9) fail(`manifest lists ${manifestObs.length} observations, expected 9`);
const manifestIds = new Set(manifestObs.map((o) => o.observationId));
for (const e of EXPECTED) if (!manifestIds.has(e.id)) fail(`manifest is missing observation '${e.id}'`);
for (const id of manifestIds) if (!EXPECTED.some((e) => e.id === id)) fail(`manifest carries unknown observation '${id}'`);

const found = rows.filter((r) => r.verification_status === 'FOUND').length;
const gate = manifest.admissionGate ?? {};
if (gate.observationsRequired !== 9) fail('manifest admissionGate.observationsRequired must be 9');
if ((gate.observationsPresent ?? -1) !== found) fail(`manifest admissionGate.observationsPresent (${gate.observationsPresent}) does not match the ${found} FOUND row(s) in the sheet`);
if (found === 9) {
  if (gate.admissionState === 'NOT_ASSEMBLED') fail('nine FOUND rows but the manifest still says NOT_ASSEMBLED');
} else if (gate.ev1Admitted === true) {
  fail(`manifest admits EV-1 with only ${found}/9 observations; D7 requires all nine`);
}
if (gate.calibrationAuthorised === true) fail('this package authorises no calibration; calibrationAuthorised must stay false');

if (mode === 'template') {
  const populated = rows.filter((r) => VALUE_COLUMNS.some((c) => r[c] !== ''));
  if (populated.length > 0) fail(`template mode: ${populated.length} row(s) carry values; the package ships with no evidence`);
  if (rows.some((r) => r.verification_status !== 'MISSING EVIDENCE')) fail('template mode: every row must be MISSING EVIDENCE');
  if (found !== 0) fail('template mode: no row may be FOUND');
  if (manifest.state !== 'TEMPLATE_ONLY_NOT_ASSEMBLED') fail(`template mode: manifest state is '${manifest.state ?? ''}'`);
}

const carried = rows.filter((r) => VALUE_COLUMNS.some((c) => r[c] !== '')).length;
const label = `${rows.length} rows / ${carried === 0 ? 'blank' : `${carried} carried`} / mode=${mode}`;
console.log(`EV-1 telecom collection package check — ${label}`);
console.log(`  sheet:    ${csvPath}`);
console.log(`  manifest: ${manifestPath}`);
console.log(`  statuses: FOUND ${found}, MISSING EVIDENCE ${rows.filter((r) => r.verification_status === 'MISSING EVIDENCE').length}, CONFLICT ${rows.filter((r) => r.verification_status === 'CONFLICT').length}, PENDING REVIEW ${rows.filter((r) => r.verification_status === 'PENDING REVIEW').length}`);
console.log(`  gate:     ${found}/9 required; admitted=${String(gate.ev1Admitted)}; calibration=${String(gate.calibrationAuthorised)}`);

for (const n of notes) console.log(`  note: ${n}`);

if (failures.length > 0) {
  console.error(`\nFAIL — ${failures.length} problem(s):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('\nPASS — structure, vocabulary, gate and manifest agree with the package as recorded.');
