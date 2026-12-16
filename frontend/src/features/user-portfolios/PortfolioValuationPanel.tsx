/**
 * Portfolio Valuation — the operator-triggered live valuation of one stored portfolio.
 *
 * MOUNTED WHERE
 *
 *   On the existing `/user-portfolios/:portfolioId` detail surface, below the stored-facts
 *   summary. `:portfolioId` is the selector's own answer: the link the operator already
 *   followed. Nothing here introduces a second way to choose a portfolio (`DUV-11`) — the
 *   component receives the route id and the matching identity from a successful stored read.
 *   Without both, the spend-incurring action is disabled; the panel never falls back to the
 *   server's default portfolio selection. There is no local preference, store or fallback list.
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
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
import { abandonValuationWindow, openValuationWindow } from './valuation/valuationResultHandoff';
import { readErrorDisplayText } from './valuation/valuationReadErrorReason';

/**
 * A label dictionary with a NULL prototype, for lookups keyed by untrusted payload strings.
 *
 * An ordinary object inherits `__proto__`, `constructor`, `toString` and the rest of
 * `Object.prototype`, so `dict[untrustedKey]` on a malformed key like `__proto__` resolves to
 * an inherited object (or function) rather than `undefined` — and React rejects an object
 * child, blanking the page. A null-prototype dictionary has no inherited properties: every
 * unknown key reads as `undefined`, so the `?? fallback` renders the raw string instead.
 */
function ownLabels(entries: Readonly<Record<string, string>>): Readonly<Record<string, string>> {
  return Object.freeze(Object.assign(Object.create(null), entries));
}

/** Human labels for the three rungs. Rung 2's label carries the non-authoritative marker. */
/** Shared with the dedicated valuation result page and its exports (identical dictionaries). */
export const EXCHANGE_SOURCE_LABEL: Readonly<Record<string, string>> = ownLabels({
  GOVERNED_LISTING: 'Governed listing',
  STORED_HOLDING_ROW: 'Stored holding row — non-authoritative',
  UNRESOLVED: 'Unresolved',
});

/** Shared with the dedicated valuation result page and its exports (identical dictionaries). */
export const VALUATION_STATUS_LABEL: Readonly<Record<string, string>> = ownLabels({
  VALUED: 'Valued',
  NOT_VALUED_STALE: 'Stale — not valued',
  NOT_VALUED_UNAVAILABLE: 'Unavailable — not valued',
  NOT_VALUED_UNKNOWN: 'Not attempted — not valued',
  IDENTITY_UNRESOLVED: 'Identity unresolved — not valued',
});

export interface StoredPortfolioIdentity {
  readonly portfolioId: string;
  readonly revision: number;
  readonly provenanceDigest: string;
}

export type StoredFactsReadStatus = 'loading' | 'ready' | 'unavailable';

type RequestState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading'; readonly bindingKey: string }
  | { readonly kind: 'loaded'; readonly bindingKey: string; readonly response: ValuationResponse }
  | { readonly kind: 'error'; readonly bindingKey: string; readonly error: ValuationApiError }
  | {
      readonly kind: 'identity-mismatch';
      readonly bindingKey: string;
      readonly captured: StoredPortfolioIdentity;
      readonly selectionPortfolioId: string;
      readonly latest: StoredPortfolioIdentity;
    };

type CurrentBinding = {
  readonly key: string;
  readonly selectedPortfolioId: string | null;
  readonly storedFactsStatus: StoredFactsReadStatus;
  readonly storedIdentity: StoredPortfolioIdentity | null;
  readonly canValue: boolean;
};

