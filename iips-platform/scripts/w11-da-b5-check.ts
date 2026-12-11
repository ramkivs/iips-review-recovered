#!/usr/bin/env tsx
/**
 * W11-DA-B5 — decision-package checker.
 *
 * Validates that the Batch 5 methodology decision report is (a) scoped to exactly the
 * Batch 5 HOLD inputs that no Phase A ruling covers, (b) complete in its per-input
 * structure, (c) consistent with the live qualification registry, and (d) aligned with
 * the corrected blocker partition published in the W10 reconciliation.
 *
 * Decision preparation only: this script reads artefacts, it changes nothing.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { allFieldMappings } from '../src/investment/qualification/mapping';

const ROOT = resolve(__dirname, '../..');
const REPORT = 'docs/integration/W11-DA-B5-BATCH5-METHODOLOGY-DECISION-REPORT-2026-12-04.md';
const MANIFEST = 'docs/integration/artifacts/w11-da-b5/batch5-inputs.json';
const RECON = 'docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md';

const failures: string[] = [];
const passes: string[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passes.push(name);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
}

interface ManifestInput {
  readonly pa: number;
  readonly id: string;
  readonly engine: string;
  readonly registryStatus: string;
  readonly recommendation: string;
  readonly engineChange: string;
  readonly calibrationChange: string;
  readonly scoresProposed: boolean;
}

const manifest = JSON.parse(readFileSync(resolve(ROOT, MANIFEST), 'utf8')) as {
  status: string;
  implementationAuthorityGranted: boolean;
  numericScoresProposed: boolean;
  inputs: ManifestInput[];
  questions: { id: string }[];
};

const report = readFileSync(resolve(ROOT, REPORT), 'utf8');
const recon = readFileSync(resolve(ROOT, RECON), 'utf8');

/* 1. Package posture ------------------------------------------------------- */
check('manifest status is READY_FOR_OWNER_DECISION', manifest.status === 'READY_FOR_OWNER_DECISION', manifest.status);
check('manifest grants no implementation authority', manifest.implementationAuthorityGranted === false);
check('manifest proposes no numeric scores', manifest.numericScoresProposed === false);
check('report banner forbids implementation', /DECISION PREPARATION ONLY/.test(report));
check('report states no numeric scores are proposed', /proposes \*\*no\*\* numeric band scores/.test(report));
for (const input of manifest.inputs) {
  check(`manifest marks ${input.engine}::${input.id} as score-free`, input.scoresProposed === false);
}

/* 2. Scope: eight inputs, none of them the two already-approved materials rows - */
const inputs = manifest.inputs;
check('exactly eight Batch 5 inputs', inputs.length === 8, `found ${inputs.length}`);
const expected = [
  'sector.healthcare::HC-007',
  'sector.healthcare::HC-012',
  'sector.hospitality::ebitdaMargin',
  'sector.hospitality::roic',
  'sector.consumer::priceContribution',
  'sector.consumer::marginResilience',
  'sector.consumer::roic',
  'sector.technology::evRevenue',
];
const ids = inputs.map((i) => `${i.engine}::${i.id}`);
check('input set is exactly the eight uncovered HOLD rows', JSON.stringify([...ids].sort()) === JSON.stringify([...expected].sort()),
  `got ${[...ids].sort().join(', ')}`);
check('already-approved materials rows are excluded',
  !ids.includes('sector.materials::MM-004') && !ids.includes('sector.materials::MM-008'));

