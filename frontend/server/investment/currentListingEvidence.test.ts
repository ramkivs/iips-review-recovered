/**
 * NSE series transition — the evidence-backed current-listing input (unit matrix).
 *
 * WHAT THESE TESTS ESTABLISH
 *   1. The documented path is the only path: dataRoot > IIPS_DATA_DIR > <cwd>/.iips-data,
 *      fixed file name, never configurable to an arbitrary file.
 *   2. Three outcomes, never a fourth: ABSENT (no file), USABLE (parses, in force, every
 *      entry structurally valid), UNUSABLE (any defect — malformed, empty, future-retrieved,
 *      stale, inverted, bad entry). Defaults are never substituted for a defective file.
 *   3. Selection transitions ONLY on affirmative, in-force evidence for the holding's own
 *      (ISIN, exchange): EQ-only, verified BE-only, coexistence/ambiguity, wrong ISIN,
 *      wrong venue, outdated windows, rollback to EQ, null/unparseable stored identity and
 *      an unresolved segment all resolve exactly as the handoff demands — fail closed,
 *      stored identity returned verbatim, never an alias, never a venue swap.
 *
 * Fictional fixtures only. No holding identity from any real portfolio appears here.
 *
 * @vitest-environment node
 */
import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import {
  CURRENT_LISTING_EVIDENCE_FILE_NAME,
  CURRENT_LISTING_EVIDENCE_SCHEMA,
  loadCurrentListingEvidence,
  resolveCurrentListingEvidencePath,
  selectQuoteSecurityId,
  type CurrentListingEvidenceEntry,
  type CurrentListingEvidenceLoad,
} from './currentListingEvidence';

const AS_OF = '2026-12-17T04:20:16.522Z';
const AS_OF_DATE = '2026-12-17';

/** The held fictional subject of these tests (a valid Indian ISIN, not from any portfolio). */
const ISIN = 'INE415A01038';
/** A different valid ISIN — the "wrong ISIN" foil. */
const OTHER_ISIN = 'INE000000005';

const STORED_EQ = `ISIN:${ISIN}:EQ`;
const STORED_BE = `ISIN:${ISIN}:BE`;

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length > 0) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

function tempDataRoot(): string {
  const dir = mkdtempSync(join(tmpdir(), 'listing-evidence-'));
  tempDirs.push(dir);
  return dir;
}

function writeEvidence(dataRoot: string, doc: unknown): void {
  const dir = join(resolve(dataRoot), 'investment', 'identity');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, CURRENT_LISTING_EVIDENCE_FILE_NAME), typeof doc === 'string' ? doc : JSON.stringify(doc));
}

function entry(overrides: Partial<CurrentListingEvidenceEntry> = {}): CurrentListingEvidenceEntry {
  return {
    isin: ISIN,
    exchange: 'NSE',
    series: 'BE',
    effectiveFrom: '2026-12-01',
    effectiveTo: null,
    ...overrides,
  };
}

function usable(entries: readonly CurrentListingEvidenceEntry[], asOfDate = AS_OF_DATE): CurrentListingEvidenceLoad {
  return {
    state: 'USABLE',
    path: '/unused/in/current-listing-evidence.json',
    retrievedAt: '2026-12-16T10:00:00.000Z',
    validUntil: '2026-12-31T23:59:59.000Z',
    asOfDate,
    entries,
  };
}

function validDoc(entries: unknown[] = [entry()]): Record<string, unknown> {
  return {
    schema: CURRENT_LISTING_EVIDENCE_SCHEMA,
    retrievedAt: '2026-12-16T10:00:00.000Z',
    validUntil: '2026-12-31T23:59:59.000Z',
    entries,
  };
}

describe('current listing evidence — the documented path', () => {
  it('is fixed under <dataRoot>/investment/identity; the file name is not configurable', () => {
    expect(resolveCurrentListingEvidencePath('/explicit/root', {})).toBe(
      join(resolve('/explicit/root'), 'investment', 'identity', CURRENT_LISTING_EVIDENCE_FILE_NAME),
    );
  });

  it('falls back to IIPS_DATA_DIR and then to <cwd>/.iips-data — the existing convention', () => {
    expect(resolveCurrentListingEvidencePath(undefined, { IIPS_DATA_DIR: '/from-env' })).toBe(
      join(resolve('/from-env'), 'investment', 'identity', CURRENT_LISTING_EVIDENCE_FILE_NAME),
    );
    expect(resolveCurrentListingEvidencePath(undefined, {})).toBe(
      join(resolve(process.cwd(), '.iips-data'), 'investment', 'identity', CURRENT_LISTING_EVIDENCE_FILE_NAME),
    );
  });
});

