/**
 * W11-DG — the first-real-issuer pilot, as a state machine rather than a promise.
 *
 * The pilot asks one question: *is there enough authenticated material to produce one admissible hospitality
 * observation for one real issuer?* It answers with a status and a list of blockers, never with prose that could
 * be read optimistically.
 *
 * The state machine is deliberately *not* a checklist that can be half-satisfied silently:
 *
 * ```
 *  NOT_STARTED ──(identity + documents)──▶ INCOMPLETE ──(observation)──▶ INADMISSIBLE / ADMISSIBLE
 *       │                                     ▲
 *       └──(access denied, nothing obtainable)┴──▶ BLOCKED_ACCESS
 * ```
 *
 * Two rules give the machine its teeth, and both exist because of `W11-DF`'s zero result:
 *
 *  1. **Provenance is classified, not assumed.** A document is `ISSUER_PRIMARY` (the issuer published it),
 *     `REGULATOR_ARCHIVE` (a regulator or exchange archive holds it) or `THIRD_PARTY_MIRROR` (somebody else
 *     republished it). Only the first two are admissible. A mirror — including anything hosted on a code
 *     host — needs a named Gate Owner chain-of-custody attestation, because a hash proves the file did not
 *     change after download, **not** that the issuer published it.
 *  2. **Identity must rest on a document that is in the bundle.** An identity asserted from memory, a ticker or
 *     a website is `IDENTITY_EVIDENCE_UNRESOLVED`, however confident it sounds.
 *
 * Nothing here writes, admits or certifies. It classifies.
 */
import { createHash } from 'node:crypto';

import type { HospitalityCalibrationProfileV3 } from '../../sector-engines/hospitality/calibration/HospitalityCalibrationV3';
import { auditRecord } from './audit';
import { canonicalObservationJson, type HospitalityObservationRecord } from './hospitalityObservation';
import { validateObservation } from './validation';
import type { AcquisitionWindow } from './periodAlignment';

/** Canonical digest for pilot artifacts, so a result and its recorded statuses cannot drift apart. */
export function artifactDigest(body: unknown): string {
  return createHash('sha256').update(canonicalObservationJson(body)).digest('hex');
}

export type ProvenanceClass = 'ISSUER_PRIMARY' | 'REGULATOR_ARCHIVE' | 'THIRD_PARTY_MIRROR';

export const ADMISSIBLE_PROVENANCE: readonly ProvenanceClass[] = Object.freeze(['ISSUER_PRIMARY', 'REGULATOR_ARCHIVE']);

export interface ChainOfCustodyAttestation {
  /** Must equal the Gate Owner named in `PA-W11-VER-01`. */
  readonly attestedBy: string;
  readonly attestedAt: string;
  /** Reference to the written attestation (document id or tracker line). */
  readonly reference: string;
}

export interface PilotDocument {
  readonly docId: string;
  readonly kind: 'ANNUAL_REPORT' | 'RESULTS_RELEASE' | 'INVESTOR_PRESENTATION' | 'SEGMENT_NOTE' | 'REGULATORY_FILING';
  readonly fiscalYear: string;
  readonly sourceUrl: string;
  readonly provenanceClass: ProvenanceClass;
  readonly archivePath: string;
  readonly sha256: string;
  readonly bytes: number;
  readonly retrievedAt: string;
  readonly retrievedBy: string;
  readonly attestation?: ChainOfCustodyAttestation;
}

export interface PilotIdentity {
  readonly lei: string;
  readonly leiSourceUrl: string;
  readonly legalName: string;
  readonly cin?: string;
  readonly sector: string;
  readonly businessModel: string;
  readonly identitySourceDocId: string;
  readonly verifiedBy: string;
  readonly verifiedAt: string;
}

export interface PilotInput {
  readonly identity: PilotIdentity | null;
  readonly documents: readonly PilotDocument[];
  readonly observation: HospitalityObservationRecord | null;
  /** True when the reachability probe found no identity and no document source. */
  readonly accessBlocked: boolean;
}

export type PilotStatus = 'NOT_STARTED' | 'BLOCKED_ACCESS' | 'INCOMPLETE' | 'INADMISSIBLE' | 'ADMISSIBLE';

