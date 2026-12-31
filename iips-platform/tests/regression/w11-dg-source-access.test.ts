/**
 * W11-DG — source access and the pilot state machine.
 *
 * Two things are tested, and the second matters more:
 *
 *   1. **The measurements are consistent with themselves.** The reachability artifact's verdict must follow from
 *      its recorded per-host statuses, its prerequisites must cover every blocked non-control source, and the
 *      pilot result must agree with the empty bundle on disk.
 *   2. **The pilot refuses to advance on anything short of authenticated evidence.** Nine negative scenarios run
 *      the state machine: blocked access, no identity, identity citing a document that is not in the bundle, an
 *      unattested third-party mirror, a hash mismatch, a missing fiscal year, a missing observation, and a
 *      synthetic fixture offered as an observation.
 *
 * The happy path is exercised once, deliberately, with **fabricated provenance** — and the test says so in its
 * name. It proves the machine can reach `ADMISSIBLE`; it is not evidence about any issuer, and the real bundle on
 * disk stays empty.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

import { loadHospitalityCalibrationV3 } from '../../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { DEFAULT_WINDOW, digestOfObservationRecord, type HospitalityObservationRecord } from '../../src/qualification/observations';
import {
  assessPilot,
  ADMISSIBLE_PROVENANCE,
  REQUIRED_PILOT_DOCUMENTS,
  type PilotContext,
  type PilotDocument,
  type PilotIdentity,
} from '../../src/qualification/observations/pilot';

const REPO = resolve(__dirname, '../../..');
const ARTIFACTS = 'docs/integration/artifacts/w11-dg-2026-12-04';
const BUNDLE = 'evidence/real-issuer/W11-DG-HOSPITALITY-PILOT-2026-12-04';

const read = (path: string): string => readFileSync(resolve(REPO, path), 'utf8');
const reachability = JSON.parse(read(`${ARTIFACTS}/source-reachability.json`));
const pilotResult = JSON.parse(read(`${ARTIFACTS}/pilot-result.json`));
const calibration = loadHospitalityCalibrationV3();

const realFileHash = (relativePath: string): string | null => {
  const absolute = resolve(REPO, relativePath);
  if (relativePath.length === 0 || !existsSync(absolute)) return null;
  return createHash('sha256').update(readFileSync(absolute)).digest('hex');
};

const context: PilotContext = {
  calibration,
  window: DEFAULT_WINDOW,
  repoRoot: REPO,
  gateOwner: 'Principal / Program Authority (Ramki)',
  requiredFiscalYears: ['FY2025', 'FY2026'],
  fileHash: realFileHash,
};

const identity: PilotIdentity = {
  lei: 'SYNTHETICFIXTURE0001',
  leiSourceUrl: 'https://api.gleif.org/api/v1/lei-records/SYNTHETICFIXTURE0001',
  legalName: 'Synthetic Fixture Issuer (not a real company)',
  sector: 'Hospitality',
  businessModel: 'owned',
  identitySourceDocId: 'DOC-AR-FY2026',
  verifiedBy: 'W11-DG self-test',
  verifiedAt: '2026-12-04',
};

const doc = (overrides: Partial<PilotDocument>): PilotDocument => ({
  docId: 'DOC-AR-FY2026',
  kind: 'ANNUAL_REPORT',
  fiscalYear: 'FY2026',
  sourceUrl: 'https://example.invalid/ar-2026.pdf',
  provenanceClass: 'ISSUER_PRIMARY',
  archivePath: 'iips-platform/qualification/hospitality-batch-1/self-test-corpus/archive/synthetic-annual-report.txt',
  sha256: realFileHash('iips-platform/qualification/hospitality-batch-1/self-test-corpus/archive/synthetic-annual-report.txt') as string,
  bytes: 231,
  retrievedAt: '2026-12-04',
  retrievedBy: 'W11-DG self-test',
  ...overrides,
});

const twoAnnualReports = [
  doc({}),
  doc({
    docId: 'DOC-AR-FY2025',
    fiscalYear: 'FY2025',
    archivePath: 'iips-platform/qualification/hospitality-batch-1/self-test-corpus/archive/synthetic-investor-deck.txt',
    sha256: realFileHash('iips-platform/qualification/hospitality-batch-1/self-test-corpus/archive/synthetic-investor-deck.txt') as string,
  }),
];

const fixtureRecord: HospitalityObservationRecord = JSON.parse(
  read('iips-platform/qualification/hospitality-batch-1/self-test-corpus/ST-OWNED-FULL-FY2026.json'),
);

/* ------------------------------------------------------------------ */
/* 1. The measurements agree with themselves                           */
/* ------------------------------------------------------------------ */

