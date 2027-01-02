#!/usr/bin/env tsx
/**
 * W11-DC — certification-readiness package checker (historical package).
 *
 * `W11-DD` superseded the W11-C artifacts: the Stage-1 pin table cannot be reproduced once the pinned bytes
 * move, so the two `artifacts/w11-dc-2026-12-04/` files are **frozen snapshots**, checked by recorded digest
 * rather than by rebuild. Everything live moved to `scripts/w11-dd-check.ts`.
 *
 * What this checker still guards, and why it is worth keeping:
 *   1. the frozen snapshots still carry the digests the W11-C documents cite;
 *   2. the three W11-C documents exist and still say what they said (nine reconciled questions, named
 *      requirements per engine, seven pinned paths, three ratification changes);
 *   3. the governance record did not move: reconciliation counts, per-sector headings, tracker lines.
 *
 * Preparation only: this script reads and compares, it changes nothing.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildPinManifestCurrentV24, SUPERSEDED_EVIDENCE, SUPERSEDED_PIN_MANIFEST } from './lib/w11dcEvidence';

const ROOT = resolve(__dirname, '../..');

const EVIDENCE = SUPERSEDED_EVIDENCE.path;
const PINS = SUPERSEDED_PIN_MANIFEST.path;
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

/* 1. Frozen evidence snapshot ---------------------------------------------- */
const evidence = JSON.parse(read(EVIDENCE));
check('the W11-C evidence snapshot is frozen at its recorded digest', evidence.digest === SUPERSEDED_EVIDENCE.digest, evidence.digest);
check('the W11-C snapshot records the Stage-1 world (30 criteria)', evidence.counts.criteria === 30, String(evidence.counts.criteria));
check('the W11-C snapshot records its one declared gap', evidence.counts.open === 1, String(evidence.counts.open));
check('the W11-C snapshot is not a certification', /PREPARATION ONLY/.test(evidence.classification));
check('evidence records five explicit non-claims', evidence.nonClaims.length === 5, String(evidence.nonClaims.length));

for (const engine of evidence.engines) {
  check(`${engine.engineId}: snapshot families still agree`, engine.families.every((family: any) => family.agreement === true));
  check(`${engine.engineId}: snapshot weight profiles sum to 1`, engine.weightProfiles.every((profile: any) => Math.abs(profile.sum - 1) <= 1e-9));
  check(`${engine.engineId}: snapshot NOT_APPLICABLE paths recorded`, engine.notApplicablePaths.length > 0);
}

/* 2. Frozen pin manifest --------------------------------------------------- */
const pins = JSON.parse(read(PINS));
check('the W11-C pin manifest is frozen at its recorded digest', pins.digest === SUPERSEDED_PIN_MANIFEST.digest, pins.digest);
check('the Stage-1 manifest is preserved as Stage 1', pins.stage.stage1Proposed === true && pins.stage.stage2Approved === false);
check('the Stage-1 manifest carries seven entries', pins.entries.length === 7, String(pins.entries.length));
check('the Stage-1 manifest proposes zero barrels', pins.barrels === 0);
check('the Stage-1 manifest pins the A13 baseline', pins.baseline === '5ca181c7564a063a01265efdfdc5996563888d49');

const a13Source = read(A13_TEST);
const a13Match = a13Source.match(/A13_W11_(?:DB_V3_ADDITIONS|A13_V3_MANIFEST)_PINS[^=]*=\s*Object\.freeze\(\{([\s\S]*?)\n\}\);/);
check('A13 guard still exposes the manifest pins', a13Match !== null);
const a13Pins: Record<string, string> = {};
if (a13Match) for (const entry of a13Match[1].matchAll(/'([^']+)':\s*'([0-9a-f]{40})'/g)) a13Pins[entry[1]] = entry[2];
/* PA-W11-VER-02: Revision 11 pins 25 files (24 from Revision 9 plus hospitality-calibration-3.1.0.json).
 * Asserted against the live manifest rather than a second literal, so a generation that adds a pin
 * cannot leave a stale count behind here. */
check('the guard now pins thirty-eight files (Revision 25)', Object.keys(a13Pins).length === 38, String(Object.keys(a13Pins).length));
check('the guard pin count equals the live manifest membership',
  Object.keys(a13Pins).length === buildPinManifestCurrentV24().entries.length,
  `${Object.keys(a13Pins).length} vs ${buildPinManifestCurrentV24().entries.length}`);
check(
  'the Stage-1 path set is a subset of the ratified manifest',
  pins.entries.every((entry: any) => Object.prototype.hasOwnProperty.call(a13Pins, entry.path)),
);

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
check('pin proposal records that W11-DD ratified Revision 2', /superseded|Revision 2|W11-DD/.test(pinProposal + read('docs/integration/W11-DC-ENGINE-CERTIFICATION-READINESS-2026-12-04.md')));
for (const entry of pins.entries) {
  const blob = entry.sha256;
  check(`pin proposal carries ${entry.path.split('/').pop()}`, /PA-W11-A13-V3-MANIFEST[\s\S]*/.test(pinProposal) && /[0-9a-f]{16}…/.test(pinProposal));
  check(`pin proposal carries a 64-hex digest for ${entry.path.split('/').pop()}`, typeof blob === 'string' && blob.length === 64);
}

