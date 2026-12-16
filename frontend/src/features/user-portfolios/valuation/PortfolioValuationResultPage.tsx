/**
 * The dedicated valuation result page — `/user-portfolios/:portfolioId/valuation`.
 *
 * WHAT THIS PAGE IS
 *
 *   The destination of ONE explicit, identity-matched valuation response: the operator
 *   pressed "Value this portfolio" on the detail page, the response passed the panel's
 *   portfolio/owner/revision binding checks, and the detail surface opened this page with
 *   that response held in the in-memory handoff (downloads-only retention — no storage,
 *   no history, no URL state). The page renders the response it was handed and offers the
 *   two download controls (PDF, XLSX), which export the SAME held response.
 *
 * WHAT THIS PAGE NEVER DOES
 *
 *   - It issues NO request of any kind: no valuation POST, no quote, no freshness read,
 *     no provider call — not on mount, not on navigation, not on export, not on refresh.
 *     Reload or a direct visit therefore finds no held result and SAYS SO (below), rather
 *     than silently re-running a spend-incurring valuation.
 *   - It never re-derives a figure: every value on screen and in both files comes from
 *     the shared report model of the received response (see `valuationReportModel.ts`).
 *   - It never presents the snapshot as live, complete-when-PARTIAL, or as a W-33
 *     company assessment, and it never lets an older portfolio's payload through: the
 *     route's portfolio id must match the payload AND its response capture, or the
 *     unavailable state is shown instead.
 *
 * BACK / FORWARD BEHAVIOUR
 *
 *   The handoff is take-once: leaving this page and returning (back/forward, remount)
 *   finds nothing held and renders the unavailable state. A changed portfolio route can
 *     never display another portfolio's result.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DataTable, MetricCard, MetricGroup, type Column } from '../../../components/data/DataComponents';
import { BrokerButton, BrokerNotice } from '../../../components/broker/BrokerWorkspace';
import { PortfolioModeIndicator } from '../PortfolioModeIndicator';
import { selectPortfolioMode } from '../portfolioMode';
import { takeValuationResult, type ValuationResultPayload } from './valuationResultHandoff';
import {
  VALUATION_EXPORT_TIMEZONE_LABEL,
  valuationExportFilename,
} from './valuationExportFilename';
import {
  buildValuationReportModel,
  priceText,
  type ReportPosition,
  type ValuationReportModel,
} from './valuationReportModel';
import { buildValuationPdf } from './valuationExportPdf';
import { buildValuationXlsx } from './valuationExportXlsx';

/**
 * Saves `blob` under `filename` using a transient object URL.
 *
 * Nothing is persisted beyond the browser's own download handling; the object URL is
 * revoked on the next tick so no blob reference outlives the download.
 */
export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

type PagePhase = 'checking' | 'ready' | 'absent';

