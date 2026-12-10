#!/usr/bin/env tsx
/**
 * One-time identity correction — add the ASK Automotive BSE listing to a published identity set.
 *
 *   tsx scripts/prepare-ask-bse-correction.ts --published <identityDir> --out <identityDir>
 *
 * WHAT IT IS FOR. A published identity directory (`eligible-roster.json`, `listing-map.json`,
 * `corporate-actions.json`) lacks ASK Automotive's BSE listing, so an observation carrying series `B`
 * cannot resolve to it. This prepares a candidate directory that differs from the published one by
 * **exactly one appended listing entry** and nothing else.
 *
 * WHAT IT REFUSES, deliberately:
 *   - a published file that is not canonical (`JSON.stringify(parse, null, 2) + "\n"`), because then a
 *     re-serialise would rewrite unrelated bytes and the change would no longer be provable;
 *   - a published roster that does not already carry ASK's issuer and security, because then the
 *     correction would also be a provisioning act, which this is not;
 *   - a listing map that already carries IN:BSE:544022:B:EQUITY (idempotent re-run);
 *   - anything that leaves the merged set failing the identity loader.
 *
 * The roster and the corporate-action file are copied byte-for-byte. The listing map is written from
 * the parsed entries with the one entry appended, so the pre-existing entries keep their order and
 * content exactly; the caller is given before/after SHA-256 for every file.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { IDENTITY_FILE_NAMES, loadIdentitySources } from '../src/investment/identity/sources';

/** ASK's issuer as the runtime identity records carry it: CIN-keyed, not equity-ISIN-keyed. */
export const ASK_ISSUER_ID = 'IN:CIN:L34300DL1988PLC030342';
export const ASK_CIN = 'L34300DL1988PLC030342';

export const ASK_BSE_ENTRY = {
  listingId: 'IN:BSE:544022:B:EQUITY',
  securityId: 'IN:ISIN:INE491J01022',
  issuerId: ASK_ISSUER_ID,
  exchange: 'BSE',
  symbol: '544022',
  series: 'B',
  instrumentType: 'EQUITY',
  effectiveFrom: '2023-11-15',
  effectiveTo: null,
  sourceRef:
    'ASK Automotive — owner-confirmed BSE listing (scrip 544022, group B), effective 2023-11-15 as supplied by the owner. ' +
    'No repository source record establishes the scrip: the IN:BSE:544022:EQ:EQUITY value in the W06 handoff suite is a synthetic ' +
    'offline fixture, not a Dhan capture, and the broker export records ASK as NSE only. ' +
    'The `symbolVariants` declaration below is the owner-authorized SYMBOL alias for the same listing: the BSE record ' +
    'identifies the scrip as 544022, while the broker reports the NSE trading symbol ASKAUTOLTD, so an observation carrying ' +
    '`exchange: BSE` and `symbol: ASKAUTOLTD` would otherwise be refused on symbol spelling alone.',
  /*
   * The broker reports the NSE trading symbol, the BSE listing's governed symbol is the scrip code. This
   * declaration is the symbol counterpart of the ODR-D5 `seriesVariants: ["B"]` on the NSE EQ listing: it
   * widens matching for this ONE listing, along a value the owner declares, and the resolver consults it
   * only when the exact symbol matched nothing and exactly one candidate declares it. The governed symbol
   * `544022` is never rewritten — it is BSE's own record of the scrip.
   */
  symbolVariants: ['ASKAUTOLTD'],
} as const;

export interface AskBseCorrection {
  readonly publishedDir: string;
  readonly outDir: string;
  readonly appended: typeof ASK_BSE_ENTRY;
  readonly hashes: {
    readonly before: Readonly<Record<string, string>>;
    readonly after: Readonly<Record<string, string>>;
  };
  readonly counts: {
    readonly before: { issuers: number; securities: number; listings: number; corporateActions: number };
    readonly after: { issuers: number; securities: number; listings: number; corporateActions: number };
  };
  readonly unchangedFiles: readonly string[];
}

