import { useEffect, useState } from 'react';
import { fetchUserPortfolioValuation, type W30PortfolioValuation } from '../../api/userPortfolios';

interface Props {
  readonly portfolioId: string;
  readonly revision: number;
  readonly provenanceDigest: string;
  /** A report fetched only after an independent commit readback. Omit for the ordinary W-30 read path. */
  readonly report?: W30PortfolioValuation;
}

/** Read-only W-30 overlay. Stored/editable fields remain untouched and visibly separate. */
export function W30SourcedValuation({ portfolioId, revision, provenanceDigest, report: suppliedReport }: Props) {
  const [state, setState] = useState<{ key: string; report: W30PortfolioValuation } | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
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
  }, [portfolioId, revision, provenanceDigest, key, suppliedReport]);

  return (
    <section data-testid="w30-sourced-valuation" aria-label="Sourced portfolio valuation" style={{ marginTop: 16 }}>
      <h3>Sourced valuation</h3>
      <p>
        Read-only W13 valuation of revision {revision}; source classification, timestamps, and freshness are shown per observation when IPD supplies them.
        Stored/manual prices above remain revision references and are not substituted or edited here.
        The broader provider-qualification marker is separate from each observation's source and does not mean every quote is synthetic or live.
      </p>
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
          {report.totals.perCurrency.map((total) => (
            <p key={total.currency} data-testid={`w30-currency-${total.currency}`}>
              {total.currency}: {String(total.observedMarketValue)} across {total.valuedPositions} valued position(s)
            </p>
          ))}
          <table>
            <thead><tr><th>Security</th><th>Observed LTP</th><th>Observed value</th><th>Currency</th><th>Status / freshness</th><th>Source classification</th><th>Observed as of</th><th>Received at</th><th>Observation evaluated</th><th>Provider-level qualification</th><th>Stored revision value</th></tr></thead>
            <tbody>
              {report.positions.map((position) => (
                <tr key={position.rowId} data-testid={`w30-position-${position.rowId}`}>
                  <td>{position.securityId ?? 'Identity unresolved'}</td>
                  <td>{position.observation?.ltp ?? '—'}</td>
                  <td>{position.observedMarketValue ?? '—'}</td>
                  <td>{position.currency ?? '—'}</td>
                  <td>{position.status === 'VALUED' ? `W13 eligible · ${position.observation?.freshnessVerdict ?? 'unknown'}` : position.status}</td>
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