function sameStoredIdentity(a: StoredPortfolioIdentity, b: StoredPortfolioIdentity): boolean {
  return a.portfolioId === b.portfolioId && a.revision === b.revision && a.provenanceDigest === b.provenanceDigest;
}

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
/** Shared with the dedicated valuation result page and its exports (identical dictionaries). */
export const SUPPRESSION_TEXT: Readonly<Record<string, string>> = ownLabels({
  ROW_NOT_VALUED: 'no current weight — this holding was not valued',
  MIXED_CURRENCIES: 'no current weight — mixed currencies',
  NO_VALUED_SUBTOTAL: 'no current weight — nothing in this portfolio was valued',
});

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
/** Shared with the dedicated valuation result page and its exports. */
export function formatWeightPct(value: number): string {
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
      {/* `== null` covers both `null` and the incident's `undefined` (a valued row whose
          server field was absent). Guarding here means a malformed row can never crash the
          panel with `reading 'code'`; it simply shows no read-error line. */}
      {valuation.readError == null ? null : (
        <div className="muted">read error: {readErrorDisplayText(valuation.readError)}</div>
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
        {row.execution.status === 'NOT_ATTEMPTED' && row.quote.failureCode === 'RATE_LIMITED'
          ? 'Not attempted after the read-wide rate-limit stop'
          : row.execution.status === 'ATTEMPTED_AND_REFUSED' && row.quote.failureCode === 'RATE_LIMITED'
            ? 'Attempted; local IPD boundary reported rate limit'
            : row.execution.status === 'ATTEMPTED_AND_ERROR'
              ? 'Attempted; quote outcome unavailable or unreadable'
              : row.execution.status}
        {row.quote.failureCode === null ? null : <div className="muted">{row.quote.failureCode}</div>}
      </span>
    ),
  },
];

export interface PortfolioValuationPanelProps {
  /** The portfolio selected by the existing detail route. A valuation is disabled without it. */
  readonly portfolioId?: string | null;
  /** Identity from the latest successful, independent stored-portfolio read. */
  readonly storedPortfolioIdentity: StoredPortfolioIdentity | null;
  /** Loading/unavailable facts invalidate prior results and prevent a new spend-incurring POST. */
  readonly storedFactsStatus: StoredFactsReadStatus;
  /** Incremented at every detail refresh boundary, even if the stored identity is unchanged. */
  readonly readGeneration: number;
  /**
   * Notifies the parent of the currently visible, identity-matched valuation response, or `null`
   * whenever the panel is idle, loading, errored, identity-mismatched, invalidated by a binding
   * change, or unmounted.
   */
  readonly onValuationChange?: (response: ValuationResponse | null) => void;
}

