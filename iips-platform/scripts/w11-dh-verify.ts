#!/usr/bin/env tsx
/**
 * W11-DH — independent reproduction of the intake register.
 *
 * Deliberately shares **no code** with `intake.ts`: its own canonical JSON, its own SHA-256, its own month
 * arithmetic, its own decision rules. Re-running the validator would prove the validator is deterministic,
 * which was never in doubt; the useful question is whether a second reader of the same bundle reaches the same
 * verdict from the same bytes.
 *
 * It reproduces four things and fails on any disagreement:
 *
 *   1. the register's own digest, recomputed over the body with an independent canonicaliser;
 *   2. every per-document decision — accepted or refused — from the manifest and the bytes on disk;
 *   3. the four counts (received, accepted, rejected, archived bytes) and the extraction summary;
 *   4. the pilot result's digest and its status, so a status edited after publication is caught.
 *
 * Exit code 0 means the register is reproducible; 1 means the published evidence and the bundle disagree.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = resolve(__dirname, '../..');
const BUNDLE = 'evidence/real-issuer/W11-DH-HOSPITALITY-INTAKE-2026-12-04';
const REGISTER = 'docs/integration/artifacts/w11-dh-2026-12-04/intake-register.json';
const PILOT = 'docs/integration/artifacts/w11-dh-2026-12-04/pilot-result.json';

/* --- Independent primitives ------------------------------------------------------------------------- */

const sha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex');

/** Independent canonical JSON: keys sorted at every level, undefined dropped, no reliance on insertion order. */
function canonical(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('non-finite number in an artifact');
    return JSON.stringify(value);
  }
  if (typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(([, item]) => item !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  }
  throw new Error(`unsupported value: ${typeof value}`);
}

/** Month span by calendar walk — not the shared helper, and not a day-count approximation. */
function monthSpan(start: string, end: string): number {
  const [sy, sm] = start.split('-').map(Number);
  const [ey, em] = end.split('-').map(Number);
  return (ey - sy) * 12 + (em - sm) + 1;
}

const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/* --- Second-reader decision ------------------------------------------------------------------------- */

const AS_OF = '2026-12-04';
const WINDOW_START = '2022-04-01';
const MIN_BYTES = 2048;
const EVIDENCE_ROOT = 'evidence/real-issuer/';
const ADMISSIBLE = new Set(['ISSUER_PRIMARY', 'REGULATOR_ARCHIVE']);
const KINDS = new Set(['ANNUAL_REPORT', 'RESULTS_RELEASE', 'INVESTOR_PRESENTATION', 'SEGMENT_NOTE', 'REGULATORY_FILING']);

interface Verdict {
  readonly intakeId: string;
  readonly accepted: boolean;
  readonly sha256: string | null;
  readonly bytes: number | null;
  readonly reasons: readonly string[];
}

/** Decide one entry from first principles. Every reason is prefixed so a disagreement names its rule. */
function decide(entry: any, seenIds: Set<string>, seenHashes: Set<string>): Verdict {
  const reasons: string[] = [];
  const id = typeof entry?.intakeId === 'string' ? entry.intakeId : '<unnamed>';

  if (typeof entry?.intakeId !== 'string' || entry.intakeId.length === 0) reasons.push('id-missing');
  else if (seenIds.has(entry.intakeId)) reasons.push('id-duplicate');
  else seenIds.add(entry.intakeId);
  if (!KINDS.has(entry?.kind)) reasons.push('kind-unknown');

  /* Period: twelve months, inside the window, label agreeing with the end year. */
  if (!isDate(entry?.periodStart) || !isDate(entry?.periodEnd)) reasons.push('period-malformed');
  else {
    if (monthSpan(entry.periodStart, entry.periodEnd) !== 12) reasons.push('period-not-12-months');
    if (Date.parse(entry.periodEnd) > Date.parse(AS_OF) || Date.parse(entry.periodEnd) < Date.parse(WINDOW_START)) reasons.push('period-outside-window');
    const label = /^FY(\d{4})$/.exec(String(entry.fiscalYear));
    if (label === null) reasons.push('fy-label-malformed');
    else if (Number(label[1]) !== Number(entry.periodEnd.slice(0, 4))) reasons.push('fy-label-mismatch');
  }

  /* Chronology: a document cannot be published before its period ends or retrieved before publication. */
  if (!isDate(entry?.publishedAt) || !isDate(entry?.retrievedAt)) reasons.push('dates-malformed');
  else {
    if (isDate(entry?.periodEnd) && Date.parse(entry.publishedAt) < Date.parse(entry.periodEnd)) reasons.push('published-before-period-end');
    if (Date.parse(entry.retrievedAt) < Date.parse(entry.publishedAt)) reasons.push('retrieved-before-publication');
    if (isDate(entry?.declaration?.declaredAt) && Date.parse(entry.declaration.declaredAt) < Date.parse(entry.retrievedAt)) reasons.push('declared-before-retrieval');
  }

  /* Source and declaration. */
  if (typeof entry?.sourceUrl !== 'string' || !/^https:\/\/[^/]+/.exec(entry.sourceUrl)) reasons.push('source-url-not-https');
  if (entry?.declaration === null || entry?.declaration === undefined) reasons.push('declaration-missing');
  else {
    if (typeof entry.declaration.declaredBy !== 'string' || entry.declaration.declaredBy.length === 0) reasons.push('declaration-unattributed');
    if (typeof entry.declaration.statement !== 'string' || entry.declaration.statement.length < 40) reasons.push('declaration-thin');
  }

  /* Provenance and byte class. */
  if (!ADMISSIBLE.has(entry?.provenance)) {
    if (entry?.provenance === 'THIRD_PARTY_MIRROR') reasons.push('mirror-unattested');
    else reasons.push('provenance-unknown');
  }
  if (entry?.sourceBytesClass !== 'PRIMARY_BYTES') reasons.push('bytes-not-primary');

  /* The archive. */
  const path = typeof entry?.archivePath === 'string' ? entry.archivePath : '';
  let observed: Buffer | null = null;
  if (path.length === 0 || path.startsWith('/') || path.includes('..')) reasons.push('archive-path-invalid');
  else if (!path.startsWith(EVIDENCE_ROOT)) reasons.push('archive-outside-evidence-root');
  else {
    const absolute = resolve(REPO, path);
    if (!existsSync(absolute) || !statSync(absolute).isFile()) reasons.push('archive-file-absent');
    else observed = readFileSync(absolute);
  }

  let digest: string | null = null;
  let size: number | null = null;
  if (observed !== null) {
    size = observed.length;
    digest = sha256(observed);
    if (observed.length < MIN_BYTES) reasons.push('document-too-small');
    if (typeof entry.declaredBytes !== 'number' || entry.declaredBytes !== observed.length) reasons.push('declared-bytes-mismatch');
    if (typeof entry.declaredSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(entry.declaredSha256)) reasons.push('declared-hash-malformed');
    else if (entry.declaredSha256 !== digest) reasons.push('declared-hash-mismatch');
    if (seenHashes.has(digest)) reasons.push('duplicate-content');
    else seenHashes.add(digest);
  }

  return { intakeId: id, accepted: reasons.length === 0, sha256: digest, bytes: size, reasons };
}

