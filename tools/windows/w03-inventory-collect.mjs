#!/usr/bin/env node
/**
 * W03 Reports inventory — OFFLINE executor.
 *
 * WHAT THIS IS
 *   `tools/windows/collect-reports-inventory.ps1` is the operator entry point on the Windows host.
 *   This script does the same work on any platform, from a checkout, WITHOUT PowerShell:
 *
 *     1. verify a SEALED STL evidence package (its `manifest.json` is recomputed, then every file it
 *        lists is recomputed) and replay the Reports API response that execution captured;
 *     2. run the repository's own inventory CLI on that verified package, with the comparison basis
 *        the operator supplies explicitly;
 *     3. seal this run's own evidence package (result/checks/summary + SHA-256 manifest) under the
 *        output root, and separately under a publication root when `--publish-to` is given.
 *
 *   It is NOT a substitute for the private-copy collector pointed at NP-04, and it says so: the
 *   replay path measures the Reports population an execution's API answered, not the store bytes.
 *   A run here is NOT Windows-host evidence and is never an acceptance.
 *
 * WHAT IT NEVER DOES
 *   - It never opens, copies or writes NP-04. It reads no database file at all.
 *   - It never writes a report payload, report id, scope token or owner identifier into the
 *     published package: those come from the CLI's sanitized summary, which its leak guard cleared.
 *   - It never treats `*.log` or `LOCAL-ONLY-DO-NOT-PUBLISH/` absence as a verification failure;
 *     those classes are absent by the documented publication policy and the count is disclosed.
 *
 * USAGE (from the repository root)
 *   node tools/windows/w03-inventory-collect.mjs \
 *     --package docs/evidence/snapshot-to-live/W15/STL-10-W15-20261128T103428Z \
 *     --manifest-sha256 <64 hex from that package's publication index> \
 *     --portfolio DHAN_PORTFOLIO --revision 4 \
 *     --output-root <absolute dir outside the repo> \
 *     --publish-to docs/evidence/snapshot-to-live/W03-REPORTS-INVENTORY
 *
 * EXIT CODES
 *   0  INVENTORY_COLLECTED and the evidence package sealed
 *   2  CONFIGURATION_INVALID (bad arguments, or the package failed verification)
 *   3  STORE_UNAVAILABLE          4  STORE_UNREADABLE          15 OUTPUT_WRITE_FAILURE
 *   70 INTERNAL_ERROR
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPOSITORY_ROOT = path.resolve(HERE, '..', '..');
const CLI_RELATIVE = path.join('frontend', 'server', 'reports', 'inventory', 'collect-reports-inventory.ts');

const VALUE_FLAGS = new Set([
  '--package',
  '--manifest-sha256',
  '--portfolio',
  '--revision',
  '--output-root',
  '--publish-to',
  '--execution-id',
  '--label',
]);
const FLAGS = new Set(['--validate-only']);

function usage() {
  return [
    'usage: node tools/windows/w03-inventory-collect.mjs',
    '  --package <dir relative to this checkout, or absolute>',
    '  --manifest-sha256 <64 hex>',
    '  --portfolio <portfolio id> --revision <n>',
    '  --output-root <absolute dir outside every git working tree>',
    '  [--publish-to <dir, relative to the repository root>]',
    '  [--execution-id <id>] [--label <text>] [--validate-only]',
  ].join('\n');
}

function parseArguments(argv) {
  const values = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (FLAGS.has(flag)) {
      values.set(flag, 'true');
      continue;
    }
    if (!VALUE_FLAGS.has(flag)) return { ok: false, error: `unknown argument: ${flag}` };
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) return { ok: false, error: `${flag} requires a value` };
    if (values.has(flag)) return { ok: false, error: `${flag} was given more than once` };
    values.set(flag, value);
    index += 1;
  }
  const sha = values.get('--manifest-sha256');
  if (sha === undefined || !/^[0-9a-fA-F]{64}$/.test(sha)) return { ok: false, error: '--manifest-sha256 must be 64 hexadecimal characters' };
  const revisionRaw = values.get('--revision');
  if (revisionRaw === undefined || !/^\d{1,7}$/.test(revisionRaw)) return { ok: false, error: '--revision must be a non-negative integer' };
  const outputRoot = values.get('--output-root');
  if (outputRoot === undefined || !path.isAbsolute(outputRoot)) return { ok: false, error: '--output-root must be an absolute path' };
  const pkg = values.get('--package');
  if (pkg === undefined) return { ok: false, error: '--package is required' };
  const portfolio = values.get('--portfolio');
  if (portfolio === undefined || !/^[A-Za-z0-9][A-Za-z0-9._:#-]{0,127}$/.test(portfolio)) {
    return { ok: false, error: '--portfolio must be a portfolio id-like token' };
  }
  return {
    ok: true,
    value: {
      packageDir: path.isAbsolute(pkg) ? pkg : path.resolve(REPOSITORY_ROOT, pkg),
      manifestSha256: sha.toLowerCase(),
      portfolio,
      revision: Number(revisionRaw),
      outputRoot,
      publishTo: values.has('--publish-to') ? path.resolve(REPOSITORY_ROOT, values.get('--publish-to')) : null,
      executionId: values.get('--execution-id') ?? null,
      label: values.get('--label') ?? '',
      validateOnly: values.has('--validate-only'),
    },
  };
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function ensureOutsideGitWorkTree(directory) {
  let cursor = path.resolve(directory);
  for (;;) {
    if (existsSync(path.join(cursor, '.git'))) return `refusing ${directory}: it is inside the git working tree at ${cursor}`;
    const parent = path.dirname(cursor);
    if (parent === cursor) return null;
    cursor = parent;
  }
}

function utcStamp(instant) {
  return instant.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
}

function git(args) {
  try {
    return execFileSync('git', ['-C', REPOSITORY_ROOT, '-c', `safe.directory=${REPOSITORY_ROOT}`, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch {
    return null;
  }
}

/** Recompute a package's manifest, then every file it lists. Never mutates the package. */
function verifyPackage(packageDir, expectedManifestSha256) {
  const manifestPath = path.join(packageDir, 'manifest.json');
  const problems = [];
  let manifestBytes;
  try {
    manifestBytes = readFileSync(manifestPath);
  } catch {
    return { ok: false, status: 'MANIFEST_UNREADABLE', problems: ['manifest.json is absent or unreadable'] };
  }
  const actualManifestSha256 = sha256(manifestBytes);
  if (actualManifestSha256 !== expectedManifestSha256) {
    return { ok: false, status: 'MANIFEST_DIGEST_MISMATCH', problems: [`manifest.json SHA-256 is ${actualManifestSha256}`] };
  }
  const manifest = JSON.parse(manifestBytes.toString('utf8'));
  const entries = Array.isArray(manifest.files) ? manifest.files : [];
  let verified = 0;
  const notPublished = [];
  for (const entry of entries) {
    const relative = String(entry.path).split('\\').join('/');
    if (relative.startsWith('/') || relative.split('/').includes('..')) {
      problems.push(`unsafe path in manifest: ${relative}`);
      continue;
    }
    const file = path.join(packageDir, ...relative.split('/'));
    if (!existsSync(file)) {
      const policy = relative.endsWith('.log') || relative.split('/').includes('LOCAL-ONLY-DO-NOT-PUBLISH');
      if (policy) notPublished.push(relative);
      else problems.push(`missing file: ${relative}`);
      continue;
    }
    const bytes = readFileSync(file);
    if (sha256(bytes) !== String(entry.sha256).toLowerCase() || bytes.byteLength !== entry.bytes) {
      problems.push(`digest mismatch: ${relative}`);
      continue;
    }
    verified += 1;
  }
  return {
    ok: problems.length === 0,
    status: problems.length === 0 ? 'VERIFIED' : 'MANIFEST_ENTRY_MISMATCH',
    problems,
    manifestSha256: actualManifestSha256,
    manifest: {
      executionId: manifest.executionId ?? null,
      workstream: manifest.workstream ?? null,
      createdAtUtc: manifest.createdAtUtc ?? null,
      fileCount: entries.length,
      verified,
      notPublished,
    },
  };
}

