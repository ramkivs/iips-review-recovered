/**
 * Portfolio Valuation — the operator-triggered live valuation of one stored portfolio.
 *
 * MOUNTED WHERE
 *
 *   On the existing `/user-portfolios/:portfolioId` detail surface, below the stored-facts
 *   summary. `:portfolioId` is the selector's own answer: the link the operator already
 *   followed. Nothing here introduces a second way to choose a portfolio (`DUV-11`) — the
 *   component receives the id as a prop and forwards it, and when it has none it omits the
 *   field so the server's own resolution (owner-scoped, most-recently-updated) applies. There
 *   is no local preference, no store and no fallback list.
 *
 * WHY THERE IS A BUTTON AND WHY IT IS NOT PRESSED FOR YOU
 *
 *   `POST /api/investment/valuation` can dispatch vendor quote requests and consume vendor
 *   budget (design §8.1). So it is never called on mount, on navigation or on a timer: this
 *   component issues no request until the operator presses the button, and the button says
 *   what it costs. One press is exactly one request — the client does not retry. That is the
 *   whole reason the route is POST rather than GET (`DUV-3`), and a screen that called it
 *   automatically would quietly undo that decision.
 *
 * WHAT THE SURFACE MAY AND MAY NOT SAY
 *
 *   - Every figure is the server envelope's. No total, coverage or weight is computed here.
 *     `weights` is `NOT_EMITTED_DUV_12_UNDECIDED` and the surface renders that fact, not a
 *     number (`DUV-12` remains deferred).
 *   - `observedMarketValue: null` renders as unavailable, never as zero. Zero would be a
 *     fabricated valuation for a portfolio nothing could value.
 *   - A `STORED_HOLDING_ROW` exchange source is rendered with its own label. The rung is
 *     non-authoritative (`DUV-2`) and the note repeats that; the surface never presents rung 2
 *     as governed, and it never hides it either — hiding it would make an unresolved exchange
 *     look governed.
 *   - A stale prior observation is shown in its own column as a prior observation, never
 *     merged into the current one and never counted (`P2-1`).
 *   - `consistencyErrors` are disclosed verbatim. The envelope is still served, so the
 *     surface must not present a disagreement as either a clean read or a failure.
 *
 * NOT SHOWN, DELIBERATELY: the read counters are a spend receipt. They are rendered as
 * counts of what was asked for, never as capacity, headroom or a capability claim.
 */
import { useCallback, useMemo, useState } from 'react';
import {
  fetchPortfolioValuation,
  ValuationApiError,
  type ValuationResponse,
  type ValuationRow,
} from '../../api/portfolioValuation';
import { DataTable, MetricCard, MetricGroup, type Column } from '../../components/data/DataComponents';
import { BrokerButton, BrokerNotice, BrokerPanel } from '../../components/broker/BrokerWorkspace';
import { LoadingState } from '../../components/state/StateComponents';
import { formatInr } from '../user-portfolios/UserPortfolioStates';
import { notAvailable } from '../investment/investmentCopy';

/** Human labels for the three rungs. Rung 2's label carries the non-authoritative marker. */
const EXCHANGE_SOURCE_LABEL: Readonly<Record<string, string>> = {
  GOVERNED_LISTING: 'Governed listing',
  STORED_HOLDING_ROW: 'Stored holding row — non-authoritative',
  UNRESOLVED: 'Unresolved',
};

const VALUATION_STATUS_LABEL: Readonly<Record<string, string>> = {
  VALUED: 'Valued',
  NOT_VALUED_STALE: 'Stale — not valued',
  NOT_VALUED_UNAVAILABLE: 'Unavailable — not valued',
  NOT_VALUED_UNKNOWN: 'Not attempted — not valued',
  IDENTITY_UNRESOLVED: 'Identity unresolved — not valued',
};

type RequestState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly response: ValuationResponse }
  | { readonly kind: 'error'; readonly error: ValuationApiError };

function ExchangeSourceCell({ row }: { readonly row: ValuationRow }): JSX.Element {
  const label = EXCHANGE_SOURCE_LABEL[row.identity.exchangeSource] ?? row.identity.exchangeSource;
  return (
    <span data-testid={`exchange-source-${String(row.ordinal)}`}>
      {label}
      {row.identity.exchangeSourceAuthoritative ? null : (
        <div className="muted">not authoritative</div>
      )}
    </span>
  );
}

/**
 * `DUV-12` weight for one row.
 *
 * Two figures, both labelled, never one silently chosen:
 *   - the observed share of the VALUED SUBTOTAL, when the server published one;
 *   - IPD's stored revision weight, which is the complete one (it covers the whole portfolio).
 *
 * An absent observed share renders the server's own reason, never `0%`. A missing weight that
 * displayed as zero would read as "this holding is worthless", which is a different and false claim.
 */
