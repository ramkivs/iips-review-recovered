/**
 * NSE series transition — the evidence-backed current-listing input (unit matrix).
 *
 * WHAT THESE TESTS ESTABLISH
 *   1. The documented path is the only path: dataRoot > IIPS_DATA_DIR > <cwd>/.iips-data,
 *      fixed file name, never configurable to an arbitrary file.
 *   2. Four outcomes, never a third blurred into another: ABSENT (never configured → no
 *      effect at all), USABLE, STALE (entries still known → covered identities withheld),
 *      UNUSABLE (structural defect → the explicit withhold-all-resolved-identities policy).
 *      Defaults are never substituted for a defective file, and a defect never degrades
 *      into "no control".
 *   3. The evidence contract: every claim carries an evidenceRef and an evidenceDigest
 *      tying it to retained authoritative exchange material; both are validated, the
 *      digest is normalized, and the file's own sha256 is carried for the response.
 *   4. Selection transitions ONLY on affirmative, in-force evidence for the holding's own
 *      (ISIN, exchange) — and WITHHOLDS (never silently allows the old side) when the file
 *      governs the identity but cannot attest one current series. Effective windows are
 *      exchange-local (Asia/Kolkata) dates.
 *   5. Dispatch-time enforcement: expiry, exchange-local date flips and build-time
 *      withholds refuse at the instant of dispatch; ABSENT and ungoverned identities are
 *      never constrained.
 *
 * Fictional fixtures only. No holding identity from any real portfolio appears here.
 *
 * @vitest-environment node
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import {
  CURRENT_LISTING_EVIDENCE_FILE_NAME,
  CURRENT_LISTING_EVIDENCE_SCHEMA,
  buildEvidenceDisclosure,
  evaluateEvidenceDispatch,
  exchangeLocalDate,
  loadCurrentListingEvidence,
  resolveCurrentListingEvidenceMarkerPath,
  resolveCurrentListingEvidencePath,
  selectQuoteSecurityId,
  withEvidenceDispatchPolicy,
  type CurrentListingEvidenceEntry,
  type CurrentListingEvidenceLoad,
  type EvidenceDispatchRecord,
} from './currentListingEvidence';
import { identityKeyOf, type ValuationReaderCall, type ValuationReaders } from './portfolioValuationReaders';

const AS_OF = '2026-12-17T04:20:16.522Z';
const AS_OF_DATE = '2026-12-17';

/** The held fictional subject of these tests (a valid Indian ISIN, not from any portfolio). */
const ISIN = 'INE415A01038';
/** A different valid ISIN — the "wrong ISIN" foil. */
const OTHER_ISIN = 'INE000000005';

const STORED_EQ = `ISIN:${ISIN}:EQ`;
const STORED_BE = `ISIN:${ISIN}:BE`;

const EVIDENCE_REF = 'exchange-circular-2026-12-16/segment-notice-42';
const EVIDENCE_DIGEST = 'a'.repeat(64);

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
    evidenceRef: EVIDENCE_REF,
    evidenceDigest: EVIDENCE_DIGEST,
    ...overrides,
  };
}

function usable(entries: readonly CurrentListingEvidenceEntry[], asOfDate = AS_OF_DATE): CurrentListingEvidenceLoad {
  return {
    state: 'USABLE',
    path: '/unused/in/current-listing-evidence.json',
    digest: 'd'.repeat(64),
    retrievedAt: '2026-12-16T10:00:00.000Z',
    validUntil: '2026-12-31T23:59:59.000Z',
    asOfDate,
    entries,
  };
}

function stale(entries: readonly CurrentListingEvidenceEntry[], asOfDate = AS_OF_DATE): CurrentListingEvidenceLoad {
  return {
    state: 'STALE',
    path: '/unused/in/current-listing-evidence.json',
    digest: 'e'.repeat(64),
    retrievedAt: '2026-12-15T10:00:00.000Z',
    validUntil: '2026-12-16T12:00:00.000Z',
    asOfDate,
    entries,
    issues: [
      { code: 'EVIDENCE_STALE', subject: 'FILE', detail: 'the read instant is past validUntil; the evidence is no longer attested as current.' },
    ],
  };
}

function unusable(): CurrentListingEvidenceLoad {
  return { state: 'UNUSABLE', path: '/unused/in/current-listing-evidence.json', digest: 'f'.repeat(64), issues: [] };
}

