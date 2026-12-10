#!/usr/bin/env tsx
/**
 * W12 D6 — post-install semantic verification of the governed identity directory.
 *
 *   tsx scripts/verify-w12-d6-install.ts --identity-dir <dir> [--json <path>] [--expect-listing-count 66]
 *
 * WHAT IT IS FOR. D6 installs the accepted W12 Order-12 roster (`PORTFOLIO_SUBSET`, 65 issuers) composed with the
 * separately accepted ASK Automotive BSE listing. `provision-identity --verify-only` re-reads the directory and
 * reports what the loader accepted; this script asserts the *semantics* the installation is supposed to deliver, so
 * an install that published the wrong set cannot pass by being internally consistent:
 *
 *   1. the set loads (fail-closed loader, no issues);
 *   2. 65 issuers / 65 securities / 66 listings / 0 corporate actions;
 *   3. every issuer is `ELIGIBLE` (the accepted status) and the key basis is 64 CIN + 1 equity-ISIN;
 *   4. every listing's series is valid FOR ITS EXCHANGE (no NSE/BSE series confusion);
 *   5. ASK Automotive carries exactly two listings — NSE `EQ` with declared broker `seriesVariants: ["B"]`, and
 *      BSE `544022` group `B` effective 2023-11-15 — and both resolve;
 *   6. resolution is deterministic for the three ASK observations (BSE by scrip, NSE by symbol with the broker
 *      variant, NSE plain EQ).
 *
 * WHAT IT DOES NOT DO. It reads one directory and writes nothing (except the `--json` report, when asked for).
 * It pins no file digest: `provision-identity` composes the roster label, so the published bytes are asserted by the
 * runbook (`tools/windows/w12-d6-install-accepted-roster.ps1`), not here. No network, no clock, no host paths.
 *
 * EXIT CODES. 0 every check passed. 1 at least one check failed. 2 the command line was wrong.
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { mkdirSync } from 'node:fs';

import { isListingSeriesForExchange } from '../src/investment/contracts/ids';
import { resolveIdentity } from '../src/investment/identity/resolver';
import { loadIdentitySourcesFromDir } from '../src/investment/identity/sources';

export const D6_EXPECTED = Object.freeze({
  issuers: 65,
  securities: 65,
  listings: 66,
  corporateActions: 0,
  cinKeyed: 64,
  equityIsinKeyed: 1,
  askIsin: 'INE491J01022',
  askIssuerId: 'IN:CIN:L34300DL1988PLC030342',
  askNseListingId: 'IN:NSE:ASKAUTOLTD:EQ:EQUITY',
  askBseListingId: 'IN:BSE:544022:B:EQUITY',
  askBseEffectiveFrom: '2023-11-15',
});

const AS_OF = '2026-12-07';

interface Check {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

export interface VerificationResult {
  readonly schemaVersion: 'IRR_W12_D6_INSTALL_VERIFICATION_V1';
  readonly identityDir: string;
  readonly result: 'PASS' | 'FAIL';
  readonly checks: readonly Check[];
  readonly counts: { issuers: number; securities: number; listings: number; corporateActions: number };
}

export function verifyInstalledIdentityDir(identityDir: string): VerificationResult {
  const dir = resolve(identityDir);
  const checks: Check[] = [];
  const push = (name: string, ok: boolean, detail: string): void => {
    checks.push({ name, ok, detail });
  };

  const loaded = loadIdentitySourcesFromDir(dir);
  if (!loaded.available) {
    push('loader-accepted', false, `the directory does not load: ${JSON.stringify(loaded.issues)}`);
    return {
      schemaVersion: 'IRR_W12_D6_INSTALL_VERIFICATION_V1',
      identityDir: dir,
      result: 'FAIL',
      checks,
      counts: { issuers: 0, securities: 0, listings: 0, corporateActions: 0 },
    };
  }
  push('loader-accepted', true, 'the governed loader accepted the set with no issues');

  const sources = loaded.sources;
  const issuers = sources.roster.issuers;
  const securities = sources.roster.securities;
  const listings = sources.listingMap.entries;
  const actions = sources.corporateActionTable.actions;
  const counts = {
    issuers: issuers.length,
    securities: securities.length,
    listings: listings.length,
    corporateActions: actions.length,
  };

  push('issuer-count', counts.issuers === D6_EXPECTED.issuers, `${counts.issuers} issuers (expected ${D6_EXPECTED.issuers})`);
  push('security-count', counts.securities === D6_EXPECTED.securities, `${counts.securities} securities (expected ${D6_EXPECTED.securities})`);
  push('listing-count', counts.listings === D6_EXPECTED.listings, `${counts.listings} listings (expected ${D6_EXPECTED.listings}: 65 NSE + ASK BSE)`);
  push('corporate-action-count', counts.corporateActions === D6_EXPECTED.corporateActions, `${counts.corporateActions} corporate actions (expected 0, explicitly empty)`);

  const statuses = [...new Set(issuers.map((issuer) => issuer.status))].sort();
  push('issuer-status-accepted', statuses.length === 1 && statuses[0] === 'ELIGIBLE', `issuer statuses ${JSON.stringify(statuses)}`);

  const basis = new Map<string, number>();
  for (const issuer of issuers) basis.set(issuer.issuerKeyBasis, (basis.get(issuer.issuerKeyBasis) ?? 0) + 1);
  push(
    'issuer-key-basis',
    basis.get('CIN') === D6_EXPECTED.cinKeyed && basis.get('EQUITY_ISIN') === D6_EXPECTED.equityIsinKeyed,
    `${basis.get('CIN') ?? 0} CIN + ${basis.get('EQUITY_ISIN') ?? 0} equity-ISIN (expected ${D6_EXPECTED.cinKeyed} + ${D6_EXPECTED.equityIsinKeyed})`,
  );

  const askIssuer = issuers.find((issuer) => issuer.issuerId === D6_EXPECTED.askIssuerId);
  push('ask-issuer-present', askIssuer !== undefined, `issuer ${D6_EXPECTED.askIssuerId} ${askIssuer === undefined ? 'MISSING' : 'present'}`);

  const askListings = listings.filter((entry) => entry.securityId === `IN:ISIN:${D6_EXPECTED.askIsin}`);
  push('ask-listing-count', askListings.length === 2, `${askListings.length} ASK listings (expected 2: NSE EQ + BSE group B)`);

  const nse = askListings.find((entry) => entry.listingId === D6_EXPECTED.askNseListingId);
  push(
    'ask-nse-variant-declared',
    nse !== undefined && Array.isArray(nse.seriesVariants) && nse.seriesVariants.includes('B') && nse.series === 'EQ',
    nse === undefined ? 'the NSE EQ listing is missing' : `NSE listing series ${nse.series}, seriesVariants ${JSON.stringify(nse.seriesVariants ?? null)}`,
  );

  const bse = askListings.find((entry) => entry.listingId === D6_EXPECTED.askBseListingId);
  push('ask-bse-listing-present', bse !== undefined, `listing ${D6_EXPECTED.askBseListingId} ${bse === undefined ? 'MISSING' : 'present'}`);
  /*
   * The W06 1-of-65 correction. The broker reports ASK under the NSE trading symbol while the D114
   * identity carries BSE, so the BSE listing declares that symbol as an alias. The governed scrip
   * symbol `544022` is BSE's own record and is asserted UNCHANGED immediately below — the declaration
   * adds an accepted spelling, it never rewrites the venue's identifier.
   */
  push(
    'ask-bse-symbol-variant-declared',
    bse !== undefined
      && Array.isArray(bse.symbolVariants)
      && bse.symbolVariants.length === 1
      && bse.symbolVariants[0] === 'ASKAUTOLTD',
    bse === undefined ? 'not assessable: listing absent' : `symbolVariants ${JSON.stringify(bse.symbolVariants ?? null)}`,
  );
  const aliasCount = listings.filter((entry) => entry.symbolVariants !== undefined).length;
  push('symbol-variants-declared-on-one-listing', aliasCount === 1, aliasCount === 1 ? 'exactly one listing declares a symbol variant' : `${aliasCount} listings declare symbolVariants`);

  push(
    'ask-bse-listing-fields',
    bse !== undefined
      && bse.exchange === 'BSE'
      && bse.series === 'B'
      && bse.symbol === '544022'
      && bse.effectiveFrom === D6_EXPECTED.askBseEffectiveFrom
      && bse.issuerId === D6_EXPECTED.askIssuerId,
    bse === undefined
      ? 'not assessable: listing absent'
      : `exchange ${bse.exchange}, series ${bse.series}, symbol ${bse.symbol}, effectiveFrom ${bse.effectiveFrom}, issuerId ${bse.issuerId}`,
  );

  const badSeries = listings.filter((entry) => !isListingSeriesForExchange(entry.exchange, entry.series));
  push('listing-series-valid-per-exchange', badSeries.length === 0, badSeries.length === 0 ? 'every series is valid for its exchange' : `${badSeries.length} invalid: ${badSeries.map((entry) => entry.listingId).join(', ')}`);

  push('no-duplicate-listing-ids', new Set(listings.map((entry) => entry.listingId)).size === listings.length, 'listing ids are unique');

  const context = { sources, asOf: AS_OF };
  const observations = [
    {
      name: 'ask-bse-scrip-resolves',
      expected: D6_EXPECTED.askBseListingId,
      input: { observationId: 'ask-bse', source: 'HOLDING', isin: D6_EXPECTED.askIsin, symbol: '544022', exchange: 'BSE', series: 'B', cin: 'L34300DL1988PLC030342', companyIdHint: null },
    },
    {
      // The exact W06 failure shape: the broker's symbol, on the BSE venue the D114 identity names.
      name: 'ask-bse-broker-symbol-resolves',
      expected: D6_EXPECTED.askBseListingId,
      input: { observationId: 'ask-bse-broker-symbol', source: 'HOLDING', isin: D6_EXPECTED.askIsin, symbol: 'ASKAUTOLTD', exchange: 'BSE', series: 'B', cin: 'L34300DL1988PLC030342', companyIdHint: null },
    },
    {
      name: 'ask-nse-broker-variant-resolves',
      expected: D6_EXPECTED.askNseListingId,
      input: { observationId: 'ask-nse-variant', source: 'HOLDING', isin: D6_EXPECTED.askIsin, symbol: 'ASKAUTOLTD', exchange: 'NSE', series: 'B', cin: 'L34300DL1988PLC030342', companyIdHint: null },
    },
    {
      name: 'ask-nse-eq-resolves',
      expected: D6_EXPECTED.askNseListingId,
      input: { observationId: 'ask-nse-eq', source: 'HOLDING', isin: D6_EXPECTED.askIsin, symbol: 'ASKAUTOLTD', exchange: 'NSE', series: 'EQ', cin: 'L34300DL1988PLC030342', companyIdHint: null },
    },
  ] as const;

  for (const observation of observations) {
    const resolution = resolveIdentity(observation.input as never, context);
    push(
      observation.name,
      resolution.state === 'RESOLVED' && resolution.listingId === observation.expected,
      `state ${resolution.state}, listing ${String(resolution.listingId)}, seriesVariant ${String(resolution.seriesVariantUsed ?? '-')}, symbolVariant ${String(resolution.symbolVariantUsed ?? '-')}`,
    );
  }

  return {
    schemaVersion: 'IRR_W12_D6_INSTALL_VERIFICATION_V1',
    identityDir: dir,
    result: checks.every((check) => check.ok) ? 'PASS' : 'FAIL',
    checks,
    counts,
  };
}

