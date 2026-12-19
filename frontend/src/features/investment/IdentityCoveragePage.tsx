/**
 * IID-1 — identity coverage, presented as a readable review workspace.
 *
 * This page reports only the server's identity-resolution results. It does not classify rows locally,
 * infer missing identities, or show financial metrics for a row that is not assessable.
 * Identity-source failures remain fail-closed and this page remains separate from Investment Coverage.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CoverageUnavailableError,
  fetchInvestmentCoverage,
  type CoverageItemView,
  type InvestmentCoverageReport,
  type SourceCountsView,
} from '../../api/investmentCoverage';
import { candidateAssessmentHref, changeHistoryHref, companyAssessmentHref } from './investmentContext';
import './IdentityCoveragePage.css';

type LoadState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly report: InvestmentCoverageReport }
  | {
      readonly kind: 'unavailable';
      readonly message: string;
      readonly issues: readonly { readonly file: string; readonly code: string; readonly detail: string }[];
    }
  | { readonly kind: 'error'; readonly message: string };

type CoverageTone = 'positive' | 'warning' | 'critical' | 'neutral';

const STATE_TONE: Readonly<Record<string, CoverageTone>> = Object.freeze({
  RESOLVED: 'positive',
  INELIGIBLE: 'warning',
  OUT_OF_SCOPE_SECURITY: 'warning',
  STALE_REFERENCE: 'warning',
  AMBIGUOUS: 'critical',
  UNMATCHED: 'critical',
  REJECTED_MALFORMED_ISIN: 'critical',
  ISSUER_KEY_CONFLICT: 'critical',
  AMBIGUOUS_LISTING: 'critical',
});

const SOURCE_LABEL: Readonly<Record<CoverageItemView['source'], string>> = Object.freeze({
  HOLDING: 'Portfolio holding',
  BROKER_PREVIEW: 'Broker preview',
  WATCHLIST: 'Watchlist',
});

function tone(state: string): CoverageTone {
  return STATE_TONE[state] ?? 'neutral';
}

function stateSymbol(state: string): string {
  if (state === 'RESOLVED') return '✓';
  if (tone(state) === 'warning') return '!';
  if (tone(state) === 'critical') return '×';
  return '·';
}

function totalBySource(report: InvestmentCoverageReport, field: keyof SourceCountsView): number {
  return Object.values(report.bySource).reduce((total, source) => total + source[field], 0);
}

/**
 * IID WI-1 (P4): retain only the context supplied by the server. A null portfolio or security is not inferred.
 */
function rowContext(item: CoverageItemView): { portfolioId?: string; securityId?: string } {
  return {
    ...(item.portfolioId === null ? {} : { portfolioId: item.portfolioId }),
    ...(item.binding.securityId === null ? {} : { securityId: item.binding.securityId }),
  };
}

function StatusPill({ state }: { readonly state: string }): JSX.Element {
  const statusTone = tone(state);
  return (
    <span className={`identity-coverage__status identity-coverage__status--${statusTone}`}>
      <span aria-hidden="true">{stateSymbol(state)}</span>
      <span>{state}</span>
    </span>
  );
}

function observationTitle(item: CoverageItemView): string {
  if (item.displayName !== null && item.displayName.trim() !== '') return item.displayName;
  const fallback = item.raw.symbol ?? item.raw.companyId ?? item.raw.isin ?? item.raw.securityId;
  return fallback === undefined || fallback === null ? 'Observed row' : String(fallback);
}