function recordFor(
  evidence: CurrentListingEvidenceLoad,
  options: { readonly stored?: string; readonly segment?: 'NSE_EQ' | 'BSE_EQ' | null; readonly ordinal?: number } = {},
): EvidenceDispatchRecord {
  const stored = options.stored ?? STORED_EQ;
  const segment = options.segment ?? 'NSE_EQ';
  return {
    decision: selectQuoteSecurityId({ storedSecurityId: stored, exchangeSegment: segment, evidence }),
    evidence,
    storedSecurityId: stored,
    exchangeSegment: segment,
    ordinals: [options.ordinal ?? 0],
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

  it('loads a valid document as USABLE with provenance intact and the file digest', () => {
    const root = tempDataRoot();
    const doc = validDoc([entry({ isin: ISIN.toLowerCase() })]);
    writeEvidence(root, doc);
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(result.state).toBe('USABLE');
    if (result.state !== 'USABLE') throw new Error('unreachable');
    expect(result.asOfDate).toBe(AS_OF_DATE);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]!.isin).toBe(ISIN);
    expect(result.entries[0]!.series).toBe('BE');
    expect(result.entries[0]!.evidenceRef).toBe(EVIDENCE_REF);
    expect(result.entries[0]!.evidenceDigest).toBe(EVIDENCE_DIGEST);
    // The disclosed digest is the sha256 of the exact file bytes.
    expect(result.digest).toBe(createHash('sha256').update(JSON.stringify(doc)).digest('hex'));
  });

  it('normalizes an uppercase evidenceDigest to lowercase', () => {
    const root = tempDataRoot();
    writeEvidence(root, validDoc([entry({ evidenceDigest: EVIDENCE_DIGEST.toUpperCase() })]));
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(result.state).toBe('USABLE');
    if (result.state !== 'USABLE') throw new Error('unreachable');
    expect(result.entries[0]!.evidenceDigest).toBe(EVIDENCE_DIGEST);
  });

  it('is STALE (not UNUSABLE) when only the validity window has lapsed — entries stay known', () => {
    const root = tempDataRoot();
    writeEvidence(root, { ...validDoc(), validUntil: '2026-12-16T12:00:00.000Z' });
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(result.state).toBe('STALE');
    if (result.state !== 'STALE') throw new Error('unreachable');
    expect(result.entries).toHaveLength(1);
    expect(result.issues.some((i) => i.code === 'EVIDENCE_STALE')).toBe(true);
    expect(result.digest).toMatch(/^[0-9a-f]{64}$/);
  });

  const fatalCases: readonly { readonly name: string; readonly mutate?: (doc: Record<string, unknown>) => void; readonly raw?: string; readonly code: string }[] = [
    { name: 'not JSON', raw: '{not json', code: 'NOT_JSON' },
    { name: 'not an object', raw: '[]', code: 'NOT_AN_OBJECT' },
    { name: 'wrong schema', mutate: (d) => { d.schema = 'other/v1'; }, code: 'SCHEMA_UNSUPPORTED' },
    { name: 'missing retrievedAt', mutate: (d) => { delete d.retrievedAt; }, code: 'RETRIEVED_AT_MISSING' },
    { name: 'retrievedAt in the future', mutate: (d) => { d.retrievedAt = '2026-12-18T00:00:00.000Z'; }, code: 'RETRIEVED_AT_IN_FUTURE' },
    { name: 'missing validUntil', mutate: (d) => { delete d.validUntil; }, code: 'VALID_UNTIL_MISSING' },
    { name: 'inverted valid window', mutate: (d) => { d.validUntil = '2026-12-01T00:00:00.000Z'; }, code: 'VALID_WINDOW_INVERTED' },
    { name: 'entries not an array', mutate: (d) => { d.entries = 'nope'; }, code: 'ENTRIES_INVALID' },
    { name: 'entry is not an object', mutate: (d) => { d.entries = ['nope']; }, code: 'ENTRY_INVALID' },
    { name: 'entry ISIN invalid', mutate: (d) => { d.entries = [entry({ isin: 'INE123456789' })]; }, code: 'ENTRY_ISIN_INVALID' },
    { name: 'entry exchange invalid', mutate: (d) => { d.entries = [entry({ exchange: 'NYSE' as 'NSE' })]; }, code: 'ENTRY_EXCHANGE_INVALID' },
    { name: 'entry series not published for the exchange', mutate: (d) => { d.entries = [entry({ exchange: 'BSE', series: 'BE' })]; }, code: 'ENTRY_SERIES_INVALID' },
    { name: 'entry effectiveFrom malformed', mutate: (d) => { d.entries = [entry({ effectiveFrom: '01-12-2026' })]; }, code: 'ENTRY_EFFECTIVE_FROM_INVALID' },
    { name: 'entry window inverted', mutate: (d) => { d.entries = [entry({ effectiveFrom: '2026-12-10', effectiveTo: '2026-12-01' })]; }, code: 'ENTRY_WINDOW_INVERTED' },
    { name: 'entry has no evidenceRef', mutate: (d) => { const e = entry() as Record<string, unknown>; delete e.evidenceRef; d.entries = [e]; }, code: 'ENTRY_EVIDENCE_REF_INVALID' },
    { name: 'entry evidenceRef carries a control character', mutate: (d) => { d.entries = [entry({ evidenceRef: 'ref\u0007with-control' })]; }, code: 'ENTRY_EVIDENCE_REF_INVALID' },
    { name: 'entry evidenceDigest is not a sha256 hex digest', mutate: (d) => { d.entries = [entry({ evidenceDigest: 'not-a-digest' })]; }, code: 'ENTRY_EVIDENCE_DIGEST_INVALID' },
    { name: 'entry evidenceDigest is missing', mutate: (d) => { const e = entry() as Record<string, unknown>; delete e.evidenceDigest; d.entries = [e]; }, code: 'ENTRY_EVIDENCE_DIGEST_INVALID' },
    { name: 'duplicate entry', mutate: (d) => { d.entries = [entry(), entry()]; }, code: 'DUPLICATE_ENTRY' },
  ];

  for (const { name, mutate, raw, code } of fatalCases) {
    it(`is UNUSABLE (${code}) when the document is ${name}`, () => {
      const root = tempDataRoot();
      if (raw !== undefined) {
        writeEvidence(root, raw);
      } else {
        const doc = validDoc();
        mutate?.(doc);
        writeEvidence(root, doc);
      }
      const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
      expect(result.state).toBe('UNUSABLE');
      if (result.state !== 'UNUSABLE') throw new Error('unreachable');
      expect(result.issues.some((i) => i.code === code)).toBe(true);
      // Raw file content is never echoed into an issue.
      for (const i of result.issues) expect(i.detail).not.toContain('{');
      // A defective file still yields its byte digest, bound to this version of the control.
      if (result.digest !== null) expect(result.digest).toMatch(/^[0-9a-f]{64}$/);
    });
  }

  it('is UNUSABLE when the read instant itself is not a parseable instant', () => {
    const result = loadCurrentListingEvidence({ asOf: 'not-a-time', dataRoot: tempDataRoot(), env: {} });
    expect(result.state).toBe('UNUSABLE');
    if (result.state !== 'UNUSABLE') throw new Error('unreachable');
    expect(result.issues[0]!.code).toBe('AS_OF_INVALID');
  });
});