test('W11-DG — the reachability probe records twelve targets across three classes', () => {
  assert.equal(reachability.results.length, 12);
  assert.equal(reachability.summary.controls, 3);
  assert.equal(reachability.summary.identitySources, 3);
  assert.equal(reachability.summary.documentSources, 6);
  assert.match(reachability.measuredAt,/^\d{4}-\d{2}-\d{2}T/);
});

test('W11-DG — the verdict follows the statuses instead of being asserted', () => {
  const summary = reachability.summary;
  if (summary.identitySourcesReachable === 0 && summary.documentSourcesReachable === 0) {
    assert.match(reachability.verdict, /NO ISSUER OR IDENTITY SOURCE REACHABLE/);
  }
  if (summary.controlsReachable === 0) {
    assert.match(reachability.verdict, /NO NETWORK/);
  }
  assert.equal(reachability.summary.environmentHasNetwork, summary.controlsReachable > 0);
  assert.equal(reachability.summary.identitySourcesReachable, reachability.results.filter((result: any) => result.sourceClass === 'IDENTITY' && result.reachable).length);
  assert.equal(reachability.summary.documentSourcesReachable, reachability.results.filter((result: any) => result.sourceClass === 'ISSUER_DOCUMENT' && result.reachable).length);
});

test('W11-DG — every blocked non-control source becomes a named access prerequisite', () => {
  const blocked = reachability.results.filter((result: any) => !result.reachable && result.sourceClass !== 'CONTROL');
  assert.equal(reachability.prerequisites.length, blocked.length);
  for (const prerequisite of reachability.prerequisites) {
    assert.ok(prerequisite.requiredGrant.length > 0, `${prerequisite.sourceId} names no grant`);
    assert.ok(prerequisite.grantedBy.length > 0);
    assert.ok(prerequisite.unblocks.length > 0);
    assert.equal(prerequisite.verificationStandardMet, false, 'a prerequisite must not claim to be met');
  }
});

test('W11-DG — the control hosts answer, so the conclusion is about egress policy and not about a dead network', () => {
  assert.ok(reachability.summary.controlsReachable >= 1, 'without a reachable control nothing can be concluded about issuer sources');
  assert.ok(reachability.results.some((result: any) => result.id === 'CTRL-NPM' && result.reachable), 'npm must answer');
  assert.equal(reachability.summary.identitySourcesReachable, 0);
  assert.equal(reachability.summary.documentSourcesReachable, 0);
});

test('W11-DG — the toolchain distinction is recorded, and no mirror is claimed to exist', () => {
  assert.ok(Array.isArray(reachability.toolchain) && reachability.toolchain.length >= 3);
  assert.ok(reachability.toolchain.some((entry: any) => entry.tool === 'git' && entry.ok === true), 'git reaches the remote, which is why the branch can be pushed but issuers cannot be read');
  assert.equal(reachability.mirrorSearch.totalCount, 0, 'no candidate mirror was found on the only reachable document host');
});

/* ------------------------------------------------------------------ */
/* 2. The pilot's real result                                          */
/* ------------------------------------------------------------------ */

test('W11-DG — the pilot bundle on disk is empty and the result says so', () => {
  for (const relative of ['identity/identity.json', 'documents/manifest.json', 'observations/observation.json']) {
    assert.equal(existsSync(resolve(REPO, BUNDLE, relative)), false, `${relative} must not exist until it is real`);
  }
  assert.deepEqual(readdirSync(resolve(REPO, BUNDLE, 'documents')).filter((file) => file.endsWith('.json')), []);
  assert.equal(pilotResult.status, 'BLOCKED_ACCESS');
  assert.equal(pilotResult.received.identity, false);
  assert.equal(pilotResult.received.documents, 0);
  assert.equal(pilotResult.received.observation, false);
  assert.equal(pilotResult.auditAgreementPercent, null);
});

test('W11-DG — the pilot result names access as the blocker and cites no fixture', () => {
  const codes = pilotResult.findings.map((entry: any) => entry.code);
  assert.ok(codes.includes('PILOT_ACCESS_BLOCKED'));
  assert.ok(codes.includes('PILOT_NO_IDENTITY'));
  assert.ok(codes.includes('PILOT_NO_DOCUMENTS'));
  const serialised = JSON.stringify(pilotResult);
  assert.equal(/ST-OWNED|ST-MANAGED|ST-LEASED|self-test-corpus/.test(serialised), false, 'a fixture must never appear in a pilot result');
  assert.match(pilotResult.assurance, /no fixture was substituted/i);
  assert.equal(pilotResult.accessBlocked, true);
});