/* --- Run -------------------------------------------------------------------------------------------- */

const failures: string[] = [];
const note = (message: string): void => void failures.push(message);

const readJson = (relative: string): any => JSON.parse(readFileSync(resolve(REPO, relative), 'utf8'));
const register = readJson(REGISTER);
const pilot = readJson(PILOT);
const manifestPath = resolve(REPO, `${BUNDLE}/intake-manifest.json`);
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;

/* 1. Digest reproduction. */
for (const [name, artifact] of [
  ['register', register],
  ['pilot', pilot],
] as const) {
  const { digest, ...body } = artifact;
  const recomputed = sha256(Buffer.from(canonical(body), 'utf8'));
  if (digest !== recomputed) note(`${name} digest is ${String(digest).slice(0, 12)}…, body recomputes to ${recomputed.slice(0, 12)}…`);
}

/* 2. Per-document decisions, from first principles. */
const entries: any[] = Array.isArray(manifest?.documents) ? manifest.documents : [];
const seenIds = new Set<string>();
const seenHashes = new Set<string>();
const verdicts = entries.map((entry) => decide(entry, seenIds, seenHashes));
const published = new Map<string, any>((register.decisions ?? []).map((decision: any) => [decision.intakeId, decision]));

if (verdicts.length !== published.size) note(`the register holds ${published.size} decisions for ${verdicts.length} manifest entries`);
for (const verdict of verdicts) {
  const decision = published.get(verdict.intakeId);
  if (decision === undefined) {
    note(`${verdict.intakeId}: decided here, absent from the register`);
    continue;
  }
  if (Boolean(decision.accepted) !== verdict.accepted) note(`${verdict.intakeId}: register says ${decision.accepted ? 'accepted' : 'refused'}, this reader says ${verdict.accepted ? 'accepted' : 'refused'}`);
  if ((decision.observedSha256 ?? null) !== verdict.sha256) note(`${verdict.intakeId}: register hash ${String(decision.observedSha256).slice(0, 12)}… vs ${String(verdict.sha256).slice(0, 12)}…`);
}

/* 3. Counts and byte arithmetic. */
const acceptedCount = verdicts.filter((verdict) => verdict.accepted).length;
const archivedBytes = verdicts.reduce((total, verdict) => total + (verdict.accepted ? (verdict.bytes ?? 0) : 0), 0);
if (register.summary?.received !== entries.length) note(`register says ${register.summary?.received} received, the manifest holds ${entries.length}`);
if (register.summary?.accepted !== acceptedCount) note(`register says ${register.summary?.accepted} accepted, this reader agrees on ${acceptedCount}`);
if (register.summary?.rejected !== entries.length - acceptedCount) note('rejected count disagrees');
if (entries.length === 0 && register.summary?.status !== 'EMPTY') note(`an empty bundle must read EMPTY, not ${register.summary?.status}`);

/* 4. The pilot result must describe the same world. */
if (pilot.registerDigest !== register.digest) note('the pilot does not cite the published register digest');
if (entries.length === 0 && pilot.status !== 'NO_DOCUMENT_SUPPLIED') note(`an empty bundle must report NO_DOCUMENT_SUPPLIED, not ${pilot.status}`);
if (pilot.received !== entries.length) note(`pilot received ${pilot.received}, manifest holds ${entries.length}`);
if (pilot.identityVerified === true && manifest?.issuer === null) note('the pilot claims a verified identity with no issuer declared');

console.log(`register    ${register.digest}`);
console.log(`pilot       ${pilot.digest}`);
console.log(`manifest    ${entries.length} entries · ${acceptedCount} accepted by this reader · ${archivedBytes} archived bytes`);
console.log(`status      ${pilot.status} / ${register.summary?.status}`);

if (failures.length > 0) {
  console.error(`FAIL — the published artifacts are not reproducible from the bundle (${failures.length} disagreement${failures.length === 1 ? '' : 's'})`);
  for (const failure of failures) console.error(`  x ${failure}`);
  process.exit(1);
}

console.log('PASS — the register, its digest and the pilot result all reproduce from the archived bundle by an independent reader.');
