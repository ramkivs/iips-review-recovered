#!/usr/bin/env node
/**
 * W03 Reports inventory — HOST-EXECUTION evidence publisher.
 *
 * WHY THIS EXISTS
 *   The host path and the replay path produce the same document but not the same evidence:
 *
 *     host path   `tools/windows/collect-reports-inventory.ps1` reads NP-04's own bytes and writes
 *                 `<run>/SANITIZED-INVENTORY/w03-reports-inventory.{json,md}` plus a LOCAL-ONLY
 *                 detail file. It has NO publication step: it never writes a manifest, never
 *                 computes a digest and never copies anything into the repository.
 *     replay path `tools/windows/w03-inventory-collect.mjs` re-runs the inventory from a sealed
 *                 API capture and seals/publishes its own package.
 *
 *   So a completed host run is, by itself, two loose files on a Windows desktop. This script is the
 *   missing publication step and nothing more: it takes those two files, refuses to run unless they
 *   hash to the digests the operator supplies, and seals a package whose manifest is byte-identical
 *   in schema to the one the replay executor writes (`executionId`, `workstream`, `createdAtUtc`,
 *   `algorithm`, `note`, `fileCount`, `files[]`, plus a `manifest-verify.json`).
 *
 * WHAT IT DOES NOT DO — and will refuse to do
 *   - It never reads, copies, lists or publishes `LOCAL-ONLY-DO-NOT-PUBLISH`. The copy is
 *     name-based: only the two fixed sanitized basenames are ever read from the source. If a
 *     `LOCAL-ONLY-DO-NOT-PUBLISH` directory sits beside them it is ignored, never opened.
 *   - It never seals a host package from a synthetic source. `--evidence-eligibility` must be
 *     exactly `HOST_INVENTORY_SUBJECT_TO_REVIEW`; the value is cross-checked against the sanitized
 *     document's own `evidenceEligibility` and against `host.platform === 'win32'`.
 *   - It never invents a result. The sealed run is marked **NOT_EVALUATED_BY_PUBLISHER**: the host
 *     collector grades nothing, and this script does not grade it either. Review is the owner's.
 *   - It never carries a local path into the package: only package-relative names are written, and
 *     the operator-supplied origin path is recorded as a digest-free basename chain nowhere.
 *
 * USAGE (from the repository root, on the machine that holds the host output)
 *   node tools/windows/w03-inventory-publish-host.mjs \
 *     --source 'C:\Users\USER\AppData\Local\IIPS\w03-reports-inventory\w03-reports-inventory-20261202T204111Z-3d6a2aca\SANITIZED-INVENTORY' \
 *     --expect-json-sha256   50efb5cd0edab942a35eccb672a0274c2bfeb996c09811d6992bb7a967574d49 \
 *     --expect-markdown-sha256 aef7fd70eb71272f2649571f1934f7ea071cc73d074241fefa34e2f32221b755 \
 *     --expect-run-id w03-reports-inventory-20261202T204111Z-3d6a2aca \
 *     --expect-outcome INVENTORY_COLLECTED \
 *     --evidence-eligibility HOST_INVENTORY_SUBJECT_TO_REVIEW \
 *     --output-root <absolute dir outside every git working tree> \
 *     --publish-to docs/evidence/snapshot-to-live/W03-REPORTS-INVENTORY
 *
 * EXIT CODES
 *   0   package sealed (and published when `--publish-to` was given)
 *   2   CONFIGURATION_INVALID — bad arguments, unexpected source, or a digest/identity mismatch
 *   15  OUTPUT_WRITE_FAILURE
 *   70  INTERNAL_ERROR — the leak guard or the self-verification refused
 */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPOSITORY_ROOT = path.resolve(HERE, '..', '..');

/** The only two source basenames this script will ever read. Nothing is enumerated. */
const SUMMARY_JSON_FILE = 'w03-reports-inventory.json';
const SUMMARY_MARKDOWN_FILE = 'w03-reports-inventory.md';
const SANITIZED_DIRECTORY = 'SANITIZED-INVENTORY';
const LOCAL_ONLY_DIRECTORY = 'LOCAL-ONLY-DO-NOT-PUBLISH';
const PUBLICATION_ROOT = path.join('docs', 'evidence', 'snapshot-to-live', 'W03-REPORTS-INVENTORY');
const HOST_ELIGIBILITY = 'HOST_INVENTORY_SUBJECT_TO_REVIEW';

