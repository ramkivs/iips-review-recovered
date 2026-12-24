/**
 * W10 required-input reconciliation — the document must agree with the registry.
 *
 * WHAT THIS CHECKS. `docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md`
 * publishes three things that can silently rot: the number of REQUIRED inputs, the GREEN / AMBER / RED
 * split, and the per-sector counts. This script recomputes all three from the executing registry
 * (`qualification/mapping.ts`) and refuses the reconciliation if any of them drifted.
 *
 * It does NOT judge a colour. The colour rules live in the document (§0) and are a reading of the
 * registry plus the governance record; this script only proves that what the document says about the
 * registry is still true, and that the CSV, the document and the registry agree with each other.
 *
 * WHAT IT ALSO PINS, because these are the numbers a reviewer would check first:
 *   - 110 REQUIRED inputs (115 at the 2026-12-05 decision baseline + the materials archetype row − the
 *     PA 049 Option A usageGrowth contract flip of 2026-12-22 − the Batch-6 cut-over of 2026-12-24, which
 *     moved five removal-dispositioned rows to DECLARED_UNUSED);
 *   - 0 blocked (0 UNMAPPED + 0 CONFLICT) — the last red, TL-002, left with the EV-1 admission of
 *     2026-12-24 (it was 1 after PA-B4-QUAL-01 promoted TL-005 / AU-002 / MM-002, 4 after the
 *     Batch-6 cut-over, itself 9 after PA 032 / PA-PH-A-03 §9.1);
 *   - 13 engines with no structural blocker (auto, banking, capital-markets, consumer, energy,
 *     healthcare, hospitality, industrials, insurance, materials, technology, telecom, utilities).
 *
 * USAGE. `npx tsx scripts/w10-reconciliation-check.ts [--csv=<path>] [--doc=<path>]` — both arguments
 * exist so a negative control can run against a mutated copy without touching the committed one. The
 * `--doc` flag is what makes the summary sentence below testable: before it existed, the prose was the
 * one published figure the checker could not verify, and it drifted for two tranches unseen.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { allFieldMappings } from '../src/investment/qualification/mapping';

const REPO = resolve(__dirname, '../..');
const args = new Map(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'] as [string, string];
  }),
);
const DOC = args.get('doc')
  ? resolve(args.get('doc') as string)
  : resolve(REPO, 'docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md');
const CSV = args.get('csv')
  ? resolve(args.get('csv') as string)
  : resolve(REPO, 'docs/integration/artifacts/w10-reconciliation-2026-12-04/field-reconciliation.csv');

const failures: string[] = [];
const fail = (m: string) => failures.push(m);

type Row = { engineId: string; field: string; status: string; requirement: string };
const required = (allFieldMappings() as Row[]).filter((m) => m.requirement === 'REQUIRED');
const blocked = required.filter((m) => m.status === 'UNMAPPED' || m.status === 'CONFLICT');

const bySector = new Map<string, { total: number; blocked: number }>();
for (const m of required) {
  const e = bySector.get(m.engineId) ?? { total: 0, blocked: 0 };
  e.total += 1;
  if (m.status === 'UNMAPPED' || m.status === 'CONFLICT') e.blocked += 1;
  bySector.set(m.engineId, e);
}
const clean = [...bySector.entries()].filter(([, v]) => v.blocked === 0).map(([k]) => k).sort();

// ---- registry expectations -------------------------------------------------
if (required.length !== 110) fail(`registry has ${required.length} REQUIRED inputs, reconciliation says 110`);
/* W11-DO (Materials) and W11-DS (Capital Markets) moved MM-004/MM-008 and CM-001 to DERIVED, so the
   blocked set fell from the 21 of the W11-DB baseline to 18. W11-ED (G-3.Utilities) moved utilities
   peRatio to DERIVED, so it was 17: 7 UNMAPPED + 10 CONFLICT. W11-EL (G-3.Energy) moved energy roce and
   evEbitda to DERIVED: 15: 7 UNMAPPED + 8 CONFLICT. W11-EN moved energy fcfYield to DERIVED, so it was 14:
   7 UNMAPPED + 7 CONFLICT. W11-EQ moved insurance IM-007 to MAPPED on IM_EXPENSE_RATIO_PCT, so it was 13:
   6 UNMAPPED + 7 CONFLICT. That was insurance's only blocked REQUIRED row (its IM-003/IM-004 pair was already
   MAPPED), so sector.insurance joins the structurally clean set — 7 engines. W11-EU moved consumer peRatio
   to DERIVED on PE_RATIO_X, so it is 12: 6 UNMAPPED + 6 CONFLICT. Consumer does NOT join the clean set:
   `brandLoyalty` stays UNMAPPED and `fcfYield` stays CONFLICT, so the clean count stays at 7. */
