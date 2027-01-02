import { useState } from 'react';
import type { CloseReferenceValuationReport } from '../../../server/user-portfolio/closeReferenceValuation';

interface Props {
  /** A supplied report renders immediately (tests and pre-loaded parents). Production wiring omits it. */
  readonly report?: CloseReferenceValuationReport | null;
  /**
   * When supplied (and no report is supplied), an explicit button press loads the
   * retained-snapshot completed-close reference for this portfolio. Rendering or
   * expanding this panel never fetches; the press is the only request trigger, and
   * it reads only the server-configured retained snapshot — never a quote or history call.
   */
  readonly portfolioId?: string;
}

/** A separate, inert reference view: rendering or expanding it cannot request quotes/history. */
export function AfterHoursCloseReference({ report = null, portfolioId }: Props) {
  const [fetchedReport, setFetchedReport] = useState<CloseReferenceValuationReport | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const effectiveReport = report ?? fetchedReport;

  const loadReference = async (): Promise<void> => {
    if (portfolioId === undefined) return;
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch(`/api/user-portfolios/${encodeURIComponent(portfolioId)}/close-reference`, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error('close-reference unavailable');
      const body = (await response.json()) as { readonly closeReference?: CloseReferenceValuationReport };
      if (body.closeReference === undefined) throw new Error('close-reference unavailable');
      setFetchedReport(body.closeReference);
    } catch {
      setLoadError('Completed-close reference could not be loaded. No reference prices are shown; the sourced quote view is unaffected.');
    } finally {
      setLoading(false);
    }
  };
  return (
    <section data-testid="after-hours-close-reference" aria-label="Completed daily close reference valuation">
      <h3>Completed daily close reference</h3>
      <p><strong>Reference only — not live, not an execution price, and not independently certified as an official exchange close.</strong></p>
      <p>
        Opening this view, selecting it, or expanding source details makes no live quote or historical-data request.
        No price is substituted from a broker import or stored/manual field.
      </p>
      {effectiveReport === null ? (
        <>
          <p role="status">No qualified close source is enabled in this build; no reference prices are shown.</p>
          {portfolioId !== undefined ? (
            <p>
              <button type="button" onClick={() => { void loadReference(); }} disabled={loading}>
                {loading ? 'Loading completed-close reference…' : 'Load completed-close reference'}
              </button>{' '}
              Reads only the retained EquiCore daily snapshot configured on the server; makes no quote or history request.
            </p>
          ) : null}
          {loadError !== null ? <p role="alert">{loadError}</p> : null}
          <details>
            <summary>Source choices and evidence still required</summary>
            <ul>
              <li>Previously retained local snapshot: none was verified as available, correctly sourced, current, or revision-compatible in this checkout.</li>
              <li>EquiCore daily data: a potential NSE-only candidate; host availability, date coverage, publication finality, correction policy, and adjustment/corporate-action treatment remain unverified.</li>
              <li>Dhan daily history: not enabled here. Any future retrieval must be a separate explicit action and may contact a provider and consume request budget; this view never requests it.</li>
            </ul>
            <p>No default source, provider fallback, source mixing, or BSE coverage is assumed. A source must be selected and qualified before wiring an adapter.</p>
          </details>
        </>
      ) : (
        <>
          <p data-testid="close-reference-capture">
            Source {effectiveReport.source} · version {effectiveReport.sourceVersion ?? 'unknown'} · evaluated {effectiveReport.evaluatedAt} · through {effectiveReport.requestedThroughDate}.
            {' '}Revision {effectiveReport.capture.revision} · digest <code>{effectiveReport.capture.provenanceDigest}</code>
          </p>
          <p data-testid="close-reference-calendar">
            Calendar {effectiveReport.calendar === null ? 'not supplied' : `${effectiveReport.calendar.calendarId} · ${effectiveReport.calendar.version} · ${effectiveReport.calendar.source}`}
            {' '}· Listing map {effectiveReport.listingMapBinding === null ? 'not supplied' : `${effectiveReport.listingMapBinding.version} · ${effectiveReport.listingMapBinding.digest}`}
          </p>
          <p data-testid="close-reference-total">
            {effectiveReport.totals.valued} reference-valued · {effectiveReport.totals.unvaluedActive} active unvalued.
            {' '}Observed reference total{effectiveReport.totals.isPartial ? ' (partial)' : ''}: {effectiveReport.totals.observedReferenceTotal === null ? 'withheld' : String(effectiveReport.totals.observedReferenceTotal)}
            {effectiveReport.totals.mixedCurrencies ? ' · mixed currencies; no combined total' : ''}
            {effectiveReport.totals.mixedSessionDates ? ' · mixed session dates; no combined total' : ''}
          </p>
          {effectiveReport.totals.groups.map((group) => (
            <p key={`${group.currency}:${group.sessionDate}`} data-testid={`close-reference-group-${group.currency}-${group.sessionDate}`}>
              {group.currency} · {group.sessionDate}: {group.value} across {group.positions} reference-valued position(s)
            </p>
          ))}
          {effectiveReport.sourceLimitations.map((limitation, index) => <p key={`source-limitation-${index}`}>{limitation}</p>)}
          <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr><th scope="col">Security</th><th scope="col">Governed listing</th><th scope="col">Reference close</th><th scope="col">Reference value</th><th scope="col">Stored revision value (not a close)</th><th scope="col">Currency</th><th scope="col">Venue session date</th><th scope="col">Status / reason</th><th scope="col">Source / version</th><th scope="col">Retrieved at</th><th scope="col">Adjustment basis</th><th scope="col">Corporate-action version</th></tr></thead>
            <tbody>
              {effectiveReport.positions.map((position) => (
                <tr key={position.rowId} data-testid={`close-reference-${position.rowId}`}>
                  <td>{position.securityId ?? 'Identity unresolved'}</td>
                  <td>{position.listingId ?? 'Listing unresolved'}</td>
                  <td>{position.closePrice ?? '—'}</td>
                  <td>{position.observedReferenceValue ?? '—'}</td>
                  <td>{String(position.storedMarketValue)} (revision fact)</td>
                  <td>{position.currency ?? '—'}</td>
                  <td>{position.sessionDate ?? '—'}</td>
                  <td>{position.status}: {position.reason}</td>
                  <td>{position.source ?? '—'}{position.datasetVersion === null ? '' : ` · ${position.datasetVersion}`}</td>
                  <td>{position.retrievedAt ?? 'Not supplied'}</td>
                  <td>{position.adjustmentBasis ?? 'Unknown'}</td>
                  <td>{position.corporateActionVersion ?? 'Unknown'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}
    </section>
  );
}
