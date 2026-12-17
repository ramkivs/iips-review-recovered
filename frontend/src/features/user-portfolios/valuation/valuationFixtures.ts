/**
 * TEST-ONLY synthetic valuation fixtures for the result page and export suites.
 *
 * Fictional portfolios, fictional instruments, fictional numbers. Every envelope is
 * built to the real `ValuationResponse` contract and then parsed by the production
 * parser (`parseValuationResponse`), so a fixture that drifts from the contract fails
 * here instead of silently testing a shape the server never sends.
 *
 * No fixture performs a request; these are pure data builders.
 */
import { parseValuationResponse, type ValuationResponse } from '../../../api/portfolioValuation';

/** One synthetic holding row in wire shape (pre-parse). */
export function valuationRowFixture(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    holdingKey: 'r5:sha256(fixture):lot0',
    ordinal: 0,
    symbol: 'FICTIONAL',
    companyId: 'IN:ISIN:INE000A00001',
    quantity: 10,
    stored: { currentPrice: 240, marketValue: 2400, weightPct: 100 },
    identity: {
      securityId: 'IN:ISIN:INE000A00001:EQ',
      exchangeSegment: 'NSE_EQ',
      exchangeSource: 'GOVERNED_LISTING',
      exchangeSourceAuthoritative: true,
    },
    valuation: {
      status: 'VALUED',
      observedMarketValue: 1372.5,
      currency: 'INR',
      ltp: 137.25,
      observation: {
        asOf: '2026-12-15T09:30:00Z',
        receivedAt: '2026-12-15T09:30:01Z',
        freshnessVerdict: 'GOOD',
        sourceClassification: 'EXCHANGE',
        lineageHash: 'b'.repeat(64),
      },
      staleObservation: null,
      storedDivergence: -1027.5,
      readError: null,
    },
    quote: { outcome: 'CURRENT', failureCode: null, notAttempted: false },
    execution: { status: 'ATTEMPTED_AND_SERVED' },
    weights: {
      storedPct: 100,
      observedShareOfValuedPct: 100,
      basis: 'OF_VALUED_SUBTOTAL',
      suppressionReason: null,
    },
    ...overrides,
  };
}

type EnvelopeOptions = {
  /** Wire-shape rows; defaults to a single valued row. */
  readonly rows?: readonly Record<string, unknown>[];
  /** Partial replacement for `view` (merged over the default view). */
  readonly view?: Record<string, unknown>;
  /** Partial replacement for `read`. */
  readonly read?: Record<string, unknown>;
  /** Partial replacement for `selection`. */
  readonly selection?: Record<string, unknown>;
};

/** A complete, parseable valuation envelope in wire shape. */
export function valuationEnvelopeFixture(options: EnvelopeOptions = {}): Record<string, unknown> {
  const rows = options.rows ?? [valuationRowFixture()];
  const view: Record<string, unknown> = {
    schema: 'iips.portfolio-valuation-view/v1',
    capture: {
      portfolioId: 'PF-FICTIONAL-1',
      revision: 5,
      provenanceDigest: 'a'.repeat(64),
      capturedAt: '2026-12-15T09:29:00Z',
    },
    evaluatedAt: '2026-12-15T09:30:05Z',
    providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
    totals: {
      positions: rows.length,
      active: rows.length,
      inactive: 0,
      valued: rows.filter((row) => row.valuation !== undefined && (row.valuation as Record<string, unknown>).status === 'VALUED').length,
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
      activePositions: rows.length,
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
      { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: rows.length, valued: 1 },
      { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 0, valued: 0 },
      { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 0, valued: 0 },
    ],
    rows,
    weights: {
      basis: 'OF_VALUED_SUBTOTAL',
      observedValuedSubtotal: 24000,
      currency: 'INR',
      mixedCurrencies: false,
      asOf: '2026-12-15T09:30:05Z',
      publishedShareSumPct: 100,
      displayPrecisionPct: 2,
      displayedShareSumPct: 100,
      roundingResidualPct: 0,
    },
    exchangeLadder: 'GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED',
    consistencyErrors: [],
    openMethodologyDecisions: ['DUV-12'],
    ...(options.view ?? {}),
  };
  return {
    ok: true,
    view,
    selection: { portfolioId: 'PF-FICTIONAL-1', reason: 'REQUESTED', candidates: 2, ...(options.selection ?? {}) },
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
      ...(options.read ?? {}),
    },
  };
}