export type PilotFindingCode =
  | 'PILOT_ACCESS_BLOCKED'
  | 'PILOT_NO_IDENTITY'
  | 'PILOT_NO_DOCUMENTS'
  | 'IDENTITY_EVIDENCE_UNRESOLVED'
  | 'IDENTITY_NOT_A_FILING'
  | 'LEI_NOT_RECORDED'
  | 'LEI_SOURCE_MISSING'
  | 'MIRROR_NOT_ATTESTED'
  | 'PROVENANCE_UNKNOWN'
  | 'DOCUMENT_HASH_MISSING'
  | 'DOCUMENT_FILE_MISSING'
  | 'DOCUMENT_FILE_HASH_MISMATCH'
  | 'ANNUAL_REPORT_MISSING'
  | 'OBSERVATION_MISSING'
  | 'OBSERVATION_REJECTED'
  | 'AUDIT_DISAGREEMENT'
  | 'AUDIT_NOT_RUN';

export interface PilotFinding {
  readonly code: PilotFindingCode;
  readonly detail: string;
}

export interface PilotAssessment {
  readonly status: PilotStatus;
  readonly findings: readonly PilotFinding[];
  readonly blockers: readonly string[];
  readonly received: { readonly identity: boolean; readonly documents: number; readonly observation: boolean };
  readonly required: { readonly documents: readonly string[]; readonly fiscalYears: readonly string[] };
  readonly nextStep: string;
  readonly auditAgreementPercent: number | null;
}

const LEI_SHAPE = /^[0-9A-Z]{18}[0-9]{2}$/;
const SHA256 = /^[0-9a-f]{64}$/;

export interface PilotContext {
  readonly calibration: HospitalityCalibrationProfileV3;
  readonly window: AcquisitionWindow;
  readonly repoRoot: string;
  readonly gateOwner: string;
  /** Fiscal years the pilot must cover, e.g. `['FY2025', 'FY2026']`. */
  readonly requiredFiscalYears: readonly string[];
  /** File existence and hashing, injected so the assessment is pure and testable. */
  readonly fileHash: (relativePath: string) => string | null;
}

export const REQUIRED_PILOT_DOCUMENTS: readonly string[] = Object.freeze([
  'Annual report, first fiscal year (audited statements + segment note)',
  'Annual report, second fiscal year (audited statements + segment note)',
  'Results release or investor presentation disclosing occupancy and RevPAR',
  'Notes carrying the fee-based income split and the demand-quality mix',
]);

const finding = (code: PilotFindingCode, detail: string): PilotFinding => ({ code, detail });

/**
 * Assess the pilot bundle. Pure: every fact about the filesystem arrives through `context.fileHash`.
 */
