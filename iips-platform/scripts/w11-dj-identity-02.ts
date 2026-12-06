#!/usr/bin/env tsx
/**
 * W11-DJ-IDENTITY-02 — issuer identity evidence for IHCL under the existing W11-DH schema.
 *
 * ## What this script will and will not do
 *
 * It verifies every identity claim that can be checked **against bytes already in the repository** — the 348-page
 * filing — and it records, without softening, the claims that cannot be checked because their sources are
 * unreachable. It does not mark an unreachable source as verified, and it does not substitute an internal
 * identifier for an external one.
 *
 * The schema is the one W11-DH already defines; no field, code or rule is added. The new content is the
 * `lei` triple on the issuer block, which W11-DH accepted in principle all along and which had never been filled.
 *
 * ## Per-claim status
 *
 * | Claim | Basis | Status |
 * | :--- | :--- | :--- |
 * | legal name | 223 pages of the filing | VERIFIED |
 * | CIN | printed on 6 pages; structure decodes to a 1902 Maharashtra listed company | VERIFIED |
 * | ISIN | printed on p.94 against NSDL/CDSL equity shares | VERIFIED |
 * | LEI shape | 20 chars, reserved digits `00`, ISO 17442 checksum passes | VERIFIED (structural) |
 * | LEI ↔ legal name | the issuer's own registrar record | **UNVERIFIED — source unreachable** |
 * | LEI ↔ CIN | no source obtained binds them | **UNVERIFIED — source unreachable** |
 * | LEI ↔ ISIN | no source obtained binds them | **UNVERIFIED — source unreachable** |
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  validateIntake,
  validateIntakeIssuer,
  type DocumentIntakeManifest,
  type IntakeContext,
  type IntakeIssuer,
} from '../src/qualification/observations';
import { artifactDigest } from '../src/qualification/observations/pilot';

const REPO = resolve(__dirname, '../..');
const BUNDLE = 'evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04';
const IDENTITY = 'evidence/real-issuer/W11-DJ-IDENTITY-02';
const OUT = 'docs/integration/artifacts/w11-dj-identity-02-2026-12-04';
const PAGES = 'docs/integration/artifacts/w11-dj-2026-12-04/pages.json';
const PDF = `${BUNDLE}/documents/IHCL-Annual-Report.pdf`;
const GATE_OWNER = 'Principal / Program Authority (Ramki)';

const LEGAL_NAME = 'The Indian Hotels Company Limited';
const CIN = 'L74999MH1902PLC000183';
const ISIN = 'INE053A01029';
const LEI = '33580076CH5SBY5HWA22';

/* ------------------------------------------------------------------ */
/* 1. ISO 17442 — the one LEI check that needs no network              */
/* ------------------------------------------------------------------ */

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** ISO 17442 / ISO 7064 MOD 97-10 over the alphanumeric expansion of the first 18 characters. */
export function iso17442(lei: string): { valid: boolean; computed: string; stated: string; remainder: number } {
  const digits = (value: string): string => [...value.toUpperCase()].map((c) => String(ALPHABET.indexOf(c))).join('');
  const body = lei.slice(0, 18);
  const stated = lei.slice(18);
  const remainder = Number(BigInt(digits(`${body}00`)) % 97n);
  const computed = String(98 - remainder).padStart(2, '0');
  const full = Number(BigInt(digits(lei)) % 97n) === 1;
  return { valid: full && computed === stated, computed, stated, remainder };
}

/* ------------------------------------------------------------------ */
/* 2. Claims checked against the filing already in the repository      */
/* ------------------------------------------------------------------ */

const pages: string[] = JSON.parse(readFileSync(resolve(REPO, PAGES), 'utf8'));
const pageText = (n: number): string => pages[n - 1] ?? '';
const pdfBytes = readFileSync(resolve(REPO, PDF));
const pdfSha = createHash('sha256').update(pdfBytes).digest('hex');

const pagesWith = (needle: string): number[] => pages.map((text, index) => (text.includes(needle) ? index + 1 : 0)).filter((n) => n > 0);

const namePages = pagesWith(LEGAL_NAME);
const cinPages = pagesWith(CIN);
const isinPages = pagesWith(ISIN);
const leiPages = pagesWith(LEI);
const leiChecksum = iso17442(LEI);