function IdentityCell({ item }: { readonly item: CoverageItemView }): JSX.Element {
  const { binding } = item;
  const identifiers = [
    { label: 'Issuer', value: binding.issuerId },
    { label: 'Security', value: binding.securityId },
    { label: 'Listing', value: binding.listingId },
  ].filter((entry): entry is { label: string; value: string } => entry.value !== null);
  const showCompanyAssessment =
    binding.issuerId !== null && (item.state !== 'RESOLVED' || binding.assessable);

  return (
    <div className="identity-coverage__identity-cell">
      {identifiers.length > 0 ? (
        <dl className="identity-coverage__identity-values">
          {identifiers.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd><code>{value}</code></dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="identity-coverage__no-identity">No canonical identity was resolved.</p>
      )}

      {binding.resolutionBasis !== null && (
        <p className="identity-coverage__resolution-basis">
          Resolved by <strong>{binding.resolutionBasis === 'ISIN' ? 'ISIN' : 'exchange symbol'}</strong>
        </p>
      )}

      {(showCompanyAssessment || binding.securityId !== null) && (
        <nav className="identity-coverage__row-actions" aria-label={`Actions for ${observationTitle(item)}`}>
          {showCompanyAssessment && binding.issuerId !== null && (
            <>
              <Link to={companyAssessmentHref(binding.issuerId, rowContext(item))}>Company assessment</Link>
              <Link to={changeHistoryHref(binding.issuerId, rowContext(item))}>Change history</Link>
            </>
          )}
          {binding.securityId !== null && (
            <Link to={candidateAssessmentHref(binding.securityId, item.portfolioId ?? undefined)}>
              Candidate view
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}

function rawValue(value: string | number | boolean | null): string {
  return value === null ? 'null' : String(value);
}

function RawCell({ item }: { readonly item: CoverageItemView }): JSX.Element {
  const entries = Object.entries(item.raw);
  const expandedByDefault = item.state !== 'RESOLVED';

  return (
    <div className="identity-coverage__record-content">
      <div className={`identity-coverage__reason${item.reason === null ? ' is-neutral' : ''}`}>
        <span className="identity-coverage__eyebrow">Resolution reason</span>
        {item.reason !== null ? (
          <>
            <p>{item.reasonText ?? item.reason}</p>
            {item.reasonText !== null && <code>{item.reason}</code>}
          </>
        ) : (
          <p className="identity-coverage__muted">No resolution reason supplied by the report.</p>
        )}
      </div>
      <details className="identity-coverage__raw-details" open={expandedByDefault}>
        <summary>
          <span>Raw observation</span>
          <span className="identity-coverage__raw-count">
            {entries.length} {entries.length === 1 ? 'field' : 'fields'}
          </span>
        </summary>
        <div className="identity-coverage__raw-content">
          {item.detail !== null && <p className="identity-coverage__muted">{item.detail}</p>}
          {item.upstreamStatus !== null && (
            <p className="identity-coverage__muted">
              Upstream status: <code>{item.upstreamStatus}</code>
            </p>
          )}
          {item.candidates.length > 0 && (
            <div className="identity-coverage__candidate-list">
              <span className="identity-coverage__eyebrow">Candidates</span>
              <ul>
                {item.candidates.map((candidate) => <li key={candidate}><code>{candidate}</code></li>)}
              </ul>
            </div>
          )}
          {entries.length > 0 ? (
            <dl className="identity-coverage__raw-grid">
              {entries.map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd><code>{rawValue(value)}</code></dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="identity-coverage__muted">No raw fields were supplied for this observation.</p>
          )}
        </div>
      </details>
    </div>
  );
}

function ObservationCard({ item }: { readonly item: CoverageItemView }): JSX.Element {
  return (
    <article
      className="identity-coverage__observation"
      data-observation-id={item.observationId}
      data-state={item.state}
    >
      <header className="identity-coverage__observation-header">
        <div className="identity-coverage__observation-title">
          <StatusPill state={item.state} />
          <div>
            <h3>{observationTitle(item)}</h3>
            <p className="identity-coverage__observation-context">
              <span>{SOURCE_LABEL[item.source]}</span>
              <code>{item.source}</code>
              {item.portfolioId !== null && <code>{item.portfolioId}</code>}
            </p>
          </div>
        </div>
        <span className={`identity-coverage__eligibility${item.binding.assessable ? ' is-assessable' : ''}`}>
          <span aria-hidden="true">{item.binding.assessable ? '✓' : '·'}</span>
          {item.binding.assessable ? 'Assessable' : 'Not assessable'}
        </span>
      </header>

      <div className="identity-coverage__observation-body">
        <section className="identity-coverage__identity-panel" aria-label="Resolved identity">
          <h4>Canonical identity</h4>
          <IdentityCell item={item} />
        </section>
        <section className="identity-coverage__record-panel" aria-label="Source observation and resolution details">
          <h4>Source observation</h4>
          <RawCell item={item} />
        </section>
      </div>
    </article>
  );
}

function LoadingView(): JSX.Element {
  return (
    <section className="identity-coverage identity-coverage--state" aria-busy="true">
      <div className="identity-coverage__loading-mark" aria-hidden="true" />
      <h1>Preparing identity coverage</h1>
      <p role="status">Loading identity coverage…</p>
    </section>
  );
}

function UnavailableView({
  message,
  issues,
}: {
  readonly message: string;
  readonly issues: readonly { readonly file: string; readonly code: string; readonly detail: string }[];
}): JSX.Element {
  return (
    <section className="identity-coverage identity-coverage--state" aria-labelledby="identity-coverage-title">
      <p className="identity-coverage__eyebrow">Investment intelligence / Coverage</p>
      <h1 id="identity-coverage-title">Identity coverage is unavailable</h1>
      <div className="identity-coverage__notice identity-coverage__notice--critical">
        <p role="alert">{message}</p>
        <p>
          No identity can be established without the eligible roster, listing map and corporate-action table, so no
          row is classified. Nothing is guessed and no substitute roster is used.
        </p>
      </div>
      {issues.length > 0 && (
        <div className="identity-coverage__table-scroll" role="region" aria-label="Identity source issues" tabIndex={0}>
          <table>
            <thead><tr><th scope="col">File</th><th scope="col">Code</th><th scope="col">Detail</th></tr></thead>
            <tbody>
              {issues.map((issue, index) => (
                <tr key={`${issue.file}-${index}`}>
                  <td><code>{issue.file}</code></td>
                  <td><code>{issue.code}</code></td>
                  <td>{issue.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function IdentityCoveragePage(): JSX.Element {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    fetchInvestmentCoverage()
      .then((report) => {
        if (!cancelled) setState({ kind: 'ready', report });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof CoverageUnavailableError) {
          setState({ kind: 'unavailable', message: error.message, issues: error.issues });
          return;
        }
        setState({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.kind === 'loading') return <LoadingView />;

  if (state.kind === 'error') {
    return (
      <section className="identity-coverage identity-coverage--state" aria-labelledby="identity-coverage-title">
        <p className="identity-coverage__eyebrow">Investment intelligence / Coverage</p>
        <h1 id="identity-coverage-title">Identity coverage</h1>
        <div className="identity-coverage__notice identity-coverage__notice--critical">
          <p role="alert">The coverage report could not be loaded: {state.message}</p>
        </div>
      </section>
    );
  }

  if (state.kind === 'unavailable') {
    return <UnavailableView message={state.message} issues={state.issues} />;
  }

  const { report } = state;
  const resolutionStates = Object.keys(report.counts).filter((key) => key !== 'observed' && key !== 'assessable');
  const unresolved = totalBySource(report, 'unresolved');

  return (
    <section className="identity-coverage" aria-labelledby="identity-coverage-title">
      <header className="identity-coverage__hero">
        <div className="identity-coverage__hero-top">
          <div className="identity-coverage__title-block">
            <p className="identity-coverage__eyebrow">Investment intelligence / Coverage</p>
            <h1 id="identity-coverage-title">Identity coverage</h1>
            <p className="identity-coverage__subtitle">
              Resolution of observed holdings, broker previews and watchlist rows to governed issuer and security identities.
            </p>
          </div>
          <div className="identity-coverage__as-of">
            <span className="identity-coverage__eyebrow">As of</span>
            <time dateTime={report.asOf}>{report.asOf}</time>
            <span className="identity-coverage__source-class">{report.identitySources.rosterDataClass.replace(/_/g, ' ')}</span>
          </div>
        </div>

        <div className={`identity-coverage__status-line${unresolved > 0 ? ' has-unresolved' : ' is-clear'}`}>
          <span className="identity-coverage__status-mark" aria-hidden="true">{unresolved > 0 ? '!' : '✓'}</span>
          <p><strong>{report.statusLine}</strong></p>
        </div>

        <div className="identity-coverage__provenance">
          <span className="identity-coverage__eyebrow">Identity source set</span>
          <p>{report.identitySources.rosterLabel}</p>
        </div>
      </header>

      <section className="identity-coverage__section identity-coverage__section--summary" aria-labelledby="coverage-summary-title">
        <div className="identity-coverage__section-heading">
          <div>
            <p className="identity-coverage__eyebrow">At a glance</p>
            <h2 id="coverage-summary-title">Coverage summary</h2>
          </div>
          <p className="identity-coverage__section-description">Counts come directly from this coverage report.</p>
        </div>
        <dl className="identity-coverage__metrics">
          <div className="identity-coverage__metric">
            <dt>Observed rows</dt>
            <dd>{report.counts.observed}</dd>
            <span>Across all available sources</span>
          </div>
          <div className="identity-coverage__metric identity-coverage__metric--positive">
            <dt>Assessable</dt>
            <dd>{report.counts.assessable}</dd>
            <span>Rows with an assessable identity</span>
          </div>
          <div className={`identity-coverage__metric${unresolved > 0 ? ' identity-coverage__metric--attention' : ''}`}>
            <dt>Unresolved</dt>
            <dd>{unresolved}</dd>
            <span>Rows without a resolved issuer mapping</span>
          </div>
          <div className="identity-coverage__metric">
            <dt>Holdings in scope</dt>
            <dd>{report.bySource.HOLDING.observed}</dd>
            <span>Portfolio holding rows</span>
          </div>
        </dl>
      </section>

      <section className="identity-coverage__section" aria-labelledby="coverage-counts-title">
        <div className="identity-coverage__section-heading">
          <div>
            <p className="identity-coverage__eyebrow">Resolution breakdown</p>
            <h2 id="coverage-counts-title">Counts</h2>
          </div>
          <p className="identity-coverage__section-description">Observed and assessable totals are summarized above.</p>
        </div>
        <div className="identity-coverage__state-grid" role="group" aria-label="Counts by resolution state">
          {resolutionStates.map((key) => (
            <div className={`identity-coverage__state-card identity-coverage__state-card--${tone(key)}`} key={key}>
              <span className="identity-coverage__state-label">
                <span aria-hidden="true">{stateSymbol(key)}</span>{key}
              </span>
              <strong>{report.counts[key]}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="identity-coverage__section" aria-labelledby="coverage-source-title">
        <div className="identity-coverage__section-heading">
          <div>
            <p className="identity-coverage__eyebrow">Input breakdown</p>
            <h2 id="coverage-source-title">By source</h2>
          </div>
          <p className="identity-coverage__section-description">Which source supplied each observed row.</p>
        </div>
        <div className="identity-coverage__table-scroll" role="region" aria-label="Coverage counts by source" tabIndex={0}>
          <table>
            <caption>Observed, resolved and assessable rows by source</caption>
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Observed</th>
                <th scope="col">Resolved</th>
                <th scope="col">Unresolved</th>
                <th scope="col">Assessable</th>
              </tr>
            </thead>
            <tbody>
              {(Object.keys(report.bySource) as (keyof typeof report.bySource)[]).map((source) => (
                <tr key={source}>
                  <th scope="row"><span>{SOURCE_LABEL[source]}</span><code>{source}</code></th>
                  <td>{report.bySource[source].observed}</td>
                  <td>{report.bySource[source].resolved}</td>
                  <td>{report.bySource[source].unresolved}</td>
                  <td>{report.bySource[source].assessable}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="identity-coverage__section" aria-labelledby="coverage-rows-title">
        <div className="identity-coverage__section-heading">
          <div>
            <p className="identity-coverage__eyebrow">Record-level detail</p>
            <h2 id="coverage-rows-title">Every observed row</h2>
          </div>
          <span className="identity-coverage__record-count">{report.items.length} records</span>
        </div>
        <div className="identity-coverage__observations">
          {report.items.length > 0 ? (
            report.items.map((item) => <ObservationCard item={item} key={item.observationId} />)
          ) : (
            <p className="identity-coverage__empty">No rows were observed in this coverage read.</p>
          )}
        </div>
      </section>

      {report.successorReconciliations.length > 0 && (
        <section className="identity-coverage__section" aria-labelledby="coverage-successor-title">
          <div className="identity-coverage__section-heading">
            <div>
              <p className="identity-coverage__eyebrow">Identity continuity</p>
              <h2 id="coverage-successor-title">Corporate-action successor reconciliation</h2>
            </div>
            <span className="identity-coverage__record-count">{report.successorReconciliations.length} actions</span>
          </div>
          <div className="identity-coverage__table-scroll" role="region" aria-label="Corporate-action successor reconciliation" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Action</th>
                  <th scope="col">Type</th>
                  <th scope="col">Effective</th>
                  <th scope="col">Successor slices</th>
                  <th scope="col">Measured</th>
                  <th scope="col">Unmeasured</th>
                  <th scope="col">Reconciles</th>
                </tr>
              </thead>
              <tbody>
                {report.successorReconciliations.map((reconciliation) => (
                  <tr key={reconciliation.actionId}>
                    <th scope="row"><code>{reconciliation.actionId}</code></th>
                    <td>{reconciliation.type}</td>
                    <td><time dateTime={reconciliation.effectiveDate}>{reconciliation.effectiveDate}</time></td>
                    <td>
                      <ul className="identity-coverage__slice-list">
                        {reconciliation.slices.map((slice, index) => (
                          <li key={`${reconciliation.actionId}-${index}`}>
                            <span className={`identity-coverage__slice-status${slice.mapped ? ' is-mapped' : ' is-unmapped'}`}>
                              <span aria-hidden="true">{slice.mapped ? '✓' : '!'}</span>
                              {slice.mapped ? 'Mapped' : 'Unmapped'}
                            </span>
                            <code>{slice.issuerId ?? 'unknown issuer'}</code>
                            <span>ratio {slice.ratio}</span>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td>{reconciliation.measuredWeight}</td>
                    <td>{reconciliation.unmeasuredWeight}</td>
                    <td>{reconciliation.reconciles ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="identity-coverage__section identity-coverage__section--separate" aria-labelledby="financial-coverage-title">
        <div className="identity-coverage__section-heading">
          <div>
            <p className="identity-coverage__eyebrow">Separate measure</p>
            <h2 id="financial-coverage-title">Financial coverage is not identity coverage</h2>
          </div>
          <span className="identity-coverage__scope-label">Different dataset question</span>
        </div>
        <p className="identity-coverage__section-description identity-coverage__section-description--wide">
          Identity coverage resolves observed rows to issuers and securities. The figures below describe the separate
          financial dataset; they do not change the identity classifications above.
        </p>
        <dl className="identity-coverage__financial-grid">
          <div><dt>Sectors measured</dt><dd>{report.financialCoverage.measuredSectors} of {report.financialCoverage.totalSectors}</dd></div>
          <div><dt>Outstanding sectors</dt><dd>{report.financialCoverage.outstandingSectors.join(', ') || 'none'}</dd></div>
          <div><dt>Methods historically available / withheld</dt><dd>{report.financialCoverage.usableMethods} / {report.financialCoverage.withheldMethods}</dd></div>
          <div><dt>XBRL tags mapped</dt><dd>{report.financialCoverage.xbrlMappedTags}</dd></div>
          <div><dt>Derivable line items</dt><dd>{report.financialCoverage.derivationItems}</dd></div>
          <div><dt>Dataset class</dt><dd>{report.financialCoverage.datasetClass}</dd></div>
        </dl>
        {report.financialCoverage.unmappedTagsObserved.length > 0 && (
          <div className="identity-coverage__tag-list">
            <span className="identity-coverage__eyebrow">Unmapped tags observed</span>
            <ul>{report.financialCoverage.unmappedTagsObserved.map((tag) => <li key={tag}><code>{tag}</code></li>)}</ul>
          </div>
        )}
        <p className="identity-coverage__muted">{report.financialCoverage.note}</p>
      </section>

      <section className="identity-coverage__section" aria-labelledby="coverage-freshness-title">
        <div className="identity-coverage__section-heading">
          <div>
            <p className="identity-coverage__eyebrow">Provenance</p>
            <h2 id="coverage-freshness-title">Dataset freshness</h2>
          </div>
          <p className="identity-coverage__section-description">What this coverage read was computed from.</p>
        </div>
        <dl className="identity-coverage__metadata-grid">
          <div><dt>Coverage as of</dt><dd><time dateTime={report.asOf}>{report.asOf}</time></dd></div>
          <div><dt>Report generated at</dt><dd><time dateTime={report.generatedAt}>{report.generatedAt}</time></dd></div>
          <div><dt>Identity roster</dt><dd>{report.identitySources.rosterLabel} <span>({report.identitySources.rosterDataClass})</span></dd></div>
          <div><dt>Roster version</dt><dd><code>{report.identitySources.rosterVersion}</code></dd></div>
          <div><dt>Listing map version</dt><dd><code>{report.identitySources.listingMapVersion}</code></dd></div>
          <div><dt>Corporate-action table version</dt><dd><code>{report.identitySources.corporateActionTableVersion}</code></dd></div>
          <div><dt>Financial dataset class</dt><dd>{report.financialCoverage.datasetClass}</dd></div>
        </dl>
        <p className="identity-coverage__muted identity-coverage__freshness-note">
          Per-security statement freshness belongs to a stored assessment. It is shown on each company page as{' '}
          <code>dataAsOf</code>, <code>knownAsOf</code> and the staleness verdict; this page does not estimate it for a
          security it has not assessed.
        </p>
      </section>

      <section className="identity-coverage__section identity-coverage__notice identity-coverage__notice--informational" aria-labelledby="coverage-boundaries-title">
        <p className="identity-coverage__eyebrow">Per-company history</p>
        <h2 id="coverage-boundaries-title">Boundary coverage and missing explanations</h2>
        <p>
          Boundary coverage belongs to one company&rsquo;s assessment chain: it counts consecutive version pairs that
          have a stored explanation. There is no cross-issuer boundary read model, so this page does not total it — a
          total it could not compute would be fabricated. Open a company&rsquo;s change history to see its coverage and
          any missing explanation; the identity rows above link to each known issuer.
        </p>
        <p className="identity-coverage__muted">
          Filling a missing explanation is an operator reconciliation action against the governed store
          (<code>ChangeService.reconcile</code>, report kind <code>VERSION_BOUNDARY_RECONSTRUCTED</code>). It is not
          exposed to the browser and no surface here can trigger it.
        </p>
      </section>

      {report.notes.length > 0 && (
        <section className="identity-coverage__section" aria-labelledby="coverage-notes-title">
          <div className="identity-coverage__section-heading">
            <div>
              <p className="identity-coverage__eyebrow">Read carefully</p>
              <h2 id="coverage-notes-title">Notes</h2>
            </div>
          </div>
          <ul className="identity-coverage__notes">
            {report.notes.map((note) => <li key={note}>{note}</li>)}
          </ul>
        </section>
      )}
    </section>
  );
}
