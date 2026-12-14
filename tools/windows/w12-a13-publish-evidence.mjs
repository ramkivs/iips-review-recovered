#!/usr/bin/env node
/**
 * W12 / A13 — assemble, seal and publish the W12 evidence package.
 *
 * WHY THIS EXISTS
 *   A13's requirement (W12-RUNBOOK-STATUS-2026-12-11.md §Item 4) is a sealed, hashed package at a
 *   `W12` path on the evidence branch, a W12 entry in the publication index, and a defined base
 *   reference. Every earlier work item (W02…W17) was published by a direct push to
 *   `evidence/stl-w02-w12-publication`; no publish tool existed in the repository, and the doc-28
 *   seal covered 2 of the 8 required artefacts on a local disk. This script is the missing step.
 *
 * WHAT IT DOES
 *   Reads saved files only. Makes NO market-data request — spend is zero.
 *   Builds the package (docs/ + output/ + checks.json + result.json + execution.json + README.md),
 *   seals it (manifest.json + manifest-verify.json, schema identical to the published packages),
 *   and, when given a checkout of the evidence branch, writes the package under
 *   `docs/evidence/snapshot-to-live/W12/<executionId>/` and appends the W12 entry to
 *   `docs/evidence/snapshot-to-live/publication-index.json`.
 *
 * THE FACE FACTS IT REFUSES TO PUBLISH WITHOUT
 *   A13 publishes a LABELLED PARTIAL. The script reads the accepted report's bytes and refuses
 *   unless all of the following hold: 65 positions, 63 valued, 2 unvalued, identityUnresolved 0,
 *   observedTotalIsPartial true, every valued row GOOD, unvalued rows carry null exposure. It also
 *   refuses a gate output whose capture/valuation instant disagrees with the report, a gate that
 *   is not BLOCKED / DENOMINATOR_INDETERMINATE, a gate that fabricates a ratio, a thetaM that is
 *   not the settled ESTABLISHED 1, a synthetic-vector suite that is not 18/18, and a report that
 *   carries a Dhan provider identifier.
 *
 * WHAT IT DOES NOT DO
 *   - It does not grade. `result.json` is NOT_EVALUATED_BY_PUBLISHER; a sealed package is not an
 *     acceptance. The index entry is attested LABELLED_PARTIAL, never PASS.
 *   - It does not push. Committing and pushing the evidence branch is the operator's act (§5 of
 *     doc 35).
 *   - It does not read, list or copy LOCAL-ONLY-DO-NOT-PUBLISH.
 *
 * USAGE
 *   node tools/windows/w12-a13-publish-evidence.mjs \
 *     --report <w13-report-...json> --gate <w20-gate-replay-...json> \
 *     --confirmation <A12-CONFIRMATION-RECORD.md> --parameters <A12 dir> \
 *     --vector-test-json <vitest json> --out <dir outside every git work tree> \
 *     [--expect-report-sha256 <64 hex>] \
 *     [--evidence-tree <checkout of evidence/stl-w02-w12-publication>] \
 *     [--publish-to docs/evidence/snapshot-to-live/W12] [--source-directory <host dir>] \
 *     [--docs-root <repository root>] [--execution-id <STL-W12-A13-...>]
 *
 * EXIT CODES
 *   0   package sealed (and published when --evidence-tree was given)
 *   2   CONFIGURATION_INVALID — bad arguments or a failed verification; nothing was written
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

const WORKSTREAM = 'W12';
const PUBLICATION_ROOT = path.join('docs', 'evidence', 'snapshot-to-live', 'W12');
const INDEX_RELATIVE_PATH = path.join('docs', 'evidence', 'snapshot-to-live', 'publication-index.json');
const EVIDENCE_BRANCH = 'evidence/stl-w02-w12-publication';
const LOCAL_ONLY_DIRECTORY = 'LOCAL-ONLY-DO-NOT-PUBLISH';

/** The accepted run: run B, round 6 — the 63/65 capture (doc 28/29). */
const ACCEPTED_REPORT_SHA256 = '39ad4390a180ff5dabecd14ff17b414e7171cb08b44bc6a87ee7aba5d1564b4c';
const EXPECTED_VECTOR_TESTS = 18;
const SETTLED_THETA_M = 1;

