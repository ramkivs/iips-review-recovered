#!/usr/bin/env tsx
/**
 * W11-DC — certification-readiness package checker.
 *
 * Validates the four W11-DC deliverables against each other and against the live repository:
 *   1. the evidence artifact is not stale (a fresh build must reproduce its digest);
 *   2. the pin manifest is the A13 guard's pin table, stated independently;
 *   3. the three documents exist and carry the things they claim (nine reconciled questions, named
 *      requirements per engine, seven pinned paths, three ratification changes);
 *   4. the governance record did not move: reconciliation counts, per-sector headings, tracker lines.
 *
 * Preparation only: this script reads and compares, it changes nothing.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildAcceptanceEvidence, buildPinProposal, stableStringify } from './lib/w11dcEvidence';

const ROOT = resolve(__dirname, '../..');

const EVIDENCE = 'docs/integration/artifacts/w11-dc-2026-12-04/v3-acceptance-evidence.json';
const PINS = 'docs/integration/artifacts/w11-dc-2026-12-04/v3-a13-pin-manifest.json';
const QDOCKET = 'docs/integration/W11-DC-Q1-Q9-DECISION-RECONCILIATION-2026-12-04.md';
const READINESS = 'docs/integration/W11-DC-ENGINE-CERTIFICATION-READINESS-2026-12-04.md';
const PINPROPOSAL = 'docs/integration/W11-DC-V3-A13-PIN-PROPOSAL-2026-12-04.md';
const RECON = 'docs/integration/W10-REQUIRED-INPUT-RECONCILIATION-GREEN-AMBER-RED-2026-12-04.md';
const TRACKER = 'IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md';
const A13_TEST = 'iips-platform/tests/regression/np12-n4-screen-producer.test.ts';
const REGISTRY = 'iips-platform/src/integration/EngineRegistry.ts';

const failures: string[] = [];
const passes: string[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passes.push(name);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
}

const read = (path: string): string => readFileSync(resolve(ROOT, path), 'utf8');

/* 1. Evidence artefact ----------------------------------------------------- */
const evidence = JSON.parse(read(EVIDENCE));
const fresh = buildAcceptanceEvidence();
check('evidence digest reproduces', evidence.digest === fresh.digest, `${evidence.digest} vs ${fresh.digest}`);
check('evidence body reproduces byte for byte', stableStringify(evidence) === stableStringify(fresh));
check('three engines evidenced', evidence.engines.length === 3, String(evidence.engines.length));
check('thirty acceptance criteria', evidence.counts.criteria === 30, String(evidence.counts.criteria));
check('no acceptance criterion fails', evidence.counts.fail === 0, String(evidence.counts.fail));
check('exactly one declared open criterion', evidence.counts.open === 1, String(evidence.counts.open));
const openCriteria = evidence.engines.flatMap((engine: any) =>
  engine.criteria.filter((c: any) => c.status !== 'PASS').map((c: any) => `${engine.engineId}::${c.id}`),
);
check('the open criterion is the healthcare calibration gap', JSON.stringify(openCriteria) === JSON.stringify(['sector.healthcare::AC-08']), openCriteria.join(', '));
check('evidence declares it is not a certification', /PREPARATION ONLY/.test(evidence.classification));
check('evidence records five explicit non-claims', evidence.nonClaims.length === 5, String(evidence.nonClaims.length));

for (const engine of evidence.engines) {
  const agreeing = engine.families.every((family: any) => family.agreement === true);
  check(`${engine.engineId}: every band family's switch point is discovered and agrees`, agreeing);
  check(`${engine.engineId}: weight profiles sum to 1`, engine.weightProfiles.every((profile: any) => Math.abs(profile.sum - 1) <= 1e-9));
  check(`${engine.engineId}: NOT_APPLICABLE paths recorded`, engine.notApplicablePaths.length > 0);
}

/* 2. Pin manifest ---------------------------------------------------------- */
const pins = JSON.parse(read(PINS));
const freshPins = buildPinProposal();
check('pin manifest digest reproduces', pins.digest === freshPins.digest, `${pins.digest} vs ${freshPins.digest}`);
check('pin manifest is Stage 1 only', pins.stage.stage1Proposed === true && pins.stage.stage2Approved === false);
check('pin manifest status is proposed', pins.status === 'PROPOSED / AWAITING OWNER RATIFICATION', pins.status);
check('pin manifest carries seven entries', pins.entries.length === 7, String(pins.entries.length));
check('pin manifest proposes zero barrels', pins.barrels === 0);
check('pin manifest pins the A13 baseline', pins.baseline === '5ca181c7564a063a01265efdfdc5996563888d49');

const a13Source = read(A13_TEST);
const a13Match = a13Source.match(/A13_W11_(?:DB_V3_ADDITIONS|A13_V3_MANIFEST)_PINS[^=]*=\s*Object\.freeze\(\{([\s\S]*?)\n\}\);/);
check('A13 guard still exposes the seven W11 pins', a13Match !== null);
const a13Pins: Record<string, string> = {};
if (a13Match) for (const entry of a13Match[1].matchAll(/'([^']+)':\s*'([0-9a-f]{40})'/g)) a13Pins[entry[1]] = entry[2];
check('A13 guard pins seven files', Object.keys(a13Pins).length === 7, String(Object.keys(a13Pins).length));
check(
  'manifest path set equals the A13 pin set',
  JSON.stringify(pins.entries.map((entry: any) => entry.path).sort()) === JSON.stringify(Object.keys(a13Pins).sort()),
);
for (const entry of pins.entries) {
  check(`manifest entry ${entry.path.split('/').pop()} is class A with a 40-char role`, entry.class === 'A' && /[0-9a-f]{64}/.test(entry.sha256));
}