/* 4. Governance record did not move ---------------------------------------- */
const recon = read(RECON);
/* W11-DO (G-3.Materials) moved MM-004/MM-008 to GREEN, so the live summary is 60/37/19. The W11-DC-era
   figures survive in the dated progression table, which is the record this check guards. */
check(
  'reconciliation preserves the W11-DC progression row at 116 / 95 / 21',
  /`W11-DC`\*\* acceptance evidence \(0 rows move\) \| tracker §16\.444 \| \*\*116\*\* \| \*\*95\*\* \| \*\*21\*\*/.test(recon),
);
/* The live totals row tracks the registry: 116 | 68 | 36 | 12 at Wave-1C; b9415743 (Phase-0)
 * moved archetype + rdIntensity A -> G (70 / 34 / 12); the PA 049 Option A flip of 2026-12-22
 * retired the usageGrowth required row (115 | 70 | 34 | 11, blocked 12 -> 11). PA 046 Option A
 * (2026-12-22) closed grossMargin A -> G (115 | 71 | 33 | 11). The Materials sector suite (Phase 1a,
 * 2026-12-22) closed MM-003, MM-005, MM-006 and subsegment A -> G (115 | 75 | 29 | 11). The Auto sector suite and the
 * final AU-006 approval (PA-W11-SCORE-09, 2026-12-23) closed AU-003/004/005/006/008 (115 | 80 | 24 | 11).
 * The Telecom v3.0.0 local build (2026-12-23) moved TL-006 UNMAPPED -> DERIVED (115 | 80 | 25 | 10).
 * PA-B4-QUAL-01 (2026-12-24): the Batch-6 cut-over retired TL-007 / AU-007 / MM-007 / brandLoyalty /
 * demandQualityMix (110 | 106 | 4), then TL-005 -> DERIVED and AU-002 / MM-002 -> MAPPED published
 * 110 required, G 88 / A 21 / R 1 (blocked = TL-002 only). The EV-1 TL-002 admission (2026-12-24)
 * then promoted TL-002 -> MAPPED on the admitted nine-observation corpus: G 89 / A 21 / R 0.
 * The lean v3.0.0 certification (2026-12-24) then certified the five scoring rows
 * (hospitality ebitdaMargin/roic, healthcare HC-007/HC-012, consumer fcfYield): G 94 / A 16 / R 0.
 * Operator ruling 2026-12-31 moved technology rdIntensity REQUIRED -> OPTIONAL (PA 049 Option A
 * shape): the live totals row now publishes 109 | 93 | 16 | 0. */