describe('current listing evidence — exchange-local effective dates (Asia/Kolkata)', () => {
  it('converts an instant to the NSE/BSE listing date, not the UTC date', () => {
    // 19:30Z is already next-day 01:30 IST; 18:29Z is 23:59 IST the same day.
    expect(exchangeLocalDate(Date.parse('2026-12-16T19:30:00Z'))).toBe('2026-12-17');
    expect(exchangeLocalDate(Date.parse('2026-12-16T18:29:00Z'))).toBe('2026-12-16');
  });

  it('decides the read date on the exchange-local calendar, so a window opening at IST midnight is in force', () => {
    const root = tempDataRoot();
    // Read instant: 2026-12-16T19:30Z — UTC date 12-16, exchange-local date 12-17.
    writeEvidence(root, validDoc([entry({ series: 'BE', effectiveFrom: '2026-12-17', effectiveTo: null })]));
    const result = loadCurrentListingEvidence({ asOf: '2026-12-16T19:30:00.000Z', dataRoot: root, env: {} });
    expect(result.state).toBe('USABLE');
    if (result.state !== 'USABLE') throw new Error('unreachable');
    expect(result.asOfDate).toBe('2026-12-17');
    const decision = selectQuoteSecurityId({ storedSecurityId: STORED_EQ, exchangeSegment: 'NSE_EQ', evidence: result });
    expect(decision.kind).toBe('TRANSITIONED');
  });
});

describe('current listing evidence — request-identity selection', () => {
  it('returns the stored identity verbatim, ungoverned, when the evidence file is ABSENT', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: { state: 'ABSENT', path: '/unused' },
    });
    expect(decision).toEqual({ kind: 'UNCHANGED', reason: 'EVIDENCE_ABSENT', securityId: STORED_EQ, governed: false });
  });

  it('WITHHOLDS every resolvable identity when the file is structurally UNUSABLE (explicit policy)', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: unusable(),
    });
    expect(decision).toEqual({ kind: 'WITHHELD', reason: 'EVIDENCE_UNUSABLE', securityId: STORED_EQ, governed: true });
  });

  it('never guesses when the segment is unresolved', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: null,
      evidence: usable([entry()]),
    });
    expect(decision).toEqual({ kind: 'UNCHANGED', reason: 'SEGMENT_UNRESOLVED', securityId: STORED_EQ, governed: false });
  });

  it('leaves a null or unparseable stored identity exactly as the revision holds it', () => {
    const nullDecision = selectQuoteSecurityId({
      storedSecurityId: null,
      exchangeSegment: 'NSE_EQ',
      evidence: unusable(),
    });
    expect(nullDecision).toEqual({ kind: 'UNCHANGED', reason: 'STORED_IDENTITY_UNPARSEABLE', securityId: null, governed: false });

    const junk = selectQuoteSecurityId({
      storedSecurityId: 'NOT-A-D114-IDENTITY',
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry()]),
    });
    expect(junk).toEqual({ kind: 'UNCHANGED', reason: 'STORED_IDENTITY_UNPARSEABLE', securityId: 'NOT-A-D114-IDENTITY', governed: false });
  });

  it('EQ-only: an in-force EQ entry leaves the stored EQ identity unchanged but governed', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ series: 'EQ' })]),
    });
    expect(decision).toEqual({
      kind: 'UNCHANGED',
      reason: 'CURRENT_SERIES_MATCHES_STORED',
      securityId: STORED_EQ,
      governed: true,
    });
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
      governed: true,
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
      governed: true,
    });
  });

  it('coexistence/ambiguity: two distinct series in force are both WITHHELD, never chosen between', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ series: 'EQ' }), entry({ series: 'BE' })]),
    });
    expect(decision).toEqual({
      kind: 'WITHHELD',
      reason: 'AMBIGUOUS_CURRENT_ENTRIES',
      securityId: STORED_EQ,
      governed: true,
    });
  });

  it('expired evidence: a covered identity is WITHHELD, an uncovered one is untouched', () => {
    const covered = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: stale([entry({ series: 'EQ' })]),
    });
    expect(covered).toEqual({ kind: 'WITHHELD', reason: 'EVIDENCE_STALE', securityId: STORED_EQ, governed: true });

    const uncovered = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: stale([entry({ isin: OTHER_ISIN })]),
    });
    expect(uncovered).toEqual({ kind: 'UNCHANGED', reason: 'NO_EVIDENCE_ENTRY', securityId: STORED_EQ, governed: false });
  });

  it('a window that closed before the read date leaves the governed identity WITHHELD', () => {
    const closed = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ series: 'BE', effectiveFrom: '2026-11-01', effectiveTo: '2026-12-16' })]),
    });
    expect(closed).toEqual({ kind: 'WITHHELD', reason: 'NO_ENTRY_IN_FORCE', securityId: STORED_EQ, governed: true });

    const notYet = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ series: 'BE', effectiveFrom: '2026-12-18', effectiveTo: null })]),
    });
    expect(notYet).toEqual({ kind: 'WITHHELD', reason: 'NO_ENTRY_IN_FORCE', securityId: STORED_EQ, governed: true });
  });

  it('wrong ISIN: evidence for another ISIN never speaks for this holding (ungoverned)', () => {
    const decision = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ isin: OTHER_ISIN })]),
    });
    expect(decision).toEqual({ kind: 'UNCHANGED', reason: 'NO_EVIDENCE_ENTRY', securityId: STORED_EQ, governed: false });
  });

  it('wrong venue: an NSE segment consults only NSE entries (and vice versa)', () => {
    const nseHolding = selectQuoteSecurityId({
      storedSecurityId: STORED_EQ,
      exchangeSegment: 'NSE_EQ',
      evidence: usable([entry({ exchange: 'BSE', series: 'A' })]),
    });
    expect(nseHolding).toEqual({ kind: 'UNCHANGED', reason: 'NO_EVIDENCE_ENTRY', securityId: STORED_EQ, governed: false });

    const bseHolding = selectQuoteSecurityId({
      storedSecurityId: `ISIN:${ISIN}:A`,
      exchangeSegment: 'BSE_EQ',
      evidence: usable([entry({ exchange: 'NSE', series: 'BE' })]),
    });
    expect(bseHolding).toEqual({ kind: 'UNCHANGED', reason: 'NO_EVIDENCE_ENTRY', securityId: `ISIN:${ISIN}:A`, governed: false });
  });

  it('a dated succession resolves exactly: the window covering the exchange-local read date decides', () => {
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
    expect(decision).toEqual({
      kind: 'UNCHANGED',
      reason: 'CURRENT_SERIES_MATCHES_STORED',
      securityId: STORED_EQ,
      governed: true,
    });
  });

});