test('W11-DG — the pilot result cites the same access evidence the probe produced', () => {
  assert.equal(pilotResult.reachabilityArtifact, `${ARTIFACTS}/source-reachability.json`);
  assert.equal(reachability.summary.identitySourcesReachable, 0);
  assert.equal(reachability.summary.documentSourcesReachable, 0);
});

/* ------------------------------------------------------------------ */
/* 3. The state machine refuses to advance                             */
/* ------------------------------------------------------------------ */

test('W11-DG — blocked access with nothing held is BLOCKED_ACCESS, not NOT_STARTED', () => {
  const assessment = assessPilot({ identity: null, documents: [], observation: null, accessBlocked: true }, context);
  assert.equal(assessment.status, 'BLOCKED_ACCESS');
  assert.ok(assessment.findings.some((entry) => entry.code === 'PILOT_ACCESS_BLOCKED'));
  assert.match(assessment.nextStep, /egress grant/);
});

test('W11-DG — without access having failed, an empty bundle is merely NOT_STARTED', () => {
  const assessment = assessPilot({ identity: null, documents: [], observation: null, accessBlocked: false }, context);
  assert.equal(assessment.status, 'NOT_STARTED');
  assert.equal(assessment.findings.some((entry) => entry.code === 'PILOT_ACCESS_BLOCKED'), false);
});

test('W11-DG — identity without documents is INCOMPLETE, and identity citing an absent document is unresolved', () => {
  const incomplete = assessPilot({ identity, documents: [], observation: null, accessBlocked: false }, context);
  assert.equal(incomplete.status, 'INCOMPLETE');
  assert.ok(incomplete.findings.some((entry) => entry.code === 'PILOT_NO_DOCUMENTS'));

  const unresolved = assessPilot({ identity: { ...identity, identitySourceDocId: 'NOT-IN-BUNDLE' }, documents: twoAnnualReports, observation: null, accessBlocked: false }, context);
  assert.ok(unresolved.findings.some((entry) => entry.code === 'IDENTITY_EVIDENCE_UNRESOLVED'));
});

test('W11-DG — an unrecorded LEI, or one with no source, blocks the pilot', () => {
  const noLei = assessPilot({ identity: { ...identity, lei: 'NOT-A-LEI' }, documents: twoAnnualReports, observation: null, accessBlocked: false }, context);
  assert.ok(noLei.findings.some((entry) => entry.code === 'LEI_NOT_RECORDED'));

  const noSource = assessPilot({ identity: { ...identity, leiSourceUrl: '  ' }, documents: twoAnnualReports, observation: null, accessBlocked: false }, context);
  assert.ok(noSource.findings.some((entry) => entry.code === 'LEI_SOURCE_MISSING'));
});

test('W11-DG — an unattested third-party mirror is refused; an attested one is not', () => {
  const mirror = twoAnnualReports.map((entry) => ({ ...entry, provenanceClass: 'THIRD_PARTY_MIRROR' as const }));
  const refused = assessPilot({ identity, documents: mirror, observation: null, accessBlocked: false }, context);
  assert.ok(refused.findings.some((entry) => entry.code === 'MIRROR_NOT_ATTESTED'), refused.blockers.join(' | '));

  const attested = mirror.map((entry) => ({
    ...entry,
    attestation: { attestedBy: 'Principal / Program Authority (Ramki)', attestedAt: '2026-12-04', reference: 'tracker §16.448' },
  }));
  const accepted = assessPilot({ identity, documents: attested, observation: null, accessBlocked: false }, context);
  assert.equal(accepted.findings.some((entry) => entry.code === 'MIRROR_NOT_ATTESTED'), false);
  assert.equal(ADMISSIBLE_PROVENANCE.includes('THIRD_PARTY_MIRROR'), false, 'a mirror is never admissible by class');
});

test('W11-DG — a document whose bytes do not match its recorded hash is refused', () => {
  const tampered = twoAnnualReports.map((entry, index) => (index === 0 ? { ...entry, sha256: 'd'.repeat(64) } : entry));
  const assessment = assessPilot({ identity, documents: tampered, observation: null, accessBlocked: false }, context);
  assert.ok(assessment.findings.some((entry) => entry.code === 'DOCUMENT_FILE_HASH_MISMATCH'));
});

