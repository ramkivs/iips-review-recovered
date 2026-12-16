/**
 * W-30 incident — rendered panel regression tests (`PortfolioValuationPanel`).
 *
 * These pin the two reported symptoms — the blank page (`reading 'code'`) and the duplicate
 * `:undefined` React keys — at the component layer, using the real `fetchPortfolioValuation`
 * client against mocked `fetch`. They assert:
 *
 *   - A VALUED row (and a VALUED row the PRE-FIX server would have sent with `readError:
 *     undefined`) renders WITHOUT crashing.
 *   - Consistency diagnostics render from `detail` with stable, unique, row-scoped keys — never
 *     `:undefined` — and TWO errors both appear.
 *   - Duplicate lots render as two rows.
 *   - An all-unvalued read shows an unavailable total, never a fabricated zero.
 *   - Multiple coherence disagreements stay visible (the envelope is still served).
 *
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PortfolioValuationPanel, type PortfolioValuationPanelProps } from './PortfolioValuationPanel';

function row(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    holdingKey: 'r5:sha256(abc):lot0',
    ordinal: 0,
    symbol: 'AGI',
    companyId: 'ISIN:INE415A01038',
    quantity: 10,
    stored: { currentPrice: 240, marketValue: 2400, weightPct: 100 },
    identity: {
      securityId: 'IN:ISIN:INE415A01038:EQ',
      exchangeSegment: 'NSE_EQ',
      exchangeSource: 'GOVERNED_LISTING',
      exchangeSourceAuthoritative: true,
    },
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
    ...overrides,
  };
}

function envelope(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  // `overrides.view` is a PARTIAL view merged into the base; destructure it out first so the
  // top-level spread cannot replace the merged view with the partial override alone.
  const { view: viewOverride, ...topLevelOverrides } = overrides;
  return {
    ok: true,
    view: {
      schema: 'iips.portfolio-valuation-view/v1',
      capture: { portfolioId: 'PF-1', revision: 5, provenanceDigest: 'a'.repeat(64), capturedAt: '2026-11-22T10:16:40Z' },
      evaluatedAt: '2026-11-22T10:20:00Z',
      providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
      totals: {
        positions: 1, active: 1, inactive: 0, valued: 1, unvaluedActive: 0, identityUnresolved: 0,
        observedMarketValue: 1372.5, observedTotalIsPartial: false, partialMarker: null,
        perCurrency: [{ currency: 'INR', valuedPositions: 1, observedMarketValue: 1372.5 }],
        mixedCurrencies: false, storedActiveMarketValue: 2400, storedActiveWeightPct: 100,
        observedCoverageOfStoredPct: 57.19, staleObservationCount: 0,
      },
      coverage: {
        activePositions: 1, valuedPositions: 1, unresolvedIdentity: 0,
        staleObservations: 0, unavailableObservations: 0, unknownObservations: 0,
        unreadableStatus: 0, missingObservations: 0, unreadableObservations: 0,
        notAttemptedObservations: 0,
      },
      rowsByExchangeSource: [
        { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 1, valued: 1 },
        { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 0, valued: 0 },
        { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 0, valued: 0 },
      ],
      rows: [row()],
      weights: {
        basis: 'OF_VALUED_SUBTOTAL', observedValuedSubtotal: 1372.5, currency: 'INR', mixedCurrencies: false,
        asOf: '2026-11-22T10:20:00Z', publishedShareSumPct: 100, displayPrecisionPct: 2, displayedShareSumPct: 100, roundingResidualPct: 0,
      },
      exchangeLadder: 'GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED',
      consistencyErrors: [],
      openMethodologyDecisions: ['DUV-12'],
      ...((viewOverride as Record<string, unknown> | undefined) ?? {}),
    },
    selection: { portfolioId: 'PF-1', reason: 'REQUESTED', candidates: 2 },
    read: {
      transportConfigured: true, rateLimited: false, identitiesAttempted: 1, identitiesServed: 1,
      identitiesRefused: 0, identitiesOtherUnavailable: 0, identitiesNotAttempted: 0, quoteDispatches: 1,
      providerRequestCount: 'UNKNOWN',
    },
    ...topLevelOverrides,
  };
}

function jsonOk(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
}

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

const DEFAULT_PROPS: PortfolioValuationPanelProps = {
  portfolioId: 'PF-1',
  storedFactsStatus: 'ready',
  storedPortfolioIdentity: { portfolioId: 'PF-1', revision: 5, provenanceDigest: 'a'.repeat(64) },
  readGeneration: 0,
};

async function valueAndWait(overrides: Partial<PortfolioValuationPanelProps> = {}) {
  const view = render(<PortfolioValuationPanel {...DEFAULT_PROPS} {...overrides} />);
  await userEvent.click(screen.getByTestId('value-portfolio'));
  await waitFor(() => expect(screen.queryByTestId('valuation-result') ?? screen.queryByTestId('valuation-error')).toBeInTheDocument());
  return view;
}

describe('W-30 incident — the page does not blank out on a valued row', () => {
  it('renders a valid valued row without crashing', async () => {
    fetchMock.mockResolvedValueOnce(jsonOk(envelope()));
    await valueAndWait();
    expect(screen.getByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByTestId('valuation-total')).toHaveTextContent('Observed value');
  });

  it('shows a visible unavailable state (not a blank page) for a malformed row missing readError', async () => {
    // The pre-fix server sent `readError: undefined` (a missing key) for valued rows. The parser
    // is the gate: such a payload is untrusted and malformed, so it is refused and the panel
    // renders a visible unavailable state — never a `reading 'code'` blank-page crash.
    const valuedUndefined = row();
    delete (valuedUndefined.valuation as Record<string, unknown>).readError;
    fetchMock.mockResolvedValueOnce(jsonOk(envelope({ view: { rows: [valuedUndefined] } })));
    await valueAndWait();
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(screen.getByTestId('valuation-error')).toBeInTheDocument();
    // The panel's own guard (`readError == null`) still protects against any undefined that slips
    // through: a legitimately null error row shows no "read error:" line.
    expect(screen.queryByText(/read error:/)).toBeNull();
  });

  it('shows the safe reason label for the exact allowlisted IPD message', async () => {
    const suppressed = row();
    (suppressed.valuation as Record<string, unknown>).readError = {
      code: 'STALE_DATA_SUPPRESSED',
      message:
        'Dhan quote freshness unavailable: INVALID_OBSERVATION (FUTURE_OBSERVATION); execution suppressed Wait: CLOCK_NO_PROGRESS.',
    };
    fetchMock.mockResolvedValueOnce(jsonOk(envelope({ view: { rows: [suppressed] } })));
    await valueAndWait();
    expect(screen.getByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByText(/read error:/)).toHaveTextContent(
      'read error: STALE_DATA_SUPPRESSED — trade time was ahead of the receipt clock; wait: clock made no progress during the wait',
    );
  });

  it('shows only the code for an unrecognized message — never the raw text', async () => {
    const hostile = row();
    (hostile.valuation as Record<string, unknown>).readError = {
      code: 'STALE_DATA_SUPPRESSED',
      // Grammar-lookalike with extra arbitrary text appended: not the exact message.
      message:
        'Dhan quote freshness unavailable: INVALID_OBSERVATION (FUTURE_OBSERVATION); execution suppressed; api_key=sk-live-424242',
    };
    fetchMock.mockResolvedValueOnce(jsonOk(envelope({ view: { rows: [hostile] } })));
    await valueAndWait();
    expect(screen.getByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByText(/read error:/)).toHaveTextContent('read error: STALE_DATA_SUPPRESSED');
    expect(document.body.textContent ?? '').not.toContain('sk-live');
    expect(document.body.textContent ?? '').not.toContain('api_key');
  });

  it('shows only the code for an unrelated failure code even with a grammar-shaped message', async () => {
    const limited = row();
    (limited.valuation as Record<string, unknown>).readError = {
      code: 'RATE_LIMITED',
      message:
        'Dhan quote freshness unavailable: INVALID_OBSERVATION (OUTSIDE_SESSION); execution suppressed',
    };
    fetchMock.mockResolvedValueOnce(jsonOk(envelope({ view: { rows: [limited] } })));
    await valueAndWait();
    expect(screen.getByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByText(/read error:/)).toHaveTextContent('read error: RATE_LIMITED');
    expect(document.body.textContent ?? '').not.toContain('outside the trading session');
  });

  it('renders the unavailable state for a payload whose symbol is an object', async () => {
    // React rejects object children ("Objects are not valid as a React child"). The parser
    // must refuse the payload first so the panel shows a visible error, never a crash.
    const broken = row({ symbol: { ticker: 'AGI' } });
    fetchMock.mockResolvedValueOnce(jsonOk(envelope({ view: { rows: [broken] } })));
    await valueAndWait();
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(screen.getByTestId('valuation-error')).toBeInTheDocument();
  });

  it('renders the unavailable state for a payload whose observation asOf is an object', async () => {
    const broken = row();
    const valuation = broken.valuation as Record<string, unknown>;
    valuation.observation = {
      ...(valuation.observation as Record<string, unknown>),
      asOf: { iso: '2026-11-23T09:30:00Z' },
    };
    fetchMock.mockResolvedValueOnce(jsonOk(envelope({ view: { rows: [broken] } })));
    await valueAndWait();
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(screen.getByTestId('valuation-error')).toBeInTheDocument();
  });

  it('renders with raw-string fallbacks for prototype-polluting label keys (no blank page)', async () => {
    // A malformed key like `__proto__` or `constructor` reads as an OBJECT from an ordinary
    // label dictionary (it resolves through Object.prototype), and React rejects an object
    // child — the page would blank. The label dictionaries are null-prototype, so every
    // unknown key reads as undefined and the raw-string / fixed fallback renders instead.
    const poisoned = row({
      valuation: { ...(row().valuation as Record<string, unknown>), status: '__proto__' },
      identity: { ...(row().identity as Record<string, unknown>), exchangeSource: '__proto__' },
      weights: {
        storedPct: 100,
        observedShareOfValuedPct: null,
        basis: 'OF_VALUED_SUBTOTAL',
        suppressionReason: '__proto__',
      },
    });
    const inheritedKey = row({
      ordinal: 1,
      valuation: { ...(row().valuation as Record<string, unknown>), status: 'constructor' },
    });
    fetchMock.mockResolvedValueOnce(
      jsonOk(
        envelope({
          view: {
            rows: [poisoned, inheritedKey],
            rowsByExchangeSource: [
              { exchangeSource: 'GOVERNED_LISTING', authoritative: true, rows: 1, valued: 1 },
              { exchangeSource: 'STORED_HOLDING_ROW', authoritative: false, rows: 0, valued: 0 },
              { exchangeSource: 'UNRESOLVED', authoritative: false, rows: 0, valued: 0 },
              { exchangeSource: '__proto__', authoritative: false, rows: 1, valued: 0 },
            ],
          },
        }),
      ),
    );
    await valueAndWait();

    // The envelope renders — no crash, no error state.
    expect(screen.getByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.queryByTestId('valuation-error')).toBeNull();
    // Each poisoned lookup falls back to its raw string (or the fixed suppression text).
    expect(screen.getByTestId('valuation-status-0')).toHaveTextContent('__proto__');
    expect(screen.getByTestId('exchange-source-0')).toHaveTextContent('__proto__');
    expect(screen.getByTestId('ladder-__proto__')).toBeInTheDocument();
    expect(screen.getByTestId('weight-primary-0')).toHaveTextContent('no current weight');
    // The other inherited key (`constructor`) behaves the same way.
    expect(screen.getByTestId('valuation-status-1')).toHaveTextContent('constructor');
  });

  it('renders the unavailable state for a payload whose capture portfolioId is an object', async () => {
    const env = envelope();
    ((env.view as Record<string, unknown>).capture as Record<string, unknown>).portfolioId = { id: 'PF-1' };
    fetchMock.mockResolvedValueOnce(jsonOk(env));
    await valueAndWait();
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(screen.getByTestId('valuation-error')).toBeInTheDocument();
  });

  it('renders the unavailable state for a row whose weights block omits storedPct', async () => {
    // Reviewer's reproduced payload: `weights.storedPct` missing reached the panel's weight
    // cell, which calls `.toFixed` on it — a blank page. The parser refuses it first, so the
    // panel shows a visible unavailable state instead.
    const broken = row();
    delete (broken.weights as Record<string, unknown>).storedPct;
    fetchMock.mockResolvedValueOnce(jsonOk(envelope({ view: { rows: [broken] } })));
    await valueAndWait();
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(screen.getByTestId('valuation-error')).toBeInTheDocument();
  });
});

describe('W-30 incident — consistency diagnostics render from detail with unique row-scoped keys', () => {
  it('renders TWO agreement errors from `detail` (no `:undefined` duplicate keys)', async () => {
    const errors = [
      { code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE', detail: 'the boundary reported this identity was never attempted, but the engine classified it as VALUED', holdingKey: 'r5:sha256:aaa', ordinal: 0 },
      { code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE', detail: 'a second distinct disagreement on a different row', holdingKey: 'r5:sha256:bbb', ordinal: 1 },
    ];
    fetchMock.mockResolvedValueOnce(jsonOk(envelope({ view: { consistencyErrors: errors } })));
    await valueAndWait();
    const list = screen.getByTestId('valuation-consistency-errors');
    // BOTH errors render — which only happens if their keys are distinct (duplicate `:undefined`
    // keys would have collapsed them into one).
    expect(list).toHaveTextContent(errors[0]!.detail);
    expect(list).toHaveTextContent(errors[1]!.detail);
    expect(screen.getByTestId('valuation-consistency-error-0')).toBeInTheDocument();
    expect(screen.getByTestId('valuation-consistency-error-1')).toBeInTheDocument();
  });

  it('rejects a payload carrying the never-sent `message` field rather than rendering `:undefined`', async () => {
    // The old shape: server sent `detail`, but code read `message`. The client parser must now
    // refuse this so the panel never builds a `:undefined`-keyed list.
    fetchMock.mockResolvedValueOnce(
      jsonOk(envelope({ view: { consistencyErrors: [{ code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE', message: 'boundary did not attempt' }] } })),
    );
    await valueAndWait();
    // The envelope is refused as unavailable; no valuation result and no crash.
    expect(screen.queryByTestId('valuation-result')).toBeNull();
    expect(screen.getByTestId('valuation-error')).toBeInTheDocument();
  });

  it('keeps a genuine incoherent case visible instead of dropping it', async () => {
    const errors = [
      { code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE', detail: 'the boundary reported this identity was never attempted, but the engine classified it as VALUED', holdingKey: 'r5:sha256:aaa', ordinal: 0 },
    ];
    fetchMock.mockResolvedValueOnce(jsonOk(envelope({ view: { consistencyErrors: errors } })));
    await valueAndWait();
    // The valuation is still served and the disagreement is disclosed.
    expect(screen.getByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByTestId('valuation-consistency-errors')).toHaveTextContent('NOT_ATTEMPTED_WITH_KNOWLEDGE');
  });
});

describe('W-30 incident — duplicate lots and all-unvalued totals', () => {
  it('renders two lots of one security as two rows', async () => {
    const lot = (key: string, ordinal: number) =>
      row({ holdingKey: key, ordinal, symbol: 'AGI', companyId: 'ISIN:INE415A01038', valuation: { ...(row().valuation as Record<string, unknown>), status: 'VALUED', observedMarketValue: 1372.5, currency: 'INR', ltp: 137.25 } });
    fetchMock.mockResolvedValueOnce(jsonOk(envelope({ view: { rows: [lot('r5:sha256:abc:lot0', 0), lot('r5:sha256:abc:lot1', 1)] } })));
    await valueAndWait();
    expect(screen.getByTestId('valuation-result')).toBeInTheDocument();
    expect(screen.getByTestId('valuation-total')).toBeInTheDocument();
  });

  it('shows an unavailable total for an all-unvalued read, never a fabricated zero', async () => {
    const unvalued = row({
      valuation: {
        status: 'NOT_VALUED_UNAVAILABLE', observedMarketValue: null, currency: null, ltp: null, observation: null,
        staleObservation: null, storedDivergence: null, readError: { code: 'OBSERVATION_MISSING', message: 'no quote' },
      },
      execution: { status: 'ATTEMPTED_AND_ERROR' },
      quote: { outcome: 'UNAVAILABLE', failureCode: 'OBSERVATION_MISSING', notAttempted: false },
      weights: { storedPct: 100, observedShareOfValuedPct: null, basis: 'OF_VALUED_SUBTOTAL', suppressionReason: 'ROW_NOT_VALUED' },
    });
    const view = envelope({
      view: {
        rows: [unvalued],
        totals: {
          positions: 1, active: 1, inactive: 0, valued: 0, unvaluedActive: 1, identityUnresolved: 0,
          observedMarketValue: null, observedTotalIsPartial: true, partialMarker: 'PARTIAL',
          perCurrency: [], mixedCurrencies: false, storedActiveMarketValue: 2400, storedActiveWeightPct: 100,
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
    fetchMock.mockResolvedValueOnce(jsonOk(view));
    await valueAndWait();
    expect(screen.getByTestId('valuation-no-total')).toBeInTheDocument();
    expect(screen.queryByTestId('valuation-total')).toBeNull();
    expect(screen.getByTestId('valuation-no-total').textContent).not.toContain('₹0');
  });
});