const SUPPRESSION_TEXT: Readonly<Record<string, string>> = {
  ROW_NOT_VALUED: 'no current weight — this holding was not valued',
  MIXED_CURRENCIES: 'no current weight — mixed currencies',
  NO_VALUED_SUBTOTAL: 'no current weight — nothing in this portfolio was valued',
};

/**
 * `DUV-13` — every weight is displayed at exactly this many decimal places.
 *
 * `formatPct` (2 dp) is used rather than `formatPct4` so both weights and the residual are shown on
 * one basis. The server keeps full calculation precision; this is a rendering choice only, and the
 * payload states it as `displayPrecisionPct` so the two cannot drift apart.
 */
const WEIGHT_DISPLAY_DP = 2;

/**
 * Renders a weight at the display precision, so the column and the residual cannot disagree.
 *
 * A dedicated formatter (rather than `formatPct`) keeps the precision in ONE place: if `DUV-13`
 * ever changes, the column, the stored comparison and the residual disclosure all move together.
 */
function formatWeightPct(value: number): string {
  return `${value.toFixed(WEIGHT_DISPLAY_DP)}%`;
}

/**
 * `DUV-6` — the OBSERVED weight is primary; the stored weight is secondary comparison information.
 *
 * "Primary" is expressed as emphasis and order, not as a different number: the current weight leads
 * and is bold, the stored revision weight follows in muted text with an explicit label. A reader
 * cannot take one for the other because each carries its own label, and the label says which
 * question it answers ("current" vs "stored, at import").
 *
 * `DUV-13` — both at exactly 2 dp.
 */
function WeightCell({ row }: { readonly row: ValuationRow }): JSX.Element {
  const { weights } = row;
  const share = weights.observedShareOfValuedPct;
  return (
    <span data-testid={`weight-${String(row.ordinal)}`}>
      {share === null ? (
        <span className="muted" data-testid={`weight-primary-${String(row.ordinal)}`}>
          {SUPPRESSION_TEXT[weights.suppressionReason ?? ''] ?? 'no current weight'}
        </span>
      ) : (
        <strong data-testid={`weight-primary-${String(row.ordinal)}`}>
          {formatWeightPct(share)}
        </strong>
      )}
      <div className="muted" data-testid={`weight-stored-${String(row.ordinal)}`}>
        stored {formatWeightPct(weights.storedPct)}
      </div>
    </span>
  );
}

function ValuationCell({ row }: { readonly row: ValuationRow }): JSX.Element {
  const { valuation } = row;
  const status = VALUATION_STATUS_LABEL[valuation.status] ?? valuation.status;
  return (
    <span data-testid={`valuation-status-${String(row.ordinal)}`}>
      <strong>{status}</strong>
      <div className="muted">
        {valuation.observedMarketValue === null
          ? notAvailable('no current observation, so no observed value')
          : `${formatInr(valuation.observedMarketValue)}${valuation.currency === null ? '' : ` ${valuation.currency}`}`}
      </div>
      {valuation.observation === null ? null : (
        <div className="muted">as of {valuation.observation.asOf ?? 'unknown instant'}</div>
      )}
      {valuation.staleObservation === null ? null : (
        // P2-1: a real prior observation, kept separate and stated as not current.
        <div className="muted" data-testid={`stale-observation-${String(row.ordinal)}`}>
          prior observation {formatInr(valuation.staleObservation.ltp)} as of {valuation.staleObservation.asOf}
          {' — not current, not counted'}
        </div>
      )}
      {valuation.readError === null ? null : (
        <div className="muted">read error: {valuation.readError.code}</div>
      )}
    </span>
  );
}

const ROW_COLUMNS: readonly Column<ValuationRow>[] = [
  { key: 'symbol', header: 'Symbol', render: (row) => row.symbol ?? notAvailable('no stored symbol') },
  {
    key: 'quantity',
    header: 'Quantity',
    render: (row) => String(row.quantity),
  },
  {
    key: 'storedValue',
    header: 'Stored value',
    // A labelled revision fact: what was recorded, not what the market says.
    render: (row) => (
      <span>
        {formatInr(row.stored.marketValue)}
        <div className="muted">stored, not observed</div>
      </span>
    ),
  },
  {
    key: 'weight',
    // The header names the PRIMARY basis first and what it is a share OF, so the column cannot be
    // read as "share of the portfolio". The stored figure is named as the comparison it is.
    header: 'Current weight (of valued) · stored at import',
    render: (row) => <WeightCell row={row} />,
  },
  { key: 'exchangeSource', header: 'Exchange source', render: (row) => <ExchangeSourceCell row={row} /> },
  { key: 'valuation', header: 'Valuation', render: (row) => <ValuationCell row={row} /> },
  {
    key: 'execution',
    header: 'Execution',
    render: (row) => (
      <span>
        {row.execution.status}
        {row.quote.failureCode === null ? null : <div className="muted">{row.quote.failureCode}</div>}
      </span>
    ),
  },
];