const POSITION_COLUMNS: readonly Column<ReportPosition>[] = [
  { key: 'ordinal', header: '#', render: (position) => String(position.ordinal) },
  {
    key: 'symbol',
    header: 'Symbol',
    render: (position) => <span data-testid={`pos-symbol-${String(position.ordinal)}`}>{position.symbolText}</span>,
  },
  { key: 'quantity', header: 'Quantity', render: (position) => String(position.quantity) },
  {
    key: 'status',
    header: 'Valuation status',
    render: (position) => (
      <span data-testid={`pos-status-${String(position.ordinal)}`}>{position.statusText}</span>
    ),
  },
  {
    key: 'identity',
    header: 'Identity / venue',
    render: (position) => (
      <span data-testid={`pos-identity-${String(position.ordinal)}`}>
        <div>{position.securityIdText}</div>
        <div className="muted">
          {position.companyIdText} · {position.segmentText}
        </div>
        <div className="muted">{position.exchangeSourceText}</div>
      </span>
    ),
  },
  {
    key: 'ltp',
    header: 'Observed unit price',
    render: (position) => <span data-testid={`pos-ltp-${String(position.ordinal)}`}>{position.ltpText}</span>,
  },
  {
    key: 'observedValue',
    header: 'Observed value',
    render: (position) => (
      <span data-testid={`pos-value-${String(position.ordinal)}`}>{position.observedValueText}</span>
    ),
  },
  {
    key: 'observation',
    header: 'Observation (as of · freshness · source)',
    render: (position) => (
      <span data-testid={`pos-observation-${String(position.ordinal)}`}>
        <div>{position.observedAsOfText}</div>
        <div className="muted">
          {position.freshnessText} · {position.sourceClassificationText}
        </div>
        <div className="muted">received {position.receivedAtText}</div>
      </span>
    ),
  },
  {
    key: 'prior',
    header: 'Prior observation (not counted)',
    render: (position) => <span className="muted">{position.priorObservationText}</span>,
  },
  {
    key: 'execution',
    header: 'Execution / quote / reason',
    render: (position) => (
      <span data-testid={`pos-execution-${String(position.ordinal)}`}>
        <div>{position.executionText}</div>
        <div className="muted">{position.quoteText}</div>
        <div className="muted">read error: {position.readErrorText}</div>
      </span>
    ),
  },
  {
    key: 'stored',
    header: 'Stored (at import — revision fact)',
    render: (position) => (
      <span data-testid={`pos-stored-${String(position.ordinal)}`}>
        <div>value {priceText(position.storedValue)}</div>
        <div className="muted">unit {priceText(position.storedUnitPrice)}</div>
        <div className="muted">weight {position.storedWeightPct.toFixed(2)}%</div>
      </span>
    ),
  },
  {
    key: 'weights',
    header: 'Weight (share of valued) · stored',
    render: (position) => (
      <span data-testid={`pos-weight-${String(position.ordinal)}`}>
        <div>{position.observedShareText}</div>
        <div className="muted">{position.weightSuppressionText}</div>
      </span>
    ),
  },
];