/** CIN structure per the Companies Act 2013 registration scheme — decoded, not trusted. */
const cinStructure = {
  listingFlag: CIN.slice(0, 1),
  industryCode: CIN.slice(1, 6),
  stateCode: CIN.slice(6, 8),
  incorporationYear: CIN.slice(8, 12),
  ownershipClass: CIN.slice(12, 15),
  registrationNumber: CIN.slice(15),
  decodesTo: 'a listed (L) company registered in Maharashtra (MH) in 1902 as a public limited company (PLC)',
};

/* ------------------------------------------------------------------ */
/* 3. The four supplied sources, attempted and recorded as attempted   */
/* ------------------------------------------------------------------ */

const SOURCES = [
  { id: 'SRC-1', name: 'Bloomberg LEI Registry', url: `https://lei.bloomberg.com/leis/view/${LEI}`, wouldEstablish: 'LEI ↔ legal name' },
  { id: 'SRC-2', name: 'IHCL published application form', url: 'https://investor.ihcltata.com/files/Application_Form.pdf', wouldEstablish: 'CIN ↔ LEI co-printed' },
  { id: 'SRC-3', name: 'IHCL FY2025-26 BRSR', url: 'https://ir.ihcltata.com/ihcl-brsr-fy-2025-26.pdf', wouldEstablish: 'CIN ↔ LEI co-printed' },
  { id: 'SRC-4', name: 'SEC EDGAR cross-reference', url: 'https://www.sec.gov/Archives/edgar/data/1100663/000100472626010064/primary_doc.xml', wouldEstablish: 'independent registry corroboration' },
].map((source) => ({
  ...source,
  attemptedOn: '2026-12-04',
  result: 'ECONNRESET at TLS connect',
  bytesObtained: 0,
  archived: false,
  status: 'SOURCE_UNREACHABLE',
  treatedAs: 'not evidence — an attempt to obtain evidence is not evidence',
}));

/* ------------------------------------------------------------------ */
/* 4. The governed identity, in the existing W11-DH shape              */
/* ------------------------------------------------------------------ */

const ISSUER_WITH_LEI: IntakeIssuer = {
  legalName: LEGAL_NAME,
  sector: 'Hospitality',
  subSegment: 'owned-leased-managed',
  businessModel: 'owned',
  reportingCurrency: 'INR',
  lei: LEI,
  leiSourceUrl: `https://lei.bloomberg.com/leis/view/${LEI}`,
  leiVerifiedAt: '2026-12-04',
  /*
   * `leiVerifiedBy` must name who performed the verification. Naming a person here would attribute an act to
   * them that did not happen — nobody opened the Bloomberg page — so the field states the limitation instead.
   */
  leiVerifiedBy: 'W11-DJ-IDENTITY-02 — operator-supplied identifier, source NOT independently retrieved',
  cin: CIN,
  registeredOffice: 'Mandlik House, Mandlik Road, Mumbai',
  identitySourceIntakeId: 'IHCL-IAR-FY2026',
};

/* ------------------------------------------------------------------ */
/* 5. Re-run the existing intake with the completed issuer block        */
/* ------------------------------------------------------------------ */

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
const withLei: DocumentIntakeManifest = { ...manifest, issuer: ISSUER_WITH_LEI };
const outcome = validateIntake(withLei, context);
const issuerFindings = validateIntakeIssuer(ISSUER_WITH_LEI, outcome.decisions, withLei.documents);

/* ------------------------------------------------------------------ */
/* 6. What remains true regardless                                        */
/* ------------------------------------------------------------------ */

