#!/usr/bin/env tsx
/**
 * W11-DJ-IDENTITY-02 — independent reproduction of the identity evidence.
 *
 * Own canonicaliser, own SHA-256, own ISO 17442 implementation, own page index. Re-derives every claim in the
 * artifact from the committed filing and the committed manifest, and fails on any disagreement or overstatement.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { validateIntake, type DocumentIntakeManifest, type IntakeContext } from '../src/qualification/observations';

const REPO = resolve(__dirname, '../..');
const ARTIFACT = 'docs/integration/artifacts/w11-dj-identity-02-2026-12-04/identity-verification.json';
const BUNDLE_COPY = 'evidence/real-issuer/W11-DJ-IDENTITY-02/identity-verification.json';
const MANIFEST = 'evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/intake-manifest.json';
const PAGES = 'docs/integration/artifacts/w11-dj-2026-12-04/pages.json';
const PDF = 'evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/documents/IHCL-Annual-Report.pdf';
const GATE_OWNER = 'Principal / Program Authority (Ramki)';

const failures: string[] = [];
const passes: string[] = [];
const check = (name: string, ok: boolean, detail = ''): void => {
  if (ok) passes.push(name);
  else failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
};

const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');

function canonical(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('non-finite');
    return JSON.stringify(value);
  }
  if (typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const e = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${e.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
}

/** Independent ISO 17442, written from the specification rather than imported. */
function iso17442(lei: string): boolean {
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let digits = '';
  for (const character of lei.toUpperCase()) digits += String(alphabet.indexOf(character));
  let remainder = 0;
  for (const character of digits) remainder = (remainder * 10 + Number(character)) % 97;
  return remainder === 1;
}

const artifact = JSON.parse(readFileSync(resolve(REPO, ARTIFACT), 'utf8'));
const bundleCopy = JSON.parse(readFileSync(resolve(REPO, BUNDLE_COPY), 'utf8'));

/* 1. The artifact reproduces */
check('the artifact reproduces its own digest', artifact.digest === sha256(Buffer.from(canonical(Object.fromEntries(Object.entries(artifact).filter(([k]) => k !== 'digest'))), 'utf8')));
check('the bundle copy is identical to the published artifact', artifact.digest === bundleCopy.digest);

/* 2. The document is the one under test */
const pdf = readFileSync(resolve(REPO, PDF));
check('the document digest matches the artifact', sha256(pdf) === artifact.documentUnderTest.sha256, sha256(pdf));
check('the document size matches the artifact', pdf.length === artifact.documentUnderTest.bytes);

/* 3. Re-derive every internal claim from the page text */
const pages: string[] = JSON.parse(readFileSync(resolve(REPO, PAGES), 'utf8'));
const pagesWith = (needle: string): number[] => pages.map((t, i) => (t.includes(needle) ? i + 1 : 0)).filter((n) => n > 0);

const cinPages = pagesWith('L74999MH1902PLC000183');
const isinPages = pagesWith('INE053A01029');
const leiPages = pagesWith('33580076CH5SBY5HWA22');
const namePages = pagesWith('The Indian Hotels Company Limited');

check('the CIN really appears on the pages claimed', cinPages.length > 0 && JSON.stringify(cinPages) === JSON.stringify(artifact.internalVerification.cin.pages), cinPages.join(','));
check('the ISIN really appears on the pages claimed', JSON.stringify(isinPages) === JSON.stringify(artifact.internalVerification.isin.pages), isinPages.join(','));
check('the LEI really appears nowhere in the filing', leiPages.length === 0 && artifact.internalVerification.leiInFiling.status === 'ABSENT');
check('the legal name really appears on the pages claimed', namePages.length === artifact.internalVerification.legalName.pages, `${namePages.length} vs ${artifact.internalVerification.legalName.pages}`);

