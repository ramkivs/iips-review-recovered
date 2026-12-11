#!/usr/bin/env tsx
/**
 * W06 identity-data root diagnosis (READ-ONLY).
 *
 *   tsx tools/windows/snapshot-to-live/w06-identity-root-diagnose.ts [--data-root <dir>]
 *
 * WHY THIS EXISTS. The 2026-12-09 and 2026-12-10 W06 runs served a 3-issuer / 3-security / 5-listing
 * roster whose `rosterLabel` was "Merged from 3 operator-supplied identity source set(s): REL-1-INFOSYS,
 * WI7-CONSUMER-MARICO, WI8-INDUSTRIALS-KEC" - the three single-issuer evidence fixtures that were
 * previously provisioned under `C:\iips-data`. The verified W12 D6 dataset (65/65/66) was installed to
 * `C:\iips-data\investment\identity`, but the managed startup sets `IIPS_DATA_DIR=H:\IIPS\runtime\iips-data`,
 * so the API resolved `H:\IIPS\runtime\iips-data\investment\identity` instead.
 *
 * `resolveIdentityDir` precedence: `dataRoot ?? process.env.IIPS_DATA_DIR ?? <cwd>/.iips-data`.
 * The coverage route calls `createCoverageProviders()` with NO options, so `dataRoot` is undefined and
 * `IIPS_DATA_DIR` decides. Nothing in the runtime path reads `C:\iips-data` unless an operator publishes
 * there knowingly.
 *
 * WHAT IT DOES. Resolves the identity directory EXACTLY as the runtime does, loads the three files through
 * the SAME validator the route uses, and prints the canonical `rosterVersion` plus the record counts. That
 * digest is directly comparable to the `identitySources.rosterVersion` in any W06 package's
 * `output/identities-route-response.json`, so "which set is this" becomes a fact rather than an inference.
 *
 * WHAT IT NEVER DOES. It writes nothing, changes nothing, reads no owner-bound capture, starts no service,
 * and touches no environment variable beyond reading them. Pointing it at any directory is read-only.
 *
 * EXIT CODES. 0 every candidate loads and was reported. 1 no candidate could be loaded (the diagnosis
 * itself could not be formed). 2 the command line was wrong.
 */
import { existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  IDENTITY_DIR_SUBDIR,
  IDENTITY_FILE_NAMES,
  loadIdentitySourcesFromDir,
  resolveIdentityDir,
} from '../../../iips-platform/src/investment/identity/sources';

interface Candidate {
  readonly label: string;
  readonly dir: string;
}

function readArg(argv: readonly string[], name: string): string | undefined {
  const index = argv.indexOf(name);
  if (index === -1) return undefined;
  const value = argv[index + 1];
  return value === undefined || value.startsWith('--') ? undefined : value;
}