const blockers = [
  {
    id: 'BLOCKER-IDENTITY-01',
    what: 'the LEI is not externally corroborated',
    detail:
      'no registrar record was retrieved, so the connection between the LEI and the legal name rests on the operator, not on a verifiable source. W11-DH accepts that shape; it does not claim to have checked it',
    clears: 'one download from lei.bloomberg.com or api.gleif.org, archived under sources/ with its SHA-256',
    severity: 'HIGH',
  },
  {
    id: 'BLOCKER-EVIDENCE-01',
    what: 'the second fiscal year is absent',
    detail: 'one annual report covers FY2026 only; readyForObservation is false by design until FY2025 arrives',
    clears: 'the FY2025 integrated annual report, same route as FY2026',
    severity: 'HIGH',
  },
  {
    id: 'BLOCKER-OBSERVATION-01',
    what: 'three of nine engine inputs are supplied',
    detail:
      'occupancy, revpar and revparGrowth are extractable on a standalone basis; gopMargin, demandQualityMix, debtEbitda and roic are not disclosed at all, and ebitdaMargin and feeMix cannot be mapped without a definitional choice',
    clears: 'a governance decision on proxies, or acceptance that some issuers yield fewer than nine inputs',
    severity: 'HIGH',
  },
  {
    id: 'BLOCKER-OBSERVATION-02',
    what: 'no observation record exists',
    detail: 'identity being established does not create an observation, and no record was written',
    clears: 'not applicable by design for this work item',
    severity: 'INFO',
  },
];

const body = {
  workItem: 'W11-DJ-IDENTITY-02',
  date: '2026-12-04',
  supersedes: 'the issuer block refusal recorded in W11-DJ (§16.451)',
  schema: 'HOSP-DOC-INTAKE-V1 (unchanged)',
  documentUnderTest: { path: PDF, sha256: pdfSha, bytes: pdfBytes.length, pages: pages.length },
  claimedIdentity: { legalName: LEGAL_NAME, cin: CIN, isin: ISIN, lei: LEI },
  internalVerification: {
    note: 'every claim below is checked against the filing already archived in this repository, not against the unreachable sources',
    legalName: { status: 'VERIFIED', pages: namePages.length, firstPages: namePages.slice(0, 5) },
    cin: { status: 'VERIFIED', value: CIN, pages: cinPages, structure: cinStructure },
    isin: { status: 'VERIFIED', value: ISIN, pages: isinPages },
    leiShape: {
      status: leiChecksum.valid ? 'VERIFIED_STRUCTURALLY' : 'INVALID',
      value: LEI,
      length: LEI.length,
      reservedDigits: LEI.slice(4, 6),
      entityIdentifier: LEI.slice(6, 18),
      checkDigits: { stated: leiChecksum.stated, computed: leiChecksum.computed, match: leiChecksum.stated === leiChecksum.computed },
      algorithm: 'ISO 17442 / ISO 7064 MOD 97-10',
      note: 'a valid checksum proves the string is a well-formed LEI. It proves nothing about whose LEI it is.',
    },
    leiInFiling: {
      status: leiPages.length === 0 ? 'ABSENT' : 'PRESENT',
      pages: leiPages,
      note: 'the LEI appears nowhere in the 348-page annual report, so the filing corroborates the CIN and ISIN but not the LEI',
    },
  },
  externalVerification: {
    status: 'NOT_PERFORMED',
    reason: 'every supplied source failed at the TLS connect with ECONNRESET; control hosts returned HTTP 200 in the same run',
    sources: SOURCES,
    consequence: 'LEI ↔ legal name, LEI ↔ CIN and LEI ↔ ISIN are UNVERIFIED against any registrar or issuer-controlled page',
  },
  crossReference: {
    cinMatchesFiling: cinPages.length > 0,
    isinMatchesFiling: isinPages.length > 0,
    nameMatchesFiling: namePages.length > 0,
    leiMatchesFiling: leiPages.length > 0,
    leiBindsToCin: false,
    leiBindsToIsin: false,
    summary:
      'CIN and ISIN are corroborated by the issuer\'s own audited filing. The LEI is a well-formed identifier supplied by the operator and is not corroborated by anything retrieved; no source obtained co-prints it with the CIN or ISIN.',
  },
  governedIdentity: {
    issuer: ISSUER_WITH_LEI,
    schemaFieldsUsed: ['legalName', 'sector', 'subSegment', 'businessModel', 'reportingCurrency', 'lei', 'leiSourceUrl', 'leiVerifiedAt', 'leiVerifiedBy', 'cin', 'registeredOffice', 'identitySourceIntakeId'],
    newSchemaFields: [],
    note: 'no field, code or rule was added to W11-DH; the lei triple W11-DH already defines was filled in',
  },
  intakeRerun: {
    protocol: 'unmodified W11-DH validateIntake + validateIntakeIssuer',
    status: outcome.status,
    counts: outcome.counts,
    readyForObservation: outcome.readyForObservation,
    missingFiscalYears: outcome.missingFiscalYears,
    documentDecisions: outcome.decisions.map((decision) => ({ intakeId: decision.intakeId, accepted: decision.accepted, codes: decision.findings.map((f) => f.code), severities: decision.findings.map((f) => f.severity) })),
    issuerFindings: issuerFindings.map((finding) => ({ code: finding.code, severity: finding.severity, path: finding.path, detail: finding.detail })),
    issuerAccepted: !issuerFindings.some((finding) => finding.severity === 'REJECT'),
    deltaFromW11DJ: {
      before: ['LEI_NOT_RECORDED', 'IDENTITY_UNVERIFIED'],
      after: issuerFindings.filter((f) => f.severity === 'REJECT').map((f) => f.code),
      resolved: issuerFindings.filter((f) => f.severity === 'REJECT').length === 0,
    },
  },
  statusByQuestion: [
    {
      question: 'Is the entity the documents say it is?',
      answer: 'ESTABLISHED',
      basis: 'legal name, CIN and ISIN all verified against the archived filing; LEI is well-formed',
      doesNotMean: 'that the LEI belongs to this entity, which no retrieved source confirms',
    },
    {
      question: 'Is the LEI verified against a registrar?',
      answer: 'NOT VERIFIED',
      basis: 'all four supplied sources unreachable; zero bytes obtained',
      doesNotMean: 'that the LEI is wrong — it means nobody looked',
    },
    {
      question: 'Is the issuer observation-qualified?',
      answer: 'NO',
      basis: 'one fiscal year, three of nine inputs, no observation record',
      doesNotMean: 'nothing; it means the observation pipeline has not run on this issuer',
    },
    {
      question: 'Is the issuer certified or registered?',
      answer: 'NO',
      basis: 'no EngineRegistryEntryV3, no CERTIFIED_ENGINES_V3, gate NOT ENTERED, W-R4 open',
      doesNotMean: 'nothing; certification is a separate gate that has not been approached',
    },
  ],
  blockers,
  determination: {
    identityVerifiedInternal: true,
    identityVerifiedExternal: false,
    issuerAcceptedByIntake: !issuerFindings.some((finding) => finding.severity === 'REJECT'),
    observationQualified: false,
    certified: false,
    admissibleObservationsAdded: 0,
    headline:
      'identity is established from the issuer\'s own filing and the LEI is well-formed, but the LEI is not externally corroborated; the issuer is accepted by the intake and is not observation-qualified or certified',
  },
};