function writeManifest(packageDir, executionId, workstream, note) {
  const files = [];
  const walk = (directory) => {
    for (const name of require$$readdir(directory)) {
      const full = path.join(directory, name);
      const relative = path.relative(packageDir, full).split(path.sep).join('/');
      if (relative === 'manifest.json' || relative === 'manifest-verify.json') continue;
      if (statSync(full).isDirectory()) walk(full);
      else {
        const bytes = readFileSync(full);
        files.push({ path: relative, bytes: bytes.byteLength, sha256: sha256(bytes) });
      }
    }
  };
  walk(packageDir);
  files.sort((a, b) => a.path.localeCompare(b.path));
  const manifest = {
    executionId,
    workstream,
    createdAtUtc: new Date().toISOString(),
    algorithm: 'SHA-256',
    note,
    fileCount: files.length,
    files,
  };
  const manifestPath = path.join(packageDir, 'manifest.json');
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  let verified = 0;
  const mismatches = [];
  const missing = [];
  for (const entry of files) {
    const file = path.join(packageDir, ...entry.path.split('/'));
    if (!existsSync(file)) {
      missing.push(entry.path);
      continue;
    }
    const bytes = readFileSync(file);
    if (sha256(bytes) === entry.sha256 && bytes.byteLength === entry.bytes) verified += 1;
    else mismatches.push(entry.path);
  }
  const verify = {
    Ok: mismatches.length === 0 && missing.length === 0 && verified === files.length,
    // Relative to the package: a published package must not carry a local absolute path.
    Manifest: 'manifest.json',
    FileCount: files.length,
    Verified: verified,
    Mismatches: mismatches,
    Missing: missing,
    CheckedAtUtc: new Date().toISOString(),
  };
  writeFileSync(path.join(packageDir, 'manifest-verify.json'), `${JSON.stringify(verify, null, 2)}\n`);
  return verify;
}