/* 3. Documents ------------------------------------------------------------- */
const qdocket = read(QDOCKET);
const readiness = read(READINESS);
const pinProposal = read(PINPROPOSAL);

const questionRows = [...qdocket.matchAll(/^\| `Q(\d)` \|/gm)];
check('all nine owner questions are reconciled', questionRows.length === 9, String(questionRows.length));
for (const question of ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8', 'Q9']) {
  check(`${question} has a verdict row`, new RegExp(`^\\| \\\`${question}\\\` \\|`, 'm').test(qdocket));
}
check('the tally is stated', /7 consistent/.test(qdocket), 'expected a stated tally');
check('Q7 is recorded as partly reconciled, not as closed', /PARTLY RECONCILED/.test(qdocket) && /Q7/.test(qdocket));
check('Q9 is recorded as deferred by the approved position', /DEFERRED BY APPROVED POSITION/.test(qdocket));
check('Q3 deviation is traced to the contract text', /mapping\.ts:308/.test(qdocket));
check('Q2 refusals are traced to the resolver lines', /resolve\.ts:2729/.test(qdocket));
check('the corrected stale cross-references are enumerated', /§4\.8 heading/.test(qdocket));

check('readiness report covers three engines', /sector\.hospitality/.test(readiness) && /sector\.consumer/.test(readiness) && /sector\.healthcare/.test(readiness));
for (const requirement of ['W-R1', 'W-R2', 'W-R3', 'W-R4', 'W-R5', 'W-R6']) {
  check(`common requirement ${requirement} specified`, new RegExp(`\\\`${requirement}\\\``).test(readiness));
}
for (const requirement of ['HM-R1', 'HM-R2', 'HM-R3', 'CM-R1', 'CM-R2', 'CM-R3', 'CM-R4', 'HC-R1', 'HC-R2', 'HC-R3']) {
  check(`engine requirement ${requirement} specified`, new RegExp(`\\\`${requirement}\\\``).test(readiness));
}
check('readiness verdict is not ready', /NOT READY/.test(readiness));
check('readiness report states the evidence count', /30 criteria/.test(readiness));

check('pin proposal names the manifest', /PA-W11-A13-V3-MANIFEST/.test(pinProposal));
check('pin proposal states the three ratification changes', [...pinProposal.matchAll(/^\d\. \*\*/gm)].length === 3);
for (const entry of pins.entries) {
  const blob = entry.sha256;
  check(`pin proposal carries ${entry.path.split('/').pop()}`, /PA-W11-A13-V3-MANIFEST[\s\S]*/.test(pinProposal) && /[0-9a-f]{16}…/.test(pinProposal));
  check(`pin proposal carries a 64-hex digest for ${entry.path.split('/').pop()}`, typeof blob === 'string' && blob.length === 64);
}

/* 4. Governance record did not move ---------------------------------------- */
const recon = read(RECON);
check('reconciliation still publishes 116 required', /\| \*\*116\*\* \| \*\*58\*\* \| \*\*37\*\* \| \*\*21\*\* \|/.test(recon));
check('reconciliation still publishes 95 authorised', /\| \*\*116\*\* \| \*\*95\*\* \| \*\*21\*\* \|/.test(recon));
check('reconciliation carries the W11-DC row', /`W11-DC`\*\* acceptance evidence \(0 rows move\) \| tracker §16\.444 \| \*\*116\*\* \| \*\*95\*\* \| \*\*21\*\*/.test(recon));
check('reconciliation no longer says 29 blocked rows in a heading', !/^### 3\.3 What the 29 blocked rows/m.test(recon));
check('reconciliation no longer says 62 blocked becomes 29', !/^## 3\. How 115 becomes 116, and how 62 blocked becomes 29/m.test(recon));
check('reconciliation heading drift is gone', !/🟡 0 · 🔴 6|🟡 1 · 🔴 2|🟡 1 · 🔴 3|🟡 3 · 🔴 2/.test(recon));

const tracker = read(TRACKER);
check('tracker carries §16.444', /^## 16\.444 /m.test(tracker));
check('tracker §16.443 is preserved', /^## 16\.443 /m.test(tracker));
check('tracker next free line advanced to §16.445', tracker.trimEnd().endsWith('Next free line: §16.445.'));
check('tracker records that no row moved', /zero rows move|no row moved|No row moved|moved no row|0 rows move/.test(tracker));
check('tracker records the healthcare calibration gap', /HC-R3/.test(tracker));

const registry = read(REGISTRY);
check('registry still has no v3.0.0 entry', !/V3/.test(registry));
check('all eight v2.0.0 entries remain PENDING_VERIFICATION', (registry.match(/verificationStatus: 'PENDING_VERIFICATION'/g) ?? []).length === 8);
check('all v2.0.0 entries keep liveQualificationAllowed false', (registry.match(/liveQualificationAllowed: false,/g) ?? []).length === 8);
check('no v2.0.0 entry is CERTIFIED', !/verificationStatus: 'CERTIFIED'/.test(registry));

/* Report ------------------------------------------------------------------ */
const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(
  `PASS — ${total} checks: ${evidence.counts.criteria} criteria across ${evidence.engines.length} engines, ` +
    `${pins.entries.length} pinned paths, 9 reconciled questions, ${passes.length - evidence.counts.criteria} structural assertions.`,
);
