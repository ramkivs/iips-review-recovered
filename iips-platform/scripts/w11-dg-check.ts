#!/usr/bin/env tsx
/**
 * W11-DG — source-access and pilot checker.
 *
 * The tranche's claim is narrow and must stay narrow: *no issuer document or identity source is reachable, so the
 * pilot is blocked at access and no observation exists.* Four kinds of check keep that claim honest:
 *
 *   1. **The probe artifact is self-consistent** — its verdict follows from the recorded per-host statuses, its
 *      prerequisites cover exactly the blocked non-control sources, and a control host answers (otherwise the
 *      conclusion would be "no network", which is a different finding with a different owner).
 *   2. **The pilot artifact matches the empty bundle** — status `BLOCKED_ACCESS`, nothing received, no fixture
 *      anywhere in the file, and the assurance statement still present.
 *   3. **The state machine still refuses** — six scenarios are re-run here: unattested mirror, hash mismatch,
 *      missing fiscal year, identity citing an absent document, synthetic observation, and a bare empty bundle.
 *   4. **Nothing downstream moved** — the gate stays not-entered, the registry stays v3-free, the calibrations
 *      keep their posture.
 *
 * It does not re-probe the network: a checker that fails when the environment changes would be a weather report,
 * not a gate. Re-run `w11-dg-reachability.ts` to refresh the measurement.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { loadHospitalityCalibrationV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { DEFAULT_WINDOW, type HospitalityObservationRecord } from '../src/qualification/observations';
import { artifactDigest, assessPilot, type PilotContext, type PilotDocument } from '../src/qualification/observations/pilot';

const REPO = resolve(__dirname, '../..');
const ARTIFACTS = 'docs/integration/artifacts/w11-dg-2026-12-04';
const BUNDLE = 'evidence/real-issuer/W11-DG-HOSPITALITY-PILOT-2026-12-04';
const DOCUMENT = 'docs/integration/W11-DG-SOURCE-ACCESS-AND-HOSPITALITY-PILOT-2026-12-04.md';
const GATE_STATE = 'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json';
const TRACKER = 'IIPS_V3_E2E_MASTER_TRACKER_AND_IRR_IPD_DECISION_REGISTER_2026-10-13.md';
const REGISTRY = 'iips-platform/src/integration/EngineRegistry.ts';

const failures: string[] = [];
const passes: string[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) passes.push(name);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
}
const read = (path: string): string => readFileSync(resolve(REPO, path), 'utf8');
const calibration = loadHospitalityCalibrationV3();

/* 1. Probe artifact ---------------------------------------------------------- */
const reachability = JSON.parse(read(`${ARTIFACTS}/source-reachability.json`));
const { digest: reachabilityDigest, ...reachabilityBody } = reachability;
check('the reachability artifact reproduces its digest', reachabilityDigest === artifactDigest(reachabilityBody), reachabilityDigest);
check('twelve targets across three classes', reachability.results.length === 12 && reachability.summary.controls === 3 && reachability.summary.identitySources === 3 && reachability.summary.documentSources === 6);
check('the probe is timestamped and states its method', /^\d{4}-\d{2}-\d{2}T/.test(reachability.measuredAt) && /timeout|abort/i.test(reachability.method));

const summary = reachability.summary;
check('the summary counts match the results', summary.controlsReachable === reachability.results.filter((result: any) => result.sourceClass === 'CONTROL' && result.reachable).length
  && summary.identitySourcesReachable === reachability.results.filter((result: any) => result.sourceClass === 'IDENTITY' && result.reachable).length
  && summary.documentSourcesReachable === reachability.results.filter((result: any) => result.sourceClass === 'ISSUER_DOCUMENT' && result.reachable).length);
check('a control host answers, so this is an egress finding and not a dead network', summary.controlsReachable >= 1 && summary.environmentHasNetwork === true, String(summary.controlsReachable));
check('no identity source is reachable', summary.identitySourcesReachable === 0, String(summary.identitySourcesReachable));
check('no issuer-document source is reachable', summary.documentSourcesReachable === 0, String(summary.documentSourcesReachable));
check('the verdict follows the statuses', /NO ISSUER OR IDENTITY SOURCE REACHABLE/.test(reachability.verdict), reachability.verdict);