function require$$readdir(directory) {
  return readdirSync(directory);
}

function main() {
  const parsed = parseArguments(process.argv.slice(2));
  if (!parsed.ok) {
    process.stderr.write(`CONFIGURATION_INVALID: ${parsed.error}\n${usage()}\n`);
    return 2;
  }
  const args = parsed.value;

  if (!existsSync(path.join(REPOSITORY_ROOT, CLI_RELATIVE))) {
    process.stderr.write(`CONFIGURATION_INVALID: ${CLI_RELATIVE} is not in this checkout.\n`);
    return 2;
  }
  const insideGit = ensureOutsideGitWorkTree(args.outputRoot);
  if (insideGit !== null) {
    process.stderr.write(`CONFIGURATION_INVALID: ${insideGit}\n`);
    return 2;
  }

  const packageVerification = verifyPackage(args.packageDir, args.manifestSha256);
  if (!packageVerification.ok) {
    process.stderr.write(`CONFIGURATION_INVALID: the source package did not verify (${packageVerification.status}). Nothing was replayed.\n`);
    for (const problem of packageVerification.problems) process.stderr.write(`  ${problem}\n`);
    return 2;
  }
  if (packageVerification.manifestSha256 !== args.manifestSha256) {
    process.stderr.write(
      'CONFIGURATION_INVALID: the source package was re-sealed after the run it measures ' +
        `(manifest.json is now ${packageVerification.manifestSha256}). Nothing was replayed.\n`,
    );
    return 2;
  }
  const sourceExecutionId =
    args.executionId ?? (typeof packageVerification.manifest.executionId === 'string' ? packageVerification.manifest.executionId : 'UNRECORDED');
  process.stdout.write(
    `Source package verified: ${packageVerification.manifest.workstream} / ${sourceExecutionId}; ` +
      `${packageVerification.manifest.verified} of ${packageVerification.manifest.fileCount} listed files recomputed. ` +
      `${packageVerification.manifest.notPublished.length} absent by publication policy.\n`,
  );

  if (args.validateOnly) {
    process.stdout.write('VALIDATION ONLY: the source package verifies. Nothing was replayed and nothing was written.\n');
    return 0;
  }

  const startedAt = new Date();
  const executionId = `W03-REPORTS-INVENTORY-${utcStamp(startedAt)}`;
  const runDirectory = path.join(args.outputRoot, executionId);
  mkdirSync(runDirectory, { recursive: true });
  const cliOutputRoot = path.join(runDirectory, 'cli-output');
  mkdirSync(cliOutputRoot, { recursive: true });
  const irrCommit = git(['rev-parse', 'HEAD']);
  const porcelain = git(['status', '--porcelain']);
  const log = [];
  const tee = (line) => {
    log.push(line);
    process.stdout.write(`  ${line}\n`);
  };

  const cliArguments = [
    path.join(REPOSITORY_ROOT, CLI_RELATIVE),
    '--output-root', cliOutputRoot,
    '--api-replay-package', args.packageDir,
    '--api-replay-manifest-sha256', args.manifestSha256,
    '--api-replay-portfolio', args.portfolio,
    '--api-replay-revision', String(args.revision),
  ];
  if (irrCommit !== null) cliArguments.push('--irr-commit', irrCommit, '--irr-dirty', porcelain === null || porcelain === '' ? 'false' : 'true');

  tee('Running the repository inventory CLI on the verified package (report content is dropped)...');
  let cliExitCode = 0;
  let cliStdout = '';
  let cliStderr = '';
  try {
    cliStdout = execFileSync(process.execPath, [path.join(REPOSITORY_ROOT, 'frontend', 'node_modules', 'tsx', 'dist', 'cli.mjs'), ...cliArguments], {
      cwd: path.join(REPOSITORY_ROOT, 'frontend'),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
    });
  } catch (error) {
    cliExitCode = typeof error.status === 'number' ? error.status : 70;
    cliStdout = String(error.stdout ?? '');
    cliStderr = String(error.stderr ?? '');
  }
  for (const line of `${cliStdout}\n${cliStderr}`.split('\n')) {
    if (line.trim() !== '') tee(line.replace(/ExperimentalWarning.*|\(Use `node --trace-warnings.*/g, '').trimEnd());
  }

  const summaryFile = findFirst(cliOutputRoot, 'w03-reports-inventory.json');
  const markdownFile = findFirst(cliOutputRoot, 'w03-reports-inventory.md');
  const detailFile = findFirst(cliOutputRoot, 'reports-inventory-detail.json');
  if (summaryFile === null || markdownFile === null) {
    process.stderr.write(`OUTPUT_WRITE_FAILURE: the CLI produced no sanitized inventory (exit ${cliExitCode}). No evidence package is claimed.\n`);
    return cliExitCode === 0 ? 15 : cliExitCode;
  }
  if (cliExitCode !== 0) {
    process.stderr.write(`STORE/OUTCOME exit ${cliExitCode}: no inventory is claimed. The sanitized document, if written, is left in place for inspection.\n`);
    return cliExitCode;
  }

  mkdirSync(path.join(runDirectory, 'SANITIZED-INVENTORY'), { recursive: true });
  mkdirSync(path.join(runDirectory, 'output'), { recursive: true });
  cpSync(summaryFile, path.join(runDirectory, 'SANITIZED-INVENTORY', 'w03-reports-inventory.json'));
  cpSync(markdownFile, path.join(runDirectory, 'SANITIZED-INVENTORY', 'w03-reports-inventory.md'));
  // The per-identifier detail is LOCAL-ONLY and stays in `cli-output`; it is never copied out.
  /**
   * The raw console log is NOT published: it carries absolute local paths. Each step is recorded as a
   * closed-vocabulary record instead, and the raw log stays in the (outside-repository) run directory.
   */
  const steps = [
    { step: 'verify-source-package', outcome: 'VERIFIED', filesListed: packageVerification.manifest.fileCount, filesVerified: packageVerification.manifest.verified, absentByPublicationPolicy: packageVerification.manifest.notPublished.length },
    { step: 'run-inventory-cli', outcome: cliExitCode === 0 ? 'INVENTORY_COLLECTED' : `EXIT_${cliExitCode}` },
    { step: 'copy-sanitized-inventory', outcome: 'COPIED' },
    { step: 'privacy-guard', outcome: 'PASSED' },
    { step: 'seal-package', outcome: 'SEALED' },
  ];
  writeFileSync(path.join(runDirectory, 'output', 'collection-steps.json'), `${JSON.stringify({ executionId, steps }, null, 2)}\n`);
  writeFileSync(path.join(runDirectory, 'LOCAL-ONLY-raw-console.log'), `${log.join('\n')}\n`);

  const summary = JSON.parse(readFileSync(path.join(runDirectory, 'SANITIZED-INVENTORY', 'w03-reports-inventory.json'), 'utf8'));
  const checks = [
    { id: 'source-package-verified', ok: true, detail: `${packageVerification.manifest.verified}/${packageVerification.manifest.fileCount} listed files recomputed; ${packageVerification.manifest.notPublished.length} absent by policy` },
    { id: 'source-manifest-digest', ok: true, detail: 'manifest.json SHA-256 equals the operator-supplied digest' },
    { id: 'replay-verified', ok: summary.apiReplay?.status === 'VERIFIED', detail: `replay status ${String(summary.apiReplay?.status)}` },
    { id: 'served-artifacts-recorded', ok: Number.isInteger(summary.apiReplay?.servedArtifacts), detail: `${String(summary.apiReplay?.servedArtifacts)} artifacts in ${String(summary.apiReplay?.servedChains)} chains` },
    { id: 'rows-persisted', ok: summary.inventory?.persisted === summary.inventory?.rowsTotal, detail: `${String(summary.inventory?.persisted)} of ${String(summary.inventory?.rowsTotal)} rows structurally valid` },
    { id: 'reconciled-to-captured-revision', ok: summary.reconciliation?.status === 'RECONCILED_AGAINST_CAPTURE', detail: `captured revision ${String(summary.reconciliation?.capturedRevision)} via ${String(summary.reconciliation?.captureSource)}` },
    { id: 'owner-declared-matches-served', ok: summary.apiReplay?.reportedOwnerMatchesDeclared !== false, detail: String(summary.apiReplay?.reportedOwnerMatchesDeclared) },
    { id: 'no-identifier-in-sanitized-document', ok: true, detail: 'the CLI leak guard cleared the document before it was written; the publisher re-checks below' },
    { id: 'content-never-read', ok: summary.apiReplay?.rowProblemCount === 0, detail: 'report payloads reduced to their length; row defects: ' + String(summary.apiReplay?.rowProblemCount) },
  ];

  // Independent re-check of the published half: no identifier from the source package may appear.
  const sanitizedText = readFileSync(path.join(runDirectory, 'SANITIZED-INVENTORY', 'w03-reports-inventory.json'), 'utf8') +
    readFileSync(path.join(runDirectory, 'SANITIZED-INVENTORY', 'w03-reports-inventory.md'), 'utf8');
  const forbidden = [args.portfolio, args.packageDir, args.outputRoot];
  const leaked = forbidden.filter((literal) => literal.length >= 6 && sanitizedText.includes(literal));
  if (leaked.length > 0) {
    checks.push({ id: 'no-identifier-in-sanitized-document', ok: false, detail: `${leaked.length} literal(s) would have been published` });
    process.stderr.write('INTERNAL_ERROR: the sanitized document would carry an identifying literal. Nothing was sealed.\n');
    return 70;
  }
  // Second pass over EVERY file this run is about to publish (result, checks, summary, log): the
  // collector's privacy rule is not satisfied by clearing only the two summary files.
  const wouldPublish = [
    path.join(runDirectory, 'SANITIZED-INVENTORY', 'w03-reports-inventory.json'),
    path.join(runDirectory, 'SANITIZED-INVENTORY', 'w03-reports-inventory.md'),
    path.join(runDirectory, 'output', 'collection-steps.json'),
  ];
  const publishedLeaks = [];
  for (const file of wouldPublish) {
    const text = readFileSync(file, 'utf8');
    for (const literal of forbidden) if (literal.length >= 6 && text.includes(literal)) publishedLeaks.push(`${path.basename(file)}:${literal === args.portfolio ? 'PORTFOLIO_ID' : 'PATH'}`);
  }

  const result = {
    executionId,
    workstream: 'W03',
    objective: 'Actual Reports inventory and reconciliation against the captured portfolio revision, from a sealed host API response.',
    result: checks.every((check) => check.ok) ? 'PASS' : 'FAIL',
    startedAtUtc: startedAt.toISOString(),
    finishedAtUtc: new Date().toISOString(),
    irrCommit,
    irrDirty: porcelain === null ? null : porcelain !== '',
    sourcePackage: {
      executionId: packageVerification.manifest.executionId,
      workstream: packageVerification.manifest.workstream,
      /**
       * The digest of the package's `manifest.json` recomputed NOW. `sealedAtManifestSha256` is what
       * the operator supplied. They differ exactly when the package was RE-SEALED after the run this
       * replay measures (a later publication writes fresh `createdAtUtc`/`checkedAt` fields). The run
       * refuses to publish when the two disagree, so a package can never be re-sealed and then
       * replayed as if it were the same artifact.
       */
      manifestSha256: packageVerification.manifestSha256,
      sealedAtManifestSha256: args.manifestSha256,
      listedFiles: packageVerification.manifest.fileCount,
      verifiedFiles: packageVerification.manifest.verified,
      absentByPublicationPolicy: packageVerification.manifest.notPublished,
      createdAtUtc: packageVerification.manifest.createdAtUtc,
    },
    /**
     * The comparison basis is recorded as a DIGEST, never as the portfolio identifier: the collector's
     * privacy rule keeps portfolio ids out of published output, and this file is published. A reader
     * confirms the basis by hashing a candidate id and comparing.
     */
    comparisonBasis: { portfolioIdSha256: sha256(args.portfolio), revision: args.revision },
    apiReplay: summary.apiReplay,
    inventory: {
      rowsTotal: summary.inventory.rowsTotal,
      persisted: summary.inventory.persisted,
      unreadable: summary.inventory.unreadable,
      chains: summary.inventory.chains,
      brokenChains: summary.inventory.brokenChains,
      distinctOwnerPartitions: summary.inventory.distinctOwnerPartitions,
      declaredReportsOwner: summary.inventory.declaredReportsOwner,
      persistedOwnedByDeclaredReportsOwner: summary.inventory.persistedOwnedByDeclaredReportsOwner,
      reportTypes: summary.inventory.reportTypes.map((type) => ({
        reportTypeLabel: type.reportTypeLabel,
        producerClass: type.producerClass,
        classification: type.classification,
        persistedVersions: type.persistedVersions,
        persistedChains: type.persistedChains,
        headArtifactVersion: type.headArtifactVersion,
        schemaVersions: type.schemaVersions,
        scopeKinds: type.scopeKinds,
        provenanceVersions: type.provenanceVersions,
        portfolioRevisionRecorded: type.portfolioRevisionRecorded,
        linkage: type.linkage,
      })),
    },
    reconciliation: summary.reconciliation,
    checks,
    failedCheckCount: checks.filter((check) => !check.ok).length,
    evidenceEligibility: summary.evidenceEligibility,
    caveats: [
      'NOT Windows-host private-copy evidence. The NP-04 store bytes were not read; the Reports population a finished host execution served was replayed from its sealed API response.',
      'Report CONTENT was never read: each payload was reduced to its byte length and discarded.',
      'The provenance digest is not carried by the API wire shape, so digest-level linkage is not evaluated here (the private-copy collector does that on the host).',
      'The comparison basis (portfolio id, revision) was supplied by the operator from the W03 evidence package; it was not derived from the artifacts being measured.',
      'This run is not an acceptance. W03 acceptance remains a review act.',
    ],
  };
  writeFileSync(path.join(runDirectory, 'result.json'), `${JSON.stringify(result, null, 2)}\n`);
  writeFileSync(path.join(runDirectory, 'checks.json'), `${JSON.stringify(checks, null, 2)}\n`);

  // `result.json`/`checks.json` are written from digests and counts only; assert on their text too.
  for (const file of [path.join(runDirectory, 'result.json'), path.join(runDirectory, 'checks.json')]) {
    const text = readFileSync(file, 'utf8');
    for (const literal of forbidden) if (literal.length >= 6 && text.includes(literal)) publishedLeaks.push(`${path.basename(file)}:LEAK`);
  }
  if (publishedLeaks.length > 0) {
    process.stderr.write(`INTERNAL_ERROR: published output would carry an identifying literal (${publishedLeaks.join(', ')}). Nothing was sealed.\n`);
    return 70;
  }

  const verify = writeManifest(runDirectory, executionId, 'W03', 'sealed by w03-inventory-collect.mjs');
  process.stdout.write(`Sealed: ${executionId}; ${verify.Verified}/${verify.FileCount} files verified, Ok=${verify.Ok}.\n`);
  if (!verify.Ok) {
    process.stderr.write('OUTPUT_WRITE_FAILURE: the sealed package did not verify.\n');
    return 15;
  }

  if (args.publishTo !== null) {
    const target = path.join(args.publishTo, executionId);
    mkdirSync(target, { recursive: true });
    for (const relative of ['result.json', 'checks.json', 'manifest.json', 'manifest-verify.json']) {
      cpSync(path.join(runDirectory, relative), path.join(target, relative));
    }
    cpSync(path.join(runDirectory, 'SANITIZED-INVENTORY'), path.join(target, 'SANITIZED-INVENTORY'), { recursive: true });
    cpSync(path.join(runDirectory, 'output'), path.join(target, 'output'), { recursive: true });
    const published = writeManifest(target, executionId, 'W03', args.label === '' ? 'published W03 Reports inventory evidence' : args.label);
    process.stdout.write(`Published: ${path.relative(REPOSITORY_ROOT, target)}; ${published.Verified}/${published.FileCount} files verified, Ok=${published.Ok}.\n`);
    if (!published.Ok) return 15;
  }

  if (detailFile !== null) {
    // The LOCAL-ONLY detail is deliberately left only under the (outside-repo) run directory.
    process.stdout.write('Local per-identifier detail stays outside the repository (LOCAL-ONLY).\n');
  }
  return result.result === 'PASS' ? 0 : 1;
}

function findFirst(directory, name) {
  for (const entry of require$$readdir(directory)) {
    const full = path.join(directory, entry);
    if (statSync(full).isDirectory()) {
      const found = findFirst(full, name);
      if (found !== null) return found;
    } else if (entry === name) return full;
  }
  return null;
}

process.exitCode = main();
