/**
 * W-30 incident — frontend envelope parser regression tests (`parseValuationResponse`).
 *
 * The browser receives an UNTRUSTED payload over the network; this module is the single gate
 * before anything renders. These tests pin the incident fixes:
 *
 *   - A VALUED row must be accepted with `readError: null` (explicit, never undefined).
 *   - Consistency diagnostics MUST carry `detail` (the server wire contract). A payload that
 *     only carries the never-sent `message` field is rejected, because accepting it is exactly
 *     what produced the duplicate `:undefined` React keys that blanked the page.
 *   - A malformed `readError` (non-object, or a missing field) is rejected, so the panel can
 *     never be handed something it would dereference as `.code` into a crash.
 *   - Honest, missing/garbage counters are rejected.
 *
 * The parser fails CLOSED: a malformed success envelope is a transport fault, surfaced as an
 * unavailable state — never as a blank page or a fabricated zero.
 */
import { describe, expect, it } from 'vitest';

import { parseValuationResponse, type ValuationResponse } from './portfolioValuation';

function validEnvelope(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  // `overrides.view` is a PARTIAL view merged into the base; the rest of the overrides are
  // top-level. Destructure first so the top-level spread cannot clobber the merged view.
  const { view: viewOverride, ...topLevelOverrides } = overrides;
  const view = {
    schema: 'iips.portfolio-valuation-view/v1',
    capture: { portfolioId: 'PF-1', revision: 5, provenanceDigest: 'a'.repeat(64), capturedAt: '2026-11-22T10:16:40Z' },
    evaluatedAt: '2026-11-22T10:20:00Z',
    providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
    totals: {
      positions: 1,
      active: 1,
      inactive: 0,
      valued: 1,
      unvaluedActive: 0,
      identityUnresolved: 0,
      observedMarketValue: 1372.5,
      observedTotalIsPartial: false,
      partialMarker: null,
      perCurrency: [{ currency: 'INR', valuedPositions: 1, observedMarketValue: 1372.5 }],
      mixedCurrencies: false,
      storedActiveMarketValue: 2400,
      storedActiveWeightPct: 100,
      observedCoverageOfStoredPct: 57.19,
      staleObservationCount: 0,
    },
    coverage: {
      activePositions: 1,
      valuedPositions: 1,
      unresolvedIdentity: 0,
      staleObservations: 0,
      unavailableObservations: 0,
      unknownObservations: 0,
      unreadableStatus: 0,
      missingObservations: 0,
      unreadableObservations: 0,
      notAttemptedObservations: 0,
    },
    rowsByExchangeSource: [
      { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 1, valued: 1 },
      { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 0, valued: 0 },
      { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 0, valued: 0 },
    ],
    rows: [
      {
        holdingKey: 'r5:sha256:abc',
        ordinal: 0,
        symbol: 'AGI',
        companyId: 'COMP-1',
        quantity: 10,
        stored: { currentPrice: 240, marketValue: 2400, weightPct: 100 },
        identity: { securityId: 'IN:ISIN:INE415A01038:EQ', exchangeSegment: 'NSE_EQ', exchangeSource: 'GOVERNED_LISTING', exchangeSourceAuthoritative: true },
        valuation: {
          status: 'VALUED',
          observedMarketValue: 1372.5,
          currency: 'INR',
          ltp: 137.25,
          observation: { asOf: '2026-11-23T09:30:00Z', receivedAt: '2026-11-23T09:30:01Z', freshnessVerdict: 'GOOD', sourceClassification: 'EXCHANGE', lineageHash: 'b'.repeat(64) },
          staleObservation: null,
          storedDivergence: -1027.5,
          readError: null,
        },
        quote: { outcome: 'CURRENT', failureCode: null, notAttempted: false },
        execution: { status: 'ATTEMPTED_AND_SERVED' },
        weights: { storedPct: 100, observedShareOfValuedPct: 100, basis: 'OF_VALUED_SUBTOTAL', suppressionReason: null },
      },
    ],
    weights: {
      basis: 'OF_VALUED_SUBTOTAL',
      observedValuedSubtotal: 1372.5,
      currency: 'INR',
      mixedCurrencies: false,
      asOf: '2026-11-22T10:20:00Z',
      publishedShareSumPct: 100,
      displayPrecisionPct: 2,
      displayedShareSumPct: 100,
      roundingResidualPct: 0,
    },
    exchangeLadder: 'GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED',
    consistencyErrors: [],
    openMethodologyDecisions: ['DUV-12'],
    ...((viewOverride as Record<string, unknown> | undefined) ?? {}),
  };
  return {
    ok: true,
    view,
    selection: { portfolioId: 'PF-1', reason: 'REQUESTED', candidates: 2 },
    read: {
      transportConfigured: true,
      rateLimited: false,
      identitiesAttempted: 1,
      identitiesServed: 1,
      identitiesRefused: 0,
      identitiesOtherUnavailable: 0,
      identitiesNotAttempted: 0,
      quoteDispatches: 1,
      providerRequestCount: 'UNKNOWN',
    },
    ...topLevelOverrides,
  };
}

