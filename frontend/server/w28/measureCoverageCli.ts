#!/usr/bin/env tsx
/**
 * W-28 — Measure Mapping Coverage Against Actual Persisted Holdings (CLI).
 *
 * Usage:
 *   npm run w28:measure -- --manifest <path-to-qualification-manifest.json> [--portfolioId <id>] [--ownerOutput <path>] [--publicOutput <path>]
 *
 * Holdings are read via the existing W11-Dep1 capture path (read-only, bounded,
 * consistent). Registry snapshot is the IPD-immutable manifest (SHA-validated).
 * Per-holding results use ONLY persisted exact identity (ISIN+exchange+series).
 *
 * Privacy:
 *   --ownerOutput <absolute path> (required; owner-controlled local storage)
 *     Contains raw ISINs. Stays on the operator's host, never committed/uploaded.
 *   --publicOutput <absolute path> (required; created only if the file does not exist)
 *     Sanitized aggregates only (masked ISINs, counts). Safe to commit.
 *
 * Exit codes:
 *   0  coverage measured (even if 0% — that's data, not failure)
 *   2  configuration invalid (no IPC endpoint / binding not affirmed)
 *   10 IPC connection failure
 *   11 binding/authorization refusal
 *   12 ambiguous/missing portfolio
 *   13 inconsistent read (all attempts inconsistent)
 *   14 protocol/capability unavailable
 *   15 output write failure
 *   70 internal error
 */

import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { captureOwnerBoundPortfolio, buildExactCaptureDocument } from '../user-portfolio/capture/ownerBoundPortfolioCapture';
import { loadRegistrySnapshotFromFile } from './registrySnapshot';
import { measureCoverage, buildHoldingsSnapshotRef } from './coverageMeasurement';
import { buildPublicBlockerSummary, buildPublicCoverageSummary } from './publication';
import type { G2PortfolioView } from '../user-portfolio/userPortfolioContract';

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) { out[key] = next; i++; } else out[key] = true;
    }
  }
  return out;
}

function printHelp(): void {
  console.log(`
W-28 — Measure Mapping Coverage Against Actual Persisted Holdings

Usage:
  npx tsx frontend/server/w28/measureCoverageCli.ts --manifest <path> [options]

Options:
  --manifest <path>      Path to the downloaded qualification-manifest.json
                         (exact artifact 371bf3bd..., SHA 69a918f7...). Required.
  --portfolioId <id>     When multiple portfolios are listed, select this one.
  --ownerOutput <path>   Required absolute path outside the repo; parent must already exist.
  --publicOutput <path>  Required absolute path for the allowlisted candidate. Existing files
                         are never overwritten; manual review is required before publication.
  --help                 Show this help.

Prerequisites (same as W11-Dep1 capture):
  - Windows host with IPD IPC service already running.
  - IIPS_G2_IPC_ENDPOINT and IIPS_G3_IPC_BINDING_PROVISIONED in the server-owned env.
  - The manifest downloaded read-only from GitHub contents API at the exact commit.

Privacy:
  The owner-local output contains raw identifiers and must remain on the operator host.
  Public output is an allowlisted DTO; logs never echo capture messages or output paths.
`);
}

const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

function installedIpdPackageCommit(): string {
  const lockPath = resolve(REPOSITORY_ROOT, 'frontend/package-lock.json');
  const installedPath = resolve(REPOSITORY_ROOT, 'frontend/node_modules/iips-production-market-data/package.json');
  const lock = JSON.parse(readFileSync(lockPath, 'utf8')) as {
    packages?: Record<string, { version?: string; resolved?: string }>;
  };
  const locked = lock.packages?.['node_modules/iips-production-market-data'];
  const installed = JSON.parse(readFileSync(installedPath, 'utf8')) as { version?: string };
  const commit = /#([0-9a-f]{40})$/i.exec(locked?.resolved ?? '')?.[1];
  if (!commit || !locked?.version || locked.version !== installed.version) {
    throw new Error('Installed IPD package pin could not be verified.');
  }
  return commit;
}

function writeNewJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2), { encoding: 'utf8', flag: 'wx' });
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) { printHelp(); process.exit(0); }

  const manifestPath = args.manifest as string | undefined;
  if (typeof manifestPath !== 'string' || !isAbsolute(manifestPath)) {
    console.error('ERROR: an explicit absolute --manifest path is required for the exact immutable artifact.');
    console.error('Run with --help for usage.');
    process.exit(2);
  }

  const ownerArg = args.ownerOutput as string | undefined;
  const publicArg = args.publicOutput as string | undefined;
  if (typeof ownerArg !== 'string' || typeof publicArg !== 'string' || !isAbsolute(ownerArg) || !isAbsolute(publicArg)) {
    console.error('ERROR: explicit absolute --ownerOutput and --publicOutput paths are required.');
    process.exit(2);
  }
  const ownerOutput = resolve(ownerArg);
  const publicOutput = resolve(publicArg);
  const ownerParent = dirname(ownerOutput);
  const ownerParentExists = existsSync(ownerParent);
  const realOwnerParent = ownerParentExists ? realpathSync(ownerParent) : '';
  const realRepositoryRoot = realpathSync(REPOSITORY_ROOT);
  const ownerParentFromRepo = realOwnerParent ? relative(realRepositoryRoot, realOwnerParent) : '';
  const ownerIsInsideRepo = !realOwnerParent || ownerParentFromRepo === '' || (!ownerParentFromRepo.startsWith('..') && !isAbsolute(ownerParentFromRepo));
  if (ownerOutput === publicOutput || ownerIsInsideRepo || existsSync(ownerOutput) || existsSync(publicOutput)) {
    console.error('ERROR: owner output must be outside the repository; paths must differ and neither file may already exist.')
    process.exit(2);
  }
  const operatorPortfolioId = args.portfolioId as string | undefined;
  let installedPackageCommit: string;
  try { installedPackageCommit = installedIpdPackageCommit(); }
  catch { console.error('ERROR: installed IPD package pin could not be verified.'); process.exit(2); }

  // 1. Load and validate registry snapshot
  let registry: ReturnType<typeof loadRegistrySnapshotFromFile>;
  try {
    registry = loadRegistrySnapshotFromFile(manifestPath);
    console.log(`Loaded historical registry snapshot: ${registry.qualifiedCount} qualified mappings; runtime registry equivalence is not established.`);
  } catch {
    console.error('ERROR loading or verifying the supplied historical registry snapshot.');
    process.exit(2);
  }

  // 2. Capture actual persisted holdings (read-only, bounded, consistent)
  console.log('Capturing persisted holdings via IpcUserPortfolioPort (read-only, bounded, consistent)…');
  const captureResult = await captureOwnerBoundPortfolio({
    env: process.env,
    portfolioId: operatorPortfolioId,
    maxAttempts: 3,
  });

  if (captureResult.outcome !== 'CONSISTENT_CAPTURE' || !captureResult.accepted) {
    console.error(`Capture did not produce a consistent owner-bound snapshot (${captureResult.outcome}, exit ${captureResult.exitCode}).`);
    const blocker = buildPublicBlockerSummary({
      generatedAt: new Date().toISOString(),
      registry,
      installedIpdPackageCommit: installedPackageCommit,
      outcome: captureResult.outcome,
      exitCode: captureResult.exitCode,
      attemptCount: captureResult.attempts.length,
      configurationProblemCount: captureResult.configuration.problems.length,
    });
    try {
      writeNewJson(publicOutput, blocker);
      console.error('A sanitized blocker summary was created at the explicitly selected destination.');
    } catch {
      console.error('The blocker summary could not be written; output details were not logged.');
    }
    process.exit(captureResult.exitCode);
  }

  const accepted = captureResult.accepted;
  const holdingsSnapshotRef = buildHoldingsSnapshotRef([accepted.firstView], accepted.completedAtUtc);
  console.log(`Captured one selected portfolio: ${accepted.firstView.holdings.length} positions (${accepted.firstView.holdings.filter((row) => row.active).length} active, ${accepted.firstView.holdings.filter((row) => !row.active).length} inactive); listed portfolios=${accepted.listedPortfolioCount}.`);

  // Capture all portfolios if needed: re-run capture for each listed portfolio when there are multiple.
  // For W-28 the requirement is to measure against ALL actual persisted holdings. If multiple portfolios
  // are listed, the operator must select or we iterate. For now, if listedPortfolioCount > 1 and no
  // portfolioId was supplied, the capture already failed above with AMBIGUOUS_OR_MISSING_PORTFOLIO.
  // If there is exactly one, we have all holdings. If the operator wants all, they can run with each id.
  const portfolioViews: G2PortfolioView[] = [accepted.firstView];
  const totalHoldings = portfolioViews.reduce((s, p) => s + p.holdings.length, 0);

  // 3. Measure coverage
  const allHoldings = portfolioViews.flatMap((pv) => pv.holdings);
  const portfolioMap = new Map(portfolioViews.map((pv) => [pv.portfolioId, pv]));
  const { results, summary, gaps } = measureCoverage(allHoldings, portfolioMap, registry);

  console.log(`Coverage: ${summary.holdingsWithQualifiedMappings}/${summary.totalHoldings} qualified (${summary.coveragePercentage}%), ${summary.holdingsWithProposedOnly} proposed, ${summary.unresolvedHoldings} unresolved`);
  if (gaps.gaps.length > 0) {
    console.log('Gap counts are based on the supplied registry snapshot; causes remain limited by its retained evidence.');
    for (const g of gaps.gaps.slice(0, 5)) console.log(`  ${g.reason}: ${g.count} (${g.percentage}%)`);
  }

  // 4. Write owner-local detailed report (raw ISINs) — never commit
  const exactCaptureDoc = buildExactCaptureDocument(captureResult, {});

  const ownerLocalDoc = {
    schema: 'iips.w28.coverage-detailed-owner-local/v1',
    classification: 'LOCAL-ONLY — CONTAINS RAW ISINs — DO NOT PUBLISH, COMMIT OR UPLOAD',
    at: new Date().toISOString(),
    registrySnapshot: { manifestCommit: registry.manifestCommit, pipelineCommit: registry.pipelineCommit, manifestSha256: registry.manifestSha256, qualifiedCount: registry.qualifiedCount, counts: registry.counts, registryVersion: registry.registryVersion },
    holdingsSnapshotRef: { ...holdingsSnapshotRef, totalHoldings, capturedAt: accepted.completedAtUtc },
    capture: { outcome: captureResult.outcome, captureId: captureResult.captureId, attempts: captureResult.attempts.length, acceptedRevision: accepted.firstView.revision, provenanceDigest: accepted.firstView.provenanceDigest },
    exactCapture: exactCaptureDoc,
    results, // raw ISINs
    summary,
    gaps,
  };
  const ownerLocalBytes = JSON.stringify(ownerLocalDoc, null, 2);
  try {
    writeFileSync(ownerOutput, ownerLocalBytes, { encoding: 'utf8', flag: 'wx' });
    console.log(`Owner-local detailed report created (${Buffer.byteLength(ownerLocalBytes)} bytes); retain on the owner host.`);
  } catch {
    process.exit(15);
  }

  // 5. Write a strict allowlisted public DTO. Exact capture refs and raw details remain local.
  const publicDoc = buildPublicCoverageSummary({
    generatedAt: new Date().toISOString(),
    registry,
    installedIpdPackageCommit: installedPackageCommit,
    captureOutcome: captureResult.outcome,
    captureAttempts: captureResult.attempts.length,
    listedPortfolioCount: captureResult.listedPortfolioCount ?? 0,
    totalHoldings: summary.totalHoldings,
    activeHoldings: summary.activeHoldings,
    inactiveHoldings: summary.inactiveHoldings,
    summary,
    gaps,
    results,
  });
  try {
    writeNewJson(publicOutput, publicDoc);
    console.log('Allowlisted public summary created at the explicitly selected destination.');
  } catch {
    console.error('ERROR writing the public summary; paths and filesystem details were not logged.');
    process.exit(15);
  }

  console.log(`Done. Qualified mapping count: ${summary.holdingsWithQualifiedMappings}/${summary.totalHoldings}.`);
  process.exit(0);
}

main().catch(() => { console.error('Internal error. Sensitive error details and stack traces were suppressed.'); process.exit(70); });