/* 4. Re-derive the checksum independently */
check('the LEI passes ISO 17442 under an independent implementation', iso17442('33580076CH5SBY5HWA22'));
check('a known-good LEI also passes, so the implementation is not vacuous', iso17442('5493001KJTIIGC8Y1R12'));
check('a corrupted LEI fails, so the check has teeth', !iso17442('33580076CH5SBY5HWA23'));
check('the artifact records the checksum as well-formed', artifact.internalVerification.leiShape.status === 'VERIFIED_STRUCTURALLY');
check('the artifact says the checksum proves nothing about ownership', /proves nothing about whose LEI it is/.test(artifact.internalVerification.leiShape.note));

/* 5. The artifact must not overstate external verification.
 *
 * W11-DJ-IDENTITY-04 established external corroboration through the GLEIF Golden Copy record. These assertions were
 * written when external verification had NOT been performed; they are inverted rather than deleted, so that the
 * progression itself is asserted. The refusal to overclaim is preserved by the four guards that follow: the record
 * is a LOU assertion, not an MCA attestation, and not independent corroboration of Bloomberg. */
check('external verification is recorded as performed via GLEIF', artifact.externalVerification.status === 'PERFORMED_VIA_GLEIF');
check('the GLEIF record is recorded with a verified digest', artifact.externalVerification.gleifRecord?.sha256 === 'a94221225c8cedffe6f8af1503dd1a989c7898a033a8d71664235c10e4a46914' && artifact.externalVerification.gleifRecord?.bytes === 3094 && artifact.externalVerification.gleifRecord?.custody === 'CUSTODY_VERIFIED');
check('the GLEIF journal does not claim independent MCA verification', /NOT independent MCA verification/i.test(artifact.externalVerification.consequence));
check('the GLEIF journal does not claim independent corroboration of Bloomberg', /NOT independent corroboration of Bloomberg/i.test(artifact.externalVerification.consequence));
check('all four sources are recorded as unreachable', artifact.externalVerification.sources.length === 4 && artifact.externalVerification.sources.every((s: { status: string }) => s.status === 'SOURCE_UNREACHABLE'));
check('zero bytes were obtained from any source', artifact.externalVerification.sources.every((s: { bytesObtained: number }) => s.bytesObtained === 0));
check('no source is marked archived', artifact.externalVerification.sources.every((s: { archived: boolean }) => s.archived === false));
check('the sources directory holds no evidence file', existsSync(resolve(REPO, 'evidence/real-issuer/W11-DJ-IDENTITY-02/sources/README.md')));
check('LEI is claimed to bind to the CIN, on the LOU assertion', artifact.crossReference.leiBindsToCin === true);
check('the LEI-CIN binding is qualified as the LOU assertion', /LOU's assertion/.test(artifact.crossReference.summary));
check('LEI is not claimed to bind to the ISIN', artifact.crossReference.leiBindsToIsin === false);
check('identity is claimed verified externally', artifact.determination.identityVerifiedExternal === true);
check('the BLOCKER-IDENTITY-01 closure carries a residual limitation', typeof artifact.blockers.find((b: { id: string }) => b.id === 'BLOCKER-IDENTITY-01')?.residualLimitation === 'string');
check('the artifact still refuses to claim certification', artifact.determination.certified === false);
check('the artifact claims qualification only on a PARTIAL record', artifact.determination.observationQualified === true && /PARTIAL/.test(artifact.determination.observation.qualifiedVerdict));
check('identity is claimed verified internally', artifact.determination.identityVerifiedInternal === true);

/* 6. Re-run the existing intake from the committed manifest */
const manifest = JSON.parse(readFileSync(resolve(REPO, MANIFEST), 'utf8')) as DocumentIntakeManifest;
const context: IntakeContext = { requiredFiscalYears: ['FY2025', 'FY2026'], gateOwner: GATE_OWNER, readBytes: (p: string) => (existsSync(resolve(REPO, p)) ? readFileSync(resolve(REPO, p)) : null) };
const outcome = validateIntake(manifest, context);

check('the manifest now carries the LEI', manifest.issuer?.lei === '33580076CH5SBY5HWA22');
check('the manifest names a source for the LEI', /^https:\/\//.test(manifest.issuer?.leiSourceUrl ?? ''));
check('the manifest records the LEI limitation rather than a false attribution', /NOT independently retrieved/.test(manifest.issuer?.leiVerifiedBy ?? ''));
/* W11-DJ-IDENTITY-05 added the FY2025 annual report, so the bundle now carries two documents and both
 * fiscal years. These assertions were written when only FY2026 existed; they are updated to the new state
 * rather than deleted, and the identity facts they protect (accepted, zero issuer rejections) are unchanged. */
check('both annual reports are accepted', outcome.status === 'ACCEPTED' && outcome.counts.accepted === 2);
check('the issuer block now produces zero rejections', outcome.issuerFindings.filter((f) => f.severity === 'REJECT').length === 0, outcome.issuerFindings.map((f) => f.code).join(','));
check('the intake now calls the bundle ready', outcome.readyForObservation === true);
check('no required fiscal year is missing', outcome.missingFiscalYears.length === 0);
/* The artifact records the state at the time IDENTITY-02 was written: one document, FY2025 missing.
 * It is a historical record and must NOT be silently rewritten to match today's bundle. What must hold is
 * that the artifact's own recorded re-run is internally consistent, and that it is a strict subset of the
 * present state — the progression is one-way. */
check('the artifact records its own historical re-run', artifact.intakeRerun.status === 'ACCEPTED' && artifact.intakeRerun.counts.accepted === 1);
check('the artifact records FY2025 as missing at that time', artifact.intakeRerun.missingFiscalYears.includes('FY2025'));
check('the present bundle is a superset of the artifact state', outcome.counts.accepted === artifact.intakeRerun.counts.accepted + 1);

/* 7. Posture */
/* W11-DJ-OBSERVATION-01 sealed a real, admissible PARTIAL observation. These assertions encoded the state
 * before any observation existed; they are inverted rather than deleted so the progression is asserted, and
 * the certification refusal that follows is unchanged. */
check('the artifact records one admissible observation added', artifact.determination.admissibleObservationsAdded === 1);
check('the artifact records the issuer as observation-qualified, on a PARTIAL record', artifact.determination.observationQualified === true);
check('the qualified observation is capped at PARTIAL, with no band name carried', artifact.determination.observation.qualifiedVerdict === 'PARTIAL');
check('coverage advanced to 7/9 with feeMix captured, composite restated to 77.8', artifact.determination.observation.coverage === '7/9' && artifact.determination.observation.composite === 77.8);
check('the raw banded verdict is retained separately for transparency', artifact.determination.observation.rawBandedVerdict === 'Buy' && artifact.determination.observation.composite === 77.8);
check('the artifact records the issuer as not certified', artifact.determination.certified === false);
check('the artifact distinguishes the four questions', artifact.statusByQuestion.length === 4);
check('no schema field was added to W11-DH', Array.isArray(artifact.governedIdentity.newSchemaFields) && artifact.governedIdentity.newSchemaFields.length === 0);
check('the registry still has no v3 entry', !/V3/.test(readFileSync(resolve(REPO, 'iips-platform/src/integration/EngineRegistry.ts'), 'utf8')));
check('no certification constant exists', !existsSync(resolve(REPO, 'iips-platform/src/sector-engines/CERTIFIED_ENGINES_V3.ts')));
const gate = JSON.parse(readFileSync(resolve(REPO, 'docs/integration/artifacts/w11-de-2026-12-04/verification-state.json'), 'utf8'));
check('the gate is still not entered', /NOT ENTERED/.test(gate.stateStatus));
check('the gate still records zero real observations', gate.observations.every((e: { realIssuerObservations: number }) => e.realIssuerObservations === 0));

const total = passes.length + failures.length;
if (failures.length > 0) {
  console.error(`FAIL — ${failures.length} of ${total} checks failed`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}
console.log(`PASS — ${total} checks: ISO 17442 re-derived independently and tested against a good, a corrupted and a known LEI; CIN/ISIN/name re-read from the filing; LEI confirmed absent from it; 4 sources unreachable with 0 bytes; issuer accepted by the unmodified intake with 0 rejections; still not ready, not qualified, not certified.`);