/* PA 049 Option A (contract flip executed 2026-12-22) removed technology `usageGrowth` from the
 * REQUIRED set: 116 -> 115 total and 12 -> 11 blocked (6 UNMAPPED -> 5; CONFLICT stays 6).
 * Telecom v3.0.0 (local build, 2026-12-23) then moved TL-006 to DERIVED on
 * TELECOM_FCF_YIELD_MCAP_PCT: 11 -> 10 blocked (5 UNMAPPED -> 4; CONFLICT stays 6).
 * PA 032 / PA-PH-A-03 §9.1 (owner decision 2026-12-24) then moved consumer fcfYield to DERIVED on
 * FCF_YIELD_MCAP_PCT: 10 -> 9 blocked (4 UNMAPPED + 5 CONFLICT).
 * The Batch-6 cut-over of 2026-12-24 moved TL-007, AU-007, MM-007, brandLoyalty and demandQualityMix
 * to DECLARED_UNUSED: 115 -> 110 total and 9 -> 4 blocked (0 UNMAPPED + 4 CONFLICT).
 * PA-B4-QUAL-01 (2026-12-24) then promoted TL-005 -> DERIVED, AU-002 -> MAPPED and MM-002 -> MAPPED:
 * 4 -> 1 blocked (0 UNMAPPED + 1 CONFLICT: TL-002 only). The EV-1 TL-002 admission (2026-12-24)
 * then promoted TL-002 -> MAPPED on the admitted nine-observation corpus: 1 -> 0 blocked. */
if (blocked.length !== 0) fail(`registry has ${blocked.length} blocked REQUIRED inputs, reconciliation says 0`);
if (blocked.filter((m) => m.status === 'UNMAPPED').length !== 0) fail('registry UNMAPPED count is not 0');
if (blocked.filter((m) => m.status === 'CONFLICT').length !== 0) fail('registry CONFLICT count is not 0');
/* Capital Markets is structurally clean (CM-001 was its only blocked REQUIRED row) and Utilities joined it
   in W11-ED (peRatio was its only blocked REQUIRED row). W11-EQ did the same for Insurance (IM-007).
   Materials still carries MM-002 (Batch 3/4), outside the Materials grant. */
// sector.technology joins this set on the PA 049 Option A flip (2026-12-22): its last blocked
// REQUIRED row (usageGrowth) left the required set, so the clean count moves 7 -> 8.
// The Batch-6 cut-over (2026-12-24) then removed brandLoyalty and demandQualityMix, so consumer
// and hospitality join: clean count 8 -> 10. PA-B4-QUAL-01 (2026-12-24) then promoted AU-002 and
// MM-002, so auto and materials join: 10 -> 12. The EV-1 TL-002 admission (2026-12-24) then
// promoted TL-002, so telecom joins: 12 -> 13 — every engine is structurally clean.
if (clean.join(',') !== 'sector.auto,sector.banking,sector.capital-markets,sector.consumer,sector.energy,sector.healthcare,sector.hospitality,sector.industrials,sector.insurance,sector.materials,sector.technology,sector.telecom,sector.utilities') {
  fail(`engines with no structural blocker are [${clean.join(', ')}], reconciliation says auto + banking + capital markets + consumer + energy + healthcare + hospitality + industrials + insurance + materials + technology + telecom + utilities`);
}