describe('current listing evidence — load outcomes', () => {
  it('is ABSENT when no file exists, and says where it looked', () => {
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: tempDataRoot(), env: {} });
    expect(result.state).toBe('ABSENT');
    expect(result.path.endsWith(CURRENT_LISTING_EVIDENCE_FILE_NAME)).toBe(true);
  });

  it('loads a valid document as USABLE and normalizes entry ISINs to uppercase', () => {
    const root = tempDataRoot();
    writeEvidence(root, validDoc([entry({ isin: ISIN.toLowerCase() })]));
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(result.state).toBe('USABLE');
    if (result.state !== 'USABLE') throw new Error('unreachable');
    expect(result.asOfDate).toBe(AS_OF_DATE);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]!.isin).toBe(ISIN);
    expect(result.entries[0]!.series).toBe('BE');
  });

  const fatalCases: readonly { readonly name: string; readonly mutate: (doc: Record<string, unknown>) => void; readonly code: string }[] = [
    { name: 'not JSON', mutate: () => {}, code: 'NOT_JSON' },
    { name: 'not an object', mutate: () => {}, code: 'NOT_AN_OBJECT' },
    { name: 'wrong schema', mutate: (d) => { d.schema = 'other/v1'; }, code: 'SCHEMA_UNSUPPORTED' },
    { name: 'missing retrievedAt', mutate: (d) => { delete d.retrievedAt; }, code: 'RETRIEVED_AT_MISSING' },
    { name: 'retrievedAt in the future', mutate: (d) => { d.retrievedAt = '2026-12-18T00:00:00.000Z'; }, code: 'RETRIEVED_AT_IN_FUTURE' },
    { name: 'missing validUntil', mutate: (d) => { delete d.validUntil; }, code: 'VALID_UNTIL_MISSING' },
    { name: 'inverted valid window', mutate: (d) => { d.validUntil = '2026-12-01T00:00:00.000Z'; }, code: 'VALID_WINDOW_INVERTED' },
    { name: 'stale at the read instant', mutate: (d) => { d.validUntil = '2026-12-16T12:00:00.000Z'; }, code: 'EVIDENCE_STALE' },
    { name: 'entries not an array', mutate: (d) => { d.entries = 'nope'; }, code: 'ENTRIES_INVALID' },
    { name: 'entry is not an object', mutate: (d) => { d.entries = ['nope']; }, code: 'ENTRY_INVALID' },
    { name: 'entry ISIN invalid', mutate: (d) => { d.entries = [entry({ isin: 'INE123456789' })]; }, code: 'ENTRY_ISIN_INVALID' },
    { name: 'entry exchange invalid', mutate: (d) => { d.entries = [entry({ exchange: 'NYSE' as 'NSE' })]; }, code: 'ENTRY_EXCHANGE_INVALID' },
    { name: 'entry series not published for the exchange', mutate: (d) => { d.entries = [entry({ exchange: 'BSE', series: 'BE' })]; }, code: 'ENTRY_SERIES_INVALID' },
    { name: 'entry effectiveFrom malformed', mutate: (d) => { d.entries = [entry({ effectiveFrom: '01-12-2026' })]; }, code: 'ENTRY_EFFECTIVE_FROM_INVALID' },
    { name: 'entry window inverted', mutate: (d) => { d.entries = [entry({ effectiveFrom: '2026-12-10', effectiveTo: '2026-12-01' })]; }, code: 'ENTRY_WINDOW_INVERTED' },
    { name: 'duplicate entry', mutate: (d) => { d.entries = [entry(), entry()]; }, code: 'DUPLICATE_ENTRY' },
  ];

  for (const { name, mutate, code } of fatalCases) {
    it(`is UNUSABLE (${code}) when the document is ${name}`, () => {
      const root = tempDataRoot();
      if (name === 'not JSON') {
        writeEvidence(root, '{not json');
      } else if (name === 'not an object') {
        writeEvidence(root, [entry()]);
      } else {
        const doc = validDoc();
        mutate(doc);
        writeEvidence(root, doc);
      }
      const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
      expect(result.state).toBe('UNUSABLE');
      if (result.state !== 'UNUSABLE') throw new Error('unreachable');
      expect(result.issues.some((i) => i.code === code)).toBe(true);
      // Raw file content is never echoed into an issue.
      for (const i of result.issues) expect(i.detail).not.toContain('{');
    });
  }

  it('is UNUSABLE when the read instant itself is not a parseable instant', () => {
    const result = loadCurrentListingEvidence({ asOf: 'not-a-time', dataRoot: tempDataRoot(), env: {} });
    expect(result.state).toBe('UNUSABLE');
    if (result.state !== 'UNUSABLE') throw new Error('unreachable');
    expect(result.issues[0]!.code).toBe('AS_OF_INVALID');
  });
});