function sha256(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function canonical(text: string): boolean {
  try {
    return `${JSON.stringify(JSON.parse(text), null, 2)}\n` === text;
  } catch {
    return false;
  }
}

function readCanonical(dir: string, name: string): { text: string; parsed: Record<string, unknown> } {
  const path = join(dir, name);
  if (!existsSync(path)) throw new Error(`missing ${name} in ${dir}`);
  const text = readFileSync(path, 'utf8');
  if (!canonical(text)) {
    throw new Error(
      `${name} in ${dir} is not canonical JSON (expected JSON.stringify(value, null, 2) + newline); ` +
        'refusing, because a re-serialise would rewrite bytes outside the correction',
    );
  }
  return { text, parsed: JSON.parse(text) as Record<string, unknown> };
}

export function prepareAskBseCorrection(publishedDir: string, outDir: string): AskBseCorrection {
  const published = resolve(publishedDir);
  const out = resolve(outDir);
  if (published === out) throw new Error('refusing to write into the published identity directory');

  const roster = readCanonical(published, IDENTITY_FILE_NAMES.roster);
  const listingMap = readCanonical(published, IDENTITY_FILE_NAMES.listingMap);
  const actions = readCanonical(published, IDENTITY_FILE_NAMES.corporateActions);

  /* ASK's issuer and security must already be present: this correction adds a LISTING, not an issuer. */
  const issuers = (roster.parsed.issuers ?? []) as { issuerId?: string }[];
  const securities = (roster.parsed.securities ?? []) as { securityId?: string }[];
  const askIssuer = issuers.find((issuer) => issuer.issuerId === ASK_BSE_ENTRY.issuerId);
  if (askIssuer === undefined) {
    throw new Error(
      `the published roster does not carry ${ASK_BSE_ENTRY.issuerId}; this correction adds a listing only — ` +
        'an absent issuer is a separate provisioning act and is out of scope here',
    );
  }
  if ((askIssuer as { cin?: string }).cin !== ASK_CIN) {
    throw new Error(
      `${ASK_BSE_ENTRY.issuerId} does not declare cin ${ASK_CIN}; the issuer key basis would not match the runtime record`,
    );
  }
  const askSecurity = securities.find((security) => security.securityId === ASK_BSE_ENTRY.securityId) as
    | { issuerId?: string }
    | undefined;
  if (askSecurity === undefined) {
    throw new Error(
      `the published roster does not carry ${ASK_BSE_ENTRY.securityId}; this correction adds a listing only`,
    );
  }
  if (askSecurity.issuerId !== ASK_BSE_ENTRY.issuerId) {
    throw new Error(
      `${ASK_BSE_ENTRY.securityId} is bound to ${String(askSecurity.issuerId)}, not ${ASK_BSE_ENTRY.issuerId}; ` +
        'the listing must be attached to the issuer the runtime records already bind it to',
    );
  }

  const entries = (listingMap.parsed.entries ?? []) as Record<string, unknown>[];
  if (entries.some((entry) => entry.listingId === ASK_BSE_ENTRY.listingId)) {
    throw new Error(`${ASK_BSE_ENTRY.listingId} is already present; nothing to correct`);
  }
  if (entries.some((entry) => entry.securityId === ASK_BSE_ENTRY.securityId && entry.exchange === 'BSE')) {
    throw new Error(
      'this security already carries a BSE listing; a second one would be a different decision, not this correction',
    );
  }

  mkdirSync(out, { recursive: true });
  copyFileSync(join(published, IDENTITY_FILE_NAMES.roster), join(out, IDENTITY_FILE_NAMES.roster));
  copyFileSync(join(published, IDENTITY_FILE_NAMES.corporateActions), join(out, IDENTITY_FILE_NAMES.corporateActions));

  const correctedEntries = [...entries, { ...ASK_BSE_ENTRY }];
  writeFileSync(
    join(out, IDENTITY_FILE_NAMES.listingMap),
    `${JSON.stringify({ ...listingMap.parsed, entries: correctedEntries }, null, 2)}\n`,
    'utf8',
  );

  /* The candidate must load through the one authority before anyone is told it is ready. */
  const loaded = loadIdentitySources({
    roster: readFileSync(join(out, IDENTITY_FILE_NAMES.roster), 'utf8'),
    listingMap: readFileSync(join(out, IDENTITY_FILE_NAMES.listingMap), 'utf8'),
    corporateActions: readFileSync(join(out, IDENTITY_FILE_NAMES.corporateActions), 'utf8'),
  });
  if (!loaded.available) {
    throw new Error(`the corrected set does not load: ${JSON.stringify(loaded.issues, null, 2)}`);
  }

  const rosterAfter = JSON.parse(readFileSync(join(out, IDENTITY_FILE_NAMES.roster), 'utf8')) as Record<string, unknown>;
  const actionsAfter = JSON.parse(readFileSync(join(out, IDENTITY_FILE_NAMES.corporateActions), 'utf8')) as Record<string, unknown>;
  const mapAfter = JSON.parse(readFileSync(join(out, IDENTITY_FILE_NAMES.listingMap), 'utf8')) as Record<string, unknown>;

  const before = {
    [IDENTITY_FILE_NAMES.roster]: sha256(join(published, IDENTITY_FILE_NAMES.roster)),
    [IDENTITY_FILE_NAMES.listingMap]: sha256(join(published, IDENTITY_FILE_NAMES.listingMap)),
    [IDENTITY_FILE_NAMES.corporateActions]: sha256(join(published, IDENTITY_FILE_NAMES.corporateActions)),
  };
  const after = {
    [IDENTITY_FILE_NAMES.roster]: sha256(join(out, IDENTITY_FILE_NAMES.roster)),
    [IDENTITY_FILE_NAMES.listingMap]: sha256(join(out, IDENTITY_FILE_NAMES.listingMap)),
    [IDENTITY_FILE_NAMES.corporateActions]: sha256(join(out, IDENTITY_FILE_NAMES.corporateActions)),
  };

  if (before[IDENTITY_FILE_NAMES.roster] !== after[IDENTITY_FILE_NAMES.roster]) {
    throw new Error('the roster changed; the correction must not touch it');
  }
  if (before[IDENTITY_FILE_NAMES.corporateActions] !== after[IDENTITY_FILE_NAMES.corporateActions]) {
    throw new Error('the corporate actions changed; the correction must not touch them');
  }

  const listingAfter = (mapAfter.entries ?? []) as Record<string, unknown>[];
  const samePrefix =
    listingAfter.length === entries.length + 1 &&
    entries.every((entry, index) => JSON.stringify(entry) === JSON.stringify(listingAfter[index]));
  if (!samePrefix) throw new Error('the corrected listing map is not the published entries plus one appended entry');

  return {
    publishedDir: published,
    outDir: out,
    appended: ASK_BSE_ENTRY,
    hashes: { before, after },
    counts: {
      before: {
        issuers: issuers.length,
        securities: securities.length,
        listings: entries.length,
        corporateActions: ((actions.parsed.actions ?? []) as unknown[]).length,
      },
      after: {
        issuers: ((rosterAfter.issuers ?? []) as unknown[]).length,
        securities: ((rosterAfter.securities ?? []) as unknown[]).length,
        listings: listingAfter.length,
        corporateActions: ((actionsAfter.actions ?? []) as unknown[]).length,
      },
    },
    unchangedFiles: [IDENTITY_FILE_NAMES.roster, IDENTITY_FILE_NAMES.corporateActions],
  };
}

function main(): void {
  const arg = (flag: string): string | null => {
    const index = process.argv.indexOf(flag);
    return index === -1 ? null : process.argv[index + 1] ?? null;
  };
  const published = arg('--published');
  const out = arg('--out');
  if (published === null || out === null) {
    console.error('usage: tsx scripts/prepare-ask-bse-correction.ts --published <identityDir> --out <identityDir>');
    process.exit(2);
  }
  const result = prepareAskBseCorrection(published, out);
  console.log(`published: ${result.publishedDir}`);
  console.log(`candidate: ${result.outDir}`);
  for (const name of Object.keys(result.hashes.before)) {
    const b = result.hashes.before[name]!;
    const a = result.hashes.after[name]!;
    console.log(`${name}\n  before ${b}\n  after  ${a}${b === a ? '  (unchanged)' : ''}`);
  }
  console.log(
    `issuers ${result.counts.before.issuers} -> ${result.counts.after.issuers}; ` +
      `securities ${result.counts.before.securities} -> ${result.counts.after.securities}; ` +
      `listings ${result.counts.before.listings} -> ${result.counts.after.listings}; ` +
      `corporate actions ${result.counts.before.corporateActions} -> ${result.counts.after.corporateActions}`,
  );
  console.log(`appended: ${result.appended.listingId} (series ${result.appended.series}, effective ${result.appended.effectiveFrom})`);
  console.log('next: provision-identity.ts --source <candidate> --data-root <dataRoot> --preflight  (writes nothing)');
}

if (require.main === module) main();