export function PortfolioValuationPanel({
  portfolioId,
  storedPortfolioIdentity,
  storedFactsStatus,
  readGeneration,
  onValuationChange,
}: PortfolioValuationPanelProps): JSX.Element {
  const selectedPortfolioId = portfolioId ?? null;
  const identityMatchesSelection =
    selectedPortfolioId !== null &&
    storedPortfolioIdentity !== null &&
    storedPortfolioIdentity.portfolioId === selectedPortfolioId;
  const canValue = storedFactsStatus === 'ready' && identityMatchesSelection;
  const bindingKey = JSON.stringify([
    selectedPortfolioId,
    readGeneration,
    storedFactsStatus,
    storedPortfolioIdentity?.portfolioId ?? null,
    storedPortfolioIdentity?.revision ?? null,
    storedPortfolioIdentity?.provenanceDigest ?? null,
  ]);
  const currentBinding: CurrentBinding = {
    key: bindingKey,
    selectedPortfolioId,
    storedFactsStatus,
    storedIdentity: storedPortfolioIdentity,
    canValue,
  };
  const currentBindingRef = useRef(currentBinding);
  currentBindingRef.current = currentBinding;
  const requestGenerationRef = useRef(0);
  const previousBindingKeyRef = useRef(bindingKey);
  const [state, setState] = useState<RequestState>({ kind: 'idle' });

  // Invalidate the in-flight request before the browser can paint the new binding. The render-time
  // binding-key check below also hides an old result in the commit where the props first change.
  useLayoutEffect(() => {
    if (previousBindingKeyRef.current === bindingKey) return;
    previousBindingKeyRef.current = bindingKey;
    requestGenerationRef.current += 1;
    setState({ kind: 'idle' });
  }, [bindingKey]);

  const value = useCallback(async () => {
    const requestBinding = currentBindingRef.current;
    if (!requestBinding.canValue || requestBinding.selectedPortfolioId === null || requestBinding.storedIdentity === null) return;
    // Open the result window synchronously, inside the click's user activation — browsers
    // block window.open() raised after the async valuation read. Failure paths close it.
    openValuationWindow();
    const requestGeneration = ++requestGenerationRef.current;
    const requestedBindingKey = requestBinding.key;
    setState({ kind: 'loading', bindingKey: requestedBindingKey });
    const isStillCurrent = (): boolean => {
      const latest = currentBindingRef.current;
      return requestGenerationRef.current === requestGeneration && latest.key === requestedBindingKey && latest.canValue;
    };
    try {
      const response = await fetchPortfolioValuation({ portfolioId: requestBinding.selectedPortfolioId });
      if (!isStillCurrent()) {
        abandonValuationWindow();
        return;
      }
      const captured = response.view.capture;
      const capturedIdentity = {
        portfolioId: captured.portfolioId,
        revision: captured.revision,
        provenanceDigest: captured.provenanceDigest,
      };
      const latest = currentBindingRef.current;
      if (
        response.selection.portfolioId !== latest.selectedPortfolioId ||
        latest.storedIdentity === null ||
        !sameStoredIdentity(capturedIdentity, latest.storedIdentity)
      ) {
        if (latest.storedIdentity !== null) {
          setState({
            kind: 'identity-mismatch',
            bindingKey: requestedBindingKey,
            captured: capturedIdentity,
            selectionPortfolioId: response.selection.portfolioId,
            latest: latest.storedIdentity,
          });
        }
        abandonValuationWindow();
        return;
      }
      setState({ kind: 'loaded', bindingKey: requestedBindingKey, response });
    } catch (error: unknown) {
      if (!isStillCurrent()) {
        abandonValuationWindow();
        return;
      }
      setState({
        kind: 'error',
        bindingKey: requestedBindingKey,
        error:
          error instanceof ValuationApiError
            ? error
            : new ValuationApiError(0, 'the valuation request failed'),
      });
    }
  }, []);

  const visibleState = state.kind === 'idle' || state.bindingKey === bindingKey ? state : { kind: 'idle' as const };
  const response = visibleState.kind === 'loaded' ? visibleState.response : null;

  const onValuationChangeRef = useRef(onValuationChange);
  onValuationChangeRef.current = onValuationChange;
  const lastReportedResponseRef = useRef<ValuationResponse | null>(null);

  useLayoutEffect(() => {
    if (lastReportedResponseRef.current === response) return;
    lastReportedResponseRef.current = response;
    onValuationChangeRef.current?.(response);
  }, [response]);

  useLayoutEffect(
    () => () => {
      abandonValuationWindow();
      if (lastReportedResponseRef.current !== null) {
        lastReportedResponseRef.current = null;
        onValuationChangeRef.current?.(null);
      }
    },
    [],
  );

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
          disabled={!canValue || visibleState.kind === 'loading'}
          data-testid="value-portfolio"
        >
          {visibleState.kind === 'loading' ? 'Valuing…' : 'Value this portfolio'}
        </BrokerButton>
      }
    >
      {!canValue && storedFactsStatus === 'loading' ? (
        <p className="muted" role="status" data-testid="valuation-facts-loading">
          Stored portfolio facts are being read or refreshed. Any prior valuation has been cleared; no new
          valuation request will be sent until the selected portfolio&apos;s revision and provenance are read.
        </p>
      ) : null}
      {!canValue && storedFactsStatus === 'unavailable' ? (
        <div data-testid="valuation-facts-unavailable">
          <BrokerNotice tone="warning" title="Stored portfolio identity unavailable">
            The latest stored revision and provenance could not be confirmed. No valuation result is presented,
            and the valuation action remains disabled until those facts are available.
          </BrokerNotice>
        </div>
      ) : null}
      {!canValue && storedFactsStatus === 'ready' ? (
        <div data-testid="valuation-facts-inconsistent">
          <BrokerNotice tone="warning" title="Stored portfolio identity does not match selection">
            The stored facts belong to a different portfolio than the selected route. No valuation can be run or
            represented as current until the read is consistent.
          </BrokerNotice>
        </div>
      ) : null}

      {canValue && visibleState.kind === 'idle' ? (
        <p className="muted" data-testid="valuation-idle">
          Not valued yet. Valuation is run only when you ask for it, because it can spend
          market-data budget; the stored values above are the recorded ones.
        </p>
      ) : null}

      {canValue && visibleState.kind === 'idle' ? (
        // DUV-14 scope statement, reciprocal to the post-import confirmation panel.
        <p className="muted" style={{ fontSize: 12 }} data-testid="valuation-scope">
          Daily valuation is available only for the successfully read stored revision and provenance.
          To confirm what a specific import committed, use the sourced valuation shown after the import.
        </p>
      ) : null}

      {visibleState.kind === 'loading' ? <LoadingState /> : null}

      {visibleState.kind === 'identity-mismatch' ? (
        <div data-testid="valuation-identity-mismatch">
          <BrokerNotice tone="warning" title="Valuation capture does not match the latest stored facts" alert>
            <p>
              The response selected portfolio <strong>{visibleState.selectionPortfolioId}</strong> and captured portfolio{' '}
              <strong>{visibleState.captured.portfolioId}</strong>, revision{' '}
              <strong>{String(visibleState.captured.revision)}</strong>, provenance{' '}
              <code>{visibleState.captured.provenanceDigest}</code>.
            </p>
            <p>
              The latest independent stored read is portfolio <strong>{visibleState.latest.portfolioId}</strong>,
              revision <strong>{String(visibleState.latest.revision)}</strong>, provenance{' '}
              <code>{visibleState.latest.provenanceDigest}</code>. The valuation figures are withheld; this response
              is not presented as current. Press the button only to make a new explicit valuation request.
            </p>
          </BrokerNotice>
        </div>
      ) : null}

      {visibleState.kind === 'error' ? (
        <div data-testid="valuation-error">
        <BrokerNotice tone="warning" title="Valuation not available" alert>
          <p data-testid="valuation-error-message">{visibleState.error.message}</p>
          {visibleState.error.kind === 'UNAVAILABLE' ? (
            <p className="muted">
              A server precondition is absent, so nothing was valued and no market data was requested.
              No figure is shown because none was produced.
            </p>
          ) : null}
          {visibleState.error.kind === 'USER_VISIBLE' || visibleState.error.code === 'NO_PORTFOLIOS' ? (
            <p className="muted">No portfolio was read. Create or select a portfolio and try again.</p>
          ) : null}
          {visibleState.error.kind === 'USER_VISIBLE' && visibleState.error.code !== 'NO_PORTFOLIOS' ? (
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

      {/*
        The inline result block is for STANDALONE panel use. When a consumer owns the
        response through `onValuationChange` (the detail page), the dedicated result
        surface — opened in a NEW window at the press — owns the display; rendering the
        same result here as well would put it on two surfaces at once.
      */}
      {response !== null && totals !== null && onValuationChange === undefined ? (
        <div data-testid="valuation-result">
          <MetricGroup label="Valuation totals">
            {cards.map((card) => (
              <MetricCard key={card.label} label={card.label} value={card.value} />
            ))}
          </MetricGroup>

          <p style={{ fontSize: 13 }} data-testid="valuation-capture">
            Portfolio <strong>{response.view.capture.portfolioId}</strong> at revision{' '}
            {String(response.view.capture.revision)}, provenance <code>{response.view.capture.provenanceDigest}</code>,
            captured {response.view.capture.capturedAt}.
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
                not of the whole portfolio. These percentages cover only the holdings we could value
                {totals.unvaluedActive > 0
                  ? `; ${String(totals.unvaluedActive)} active holding(s) remain unvalued`
                  : ''}
                . They may total about 100% of the valued subtotal; rounding can cause a small difference.
                The <strong>stored weight</strong> shown beneath it is what IPD recorded at import —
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
                  // Key is stable, unique and row-scoped: the revision-scoped `holdingKey` plus the
                  // closed-code vocabulary. (The old key used `message`, which the server never sent,
                  // so every error collapsed to the same `:undefined` key — the reported duplicate-key
                  // crash.) `detail` is the server's explanation of the disagreement.
                  <li
                    key={`${error.holdingKey}:${error.code}`}
                    data-testid={`valuation-consistency-error-${String(error.ordinal)}`}
                  >
                    {`${error.code}: ${error.detail}`}
                  </li>
                ))}
              </ul>
              <p className="muted">
                The valuation is shown as produced. This is a disclosed disagreement, not a
                reclassification: neither side was silently rewritten.
              </p>
            </BrokerNotice>
          ) : null}

          <p className="muted" style={{ fontSize: 12 }} data-testid="valuation-counts">
            Local IPD boundary: {String(response.read.identitiesAttempted)} identity dispatch attempt(s), served{' '}
            {String(response.read.identitiesServed)}, rate-limited{' '}
            {String(response.read.identitiesRefused)}, other unavailable{' '}
            {String(response.read.identitiesOtherUnavailable)}, not attempted{' '}
            {String(response.read.identitiesNotAttempted)}.
            {response.read.rateLimited ? ' A read-wide stop applied after the rate limit; other undispatched identities were not requested.' : ''}
            {' '}Provider request count is unknown; local boundary dispatch does not establish provider contact.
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