function existsDir(path: string): boolean {
  try {
    return existsSync(path) && statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * The D6 install target recorded by `tools/windows/w12-d6-install-accepted-roster.ps1` is
 * `-DataRoot 'C:\iips-data'` (its default), so the accepted set lands in
 * `C:\iips-data\investment\identity` unless the operator overrode `-DataRoot`.
 */
const D6_DEFAULT_DATA_ROOT = 'C:\\iips-data';
/** What the managed startup currently exports; the runtime follows this. */
const MANAGED_DATA_ROOT = 'H:\\IIPS\\runtime\\iips-data';

function candidates(argv: readonly string[]): readonly Candidate[] {
  const list: Candidate[] = [];
  const supplied = readArg(argv, '--data-root');
  if (supplied !== undefined) {
    list.push({ label: 'supplied --data-root', dir: resolveIdentityDir(resolve(supplied)) });
    return list;
  }
  const envRoot = process.env.IIPS_DATA_DIR;
  list.push({
    label: envRoot === undefined || envRoot.trim() === ''
      ? 'runtime default (IIPS_DATA_DIR unset -> <cwd>/.iips-data)'
      : 'runtime (IIPS_DATA_DIR) - THIS is what the API serves',
    dir: resolveIdentityDir(),
  });
  list.push({ label: 'W12 D6 install default (-DataRoot default)', dir: join(D6_DEFAULT_DATA_ROOT, 'investment', IDENTITY_DIR_SUBDIR) });
  list.push({ label: 'managed startup IIPS_DATA_DIR value', dir: join(MANAGED_DATA_ROOT, 'investment', IDENTITY_DIR_SUBDIR) });
  return list;
}

function describe(candidate: Candidate): Record<string, unknown> {
  const present = existsDir(candidate.dir);
  const files: Record<string, boolean> = {};
  for (const name of Object.values(IDENTITY_FILE_NAMES)) {
    files[name] = existsSync(join(candidate.dir, name));
  }
  const result: Record<string, unknown> = {
    label: candidate.label,
    identityDir: candidate.dir,
    directoryPresent: present,
    files,
  };
  if (!present) {
    result.verdict = 'ABSENT';
    return result;
  }
  const load = loadIdentitySourcesFromDir(candidate.dir);
  if (!load.available) {
    result.verdict = 'UNAVAILABLE';
    result.issues = (load.issues ?? []).map((issue) => `${issue.file}:${issue.code}:${issue.subject}`);
    return result;
  }
  const versions = load.sources.versions;
  result.verdict = 'LOADED';
  result.rosterVersion = versions.rosterVersion;
  /*
   * listingMapVersion is reported alongside rosterVersion because it is the ONLY version that moves
   * when a listing-map-only correction is installed (the ASKAUTOLTD symbolVariants declaration is
   * exactly that: rosterVersion is digestOf(roster) and does not change). Without it two roots can
   * print identical rosterVersion, identical counts and different listing maps, which is
   * indistinguishable from the outside - and cost a W06 run to diagnose once already.
   */
  result.listingMapVersion = versions.listingMapVersion;
  result.corporateActionTableVersion = versions.corporateActionTableVersion;
  result.rosterLabel = load.sources.roster.rosterLabel;
  result.rosterDataClass = load.sources.rosterDataClass;
  result.issuerCount = load.sources.roster.issuers.length;
  result.securityCount = load.sources.roster.securities.length;
  result.listingCount = load.sources.listingMap.entries.length;
  result.corporateActionCount = load.sources.corporateActionTable.actions.length;
  /*
   * The declared symbol variants, so a diagnosis can answer "does THIS root carry the
   * ASKAUTOLTD alias?" directly instead of inferring it from a version string. Read-only
   * projection of the loaded listing map; nothing is re-derived or defaulted.
   */
  result.symbolVariants = load.sources.listingMap.entries
    .filter((entry) => entry.symbolVariants !== undefined)
    .map((entry) => ({ listingId: entry.listingId, symbol: entry.symbol, series: entry.series, symbolVariants: entry.symbolVariants }));
  return result;
}

function main(argv: readonly string[]): number {
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(
      'usage: tsx tools/windows/snapshot-to-live/w06-identity-root-diagnose.ts [--data-root <dir>]\n',
    );
    return 0;
  }

  const rows = candidates(argv).map(describe);
  process.stdout.write(
    JSON.stringify(
      {
        schema: 'iips.w06.identity-root-diagnosis/v1',
        generatedAt: new Date().toISOString(),
        /** Read from the live process; the diagnosis does not set or clear it. */
        processIdentityDataDir: process.env.IIPS_DATA_DIR ?? null,
        note:
          'READ-ONLY. rosterVersion is the canonical content digest (sha256: + sha256 of key-sorted JSON), ' +
          'the same value the coverage route reports as identitySources.rosterVersion. It is NOT a raw file ' +
          'SHA-256 and must not be compared with the w12-d6-diagnose-evidence.ps1 file pins.',
        candidates: rows,
      },
      null,
      1,
    ) + '\n',
  );

  const anyLoaded = rows.some((row) => row.verdict === 'LOADED');
  return anyLoaded ? 0 : 1;
}

process.exitCode = main(process.argv.slice(2));