describe('current listing evidence — dispatch-time enforcement', () => {
  const T0 = Date.parse(AS_OF);

  it('allows everything when the feature was never configured (ABSENT)', () => {
    const verdict = evaluateEvidenceDispatch({
      record: recordFor({ state: 'ABSENT', path: '/unused' }),
      nowMs: T0 + 30 * 24 * 60 * 60 * 1000,
    });
    expect(verdict).toEqual({ allow: true });
  });

  it('refuses a structurally UNUSABLE control at dispatch', () => {
    const verdict = evaluateEvidenceDispatch({ record: recordFor(unusable()), nowMs: T0 });
    expect(verdict).toEqual({ allow: false, code: 'EVIDENCE_UNUSABLE' });
  });

  it('refuses a build-time WITHHOLD with its own reason', () => {
    const ambiguous = recordFor(usable([entry({ series: 'EQ' }), entry({ series: 'BE' })]));
    expect(evaluateEvidenceDispatch({ record: ambiguous, nowMs: T0 })).toEqual({ allow: false, code: 'EVIDENCE_AMBIGUOUS' });

    const staleRecord = recordFor(stale([entry({ series: 'EQ' })]));
    expect(evaluateEvidenceDispatch({ record: staleRecord, nowMs: T0 })).toEqual({ allow: false, code: 'EVIDENCE_STALE' });
  });

  it('never constrains an identity the file does not govern, even past validUntil', () => {
    const evidence = usable([entry({ isin: OTHER_ISIN })]);
    const record = recordFor(evidence);
    expect(record.decision.kind).toBe('UNCHANGED');
    expect(evaluateEvidenceDispatch({ record, nowMs: T0 + 365 * 24 * 60 * 60 * 1000 })).toEqual({ allow: true });
  });

  it('allows a governed identity while the evidence is still in force at the dispatch instant', () => {
    const record = recordFor(usable([entry({ series: 'EQ' })]));
    expect(evaluateEvidenceDispatch({ record, nowMs: T0 + 1000 })).toEqual({ allow: true });
  });

  it('refuses EVIDENCE_EXPIRED when the read outlives validUntil before a later dispatch', () => {
    const record = recordFor(usable([entry({ series: 'EQ' })])); // validUntil 2026-12-31
    const afterExpiry = Date.parse('2027-01-01T00:00:00.000Z');
    expect(evaluateEvidenceDispatch({ record, nowMs: afterExpiry })).toEqual({ allow: false, code: 'EVIDENCE_EXPIRED' });
  });

  it('refuses EVIDENCE_CHANGED when an exchange-local date flip retires the selected identity', () => {
    // Build on 12-16 (IST): EQ window still in force → dispatch EQ. At 12-17 (IST) the EQ
    // window has closed and BE has opened, so the old identity may no longer be sent.
    const evidence = usable(
      [
        entry({ series: 'EQ', effectiveFrom: '2026-01-01', effectiveTo: '2026-12-16' }),
        entry({ series: 'BE', effectiveFrom: '2026-12-17', effectiveTo: null }),
      ],
      '2026-12-16',
    );
    const record = recordFor(evidence);
    expect(record.decision.kind).toBe('UNCHANGED');
    // Build instant on the exchange-local date 12-16 (12:00Z = 17:30 IST).
    const buildIst = Date.parse('2026-12-16T12:00:00.000Z');
    expect(evaluateEvidenceDispatch({ record, nowMs: buildIst })).toEqual({ allow: true });
    const nextDayIst = Date.parse('2026-12-17T04:00:00.000Z');
    expect(evaluateEvidenceDispatch({ record, nowMs: nextDayIst })).toEqual({ allow: false, code: 'EVIDENCE_CHANGED' });
  });

  it('refuses with the fresh withheld reason when the date flip empties the in-force set', () => {
    const evidence = usable([entry({ series: 'EQ', effectiveFrom: '2026-01-01', effectiveTo: '2026-12-16' })], '2026-12-16');
    const record = recordFor(evidence);
    const buildIst = Date.parse('2026-12-16T12:00:00.000Z');
    expect(evaluateEvidenceDispatch({ record, nowMs: buildIst })).toEqual({ allow: true });
    const nextDayIst = Date.parse('2026-12-17T04:00:00.000Z');
    expect(evaluateEvidenceDispatch({ record, nowMs: nextDayIst })).toEqual({ allow: false, code: 'EVIDENCE_NOT_IN_FORCE' });
  });

  it('keeps allowing a transitioned identity across a date flip when the window stays open', () => {
    const record = recordFor(usable([entry({ series: 'BE', effectiveFrom: '2026-12-01', effectiveTo: null })]));
    expect(record.decision.kind).toBe('TRANSITIONED');
    expect(evaluateEvidenceDispatch({ record, nowMs: T0 })).toEqual({ allow: true });
    // A genuine exchange-local date flip (12-17 → 12-18): the window is open-ended, so the
    // re-selection returns the same identity and the dispatch still stands.
    const flipIst = Date.parse('2026-12-18T04:00:00.000Z');
    expect(exchangeLocalDate(flipIst)).toBe('2026-12-18');
    expect(evaluateEvidenceDispatch({ record, nowMs: flipIst })).toEqual({ allow: true });
  });
});