/** Repository documents carried verbatim into the package (doc 35 §2). */
const REPOSITORY_DOCUMENTS = [
  path.join('docs', 'integration', 'W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md'),
  path.join('docs', 'integration', 'W12-CURRENT-STATE-2026-12-11.md'),
  path.join('docs', 'snapshot-to-live-runbooks', '34-A12-CLOSED-LABELLED-PARTIAL-2026-12-14.md'),
];

const VALUE_FLAGS = new Set([
  '--report',
  '--gate',
  '--confirmation',
  '--parameters',
  '--vector-test-json',
  '--out',
  '--expect-report-sha256',
  '--evidence-tree',
  '--publish-to',
  '--source-directory',
  '--docs-root',
  '--execution-id',
]);
const FLAGS = new Set(['--validate-only']);

function usage() {
  return [
    'usage: node tools/windows/w12-a13-publish-evidence.mjs',
    '  --report <w13-report-5-w20-...json>          the accepted 63/65 report (sha256 ' + ACCEPTED_REPORT_SHA256.slice(0, 8) + '…)',
    '  --gate <w20-gate-replay-...json>             gate output over that report (thetaM 1, BLOCKED)',
    '  --confirmation <A12-CONFIRMATION-RECORD.md>  the A12 confirmation record from the host',
    '  --parameters <dir holding A12-parameters.json/.txt>',
    '  --vector-test-json <vitest json for w12ValuationDesignVectors.test.ts>',
    '  --out <absolute dir outside every git working tree>',
    '  [--expect-report-sha256 <64 hex>]            defaults to the accepted run digest',
    '  [--evidence-tree <checkout of ' + EVIDENCE_BRANCH + '>]',
    `  [--publish-to ${PUBLICATION_ROOT.replace(/\\/g, '/')}]`,
    '  [--source-directory <host source dir recorded in the index>]',
    '  [--docs-root <repository root holding the W12 documents>] [--execution-id <STL-W12-A13-...>]',
    '  [--validate-only]',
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
  for (const required of ['--report', '--gate', '--confirmation', '--parameters', '--vector-test-json', '--out']) {
    if (!values.has(required)) return { ok: false, error: `${required} is required` };
  }
  const expectSha = (values.get('--expect-report-sha256') ?? ACCEPTED_REPORT_SHA256).toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(expectSha)) return { ok: false, error: '--expect-report-sha256 must be 64 hexadecimal characters' };
  const out = values.get('--out');
  if (!path.isAbsolute(out)) return { ok: false, error: '--out must be an absolute path' };
  const publishTo = values.has('--publish-to') ? path.resolve(REPOSITORY_ROOT, values.get('--publish-to')) : null;
  if (publishTo !== null && publishTo !== path.join(REPOSITORY_ROOT, PUBLICATION_ROOT)) {
    return { ok: false, error: `--publish-to must be ${PUBLICATION_ROOT.split(path.sep).join('/')} (the only W12 publication root)` };
  }
  // The publication root as a RELATIVE path, joined to the evidence tree below.
  const publishRelative = publishTo === null ? null : PUBLICATION_ROOT;
  const evidenceTree = values.has('--evidence-tree') ? path.resolve(values.get('--evidence-tree')) : null;
  if ((evidenceTree === null) !== (publishTo === null)) {
    return { ok: false, error: '--evidence-tree and --publish-to must be given together' };
  }
  const executionId = values.get('--execution-id');
  if (executionId !== undefined && !/^STL-W12-A13-\d{8}T\d{6}Z$/.test(executionId)) {
    return { ok: false, error: '--execution-id must match STL-W12-A13-yyyyMMddTHHmmssZ' };
  }
  return {
    ok: true,
    value: {
      report: path.resolve(values.get('--report')),
      gate: path.resolve(values.get('--gate')),
      confirmation: path.resolve(values.get('--confirmation')),
      parameters: path.resolve(values.get('--parameters')),
      vectorTestJson: path.resolve(values.get('--vector-test-json')),
      out: path.resolve(out),
      expectReportSha256: expectSha,
      evidenceTree,
      publishTo,
      publishRelative,
      sourceDirectory: values.get('--source-directory') ?? '',
      docsRoot: path.resolve(values.get('--docs-root') ?? REPOSITORY_ROOT),
      executionId: executionId ?? null,
      validateOnly: values.has('--validate-only'),
    },
  };
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function sha256File(file) {
  return sha256(readFileSync(file));
}

function utcCompact(instant) {
  return instant.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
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

function refuse(message) {
  process.stderr.write(`CONFIGURATION_INVALID: ${message}\n`);
  return 2;
}

/** Gate output arrives wrapped ({ schema, note, thetaMInjected, gate }) or flat. */
function unwrapGate(document) {
  if (document !== null && typeof document === 'object' && document.gate !== null && typeof document.gate === 'object') return document.gate;
  return document;
}

/**
 * The same manifest schema the published W02–W17 packages carry
 * (`executionId`, `workstream`, `createdAtUtc`, `algorithm`, `note`, `fileCount`, `files[]`).
 */
function writeManifest(packageDir, executionId, note) {
  const files = [];
  const walk = (directory) => {
    for (const name of readdirSync(directory).sort()) {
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
    workstream: WORKSTREAM,
    createdAtUtc: new Date().toISOString(),
    algorithm: 'SHA-256',
    note,
    fileCount: files.length,
    files,
  };
  writeFileSync(path.join(packageDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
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
  writeFileSync(path.join(packageDir, 'manifest-verify.json'), `${JSON.stringify(verify, null, 2)}\n`);
  return { verify, manifest };
}

/** Strip operator-local absolute paths from vitest suite names, keeping a repo-relative path. */
function normaliseVectorPaths(text, docsRoot) {
  let out = text.split(docsRoot.replace(/\\/g, '/') + '/').join('').split(docsRoot).join('');
  out = out.replace(/([A-Za-z]:)?(?:\\\\|\/)[^"']*?((?:frontend|tools|scripts|docs)[\\/][^"']+)/g, '$2');
  return out;
}

function readText(file) {
  return readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
}

function main() {
  const parsed = parseArguments(process.argv.slice(2));
  if (!parsed.ok) {
    process.stderr.write(`CONFIGURATION_INVALID: ${parsed.error}\n${usage()}\n`);
    return 2;
  }
  const args = parsed.value;

  const outside = ensureOutsideGitWorkTree(args.out);
  if (outside !== null) return refuse(outside);

  /* ---------------------------------------------------------------- inputs present */
  for (const [label, file] of [
    ['report', args.report],
    ['gate output', args.gate],
    ['confirmation record', args.confirmation],
    ['vector test json', args.vectorTestJson],
  ]) {
    if (!existsSync(file) || !statSync(file).isFile()) return refuse(`the ${label} is absent: ${file}`);
  }
  if (!existsSync(args.parameters) || !statSync(args.parameters).isDirectory()) {
    return refuse(`--parameters is not a directory: ${args.parameters}`);
  }
  const parameterFiles = ['A12-parameters.json', 'A12-parameters.txt'].map((name) => path.join(args.parameters, name));
  for (const file of parameterFiles) {
    if (!existsSync(file) || !statSync(file).isFile()) return refuse(`A12 parameter file is absent: ${path.basename(file)}`);
  }
  const docFiles = REPOSITORY_DOCUMENTS.map((relative) => path.join(args.docsRoot, relative));
  for (const [index, file] of docFiles.entries()) {
    if (!existsSync(file) || !statSync(file).isFile()) return refuse(`repository document is absent: ${REPOSITORY_DOCUMENTS[index]}`);
  }

  /* ---------------------------------------------------------------- report verification */
  const reportBytes = readFileSync(args.report);
  const reportSha = sha256(reportBytes);
  if (reportSha !== args.expectReportSha256) {
    return refuse(`the report is ${reportSha}, not the expected ${args.expectReportSha256}. Nothing was sealed.`);
  }
  let report;
  try {
    report = JSON.parse(reportBytes.toString('utf8'));
  } catch (error) {
    return refuse(`the report is not parseable JSON (${error.message}). Nothing was sealed.`);
  }
  if (report.schema !== 'iips.w13.position-valuation/v1') return refuse(`unexpected report schema ${String(report.schema)}`);
  const totals = report.totals ?? {};
  const positions = Array.isArray(report.positions) ? report.positions : [];
  const valued = positions.filter((row) => row.status === 'VALUED');
  const unvalued = positions.filter((row) => row.status !== 'VALUED');
  const faceFacts = [];
  const requireFact = (condition, message) => {
    if (!condition) faceFacts.push(message);
  };
  requireFact(positions.length === 65, `positions is ${positions.length}, not 65`);
  requireFact(totals.positions === 65 && totals.active === 65 && totals.inactive === 0, 'totals do not declare 65 positions / 65 active / 0 inactive');
  requireFact(valued.length === 63 && totals.valued === 63, `valued is ${valued.length}/${String(totals.valued)}, not 63`);
  requireFact(unvalued.length === 2 && totals.unvaluedActive === 2, `unvalued is ${unvalued.length}/${String(totals.unvaluedActive)}, not 2`);
  requireFact(totals.identityUnresolved === 0, `identityUnresolved is ${String(totals.identityUnresolved)}, not 0`);
  requireFact(totals.observedTotalIsPartial === true, 'observedTotalIsPartial is not true — this package publishes the labelled partial only');
  requireFact(unvalued.every((row) => row.observedMarketValue === null), 'an unvalued row carries a non-null observedMarketValue');
  requireFact(valued.every((row) => row.observation !== null && row.observation.freshnessVerdict === 'GOOD'), 'a valued row is not freshnessVerdict GOOD');
  requireFact(!reportBytes.includes(Buffer.from('dhanSecurityId')), 'the report carries a Dhan provider security identifier');
  if (faceFacts.length > 0) {
    return refuse(`the report is not the accepted 63/65 labelled partial. Nothing was sealed.\n  ${faceFacts.join('\n  ')}`);
  }

  /* ---------------------------------------------------------------- gate verification */
  let gateDocument;
  try {
    gateDocument = JSON.parse(readText(args.gate));
  } catch (error) {
    return refuse(`the gate output is not parseable JSON (${error.message}). Nothing was sealed.`);
  }
  const gate = unwrapGate(gateDocument);
  const gateProblems = [];
  if (gate.schema !== 'iips.w20.monetary-coverage-gate/v1') gateProblems.push(`unexpected gate schema ${String(gate.schema)}`);
  if (JSON.stringify(gate.capture) !== JSON.stringify(report.capture)) {
    gateProblems.push(`the gate capture ${JSON.stringify(gate.capture)} is not the report capture ${JSON.stringify(report.capture)} — this gate output is not from the accepted run`);
  }
  if (gate.valuationInstant !== report.evaluatedAt) {
    gateProblems.push(`the gate valuationInstant ${String(gate.valuationInstant)} is not the report evaluatedAt ${String(report.evaluatedAt)}`);
  }
  if (gate.result !== 'BLOCKED') gateProblems.push(`gate result is ${String(gate.result)}, not BLOCKED`);
  if (!Array.isArray(gate.reasonCodes) || !gate.reasonCodes.includes('DENOMINATOR_INDETERMINATE')) {
    gateProblems.push(`gate reasonCodes ${JSON.stringify(gate.reasonCodes)} do not include DENOMINATOR_INDETERMINATE`);
  }
  if (gate.population === null || typeof gate.population !== 'object' || gate.population.eligible !== 65 || gate.population.valued !== 63 || gate.population.unknownExposure !== 2) {
    gateProblems.push(`gate population ${JSON.stringify(gate.population)} is not eligible 65 / valued 63 / unknownExposure 2`);
  }
  const aggregates = gate.aggregates ?? {};
  if (aggregates.coverageRatioUnrounded !== null || aggregates.coverageRatioPresentationPct !== null) {
    gateProblems.push('the gate fabricates a coverage ratio for a partial measurement; it must be null');
  }
  if (gate.thetaM === null || typeof gate.thetaM !== 'object' || gate.thetaM.status !== 'ESTABLISHED' || gate.thetaM.value !== SETTLED_THETA_M) {
    gateProblems.push(`gate thetaM is ${JSON.stringify(gate.thetaM)}; θM = ${SETTLED_THETA_M} is settled — replay with --thetaM ${SETTLED_THETA_M}`);
  }
  if (gateProblems.length > 0) {
    return refuse(`the gate output is not the accepted run's gate evaluation. Nothing was sealed.\n  ${gateProblems.join('\n  ')}`);
  }

  /* ---------------------------------------------------------------- vector evidence */
  let vectorDocument;
  try {
    vectorDocument = JSON.parse(readText(args.vectorTestJson));
  } catch (error) {
    return refuse(`the vector test json is not parseable (${error.message}). Nothing was sealed.`);
  }
  const vectorProblems = [];
  if (vectorDocument.success !== true) vectorProblems.push('the vector suite did not succeed');
  if (vectorDocument.numTotalTests !== EXPECTED_VECTOR_TESTS || vectorDocument.numPassedTests !== EXPECTED_VECTOR_TESTS || vectorDocument.numFailedTests !== 0) {
    vectorProblems.push(`vector counts total=${String(vectorDocument.numTotalTests)} passed=${String(vectorDocument.numPassedTests)} failed=${String(vectorDocument.numFailedTests)}, expected ${EXPECTED_VECTOR_TESTS}/${EXPECTED_VECTOR_TESTS}/0`);
  }
  if (!Array.isArray(vectorDocument.testResults) || vectorDocument.testResults.length !== 1 || !String(vectorDocument.testResults[0].name ?? '').replace(/\\/g, '/').endsWith('w12ValuationDesignVectors.test.ts')) {
    vectorProblems.push('the vector test json is not the w12ValuationDesignVectors.test.ts suite');
  }
  if (vectorProblems.length > 0) {
    return refuse(`the synthetic-vector test evidence is not acceptable. Nothing was sealed.\n  ${vectorProblems.join('\n  ')}`);
  }

  /* ---------------------------------------------------------------- confirmation record */
  const confirmationText = readText(args.confirmation);
  const confirmationProblems = [];
  if (!/A12/i.test(confirmationText)) confirmationProblems.push('the confirmation record does not name A12');
  if (!/63/.test(confirmationText)) confirmationProblems.push('the confirmation record does not cite the 63/65 measurement');
  if (confirmationProblems.length > 0) {
    return refuse(`the confirmation record does not look like the A12 record for this run. Nothing was sealed.\n  ${confirmationProblems.join('\n  ')}`);
  }

  /* ---------------------------------------------------------------- publication target */
  if (args.evidenceTree !== null) {
    if (!existsSync(args.evidenceTree) || !statSync(args.evidenceTree).isDirectory()) {
      return refuse(`--evidence-tree is not a directory: ${args.evidenceTree}`);
    }
    const indexFile = path.join(args.evidenceTree, INDEX_RELATIVE_PATH);
    if (!existsSync(indexFile)) return refuse(`the publication index is absent in the evidence tree: ${INDEX_RELATIVE_PATH}`);
    let index;
    try {
      index = JSON.parse(readText(indexFile));
    } catch (error) {
      return refuse(`the publication index is not parseable (${error.message})`);
    }
    if (!Array.isArray(index.workItems)) return refuse('the publication index has no workItems array');
    if (index.workItems.some((item) => item.workItem === WORKSTREAM)) {
      return refuse('W12 is already in the publication index — refusing to publish a second W12 entry');
    }
  }

  const stamp = utcCompact(new Date());
  const executionId = args.executionId ?? `STL-W12-A13-${stamp}`;
  const packageDir = path.join(args.out, executionId);

  const gateCheck = gate.thetaM.status === 'ESTABLISHED' ? `ESTABLISHED ${String(gate.thetaM.value)}` : gate.thetaM.status;
  const checks = [
    { id: 'report-digest', ok: true, detail: `report sha256 equals the operator-supplied digest (${reportSha.slice(0, 16)}…)` },
    { id: 'face-facts-labelled-partial', ok: true, detail: '65 positions, 63 valued (all GOOD), 2 unvalued carrying null exposure, identityUnresolved 0, observedTotalIsPartial true' },
    { id: 'no-dhan-provider-identifier', ok: true, detail: 'the provider security-id field appears 0 times in the report bytes' },
    { id: 'gate-is-accepted-run', ok: true, detail: `gate capture and valuationInstant equal the report's; result BLOCKED; reasonCodes include DENOMINATOR_INDETERMINATE; thetaM ${gateCheck}` },
    { id: 'gate-fabricates-no-ratio', ok: true, detail: 'coverageRatioUnrounded and coverageRatioPresentationPct are null — a partial measurement yields no ratio' },
    { id: 'synthetic-vectors', ok: true, detail: `w12ValuationDesignVectors.test.ts ${vectorDocument.numPassedTests}/${vectorDocument.numTotalTests} passed, 0 failed` },
    { id: 'vector-test-path-normalised', ok: true, detail: 'absolute suite path normalised to repository-relative; the suite name, counts and statuses are untouched' },
    { id: 'confirmation-record-present', ok: true, detail: 'A12 confirmation record carried verbatim; names A12 and cites 63 of 65' },
    { id: 'local-only-never-read', ok: true, detail: `${LOCAL_ONLY_DIRECTORY} was not read, listed or copied` },
  ];

  if (args.validateOnly) {
    process.stdout.write(
      [
        'VALIDATION_ONLY_OK — the inputs would be accepted. Nothing was written.',
        `  executionId ${executionId}`,
        `  report sha  ${reportSha}`,
        `  gate        ${gate.result} [${gate.reasonCodes.join(', ')}] thetaM ${gateCheck}`,
        `  vectors     ${vectorDocument.numPassedTests}/${vectorDocument.numTotalTests}`,
        '',
      ].join('\n'),
    );
    return 0;
  }

  /* ---------------------------------------------------------------- assemble package */
  try {
    mkdirSync(path.join(packageDir, 'docs'), { recursive: true });
    mkdirSync(path.join(packageDir, 'output'), { recursive: true });
  } catch (error) {
    process.stderr.write(`OUTPUT_WRITE_FAILURE: ${error.message}\n`);
    return 15;
  }

  for (const [index, source] of docFiles.entries()) {
    cpSync(source, path.join(packageDir, 'docs', path.basename(REPOSITORY_DOCUMENTS[index])));
  }
  const outputFiles = [
    [args.report, path.basename(args.report)],
    [args.gate, path.basename(args.gate)],
    [args.confirmation, 'A12-CONFIRMATION-RECORD.md'],
    [args.vectorTestJson, 'w12-synthetic-vectors-vitest.json'],
    [parameterFiles[0], 'A12-parameters.json'],
    [parameterFiles[1], 'A12-parameters.txt'],
  ];
  const outputNames = new Set();
  for (const [source, name] of outputFiles) {
    if (outputNames.has(name)) return refuse(`two package outputs share the name ${name}`);
    outputNames.add(name);
    if (name === 'w12-synthetic-vectors-vitest.json') {
      // Normalise any absolute path out of the suite name, so the package carries no
      // operator-local path. Recorded as a check; the counts and statuses are untouched.
      const normalised = normaliseVectorPaths(readText(source), args.docsRoot);
      writeFileSync(path.join(packageDir, 'output', name), normalised);
    } else {
      cpSync(source, path.join(packageDir, 'output', name));
    }
  }

  const startedAtUtc = new Date().toISOString();
  const result = {
    executionId,
    workstream: WORKSTREAM,
    objective: 'Publish the W12 evidence package (A13): the accepted 63/65 valuation run with its gate output, the A12 confirmation record, the methodology and current-state records and the synthetic-vector test evidence, sealed and hashed.',
    result: 'NOT_EVALUATED_BY_PUBLISHER',
    resultNote: 'This publisher grades nothing. A sealed package is not an acceptance, and publication does not itself constitute formal work-item acceptance.',
    faceFacts: {
      disposition: 'LABELLED_PARTIAL',
      acceptedRun: 'run B, round 6',
      positions: 65,
      valued: 63,
      unvalued: 2,
      identityUnresolved: 0,
      observedTotalIsPartial: true,
      observedMarketValueTotal: totals.observedMarketValueTotal ?? null,
      storedActiveMarketValue: totals.storedActiveMarketValue ?? null,
      d1Monetary: 'NOT_MET',
      thetaM: { status: 'ESTABLISHED', value: SETTLED_THETA_M },
      w20Gate: { result: gate.result, reasonCodes: gate.reasonCodes },
    },
    startedAtUtc,
    finishedAtUtc: new Date().toISOString(),
    report: {
      file: path.basename(args.report),
      sha256: reportSha,
      capture: report.capture,
      evaluatedAt: report.evaluatedAt,
    },
    syntheticVectors: {
      suite: 'w12ValuationDesignVectors.test.ts',
      total: vectorDocument.numTotalTests,
      passed: vectorDocument.numPassedTests,
      failed: vectorDocument.numFailedTests,
    },
    checks,
    failedCheckCount: 0,
    caveats: [
      'A13 publishes a labelled partial: 63 of 65 eligible positions valued. D1 monetary is NOT MET and W20 remains BLOCKED / DENOMINATOR_INDETERMINATE.',
      'The gate output is a replay over the accepted report (spends nothing); it is not a new measurement.',
      'The A12 confirmation record and A12 parameters are host files carried verbatim.',
      'Earlier December evidence is cited by reference in README.md, not copied into this package.',
    ],
  };
  writeFileSync(path.join(packageDir, 'result.json'), `${JSON.stringify(result, null, 2)}\n`);
  writeFileSync(path.join(packageDir, 'checks.json'), `${JSON.stringify(checks, null, 2)}\n`);
  writeFileSync(
    path.join(packageDir, 'execution.json'),
    `${JSON.stringify(
      {
        executionId,
        seq: 'A13',
        workstream: WORKSTREAM,
        objective: result.objective,
        startedAtUtc,
        irrCommit: null,
        irrDirty: null,
      },
      null,
      2,
    )}\n`,
  );

  const readme = [
    `# W12 evidence package — A13 (${executionId})`,
    '',
    '## Face facts — a labelled partial',
    '',
    '> **63 of 65 eligible positions valued on one captured revision** (`DHAN_PORTFOLIO`, revision 5).',
    '> `identityUnresolved` = 0. `observedTotalIsPartial` = true. **D1 monetary is NOT MET.**',
    '> **W20 remains `BLOCKED / DENOMINATOR_INDETERMINATE`.** θM = 1 (settled 2026-12-13).',
    '',
    'The two unvalued rows remain in the population with a null exposure. No coverage percentage or',
    'ratio is asserted: the W20 gate admits no partial ratio.',
    '',
    '## What this package contains',
    '',
    '- `docs/W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08.md` — the D1/D2/D3 methodology decision record',
    '- `docs/W12-CURRENT-STATE-2026-12-11.md` — the current-state record',
    '- `docs/34-A12-CLOSED-LABELLED-PARTIAL-2026-12-14.md` — the A12 close record',
    `- \`output/${path.basename(args.report)}\` — the accepted valuation report (sha256 \`${reportSha}\`)`,
    `- \`output/${path.basename(args.gate)}\` — gate replay over that report (BLOCKED / DENOMINATOR_INDETERMINATE, θM 1)`,
    '- `output/A12-CONFIRMATION-RECORD.md` — the A12 confirmation record',
    '- `output/A12-parameters.json` / `.txt` — the derived A12 parameters',
    '- `output/w12-synthetic-vectors-vitest.json` — synthetic-vector test evidence (18/18)',
    '- `checks.json`, `result.json`, `execution.json`, `manifest.json`, `manifest-verify.json`',
    '',
    '## What this package does NOT claim',
    '',
    '- That D1\'s monetary clause is satisfied — it is NOT MET on this run.',
    '- That W20 passed — it is BLOCKED / DENOMINATOR_INDETERMINATE.',
    '- That the two unvalued rows are explained here — see the W20 attribution records (docs 27, 32) cited below.',
    '- Any coverage ratio or percentage.',
    '',
    '## Earlier December evidence — cited by reference',
    '',
    'The package scope is the accepted run only. Earlier December records are cited, not copied:',
    '',
    '- `docs/integration/W12-RUNBOOK-STATUS-2026-12-11.md` §Item 4 — the A13 requirement',
    '- `docs/snapshot-to-live-runbooks/27-W20-FINAL-RECORD-2026-12-14.md` — W20 final record (63 of 65, two named rows)',
    '- `docs/snapshot-to-live-runbooks/32-W20-CLOSING-ATTRIBUTION-2026-12-14.md` — the eleven-link attribution chain',
    '- `docs/snapshot-to-live-runbooks/33-A12-FINAL-STATE-2026-12-14.md` — A12 final state before the labelled-partial close',
    '- `docs/snapshot-to-live-runbooks/35-A13-PUBLISH-PACKAGE-2026-12-14.md` — this package\'s scope and publication steps',
    '',
    '## Verify it',
    '',
    'Recompute every digest in `manifest.json` (`manifest-verify.json` records the publisher\'s own check):',
    'each listed file must be present and its SHA-256 equal to the manifest entry.',
    '',
  ].join('\n');
  writeFileSync(path.join(packageDir, 'README.md'), readme);

  /* ---------------------------------------------------------------- leak guard */
  // Forbidden literals are this run's TRANSIENT local paths: the temp output dir and the evidence
  // checkout. Both the DECLARED evidence root (--source-directory, e.g. G:\\IIPS-Evidence) and the
  // repository root are deliberately allowed, because the earlier
  // published packages carry exactly those locations (W13's published execution.json records
  // irrRoot C:\\tmp\\iips-review-recovered; packages cite G:\\IIPS-Evidence paths), and the carried
  // A12 records cite them by design. DHAN_IDENTIFIER is the provider security-id FIELD NAME in
  // package text (not the host source directory name, which contains the provider's name).
  const forbidden = [args.out, args.evidenceTree ?? ''].filter((literal) => literal.length >= 6);
  const leaks = [];
  const walkFiles = (directory) => {
    for (const name of readdirSync(directory)) {
      const full = path.join(directory, name);
      if (statSync(full).isDirectory()) walkFiles(full);
      else {
        const text = readFileSync(full, 'utf8');
        for (const literal of forbidden) if (text.includes(literal)) leaks.push(`${path.relative(packageDir, full)}:PATH`);
        if (text.includes('dhanSecurityId')) leaks.push(`${path.relative(packageDir, full)}:DHAN_IDENTIFIER`);
      }
    }
  };
  walkFiles(packageDir);
  if (leaks.length > 0) {
    process.stderr.write(`INTERNAL_ERROR: published output would carry a local path or a Dhan identifier (${leaks.join(', ')}). Nothing was sealed.\n`);
    return 70;
  }

  /* ---------------------------------------------------------------- seal */
  const note = 'published W12 A13 evidence package — labelled partial, 63 of 65';
  const { verify } = writeManifest(packageDir, executionId, note);
  process.stdout.write(`Sealed: ${executionId}; ${verify.Verified}/${verify.FileCount} files verified, Ok=${verify.Ok}.\n`);
  if (!verify.Ok) return 15;

  /* ---------------------------------------------------------------- publish */
  if (args.evidenceTree !== null) {
    const targetRoot = path.join(args.evidenceTree, args.publishRelative);
    const target = path.join(targetRoot, executionId);
    if (existsSync(target)) return refuse(`the W12 package directory already exists in the evidence tree: ${executionId}`);
    try {
      cpSync(packageDir, target, { recursive: true });
    } catch (error) {
      process.stderr.write(`OUTPUT_WRITE_FAILURE: ${error.message}\n`);
      return 15;
    }
    const published = writeManifest(target, executionId, note);
    if (!published.verify.Ok) return 15;

    const indexPath = path.join(args.evidenceTree, INDEX_RELATIVE_PATH);
    const index = JSON.parse(readText(indexPath));
    // Every file in the published package is indexed, including the manifest pair, matching the
    // earlier published entries (W02's index lists manifest.json and manifest-verify.json).
    const indexedFiles = [
      ...published.manifest.files.map((file) => ({ path: file.path, bytes: file.bytes, sha256: file.sha256 })),
      { path: 'manifest-verify.json', bytes: statSync(path.join(target, 'manifest-verify.json')).size, sha256: sha256File(path.join(target, 'manifest-verify.json')) },
      { path: 'manifest.json', bytes: statSync(path.join(target, 'manifest.json')).size, sha256: sha256File(path.join(target, 'manifest.json')) },
    ];
    const entryFiles = indexedFiles
      .map((file) => ({
        path: `${executionId}\\${file.path.split('/').join('\\')}`,
        length: file.bytes,
        sha256: file.sha256.toUpperCase(),
      }))
      .sort((a, b) => a.path.localeCompare(b.path));
    index.workItems.push({
      workItem: WORKSTREAM,
      statusAttested: 'LABELLED_PARTIAL',
      sourceDirectory: args.sourceDirectory,
      publishedDirectory: PUBLICATION_ROOT.split(path.sep).join('\\'),
      fileCount: entryFiles.length,
      excludedDirectoryNames: [LOCAL_ONLY_DIRECTORY],
      files: entryFiles,
    });
    index.updatedAtUtc = new Date().toISOString();
    index.note =
      'Evidence copied without editing. Directories named LOCAL-ONLY-DO-NOT-PUBLISH are deliberately excluded. PASS is an explicit operator attestation; publication does not itself constitute formal work-item acceptance. W12 is attested LABELLED_PARTIAL: 63 of 65 eligible positions valued, D1 monetary NOT MET, W20 BLOCKED / DENOMINATOR_INDETERMINATE.';
    writeFileSync(indexPath, JSON.stringify(index, null, 2).replace(/\n/g, '\r\n'));
    process.stdout.write(`Published: ${path.relative(args.evidenceTree, target)}; index entry W12 appended (${entryFiles.length} files, LABELLED_PARTIAL).\n`);
  }

  return 0;
}

process.exitCode = main();
