#!/usr/bin/env tsx
/**
 * W11-DJ — the genuine IHCL filing through the **unmodified** W11-DH intake.
 *
 * The document is accepted: one entry, hash matched, twelve-month period, inside the acquisition window. The
 * issuer block is refused, and this script reports exactly why rather than supplying what would make it pass.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  extractionRequirements,
  validateIntake,
  type DocumentIntakeManifest,
  type IntakeContext,
} from '../src/qualification/observations';

const REPO = resolve(__dirname, '../..');
const BUNDLE = 'evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04';
const GATE_OWNER = 'Principal / Program Authority (Ramki)';

const manifest = JSON.parse(readFileSync(resolve(REPO, `${BUNDLE}/intake-manifest.json`), 'utf8')) as DocumentIntakeManifest;
const context: IntakeContext = {
  requiredFiscalYears: ['FY2025', 'FY2026'],
  gateOwner: GATE_OWNER,
  readBytes: (path: string) => {
    try {
      return readFileSync(resolve(REPO, path));
    } catch {
      return null;
    }
  },
};

const outcome = validateIntake(manifest, context);
const requirements = extractionRequirements(outcome);

/*
 * `extractionRequirements` answers a structural question — does the bundle hold a document *kind* that can
 * carry this input — and answers it "yes" for 8 of 9. The genuine filing then supports 3. That gap is the most
 * useful thing this work item measured, so it is written down rather than smoothed over.
 */
const MEASURED: Record<string, string> = {
  occupancy: 'SUPPLIED',
  revpar: 'SUPPLIED',
  revparGrowth: 'SUPPLIED',
  gopMargin: 'NOT_SUPPORTED',
  ebitdaMargin: 'AMBIGUOUS',
  feeMix: 'PASSES_BUT_NOT_SUPPLIED',
  demandQualityMix: 'NOT_SUPPORTED',
  debtEbitda: 'INCOMPUTABLE',
  roic: 'NOT_SUPPORTED',
};
const prediction = {
  claimedExtractable: requirements.filter((requirement) => requirement.extractionPossible).length,
  measuredSupplied: Object.values(MEASURED).filter((verdict) => verdict === 'SUPPLIED').length,
  perField: requirements.map((requirement) => ({
    field: requirement.field,
    intakePredictsExtractable: requirement.extractionPossible,
    documentActuallySupports: MEASURED[requirement.field],
  })),
  conclusion:
    'document-kind presence is a necessary condition, not a sufficient one. Holding an ANNUAL_REPORT makes gopMargin structurally extractable; it does not make a gross operating profit appear in a filing that never reports one.',
};

const artifact = {
  workItem: 'W11-DJ',
  date: '2026-12-04',
  protocol: 'unmodified W11-DH (HOSP-DOC-INTAKE-V1)',
  manifest: `${BUNDLE}/intake-manifest.json`,
  outcome: {
    status: outcome.status,
    counts: outcome.counts,
    readyForObservation: outcome.readyForObservation,
    missingFiscalYears: outcome.missingFiscalYears,
  },
  decisions: outcome.decisions,
  issuerFindings: outcome.issuerFindings,
  acceptedDocuments: outcome.accepted,
  extractionRequirements: requirements,
  extractionPredictionVersusMeasurement: prediction,
  blocker: {
    documentAdmitted: outcome.counts.accepted === 1,
    issuerAdmitted: !outcome.issuerFindings.some((finding) => finding.severity === 'REJECT'),
    blockingCodes: outcome.issuerFindings.filter((f) => f.severity === 'REJECT').map((f) => f.code),
    /*
     * The refusal W11-DJ recorded is kept even after W11-DJ-IDENTITY-02 resolved it, because a work item that
     * quietly forgets what it found is indistinguishable from one that never looked.
     */
    wasRefusedBeforeIdentity: true,
    refusedBeforeIdentity: ['LEI_NOT_RECORDED', 'IDENTITY_UNVERIFIED'],
    supersededBy: 'W11-DJ-IDENTITY-02 — issuer block completed; see docs/integration/artifacts/w11-dj-identity-02-2026-12-04/identity-verification.json',
    exactBlocker:
      'the intake accepts the document; it refuses the issuer because no LEI is recorded and therefore no dated, named identifier verification exists. W11-DH is explicit that "a name and a ticker are not an identifier". The filing states a CIN (L74999MH1902PLC000183) and an ISIN (INE053A01029) but no LEI, and the LEI sources are unreachable (W11-DG: 0/3). Supplying an LEI is not possible without inventing one, and inventing one is prohibited.',
    secondBlocker:
      'one fiscal year is present (FY2026); FY2025 is absent, so readyForObservation is false by design',
    notDone: 'no LEI was fabricated, no identifier verification was back-filled, no validation rule was relaxed',
  },
};

console.log(JSON.stringify(artifact, null, 2));