/** Parses a wire envelope with the production parser (contract-checked fixture). */
export function valuationResponseFixture(options: EnvelopeOptions = {}): ValuationResponse {
  return parseValuationResponse(valuationEnvelopeFixture(options));
}

/**
 * The owner-shaped aggregate: 65 fictional rows — 63 valued, one stale-only, one
 * identity-unresolved (2 unvalued active), PARTIAL total, differently-timed observations.
 */
export function sixtyFiveRowValuationFixture(): ValuationResponse {
  const rows: Record<string, unknown>[] = [];
  for (let index = 0; index < 65; index += 1) {
    if (index === 40) {
      rows.push(
        valuationRowFixture({
          holdingKey: `r5:sha256(fixture):lot${String(index)}`,
          ordinal: index,
          symbol: 'STALEONLY',
          quantity: 4,
          valuation: {
            status: 'NOT_VALUED_STALE',
            observedMarketValue: null,
            currency: null,
            ltp: null,
            observation: null,
            staleObservation: {
              asOf: '2026-12-14T09:30:00Z',
              ltp: 99.5,
              currency: 'INR',
              freshnessVerdict: 'STALE',
              sourceClassification: 'EXCHANGE',
              lineageHash: 'c'.repeat(64),
              eligibleForCurrentValuation: false,
              includedInObservedTotals: false,
            },
            storedDivergence: null,
            readError: null,
          },
          quote: { outcome: 'STALE', failureCode: null, notAttempted: false },
          execution: { status: 'ATTEMPTED_AND_SERVED' },
          weights: {
            storedPct: 1.5,
            observedShareOfValuedPct: null,
            basis: 'OF_VALUED_SUBTOTAL',
            suppressionReason: 'ROW_NOT_VALUED',
          },
        }),
      );
      continue;
    }
    if (index === 64) {
      rows.push(
        valuationRowFixture({
          holdingKey: `r5:sha256(fixture):lot${String(index)}`,
          ordinal: index,
          symbol: 'UNRESOLVED',
          companyId: null,
          quantity: 2,
          identity: {
            securityId: null,
            exchangeSegment: null,
            exchangeSource: 'UNRESOLVED',
            exchangeSourceAuthoritative: false,
          },
          valuation: {
            status: 'IDENTITY_UNRESOLVED',
            observedMarketValue: null,
            currency: null,
            ltp: null,
            observation: null,
            staleObservation: null,
            storedDivergence: null,
            readError: null,
          },
          quote: { outcome: null, failureCode: null, notAttempted: false },
          execution: { status: 'NOT_REQUIRED' },
          weights: {
            storedPct: 1.5,
            observedShareOfValuedPct: null,
            basis: 'OF_VALUED_SUBTOTAL',
            suppressionReason: 'ROW_NOT_VALUED',
          },
        }),
      );
      continue;
    }
    const minute = String(30 + (index % 3)).padStart(2, '0'); // differently-timed observations
    rows.push(
      valuationRowFixture({
        holdingKey: `r5:sha256(fixture):lot${String(index)}`,
        ordinal: index,
        symbol: `FICT${String(index).padStart(3, '0')}`,
        quantity: index + 1,
        stored: {
          currentPrice: 100 + index,
          marketValue: (100 + index) * (index + 1),
          weightPct: Number(((100 / 63) * 10000).toFixed(4)) / 100,
        },
        valuation: {
          status: 'VALUED',
          observedMarketValue: (50 + index) * (index + 1),
          currency: 'INR',
          ltp: 50 + index,
          observation: {
            asOf: `2026-12-15T09:${minute}:00Z`,
            receivedAt: `2026-12-15T09:${minute}:01Z`,
            freshnessVerdict: 'GOOD',
            sourceClassification: 'EXCHANGE',
            lineageHash: 'd'.repeat(64),
          },
          staleObservation: null,
          storedDivergence: 0,
          readError: null,
        },
        quote: { outcome: 'CURRENT', failureCode: null, notAttempted: false },
        execution: { status: 'ATTEMPTED_AND_SERVED' },
        weights: {
          storedPct: Number(((100 / 63) * 10000).toFixed(4)) / 100,
          observedShareOfValuedPct: Number(((100 / 63) * 10000).toFixed(4)) / 100,
          basis: 'OF_VALUED_SUBTOTAL',
          suppressionReason: null,
        },
      }),
    );
  }
  return valuationResponseFixture({
    rows,
    view: {
      capture: {
        portfolioId: 'PF-FICTIONAL-65',
        revision: 12,
        provenanceDigest: 'e'.repeat(64),
        capturedAt: '2026-12-15T09:29:00Z',
      },
      totals: {
        positions: 65,
        active: 65,
        inactive: 0,
        valued: 63,
        unvaluedActive: 2,
        identityUnresolved: 1,
        observedMarketValue: 105000.5,
        observedTotalIsPartial: true,
        partialMarker: 'PARTIAL',
        perCurrency: [{ currency: 'INR', valuedPositions: 63, observedMarketValue: 105000.5 }],
        mixedCurrencies: false,
        storedActiveMarketValue: 120000,
        storedActiveWeightPct: 100,
        observedCoverageOfStoredPct: 87.5,
        staleObservationCount: 1,
      },
      coverage: {
        activePositions: 65,
        valuedPositions: 63,
        unresolvedIdentity: 1,
        staleObservations: 1,
        unavailableObservations: 0,
        unknownObservations: 0,
        unreadableStatus: 0,
        missingObservations: 0,
        unreadableObservations: 0,
        notAttemptedObservations: 0,
      },
      rowsByExchangeSource: [
        { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 64, valued: 63 },
        { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 0, valued: 0 },
        { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 1, valued: 0 },
      ],
      weights: {
        basis: 'OF_VALUED_SUBTOTAL',
        observedValuedSubtotal: 105000.5,
        currency: 'INR',
        mixedCurrencies: false,
        asOf: '2026-12-15T09:30:05Z',
        publishedShareSumPct: 100,
        displayPrecisionPct: 2,
        displayedShareSumPct: 100,
        roundingResidualPct: 0,
      },
      consistencyErrors: [
        {
          code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE',
          holdingKey: 'r5:sha256(fixture):lot7',
          ordinal: 7,
          detail: 'synthetic disclosed disagreement for export testing',
        },
      ],
      openMethodologyDecisions: ['DUV-12'],
    },
    selection: { portfolioId: 'PF-FICTIONAL-65', reason: 'REQUESTED', candidates: 3 },
    read: {
      transportConfigured: true,
      rateLimited: false,
      identitiesAttempted: 65,
      identitiesServed: 64,
      identitiesRefused: 0,
      identitiesOtherUnavailable: 1,
      identitiesNotAttempted: 0,
      quoteDispatches: 64,
      providerRequestCount: 'UNKNOWN',
    },
  });
}