/* 3. Registry agreement ---------------------------------------------------- */
const rows = allFieldMappings() as unknown as {
  engineId: string; field: string; requirement: string; status: string;
}[];
for (const input of inputs) {
  const key = `${input.engine}::${input.id}`;
  const row = rows.find((r) => r.engineId === input.engine && r.field === input.id);
  check(`registry row exists: ${key}`, !!row);
  if (!row) continue;
  check(`registry requirement REQUIRED: ${key}`, row.requirement === 'REQUIRED', row.requirement);
  // The manifest is the DA-B5 snapshot taken when these rows were UNMAPPED/CONFLICT; the live registry must
  // now show the recommendation carried out (W11-DB, tracker §16.443), never the old blocker status.
  check(`manifest recorded a blocker at DA-B5: ${key}`, input.registryStatus === 'UNMAPPED' || input.registryStatus === 'CONFLICT', input.registryStatus);
  check(`recommendation implemented in the live registry: ${key}`, row.status === 'MAPPED' || row.status === 'DERIVED', row.status);
  check(`recommendation is stated: ${key}`, input.recommendation.length > 20);
}
const blocked = rows.filter((r) => r.requirement === 'REQUIRED' && (r.status === 'UNMAPPED' || r.status === 'CONFLICT'));
check('registry publishes the post-W11-DB blocked set', blocked.length === 21, String(blocked.length));

/* 4. Every input carries the six required elements ------------------------- */
const sections = report.split(/^### 3[.][0-9]+ /m).slice(1);
check('report has one detailed subsection per input', sections.length === 8, `found ${sections.length}`);
const requiredElements: [string, RegExp][] = [
  ['intent', /meant to measure/i],
  ['why not approved', /Why the current methodology is not approved/i],
  ['options with implications', /[|] Option [|]/],
  ['recommendation with rationale', /Recommendation — Option [ABC]/],
  ['implementation and testing work', /Work after approval/],
];
for (const section of sections) {
  const label = section.slice(0, 55).split('\n')[0];
  for (const [name, pattern] of requiredElements) {
    check(`${label} contains ${name}`, pattern.test(section));
  }
}
const headings = sections.map((s) => s.slice(0, 55).split('\n')[0]).join(' | ');
for (const input of inputs) {
  check(`detail section present for ${input.engine}::${input.id}`, headings.includes(input.id));
}

/* 5. Consolidated decision table ------------------------------------------ */
const tableRows = [...report.matchAll(/^[|] ([0-9]) [|] ([^|]+) [|] ([A-Za-z]+) [|] ([0-9]{3}) [|]/gm)];
check('consolidated decision table has eight rows', tableRows.length === 8, `found ${tableRows.length}`);
const tableKeys = tableRows.map((m) => {
  const cell = m[2];
  const quoted = cell.match(/`([A-Za-z0-9-]+)`/);
  const field = quoted ? quoted[1] : cell.replace(/`/g, '').trim();
  return `sector.${m[3].toLowerCase()}::${field}`;
});
for (const key of expected) {
  check(`decision table row for ${key}`, tableKeys.includes(key), tableKeys.join(', '));
}
check('decision table lists no ninth input', tableRows.length === 8);

/* 6. Partition and closure in the reconciliation ---------------------------- */
// W11-DB (tracker §16.443) implemented these eight rows, so the reconciliation no longer publishes a
// no-method bucket for them and the blocked total fell to 21. This checker follows the artefact rather
// than pinning the pre-implementation numbers.
check('reconciliation no longer publishes a Batch 5 no-method bucket',
  !/no approved method yet\*\* [|]/.test(recon));
check('reconciliation publishes 12 approved-unimplemented rows', /implementation not granted\*\* \(`G-3` territory\) [|] 12 [|]/.test(recon));
check('reconciliation carries the correction note', /Correction recorded 2026-12-04/.test(recon));
check('reconciliation publishes the W11-DB closure row', /`W11-DB`\*\* Batch 5 implementation \(8 rows\) \| tracker §16\.443 \| \*\*116\*\* \| \*\*95\*\* \| \*\*21\*\*/.test(recon));
check('reconciliation publishes the post-W11-DB colour counts', /58 \/ 37 \/ 21|G 58 \/ A 37 \/ R 21|58 \+ 37 \+ 21/.test(recon));

/* 7. Questions raised ------------------------------------------------------ */
check('at least eight owner questions recorded', manifest.questions.length >= 8, String(manifest.questions.length));

/* Report ------------------------------------------------------------------ */
const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const f of failures) console.error(`  x ${f}`);
  process.exit(1);
}
console.log(`PASS — ${total} checks: ${inputs.length} Batch 5 inputs, ${sections.length} detailed sections, ${tableRows.length} decision rows, ${manifest.questions.length} owner questions.`);