export function assessPilot(input: PilotInput, context: PilotContext): PilotAssessment {
  const findings: PilotFinding[] = [];
  const received = { identity: input.identity !== null, documents: input.documents.length, observation: input.observation !== null };
  const required = { documents: REQUIRED_PILOT_DOCUMENTS, fiscalYears: context.requiredFiscalYears };
  const finish = (status: PilotStatus, nextStep: string, auditAgreementPercent: number | null = null): PilotAssessment => ({
    status,
    findings,
    blockers: findings.map((entry) => `${entry.code}: ${entry.detail}`),
    received,
    required,
    nextStep,
    auditAgreementPercent,
  });

  /* 0. Access. Nothing can be assessed if nothing can be obtained. */
  if (input.accessBlocked && input.identity === null && input.documents.length === 0) {
    findings.push(finding('PILOT_ACCESS_BLOCKED', 'the reachability probe found no identity source and no issuer-document source; nothing is obtainable'));
    findings.push(finding('PILOT_NO_IDENTITY', 'no authoritative identity evidence is held'));
    findings.push(finding('PILOT_NO_DOCUMENTS', 'no source document is archived'));
    return finish(
      'BLOCKED_ACCESS',
      'obtain an egress grant for one identity source (GLEIF or MCA) and one document source (issuer IR site, NSE or BSE), then re-run the probe and this assessment',
    );
  }

  if (input.identity === null) {
    findings.push(finding('PILOT_NO_IDENTITY', 'no authoritative identity evidence is held'));
    return finish('NOT_STARTED', 'obtain and record identity evidence: LEI record plus a filing naming the legal entity and its registered office');
  }

  /* 1. Identity. */
  if (!LEI_SHAPE.test(input.identity.lei)) {
    findings.push(finding('LEI_NOT_RECORDED', `"${input.identity.lei}" is not a 20-character LEI-shaped identifier`));
  }
  if (typeof input.identity.leiSourceUrl !== 'string' || input.identity.leiSourceUrl.trim().length === 0) {
    findings.push(finding('LEI_SOURCE_MISSING', 'the identity block records no LEI source, so the identifier cannot be re-checked'));
  }
  const identityDoc = input.documents.find((document) => document.docId === input.identity?.identitySourceDocId);
  if (input.identity.identitySourceDocId.trim().length === 0) {
    findings.push(finding('IDENTITY_EVIDENCE_UNRESOLVED', 'identity cites no document'));
  } else if (identityDoc === undefined) {
    findings.push(finding('IDENTITY_EVIDENCE_UNRESOLVED', `identity cites "${input.identity.identitySourceDocId}", which is not in the document bundle`));
  } else if (identityDoc.kind !== 'ANNUAL_REPORT' && identityDoc.kind !== 'REGULATORY_FILING') {
    findings.push(finding('IDENTITY_NOT_A_FILING', `identity cites a ${identityDoc.kind}, which is not a filing`));
  }

  /* 2. Documents. */
  if (input.documents.length === 0) {
    findings.push(finding('PILOT_NO_DOCUMENTS', 'no source document is archived'));
  }
  for (const document of input.documents) {
    if (!ADMISSIBLE_PROVENANCE.includes(document.provenanceClass)) {
      if (document.provenanceClass === 'THIRD_PARTY_MIRROR') {
        const attestation = document.attestation;
        if (attestation === undefined || attestation.attestedBy !== context.gateOwner || attestation.attestedAt.trim().length === 0) {
          findings.push(
            finding(
              'MIRROR_NOT_ATTESTED',
              `${document.docId} is a third-party mirror with no Gate Owner chain-of-custody attestation — a hash proves the file was not altered, not that the issuer published it`,
            ),
          );
        }
      } else {
        findings.push(finding('PROVENANCE_UNKNOWN', `${document.docId} declares provenance "${String(document.provenanceClass)}"`));
      }
    }
    if (!SHA256.test(document.sha256)) {
      findings.push(finding('DOCUMENT_HASH_MISSING', `${document.docId} carries no usable SHA-256`));
      continue;
    }
    const actual = context.fileHash(document.archivePath);
    if (actual === null) {
      findings.push(finding('DOCUMENT_FILE_MISSING', `${document.docId}: ${document.archivePath} is not in the repository`));
    } else if (actual !== document.sha256) {
      findings.push(finding('DOCUMENT_FILE_HASH_MISMATCH', `${document.docId}: archive hashes to ${actual.slice(0, 12)}…, record says ${document.sha256.slice(0, 12)}…`));
    }
  }

  const annualReports = new Set(input.documents.filter((document) => document.kind === 'ANNUAL_REPORT').map((document) => document.fiscalYear));
  const missingYears = context.requiredFiscalYears.filter((year) => !annualReports.has(year));
  if (missingYears.length > 0) {
    findings.push(finding('ANNUAL_REPORT_MISSING', `no annual report held for ${missingYears.join(', ')}`));
  }

  if (findings.length > 0) {
    return finish('INCOMPLETE', 'close every finding above; the observation cannot be assembled until identity and both annual reports are authenticated');
  }

  /* 3. Observation. */
  if (input.observation === null) {
    findings.push(finding('OBSERVATION_MISSING', 'identity and documents are authenticated, but the observation has not been derived and recorded'));
    return finish('INCOMPLETE', 'map the nine inputs from the archived documents, record derivations and locators, and seal the observation record');
  }

  const validation = validateObservation(input.observation, { calibration: context.calibration, window: context.window, repoRoot: context.repoRoot });
  if (!validation.admissible) {
    for (const issue of validation.issues) findings.push(finding('OBSERVATION_REJECTED', `${issue.code} at ${issue.path}: ${issue.detail}`));
    return finish('INADMISSIBLE', 'fix the rejected record; a record that cannot validate is not a weaker observation, it is not one');
  }

  const audit = auditRecord(input.observation, context.calibration);
  if (!audit.passed) {
    for (const detail of audit.findings) findings.push(finding('AUDIT_DISAGREEMENT', detail));
    return finish('INADMISSIBLE', 'reconcile the independent audit discrepancy before presenting the observation', audit.agreementPercent);
  }

  return finish('ADMISSIBLE', 'present the record to the verifier for the PA-W11-VER-01 audit; one admissible observation is not a corpus', audit.agreementPercent);
}
