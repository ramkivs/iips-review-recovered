import type { CloseReferenceValuationReport } from '../../../server/user-portfolio/closeReferenceValuation';

interface Props {
  /** Production source adapters are intentionally not connected until a source is qualified. */
  readonly report?: CloseReferenceValuationReport | null;
}

/** A separate, inert reference view: rendering or expanding it cannot request quotes/history. */
export function AfterHoursCloseReference({ report = null }: Props) {
  return (
    <section data-testid="after-hours-close-reference" aria-label="Completed daily close reference valuation">
      <h3>Completed daily close reference</h3>
      <p><strong>Reference only — not live, not an execution price, and not independently certified as an official exchange close.</strong></p>
      <p>
        Opening this view, selecting it, or expanding source details makes no live quote or historical-data request.
        No price is substituted from a broker import or stored/manual field.
      </p>
      {report === null ? (
        <>
          <p role="status">No qualified close source is enabled in this build; no reference prices are shown.</p>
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
            Source {report.source} · version {report.sourceVersion ?? 'unknown'} · evaluated {report.evaluatedAt} · through {report.requestedThroughDate}.
            {' '}Revision {report.capture.revision} · digest <code>{report.capture.provenanceDigest}</code>
          </p>
          <p data-testid="close-reference-calendar">
            Calendar {report.calendar === null ? 'not supplied' : `${report.calendar.calendarId} · ${report.calendar.version} · ${report.calendar.source}`}
            {' '}· Listing map {report.listingMapBinding === null ? 'not supplied' : `${report.listingMapBinding.version} · ${report.listingMapBinding.digest}`}
          </p>
          <p data-testid="close-reference-total">
            {report.totals.valued} reference-valued · {report.totals.unvaluedActive} active unvalued.
            {' '}Observed reference total{report.totals.isPartial ? ' (partial)' : ''}: {report.totals.observedReferenceTotal === null ? 'withheld' : String(report.totals.observedReferenceTotal)}
            {report.totals.mixedCurrencies ? ' · mixed currencies; no combined total' : ''}
            {report.totals.mixedSessionDates ? ' · mixed session dates; no combined total' : ''}
          </p>
          {report.totals.groups.map((group) => (
            <p key={`${group.currency}:${group.sessionDate}`} data-testid={`close-reference-group-${group.currency}-${group.sessionDate}`}>
              {group.currency} · {group.sessionDate}: {group.value} across {group.positions} reference-valued position(s)
            </p>
          ))}
          {report.sourceLimitations.map((limitation, index) => <p key={`source-limitation-${index}`}>{limitation}</p>)}
          <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr><th scope="col">Security</th><th scope="col">Governed listing</th><th scope="col">Reference close</th><th scope="col">Reference value</th><th scope="col">Stored revision value (not a close)</th><th scope="col">Currency</th><th scope="col">Venue session date</th><th scope="col">Status / reason</th><th scope="col">Source / version</th><th scope="col">Retrieved at</th><th scope="col">Adjustment basis</th><th scope="col">Corporate-action version</th></tr></thead>
            <tbody>
              {report.positions.map((position) => (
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