describe('current listing evidence — request-identity selection', () => {
  it('returns the stored identity verbatim when the evidence file is ABSENT', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: { state: 'ABSENT', path: '/unused' },
    });
    expect(decision).toEqual({ kind: 'UNCHANGED', reason: 'EVIDENCE_ABSENT', securityId: STORED_EQ });
  });

  it('returns the stored identity verbatim when the evidence file is UNUSABLE (fail closed)', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: { state: 'UNUSABLE', path: '/unused', issues: [] },
    });
    expect(decision).toEqual({ kind: 'UNCHANGED', reason: 'EVIDENCE_UNUSABLE', securityId: STORED_EQ });
  });

  it('never guesses when the segment is unresolved', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: null,
      evidence: usable([entry()]),
    });
    expect(decision).toEqual({ kind: 'UNCHANGED', reason: 'SEGMENT_UNRESOLVED', securityId: STORED_EQ });
  });

  it('leaves a null or unparseable stored identity exactly as the revision holds it', () => {
    const nullDecision = selectQuoteSecurityId({
      storedSecurityId: null,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry()]),
    });
    expect(nullDecision).toEqual({ kind: 'UNCHANGED', reason: 'STORED_IDENTITY_UNPARSEABLE', securityId: null });

    const junk = selectQuoteSecurityId({
      storedSecurityId: 'NOT-A-D114-IDENTITY',
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry()]),
    });
    expect(junk).toEqual({ kind: 'UNCHANGED', reason: 'STORED_IDENTITY_UNPARSEABLE', securityId: 'NOT-A-D114-IDENTITY' });
  });

  it('EQ-only: an in-force EQ entry leaves the stored EQ identity unchanged', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ series: 'EQ' })]),
    });
    expect(decision).toEqual({ kind: 'UNCHANGED', reason: 'CURRENT_SERIES_MATCHES_STORED', securityId: STORED_EQ });
  });

  it('verified BE-only: in-force BE evidence retires the stored EQ identity for the request', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ series: 'BE' })]),
    });
    expect(decision).toEqual({
      kind: 'TRANSITIONED',
      reason: 'CURRENT_SERIES_DIFFERS',
      securityId: `ISIN:${ISIN}:BE`,
      storedSeries: 'EQ',
      currentSeries: 'BE',
    });
  });

  it('rollback to EQ: in-force EQ evidence retires a persisted BE identity', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_BE,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ series: 'EQ' })]),
    });
    expect(decision).toEqual({
      kind: 'TRANSITIONED',
      reason: 'CURRENT_SERIES_DIFFERS',
      securityId: `ISIN:${ISIN}:EQ`,
      storedSeries: 'BE',
      currentSeries: 'EQ',
    });
  });

  it('coexistence/ambiguity: two distinct series in force at the read date are both withheld', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ series: 'EQ' }), entry({ series: 'BE' })]),
    });
    expect(decision).toEqual({ kind: 'UNCHANGED', reason: 'AMBIGUOUS_CURRENT_ENTRIES', securityId: STORED_EQ });
  });

  it('wrong ISIN: evidence for another ISIN never speaks for this holding', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ isin: OTHER_ISIN })]),
    });
    expect(decision).toEqual({ kind: 'UNCHANGED', reason: 'NO_EVIDENCE_ENTRY', securityId: STORED_EQ });
  });

  it('wrong venue: an NSE segment consults only NSE entries (and vice versa)', () => {
    const nseHolding = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ exchange: 'BSE', series: 'A' })]),
    });
    expect(nseHolding).toEqual({ kind: 'UNCHANGED', reason: 'NO_EVIDENCE_ENTRY', securityId: STORED_EQ });

    const bseHolding = selectQuoteSecurityId({
      storedSecurityId: `ISIN:${ISIN}:A`,
      exchangeSegment: 'BSE_EQ',
      evidence: usable([entry({ exchange: 'NSE', series: 'BE' })]),
    });
    expect(bseHolding).toEqual({ kind: 'UNCHANGED', reason: 'NO_EVIDENCE_ENTRY', securityId: `ISIN:${ISIN}:A` });
  });

  it('outdated evidence: a window that closed before the read date is not in force', () => {
    const closed = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ series: 'BE', effectiveFrom: '2026-11-01', effectiveTo: '2026-12-16' })]),
    });
    expect(closed).toEqual({ kind: 'UNCHANGED', reason: 'NO_ENTRY_IN_FORCE', securityId: STORED_EQ });

    const notYet = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ series: 'BE', effectiveFrom: '2026-12-18', effectiveTo: null })]),
    });
    expect(notYet).toEqual({ kind: 'UNCHANGED', reason: 'NO_ENTRY_IN_FORCE', securityId: STORED_EQ });
  });

  it('a dated succession resolves exactly: the window covering the read date decides', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([
        entry({ series: 'EQ', effectiveFrom: '2026-01-01', effectiveTo: '2026-12-16' }),
        entry({ series: 'BE', effectiveFrom: '2026-12-17', effectiveTo: null }),
      ]),
    });
    expect(decision.kind).toBe('TRANSITIONED');
    if (decision.kind !== 'TRANSITIONED') throw new Error('unreachable');
    expect(decision.securityId).toBe(`ISIN:${ISIN}:BE`);
  });

  it('same-series overlapping windows are not a conflict', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([
        entry({ series: 'EQ', effectiveFrom: '2026-01-01', effectiveTo: '2026-12-31' }),
        entry({ series: 'EQ', effectiveFrom: '2026-12-10', effectiveTo: null }),
      ]),
    });
    expect(decision).toEqual({ kind: 'UNCHANGED', reason: 'CURRENT_SERIES_MATCHES_STORED', securityId: STORED_EQ });
  });
});
