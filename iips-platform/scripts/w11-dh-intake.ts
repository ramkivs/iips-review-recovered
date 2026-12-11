#!/usr/bin/env tsx
/**
 * W11-DH — validate the operator-supplied intake bundle and publish the register.
 *
 * This is the offline half of the acquisition. It reads whatever an operator has placed in the bundle, decides
 * what may be cited, and writes two artifacts: an `intake-register` recording every entry and the reason it was
 * accepted or refused, and a `pilot-result` that runs the accepted documents through the `W11-DG` pilot.
 *
 * The register is **deterministic**: no wall-clock timestamp enters the body, so the same bytes produce the same
 * digest on every run. A digest that changes therefore means the evidence changed, which is the only thing a
 * reproducibility check should be able to conclude.
 *
 * Today the bundle is empty and this script says so: `NO_DOCUMENT_SUPPLIED`, zero bytes archived, zero
 * documents admitted.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { loadHospitalityCalibrationV3 } from '../src/sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import {
  artifactDigest,
  assessPilot,
  DEFAULT_WINDOW,
  extractionRequirements,
  reverifyAccepted,
  summariseIntake,
  toPilotDocuments,
  toPilotIdentity,
  validateIntake,
  type DocumentIntakeManifest,
  type IntakeContext,
} from '../src/qualification/observations';

const REPO = resolve(__dirname, '../..');
const BUNDLE = 'evidence/real-issuer/W11-DH-HOSPITALITY-INTAKE-2026-12-04';
const MANIFEST = `${BUNDLE}/intake-manifest.json`;
const OUT = 'docs/integration/artifacts/w11-dh-2026-12-04';
const GATE_OWNER = 'Principal / Program Authority (Ramki)';
const REQUIRED_FISCAL_YEARS = ['FY2025', 'FY2026'];

const calibration = loadHospitalityCalibrationV3();

const readBytes = (relativePath: string): Buffer | null => {
  const absolute = resolve(REPO, relativePath);
  if (!existsSync(absolute) || !statSync(absolute).isFile()) return null;
  return readFileSync(absolute);
};

const manifestRaw = existsSync(resolve(REPO, MANIFEST)) ? (JSON.parse(readFileSync(resolve(REPO, MANIFEST), 'utf8')) as DocumentIntakeManifest) : null;

const context: IntakeContext = {
  window: DEFAULT_WINDOW,
  requiredFiscalYears: REQUIRED_FISCAL_YEARS,
  gateOwner: GATE_OWNER,
  readBytes,
};

const outcome = validateIntake(manifestRaw, context);
const reverification = reverifyAccepted(outcome, readBytes);
const extraction = extractionRequirements(outcome);
const summary = summariseIntake(outcome);

/* The pilot bridge: accepted documents become the bundle the W11-DG pilot reads. Access is not the blocker
   here — the absence of a supplied document is — so `accessBlocked` is false and the finding differs. */
const pilotDocuments = manifestRaw === null ? [] : toPilotDocuments(outcome, manifestRaw.documents ?? []);
const pilotIdentity = manifestRaw === null ? null : toPilotIdentity(manifestRaw.issuer, outcome);
const pilot = assessPilot(
  { identity: pilotIdentity, documents: pilotDocuments, observation: null, accessBlocked: false },
  {
    calibration,
    window: DEFAULT_WINDOW,
    repoRoot: REPO,
    gateOwner: GATE_OWNER,
    requiredFiscalYears: REQUIRED_FISCAL_YEARS,
    fileHash: (relativePath) => {
      const bytes = readBytes(relativePath);
      return bytes === null ? null : createHash('sha256').update(bytes).digest('hex');
    },
  },
);

type IntakePilotStatus = 'NO_MANIFEST' | 'NO_DOCUMENT_SUPPLIED' | 'DOCUMENTS_REJECTED' | 'AWAITING_OBSERVATION' | 'OBSERVATION_ADMISSIBLE';

const pilotStatus: IntakePilotStatus =
  manifestRaw === null
    ? 'NO_MANIFEST'
    : summary.received === 0
      ? 'NO_DOCUMENT_SUPPLIED'
      : summary.accepted === 0
        ? 'DOCUMENTS_REJECTED'
        : pilot.status === 'ADMISSIBLE'
          ? 'OBSERVATION_ADMISSIBLE'
          : 'AWAITING_OBSERVATION';

const registerBody = {
  workItem: 'W11-DH',
  schema: 'HOSP-DOC-INTAKE-V1',
  date: '2026-12-04',
  manifestPath: MANIFEST,
  manifestPresent: manifestRaw !== null,
  issuer: manifestRaw?.issuer ?? null,
  summary,
  decisions: outcome.decisions,
  accepted: outcome.accepted,
  reverification,
  extraction: {
    fields: extraction.length,
    possible: extraction.filter((requirement) => requirement.extractionPossible).length,
    byField: extraction,
    note: 'extractionPossible means a document of a suitable kind is held; it does not mean any value was read, and no value exists until a page and a locator are cited.',
  },
  window: DEFAULT_WINDOW,
  requiredFiscalYears: REQUIRED_FISCAL_YEARS,
  attestationPolicy: {
    declarationIs: 'accountability, not authentication',
    rehashedEveryRun: true,
    derivativeBytesRefused: true,
    mirrorRequires: 'Gate Owner chain-of-custody attestation',
    canValidateCreateDocuments: false,
  },
  gateOwner: GATE_OWNER,
};

const register = { ...registerBody, digest: artifactDigest(registerBody) };

const pilotBody = {
  workItem: 'W11-DH',
  pilot: 'single hospitality issuer, operator-supplied documents',
  date: '2026-12-04',
  bundle: BUNDLE,
  status: pilotStatus,
  intakeStatus: summary.status,
  received: summary.received,
  accepted: summary.accepted,
  rejected: summary.rejected,
  readyForObservation: summary.readyForObservation,
  missingFiscalYears: summary.missingFiscalYears,
  documentCount: pilotDocuments.length,
  identityVerified: pilotIdentity !== null,
  downstreamPilotStatus: pilot.status,
  blockers: pilot.blockers,
  nextStep:
    pilotStatus === 'NO_DOCUMENT_SUPPLIED'
      ? 'an operator places the two annual reports and one results release for one hospitality issuer in the bundle and records them in intake-manifest.json; no network access and no code change are required'
      : pilot.nextStep,
  assurance:
    'No document was supplied for a hospitality issuer, so no bytes were archived, no identity was verified and no observation exists. Nothing here is a fixture and no figure was invented.',
  registerDigest: register.digest,
};

const pilotResult = { ...pilotBody, digest: artifactDigest(pilotBody) };

mkdirSync(resolve(REPO, OUT), { recursive: true });
writeFileSync(resolve(REPO, `${OUT}/intake-register.json`), `${JSON.stringify(register, null, 2)}\n`, 'utf8');
writeFileSync(resolve(REPO, `${OUT}/pilot-result.json`), `${JSON.stringify(pilotResult, null, 2)}\n`, 'utf8');

console.log(`register   ${register.digest}`);
console.log(`pilot      ${pilotResult.digest}`);
console.log(`status     ${pilotStatus}`);
console.log(`received   ${summary.received} · accepted ${summary.accepted} · rejected ${summary.rejected}`);
console.log(`issuer     ${manifestRaw?.issuer === null || manifestRaw?.issuer === undefined ? 'none declared' : manifestRaw.issuer.legalName}`);
console.log(`reverify   ${reverification.ok ? 'ok — no accepted document to re-check' : reverification.findings.join('; ')}`);
