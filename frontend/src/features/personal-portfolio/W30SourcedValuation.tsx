/**
 * W-30 — read-only sourced valuation of ONE persisted revision.
 *
 * SCOPE (`DUV-14`, decided 2026-12-12): this surface is **post-import confirmation**. It answers
 * "what did the revision I just committed actually value at, and from what evidence?" — it is not
 * the daily portfolio view. That remains the Increment 1 screen (`POST /api/investment/valuation`
 * on `/user-portfolios/:portfolioId`). The two are deliberately not merged: they answer different
 * questions and have different spend postures.
 *
 * SPEND POSTURE (`DUV-15`, decided 2026-12-12): the W-30 read can dispatch vendor quote requests,
 * so it is **never issued on mount**. It is issued only when the operator presses the button below,
 * matching the Increment 1 panel. Previously this component fetched in a mount effect, which meant
 * opening a portfolio spent market-data budget without being asked.
 *
 * Two mounting modes, and only one of them fetches at all:
 *   - `report` SUPPLIED (Broker Import commit): the parent already performed an independent
 *     revision readback and hands the report in. No request is ever made from here, pressed or not.
 *   - `report` ABSENT (Personal Portfolio): the operator must press to read.
 *
 * Everything about revision binding is unchanged: a report whose `capture` does not match the
 * props is withheld and explained, whether it was fetched or supplied.
 */
import { useCallback, useEffect, useState } from 'react';
import { fetchUserPortfolioValuation, type W30PortfolioValuation } from '../../api/userPortfolios';

interface Props {
  readonly portfolioId: string;
  readonly revision: number;
  readonly provenanceDigest: string;
  /** A report fetched only after an independent commit readback. Omit for the ordinary W-30 read path. */
  readonly report?: W30PortfolioValuation;
}

function positionStatusText(position: { readonly status: string; readonly readError?: { readonly code: string; readonly dispatched?: boolean; readonly notAttempted?: boolean } | null }): string {
  if (position.readError?.code === 'RATE_LIMITED' && position.readError.notAttempted === true) return 'Not attempted after the read-wide rate limit';
  if (position.readError?.code === 'RATE_LIMITED' && position.readError.dispatched === true) return 'Rate limit reported by the local IPD boundary (this request was attempted)';
  if (position.status === 'OBSERVATION_UNREADABLE') return 'Quote unavailable; request outcome retained below';
  if (position.status === 'VALUED') return 'W13 eligible observation';
  return position.status.replaceAll('_', ' ').toLowerCase();
}