/** All-unvalued read: null observed total, nothing fabricated as zero. */
export function allUnvaluedValuationFixture(): ValuationResponse {
  const row = valuationRowFixture({
    valuation: {
      status: 'NOT_VALUED_UNAVAILABLE',
      observedMarketValue: null,
      currency: null,
      ltp: null,
      observation: null,
      staleObservation: null,
      storedDivergence: null,
      readError: { code: 'INSTRUMENT_NOT_IN_RESPONSE', message: 'synthetic: absent from the response' },
    },
    quote: { outcome: 'UNAVAILABLE', failureCode: 'INSTRUMENT_NOT_IN_RESPONSE', notAttempted: false },
    execution: { status: 'ATTEMPTED_AND_ERROR' },
    weights: {
      storedPct: 100,
      observedShareOfValuedPct: null,
      basis: 'OF_VALUED_SUBTOTAL',
      suppressionReason: 'NO_VALUED_SUBTOTAL',
    },
  });
  return valuationResponseFixture({
    rows: [row],
    view: {
      totals: {
        positions: 1,
        active: 1,
        inactive: 0,
        valued: 0,
        unvaluedActive: 1,
        identityUnresolved: 0,
        observedMarketValue: null,
        observedTotalIsPartial: false,
        partialMarker: null,
        perCurrency: [],
        mixedCurrencies: false,
        storedActiveMarketValue: 2400,
        storedActiveWeightPct: 100,
        observedCoverageOfStoredPct: null,
        staleObservationCount: 0,
      },
      coverage: {
        activePositions: 1,
        valuedPositions: 0,
        unresolvedIdentity: 0,
        staleObservations: 0,
        unavailableObservations: 1,
        unknownObservations: 0,
        unreadableStatus: 0,
        missingObservations: 0,
        unreadableObservations: 0,
        notAttemptedObservations: 0,
      },
      weights: {
        basis: 'OF_VALUED_SUBTOTAL',
        observedValuedSubtotal: null,
        currency: null,
        mixedCurrencies: false,
        asOf: null,
        publishedShareSumPct: 0,
        displayPrecisionPct: 2,
        displayedShareSumPct: 0,
        roundingResidualPct: 0,
      },
      rowsByExchangeSource: [
        { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 1, valued: 0 },
        { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 0, valued: 0 },
        { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 0, valued: 0 },
      ],
    },
    read: {
      identitiesAttempted: 1,
      identitiesServed: 0,
      identitiesRefused: 0,
      identitiesOtherUnavailable: 1,
      identitiesNotAttempted: 0,
      quoteDispatches: 0,
    },
  });
}