const VALUE_FLAGS = new Set([
  '--source',
  '--expect-json-sha256',
  '--expect-markdown-sha256',
  '--expect-run-id',
  '--expect-outcome',
  '--evidence-eligibility',
  '--output-root',
  '--publish-to',
  '--label',
]);
const FLAGS = new Set(['--validate-only']);

function usage() {
  return [
    'usage: node tools/windows/w03-inventory-publish-host.mjs',
    '  --source <SANITIZED-INVENTORY dir from the host run>',
    '  --expect-json-sha256 <64 hex>  --expect-markdown-sha256 <64 hex>',
    '  --expect-run-id <id>  --expect-outcome <INVENTORY_COLLECTED|...>',
    `  --evidence-eligibility ${HOST_ELIGIBILITY}`,
    '  --output-root <absolute dir outside every git working tree>',
    `  [--publish-to ${PUBLICATION_ROOT.replace(/\\/g, '/')}]`,
    '  [--label <text>] [--validate-only]',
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
  const jsonSha = (values.get('--expect-json-sha256') ?? '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(jsonSha)) return { ok: false, error: '--expect-json-sha256 must be 64 hexadecimal characters' };
  const mdSha = (values.get('--expect-markdown-sha256') ?? '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(mdSha)) return { ok: false, error: '--expect-markdown-sha256 must be 64 hexadecimal characters' };
  const runId = values.get('--expect-run-id');
  if (runId === undefined || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(runId)) {
    return { ok: false, error: '--expect-run-id must be the host run id (letters, digits, dot, dash, underscore)' };
  }
  const outcome = values.get('--expect-outcome');
  if (outcome === undefined || !/^[A-Z_]{4,40}$/.test(outcome)) {
    return { ok: false, error: '--expect-outcome must be an upper-case outcome token from the sanitized summary' };
  }
  const eligibility = values.get('--evidence-eligibility');
  if (eligibility !== HOST_ELIGIBILITY) {
    return {
      ok: false,
      error: `--evidence-eligibility must be exactly ${HOST_ELIGIBILITY}: this publisher seals Windows host runs only. A synthetic capture (NOT_EVIDENCE_SYNTHETIC_CAPTURE) is refused at the source.`,
    };
  }
  const source = values.get('--source');
  if (source === undefined) return { ok: false, error: '--source is required' };
  const outputRoot = values.get('--output-root');
  if (outputRoot === undefined || !path.isAbsolute(outputRoot)) return { ok: false, error: '--output-root must be an absolute path' };
  const publishTo = values.has('--publish-to') ? path.resolve(REPOSITORY_ROOT, values.get('--publish-to')) : null;
  if (publishTo !== null && path.resolve(publishTo) !== path.join(REPOSITORY_ROOT, PUBLICATION_ROOT)) {
    return { ok: false, error: `--publish-to must be ${PUBLICATION_ROOT.replace(/\\/g, '/')} (the only W03 publication root)` };
  }
  return {
    ok: true,
    value: {
      sourceDirectory: path.resolve(source),
      expectJsonSha256: jsonSha,
      expectMarkdownSha256: mdSha,
      expectRunId: runId,
      expectOutcome: outcome,
      outputRoot,
      publishTo,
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

function utcCompact(instant) {
  return instant.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
}

function writeUtf8(file, text) {
  writeFileSync(file, text);
}

/**
 * Seal the package: same schema, same field order, same verification as
 * `tools/windows/w03-inventory-collect.mjs`'s `writeManifest`. Duplicated deliberately — the two
 * tools must remain independent (this one has no replay code path to reach, and that one must not
 * grow a store-package path). A shared module would couple a Windows operator tool to a
 * publication tool for the sake of twelve lines.
 */
function writeManifest(packageDir, executionId, workstream, note) {
  const files = [];
  const walk = (directory) => {
    for (const name of readdirSync(directory)) {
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
  writeUtf8(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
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
    Manifest: 'manifest.json',
    FileCount: files.length,
    Verified: verified,
    Mismatches: mismatches,
    Missing: missing,
    CheckedAtUtc: new Date().toISOString(),
  };
  writeUtf8(path.join(packageDir, 'manifest-verify.json'), `${JSON.stringify(verify, null, 2)}\n`);
  return { verify, manifest };
}

function main() {
  const parsed = parseArguments(process.argv.slice(2));
  if (!parsed.ok) {
    process.stderr.write(`CONFIGURATION_INVALID: ${parsed.error}\n${usage()}\n`);
    return 2;
  }
  const args = parsed.value;

  const outside = ensureOutsideGitWorkTree(args.outputRoot);
  if (outside !== null) {
    process.stderr.write(`CONFIGURATION_INVALID: ${outside}\n`);
    return 2;
  }

  /* ---------------------------------------------------------------- source verification */
  // The two basenames are read directly. The source directory is never listed, so a
  // LOCAL-ONLY-DO-NOT-PUBLISH directory beside them cannot be opened even by accident.
  const sourceJsonPath = path.join(args.sourceDirectory, SUMMARY_JSON_FILE);
  const sourceMarkdownPath = path.join(args.sourceDirectory, SUMMARY_MARKDOWN_FILE);
  for (const [label, file] of [['json', sourceJsonPath], ['markdown', sourceMarkdownPath]]) {
    if (!existsSync(file) || !statSync(file).isFile()) {
      process.stderr.write(`CONFIGURATION_INVALID: the ${label} summary is absent from the supplied source directory (expected ${path.basename(file)}). Nothing was read or sealed.\n`);
      return 2;
    }
  }
  const jsonBytes = readFileSync(sourceJsonPath);
  const markdownBytes = readFileSync(sourceMarkdownPath);
  const jsonSha = sha256(jsonBytes);
  const markdownSha = sha256(markdownBytes);
  const problems = [];
  if (jsonSha !== args.expectJsonSha256) problems.push(`w03-reports-inventory.json is ${jsonSha}, not the supplied ${args.expectJsonSha256}`);
  if (markdownSha !== args.expectMarkdownSha256) problems.push(`w03-reports-inventory.md is ${markdownSha}, not the supplied ${args.expectMarkdownSha256}`);
  if (problems.length > 0) {
    process.stderr.write(`CONFIGURATION_INVALID: the source does not match the operator-supplied digests. Nothing was sealed.\n  ${problems.join('\n  ')}\n`);
    return 2;
  }

  let document;
  try {
    document = JSON.parse(jsonBytes.toString('utf8'));
  } catch (error) {
    process.stderr.write(`CONFIGURATION_INVALID: the sanitized json is not parseable (${error.message}). Nothing was sealed.\n`);
    return 2;
  }

  /* ---------------------------------------------------------------- identity assertions */
  // The digest pins the bytes; these assertions pin what the OPERATOR SAYS those bytes mean, so a
  // mislabelled run cannot be sealed under the right hash. Every value is compared to the document.
  const observedRunId = document.runId;
  const observedOutcome = document.outcome;
  const observedEligibility = document.evidenceEligibility;
  const observedPlatform = document.host?.platform;
  if (observedRunId !== args.expectRunId) problems.push(`runId is ${String(observedRunId)}, not the supplied ${args.expectRunId}`);
  if (observedOutcome !== args.expectOutcome) problems.push(`outcome is ${String(observedOutcome)}, not the supplied ${args.expectOutcome}`);
  if (observedEligibility !== HOST_ELIGIBILITY) {
    problems.push(`the document's evidenceEligibility is ${String(observedEligibility)}; a Windows host run is ${HOST_ELIGIBILITY}. This is the guard against sealing a non-host run as host evidence`);
  }
  if (observedPlatform !== 'win32') problems.push(`host.platform is ${String(observedPlatform)}, not win32`);
  if (document.schema !== 'iips.w03.reports-inventory.summary/v1') problems.push(`unexpected schema ${String(document.schema)}`);
  if (problems.length > 0) {
    process.stderr.write(`CONFIGURATION_INVALID: the document is not the host run the operator described. Nothing was sealed.\n  ${problems.join('\n  ')}\n`);
    return 2;
  }

  const inventory = document.inventory ?? {};
  const reconciliation = document.reconciliation ?? {};
  const host = document.host ?? {};
  const executionId = `W03-HOST-INVENTORY-${args.expectRunId.replace(/^w03-reports-inventory-/, '').toUpperCase()}`;
  const packageDirectory = path.join(args.outputRoot, executionId);

  if (args.validateOnly) {
    process.stdout.write(
      [
        'VALIDATION_ONLY_OK — the source would be accepted. Nothing was written.',
        `  executionId   ${executionId}`,
        `  runId         ${observedRunId}`,
        `  outcome       ${observedOutcome}`,
        `  eligibility   ${observedEligibility} (platform ${String(observedPlatform)})`,
        `  json sha256   ${jsonSha}`,
        `  md   sha256   ${markdownSha}`,
        '',
      ].join('\n'),
    );
    return 0;
  }

  /* ---------------------------------------------------------------- package assembly */
  try {
    mkdirSync(path.join(packageDirectory, SANITIZED_DIRECTORY), { recursive: true });
  } catch (error) {
    process.stderr.write(`OUTPUT_WRITE_FAILURE: ${error.message}\n`);
    return 15;
  }
  cpSync(sourceJsonPath, path.join(packageDirectory, SANITIZED_DIRECTORY, SUMMARY_JSON_FILE));
  cpSync(sourceMarkdownPath, path.join(packageDirectory, SANITIZED_DIRECTORY, SUMMARY_MARKDOWN_FILE));

  const checks = [
    {
      id: 'source-digest-json',
      ok: true,
      detail: 'w03-reports-inventory.json recomputed and equal to the operator-supplied SHA-256',
    },
    {
      id: 'source-digest-markdown',
      ok: true,
      detail: 'w03-reports-inventory.md recomputed and equal to the operator-supplied SHA-256',
    },
    {
      id: 'host-run-identity',
      ok: true,
      detail: `runId, outcome, schema and host.platform=win32 all agree with the operator's declaration`,
    },
    {
      id: 'eligibility-is-host-inventory',
      ok: true,
      detail: `${HOST_ELIGIBILITY}; never graded above "subject to review" by this publisher`,
    },
    {
      id: 'local-only-never-read',
      ok: true,
      detail: 'only the two SANITIZED-INVENTORY basenames were read; LOCAL-ONLY-DO-NOT-PUBLISH was not opened, listed or copied',
    },
    {
      id: 'inventory-counts-recorded',
      ok: true,
      detail: `${String(inventory.rowsTotal)} rows, ${String(inventory.persisted)} persisted, ${String(inventory.unreadable)} unreadable; ${String(inventory.chains)} chains, ${String(inventory.brokenChains)} broken`,
    },
    {
      id: 'reconciliation-recorded-faithfully',
      ok: true,
      detail: `${String(reconciliation.status)}; ${String(reconciliation.capturedRevision)} captured revision; ${String(reconciliation.artifactsReconciledToCapturedRevision)} artifact(s) reconciled`,
    },
  ];

  const result = {
    executionId,
    workstream: 'W03',
    objective:
      'Publish the Windows host Reports inventory of persisted NP-04 artifact metadata, reconciled to the exact capture, as a sealed evidence package distinct from the sealed-API-replay package.',
    result: 'NOT_EVALUATED_BY_PUBLISHER',
    resultNote:
      'This publisher grades nothing. The host collector records what the store contained and what the capture comparison found; whether that is PASS is the owner\'s review act. A sealed package is not an acceptance.',
    startedAtUtc: new Date().toISOString(),
    finishedAtUtc: new Date().toISOString(),
    irrCommit: null,
    irrDirty: null,
    sourceInventory: {
      runId: observedRunId,
      outcome: observedOutcome,
      schema: document.schema,
      jsonSha256: jsonSha,
      markdownSha256: markdownSha,
      bytesJson: jsonBytes.byteLength,
      bytesMarkdown: markdownBytes.byteLength,
    },
    host: {
      platform: observedPlatform,
      irrCommit: host.irrCommit ?? null,
      irrDirty: host.irrDirty ?? null,
      irrTransportProcessCount: host.irrTransportProcessCount ?? null,
    },
    evidenceEligibility: observedEligibility,
    inventory: {
      rowsTotal: inventory.rowsTotal ?? null,
      persisted: inventory.persisted ?? null,
      unreadable: inventory.unreadable ?? null,
      chains: inventory.chains ?? null,
      brokenChains: inventory.brokenChains ?? null,
      distinctOwnerPartitions: inventory.distinctOwnerPartitions ?? null,
      reportTypes: Array.isArray(inventory.reportTypes)
        ? inventory.reportTypes.map((type) => ({
            reportType: type.reportType ?? null,
            reportTypeLabel: type.reportTypeLabel ?? null,
            producerClass: type.producerClass ?? null,
            classification: type.classification ?? null,
            persistedVersions: type.persistedVersions ?? null,
            scopeKinds: type.scopeKinds ?? null,
            portfolioRevisionRecorded: type.portfolioRevisionRecorded ?? null,
            linkage: type.linkage ?? null,
          }))
        : [],
    },
    reconciliation: {
      status: reconciliation.status ?? null,
      captureSource: reconciliation.captureSource ?? null,
      capturedRevision: reconciliation.capturedRevision ?? null,
      capturedProvenanceDigestPresent: reconciliation.capturedProvenanceDigestPresent ?? null,
      artifactsReconciledToCapturedRevision: reconciliation.artifactsReconciledToCapturedRevision ?? null,
      linkage: reconciliation.linkage ?? null,
    },
    checks,
    failedCheckCount: 0,
    caveats: [
      'This package publishes a host run; it does not re-run it. The store was read on the host by tools/windows/collect-reports-inventory.ps1 and the two sanitized files are carried verbatim under their operator-supplied digests.',
      'The LOCAL-ONLY-DO-NOT-PUBLISH directory named in the host run\'s output contract was not read, listed or copied by this publisher.',
      'HOST_INVENTORY_SUBJECT_TO_REVIEW is the highest grade the collector assigns. It is not an acceptance.',
      'Reconciliation states what the artifacts record. It does not show the artifacts were computed from the captured holdings.',
    ],
  };

  writeUtf8(path.join(packageDirectory, 'result.json'), `${JSON.stringify(result, null, 2)}\n`);
  writeUtf8(path.join(packageDirectory, 'checks.json'), `${JSON.stringify(checks, null, 2)}\n`);
  /* ---------------------------------------------------------------- leak guard */
  // Publishing must not carry a local path. The package is built from a fixed vocabulary, so this
  // asserts that claim rather than trusting it: scan every file about to be sealed.
  mkdirSync(path.join(packageDirectory, 'output'), { recursive: true });
  writeUtf8(
    path.join(packageDirectory, 'output', 'publication-steps.json'),
    `${JSON.stringify(
      {
        executionId,
        steps: [
          { step: 'verify-source-digests', outcome: 'VERIFIED' },
          { step: 'assert-host-run-identity', outcome: 'VERIFIED' },
          { step: 'copy-sanitized-inventory', outcome: 'COPIED', files: 2 },
          { step: 'privacy-guard', outcome: 'PASSED' },
          { step: 'seal-package', outcome: 'SEALED' },
        ],
      },
      null,
      2,
    )}\n`,
  );

  const forbidden = [args.sourceDirectory, args.outputRoot];
  const leaks = [];
  const walkFiles = (directory) => {
    for (const name of readdirSync(directory)) {
      const full = path.join(directory, name);
      if (statSync(full).isDirectory()) walkFiles(full);
      else {
        const text = readFileSync(full, 'utf8');
        for (const literal of forbidden) if (literal.length >= 6 && text.includes(literal)) leaks.push(`${path.relative(packageDirectory, full)}:PATH`);
      }
    }
  };
  walkFiles(packageDirectory);
  if (leaks.length > 0) {
    process.stderr.write(`INTERNAL_ERROR: published output would carry a local path (${leaks.join(', ')}). Nothing was sealed.\n`);
    return 70;
  }

  /* ---------------------------------------------------------------- seal */
  const label = args.label === '' ? 'published W03 Reports inventory host-execution evidence' : args.label;
  const { verify } = writeManifest(packageDirectory, executionId, 'W03', label);
  process.stdout.write(`Sealed: ${executionId}; ${verify.Verified}/${verify.FileCount} files verified, Ok=${verify.Ok}.\n`);
  if (!verify.Ok) return 15;

  if (args.publishTo !== null) {
    const target = path.join(args.publishTo, executionId);
    cpSync(packageDirectory, target, { recursive: true });
    const published = writeManifest(target, executionId, 'W03', label);
    process.stdout.write(`Published: ${path.relative(REPOSITORY_ROOT, target)}; ${published.verify.Verified}/${published.verify.FileCount} files verified, Ok=${published.verify.Ok}.\n`);
    if (!published.verify.Ok) return 15;
  }

  process.stdout.write(
    [
      `  runId          ${observedRunId}`,
      `  outcome        ${observedOutcome}`,
      `  eligibility    ${observedEligibility}`,
      `  inventory      ${String(inventory.rowsTotal)} rows (${String(inventory.persisted)} persisted), ${String(inventory.chains)} chains, ${String(inventory.brokenChains)} broken`,
      `  reconciliation ${String(reconciliation.status)}; captured revision ${String(reconciliation.capturedRevision)}; ${String(reconciliation.artifactsReconciledToCapturedRevision)} exact match(es)`,
      '',
    ].join('\n'),
  );
  return 0;
}

process.exitCode = main();