describe('current listing evidence — response disclosure', () => {
  it('carries state, file digest, decision time and issues — and never a path or reference', () => {
    const disclosure = buildEvidenceDisclosure({
      evidence: unusable(),
      decidedAt: AS_OF,
      rows: [],
    });
    expect(disclosure.state).toBe('UNUSABLE');
    expect(disclosure.digest).toBe('f'.repeat(64));
    expect(disclosure.decidedAt).toBe(AS_OF);
    expect(Object.keys(disclosure)).not.toContain('path');
    expect(JSON.stringify(disclosure)).not.toContain('/unused');
    expect(JSON.stringify(disclosure)).not.toContain(EVIDENCE_REF);
  });

  it('is a minimal ABSENT block with a null digest', () => {
    const disclosure = buildEvidenceDisclosure({ evidence: { state: 'ABSENT', path: '/unused' }, decidedAt: AS_OF, rows: [] });
    expect(disclosure).toEqual({ state: 'ABSENT', digest: null, decidedAt: AS_OF, issues: [], rows: [] });
  });

  it('copies only the row decisions it is given', () => {
    const disclosure = buildEvidenceDisclosure({
      evidence: usable([entry()]),
      decidedAt: AS_OF,
      rows: [{ ordinal: 3, decision: 'WITHHELD', reason: 'AMBIGUOUS_CURRENT_ENTRIES', detail: 'fixed', securityId: STORED_EQ }],
    });
    expect(disclosure.rows).toHaveLength(1);
    expect(disclosure.rows[0]!.ordinal).toBe(3);
    expect(disclosure.issues).toEqual([]);
  });
});

