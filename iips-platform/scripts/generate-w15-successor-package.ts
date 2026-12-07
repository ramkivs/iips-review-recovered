/**
 * W15 successor 65-holding identity package (successor to
 * `evidence/w15-candidate-o1-roster-impact-2026-11-27/`, which stays frozen and byte-identical).
 *
 * WHY THIS EXISTS. The revision-4/5 runtime roster that produced the frozen package is a host
 * artifact (`H:\IIPS\runtime\iips-data\investment\identity`, 2388 issuers) and is not in this
 * repository, so the package cannot be re-resolved from the original sources here. What the frozen
 * package does carry, for all 64 rows that resolved, is the identity the runtime roster produced:
 * `issuerId`, `securityId` and `listingId`. This generator rebuilds a minimal identity source set
 * from exactly those recorded identities — nothing is invented, and every rebuilt record names its
 * provenance in `sourceRef` — and then adds the ASK Automotive listings.
 *
 * ASK. The frozen package recorded ASK as `AMBIGUOUS_LISTING` (broker series `B`, no listing). The
 * owner has confirmed ASK is BSE-held, with scrip `544022` in group `B`; the NSE listing is retained
 * independently. Both listings are emitted here, and the venue-selection rule added to the resolver
 * (`resolver.ts`, "VENUE FIRST") is what lets a `B` observation select the BSE listing.
 *
 * USAGE
 *   npx tsx scripts/generate-w15-successor-package.ts [--out <dir>] [--as-of <YYYY-MM-DD>]
 *
 * The script NEVER writes into the frozen directory. It refuses to run if the output directory
 * already holds a package, so a re-run is explicit.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { resolveIdentity, type ResolveContext } from '../src/investment/identity/resolver';
import { loadIdentitySources, type IdentitySourceTexts } from '../src/investment/identity/sources';
import type { IdentityInput, ListingMapEntry } from '../src/investment/identity/types';

const REPO_ROOT = resolve(__dirname, '..', '..');
const FROZEN_DIR = join(REPO_ROOT, 'evidence', 'w15-candidate-o1-roster-impact-2026-11-27');
const DEFAULT_OUT = join(REPO_ROOT, 'evidence', 'w15-candidate-o1-roster-impact-2026-12-07');
const SCHEMA = 'IIPS_INVESTMENT_IDENTITY_V1';

/** ASK Automotive — owner-confirmed BSE holding; the NSE listing is retained independently. */
const ASK = {
  isin: 'INE491J01022',
  /** ASK is CIN-keyed in the runtime identity records; it is not an equity-ISIN-keyed issuer. */
  cin: 'L34300DL1988PLC030342',
  issuerId: 'IN:CIN:L34300DL1988PLC030342',
  nseSymbol: 'ASKAUTOLTD',
  bseSymbol: 'ASKAUTOLTD',
  bseScripCode: '544022',
  nseListingId: 'IN:NSE:ASKAUTOLTD:EQ:EQUITY',
  bseListingId: 'IN:BSE:544022:B:EQUITY',
  bseSeries: 'B',
  /** Owner-supplied BSE listing effective date. Nothing else in the repository dates this listing. */
  bseEffectiveFrom: '2023-11-15',
} as const;

function argValue(flag: string, fallback: string): string {
  const index = process.argv.indexOf(flag);
  return index === -1 ? fallback : process.argv[index + 1] ?? fallback;
}

const OUT_DIR = resolve(argValue('--out', DEFAULT_OUT));
const AS_OF = argValue('--as-of', '2026-11-27');

interface SealedRowOutcome {
  readonly holdingIndex: number;
  readonly symbol: string;
  readonly isin: string;
  readonly series: string;
  readonly companyId: string;
  readonly current: {
    readonly state: string;
    readonly issuerId: string | null;
    readonly securityId: string | null;
    readonly listingId: string | null;
    readonly resolutionBasis: string | null;
    readonly reason: string | null;
  };
}

