#!/usr/bin/env tsx
/**
 * W11-DG — run the first-real-issuer pilot bundle and publish its state.
 *
 * The bundle is `evidence/real-issuer/W11-DG-HOSPITALITY-PILOT-2026-12-04/` and it is empty today. This script
 * does not pretend otherwise: it reads whatever is there, assesses it with `assessPilot`, and writes
 * `pilot-result.json`. When the operator drops an identity file, two annual reports and an observation into the
 * bundle, the same command produces an admissible record — no code change required.
 *
 * The access flag comes from the reachability probe, so the pilot cannot report "no documents" when the truth is
 * "no source was reachable" — those are different blockers with different owners.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { loadHospitalityCalibrationV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { DEFAULT_WINDOW, type HospitalityObservationRecord } from '../src/qualification/observations';
import { artifactDigest, assessPilot, type PilotDocument, type PilotIdentity } from '../src/qualification/observations/pilot';

const REPO = resolve(__dirname, '../..');
const BUNDLE = 'evidence/real-issuer/W11-DG-HOSPITALITY-PILOT-2026-12-04';
const REACHABILITY = 'docs/integration/artifacts/w11-dg-2026-12-04/source-reachability.json';
const OUT = 'docs/integration/artifacts/w11-dg-2026-12-04';

const calibration = loadHospitalityCalibrationV3();
const readJson = (relative: string): any | null => {
  const absolute = resolve(REPO, relative);
  if (!existsSync(absolute)) return null;
  return JSON.parse(readFileSync(absolute, 'utf8'));
};

const reachability = readJson(REACHABILITY);
const accessBlocked = reachability === null || (reachability.summary.identitySourcesReachable === 0 && reachability.summary.documentSourcesReachable === 0);

const identity = readJson(`${BUNDLE}/identity/identity.json`) as PilotIdentity | null;
const manifest = readJson(`${BUNDLE}/documents/manifest.json`) as { documents?: PilotDocument[] } | null;
const documents: PilotDocument[] = manifest?.documents ?? [];
const observation = readJson(`${BUNDLE}/observations/observation.json`) as HospitalityObservationRecord | null;

const fileHash = (relativePath: string): string | null => {
  const absolute = resolve(REPO, relativePath);
  if (relativePath.length === 0 || !existsSync(absolute)) return null;
  return createHash('sha256').update(readFileSync(absolute)).digest('hex');
};

const assessment = assessPilot(
  { identity, documents, observation, accessBlocked },
  {
    calibration,
    window: DEFAULT_WINDOW,
    repoRoot: REPO,
    gateOwner: 'Principal / Program Authority (Ramki)',
    requiredFiscalYears: ['FY2025', 'FY2026'],
    fileHash,
  },
);

const resultBody = {
  workItem: 'W11-DG',
  pilot: 'first real hospitality issuer',
  assessedAt: new Date().toISOString(),
  bundle: BUNDLE,
  targetIssuer: {
    candidate: 'Indian Hotels Company Limited (slot 1 of the W11-DF intake list)',
    selectionRationale:
      'largest listed Indian hospitality issuer by room count and the most likely to disclose occupancy and RevPAR in its results release; it was not selected on the basis of any figure, because no figure was obtainable',
    identityVerified: identity !== null,
  },
  accessBlocked,
  reachabilityArtifact: REACHABILITY,
  status: assessment.status,
  findings: assessment.findings,
  blockers: assessment.blockers,
  received: assessment.received,
  required: assessment.required,
  auditAgreementPercent: assessment.auditAgreementPercent,
  nextStep: assessment.nextStep,
  assurance:
    'This result is a statement about access, not about the issuer. No document was obtained, no identity was verified, no observation exists, and no fixture was substituted for any of them.',
};

const result = { ...resultBody, digest: artifactDigest(resultBody) };

mkdirSync(resolve(REPO, OUT), { recursive: true });
writeFileSync(resolve(REPO, `${OUT}/pilot-result.json`), `${JSON.stringify(result, null, 2)}\n`, 'utf8');

console.log(`digest     ${result.digest}`);
console.log(`status     ${assessment.status}`);
console.log(`access     ${accessBlocked ? 'BLOCKED — no identity or document source reachable' : 'available'}`);
console.log(`received   identity ${assessment.received.identity} · documents ${assessment.received.documents} · observation ${assessment.received.observation}`);
for (const blocker of assessment.blockers) console.log(`  - ${blocker}`);
console.log(`next       ${assessment.nextStep}`);
