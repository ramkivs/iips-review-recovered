/**
 * W16 host-runner evidence projection — regression vectors for the 2026-12-02 remediation.
 *
 * Covers the investigation findings against `stl-host-verify.ts --mode w16`:
 *   - W09 pair projection reads the NESTED detail envelope (portfolio.provenanceDigest /
 *     portfolio.holdings); identical valid digests classify UNCHANGED; missing/invalid
 *     digests remain INCOMPARABLE; digest values never appear in the recorded pair inputs.
 *   - W06 freshness observations unwrap the { data: view } route response; the recorded
 *     producer verdict/asOf/age/threshold are preserved verbatim.
 *   - Read-time staleness is computed from VALIDATED timestamp evidence and the W16
 *     evaluation time only; insufficient evidence keeps readTimeStatus UNKNOWN.
 *   - The producer's recorded verdict is never rewritten by the read-time result.
 *   - Attribution: input SHA-256/bytes, execution-package inference, runner/evidence plumbing.
 *
 * Pure functions, injected data only. Not approved methodology and not producer changes.
 *
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  assessFreshnessAtReadTime,
  assessW06FreshnessObservation,
  buildW09CapturePair,
  hashFileSha256,
  inferExecutionPackage,
  inputAttribution,
  projectW09Cycle,
  unwrapW06FreshnessResponse,
  type W06FreshnessRecorded,
} from './w16EvidenceProjection';

const PORTFOLIO_ID = 'DHAN_PORTFOLIO';
const DIGEST_A = '7ba5460cfc82d470d4cb566c3c5aa5013f2f1f525902f94b2488dd41b9178d9b';
const DIGEST_B = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

function cycleDetail(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const portfolio: Record<string, unknown> = {
    portfolioId: PORTFOLIO_ID,
    revision: 4,
    totalHoldingsCount: 65,
    lastUpdated: '2026-11-24T20:22:55.000Z',
    provenanceDigest: DIGEST_A,
    holdings: Array.from({ length: 65 }, (_, i) => ({ symbol: 'H' + i, quantity: 1 })),
    ...overrides,
  };
  return { portfolio };
}

function freshnessView(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    domain: 'D01_QUOTES',
    cacheState: 'CURRENT',
    verdict: 'GOOD',
    asOf: '2026-12-02T11:58:00.000Z',
    receivedAt: '2026-12-02T11:58:01.000Z',
    evaluatedAt: '2026-12-02T11:58:02.000Z',
    observationEvaluatedAt: null,
    timestampEvidence: 'VALID',
    thresholdSeconds: 900,
    ageSeconds: 120,
    staleConcessionActive: false,
    suppressExecution: false,
    eligibleForUse: true,
    lastRefresh: { outcome: 'SUCCESS', lastFailure: null },
    ...overrides,
  };
}

const EVALUATION_TIME = new Date('2026-12-02T12:00:00.000Z');

function recordedFrom(view: Record<string, unknown>): W06FreshnessRecorded {
  const read = unwrapW06FreshnessResponse({ data: view });
  if (read.kind !== 'ok') throw new Error('expected ok read');
  return read.recorded;
}

describe('W16 evidence projection — W09 nested cycle detail (pair classification)', () => {
  it('identical valid digests in nested cycle details classify UNCHANGED and never leak digest values', () => {
    const pair = buildW09CapturePair(cycleDetail(), cycleDetail(), { portfolioId: PORTFOLIO_ID });
    expect(pair.assessment.classification).toBe('UNCHANGED');
    expect(pair.assessment.delta).toBe('NONE');
    expect(pair.inputs.contentDigestsEqual).toBe(true);
    expect(pair.inputs.digestAPresent).toBe(true);
    expect(pair.inputs.digestBPresent).toBe(true);
    expect(pair.inputs.revisionA).toBe(4);
    expect(pair.inputs.revisionB).toBe(4);
    expect(pair.inputs.holdingsA).toBe(65);
    expect(pair.inputs.positionDelta).toBe(0);
    expect(pair.inputs.portfolioIdsConsistent).toBe(true);
    expect(JSON.stringify(pair)).not.toContain(DIGEST_A);
  });

  it('missing provenanceDigest on one cycle keeps the pair INCOMPARABLE', () => {
    const withoutDigest = cycleDetail();
    delete (withoutDigest['portfolio'] as Record<string, unknown>)['provenanceDigest'];
    const missingBoth = cycleDetail();
    delete (missingBoth['portfolio'] as Record<string, unknown>)['provenanceDigest'];
    const one = buildW09CapturePair(cycleDetail(), withoutDigest, { portfolioId: PORTFOLIO_ID });
    expect(one.assessment.classification).toBe('INCOMPARABLE');
    expect(one.inputs.digestBPresent).toBe(false);
    expect(one.inputs.contentDigestsEqual).toBe(false);
    const both = buildW09CapturePair(withoutDigest, missingBoth, { portfolioId: PORTFOLIO_ID });
    expect(both.assessment.classification).toBe('INCOMPARABLE');
  });

  it('empty or whitespace digests are invalid and remain INCOMPARABLE (never UNCHANGED)', () => {
    const empty = cycleDetail({ provenanceDigest: '' });
    const spaces = cycleDetail({ provenanceDigest: '   ' });
    expect(buildW09CapturePair(empty, empty, { portfolioId: PORTFOLIO_ID }).assessment.classification).toBe('INCOMPARABLE');
    expect(buildW09CapturePair(spaces, spaces, { portfolioId: PORTFOLIO_ID }).assessment.classification).toBe('INCOMPARABLE');
  });

  it('different digests at the same revision classify SAME_REVISION_CONTENT_CHANGED', () => {
    const other = cycleDetail({ provenanceDigest: DIGEST_B });
    const pair = buildW09CapturePair(cycleDetail(), other, { portfolioId: PORTFOLIO_ID });
    expect(pair.assessment.classification).toBe('SAME_REVISION_CONTENT_CHANGED');
  });

  it('different digests at a later revision classify SUCCESSIVE_REVISION', () => {
    const other = cycleDetail({ provenanceDigest: DIGEST_B, revision: 5 });
    const pair = buildW09CapturePair(cycleDetail(), other, { portfolioId: PORTFOLIO_ID });
    expect(pair.assessment.classification).toBe('SUCCESSIVE_REVISION');
  });

  it('different digests with an unusable revision stay INCOMPARABLE (missing revision never silently compared)', () => {
    const a = cycleDetail();
    const b = cycleDetail({ provenanceDigest: DIGEST_B });
    delete (a['portfolio'] as Record<string, unknown>)['revision'];
    delete (b['portfolio'] as Record<string, unknown>)['revision'];
    expect(buildW09CapturePair(a, b, { portfolioId: PORTFOLIO_ID }).assessment.classification).toBe('INCOMPARABLE');
  });

  it('cycles reading different portfolioIds are INCOMPARABLE, never compared', () => {
    const other = cycleDetail({ portfolioId: 'OTHER_PORTFOLIO' });
    const pair = buildW09CapturePair(cycleDetail(), other, { portfolioId: PORTFOLIO_ID });
    expect(pair.assessment.classification).toBe('INCOMPARABLE');
    expect(pair.inputs.portfolioIdsConsistent).toBe(false);
  });

  it('a missing revision projects envelope revision null (never fabricated); identical digests still classify UNCHANGED', () => {
    const a = cycleDetail();
    delete (a['portfolio'] as Record<string, unknown>)['revision'];
    const projected = projectW09Cycle(a, { portfolioId: PORTFOLIO_ID });
    expect(projected.revision).toBeNull();
    expect(projected.envelope.revision).toBeNull();
    const b = cycleDetail();
    delete (b['portfolio'] as Record<string, unknown>)['revision'];
    expect(buildW09CapturePair(a, b, { portfolioId: PORTFOLIO_ID }).assessment.classification).toBe('UNCHANGED');
  });

  it('positionDelta is derived from the nested holdings arrays', () => {
    const shorter = cycleDetail({ holdings: Array.from({ length: 64 }, (_, i) => ({ symbol: 'H' + i })) });
    const pair = buildW09CapturePair(cycleDetail(), shorter, { portfolioId: PORTFOLIO_ID });
    expect(pair.inputs.positionDelta).toBe(1);
  });
});

describe('W16 evidence projection — W06 freshness unwrap (recorded verdict preserved verbatim)', () => {
  it('unwraps the { data: view } route response preserving verdict, asOf, age and threshold verbatim', () => {
    const view = freshnessView();
    const read = unwrapW06FreshnessResponse({ data: view });
    if (read.kind !== 'ok') throw new Error('expected ok read');
    expect(read.recorded.verdict).toBe('GOOD');
    expect(read.recorded.asOf).toBe('2026-12-02T11:58:00.000Z');
    expect(read.recorded.ageSeconds).toBe(120);
    expect(read.recorded.thresholdSeconds).toBe(900);
    expect(read.recorded.timestampEvidence).toBe('VALID');
    expect(read.recorded.domain).toBe('D01_QUOTES');
    expect(read.recorded.eligibleForUse).toBe(true);
  });

  it('tolerates a bare legacy { verdict } root and a { query: { verdict } } capture', () => {
    const bare = unwrapW06FreshnessResponse(freshnessView());
    expect(bare.kind).toBe('ok');
    const nested = unwrapW06FreshnessResponse({ query: freshnessView() });
    expect(nested.kind).toBe('ok');
  });

  it('keeps an { error: { code, message } } body an error (never read as data)', () => {
    const read = unwrapW06FreshnessResponse({ error: { code: 'CAPTURED_FRESHNESS_ERROR', message: 'boom' } });
    expect(read).toEqual({ kind: 'error', code: 'CAPTURED_FRESHNESS_ERROR', message: 'boom' });
    const stringError = unwrapW06FreshnessResponse({ error: 'CAPTURED_FRESHNESS_ERROR' });
    expect(stringError).toEqual({ kind: 'error', code: 'CAPTURED_FRESHNESS_ERROR', message: null });
  });

  it('classifies data:null as missing, a non-object data as malformed, {} as missing, a non-object body as malformed', () => {
    expect(unwrapW06FreshnessResponse({ data: null }).kind).toBe('missing');
    expect(unwrapW06FreshnessResponse({ data: 'x' }).kind).toBe('malformed');
    expect(unwrapW06FreshnessResponse({}).kind).toBe('missing');
    expect(unwrapW06FreshnessResponse([1, 2]).kind).toBe('malformed');
  });

  it('an unusable threshold projects to null (never a fabricated number)', () => {
    const recorded = recordedFrom(freshnessView({ thresholdSeconds: -5 }));
    expect(recorded.thresholdSeconds).toBeNull();
    const nonNumber = recordedFrom(freshnessView({ thresholdSeconds: '900' }));
    expect(nonNumber.thresholdSeconds).toBeNull();
  });
});

describe('W16 evidence projection — read-time staleness from validated timestamp evidence', () => {
  it('VALID evidence and asOf 2 minutes before evaluation time classify FRESH', () => {
    const recorded = recordedFrom(freshnessView()); // asOf 11:58, eval 12:00, threshold 900
    const evaluation = assessFreshnessAtReadTime(recorded, EVALUATION_TIME);
    expect(evaluation.assessment.readTimeStatus).toBe('FRESH');
    expect(evaluation.readTime.ageSecondsAtRead).toBe(120);
    expect(evaluation.readTime.validatedTimestamp).toBe('2026-12-02T11:58:00.000Z');
    expect(evaluation.readTime.insufficientEvidenceReason).toBeNull();
    expect(evaluation.readTime.evaluationTimeUtc).toBe('2026-12-02T12:00:00.000Z');
  });

  it('VALID evidence with age above threshold classifies STALE', () => {
    const recorded = recordedFrom(freshnessView({ asOf: '2026-12-02T09:00:00.000Z', ageSeconds: 10800 }));
    const evaluation = assessFreshnessAtReadTime(recorded, EVALUATION_TIME);
    expect(evaluation.assessment.readTimeStatus).toBe('STALE');
    expect(evaluation.readTime.ageSecondsAtRead).toBe(10800);
  });

  it('keeps the recorded verdict verbatim and distinct from the read-time status (STALE verdict, FRESH read)', () => {
    const recorded = recordedFrom(freshnessView({ verdict: 'STALE' }));
    const evaluation = assessFreshnessAtReadTime(recorded, EVALUATION_TIME);
    expect(evaluation.assessment.recordedVerdict).toBe('STALE');
    expect(evaluation.assessment.classification).toBe('STALE');
    expect(evaluation.assessment.readTimeStatus).toBe('FRESH');
  });

  it('keeps the recorded GOOD verdict verbatim when the read-time evaluation says STALE', () => {
    const recorded = recordedFrom(freshnessView({ verdict: 'GOOD', asOf: '2026-12-02T08:00:00.000Z' }));
    const evaluation = assessFreshnessAtReadTime(recorded, EVALUATION_TIME);
    expect(evaluation.assessment.recordedVerdict).toBe('GOOD');
    expect(evaluation.assessment.classification).toBe('LIVE');
    expect(evaluation.assessment.readTimeStatus).toBe('STALE');
  });

  it('missing timestamp evidence keeps readTimeStatus UNKNOWN even with a fresh asOf', () => {
    for (const timestampEvidence of ['MISSING', 'INVALID', 'NOT_AVAILABLE', null]) {
      const recorded = recordedFrom(freshnessView({ timestampEvidence }));
      const evaluation = assessFreshnessAtReadTime(recorded, EVALUATION_TIME);
      expect(evaluation.assessment.readTimeStatus).toBe('UNKNOWN');
      expect(evaluation.readTime.insufficientEvidenceReason).toContain('TIMESTAMP_EVIDENCE_NOT_VALID');
    }
  });

  it('an unparseable or missing asOf keeps readTimeStatus UNKNOWN', () => {
    for (const asOf of [null, 'not-a-date', '']) {
      const recorded = recordedFrom(freshnessView({ asOf }));
      const evaluation = assessFreshnessAtReadTime(recorded, EVALUATION_TIME);
      expect(evaluation.assessment.readTimeStatus).toBe('UNKNOWN');
      expect(evaluation.readTime.insufficientEvidenceReason).toContain('AS_OF_MISSING_OR_UNPARSEABLE');
    }
  });

  it('a missing/invalid threshold keeps readTimeStatus UNKNOWN', () => {
    const recorded = recordedFrom(freshnessView({ thresholdSeconds: null }));
    const evaluation = assessFreshnessAtReadTime(recorded, EVALUATION_TIME);
    expect(evaluation.assessment.readTimeStatus).toBe('UNKNOWN');
    expect(evaluation.readTime.insufficientEvidenceReason).toContain('THRESHOLD_MISSING_OR_INVALID');
  });

  it('an asOf in the future relative to the W16 evaluation time keeps readTimeStatus UNKNOWN', () => {
    const recorded = recordedFrom(freshnessView({ asOf: '2026-12-02T12:05:00.000Z' }));
    const evaluation = assessFreshnessAtReadTime(recorded, EVALUATION_TIME);
    expect(evaluation.assessment.readTimeStatus).toBe('UNKNOWN');
    expect(evaluation.readTime.insufficientEvidenceReason).toContain('AS_OF_IN_THE_FUTURE');
  });

  it('a producer UNKNOWN verdict stays UNKNOWN end-to-end (never rendered STALE)', () => {
    const recorded = recordedFrom(freshnessView({ verdict: 'UNKNOWN', timestampEvidence: 'NOT_AVAILABLE', asOf: null, ageSeconds: null }));
    const observed = assessW06FreshnessObservation({ data: freshnessView({ verdict: 'UNKNOWN', timestampEvidence: 'NOT_AVAILABLE', asOf: null, ageSeconds: null }) }, EVALUATION_TIME);
    expect(observed.kind).toBe('ok');
    expect(observed.assessment.recordedVerdict).toBe('UNKNOWN');
    expect(observed.assessment.classification).toBe('UNKNOWN');
    expect(observed.assessment.readTimeStatus).toBe('UNKNOWN');
    expect(observed.readTime?.insufficientEvidenceReason).toBeTruthy();
    expect(recorded.verdict).toBe('UNKNOWN');
  });

  it('an error envelope yields an UNKNOWN assessment with no recorded verdict (never STALE)', () => {
    const observed = assessW06FreshnessObservation({ error: { code: 'CAPTURED_FRESHNESS_ERROR', message: 'boom' } }, EVALUATION_TIME);
    expect(observed.kind).toBe('error');
    expect(observed.assessment.recordedVerdict).toBeNull();
    expect(observed.assessment.classification).toBe('UNKNOWN');
    expect(observed.assessment.readTimeStatus).toBe('UNKNOWN');
    expect(observed.error?.code).toBe('CAPTURED_FRESHNESS_ERROR');
  });

  it('unreadable JSON yields an UNKNOWN assessment tagged unreadable (never STALE)', () => {
    const observed = assessW06FreshnessObservation(null, EVALUATION_TIME, 'Unexpected token');
    expect(observed.kind).toBe('unreadable');
    expect(observed.assessment.recordedVerdict).toBeNull();
    expect(observed.assessment.classification).toBe('UNKNOWN');
    expect(observed.assessment.readTimeStatus).toBe('UNKNOWN');
    expect(observed.error?.code).toBe('UNREADABLE_FRESHNESS_JSON');
  });
});

describe('W16 evidence projection — input attribution', () => {
  it('infers the execution package from Windows-style snapshot-to-live paths', () => {
    const win = inferExecutionPackage('G:\\IIPS-Evidence\\snapshot-to-live\\06-W09\\STL-06-W09-20261126T044337Z\\output\\read-cycles\\cycle-0\\detail.json');
    expect(win.packageDir).toBe('G:/IIPS-Evidence/snapshot-to-live/06-W09/STL-06-W09-20261126T044337Z');
    expect(win.executionId).toBe('STL-06-W09-20261126T044337Z');
    const posix = inferExecutionPackage('/mnt/g/snapshot-to-live/04-W06/STL-04-W06-20261201T101010Z/output/observations/row1/freshness-response.json');
    expect(posix.packageDir).toBe('/mnt/g/snapshot-to-live/04-W06/STL-04-W06-20261201T101010Z');
    expect(posix.executionId).toBe('STL-04-W06-20261201T101010Z');
    const mixed = inferExecutionPackage('G:\\IIPS-Evidence/snapshot-to-live\\06-W09/STL-06-W09-1\\output\\f.json');
    expect(mixed.executionId).toBe('STL-06-W09-1');
  });

  it('returns nulls (never fabricated) for paths outside the execution-package layout', () => {
    expect(inferExecutionPackage('C:/tmp/random.json')).toEqual({ packageDir: null, executionId: null });
    expect(inferExecutionPackage('G:/IIPS-Evidence/consolidated/latest.json')).toEqual({ packageDir: null, executionId: null });
  });

  it('hashFileSha256 hashes regular files and returns null for missing files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'w16-attr-'));
    try {
      const file = join(dir, 'probe.txt');
      writeFileSync(file, 'w16-attribution-probe');
      const expected = createHash('sha256').update('w16-attribution-probe').digest('hex');
      const hash = hashFileSha256(file);
      expect(hash).not.toBeNull();
      expect(hash?.sha256).toBe(expected);
      expect(hash?.bytes).toBe('w16-attribution-probe'.length);
      expect(hashFileSha256(join(dir, 'absent.json'))).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('inputAttribution ties the file, hash and execution package together', () => {
    const dir = mkdtempSync(join(tmpdir(), 'w16-pkg-06-W09-STL-TEST-20261202T000000Z-'));
    try {
      const packageDir = join(dir, 'snapshot-to-live', '06-W09', 'STL-TEST-20261202T000000Z');
      const inner = join(packageDir, 'output', 'read-cycles', 'cycle-0');
      mkdirSync(inner, { recursive: true });
      const probe = join(inner, 'detail.json');
      writeFileSync(probe, '{}');
      const entry = inputAttribution('w09-cycle-a', probe);
      expect(entry.role).toBe('w09-cycle-a');
      expect(entry.exists).toBe(true);
      expect(entry.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(entry.bytes).toBe(2);
      expect(entry.executionId).toBe('STL-TEST-20261202T000000Z');
      expect(entry.executionPackage).toBe(packageDir.replace(/\\/g, '/'));
      const outside = inputAttribution('outside', join(dir, 'random.json'));
      expect(outside.exists).toBe(false);
      expect(outside.sha256).toBeNull();
      expect(outside.executionPackage).toBeNull();
      expect(outside.executionId).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