export function PortfolioValuationResultPage(): JSX.Element {
  const { portfolioId } = useParams<{ portfolioId: string }>();
  const [phase, setPhase] = useState<PagePhase>('checking');
  const [payload, setPayload] = useState<ValuationResultPayload | null>(null);
  // StrictMode-safe take-once: the effect may run twice on one mount; the ref ensures the
  // handoff is consumed exactly once, and a REAL remount finds it already consumed.
  const takenRef = useRef(false);

  useEffect(() => {
    if (takenRef.current) return;
    takenRef.current = true;
    if (portfolioId === undefined) {
      setPhase('absent');
      return;
    }
    const taken = takeValuationResult(portfolioId);
    if (taken === null) {
      setPhase('absent');
      return;
    }
    // Belt and braces: the response must claim exactly this route's portfolio.
    const { capture } = taken.response.view;
    if (capture.portfolioId !== portfolioId || taken.response.selection.portfolioId !== portfolioId) {
      setPhase('absent');
      return;
    }
    setPayload(taken);
    setPhase('ready');
  }, [portfolioId]);

  // Route changed to a DIFFERENT portfolio while this component stayed mounted: withhold
  // the old result synchronously (render-time adjustment — the very render that sees the
  // new param already shows unavailable, never the previous portfolio's payload) and drop
  // it for good. The take-once ref stays set, so the old result can never reappear for
  // either route — back navigation finds nothing, exactly like a remount.
  if (payload !== null && (portfolioId === undefined || payload.portfolioId !== portfolioId)) {
    setPayload(null);
    setPhase('absent');
  }

  if (phase === 'checking') {
    // This surface is bare (no AppShell): it owns its own page padding.
    return <section aria-label="Portfolio valuation result" style={{ padding: 24 }} />;
  }

  if (phase === 'absent' || payload === null) {
    return (
      <section aria-label="Portfolio valuation result" style={{ padding: 24 }}>
        <p style={{ fontSize: 13 }}>
          <Link to={portfolioId === undefined ? '/user-portfolios' : `/user-portfolios/${encodeURIComponent(portfolioId)}`}>
            ← Back to portfolio
          </Link>
        </p>
        <h2>Valuation snapshot</h2>
        <div data-testid="valuation-result-unavailable">
          <BrokerNotice tone="warning" title="No valuation result is held for this page" alert>
            <p>
              A valuation result is shown here only right after it was produced by your explicit
              &ldquo;Value this portfolio&rdquo; action. Results are not kept: after a reload, a direct
              visit, or when you leave and come back, this page has nothing to show.
            </p>
            <p>
              No valuation is run automatically to fill this page — not on navigation, not on page
              opening, not on refresh — because a valuation can spend market-data budget. Run one from
              the portfolio page when you want a new snapshot.
            </p>
          </BrokerNotice>
        </div>
      </section>
    );
  }

  const { response, portfolioName } = payload;
  const model: ValuationReportModel = buildValuationReportModel(response, portfolioName);
  const { view } = response;
  const totals = view.totals;

  const modeDecision = selectPortfolioMode({
    readPresent: true,
    revision: view.capture.revision,
    provenanceDigest: view.capture.provenanceDigest,
    observedAt: view.capture.capturedAt,
    coverage: { ...view.coverage, consistencyErrors: view.consistencyErrors.length },
  });

  const pdfFilename = valuationExportFilename(portfolioName, view.evaluatedAt, 'pdf');
  const xlsxFilename = valuationExportFilename(portfolioName, view.evaluatedAt, 'xlsx');

  // Copy into a fresh ArrayBuffer-backed view: Blob parts must be ArrayBuffer-backed
  // (never SharedArrayBuffer-backed) under the current TS DOM typings.
  const blobBytes = (bytes: Uint8Array): ArrayBuffer => new Uint8Array(bytes).buffer;
  const downloadPdf = (): void => {
    const bytes = buildValuationPdf(response, portfolioName);
    triggerBrowserDownload(new Blob([blobBytes(bytes)], { type: 'application/pdf' }), pdfFilename);
  };
  const downloadXlsx = (): void => {
    const bytes = buildValuationXlsx(response, portfolioName);
    triggerBrowserDownload(
      new Blob([blobBytes(bytes)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      xlsxFilename,
    );
  };

  return (
    <section aria-label="Portfolio valuation result" style={{ padding: 24 }}>
      <p style={{ fontSize: 13 }}>
        <Link to={`/user-portfolios/${encodeURIComponent(portfolioId ?? view.capture.portfolioId)}`}>
          ← Back to portfolio
        </Link>
      </p>
      <h2 data-testid="valuation-result-title">Valuation snapshot — {model.portfolioNameText}</h2>

      <div data-testid="valuation-result">
        <div data-testid="valuation-snapshot-notice" role="status" style={{ fontSize: 13, marginBottom: 12 }}>
          <strong>Historical snapshot</strong> of one valuation response, evaluated at{' '}
          {view.evaluatedAt} — not a live price, not a complete portfolio value when marked PARTIAL,
          and not a saved W-33 company assessment. This page shows the result your explicit valuation
          action returned; it issues no valuation, quote, freshness or provider request, and it will
          not re-run one after a reload.
        </div>

        <div data-testid="valuation-downloads" style={{ margin: '12px 0 16px', padding: 12, border: '1px solid var(--color-border, #ccc)', borderRadius: 6 }}>
          <h3 style={{ fontSize: 14, marginTop: 0 }}>Download this snapshot</h3>
          <p style={{ fontSize: 13 }}>
            Both files export the response shown on this page — no new valuation or quote request is
            made when you download.
          </p>
          <p style={{ fontSize: 13 }}>
            <BrokerButton variant="primary" onClick={downloadPdf} data-testid="download-pdf">
              Download PDF
            </BrokerButton>{' '}
            <BrokerButton onClick={downloadXlsx} data-testid="download-xlsx">
              Download Excel
            </BrokerButton>
          </p>
          <p style={{ fontSize: 13 }} data-testid="valuation-download-filenames">
            Files: <code>{pdfFilename}</code> and <code>{xlsxFilename}</code>
          </p>
          <ul style={{ fontSize: 12 }} className="muted">
            <li>
              The date in both filenames is the valuation evaluation time rendered in{' '}
              {VALUATION_EXPORT_TIMEZONE_LABEL}; the original timestamps are preserved unchanged inside
              both files. If a file with that name already exists, your browser adds a suffix or asks
              you — existing files are never overwritten by this page.
            </li>
            <li>
              Downloaded files contain your personal financial information and are saved through your
              browser to your download location. Store and delete them accordingly.
            </li>
          </ul>
        </div>

        <PortfolioModeIndicator
          decision={modeDecision}
          revision={view.capture.revision}
          provenanceDigest={view.capture.provenanceDigest}
          observedAt={view.capture.capturedAt}
          coverage={{
            activePositions: view.coverage.activePositions,
            valuedPositions: view.coverage.valuedPositions,
          }}
        />

        <MetricGroup label="Valuation totals">
          <MetricCard label="Positions" value={totals.positions} />
          <MetricCard label="Valued" value={totals.valued} />
          <MetricCard label="Unvalued (active)" value={totals.unvaluedActive} />
          <MetricCard label="Identity unresolved" value={totals.identityUnresolved} />
        </MetricGroup>

        <p data-testid="valuation-result-total" style={{ fontSize: 13 }}>
          {totals.observedMarketValue === null ? (
            <span role="status">Observed total {model.observedTotalText}</span>
          ) : (
            <span>
              Observed total <strong>{model.observedTotalText}</strong>
              {totals.partialMarker === 'PARTIAL' ? (
                <>
                  {' '}
                  <strong data-testid="valuation-partial-marker">PARTIAL</strong>
                </>
              ) : null}
            </span>
          )}
        </p>

        {model.sections.map((section) => (
          <section key={section.title} aria-label={section.title} data-testid={`report-section-${section.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
            <h3 style={{ fontSize: 14, marginTop: 16 }}>{section.title}</h3>
            <table style={{ fontSize: 13, borderCollapse: 'collapse', width: '100%' }}>
              <tbody>
                {section.fields.map((field) => (
                  <tr key={field.label}>
                    <th
                      scope="row"
                      style={{ textAlign: 'left', verticalAlign: 'top', padding: '3px 12px 3px 0', fontWeight: 600, whiteSpace: 'nowrap' }}
                    >
                      {field.label}
                    </th>
                    <td style={{ verticalAlign: 'top', padding: '3px 0' }}>{field.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}

        {model.warnings.length > 0 ? (
          <section aria-label="Warnings" data-testid="valuation-warnings" style={{ marginTop: 16 }}>
            <h3 style={{ fontSize: 14 }}>Warnings and open decisions</h3>
            <ul style={{ fontSize: 13 }}>
              {model.warnings.map((warning, index) => (
                <li key={`${warning.kind}:${String(warning.ordinal ?? -1)}:${String(index)}`}>
                  [{warning.kind}]
                  {warning.ordinal === null ? '' : ` Row ${String(warning.ordinal)} · `}
                  {warning.code}: {warning.detail}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-label="Report limitations" data-testid="valuation-limitations" style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: 14 }}>Report limitations</h3>
          <ul style={{ fontSize: 13 }}>
            {model.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        </section>

        <section aria-label="Positions" style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: 14 }}>
            Positions ({String(model.positions.length)} row(s) — every row of the response, including
            unvalued, stale, unresolved and not-attempted rows)
          </h3>
          <DataTable
            columns={POSITION_COLUMNS}
            rows={model.positions}
            emptyLabel="The response carried no rows, so nothing is listed."
          />
        </section>
      </div>
    </section>
  );
}