// ---- CSV ------------------------------------------------------------------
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

const csvTable = parseCsv(readFileSync(CSV, 'utf8'));
const header = csvTable[0];
const idx = (name: string) => {
  const i = header.indexOf(name);
  if (i < 0) fail(`csv is missing column '${name}'`);
  return i;
};
const csvRows = csvTable.slice(1);
const csvEngine = csvRows.map((r) => r[idx('engine')]);
const csvColour = csvRows.map((r) => r[idx('colour')]);
const csvStatus = csvRows.map((r) => r[idx('current_status')]);

if (csvRows.length !== 110) fail(`csv has ${csvRows.length} rows, reconciliation says 110`);

const colourOf = (s: string) => (s === 'UNMAPPED' || s === 'CONFLICT' ? 'R' : null);
const csvCounts = { G: 0, A: 0, R: 0 } as Record<string, number>;
for (const c of csvColour) {
  if (c !== 'G' && c !== 'A' && c !== 'R') fail(`csv carries colour '${c}', expected G/A/R`);
  else csvCounts[c] += 1;
}
// Every red in the csv must be a blocked row in the registry, and every blocked row a red.
const blockedKeys = new Set(blocked.map((m) => `${m.engineId}::${m.field}`));
const csvRedKeys = new Set(
  csvRows.filter((_, i) => csvColour[i] === 'R').map((r) => `${r[idx('engine')]}::${r[idx('input_id')]}`),
);
for (const k of csvRedKeys) if (!blockedKeys.has(k)) fail(`csv marks '${k}' red but the registry does not block it`);
for (const k of blockedKeys) if (!csvRedKeys.has(k)) fail(`registry blocks '${k}' but the csv does not mark it red`);
// A green or amber row must never be a registry-blocked row.
for (let i = 0; i < csvRows.length; i += 1) {
  const key = `${csvEngine[i]}::${csvRows[i][idx('input_id')]}`;
  if (csvColour[i] !== 'R' && blockedKeys.has(key)) fail(`csv marks blocked row '${key}' as ${csvColour[i]}`);
  if (colourOf(csvStatus[i]) === 'R' && csvColour[i] !== 'R') fail(`csv row '${key}' is blocked but not red`);
}
if (csvCounts.G + csvCounts.A + csvCounts.R !== 110) fail('csv colour counts do not sum to 110');

// ---- per-sector agreement --------------------------------------------------
for (const [engine, v] of bySector) {
  const csvTotal = csvEngine.filter((e) => e === engine).length;
  const csvRed = csvEngine.filter((e, i) => e === engine && csvColour[i] === 'R').length;
  if (csvTotal !== v.total) fail(`${engine}: csv has ${csvTotal} rows, registry has ${v.total}`);
  if (csvRed !== v.blocked) fail(`${engine}: csv has ${csvRed} red, registry has ${v.blocked} blocked`);
}

// ---- document --------------------------------------------------------------
const doc = readFileSync(DOC, 'utf8');
// A field row is `| <id> | `<field>` | <label> | <source → source> | …`. Requiring the arrow keeps a
// validation-table row ("| 7 | Evidence ↔ … |") from being counted as a field, which is how the count
// silently drifted to 118 during W11-DC.
const FIELD_ROW = /^\| \d+ \| `[^`]+` \| [^|]+ \| [A-Z/]+ → [A-Z/]+ \|/;
const tableRows = doc.split('\n').filter((l) => FIELD_ROW.test(l));
if (tableRows.length !== 110) fail(`document's field-by-field tables carry ${tableRows.length} rows, expected 110`);