function main(argv: readonly string[]): number {
  let identityDir: string | null = null;
  let jsonPath: string | null = null;
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--identity-dir') {
      identityDir = argv[index + 1] ?? null;
      index += 1;
    } else if (token === '--json') {
      jsonPath = argv[index + 1] ?? null;
      index += 1;
    } else {
      console.error(`unknown argument ${token}`);
      console.error('usage: tsx scripts/verify-w12-d6-install.ts --identity-dir <dir> [--json <path>]');
      return 2;
    }
  }
  if (identityDir === null) {
    console.error('usage: tsx scripts/verify-w12-d6-install.ts --identity-dir <dir> [--json <path>]');
    return 2;
  }

  const result = verifyInstalledIdentityDir(identityDir);
  console.log(`identity dir   ${result.identityDir}`);
  for (const check of result.checks) {
    console.log(`${check.ok ? 'PASS' : 'FAIL'}  ${check.name.padEnd(34)} ${check.detail}`);
  }
  console.log('');
  console.log(`RESULT         ${result.result}`);
  if (jsonPath !== null) {
    const path = resolve(jsonPath);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
    console.log(`report         ${path}`);
  }
  return result.result === 'PASS' ? 0 : 1;
}

if (process.argv[1] !== undefined && /verify-w12-d6-install/.test(process.argv[1])) {
  process.exitCode = main(process.argv.slice(2));
}
