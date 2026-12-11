/**
 * One-time ASK Automotive BSE correction — the change set, proved on a host-shaped identity set.
 *
 * The live identity set is a 2,388-issuer runtime artifact that is not in this repository, so its
 * before/after hashes cannot be computed here. What can be proved here is the *shape* of the change:
 * this suite builds a published set with the same scale (2,388 issuers, 2,388 securities, one NSE
 * listing each), runs the correction, and asserts that
 *
 *   - the roster and the corporate-action file are byte-identical before and after,
 *   - the listing map gains exactly one entry, appended after every pre-existing entry,
 *   - ASK keeps its independent NSE listing and gains IN:BSE:544022:B:EQUITY (series B, effective
 *     2023-11-15) carrying the numeric scrip code in the `symbol` slot,
 *   - the result loads through the one identity authority, and
 *   - a second run refuses, so the correction is one-time.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { isValidIsin } from '../../src/investment/contracts/ids';
import { IDENTITY_FILE_NAMES, loadIdentitySources } from '../../src/investment/identity/sources';
import { ASK_BSE_ENTRY, prepareAskBseCorrection } from '../../scripts/prepare-ask-bse-correction';

const SCHEMA = 'IIPS_INVESTMENT_IDENTITY_V1';
const ASK_ISIN = 'INE491J01022';
const ASK_NSE_LISTING = 'IN:NSE:ASKAUTOLTD:EQ:EQUITY';
const HOST_SCALE = 2388;

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/** A valid ISIN from a 2-letter + 9-character body, by the repository's own check-digit rule. */
function isinFrom(prefix: string, index: number): string {
  const body = `${prefix}${String(index).padStart(9, '0')}`.slice(0, 11);
  for (let digit = 0; digit <= 9; digit += 1) {
    const candidate = `${body}${digit}`;
    if (candidate.length === 12 && isValidIsin(candidate)) return candidate;
  }
  throw new Error(`no check digit for ${body}`);
}

function canonical(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

interface PublishedSet {
  readonly dir: string;
  readonly texts: { roster: string; listingMap: string; corporateActions: string };
}

/** A published set shaped like the runtime one: 2,388 issuers/securities and one NSE listing each. */
function buildHostShapedSet(root: string): PublishedSet {
  const issuers: Record<string, unknown>[] = [];
  const securities: Record<string, unknown>[] = [];
  const entries: Record<string, unknown>[] = [];

  for (let index = 0; index < HOST_SCALE; index += 1) {
    const isin = index === 0 ? ASK_ISIN : isinFrom('IN', index);
    /* ASK is CIN-keyed in the runtime records; every other issuer is equity-ISIN-keyed. */
    const issuerId = index === 0 ? 'IN:CIN:L34300DL1988PLC030342' : `IN:EQISIN:${isin}`;
    const securityId = `IN:ISIN:${isin}`;
    const symbol = index === 0 ? 'ASKAUTOLTD' : `S${String(index).padStart(5, '0')}`;
    issuers.push({
      issuerId,
      ...(index === 0 ? { cin: 'L34300DL1988PLC030342' } : {}),
      equityIsin: isin,
      legalName: `${symbol} Limited`,
      sector: 'Industrials',
      status: 'ELIGIBLE',
    });
    securities.push({ securityId, issuerId, isin, instrumentType: 'EQUITY', status: 'ASSESSABLE' });
    entries.push({
      listingId: `IN:NSE:${symbol}:EQ:EQUITY`,
      securityId,
      issuerId,
      exchange: 'NSE',
      symbol,
      series: 'EQ',
      instrumentType: 'EQUITY',
      effectiveFrom: index === 0 ? '2023-11-15' : '2020-01-01',
      effectiveTo: null,
      sourceRef: 'host-shaped test source',
    });
  }

  const texts = {
    roster: canonical({ schemaVersion: SCHEMA, rosterLabel: 'host-shaped-2388', issuers, securities }),
    listingMap: canonical({ schemaVersion: SCHEMA, entries }),
    corporateActions: canonical({ schemaVersion: SCHEMA, actions: [] }),
  };
  const dir = join(root, 'published');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, IDENTITY_FILE_NAMES.roster), texts.roster, 'utf8');
  writeFileSync(join(dir, IDENTITY_FILE_NAMES.listingMap), texts.listingMap, 'utf8');
  writeFileSync(join(dir, IDENTITY_FILE_NAMES.corporateActions), texts.corporateActions, 'utf8');
  return { dir, texts };
}