/** Mixed currencies: no cross-currency total, suppression everywhere it applies. */
export function mixedCurrencyValuationFixture(): ValuationResponse {
  const inr = valuationRowFixture({ ordinal: 0, holdingKey: 'r5:sha256(fixture):inr' });
  const usd = valuationRowFixture({
    ordinal: 1,
    holdingKey: 'r5:sha256(fixture):usd',
    symbol: 'FICTUSD',
    valuation: {
      status: 'VALUED',
      observedMarketValue: 250,
      currency: 'USD',
      ltp: 25,
      observation: {
        asOf: '2026-12-15T09:31:00Z',
        receivedAt: '2026-12-15T09:31:01Z',
        freshnessVerdict: 'GOOD',
        sourceClassification: 'EXCHANGE',
        lineageHash: 'f'.repeat(64),
      },
      staleObservation: null,
      storedDivergence: 0,
      readError: null,
    },
    weights: {
      storedPct: 50,
      observedShareOfValuedPct: null,
      basis: 'OF_VALUED_SUBTOTAL',
      suppressionReason: 'MIXED_CURRENCIES',
    },
  });
  return valuationResponseFixture({
    rows: [inr, usd],
    view: {
      totals: {
        positions: 2,
        active: 2,
        inactive: 0,
        valued: 2,
        unvaluedActive: 0,
        identityUnresolved: 0,
        observedMarketValue: null,
        observedTotalIsPartial: true,
        partialMarker: 'PARTIAL',
        perCurrency: [
          { currency: 'INR', valuedPositions: 1, observedMarketValue: 1372.5 },
          { currency: 'USD', valuedPositions: 1, observedMarketValue: 250 },
        ],
        mixedCurrencies: true,
        storedActiveMarketValue: 4800,
        storedActiveWeightPct: 100,
        observedCoverageOfStoredPct: null,
        staleObservationCount: 0,
      },
      // Coverage must partition exactly: 2 valued + nothing else == 2 active, and must
      // agree with totals (the parser fails closed on any disagreement).
      coverage: {
        activePositions: 2,
        valuedPositions: 2,
        unresolvedIdentity: 0,
        staleObservations: 0,
        unavailableObservations: 0,
        unknownObservations: 0,
        unreadableStatus: 0,
        missingObservations: 0,
        unreadableObservations: 0,
        notAttemptedObservations: 0,
      },
      weights: {
        basis: 'OF_VALUED_SUBTOTAL',
        observedValuedSubtotal: null,
        currency: null,
        mixedCurrencies: true,
        asOf: '2026-12-15T09:30:05Z',
        publishedShareSumPct: 0,
        displayPrecisionPct: 2,
        displayedShareSumPct: 0,
        roundingResidualPct: 0,
      },
    },
  });
}