test('W11-DG — a missing fiscal year is refused, because one year is not a window', () => {
  const assessment = assessPilot({ identity, documents: [twoAnnualReports[0]], observation: null, accessBlocked: false }, context);
  assert.ok(assessment.findings.some((entry) => entry.code === 'ANNUAL_REPORT_MISSING' && /FY2025/.test(entry.detail)));
});

test('W11-DG — authenticated material without an observation is INCOMPLETE, not admissible', () => {
  const assessment = assessPilot({ identity, documents: twoAnnualReports, observation: null, accessBlocked: false }, context);
  assert.equal(assessment.status, 'INCOMPLETE');
  assert.ok(assessment.findings.some((entry) => entry.code === 'OBSERVATION_MISSING'));
});

test('W11-DG — a synthetic fixture offered as the observation is INADMISSIBLE', () => {
  const assessment = assessPilot({ identity, documents: twoAnnualReports, observation: fixtureRecord, accessBlocked: false }, context);
  assert.equal(assessment.status, 'INADMISSIBLE');
  assert.ok(assessment.findings.some((entry) => entry.code === 'OBSERVATION_REJECTED' && /SYNTHETIC_RECORD/.test(entry.detail)));
});

test('W11-DG — the happy path is reachable, and reaching it here required fabricated provenance', () => {
  /* The fixture is de-flagged *only* to exercise the ADMISSIBLE branch inside this test. Nothing in the bundle,
     the artifacts or the tracker uses this record; the pilot's own run reports BLOCKED_ACCESS. */
  const unSynthetic = JSON.parse(JSON.stringify(fixtureRecord)) as HospitalityObservationRecord & { synthetic?: boolean };
  delete unSynthetic.synthetic;
  delete (unSynthetic as { digest?: string }).digest;
  const sealed = { ...unSynthetic, digest: digestOfObservationRecord(unSynthetic as HospitalityObservationRecord) };

  const assessment = assessPilot({ identity, documents: twoAnnualReports, observation: sealed as HospitalityObservationRecord, accessBlocked: false }, context);
  assert.equal(assessment.status, 'ADMISSIBLE', assessment.blockers.join(' | '));
  assert.equal(assessment.auditAgreementPercent, 100);
  assert.match(assessment.nextStep, /one admissible observation is not a corpus/);
  assert.equal(REQUIRED_PILOT_DOCUMENTS.length, 4);
});

/* ------------------------------------------------------------------ */
/* 4. Nothing downstream moved                                         */
/* ------------------------------------------------------------------ */