// Each sector section's heading must agree with the sector totals table. The W10-DB re-baseline moved the
// totals and left four headings behind; a reconciliation whose headings contradict its tables is worse than
// one that is merely out of date, so the drift is now an assertion.
const sectorTotals = new Map<string, [number, number, number, number]>();
for (const line of doc.split('\n')) {
  const match = line.match(/^\| `(sector\.[a-z-]+)` \| `IES-\d+` \| (\d+) \| (\d+) \| (\d+) \| (\d+) \|/);
  if (match) sectorTotals.set(match[1], [Number(match[2]), Number(match[3]), Number(match[4]), Number(match[5])]);
}
const headings = [...doc.matchAll(/^### 4\.\d+ `(sector\.[a-z-]+)`[^\n]*: (\d+) required · 🟢 (\d+) · 🟡 (\d+) · 🔴 (\d+)$/gm)];
if (headings.length !== sectorTotals.size) fail(`document has ${headings.length} sector headings for ${sectorTotals.size} sector totals`);
for (const heading of headings) {
  const totals = sectorTotals.get(heading[1]);
  const headingCounts = [Number(heading[2]), Number(heading[3]), Number(heading[4]), Number(heading[5])];
  if (totals === undefined) fail(`sector heading ${heading[1]} has no totals row`);
  else if (totals.some((value, index) => value !== headingCounts[index])) {
    fail(`sector heading ${heading[1]} says ${headingCounts.join('/')} but the totals table says ${totals.join('/')}`);
  }
}

/* ---- the summary table must sum to its own Total row ----------------------
 * The sector-totals table publishes 13 engine rows AND a Total row. Until now only each row's agreement
 * with its section heading was checked, and both the heading and the total were read from the same stale
 * aggregate — so the table could contradict itself and pass. It did: capital-markets read `3/1/1` against
 * rows that summed `4/1/0`, utilities carried a phantom blocker, and materials read `0/6/4` against
 * `2/6/2`. The 13 rows summed to 64/37/15 while the Total row said 67/37/12, and the checker reported PASS.
 * A total that disagrees with its own columns is self-refuting regardless of what the registry says, so it
 * is now asserted directly.
 */
{
  const sectorRow = /^\| `sector\.[a-z-]+` \| `IES-\d+` \| (\d+) \| (\d+) \| (\d+) \| (\d+) \| (\d+) \|/;
  const sum = [0, 0, 0, 0, 0];
  for (const line of doc.split('\n')) {
    const m = line.match(sectorRow);
    if (m) for (let i = 0; i < 5; i += 1) sum[i] += Number(m[i + 1]);
  }
  const totalRow = doc.match(/^\| \*\*Total\*\* \| \| \*\*(\d+)\*\* \| \*\*(\d+)\*\* \| \*\*(\d+)\*\* \| \*\*(\d+)\*\* \| \*\*(\d+)\*\* \|/m);
  if (totalRow === null) {
    fail('document sector-totals table has no parseable **Total** row');
  } else {
    const published = totalRow.slice(1, 6).map(Number);
    if (sum.some((value, i) => value !== published[i])) {
      fail(`sector-totals table does not sum to its Total row: rows total ${sum.join('/')}, Total row says ${published.join('/')}`);
    }
    if (sum[0] !== required.length) fail(`sector-totals rows sum to ${sum[0]} required, registry has ${required.length}`);
    if (sum[3] !== blocked.length) fail(`sector-totals rows sum to ${sum[3]} red, registry blocks ${blocked.length}`);
  }
  if (sum[1] !== csvCounts.G) fail(`sector-totals rows sum to ${sum[1]} green, csv has ${csvCounts.G}`);
  if (sum[2] !== csvCounts.A) fail(`sector-totals rows sum to ${sum[2]} amber, csv has ${csvCounts.A}`);
}

/* ---- the §1.1 / §1.2 / §1.3 rosters must match the rows -------------------
 * The rosters are a second, hand-maintained copy of the same classification. Each drifted independently:
 * §1.1 still listed CM-001, utilities peRatio, MM-004 and MM-008 after all four turned green (16 rows for
 * a 12-row set), and §1.3 omitted six green rows and the entire Materials line (61 for 67). Comparing the
 * rosters back to the csv is what makes them verifiable rather than decorative.
 */
{
  const roster = (startMarker: string, endMarker: string): Map<string, string[]> => {
    const i = doc.indexOf(startMarker);
    if (i < 0) return new Map();
    const j = doc.indexOf(endMarker, i);
    const section = j > i ? doc.slice(i, j) : doc.slice(i);
    const out = new Map<string, string[]>();
    for (const line of section.split('\n')) {
      const m = line.match(/^\| ([A-Za-z][^|(]*?) \(`IES-\d+`\) \| (.+?) \|$/);
      if (m) out.set(m[1].trim(), [...m[2].matchAll(/`([^`]+)`/g)].map((x) => x[1]));
    }
    return out;
  };
  const expected = new Map<string, Set<string>>();
  for (let i = 0; i < csvRows.length; i += 1) {
    const colour = csvColour[i];
    const sector = csvRows[i][idx('sector')];
    if (!expected.has(`${colour}::${sector}`)) expected.set(`${colour}::${sector}`, new Set());
    expected.get(`${colour}::${sector}`)!.add(csvRows[i][idx('input_id')]);
  }
  const rosters: Array<[string, string, string, string]> = [
    ['§1.1 RED', '### 1.1 RED inputs', '### 1.2', 'R'],
    ['§1.2 AMBER', '### 1.2 AMBER inputs', '### 1.3', 'A'],
    ['§1.3 GREEN', '### 1.3 GREEN inputs', '\n---', 'G'],
  ];
  for (const [label, startMarker, endMarker, colour] of rosters) {
    const published = roster(startMarker, endMarker);
    for (const sector of new Set([...expected.keys()].filter((k) => k.startsWith(`${colour}::`)).map((k) => k.slice(`${colour}::`.length)))) {
      const want = expected.get(`${colour}::${sector}`)!;
      const have = new Set(published.get(sector) ?? []);
      const missing = [...want].filter((id) => !have.has(id));
      const stale = [...have].filter((id) => !want.has(id));
      if (missing.length > 0) fail(`${label} roster omits ${sector} inputs that the csv marks ${colour}: ${missing.join(', ')}`);
      if (stale.length > 0) fail(`${label} roster lists ${sector} inputs the csv does not mark ${colour}: ${stale.join(', ')}`);
    }
    for (const sector of published.keys()) {
      if (![...expected.keys()].some((k) => k === `${colour}::${sector}`)) {
        fail(`${label} roster lists sector ${sector}, which the csv marks no ${colour} rows in`);
      }
    }
  }
}

const docGreen = (doc.match(/\| 🟢 G \|/g) ?? []).length;
const docAmber = (doc.match(/\| 🟡 A \|/g) ?? []).length;
const docRed = (doc.match(/\| 🔴 R \|/g) ?? []).length;
if (docGreen !== csvCounts.G) fail(`document shows ${docGreen} greens, csv has ${csvCounts.G}`);
if (docAmber !== csvCounts.A) fail(`document shows ${docAmber} ambers, csv has ${csvCounts.A}`);
if (docRed !== csvCounts.R) fail(`document shows ${docRed} reds, csv has ${csvCounts.R}`);
if (docRed !== blocked.length) fail(`document shows ${docRed} reds, registry blocks ${blocked.length}`);

const summary = doc.match(/\| 🟢 GREEN \| \*\*(\d+)\*\*/);
if (!summary || Number(summary[1]) !== csvCounts.G) fail('document summary GREEN count does not match the tables');
const summaryA = doc.match(/\| 🟡 AMBER \| \*\*(\d+)\*\*/);
if (!summaryA || Number(summaryA[1]) !== csvCounts.A) fail('document summary AMBER count does not match the tables');
const summaryR = doc.match(/\| 🔴 RED \| \*\*(\d+)\*\*/);
if (!summaryR || Number(summaryR[1]) !== csvCounts.R) fail('document summary RED count does not match the tables');

/* ---- the blocked-input prose sentence -------------------------------------
 * The document publishes the blocked total TWICE: once as the 🔴 RED summary row above (which is
 * checked) and once as prose: "**Blocked inputs:** N — matching the registry (`U UNMAPPED + C
 * CONFLICT`)". That prose was never validated, and it silently read "18 ... (7 UNMAPPED + 11
 * CONFLICT)" for two tranches after the registry had fallen to 14 (7 + 7) — the sentence no longer
 * summed to its own total (7 + 11 = 18 vs the 14 the rest of the document reported).
 *
 * The check below is deliberately three-way: the total, the UNMAPPED count and the CONFLICT count are
 * each compared to the registry, so neither a wrong total nor a wrong breakdown can pass, and a total
 * that happens to equal U + C cannot mask an incorrect split. Each component is parsed separately so a
 * failure names which one drifted.
 */
const blockedSummary = doc.match(/\*\*Blocked inputs:\*\*\s*(\d+)[^\n]*?\(`(\d+) UNMAPPED \+ (\d+) CONFLICT`\)/);
if (blockedSummary === null) {
  fail('document does not publish a parseable "**Blocked inputs:** N ... (`U UNMAPPED + C CONFLICT`)" sentence');
} else {
  const [, docBlockedTotal, docBlockedUnmapped, docBlockedConflict] = blockedSummary.map(Number) as [number, number, number, number];
  const registryBlockedUnmapped = blocked.filter((m) => m.status === 'UNMAPPED').length;
  const registryBlockedConflict = blocked.filter((m) => m.status === 'CONFLICT').length;
  if (docBlockedTotal !== blocked.length) {
    fail(`document blocked-input sentence says ${docBlockedTotal}, registry has ${blocked.length} blocked REQUIRED inputs`);
  }
  if (docBlockedUnmapped !== registryBlockedUnmapped) {
    fail(`document blocked-input sentence says ${docBlockedUnmapped} UNMAPPED, registry has ${registryBlockedUnmapped}`);
  }
  if (docBlockedConflict !== registryBlockedConflict) {
    fail(`document blocked-input sentence says ${docBlockedConflict} CONFLICT, registry has ${registryBlockedConflict}`);
  }
  // The sentence's own arithmetic must close, independently of the registry: a breakdown that does not
  // sum to its stated total is self-contradictory even if both halves were separately plausible.
  if (docBlockedUnmapped + docBlockedConflict !== docBlockedTotal) {
    fail(`document blocked-input sentence is internally inconsistent: ${docBlockedUnmapped} + ${docBlockedConflict} != ${docBlockedTotal}`);
  }
}

console.log('W10 required-input reconciliation check');
// The per-status breakdown is derived, not literal: the previous hard-coded "(9 UNMAPPED + 12 CONFLICT)" was a
// pre-W11-DB snapshot that had survived several tranches and no longer summed to the blocked total, so the line
// read "14 blocked (9 UNMAPPED + 12 CONFLICT)". A count that disagrees with itself is a reporting defect.
const blockedUnmapped = blocked.filter((r) => r.status === 'UNMAPPED').length;
const blockedConflict = blocked.filter((r) => r.status === 'CONFLICT').length;
console.log(`  registry: ${required.length} REQUIRED · ${required.length - blocked.length} authorised · ${blocked.length} blocked (${blockedUnmapped} UNMAPPED + ${blockedConflict} CONFLICT)`);
console.log(`  clean engines: ${clean.join(', ')}`);
console.log(`  csv:      ${csvRows.length} rows · G ${csvCounts.G} / A ${csvCounts.A} / R ${csvCounts.R}`);
console.log(`  document: ${tableRows.length} table rows · G ${docGreen} / A ${docAmber} / R ${docRed}`);

if (failures.length > 0) {
  console.error(`\nFAIL — ${failures.length} problem(s):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('\nPASS — registry, CSV and document agree on every count the reconciliation publishes.');