function parse(body: unknown): ValuationResponse {
  return parseValuationResponse(body);
}

describe('W-30 incident — parser accepts the legitimate contract', () => {
  it('parses a valid valued-row envelope', () => {
    const result = parse(validEnvelope());
    expect(result.ok).toBe(true);
    expect(result.view.rows[0]!.valuation.readError).toBeNull();
    expect(result.view.totals.observedMarketValue).toBe(1372.5);
  });

  it('accepts a consistency error that uses the server `detail` field', () => {
    const env = validEnvelope({
      view: {
        consistencyErrors: [
          { code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE', detail: 'the boundary reported this identity was never attempted, but the engine classified it as VALUED', holdingKey: 'r5:sha256:abc', ordinal: 0 },
        ],
      },
    });
    const result = parse(env);
    expect(result.ok).toBe(true);
    expect(result.view.consistencyErrors).toHaveLength(1);
    expect(result.view.consistencyErrors[0]!.detail).toContain('never attempted');
    expect(result.view.consistencyErrors[0]!.holdingKey).toBe('r5:sha256:abc');
  });

  it('accepts a status outside the label vocabulary (the render layer owns label fallbacks)', () => {
    // The parser validates structure, not vocabulary: a future legitimate status must not be
    // refused, and a malformed one (`__proto__`, `constructor`) is render-safe because the
    // panel's label dictionaries are null-prototype and fall back to the raw string.
    const env = validEnvelope();
    const row = (env.view as Record<string, unknown>).rows as Record<string, unknown>[];
    (row[0]!.valuation as Record<string, unknown>).status = '__proto__';
    const result = parse(env);
    expect(result.ok).toBe(true);
    expect(result.view.rows[0]!.valuation.status).toBe('__proto__');
  });

  it('accepts a not-attempted row whose quote outcome is legitimately null', () => {
    // `quote.outcome` is `null` on the wire when the boundary never produced one (the server's
    // own `QuoteDimension` includes null). Refusing it would blank a perfectly valid payload.
    const env = validEnvelope({
      view: {
        rows: [
          {
            ...((validEnvelope().view as Record<string, unknown>).rows as Record<string, unknown>[])[0],
            quote: { outcome: null, failureCode: null, notAttempted: true },
            execution: { status: 'NOT_ATTEMPTED' },
          },
        ],
      },
    });
    const result = parse(env);
    expect(result.ok).toBe(true);
    expect(result.view.rows[0]!.quote.outcome).toBeNull();
  });

  it('accepts a single unvalued row carrying an explicit readError object', () => {
    const env = validEnvelope({
      view: {
        rows: [
          {
            holdingKey: 'r5:sha256:xyz',
            ordinal: 0,
            symbol: null,
            companyId: null,
            quantity: 5,
            stored: { currentPrice: 100, marketValue: 500, weightPct: 100 },
            identity: { securityId: null, exchangeSegment: null, exchangeSource: 'UNRESOLVED', exchangeSourceAuthoritative: false },
            valuation: {
              status: 'NOT_VALUED_UNAVAILABLE',
              observedMarketValue: null,
              currency: null,
              ltp: null,
              observation: null,
              staleObservation: null,
              storedDivergence: null,
              readError: { code: 'OBSERVATION_MISSING', message: 'no quote' },
            },
            quote: { outcome: 'UNAVAILABLE', failureCode: 'OBSERVATION_MISSING', notAttempted: false },
            execution: { status: 'ATTEMPTED_AND_ERROR' },
            weights: { storedPct: 100, observedShareOfValuedPct: null, basis: 'OF_VALUED_SUBTOTAL', suppressionReason: 'ROW_NOT_VALUED' },
          },
        ],
        totals: {
          positions: 1, active: 1, inactive: 0, valued: 0, unvaluedActive: 1, identityUnresolved: 0,
          observedMarketValue: null, observedTotalIsPartial: true, partialMarker: 'PARTIAL',
          perCurrency: [], mixedCurrencies: false, storedActiveMarketValue: 500, storedActiveWeightPct: 100,
          observedCoverageOfStoredPct: null, staleObservationCount: 0,
        },
        coverage: {
          activePositions: 1, valuedPositions: 0, unresolvedIdentity: 0,
          staleObservations: 0, unavailableObservations: 1, unknownObservations: 0,
          unreadableStatus: 0, missingObservations: 0, unreadableObservations: 0,
          notAttemptedObservations: 0,
        },
      },
    });
    const result = parse(env);
    expect(result.ok).toBe(true);
    expect(result.view.rows[0]!.valuation.readError?.code).toBe('OBSERVATION_MISSING');
  });

  // The transport validates only `readError.code`; the message is display-projection
  // input (see valuationReadErrorReason.ts), so absent or malformed messages must
  // pass through without a render crash and without being trusted as text.
  it('accepts a readError whose message is absent entirely', () => {
    const env = validEnvelope({
      view: {
        rows: [
          {
            holdingKey: 'r5:sha256:xyz',
            ordinal: 0,
            symbol: null,
            companyId: null,
            quantity: 5,
            stored: { currentPrice: 100, marketValue: 500, weightPct: 100 },
            identity: { securityId: null, exchangeSegment: null, exchangeSource: 'UNRESOLVED', exchangeSourceAuthoritative: false },
            valuation: {
              status: 'NOT_VALUED_UNAVAILABLE',
              observedMarketValue: null,
              currency: null,
              ltp: null,
              observation: null,
              staleObservation: null,
              storedDivergence: null,
              readError: { code: 'OBSERVATION_MISSING' },
            },
            quote: { outcome: 'UNAVAILABLE', failureCode: 'OBSERVATION_MISSING', notAttempted: false },
            execution: { status: 'ATTEMPTED_AND_ERROR' },
            weights: { storedPct: 100, observedShareOfValuedPct: null, basis: 'OF_VALUED_SUBTOTAL', suppressionReason: 'ROW_NOT_VALUED' },
          },
        ],
        totals: {
          positions: 1, active: 1, inactive: 0, valued: 0, unvaluedActive: 1, identityUnresolved: 0,
          observedMarketValue: null, observedTotalIsPartial: true, partialMarker: 'PARTIAL',
          perCurrency: [], mixedCurrencies: false, storedActiveMarketValue: 500, storedActiveWeightPct: 100,
          observedCoverageOfStoredPct: null, staleObservationCount: 0,
        },
        coverage: {
          activePositions: 1, valuedPositions: 0, unresolvedIdentity: 0,
          staleObservations: 0, unavailableObservations: 1, unknownObservations: 0,
          unreadableStatus: 0, missingObservations: 0, unreadableObservations: 0,
          notAttemptedObservations: 0,
        },
      },
    });
    const result = parse(env);
    expect(result.ok).toBe(true);
    expect(result.view.rows[0]!.valuation.readError?.code).toBe('OBSERVATION_MISSING');
  });

  it('accepts a readError whose message is a non-string (never trusted as text)', () => {
    const env = validEnvelope({
      view: {
        rows: [
          {
            holdingKey: 'r5:sha256:xyz',
            ordinal: 0,
            symbol: null,
            companyId: null,
            quantity: 5,
            stored: { currentPrice: 100, marketValue: 500, weightPct: 100 },
            identity: { securityId: null, exchangeSegment: null, exchangeSource: 'UNRESOLVED', exchangeSourceAuthoritative: false },
            valuation: {
              status: 'NOT_VALUED_UNAVAILABLE',
              observedMarketValue: null,
              currency: null,
              ltp: null,
              observation: null,
              staleObservation: null,
              storedDivergence: null,
              readError: { code: 'STALE_DATA_SUPPRESSED', message: { nested: 'not a string' } },
            },
            quote: { outcome: 'UNAVAILABLE', failureCode: 'STALE_DATA_SUPPRESSED', notAttempted: false },
            execution: { status: 'ATTEMPTED_AND_ERROR' },
            weights: { storedPct: 100, observedShareOfValuedPct: null, basis: 'OF_VALUED_SUBTOTAL', suppressionReason: 'ROW_NOT_VALUED' },
          },
        ],
        totals: {
          positions: 1, active: 1, inactive: 0, valued: 0, unvaluedActive: 1, identityUnresolved: 0,
          observedMarketValue: null, observedTotalIsPartial: true, partialMarker: 'PARTIAL',
          perCurrency: [], mixedCurrencies: false, storedActiveMarketValue: 500, storedActiveWeightPct: 100,
          observedCoverageOfStoredPct: null, staleObservationCount: 0,
        },
        coverage: {
          activePositions: 1, valuedPositions: 0, unresolvedIdentity: 0,
          staleObservations: 0, unavailableObservations: 1, unknownObservations: 0,
          unreadableStatus: 0, missingObservations: 0, unreadableObservations: 0,
          notAttemptedObservations: 0,
        },
      },
    });
    const result = parse(env);
    expect(result.ok).toBe(true);
    expect(result.view.rows[0]!.valuation.readError?.code).toBe('STALE_DATA_SUPPRESSED');
  });
});

describe('W-30 incident — parser rejects malformed payloads (fail closed)', () => {
  it('rejects a consistency error that only carries the never-sent `message` field', () => {
    // This is the precise pre-fix shape: the server sends `detail`, but code expecting `message`
    // rendered `:undefined` keys. The parser must refuse it so no undefined-keyed list is built.
    const env = validEnvelope({
      view: { consistencyErrors: [{ code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE', message: 'boundary did not attempt' }] },
    });
    expect(() => parse(env)).toThrow();
  });

  it('rejects a consistency error missing both `detail` and `message`', () => {
    const env = validEnvelope({ view: { consistencyErrors: [{ code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE' }] } });
    expect(() => parse(env)).toThrow();
  });

  it('rejects a consistency error without the row-scoped key fields (would duplicate list keys)', () => {
    // `holdingKey` and `ordinal` build the React list key; without them two errors collapse
    // onto the same `undefined:CODE` key — the duplicate-key crash this suite exists to pin.
    const env = validEnvelope({
      view: { consistencyErrors: [{ code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE', detail: 'a disagreement' }] },
    });
    expect(() => parse(env)).toThrow();
  });

  it('rejects a row whose readError is a non-object (would crash on `.code`)', () => {
    const env = validEnvelope();
    const row = (env.view as Record<string, unknown>).rows as Record<string, unknown>[];
    row[0]!.valuation = { ...(row[0]!.valuation as Record<string, unknown>), status: 'OBSERVATION_UNREADABLE', readError: 'RATE_LIMITED' };
    expect(() => parse(env)).toThrow();
  });

  it('rejects a row whose readError object lacks a string `code`', () => {
    const env = validEnvelope();
    const row = (env.view as Record<string, unknown>).rows as Record<string, unknown>[];
    row[0]!.valuation = { ...(row[0]!.valuation as Record<string, unknown>), status: 'OBSERVATION_UNREADABLE', readError: { message: 'no code', dispatched: true } };
    expect(() => parse(env)).toThrow();
  });

  it('rejects a row missing the `valuation` block entirely', () => {
    const env = validEnvelope();
    const row = (env.view as Record<string, unknown>).rows as Record<string, unknown>[];
    delete row[0]!.valuation;
    expect(() => parse(env)).toThrow();
  });

  it('rejects a row whose observed share is not a number or null', () => {
    const env = validEnvelope();
    const row = (env.view as Record<string, unknown>).rows as Record<string, unknown>[];
    row[0]!.weights = { storedPct: 100, observedShareOfValuedPct: '100%', basis: 'OF_VALUED_SUBTOTAL', suppressionReason: null };
    expect(() => parse(env)).toThrow();
  });

  it('rejects a read block whose providerRequestCount is not the literal UNKNOWN', () => {
    const env = validEnvelope();
    (env.read as Record<string, unknown>).providerRequestCount = 3;
    expect(() => parse(env)).toThrow();
  });

  it('rejects a row whose weights block omits storedPct (the panel toFixed crash vector)', () => {
    // Reproduced by review: a payload missing `weights.storedPct` passed the parser and the
    // panel's weight cell then called `.toFixed` on undefined — a blank page. Refused here.
    const env = validEnvelope();
    const row = (env.view as Record<string, unknown>).rows as Record<string, unknown>[];
    delete (row[0]!.weights as Record<string, unknown>).storedPct;
    expect(() => parse(env)).toThrow();
  });

  it('rejects a row whose storedPct is a string rather than a number', () => {
    const env = validEnvelope();
    const row = (env.view as Record<string, unknown>).rows as Record<string, unknown>[];
    (row[0]!.weights as Record<string, unknown>).storedPct = '100';
    expect(() => parse(env)).toThrow();
  });

  it('rejects a payload whose observedCoverageOfStoredPct is not a number or null', () => {
    // The panel calls `.toFixed(2)` on this field whenever it is non-null.
    const env = validEnvelope();
    ((env.view as Record<string, unknown>).totals as Record<string, unknown>).observedCoverageOfStoredPct = '57.19%';
    expect(() => parse(env)).toThrow();
  });

  it('rejects a payload whose observedMarketValue is not a number or null', () => {
    // A formatted string here would render as a value the reader cannot tell from a real one.
    const env = validEnvelope();
    ((env.view as Record<string, unknown>).totals as Record<string, unknown>).observedMarketValue = 'INR 1,372.50';
    expect(() => parse(env)).toThrow();
  });

  it('rejects a row whose stored market value is not a number', () => {
    const env = validEnvelope();
    const row = (env.view as Record<string, unknown>).rows as Record<string, unknown>[];
    (row[0]!.stored as Record<string, unknown>).marketValue = '2400';
    expect(() => parse(env)).toThrow();
  });

  it('rejects a row whose symbol is an object (would be an invalid React child)', () => {
    // The panel renders `row.symbol ?? fallback` directly as a React child; an object is
    // rejected by React ("Objects are not valid as a React child") and blanks the page.
    const env = validEnvelope();
    const row = (env.view as Record<string, unknown>).rows as Record<string, unknown>[];
    row[0]!.symbol = { ticker: 'AGI' };
    expect(() => parse(env)).toThrow();
  });

  it('rejects an observation whose asOf is an object (rendered directly as a React child)', () => {
    const env = validEnvelope();
    const row = (env.view as Record<string, unknown>).rows as Record<string, unknown>[];
    const valuation = row[0]!.valuation as Record<string, unknown>;
    valuation.observation = { ...(valuation.observation as Record<string, unknown>), asOf: { iso: 'now' } };
    expect(() => parse(env)).toThrow();
  });

  it('rejects a stale observation whose ltp is not a number', () => {
    const env = validEnvelope();
    const row = (env.view as Record<string, unknown>).rows as Record<string, unknown>[];
    const valuation = row[0]!.valuation as Record<string, unknown>;
    valuation.staleObservation = { asOf: '2026-11-22T09:30:00Z', ltp: '137.25' };
    expect(() => parse(env)).toThrow();
  });

  it('rejects a capture block whose portfolioId is an object (rendered directly)', () => {
    const env = validEnvelope();
    ((env.view as Record<string, unknown>).capture as Record<string, unknown>).portfolioId = { id: 'PF-1' };
    expect(() => parse(env)).toThrow();
  });

  it('rejects a boolean where a request count belongs', () => {
    // `identitiesAttempted` etc. are counts; a boolean would render as "true" beside an
    // honest-counter label. The two transport flags are the only booleans in the block.
    const env = validEnvelope();
    (env.read as Record<string, unknown>).identitiesAttempted = true;
    expect(() => parse(env)).toThrow();
  });

  it('rejects a number where a boolean read flag belongs (transportConfigured must be boolean)', () => {
    const env = validEnvelope();
    (env.read as Record<string, unknown>).transportConfigured = 1;
    expect(() => parse(env)).toThrow();
  });
});