/** Rate-limit stop: undispatched rows are not-attempted and say so. */
export function rateLimitStoppedValuationFixture(): ValuationResponse {
  const stopped = valuationRowFixture({
    ordinal: 1,
    holdingKey: 'r5:sha256(fixture):stopped',
    symbol: 'FICTSTOP',
    valuation: {
      status: 'NOT_VALUED_UNKNOWN',
      observedMarketValue: null,
      currency: null,
      ltp: null,
      observation: null,
      staleObservation: null,
      storedDivergence: null,
      readError: { code: 'RATE_LIMITED', message: 'synthetic: local boundary stop', dispatched: false, notAttempted: true },
    },
    quote: { outcome: null, failureCode: 'RATE_LIMITED', notAttempted: true },
    execution: { status: 'NOT_ATTEMPTED' },
    weights: {
      storedPct: 50,
      observedShareOfValuedPct: null,
      basis: 'OF_VALUED_SUBTOTAL',
      suppressionReason: 'ROW_NOT_VALUED',
    },
  });
  return valuationResponseFixture({
    rows: [valuationRowFixture({ weights: { ...(valuationRowFixture().weights ?? {}), storedPct: 50 } }), stopped],
    view: {
      totals: {
        positions: 2,
        active: 2,
        inactive: 0,
        valued: 1,
        unvaluedActive: 1,
        identityUnresolved: 0,
        observedMarketValue: 1372.5,
        observedTotalIsPartial: true,
        partialMarker: 'PARTIAL',
        perCurrency: [{ currency: 'INR', valuedPositions: 1, observedMarketValue: 1372.5 }],
        mixedCurrencies: false,
        storedActiveMarketValue: 4800,
        storedActiveWeightPct: 100,
        observedCoverageOfStoredPct: 28.6,
        staleObservationCount: 0,
      },
      coverage: {
        activePositions: 2,
        valuedPositions: 1,
        unresolvedIdentity: 0,
        staleObservations: 0,
        unavailableObservations: 0,
        unknownObservations: 0,
        unreadableStatus: 0,
        missingObservations: 0,
        unreadableObservations: 0,
        notAttemptedObservations: 1,
      },
    },
    read: {
      rateLimited: true,
      identitiesAttempted: 2,
      identitiesServed: 1,
      identitiesRefused: 1,
      identitiesOtherUnavailable: 0,
      identitiesNotAttempted: 0,
      quoteDispatches: 1,
    },
  });
}

/** Formula-like hostile strings and a long, invalid-character portfolio context. */
export function formulaLikeStringsValuationFixture(): ValuationResponse {
  const hostile = valuationRowFixture({
    ordinal: 0,
    holdingKey: 'r5:sha256(fixture):hostile',
    symbol: '=SUM(A1:A9)',
    companyId: '+cmd|calc',
    identity: {
      securityId: '@import(1)',
      exchangeSegment: 'NSE_EQ',
      exchangeSource: 'STORED_HOLDING_ROW',
      exchangeSourceAuthoritative: false,
    },
    valuation: {
      status: 'VALUED',
      observedMarketValue: 10,
      currency: 'INR',
      ltp: 1,
      observation: {
        asOf: '2026-12-15T09:30:00Z',
        receivedAt: '2026-12-15T09:30:01Z',
        freshnessVerdict: 'GOOD',
        sourceClassification: 'EXCHANGE',
        lineageHash: 'a'.repeat(64),
      },
      staleObservation: null,
      storedDivergence: 0,
      readError: null,
    },
    weights: {
      storedPct: 100,
      observedShareOfValuedPct: 100,
      basis: 'OF_VALUED_SUBTOTAL',
      suppressionReason: null,
    },
  });
  return valuationResponseFixture({
    rows: [hostile],
    view: {
      consistencyErrors: [
        {
          code: 'SYNTHETIC_WARNING',
          holdingKey: 'r5:sha256(fixture):hostile',
          ordinal: 0,
          detail: '=HYPERLINK("http://example.invalid","click") — synthetic detail',
        },
      ],
    },
  });
}