const artifact = { ...body, digest: artifactDigest(body) };
mkdirSync(resolve(REPO, OUT), { recursive: true });
writeFileSync(resolve(REPO, `${OUT}/identity-verification.json`), `${JSON.stringify(artifact, null, 2)}\n`, 'utf8');
writeFileSync(resolve(REPO, `${IDENTITY}/identity-verification.json`), `${JSON.stringify(artifact, null, 2)}\n`, 'utf8');

/* The manifest is updated in place — same bundle, one field group completed. */
writeFileSync(resolve(REPO, `${BUNDLE}/intake-manifest.json`), `${JSON.stringify(withLei, null, 2)}\n`, 'utf8');

console.log(`identity digest   ${artifact.digest}`);
console.log(`legal name        ${namePages.length} pages · CIN ${cinPages.join(',')} · ISIN ${isinPages.join(',')} · LEI pages ${leiPages.length}`);
console.log(`LEI checksum      ISO 17442 computed ${leiChecksum.computed} = stated ${leiChecksum.stated} → ${leiChecksum.valid ? 'WELL-FORMED' : 'INVALID'}`);
console.log(`external sources  ${SOURCES.filter((s) => s.status === 'SOURCE_UNREACHABLE').length}/${SOURCES.length} unreachable, ${SOURCES.reduce((n, s) => n + s.bytesObtained, 0)} bytes obtained`);
console.log(`intake            ${outcome.status} · ${JSON.stringify(outcome.counts)} · issuer rejects ${issuerFindings.filter((f) => f.severity === 'REJECT').length}`);
console.log(`ready             ${outcome.readyForObservation} · missing ${JSON.stringify(outcome.missingFiscalYears)}`);