describe('current listing evidence — durable enablement (the marker)', () => {
  function evidenceDir(root: string): string {
    return join(resolve(root), 'investment', 'identity');
  }

  it('writes the enablement marker when a regular evidence file is first seen', () => {
    const root = tempDataRoot();
    writeEvidence(root, validDoc());
    const markerPath = resolveCurrentListingEvidenceMarkerPath(root, {});
    expect(existsSync(markerPath)).toBe(false);
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(result.state).toBe('USABLE');
    expect(existsSync(markerPath)).toBe(true);
  });

  it('a deleted evidence file after enablement is UNUSABLE (fail closed), never ABSENT', () => {
    const root = tempDataRoot();
    writeEvidence(root, validDoc());
    expect(loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} }).state).toBe('USABLE');
    rmSync(join(evidenceDir(root), CURRENT_LISTING_EVIDENCE_FILE_NAME));
    // A later read (fresh call, as after a process restart) must not fall back to the
    // never-configured path — that would silently re-dispatch the stored identity.
    const later = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(later.state).toBe('UNUSABLE');
    if (later.state !== 'UNUSABLE') throw new Error('unreachable');
    expect(later.issues.some((i) => i.code === 'EVIDENCE_FILE_MISSING')).toBe(true);
    expect(later.digest).toBeNull();
  });

  it('a dangling evidence symlink is its own fail-closed outcome (EVIDENCE_LINK_DANGLING), never ABSENT', () => {
    const root = tempDataRoot();
    writeEvidence(root, validDoc());
    expect(loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} }).state).toBe('USABLE');
    const filePath = join(evidenceDir(root), CURRENT_LISTING_EVIDENCE_FILE_NAME);
    rmSync(filePath);
    symlinkSync(join(evidenceDir(root), 'no-such-target.json'), filePath);
    const later = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(later.state).toBe('UNUSABLE');
    if (later.state !== 'UNUSABLE') throw new Error('unreachable');
    expect(later.issues.some((i) => i.code === 'EVIDENCE_LINK_DANGLING')).toBe(true);
  });

  it('a dangling symlink with NO marker (never enabled) still fails closed, not ABSENT', () => {
    const root = tempDataRoot();
    const filePath = join(evidenceDir(root), CURRENT_LISTING_EVIDENCE_FILE_NAME);
    mkdirSync(evidenceDir(root), { recursive: true });
    symlinkSync(join(evidenceDir(root), 'no-such-target.json'), filePath);
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(result.state).toBe('UNUSABLE');
    if (result.state !== 'UNUSABLE') throw new Error('unreachable');
    expect(result.issues.some((i) => i.code === 'EVIDENCE_LINK_DANGLING')).toBe(true);
  });

  it('refuses to write through a symlink occupying the marker path — the target is never clobbered', () => {
    const root = tempDataRoot();
    writeEvidence(root, validDoc());
    const sentinel = join(evidenceDir(root), 'sentinel.txt');
    writeFileSync(sentinel, 'untouched-payload', 'utf8');
    symlinkSync(sentinel, resolveCurrentListingEvidenceMarkerPath(root, {}));
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(result.state).toBe('UNUSABLE');
    if (result.state !== 'UNUSABLE') throw new Error('unreachable');
    expect(result.issues.some((i) => i.code === 'EVIDENCE_MARKER_WRITE_FAILED')).toBe(true);
    // No write was attempted through the link: the target still holds its own bytes.
    expect(readFileSync(sentinel, 'utf8')).toBe('untouched-payload');
  });

  it('a marker that CANNOT be written fails the load observably (never best-effort)', () => {
    const root = tempDataRoot();
    writeEvidence(root, validDoc());
    // Occupy the marker path with a directory: writeFileSync cannot replace it.
    mkdirSync(resolveCurrentListingEvidenceMarkerPath(root, {}));
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(result.state).toBe('UNUSABLE');
    if (result.state !== 'UNUSABLE') throw new Error('unreachable');
    expect(result.issues.some((i) => i.code === 'EVIDENCE_MARKER_WRITE_FAILED')).toBe(true);
  });

  it('missing evidence after a FAILED marker write is still not ABSENT (restart-safe)', () => {
    const root = tempDataRoot();
    writeEvidence(root, validDoc());
    mkdirSync(resolveCurrentListingEvidenceMarkerPath(root, {})); // write would fail
    expect(
      loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} }).state,
    ).toBe('UNUSABLE');
    rmSync(join(evidenceDir(root), CURRENT_LISTING_EVIDENCE_FILE_NAME));
    // A later read (fresh call / restarted process): the non-file marker still proves
    // something was configured here — the never-configured path stays closed.
    const later = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(later.state).toBe('UNUSABLE');
    if (later.state !== 'UNUSABLE') throw new Error('unreachable');
    expect(later.issues.some((i) => i.code === 'EVIDENCE_FILE_MISSING')).toBe(true);
  });

  it('an access error on the control path is UNUSABLE (EVIDENCE_ACCESS_ERROR), never ABSENT', () => {
    // A path segment with a NUL byte makes lstat throw a non-ENOENT error — the probe
    // must classify it as "cannot tell", not as "not there".
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: 'bad\u0000root', env: {} });
    expect(result.state).toBe('UNUSABLE');
    if (result.state !== 'UNUSABLE') throw new Error('unreachable');
    expect(result.issues.some((i) => i.code === 'EVIDENCE_ACCESS_ERROR')).toBe(true);
  });

  it('a genuinely never-enabled environment stays ABSENT and gains no marker', () => {
    const root = tempDataRoot();
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(result.state).toBe('ABSENT');
    expect(existsSync(resolveCurrentListingEvidenceMarkerPath(root, {}))).toBe(false);
  });
});

describe('current listing evidence — validity policy', () => {
  it('rejects an attestation window longer than 90 days after retrieval (UNUSABLE)', () => {
    const root = tempDataRoot();
    writeEvidence(root, {
      ...validDoc(),
      retrievedAt: '2026-01-01T00:00:00.000Z',
      validUntil: '2026-05-01T00:00:00.000Z',
    });
    const result = loadCurrentListingEvidence({ asOf: AS_OF, dataRoot: root, env: {} });
    expect(result.state).toBe('UNUSABLE');
    if (result.state !== 'UNUSABLE') throw new Error('unreachable');
    expect(result.issues.some((i) => i.code === 'VALID_WINDOW_EXCESSIVE')).toBe(true);
  });
});