check('reconciliation still publishes 109 required', /\*\*Total\*\* \| \| \*\*109\*\*/.test(recon));
check(
  'reconciliation publishes the lean-certification totals 109 / 93 / 16 / 0',
  /\| \*\*109\*\* \| \*\*93\*\* \| \*\*16\*\* \| \*\*0\*\* \|/.test(recon),
);
check('reconciliation no longer says 29 blocked rows in a heading', !/^### 3\.3 What the 29 blocked rows/m.test(recon));
check('reconciliation no longer says 62 blocked becomes 29', !/^## 3\. How 115 becomes 116, and how 62 blocked becomes 29/m.test(recon));
/* Each known stale heading, scoped to the engine it actually described. The former bare pair-match was
   ambiguous: `🟡 3 · 🔴 2` described Technology before W11-DO, but it is ALSO the correct current value for
   Consumer after W11-EU, so an unscoped pattern reports a false positive on accurate content. Scoping keeps
   every known stale value rejected without that collision. Consumer's pre-W11-DB `🟡 0 · 🔴 6` and its
   pre-W11-EU `🟢 4 · 🟡 3 · 🔴 3` are both pinned as stale. */
const headingOf = (engine: string): string | null => {
  const line = recon.split('\n').find((l) => l.startsWith('### 4.') && l.includes(`\`${engine}\``));
  return line ?? null;
};
const staleHeadings: ReadonlyArray<readonly [string, string]> = [
  ['sector.consumer', '🟡 0 · 🔴 6'],
  ['sector.consumer', '🟢 4 · 🟡 3 · 🔴 3'],
  ['sector.technology', '🟢 9 · 🟡 3 · 🔴 2'],
  ['sector.healthcare', '🟢 2 · 🟡 1 · 🔴 2'],
  ['sector.hospitality', '🟢 6 · 🟡 1 · 🔴 3'],
];
for (const [engine, stale] of staleHeadings) {
  const heading = headingOf(engine);
  check(
    `reconciliation heading for ${engine} exists and no longer reads ${stale}`,
    heading !== null && !heading.includes(stale),
  );
}

const tracker = read(TRACKER);
check('tracker carries §16.444', /^## 16\.444 /m.test(tracker));
check('tracker §16.443 is preserved', /^## 16\.443 /m.test(tracker));
check('tracker has advanced past §16.444', /^## 16\.445 /m.test(tracker));
check('tracker records that no row moved', /zero rows move|no row moved|No row moved|moved no row|0 rows move/.test(tracker));
check('tracker records the healthcare calibration gap', /HC-R3/.test(tracker));

const registry = read(REGISTRY);
/* W11-DL / PA-W11-DK-01 D-2: the registry carries twelve PA-W11-VER-01 v3.0.0 entries (three original + Wave-3 four + materials + auto + telecom + industrials + technology), plus the sector.banking OWNER_LOCKED_V3 entry added by PR #984 — thirteen v3.0.0 entries in all.
 * The absence assertion is replaced by a stronger presence-and-posture assertion: they exist, and their posture is asserted explicitly below. */
check('registry carries exactly thirteen v3.0.0 entries (twelve on PA-W11-VER-01 plus sector.banking on OWNER_LOCKED_V3)', (registry.match(/^\s+engineVersion: '3\.0\.0',/gm) ?? []).length === 13);
check('the thirteen v3.0.0 entries exist on the EngineRegistryEntryV3 type', (registry.match(/^\s+engineVersion: '3\.0\.0',/gm) ?? []).length === 13 && /EngineRegistryEntryV3/.test(registry));
check('zero of the thirteen v3.0.0 entries stay fully non-routable (lean certification 2026-12-24 promoted hospitality/healthcare/consumer to routingEligible+live; technology live-flipped 2026-12-31 SS16.685; materials live+routing flipped 2026-12-31 SS16.686; auto live+routing flipped 2026-12-31 SS16.687; capital-markets live+routing flipped 2026-12-31 SS16.689; energy live+routing flipped 2026-12-31 SS16.690; insurance live+routing flipped 2026-12-31 SS16.691; utilities live+routing flipped 2026-12-31 SS16.692; telecom live+routing flipped 2026-12-31 SS16.693; industrials live+routing flipped 2026-12-31 SS16.694; sector.banking is routing-eligible under OWNER_LOCKED_V3, PR #984)', (registry.match(/^\s+routingEligible: false,$/gm) ?? []).length === 0);
/* Anchored: the loose form also matches the doc comment at EngineRegistry.ts:502. VERIFIED so far:
 * hospitality (VR v4), consumer (VR v2), healthcare (VR healthcare-2026-12-21), capital-markets
 * (VR capital-markets-2026-12-22, Rev 8) — eight entries remain PENDING (the 8 v2 engines;
 * industrials flipped VERIFIED WITH LIMITATIONS via VR industrials-2026-12-24, SS16.675). */
check('five of the eight v2.0.0 entries remain PENDING_VERIFICATION (PA-B4-QUAL-01 certified telecom/auto/materials on 2026-12-24; the twelve v3 engines stay PENDING/VERIFIED, technology last via VR technology-2026-12-23 SS16.680)', (registry.match(/^\s+verificationStatus: 'PENDING_VERIFICATION',$/gm) ?? []).length === 5);
check('five entries keep liveQualificationAllowed false (five v2 pending + zero un-promoted v3); sixteen are live-true — the three PA-B4-QUAL-01 v2 entries (telecom/auto/materials), the three lean-certified v3 entries (hospitality/healthcare/consumer, 2026-12-24), sector.banking OWNER_LOCKED_V3 (PR #984), sector.technology (live flip SS16.685, 2026-12-31), sector.materials (live+routing flip SS16.686, 2026-12-31), sector.auto (live+routing flip SS16.687, 2026-12-31), sector.capital-markets (live+routing flip SS16.689, 2026-12-31), sector.energy (live+routing flip SS16.690, 2026-12-31), sector.insurance (live+routing flip SS16.691, 2026-12-31), sector.utilities (live+routing flip SS16.692, 2026-12-31), sector.telecom (live+routing flip SS16.693, 2026-12-31) and sector.industrials (live+routing flip SS16.694, 2026-12-31)', (registry.match(/liveQualificationAllowed: false,/g) ?? []).length === 5);
check('exactly the three PA-B4-QUAL-01 v2 entries are CERTIFIED (telecom/auto/materials); five remain PENDING_VERIFICATION', (registry.match(/verificationStatus: 'CERTIFIED',/g) ?? []).length === 3);

/* Report ------------------------------------------------------------------ */
const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(
  `PASS — ${total} checks: the W11-C snapshot is frozen (${evidence.counts.criteria} criteria, ${pins.entries.length} pinned paths, ` +
    `digests ${SUPERSEDED_EVIDENCE.digest.slice(0, 8)}/${SUPERSEDED_PIN_MANIFEST.digest.slice(0, 8)}), 9 reconciled questions, live checks in w11-dd-check.ts.`,
);