export interface PortfolioValuationPanelProps {
  /** The portfolio the existing selector resolved. Omitted means the server decides. */
  readonly portfolioId?: string | null;
}

export function PortfolioValuationPanel({ portfolioId }: PortfolioValuationPanelProps): JSX.Element {
  const [state, setState] = useState<RequestState>({ kind: 'idle' });

  const value = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const response = await fetchPortfolioValuation({ portfolioId: portfolioId ?? null });
      setState({ kind: 'loaded', response });
    } catch (error: unknown) {
      setState({
        kind: 'error',
        error:
          error instanceof ValuationApiError
            ? error
            : new ValuationApiError(0, 'the valuation request failed'),
      });
    }
  }, [portfolioId]);

  const response = state.kind === 'loaded' ? state.response : null;

  const totals = response?.view.totals ?? null;
  // Counts only. Every number is the server envelope's; none is derived here.
  const cards = useMemo(() => {
    if (totals === null) return [];
    return [
      { label: 'Positions', value: totals.positions },
      { label: 'Valued', value: totals.valued },
      { label: 'Unvalued (active)', value: totals.unvaluedActive },
      { label: 'Identity unresolved', value: totals.identityUnresolved },
    ];
  }, [totals]);

  return (
    <BrokerPanel
      eyebrow="Live valuation"
      title="Portfolio valuation"
      hint={
        <span>
          Reads current quotes for this portfolio&apos;s holdings. <strong>This can spend market-data
          budget</strong>: a first read outside the freshness window dispatches one quote request per
          holding. It changes no portfolio data.
        </span>
      }
      aside={
        <BrokerButton
          variant="primary"
          onClick={() => void value()}
          disabled={state.kind === 'loading'}
          data-testid="value-portfolio"
        >
          {state.kind === 'loading' ? 'Valuing…' : 'Value this portfolio'}
        </BrokerButton>
      }
    >
      {state.kind === 'idle' ? (
        <p className="muted" data-testid="valuation-idle">
          Not valued yet. Valuation is run only when you ask for it, because it can spend
          market-data budget; the stored values above are the recorded ones.
        </p>
      ) : null}

      {state.kind === 'idle' ? (
        // DUV-14 scope statement, reciprocal to the post-import confirmation panel.
        <p className="muted" style={{ fontSize: 12 }} data-testid="valuation-scope">
          Daily valuation of this portfolio at its current revision. To confirm what a specific
          import committed, use the sourced valuation shown after the import.
        </p>
      ) : null}

      {state.kind === 'loading' ? <LoadingState /> : null}

      {state.kind === 'error' ? (
        <div data-testid="valuation-error">
        <BrokerNotice tone="warning" title="Valuation not available" alert>
          <p data-testid="valuation-error-message">{state.error.message}</p>
          {state.error.kind === 'UNAVAILABLE' ? (
            <p className="muted">
              A server precondition is absent, so nothing was valued and no market data was requested.
              No figure is shown because none was produced.
            </p>
          ) : null}
          {state.error.kind === 'USER_VISIBLE' || state.error.code === 'NO_PORTFOLIOS' ? (
            <p className="muted">No portfolio was read. Create or select a portfolio and try again.</p>
          ) : null}
          {state.error.kind === 'USER_VISIBLE' && state.error.code !== 'NO_PORTFOLIOS' ? (
            <p className="muted">
              The requested portfolio is not available on this owner binding. Choose another portfolio.
            </p>
          ) : null}
          <p className="muted">
            Retrying spends again if the previous attempt dispatched quotes. Retry only when you mean to.
          </p>
        </BrokerNotice>
        </div>
      ) : null}

      {response !== null && totals !== null ? (
        <div data-testid="valuation-result">
          <MetricGroup label="Valuation totals">
            {cards.map((card) => (
              <MetricCard key={card.label} label={card.label} value={card.value} />
            ))}
          </MetricGroup>

          <p style={{ fontSize: 13 }} data-testid="valuation-capture">
            Portfolio <strong>{response.selection.portfolioId}</strong> at revision{' '}
            {String(response.view.capture.revision)}, captured {response.view.capture.capturedAt}.
            {response.selection.reason === 'REQUESTED'
              ? ' Using the portfolio you selected.'
              : response.selection.reason === 'ONLY_PORTFOLIO'
                ? ' The only portfolio on this binding.'
                : ' Default: the most recently updated portfolio on this binding.'}
          </p>

          {totals.observedMarketValue === null ? (
            <p role="status" data-testid="valuation-no-total">
              {notAvailable(
                totals.mixedCurrencies
                  ? 'Observed total not shown: the valued holdings span more than one currency.'
                  : 'Observed total not shown: nothing in this portfolio could be valued.',
              )}
            </p>
          ) : (
            <p data-testid="valuation-total">
              Observed value <strong>{formatInr(totals.observedMarketValue)}</strong>
              {totals.observedTotalIsPartial ? ' (partial — some holdings are not valued)' : ''}
              {totals.observedCoverageOfStoredPct === null
                ? ''
                : ` — a reference covering ${totals.observedCoverageOfStoredPct.toFixed(2)}% of the stored active value`}
            </p>
          )}

          {/*
            DUV-12. The basis is stated in words, because "weight" alone does not say which
            denominator was used and the two bases answer different questions.
          */}
          <p className="muted" style={{ fontSize: 12 }} data-testid="valuation-weights">
            {response.view.weights.observedValuedSubtotal === null ? (
              <>
                Observed weights are not shown:{' '}
                {response.view.weights.mixedCurrencies
                  ? 'this portfolio spans more than one currency, and a share across currencies has no meaning without a rate.'
                  : 'nothing in this portfolio could be valued, so there is no subtotal to divide by.'}{' '}
                Stored weights are shown per holding and are revision facts.
              </>
            ) : (
              <>
                The <strong>current weight</strong> is the primary figure: each holding&apos;s present
                value as a share of the <strong>valued subtotal</strong> (
                {formatInr(response.view.weights.observedValuedSubtotal)}
                {response.view.weights.currency === null ? '' : ` ${response.view.weights.currency}`}),
                not of the whole portfolio. It covers the valued holdings only
                {totals.unvaluedActive > 0
                  ? `, so it does not add to 100% while ${String(totals.unvaluedActive)} holding(s) remain unvalued`
                  : ''}
                . The <strong>stored weight</strong> shown beneath it is what IPD recorded at import —
                a revision fact kept for comparison, not a second opinion on the current value. Both
                are shown to {String(response.view.weights.displayPrecisionPct)} decimal places.
                {response.view.weights.roundingResidualPct === 0
                  ? ''
                  : ` Rounding each current weight to ${String(response.view.weights.displayPrecisionPct)} decimal places leaves the column summing to ${response.view.weights.displayedShareSumPct.toFixed(2)}% rather than exactly 100%. No weight has been adjusted to make the total tidy.`}
              </>
            )}
          </p>

          <p className="muted" style={{ fontSize: 12 }} data-testid="valuation-exchange-ladder">
            Exchange resolution used three rungs — governed listing, then the stored holding row
            (non-authoritative), then unresolved:
            {response.view.rowsByExchangeSource.map((bucket) => (
              <span key={bucket.exchangeSource} data-testid={`ladder-${bucket.exchangeSource}`}>
                {' '}
                {EXCHANGE_SOURCE_LABEL[bucket.exchangeSource] ?? bucket.exchangeSource}: {String(bucket.rows)}{' '}
                row(s), {String(bucket.valued)} valued.
              </span>
            ))}
          </p>

          {totals.staleObservationCount > 0 ? (
            <p className="muted" style={{ fontSize: 12 }} data-testid="valuation-stale-count">
              {String(totals.staleObservationCount)} holding(s) show a prior observation only. Those
              observations are not current and are not included in the observed value.
            </p>
          ) : null}

          {response.view.consistencyErrors.length > 0 ? (
            <BrokerNotice tone="warning" title="Disagreement between the read and the valuation">
              <ul data-testid="valuation-consistency-errors">
                {response.view.consistencyErrors.map((error) => (
                  <li key={`${error.code}:${error.message}`}>{`${error.code}: ${error.message}`}</li>
                ))}
              </ul>
              <p className="muted">
                The valuation is shown as produced. This is a disclosed disagreement, not a
                reclassification: neither side was silently rewritten.
              </p>
            </BrokerNotice>
          ) : null}

          <p className="muted" style={{ fontSize: 12 }} data-testid="valuation-counts">
            Asked about {String(response.read.identitiesAttempted)} holding(s); the boundary served{' '}
            {String(response.read.identitiesServed)}, refused{' '}
            {String(response.read.identitiesRefused)} and did not attempt{' '}
            {String(response.read.identitiesNotAttempted)}.
            {response.read.rateLimited ? ' The market-data rate limit was reached during this read.' : ''}
          </p>

          <DataTable
            columns={ROW_COLUMNS}
            rows={response.view.rows}
            emptyLabel="No holdings on this portfolio, so nothing was valued."
          />
        </div>
      ) : null}
    </BrokerPanel>
  );
}