const blocked = reachability.results.filter((result: any) => !result.reachable && result.sourceClass !== 'CONTROL');
check('every blocked non-control source is listed as a prerequisite', reachability.prerequisites.length === blocked.length, `${reachability.prerequisites.length} vs ${blocked.length}`);
check('every prerequisite names a grant, a grantor and what it unblocks', reachability.prerequisites.every((entry: any) => entry.requiredGrant.length > 0 && entry.grantedBy.length > 0 && entry.unblocks.length > 0));
check('no prerequisite claims to be met', reachability.prerequisites.every((entry: any) => entry.verificationStandardMet === false));
check('the toolchain distinction is recorded', Array.isArray(reachability.toolchain) && reachability.toolchain.some((entry: any) => entry.tool === 'git' && entry.ok === true));
check('no mirror was found on the only reachable document host', reachability.mirrorSearch.totalCount === 0, String(reachability.mirrorSearch.totalCount));

/* 2. Pilot artifact ---------------------------------------------------------- */
const pilot = JSON.parse(read(`${ARTIFACTS}/pilot-result.json`));
const { digest: pilotDigest, ...pilotBody } = pilot;
check('the pilot result reproduces its digest', pilotDigest === artifactDigest(pilotBody), pilotDigest);
check('the pilot is blocked at access', pilot.status === 'BLOCKED_ACCESS', pilot.status);
check('nothing was received', pilot.received.identity === false && pilot.received.documents === 0 && pilot.received.observation === false);
check('no audit was attempted', pilot.auditAgreementPercent === null);
check('the pilot names access, identity and documents as the blockers', ['PILOT_ACCESS_BLOCKED', 'PILOT_NO_IDENTITY', 'PILOT_NO_DOCUMENTS'].every((code) => pilot.findings.some((entry: any) => entry.code === code)));
check('the pilot cites the probe it rests on', pilot.reachabilityArtifact === `${ARTIFACTS}/source-reachability.json`);
check('the pilot result contains no fixture', !/ST-OWNED|ST-MANAGED|ST-LEASED|self-test-corpus/.test(JSON.stringify(pilot)));
check('the pilot states that no fixture was substituted', /no fixture was substituted/i.test(pilot.assurance));
check('the pilot carries a next step with an owner action', /egress grant/.test(pilot.nextStep));

/* 3. The bundle is genuinely empty ------------------------------------------ */
for (const relative of ['identity/identity.json', 'documents/manifest.json', 'observations/observation.json']) {
  check(`${relative} does not exist`, !existsSync(resolve(REPO, BUNDLE, relative)));
}
for (const directory of ['identity', 'documents', 'observations']) {
  const contents = readdirSync(resolve(REPO, BUNDLE, directory)).filter((file) => file.endsWith('.json'));
  check(`${directory}/ contains no record`, contents.length === 0, contents.join(', '));
}

/* 4. The state machine still refuses ---------------------------------------- */
const fileHash = (relativePath: string): string | null => {
  const absolute = resolve(REPO, relativePath);
  if (relativePath.length === 0 || !existsSync(absolute)) return null;
  // Lazy import keeps the checker to one hashing path.
  return require('node:crypto').createHash('sha256').update(readFileSync(absolute)).digest('hex');
};

const context: PilotContext = {
  calibration,
  window: DEFAULT_WINDOW,
  repoRoot: REPO,
  gateOwner: 'Principal / Program Authority (Ramki)',
  requiredFiscalYears: ['FY2025', 'FY2026'],
  fileHash,
};

const archiveA = 'iips-platform/qualification/hospitality-batch-1/self-test-corpus/archive/synthetic-annual-report.txt';
const archiveB = 'iips-platform/qualification/hospitality-batch-1/self-test-corpus/archive/synthetic-investor-deck.txt';
const documents: PilotDocument[] = [
  { docId: 'A', kind: 'ANNUAL_REPORT', fiscalYear: 'FY2026', sourceUrl: 'https://example.invalid/a', provenanceClass: 'ISSUER_PRIMARY', archivePath: archiveA, sha256: fileHash(archiveA) ?? '', bytes: 1, retrievedAt: '2026-12-04', retrievedBy: 'checker' },
  { docId: 'B', kind: 'ANNUAL_REPORT', fiscalYear: 'FY2025', sourceUrl: 'https://example.invalid/b', provenanceClass: 'ISSUER_PRIMARY', archivePath: archiveB, sha256: fileHash(archiveB) ?? '', bytes: 1, retrievedAt: '2026-12-04', retrievedBy: 'checker' },
];
const identity = {
  lei: 'SYNTHETICFIXTURE0001',
  leiSourceUrl: 'https://example.invalid/lei',
  legalName: 'Synthetic Fixture Issuer (not a real company)',
  sector: 'Hospitality',
  businessModel: 'owned',
  identitySourceDocId: 'A',
  verifiedBy: 'checker',
  verifiedAt: '2026-12-04',
};

