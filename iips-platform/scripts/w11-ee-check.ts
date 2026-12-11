#!/usr/bin/env tsx
/**
 * `W11-EE` — external evidence archive contract, self-check.
 *
 * This script is the operational half of the `W11-EA` §A7 resolution. It answers one question: *can this machine
 * verify an operator's source document that is held outside the repository?* — and it answers it without ever
 * copying a byte of that document into the tree.
 *
 * Behaviour:
 *  - resolves the external root from `IIPS_EVIDENCE_ARCHIVE_DIR` (or `--root`);
 *  - if it is configured, re-verifies every reference in the register against the bytes on disk;
 *  - if it is **not** configured, that is a REPORTED STATE (`UNCONFIGURED`), not a failure: the contract's whole
 *    point is that the root is external and machine-specific, so its absence on a build host is expected;
 *  - writes `docs/integration/artifacts/w11-ee-2026-12-08/external-archive-register.json`, which is committed;
 *  - **refuses to write** if the register would contain the root, an absolute path, document text or bytes, or
 *    if any committed path is a source document under the governed evidence root.
 *
 * Deliberately absent: any acquisition, download, scrape or scheduled retrieval. There is none to call.
 */
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  assertNoSourceDocumentsCommitted,
  buildExternalArchiveRegister,
  resolveExternalArchiveRoot,
  reverifyExternalArchive,
  type ExternalArchiveReference,
  type GrandfatheringRegister,
} from '../src/qualification/observations';

const REPO = resolve(__dirname, '../..');
const OUT_DIR = 'docs/integration/artifacts/w11-ee-2026-12-08';
const OUT = `${OUT_DIR}/external-archive-register.json`;
const GATE_OWNER = 'Principal / Program Authority (Ramki)';
const GRANDFATHERED = 'evidence/real-issuer/W11-EE-EXTERNAL-ARCHIVE-2026-12-08/grandfathered-source-documents.json';

const argv = process.argv.slice(2);
const rootArg = argv.includes('--root') ? argv[argv.indexOf('--root') + 1] : undefined;

const resolution = resolveExternalArchiveRoot(REPO, rootArg);

/* No references are carried in-repo by design: the register is built from what an operator verified in a
 * session, and there is no in-tree file that could hold them without also being a place a digest could be
 * invented. This run therefore re-verifies nothing and says so. */
const references: ExternalArchiveReference[] = [];
const reverification = resolution.root === null ? { ok: true, findings: [] } : reverifyExternalArchive(references, {
  repoRoot: REPO,
  absoluteRoot: resolution.root.absoluteRoot,
  gateOwner: GATE_OWNER,
});

const register = buildExternalArchiveRegister(references, {
  generatedFor: 'W11-EE external evidence archive contract',
  root: resolution.root,
});

/* ---------------------------------------------------------------- */
/* Refuse to publish anything that leaks                             */
/* ---------------------------------------------------------------- */

const serialised = `${JSON.stringify(register, null, 2)}\n`;
const leaks: string[] = [];
if (resolution.root !== null && serialised.includes(resolution.root.absoluteRoot)) {
  leaks.push('the configured archive root appears in the register');
}
if (/[A-Za-z]:\\\\/.test(serialised)) leaks.push('a Windows absolute path appears in the register');
if (/"(content|payload|body|base64)"\s*:/.test(serialised)) leaks.push('a bytes-bearing field appears in the register');

const grandfathering = existsSync(resolve(REPO, GRANDFATHERED))
  ? (JSON.parse(readFileSync(resolve(REPO, GRANDFATHERED), 'utf8')) as GrandfatheringRegister)
  : null;

const tracked = argv.includes('--skip-guard')
  ? []
  : execSync('git ls-files evidence/', { cwd: REPO, encoding: 'utf8' })
      .split('\n')
      .filter((path: string) => path.length > 0);

/* Digest the grandfathered files too, so a pinned path whose bytes have changed is caught rather than excused.
 * Only the 40 candidates are hashed: this is not a sweep of the tree. */
const digestOf = (path: string): string | null => {
  const absolute = resolve(REPO, path);
  if (!existsSync(absolute)) return null;
  return createHash('sha256').update(readFileSync(absolute)).digest('hex');
};
const documentLeaks = assertNoSourceDocumentsCommitted(tracked, undefined, grandfathering, digestOf);

if (leaks.length > 0 || documentLeaks.length > 0) {
  console.error('REFUSED — the register would not be committable:');
  for (const leak of leaks) console.error(`  x ${leak}`);
  for (const leak of documentLeaks) console.error(`  x ${leak.path}: ${leak.reason}`);
  process.exit(1);
}

mkdirSync(resolve(REPO, OUT_DIR), { recursive: true });
writeFileSync(resolve(REPO, OUT), serialised, 'utf8');

const state = resolution.root === null ? 'UNCONFIGURED' : 'CONFIGURED';
console.log(`W11-EE external archive: ${state}`);
console.log(`  root source:      ${resolution.root?.source ?? '—'}`);
console.log(`  documents:        ${references.length}`);
console.log(`  re-verification:  ${reverification.ok ? 'OK' : 'FAILED'}`);
console.log(`  source documents tracked under evidence/real-issuer/: ${documentLeaks.length}`);
console.log(`  grandfathered (pinned): ${grandfathering?.entries.length ?? 0} of ${grandfathering?.expectedCount ?? 0}`);
console.log(`  register:         ${OUT}`);
if (resolution.root === null) {
  for (const finding of resolution.findings) console.log(`  note: ${finding.code} — ${finding.detail}`);
}
if (documentLeaks.length > 0) {
  console.error('REFUSED — new or altered source documents under the governed evidence root:');
  for (const leak of documentLeaks) console.error(`  x ${leak.path}: ${leak.reason}`);
  process.exit(1);
}
if (!reverification.ok) process.exit(1);