describe('one-time ASK BSE correction — the change set', () => {
  test('adds exactly one listing entry and leaves the 2,388-issuer set byte-identical', () => {
    const root = mkdtempSync(join(tmpdir(), 'ask-bse-correction-'));
    try {
      const published = buildHostShapedSet(root);
      const result = prepareAskBseCorrection(published.dir, join(root, 'candidate'));

      /* Scale and shape of the change. */
      assert.deepEqual(result.counts.before, { issuers: HOST_SCALE, securities: HOST_SCALE, listings: HOST_SCALE, corporateActions: 0 });
      assert.deepEqual(result.counts.after, { issuers: HOST_SCALE, securities: HOST_SCALE, listings: HOST_SCALE + 1, corporateActions: 0 });

      /* Two files must not move at all. */
      assert.equal(result.hashes.after[IDENTITY_FILE_NAMES.roster], result.hashes.before[IDENTITY_FILE_NAMES.roster]);
      assert.equal(result.hashes.after[IDENTITY_FILE_NAMES.corporateActions], result.hashes.before[IDENTITY_FILE_NAMES.corporateActions]);
      assert.notEqual(result.hashes.after[IDENTITY_FILE_NAMES.listingMap], result.hashes.before[IDENTITY_FILE_NAMES.listingMap]);

      /* The published directory itself is never written to. */
      assert.equal(sha256(readFileSync(join(published.dir, IDENTITY_FILE_NAMES.roster), 'utf8')), result.hashes.before[IDENTITY_FILE_NAMES.roster]);
      assert.equal(sha256(readFileSync(join(published.dir, IDENTITY_FILE_NAMES.listingMap), 'utf8')), result.hashes.before[IDENTITY_FILE_NAMES.listingMap]);

      /* Pre-existing entries keep their order and content; one entry is appended. */
      const before = (JSON.parse(published.texts.listingMap) as { entries: Record<string, unknown>[] }).entries;
      const after = (
        JSON.parse(readFileSync(join(root, 'candidate', IDENTITY_FILE_NAMES.listingMap), 'utf8')) as {
          entries: Record<string, unknown>[];
        }
      ).entries;
      assert.equal(after.length, before.length + 1);
      assert.deepEqual(after.slice(0, before.length), before);
      assert.deepEqual(after[after.length - 1], { ...ASK_BSE_ENTRY });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('ASK keeps its NSE listing and gains the BSE group B listing at the supplied effective date', () => {
    const root = mkdtempSync(join(tmpdir(), 'ask-bse-correction-'));
    try {
      const published = buildHostShapedSet(root);
      prepareAskBseCorrection(published.dir, join(root, 'candidate'));
      const entries = (
        JSON.parse(readFileSync(join(root, 'candidate', IDENTITY_FILE_NAMES.listingMap), 'utf8')) as {
          entries: Record<string, unknown>[];
        }
      ).entries;
      const ask = entries.filter((entry) => entry.securityId === 'IN:ISIN:INE491J01022');
      assert.deepEqual(
        ask.map((entry) => entry.listingId).sort(),
        ['IN:BSE:544022:B:EQUITY', ASK_NSE_LISTING],
        'both listings are carried independently',
      );

      const bse = ask.find((entry) => entry.exchange === 'BSE')!;
      assert.equal(bse.listingId, 'IN:BSE:544022:B:EQUITY');
      assert.equal(bse.symbol, '544022', 'the BSE listing carries the numeric scrip code, per the repository convention');
      assert.equal(bse.series, 'B');
      assert.equal(bse.effectiveFrom, '2023-11-15');
      assert.equal(bse.issuerId, 'IN:CIN:L34300DL1988PLC030342', 'attached to the existing CIN-keyed issuer');
      assert.equal(bse.instrumentType, 'EQUITY');
      assert.equal(bse.effectiveTo, null);
      /*
       * The symbol alias that makes the W06 1-of-65 holding resolvable. BSE's own record of the scrip is
       * `544022` and stays that way; the broker reports the NSE trading symbol, and the declaration is
       * the symbol counterpart of the ODR-D5 `seriesVariants: ["B"]` on the NSE EQ listing.
       */
      assert.deepEqual(bse.symbolVariants, ['ASKAUTOLTD']);

      const nse = ask.find((entry) => entry.exchange === 'NSE')!;
      assert.equal(nse.series, 'EQ');
      assert.equal(nse.symbol, 'ASKAUTOLTD');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('the corrected set loads through the one identity authority', () => {
    const root = mkdtempSync(join(tmpdir(), 'ask-bse-correction-'));
    try {
      const published = buildHostShapedSet(root);
      prepareAskBseCorrection(published.dir, join(root, 'candidate'));
      const loaded = loadIdentitySources({
        roster: readFileSync(join(root, 'candidate', IDENTITY_FILE_NAMES.roster), 'utf8'),
        listingMap: readFileSync(join(root, 'candidate', IDENTITY_FILE_NAMES.listingMap), 'utf8'),
        corporateActions: readFileSync(join(root, 'candidate', IDENTITY_FILE_NAMES.corporateActions), 'utf8'),
      });
      assert.equal(loaded.available, true, JSON.stringify(loaded.available ? [] : loaded.issues, null, 2));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('the correction is one-time: a second run over its own output refuses', () => {
    const root = mkdtempSync(join(tmpdir(), 'ask-bse-correction-'));
    try {
      const published = buildHostShapedSet(root);
      prepareAskBseCorrection(published.dir, join(root, 'candidate'));
      assert.throws(
        () => prepareAskBseCorrection(join(root, 'candidate'), join(root, 'candidate-2')),
        /already present|already carries a BSE listing/,
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('an equity-ISIN-keyed ASK issuer is refused — the runtime record is CIN-keyed', () => {
    const root = mkdtempSync(join(tmpdir(), 'ask-bse-correction-'));
    try {
      const published = buildHostShapedSet(root);
      /* Re-key ASK to IN:EQISIN:INE491J01022, the shape assumed before the runtime records were supplied. */
      const roster = JSON.parse(published.texts.roster) as {
        issuers: { issuerId: string; cin?: string; equityIsin?: string }[];
        securities: { securityId: string; issuerId: string }[];
      };
      for (const issuer of roster.issuers) {
        if (issuer.issuerId === 'IN:CIN:L34300DL1988PLC030342') {
          issuer.issuerId = 'IN:EQISIN:INE491J01022';
          delete issuer.cin;
        }
      }
      for (const security of roster.securities) {
        if (security.issuerId === 'IN:CIN:L34300DL1988PLC030342') security.issuerId = 'IN:EQISIN:INE491J01022';
      }
      writeFileSync(join(published.dir, IDENTITY_FILE_NAMES.roster), canonical(roster), 'utf8');
      assert.throws(
        () => prepareAskBseCorrection(published.dir, join(root, 'candidate')),
        /does not carry IN:CIN:L34300DL1988PLC030342/,
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('a security bound to a different issuer is refused', () => {
    const root = mkdtempSync(join(tmpdir(), 'ask-bse-correction-'));
    try {
      const published = buildHostShapedSet(root);
      const roster = JSON.parse(published.texts.roster) as { securities: { securityId: string; issuerId: string }[] };
      for (const security of roster.securities) {
        if (security.securityId === 'IN:ISIN:INE491J01022') security.issuerId = 'IN:EQISIN:INE491J01022';
      }
      writeFileSync(join(published.dir, IDENTITY_FILE_NAMES.roster), canonical(roster), 'utf8');
      assert.throws(() => prepareAskBseCorrection(published.dir, join(root, 'candidate')), /is bound to IN:EQISIN:INE491J01022/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('a set without ASK\'s issuer is refused — adding an issuer is a different act', () => {
    const root = mkdtempSync(join(tmpdir(), 'ask-bse-correction-'));
    try {
      const published = buildHostShapedSet(root);
      const roster = JSON.parse(published.texts.roster) as { issuers: { issuerId: string }[] };
      roster.issuers = roster.issuers.filter((issuer) => issuer.issuerId !== 'IN:CIN:L34300DL1988PLC030342');
      writeFileSync(join(published.dir, IDENTITY_FILE_NAMES.roster), canonical(roster), 'utf8');
      assert.throws(() => prepareAskBseCorrection(published.dir, join(root, 'candidate')), /does not carry IN:CIN:L34300DL1988PLC030342/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