/** Read-only W-30 overlay. Stored/editable fields remain untouched and visibly separate. */
export function W30SourcedValuation({ portfolioId, revision, provenanceDigest, report: suppliedReport }: Props) {
  const [state, setState] = useState<{ key: string; report: W30PortfolioValuation } | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  /**
   * The binding the operator has explicitly asked for, plus a nonce. `null` until they press.
   *
   * This is what makes the read operator-initiated rather than automatic: the effect below
   * refuses to fetch unless the binding it would fetch has been requested. Storing the KEY (not a
   * boolean) means a revision change silently withdraws the request — the new revision needs its
   * own explicit press, because it is a different, separately-priced read. The nonce makes a
   * RE-press a real second request; without it, setting the same key again would be a no-op state
   * update and the second press would silently do nothing.
   */
  const [requested, setRequested] = useState<{ readonly key: string; readonly nonce: number } | null>(null);
  const key = JSON.stringify([portfolioId, revision, provenanceDigest]);
  const suppliedReportMatches = suppliedReport !== undefined
    && suppliedReport.capture.portfolioId === portfolioId
    && suppliedReport.capture.revision === revision
    && suppliedReport.capture.provenanceDigest === provenanceDigest;
  const report = suppliedReport !== undefined
    ? suppliedReportMatches ? suppliedReport : null
    : state?.key === key ? state.report : null;
  const currentError = suppliedReport !== undefined && !suppliedReportMatches
    ? 'The sourced valuation belongs to a different persisted revision.'
    : error?.key === key ? error.message : null;
  const loading = suppliedReport === undefined && loadingKey === key;

  useEffect(() => {
    let current = true;
    setState(null);
    setError(null);
    if (suppliedReport !== undefined) {
      setLoadingKey(null);
      if (suppliedReport.capture.portfolioId !== portfolioId || suppliedReport.capture.revision !== revision ||
          suppliedReport.capture.provenanceDigest !== provenanceDigest) {
        setError({ key, message: 'The sourced valuation belongs to a different persisted revision.' });
      }
      return () => { current = false; };
    }
    if (requested === null || requested.key !== key) {
      // Not asked for, or asked for against a revision that no longer applies. Nothing is fetched.
      setLoadingKey(null);
      return () => { current = false; };
    }
    setLoadingKey(key);
    void fetchUserPortfolioValuation(portfolioId).then((result) => {
      if (!current) return;
      if (result.capture.portfolioId !== portfolioId || result.capture.revision !== revision ||
          result.capture.provenanceDigest !== provenanceDigest) {
        throw new Error('The sourced valuation belongs to a different persisted revision.');
      }
      setState({ key, report: result });
    }).catch((cause: unknown) => {
      if (current) setError({ key, message: cause instanceof Error ? cause.message : 'Sourced valuation unavailable.' });
    }).finally(() => {
      if (current) setLoadingKey((active) => active === key ? null : active);
    });
    return () => { current = false; };
  }, [portfolioId, revision, provenanceDigest, key, suppliedReport, requested, readCycle]);

  /**
   * One press = one request. A re-press is a second deliberate read (the nonce changes), which is
   * the same rule as the Increment 1 panel: the operator may ask twice, and each ask is priced.
   */
  const request = useCallback(() => {
    setRequested((previous) => ({
      key,
      nonce: previous === null ? 1 : previous.nonce + 1,
    }));
  }, [key]);

  /** A supplied report is never fetched from here, pressed or not. */
  const canRequest = suppliedReport === undefined && !loading;
  const idle = suppliedReport === undefined && !loading && report === null && currentError === null;

  return (
    <section data-testid="w30-sourced-valuation" aria-label="Sourced portfolio valuation" style={{ marginTop: 16 }}>
      <h3>Sourced valuation</h3>
      <p>
        Read-only W13 valuation of revision {revision}; source classification, timestamps, and freshness are shown per observation when IPD supplies them.
        Stored/manual prices above remain revision references and are not substituted or edited here.
        The broader provider-qualification marker is separate from each observation's source and does not mean every quote is synthetic or live.
      </p>
      {/*
        DUV-14 scope statement. The two valuation surfaces are deliberately kept distinct, and the
        screen says which one this is, so an operator cannot mistake a post-commit confirmation for
        a live daily valuation.
      */}
      <p className="muted" style={{ fontSize: 12 }} data-testid="w30-scope">
        Confirms what this committed revision valued at. For the separate current-revision read, use the portfolio valuation panel below.
      </p>
      {/*
        The read spends. Say so before it is pressed, and never press it for the operator
        (DUV-15). The wording matches the Increment 1 panel so the two surfaces agree.
      */}
      {canRequest && (
        <>
          <button
            type="button"
            className="bw-btn bw-btn--primary"
            onClick={request}
            data-testid="w30-request-valuation"
          >
            Read sourced valuation
          </button>
          {idle && (
            <p role="status" data-testid="w30-idle">
              Not read yet. Reading can dispatch market-data quote requests and spend market-data
              budget, so it happens only when you ask. Stored values above are revision references
              and are not affected.
            </p>
          )}
        </>
      )}
      {loading && <p role="status">Reading sourced observations…</p>}
      {currentError !== null && !loading && <p role="status">Sourced valuation unavailable: {currentError}</p>}
      {report !== null && (
        <>
          <p data-testid="w30-revision-binding">
            Bound to revision {report.capture.revision} · digest <code>{report.capture.provenanceDigest}</code> · evaluated {report.evaluatedAt}
          </p>
          <p data-testid="w30-total-summary">
            {report.totals.valued} valued · {report.totals.unvaluedActive} active unvalued · {report.totals.inactive} inactive.
            {' '}Observed total{report.totals.observedTotalIsPartial ? ' (partial)' : ''}: {report.totals.observedMarketValueTotal === null ? 'not available' : String(report.totals.observedMarketValueTotal)}
          </p>
          <dl data-testid="w30-request-accounting">
            <dt>Positions considered (duplicates included)</dt><dd>{report.requestAccounting.positionsConsidered}</dd>
            <dt>Active positions considered</dt><dd>{report.requestAccounting.activePositionsConsidered}</dd>
            <dt>Unique resolved identities</dt><dd>{report.requestAccounting.uniqueResolvedIdentitiesConsidered}</dd>
            <dt>Duplicate active positions</dt><dd>{report.requestAccounting.duplicateActivePositions}</dd>
            <dt>Submitted to local W-29 boundary</dt><dd>{report.requestAccounting.requestsSubmittedToW29Boundary}</dd>
            <dt>IPD quote-request attempts</dt><dd>{report.requestAccounting.ipdQuoteRequestAttempts}</dd>
            <dt>IPD rate-limit responses</dt><dd>{report.requestAccounting.rateLimitedResponses}</dd>
            <dt>Not attempted after rate limit</dt><dd>{report.requestAccounting.notAttemptedAfterRateLimit}</dd>
            <dt>Other unavailable outcomes</dt><dd>{report.requestAccounting.otherUnavailableOutcomes}</dd>
            <dt>Quote observations returned</dt><dd>{report.requestAccounting.quoteObservationsReturned}</dd>
            <dt>W13-eligible unique observations</dt><dd>{report.requestAccounting.w13EligibleUniqueObservations}</dd>
            <dt>Provider request count</dt><dd>Unknown; local-boundary dispatch is not proof of a provider request</dd>
          </dl>
          {report.requestAccounting.rateLimitDisclosure !== null && (
            <p role="status" data-testid="w30-rate-limit-disclosure">{report.requestAccounting.rateLimitDisclosure}</p>
          )}
          {report.totals.perCurrency.map((total) => (
            <p key={total.currency} data-testid={`w30-currency-${total.currency}`}>
              {total.currency}: {String(total.observedMarketValue)} across {total.valuedPositions} valued position(s)
            </p>
          ))}
          <table>
            <thead><tr><th>Security</th><th>Observed LTP</th><th>Observed value</th><th>Currency</th><th>Status / freshness</th><th>Read failure reason</th><th>Source classification</th><th>Observed as of</th><th>Received at</th><th>Observation evaluated</th><th>Provider-level qualification</th><th>Stored revision value</th></tr></thead>
            <tbody>
              {report.positions.map((position) => (
                <tr key={position.rowId} data-testid={`w30-position-${position.rowId}`}>
                  <td>{position.securityId ?? 'Identity unresolved'}</td>
                  <td>{position.observation?.ltp ?? '—'}</td>
                  <td>{position.observedMarketValue ?? '—'}</td>
                  <td>{position.currency ?? '—'}</td>
                  <td>{positionStatusText(position)}{position.status === 'VALUED' ? ` · ${position.observation?.freshnessVerdict ?? 'unknown'}` : ''}</td>
                  <td>{position.readError == null ? '—' : `${position.readError.code}: ${position.readError.message}`}</td>
                  <td>{position.observation?.sourceClassification ?? 'Not reported'}</td>
                  <td>{position.observation?.asOf ?? '—'}</td>
                  <td>{position.observation?.receivedAt ?? '—'}</td>
                  <td>{position.observation?.evaluatedAt ?? '—'}</td>
                  <td>{position.observation?.providerQualification === 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED'
                    ? 'Not established (legacy marker: SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED)'
                    : position.observation?.providerQualification ?? 'Not reported'}</td>
                  <td>{String(position.storedMarketValue)} (revision reference)</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