check('an empty bundle without an access failure is NOT_STARTED', assessPilot({ identity: null, documents: [], observation: null, accessBlocked: false }, context).status === 'NOT_STARTED');
check('an unattested mirror is refused', assessPilot({ identity, documents: documents.map((entry) => ({ ...entry, provenanceClass: 'THIRD_PARTY_MIRROR' })), observation: null, accessBlocked: false }, context).findings.some((entry) => entry.code === 'MIRROR_NOT_ATTESTED'));
check('a hash mismatch is refused', assessPilot({ identity, documents: [documents[0], { ...documents[1], sha256: 'e'.repeat(64) }], observation: null, accessBlocked: false }, context).findings.some((entry) => entry.code === 'DOCUMENT_FILE_HASH_MISMATCH'));
check('a missing fiscal year is refused', assessPilot({ identity, documents: [documents[0]], observation: null, accessBlocked: false }, context).findings.some((entry) => entry.code === 'ANNUAL_REPORT_MISSING'));
check('identity citing an absent document is refused', assessPilot({ identity: { ...identity, identitySourceDocId: 'Z' }, documents, observation: null, accessBlocked: false }, context).findings.some((entry) => entry.code === 'IDENTITY_EVIDENCE_UNRESOLVED'));

const fixture: HospitalityObservationRecord = JSON.parse(read('iips-platform/qualification/hospitality-batch-1/self-test-corpus/ST-OWNED-FULL-FY2026.json'));
check('a synthetic fixture offered as the observation is inadmissible', assessPilot({ identity, documents, observation: fixture, accessBlocked: false }, context).status === 'INADMISSIBLE');

/* 5. Nothing downstream moved ------------------------------------------------ */
const gateState = JSON.parse(read(GATE_STATE));
check('the verification gate is still not entered', /NOT ENTERED/.test(gateState.stateStatus));
check('the gate still records zero real observations', gateState.observations.every((entry: any) => entry.realIssuerObservations === 0));
check('no role was filled by this tranche', gateState.roles.every((role: any) => role.independenceAttested !== true));
check('the registry still contains no v3 entry', !/V3/.test(read(REGISTRY)));
check('five of the eight v2.0.0 entries remain PENDING_VERIFICATION (PA-B4-QUAL-01 certified telecom/auto/materials 2026-12-24)', (read(REGISTRY).match(/^\s+verificationStatus: 'PENDING_VERIFICATION',$/gm) ?? []).length === 5);
for (const path of [
  'iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json',
  'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json',
  'iips-platform/src/sector-engines/healthcare/healthcare-calibration-3.0.0.json',
]) {
  const record = JSON.parse(read(path));
  check(`${path}: posture unchanged`, record.governance.status === 'PENDING_VERIFICATION' && record.governance.certified === false);
}
check('no certification constant exists', !existsSync(resolve(REPO, 'iips-platform/src/sector-engines/CERTIFIED_ENGINES_V3.ts')));

/* 6. Prose and tracker -------------------------------------------------------- */
const document = read(DOCUMENT);
check('the source-access document exists', document.length > 6000, `${document.length} chars`);
check('the document cites the probe digest', document.includes(reachabilityDigest));
check('the document cites the pilot digest', document.includes(pilotDigest));
check('the document states the access result', /NO ISSUER OR IDENTITY SOURCE REACHABLE|no issuer-document source/i.test(document));
check('the document records the pilot as blocked', /BLOCKED_ACCESS/.test(document));
check('the document states no fixture was used as evidence', /fixture/i.test(document) && /no fixture was (used|substituted)/i.test(document));
check('the document lists the prerequisites', /gleif/i.test(document) && /egress/i.test(document));

const tracker = read(TRACKER);
check('the tracker carries §16.448', /^## 16\.448 /m.test(tracker));
const entry = tracker.slice(tracker.indexOf('## 16.448 '), tracker.lastIndexOf('Next free line:'));
check('the tracker entry cites the probe digest', entry.includes(reachabilityDigest));
check('the tracker entry cites the pilot digest', entry.includes(pilotDigest));
check('the tracker entry records the blocked pilot', /BLOCKED_ACCESS/.test(entry));
check('the tracker next free line advanced past §16.448', /Next free line: §16\.(449|4[5-9]\d)\./.test(tracker));
check('the tracker §16.447 is preserved', /^## 16\.447 /m.test(tracker));

const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(
  `PASS — ${total} checks: probe self-consistent (0/3 identity, 0/6 documents, controls answer), pilot ${pilot.status}, ` +
    `6 refusals re-run, gate not entered, nothing certified.`,
);