describe('current listing evidence — dispatch guard: fail closed and post-read admissibility', () => {
  const T0 = Date.parse(AS_OF);
  const SCOPE = { companyId: `ISIN:${ISIN}`, securityId: STORED_EQ, exchangeSegment: 'NSE_EQ' as const };
  const SCOPE_KEY = identityKeyOf(SCOPE);

  function stubBase(params: {
    readonly readQuote: ValuationReaders['readers']['readQuote'];
    readonly readFreshness?: ValuationReaders['readers']['readFreshness'];
    readonly calls?: readonly ValuationReaderCall[];
    readonly quoteDispatches?: number;
  }): ValuationReaders {
    return {
      readId: 'guard-stub-read',
      beginRead: () => {},
      entriesByIdentity: () => new Map(),
      readers: {
        now: () => new Date(T0),
        readQuote: params.readQuote,
        readFreshness: params.readFreshness ?? (async () => ({ ok: false, status: null }) as never),
      },
      diagnostics: () => ({
        calls: params.calls ?? [],
        quoteDispatches: params.quoteDispatches ?? 0,
        rateLimited: false,
        transportConfigured: true,
        transportFailureCode: null,
      }),
    };
  }

  const FRESHNESS_SCOPE = { domain: 'D01_QUOTES' as const, ...SCOPE, exchangeSegment: SCOPE.exchangeSegment };

  const goodReadQuote: ValuationReaders['readers']['readQuote'] = async () =>
    ({ ok: true, view: {} }) as never;

  it('a dispatch with NO guard record fails closed instead of falling through to the base reader', async () => {
    let baseCalls = 0;
    const base = stubBase({
      readQuote: async () => {
        baseCalls += 1;
        return goodReadQuote(SCOPE as never);
      },
    });
    const wrapped = withEvidenceDispatchPolicy(base, new Map(), { now: () => new Date(T0) });
    const outcome = await wrapped.readers.readQuote(SCOPE as never);
    expect(outcome).toMatchObject({ ok: false, code: 'EVIDENCE_RECORD_MISSING', dispatched: false, notAttempted: true });
    expect(baseCalls).toBe(0);
    const diagnostics = wrapped.diagnostics();
    expect(diagnostics.calls).toHaveLength(1);
    expect(diagnostics.calls[0]).toMatchObject({
      securityId: STORED_EQ,
      failureCode: 'EVIDENCE_RECORD_MISSING',
      dispatched: false,
      notAttempted: true,
    });
  });

  it('duplicate rows that disagree about the decision are refused conservatively', async () => {
    let baseCalls = 0;
    const base = stubBase({
      readQuote: async () => {
        baseCalls += 1;
        return goodReadQuote(SCOPE as never);
      },
    });
    const conflicted: EvidenceDispatchRecord = { ...recordFor(unusable()), conflict: true, ordinals: [0, 1] };
    const wrapped = withEvidenceDispatchPolicy(base, new Map([[SCOPE_KEY, conflicted]]), { now: () => new Date(T0) });
    const outcome = await wrapped.readers.readQuote(SCOPE as never);
    expect(outcome).toMatchObject({ ok: false, code: 'EVIDENCE_RECORD_CONFLICT', dispatched: false, notAttempted: true });
    expect(baseCalls).toBe(0);
  });

  it('an allowed identity passes through untouched and its diagnostics are unchanged', async () => {
    const call: ValuationReaderCall = {
      ...SCOPE,
      quoteOutcome: 'CURRENT',
      failureCode: null,
      dispatched: true,
      notAttempted: false,
      freshnessRead: true,
    };
    const base = stubBase({ readQuote: goodReadQuote, calls: [call], quoteDispatches: 1 });
    const record = recordFor(usable([entry({ series: 'EQ' })]));
    const wrapped = withEvidenceDispatchPolicy(base, new Map([[SCOPE_KEY, record]]), { now: () => new Date(T0) });
    const outcome = await wrapped.readers.readQuote(SCOPE as never);
    expect(outcome.ok).toBe(true);
    expect(wrapped.diagnostics()).toEqual(base.diagnostics());
  });

  it('a clock crossing validUntil DURING the quote discards the observation: dispatched, then refused', async () => {
    const clock = { tick: T0 };
    const baseCall: ValuationReaderCall = {
      ...SCOPE,
      quoteOutcome: 'CURRENT',
      failureCode: null,
      dispatched: true,
      notAttempted: false,
      freshnessRead: true,
    };
    const base = stubBase({
      readQuote: async () => {
        clock.tick = T0 + 10_000; // the read outlives validUntil (T0 + 5s) mid-call
        return goodReadQuote(SCOPE as never);
      },
      calls: [baseCall],
      quoteDispatches: 1,
    });
    const evidenceWithShortWindow: CurrentListingEvidenceLoad = {
      ...usable([entry({ series: 'EQ' })]),
      validUntil: '2026-12-17T04:20:21.522Z',
    };
    const record = recordFor(evidenceWithShortWindow);
    const wrapped = withEvidenceDispatchPolicy(base, new Map([[SCOPE_KEY, record]]), { now: () => new Date(clock.tick) });
    const outcome = await wrapped.readers.readQuote(SCOPE as never);
    expect(outcome).toMatchObject({ ok: false, code: 'EVIDENCE_EXPIRED', dispatched: true, notAttempted: false });
    const diagnostics = wrapped.diagnostics();
    // The base reader's CURRENT record must NOT survive as a served quote: it is replaced
    // by the truthful refusal, while quoteDispatches still proves the request was sent.
    expect(diagnostics.calls).toHaveLength(1);
    expect(diagnostics.calls[0]).toMatchObject({
      failureCode: 'EVIDENCE_EXPIRED',
      dispatched: true,
      notAttempted: false,
      freshnessRead: false,
    });
    expect(diagnostics.quoteDispatches).toBe(1);
  });

  it('a quote-stage discard SKIPS the freshness read entirely — the dispatched quote keeps its provenance', async () => {
    const clock = { tick: T0 };
    let freshnessCalls = 0;
    const baseCall: ValuationReaderCall = {
      ...SCOPE,
      quoteOutcome: 'CURRENT',
      failureCode: null,
      dispatched: true,
      notAttempted: false,
      freshnessRead: false,
    };
    const base = stubBase({
      readQuote: async () => {
        clock.tick = T0 + 10_000;
        return goodReadQuote(SCOPE as never);
      },
      readFreshness: async () => {
        freshnessCalls += 1;
        return { ok: true, status: {} } as never;
      },
      calls: [baseCall],
      quoteDispatches: 1,
    });
    const shortWindow: CurrentListingEvidenceLoad = {
      ...usable([entry({ series: 'EQ' })]),
      validUntil: '2026-12-17T04:20:21.522Z',
    };
    const record = recordFor(shortWindow);
    const wrapped = withEvidenceDispatchPolicy(base, new Map([[SCOPE_KEY, record]]), { now: () => new Date(clock.tick) });

    const quote = await wrapped.readers.readQuote(SCOPE as never);
    expect(quote).toMatchObject({ ok: false, code: 'EVIDENCE_EXPIRED', dispatched: true, notAttempted: false });

    // The engine would still ask for freshness after a dispatched refusal — the wrapper
    // answers without touching the base reader (zero local freshness work).
    const freshness = await wrapped.readers.readFreshness(FRESHNESS_SCOPE as never);
    expect(freshness).toMatchObject({ ok: false, code: 'EVIDENCE_EXPIRED' });
    expect(freshnessCalls).toBe(0);

    const diagnostics = wrapped.diagnostics();
    expect(diagnostics.calls).toHaveLength(1);
    expect(diagnostics.calls[0]).toMatchObject({
      failureCode: 'EVIDENCE_EXPIRED',
      dispatched: true,
      notAttempted: false,
      freshnessRead: false, // and this is now TRUE in fact: no freshness read happened
    });
    expect(diagnostics.quoteDispatches).toBe(1);
  });

  it('evidence expiring DURING the freshness read is discarded at the final admission point', async () => {
    const clock = { tick: T0 };
    const baseCall: ValuationReaderCall = {
      ...SCOPE,
      quoteOutcome: 'CURRENT',
      failureCode: null,
      dispatched: true,
      notAttempted: false,
      freshnessRead: false,
    };
    const base = stubBase({
      readQuote: goodReadQuote,
      readFreshness: async () => {
        clock.tick = T0 + 10_000; // expiry lands while freshness is in flight
        return { ok: true, status: {} } as never;
      },
      calls: [baseCall],
      quoteDispatches: 1,
    });
    const shortWindow: CurrentListingEvidenceLoad = {
      ...usable([entry({ series: 'EQ' })]),
      validUntil: '2026-12-17T04:20:21.522Z',
    };
    const record = recordFor(shortWindow);
    const wrapped = withEvidenceDispatchPolicy(base, new Map([[SCOPE_KEY, record]]), { now: () => new Date(clock.tick) });

    const quote = await wrapped.readers.readQuote(SCOPE as never);
    expect(quote.ok).toBe(true); // the quote itself was admissible
    const freshness = await wrapped.readers.readFreshness(FRESHNESS_SCOPE as never);
    expect(freshness).toMatchObject({ ok: false, code: 'EVIDENCE_EXPIRED' });

    const diagnostics = wrapped.diagnostics();
    expect(diagnostics.calls).toHaveLength(1);
    expect(diagnostics.calls[0]).toMatchObject({
      failureCode: 'EVIDENCE_EXPIRED',
      dispatched: true,
      notAttempted: false,
      freshnessRead: true, // the freshness read really happened — the record says so
    });
    expect(diagnostics.quoteDispatches).toBe(1);
  });

  it('an exchange-local date flip DURING the freshness read is discarded with EVIDENCE_CHANGED', async () => {
    const clock = { tick: Date.parse('2026-12-16T12:00:00.000Z') };
    const base = stubBase({
      readQuote: goodReadQuote,
      readFreshness: async () => {
        clock.tick = Date.parse('2026-12-17T04:00:00.000Z');
        return { ok: true, status: {} } as never;
      },
    });
    const succession: CurrentListingEvidenceLoad = {
      ...usable(
        [
          entry({ series: 'EQ', effectiveFrom: '2026-01-01', effectiveTo: '2026-12-16' }),
          entry({ series: 'BE', effectiveFrom: '2026-12-17', effectiveTo: null }),
        ],
        '2026-12-16',
      ),
      retrievedAt: '2026-12-15T10:00:00.000Z',
    };
    const record = recordFor(succession);
    const wrapped = withEvidenceDispatchPolicy(base, new Map([[SCOPE_KEY, record]]), { now: () => new Date(clock.tick) });

    const quote = await wrapped.readers.readQuote(SCOPE as never);
    expect(quote.ok).toBe(true);
    const freshness = await wrapped.readers.readFreshness(FRESHNESS_SCOPE as never);
    expect(freshness).toMatchObject({ ok: false, code: 'EVIDENCE_CHANGED' });
    expect(wrapped.diagnostics().calls[0]).toMatchObject({ failureCode: 'EVIDENCE_CHANGED', freshnessRead: true });
  });
});