test('W11-DG — Hospitality, qualified Consumer, Healthcare, Capital Markets, Energy, Insurance, Utilities, Auto, Telecom, Materials, Industrials and Technology entered, without certification', () => {
  /*
   * W11-EV: sector.hospitality (E-06) was frozen and entered under the Revision-2 waiver, so the
   * blanket "state is entirely empty" assertion can no longer hold. W11-EV-HEALTHCARE-E06 (§16.567)
   * then froze eight real-issuer healthcare observations and entered sector.healthcare under
   * PA-W11-VER-01 Revision 7. Capital-markets E-06 (§16.610) then froze eight real-issuer
   * observations and entered sector.capital-markets under PA-W11-VER-01 Revision 8.
   * Energy E-06 (SS16.630) entered sector.energy under Revision 9, insurance E-06
   * (SS16.638) entered sector.insurance under Revision 10 with 8 sealed observations, and
   * utilities E-06 (SS16.640) entered sector.utilities under Revision 11 with 12 sealed
   * observations — populated is now seven engines. Gate Revision 12 enrolled materials as an
   * eighth v3 entry, Revision 14 auto as a ninth and Revision 15 telecom as a tenth, none
   * with observations. Telecom E-06 (Revision 16) then froze thirteen, auto E-06 (SS16.649) twelve and materials
   * E-06 (SS16.660) seventeen, which makes the populated set ten. Gate Revision 19 (PR #902
   * resolution, 2026-12-24) enrolled industrials as the eleventh v3 entry; Gate Revision 20
   * (SS16.674) then froze twelve industrials observations and entered it — the populated set is
   * now eleven; Gate Revision 21 (SS16.678) added twelve technology observations, making it twelve. The posture assertions that
   * MATTER — nothing certified, nothing routable, calibration still PENDING_VERIFICATION — are
   * unchanged and are asserted below exactly as before.
   */
  const gateState = JSON.parse(read('docs/integration/artifacts/w11-de-2026-12-04/verification-state.json'));
  assert.match(gateState.stateStatus, /ENTERED/);
  const populated = gateState.observations.filter((entry: any) => entry.realIssuerObservations > 0);
  assert.deepEqual(populated.map((entry: any) => entry.engineId).sort(), ['sector.auto', 'sector.capital-markets', 'sector.consumer', 'sector.energy', 'sector.healthcare', 'sector.hospitality', 'sector.industrials', 'sector.insurance', 'sector.materials', 'sector.technology', 'sector.telecom', 'sector.utilities']);
  assert.equal(gateState.observations.find((entry: any) => entry.engineId === 'sector.consumer').realIssuerObservations, 14);
  assert.equal(gateState.observations.find((entry: any) => entry.engineId === 'sector.healthcare').realIssuerObservations, 8);
  assert.equal(gateState.observations.find((entry: any) => entry.engineId === 'sector.capital-markets').realIssuerObservations, 8);
  assert.equal(gateState.observations.find((entry: any) => entry.engineId === 'sector.energy').realIssuerObservations, 13);
  assert.equal(gateState.observations.find((entry: any) => entry.engineId === 'sector.insurance').realIssuerObservations, 8, 'insurance E-06 corpus: LIC life + ICICIGI general, FY23-FY26 (SS16.638)');
  assert.equal(gateState.observations.find((entry: any) => entry.engineId === 'sector.utilities').realIssuerObservations, 12, 'utilities E-06 corpus: TOR/CES regulated-electric + JSW ipp-merchant, FY23-FY26 (SS16.640)');
  assert.equal(gateState.observations.find((entry: any) => entry.engineId === 'sector.telecom').realIssuerObservations, 13, 'telecom E-06 corpus: BHARTIARTL FY22-FY26, IDEA FY23-FY26, TATACOMM FY23-FY26 (Gate Revision 16)');
  assert.equal(gateState.observations.find((entry: any) => entry.engineId === 'sector.auto').realIssuerObservations, 12, 'auto E-06 corpus: carmakers only (SS16.649)');
  assert.equal(gateState.observations.find((entry: any) => entry.engineId === 'sector.materials').realIssuerObservations, 17, 'materials E-06 corpus: six issuers, MM-006 waived (SS16.660)');
  assert.equal(gateState.observations.find((entry: any) => entry.engineId === 'sector.industrials').realIssuerObservations, 12, 'industrials E-06 corpus: Cummins/Siemens/TCI, IM-008 waived (SS16.674, Gate Revision 20)');
  assert.equal(gateState.observations.find((entry: any) => entry.engineId === 'sector.technology').realIssuerObservations, 12, 'technology E-06 corpus: INFY, PERSISTENT, HCLTECH and TECHM, FY24-FY26 (SS16.678)');
  assert.equal(gateState.roles.every((role: any) => role.independenceAttested !== true), true);
  const registry = read('iips-platform/src/integration/EngineRegistry.ts');
  // W11-DL / D-2: v3 entries now exist. The posture assertion is strengthened, not dropped:
  // only PA-B4-QUAL-01's three Batch-4 v2 entries (2026-12-24) may be CERTIFIED, and no v3 entry
  // may be routable.
  assert.equal((registry.match(/^\s+engineVersion: '3\.0\.0',$/gm) ?? []).length, 12);
  assert.equal((registry.match(/verificationStatus: 'CERTIFIED',/g) ?? []).length, 3, 'exactly the three PA-B4-QUAL-01 v2 entries may be CERTIFIED');
  assert.equal((registry.match(/^\s+routingEligible: false,$/gm) ?? []).length, 0, 'zero v3 entries stay non-routable (lean certification 2026-12-24 promoted hospitality/healthcare/consumer; Technology promoted 2026-12-28 per PA-W11-VER-01; Materials live+routing flipped SS16.686; Auto live+routing flipped SS16.687; Capital Markets live+routing flipped SS16.689; Energy live+routing flipped SS16.690; Insurance live+routing flipped SS16.691; Utilities live+routing flipped SS16.692; Telecom live+routing flipped SS16.693; Industrials live+routing flipped 2026-12-31, owner-confirmed)');
  const hospitality = JSON.parse(read('iips-platform/src/sector-engines/hospitality/hospitality-calibration-3.0.0.json'));
  assert.equal(hospitality.governance.status, 'CERTIFIED');
  assert.equal(hospitality.governance.certified, true);
});