interface SealedRow {
  readonly holdingIndex: number;
  readonly symbol: string;
  readonly isin: string;
  readonly series: string;
  readonly companyId: string;
  readonly current: {
    readonly state: string;
    readonly issuerId: string | null;
    readonly securityId: string | null;
    readonly listingId: string | null;
    readonly reason: string | null;
  };
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function parseListingId(listingId: string): { exchange: 'NSE' | 'BSE'; symbol: string; series: string } {
  const parts = listingId.split(':');
  if (parts.length !== 5 || parts[0] !== 'IN') throw new Error(`unparseable listing id ${listingId}`);
  return { exchange: parts[1] as 'NSE' | 'BSE', symbol: parts[2]!, series: parts[3]! };
}

function main(): void {
  if (!existsSync(FROZEN_DIR)) throw new Error(`frozen package missing: ${FROZEN_DIR}`);
  if (OUT_DIR === FROZEN_DIR) throw new Error('refusing to overwrite the frozen package');
  if (existsSync(join(OUT_DIR, 'manifest.json'))) {
    throw new Error(`a package already exists at ${OUT_DIR}; remove it deliberately before regenerating`);
  }

  const frozenInputText = readFileSync(join(FROZEN_DIR, 'resolver-input-65.json'), 'utf8');
  const frozenOutcomeText = readFileSync(join(FROZEN_DIR, 'outcomes-65.json'), 'utf8');
  const sealed = JSON.parse(frozenInputText) as { source: string; rows: SealedRow[] };
  const sealedOutcomes = JSON.parse(frozenOutcomeText) as { outcomes: SealedRowOutcome[] };
  const frozenOutcomes = sealedOutcomes.outcomes;
  const rows = sealed.rows;

  /* ---------------------------------------------------------------- sources */
  const issuers = rows.map((row) =>
    row.isin === ASK.isin
      ? {
          issuerId: ASK.issuerId,
          cin: ASK.cin,
          equityIsin: row.isin,
          legalName: 'ASK Automotive Limited (CIN-keyed, per the runtime identity records)',
          sector: 'UNCLASSIFIED',
          status: 'ELIGIBLE',
        }
      : {
          issuerId: `IN:EQISIN:${row.isin}`,
          equityIsin: row.isin,
          legalName: `${row.symbol} (identity label reconstructed from the sealed outcome; not a legal name)`,
          sector: 'UNCLASSIFIED',
          status: 'ELIGIBLE',
        },
  );
  const securities = rows.map((row) => ({
    securityId: `IN:ISIN:${row.isin}`,
    issuerId: row.isin === ASK.isin ? ASK.issuerId : `IN:EQISIN:${row.isin}`,
    isin: row.isin,
    instrumentType: 'EQUITY',
    status: 'ASSESSABLE',
  }));

  const PROVENANCE_NOTE =
    'effectiveFrom is the sealed observation date, not a listing-history date: no listing-history evidence is in the repository';

  const entries: ListingMapEntry[] = [];
  for (const row of frozenOutcomes) {
    const listingId = row.current.listingId;
    if (listingId === null) continue; // ASK in the frozen package: no listing was established
    const { exchange, symbol, series } = parseListingId(listingId);
    entries.push({
      listingId,
      securityId: `IN:ISIN:${row.isin}`,
      issuerId: `IN:EQISIN:${row.isin}`,
      exchange,
      symbol,
      series,
      instrumentType: 'EQUITY',
      effectiveFrom: AS_OF,
      effectiveTo: null,
      sourceRef: `reconstructed from the frozen outcomes-65.json (holdingIndex ${row.holdingIndex}); ${PROVENANCE_NOTE}`,
    } as ListingMapEntry);
  }

  /* ASK — both listings, each independently evidence-backed. No seriesVariants declaration is used:
   * the `B` observation is answered by the BSE group `B` listing, not by an NSE variant. */
  entries.push({
    listingId: ASK.nseListingId,
    securityId: `IN:ISIN:${ASK.isin}`,
    issuerId: ASK.issuerId,
    exchange: 'NSE',
    symbol: ASK.nseSymbol,
    series: 'EQ',
    instrumentType: 'EQUITY',
    effectiveFrom: AS_OF,
    effectiveTo: null,
    sourceRef:
      'retained independently of the BSE listing: the broker export evidence/broker-import/operator-supplied/dhan-holdings-withisin.csv records ASK as Exchange=NSE; ' +
      PROVENANCE_NOTE,
  } as ListingMapEntry);
  entries.push({
    listingId: ASK.bseListingId,
    securityId: `IN:ISIN:${ASK.isin}`,
    issuerId: ASK.issuerId,
    exchange: 'BSE',
    symbol: ASK.bseScripCode,
    series: ASK.bseSeries,
    instrumentType: 'EQUITY',
    effectiveFrom: ASK.bseEffectiveFrom,
    effectiveTo: null,
    sourceRef:
      'owner-confirmed BSE listing for ASK Automotive: scrip 544022, group B, effective 2023-11-15 (owner-supplied). ' +
      'No repository source record establishes the scrip code or the group: the IN:BSE:544022:EQ:EQUITY value in the W06 handoff suite is a synthetic offline fixture, not a Dhan capture. ' +
      'effectiveFrom is the owner-supplied BSE listing date, not the observation date.',
  } as ListingMapEntry);

  const texts: IdentitySourceTexts = {
    roster: JSON.stringify({ schemaVersion: SCHEMA, rosterLabel: 'w15-successor-reconstructed-65', issuers, securities }, null, 2),
    listingMap: JSON.stringify({ schemaVersion: SCHEMA, entries }, null, 2),
    corporateActions: JSON.stringify({ schemaVersion: SCHEMA, actions: [] }, null, 2),
  };
  const loaded = loadIdentitySources(texts);
  if (!loaded.available) {
    throw new Error(`successor sources failed to load: ${JSON.stringify(loaded.issues, null, 2)}`);
  }
  const context: ResolveContext = { sources: loaded.sources, asOf: AS_OF };

  /* ----------------------------------------------------------- resolution */
  const outcomes = rows.map((row) => {
    const input: IdentityInput = {
      observationId: `holding:DHAN_PORTFOLIO:${String(row.holdingIndex).padStart(4, '0')}`,
      source: 'HOLDING',
      isin: row.isin,
      symbol: row.symbol,
      exchange: null,
      series: row.series,
      cin: null,
      companyIdHint: row.companyId,
    } as IdentityInput;
    const resolution = resolveIdentity(input, context);
    return {
      holdingIndex: row.holdingIndex,
      symbol: row.symbol,
      isin: row.isin,
      series: row.series,
      companyId: row.companyId,
      state: resolution.state,
      issuerId: resolution.issuerId,
      securityId: resolution.securityId,
      listingId: resolution.listingId,
      resolutionBasis: resolution.resolutionBasis,
      seriesVariantUsed: resolution.seriesVariantUsed,
      reason: resolution.failure === null ? null : resolution.failure.reason,
      detail: resolution.failure === null ? null : resolution.failure.detail,
      assessable: resolution.state === 'RESOLVED',
    };
  });

  /* The reconstruction must be faithful: every row the frozen package resolved has to resolve to
   * the same issuer, security and listing here. Only ASK may change. */
  const frozenByIndex = new Map(frozenOutcomes.map((row) => [row.holdingIndex, row]));
  const drift: string[] = [];
  for (const outcome of outcomes) {
    const frozen = frozenByIndex.get(outcome.holdingIndex);
    if (frozen === undefined || frozen.current.state !== 'RESOLVED') continue;
    const same =
      frozen.current.issuerId === outcome.issuerId &&
      frozen.current.securityId === outcome.securityId &&
      frozen.current.listingId === outcome.listingId;
    if (!same) drift.push(`${outcome.holdingIndex} ${outcome.symbol}`);
  }
  if (drift.length > 0) {
    throw new Error(`reconstruction drifted from the frozen record for: ${drift.join(', ')}`);
  }
  const stateChanges = outcomes.filter((outcome) => {
    const frozen = frozenByIndex.get(outcome.holdingIndex);
    return frozen !== undefined && (frozen.current.state !== outcome.state || frozen.current.listingId !== outcome.listingId);
  });

  const resolved = outcomes.filter((item) => item.state === 'RESOLVED');
  const unresolved = outcomes.filter((item) => item.state !== 'RESOLVED');
  const ask = outcomes.find((item) => item.isin === ASK.isin);
  if (ask === undefined) throw new Error('ASK row missing from the sealed input');

  /* -------------------------------------------------------------- package */
  mkdirSync(join(OUT_DIR, 'identity-sources'), { recursive: true });
  /* Deliberately NOT named `eligible-roster.json`: this source set is a reconstruction, not a governed
   * deposition. It carries no certified sector data, so naming it as a deposition would both misstate
   * what it is and fail the roster sector lint that gates every committed hand-authored roster. */
  writeFileSync(join(OUT_DIR, 'identity-sources', 'reconstructed-roster.json'), texts.roster, 'utf8');
  writeFileSync(join(OUT_DIR, 'identity-sources', 'reconstructed-listing-map.json'), texts.listingMap, 'utf8');
  writeFileSync(join(OUT_DIR, 'identity-sources', 'reconstructed-corporate-actions.json'), texts.corporateActions, 'utf8');
  writeFileSync(join(OUT_DIR, 'resolver-input-65.json'), frozenInputText, 'utf8');

  const outcomesJson = JSON.stringify(
    { asOf: AS_OF, source: 'w15-successor-65', predecessor: 'w15-candidate-o1-roster-impact-2026-11-27', rows: outcomes },
    null,
    2,
  );
  writeFileSync(join(OUT_DIR, 'outcomes-65.json'), outcomesJson, 'utf8');

  const csvCell = (value: string | number | boolean | null): string => {
    const text = value === null ? '' : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const csvHeader = [
    'holdingIndex', 'symbol', 'isin', 'series', 'companyId', 'state',
    'issuerId', 'securityId', 'listingId', 'resolutionBasis', 'seriesVariantUsed', 'reason', 'assessable',
  ].join(',');
  const csvRows = outcomes.map((item) =>
    [
      item.holdingIndex, item.symbol, item.isin, item.series, item.companyId, item.state,
      item.issuerId, item.securityId, item.listingId, item.resolutionBasis, item.seriesVariantUsed,
      item.reason, item.assessable,
    ]
      .map(csvCell)
      .join(','),
  );
  writeFileSync(join(OUT_DIR, 'outcomes-65.csv'), [csvHeader, ...csvRows].join('\n') + '\n', 'utf8');

  const logLines = [
    `W15 successor 65-holding identity resolution — asOf ${AS_OF}`,
    `predecessor (frozen, untouched): evidence/w15-candidate-o1-roster-impact-2026-11-27/`,
    `successor sources: identity-sources/reconstructed-{roster,listing-map,corporate-actions}.json`,
    `rows=${outcomes.length} resolved=${resolved.length} unresolved=${unresolved.length}`,
    `ASK isin=${ASK.isin} state=${ask.state} listing=${ask.listingId ?? '-'} seriesVariantUsed=${ask.seriesVariantUsed ?? '-'}`,
    ...unresolved.map((item) => `UNRESOLVED ${item.holdingIndex} ${item.symbol} ${item.state} ${item.reason ?? ''} ${item.detail ?? ''}`),
  ];
  writeFileSync(join(OUT_DIR, 'execution-log.txt'), logLines.join('\n') + '\n', 'utf8');

  const files = [
    'README.md',
    'SHA256SUMS.txt',
    'execution-log.txt',
    'identity-sources/reconstructed-corporate-actions.json',
    'identity-sources/reconstructed-listing-map.json',
    'identity-sources/reconstructed-roster.json',
    'manifest.json',
    'outcomes-65.csv',
    'outcomes-65.json',
    'resolver-input-65.json',
  ];

  const manifest = {
    package: 'W15-SUCCESSOR-65-IDENTITY',
    asOf: AS_OF,
    predecessor: {
      path: 'evidence/w15-candidate-o1-roster-impact-2026-11-27',
      resolverInputSha256: sha256(frozenInputText),
      outcomesSha256: sha256(frozenOutcomeText),
      status: 'FROZEN — read only, not modified by this package',
    },
    basis: {
      sources: 'identity identities reconstructed from the frozen outcomes record; ASK listings from the owner-confirmed BSE evidence and the retained NSE listing',
      limitation:
        'the revision-4/5 runtime roster is a host artifact and is not in this repository; this package is reproducible from repository bytes alone and is valid at its as-of date only',
    },
    resolver: {
      venueSelection: 'VENUE FIRST: exchange narrows before series; an observed series present on several venues is disambiguated by the venue symbol or refused',
    },
    listings: entries.length,
    counts: {
      total: outcomes.length,
      resolved: resolved.length,
      unresolved: unresolved.length,
      assessable: outcomes.filter((item) => item.assessable).length,
    },
    ask: {
      isin: ASK.isin,
      issuerId: ASK.issuerId,
      cin: ASK.cin,
      state: ask.state,
      listingId: ask.listingId,
      resolutionBasis: ask.resolutionBasis,
      seriesVariantUsed: ask.seriesVariantUsed,
      bseScripCode: ASK.bseScripCode,
      bseSeries: ASK.bseSeries,
    },
    unresolved: unresolved.map((item) => ({ holdingIndex: item.holdingIndex, symbol: item.symbol, state: item.state, reason: item.reason })),
    reconstructionCheck: {
      previouslyResolvedRows: frozenOutcomes.filter((row) => row.current.state === 'RESOLVED').length,
      identityDrift: drift.length,
      changedRows: stateChanges.map((item) => ({ holdingIndex: item.holdingIndex, symbol: item.symbol, state: item.state, listingId: item.listingId })),
    },
    files,
  };
  writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  const readme = `# W15 successor 65-holding identity package — ${AS_OF}

Successor to the frozen package at \`evidence/w15-candidate-o1-roster-impact-2026-11-27/\`, which is
**not modified** by this one. It exists because the frozen package recorded ASK Automotive as
\`AMBIGUOUS_LISTING\` (broker series \`B\`, no listing), and the venue-selection correction now resolves
it to its BSE listing.

## What this package is

| | |
|---|---|
| Rows | ${outcomes.length} |
| Resolved | ${resolved.length} |
| Unresolved | ${unresolved.length} |
| ASK | \`${ask.state}\` → \`${ask.listingId ?? '-'}\` |

## Provenance — read before quoting any figure

The identity source set in \`identity-sources/\` is **reconstructed from the frozen package's own
outcome record**, not from the runtime roster. The revision-4/5 roster
(\`H:\\IIPS\\runtime\\iips-data\\investment\\identity\`, rosterVersion \`sha256:4baa4e59…e7199\`, 2388
issuers/securities/listings) is a host artifact that is not published in this repository. For each of
the 64 rows that resolved, the frozen \`outcomes-65.json\` carries the \`issuerId\`, \`securityId\` and
\`listingId\` the runtime roster produced; those recorded identities are what this package rebuilds.
No identity here is invented, and every rebuilt listing carries its provenance in \`sourceRef\`.

\`effectiveFrom\` on every listing is the sealed observation date. It is **not** a listing-history
date: no listing-history evidence is in the repository, and this package is valid at its as-of date
only. It is not a substitute for a roster-sourced run.

## ASK Automotive

| Field | Value |
|---|---|
| ISIN | \`${ASK.isin}\` |
| Issuer | \`${ASK.issuerId}\` (CIN \`${ASK.cin}\` — CIN-keyed in the runtime records) |
| NSE listing (retained) | \`${ASK.nseListingId}\` |
| BSE listing (added) | \`${ASK.bseListingId}\` — scrip \`${ASK.bseScripCode}\`, group \`${ASK.bseSeries}\`, effective **${ASK.bseEffectiveFrom}** (owner-supplied) |
| Resolution here | \`${ask.state}\` → \`${ask.listingId ?? '-'}\` (basis \`${ask.resolutionBasis ?? '-'}\`, seriesVariantUsed \`${ask.seriesVariantUsed ?? '-'}\`) |

The broker series \`B\` is answered by the BSE group \`B\` listing as an **exact** series match. No
\`seriesVariants\` declaration is used on the NSE listing: the NSE listing is retained on its own
terms and is not a substitute for the BSE listing.

### Preserved source conflict — not resolved away

Three records touch ASK and all three are retained. Only the first is a source record:

1. **Broker export — the only source record.** \`evidence/broker-import/operator-supplied/dhan-holdings-withisin.csv\`
   reports \`ASKAUTOLTD, INE491J01022, Exchange = NSE\`. Its \`Exchange\` column is the venue of the broker's
   own holding line, so it can neither witness nor deny a BSE listing — it simply carries no BSE field.
   This is why the frozen package never established a BSE listing. Preserved unchanged; not treated as
   the venue authority.
2. **Synthetic fixture — NOT evidence.** \`frontend/server/market-data/w06CoverageHandoff.test.ts:145\`
   (\`makeAskAutoAmbiguousItem\`) is a hand-written stub in a suite whose own header reads *"Strictly
   offline: uses synthetic/stubbed fetch handlers"*. Its \`IN:BSE:544022:EQ:EQUITY\` string is a test
   constant: it establishes nothing, it is not a Dhan capture, and it is not the source of this
   package's scrip code. It also records the BSE series as \`EQ\`, which conflicts with the confirmed
   group \`B\`; that conflict is preserved here rather than resolved.
3. **Owner confirmation.** Scrip \`544022\`, group \`B\`, effective \`2023-11-15\`. This is the authority for
   the BSE row. A security has one BSE group at a time, so \`B\` is emitted and \`EQ\` is not.

## Files

\`identity-sources/\` (reconstructed roster, listing map, corporate actions) · \`resolver-input-65.json\` (frozen input,
copied byte-for-byte) · \`outcomes-65.json\` · \`outcomes-65.csv\` · \`execution-log.txt\` ·
\`manifest.json\` · \`SHA256SUMS.txt\`.
`;
  writeFileSync(join(OUT_DIR, 'README.md'), readme, 'utf8');

  const sums = files
    .filter((name) => name !== 'SHA256SUMS.txt')
    .map((name) => `${createHash('sha256').update(readFileSync(join(OUT_DIR, name))).digest('hex')}  ${name}`);
  writeFileSync(join(OUT_DIR, 'SHA256SUMS.txt'), sums.join('\n') + '\n', 'utf8');

  console.log(`package written: ${OUT_DIR}`);
  console.log(`rows=${outcomes.length} resolved=${resolved.length} unresolved=${unresolved.length}`);
  console.log(`ASK ${ask.state} -> ${ask.listingId ?? '-'}`);
  for (const item of unresolved) console.log(`  UNRESOLVED ${item.holdingIndex} ${item.symbol} ${item.state} ${item.reason ?? ''}`);
}

main();
