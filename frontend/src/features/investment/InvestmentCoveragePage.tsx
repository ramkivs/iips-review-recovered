/**
 * IID — the Investment Coverage surface.
 *
 * WHAT THIS PAGE IS
 *   The investment-coverage position of the served dataset: which issuers the dataset holds, what
 *   financials exist for each, which sectors have been measured, and what is outstanding. It
 *   answers a question about the DATA.
 *
 * WHAT THIS PAGE IS NOT
 *   It is not the Identity Coverage page. Identity Coverage answers a question about a ROW — does
 *   this observed holding have a defensible issuer/security/listing — and it fails closed when the
 *   eligible roster, listing map or corporate-action table cannot be loaded. That surface is
 *   `IdentityCoveragePage` and its fail-closed behaviour is unchanged.
 *
 *   Previously both menu entries rendered ONE component whose failure branches were all
 *   identity-worded, so an absent identity roster replaced the whole investment-coverage page with
 *   "Identity coverage is unavailable". The two are now separate reads with separate contracts and
 *   separate states.
 *
 * THE IDENTITY DEPENDENCY IS DISCLOSED, NOT ENFORCED
 *   Where the identity sources could not be loaded, that is disclosed in the dataset disclosure and
 *   on each affected issuer row (`identityDependency`). It never becomes a page-level failure: the
 *   investment-coverage position of the dataset is unaffected by an identity file being absent.
 */
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

import {
  fetchInvestmentCoverageInvestment,
  InvestmentCoverageUnavailableError,
  type InvestmentCoverageIssuerRow,
  type InvestmentCoverageReport,
} from '../../api/investmentCoverageInvestment';
import './InvestmentCoveragePage.css';

type LoadState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly report: InvestmentCoverageReport }
  | {
      readonly kind: 'unavailable';
      readonly message: string;
      readonly issues: readonly { readonly code: string; readonly subject: string; readonly detail: string }[];
    }
  | { readonly kind: 'error'; readonly message: string };

type Density = 'comfortable' | 'compact';
type SectorTab = 'all' | 'measured' | 'unmeasured';

const STATE_TONE: Readonly<Record<string, string>> = Object.freeze({
  COVERED: 'ok',
  NO_FINANCIALS: 'warn',
  SECTOR_NOT_MEASURED: 'warn',
  ISSUED_DATA: 'bad',
});

const STATE_BADGE: Readonly<Record<string, string>> = Object.freeze({
  COVERED: 'ic-badge--pos',
  NO_FINANCIALS: 'ic-badge--warn',
  SECTOR_NOT_MEASURED: 'ic-badge--warn',
  ISSUED_DATA: 'ic-badge--crit',
});

function tone(state: string): string {
  return STATE_TONE[state] ?? 'bad';
}

function stateBadgeClass(state: string): string {
  return STATE_BADGE[state] ?? 'ic-badge--crit';
}

function stageBadgeClass(stage: string): string {
  if (stage === 'G1_ENABLED') return 'ic-badge--pos';
  if (stage === 'G2_PARTIAL') return 'ic-badge--info';
  if (stage === 'G3_WITHHELD') return 'ic-badge--warn';
  return 'ic-badge--outline';
}

function datasetBadgeClass(datasetClass: string): string {
  if (datasetClass === 'OPERATOR_SUPPLIED') return 'ic-badge--warn';
  if (datasetClass === 'SYNTHETIC_FIXTURE') return 'ic-badge--info';
  if (datasetClass === 'UNKNOWN') return 'ic-badge--crit';
  return 'ic-badge--outline';
}

function shortDigest(value: string): string {
  if (value.length <= 18) return value;
  return `${value.slice(0, 16)}…`;
}

function clampPct(numerator: number, denominator: number): number {
  if (denominator <= 0 || !Number.isFinite(numerator) || !Number.isFinite(denominator)) return 0;
  return Math.max(0, Math.min(100, (numerator / denominator) * 100));
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy.
    }
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.top = '-9999px';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Splits `sourceRights.basis` when it embeds a comma-separated list of file paths after
 * "read from ", keeping the UI compact while letting operators expand and copy every path.
 */
function parseSourceBasis(basis: string): {
  readonly prefix: string;
  readonly paths: readonly string[];
} {
  const match = /^(.+?\bread from)\s+(.+)$/i.exec(basis.trim());
  if (!match) return { prefix: basis, paths: [] };
  const parts = match[2]
    .split(/,\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  const looksLikePaths = parts.length > 0 && parts.every((p) => /[\\/]/.test(p));
  if (!looksLikePaths) return { prefix: basis, paths: [] };
  return { prefix: match[1], paths: parts };
}

/**
 * The identity dependency of one issuer row, disclosed in place.
 *
 * `null` is rendered as "not evaluated" — the identity sources were absent, so no binding could be
 * checked. It is never rendered as "no dependency": those are different statements.
 */
function IdentityDependencyCell({ row }: { readonly row: InvestmentCoverageIssuerRow }): JSX.Element {
  if (row.identityDependency === null) {
    return (
      <div className="muted" title={row.identityDependencyDetail ?? undefined}>
        <span className="ic-badge ic-badge--pill ic-badge--warn">
          <span className="ic-dot" aria-hidden="true" />
          not evaluated
        </span>
        {row.identityDependencyDetail !== null && (
          <div className="ic-identity-detail">{row.identityDependencyDetail}</div>
        )}
      </div>
    );
  }
  if (row.identityDependency === 'UNRESOLVED') {
    return (
      <div className="warn" title={row.identityDependencyDetail ?? undefined}>
        <span className="ic-badge ic-badge--pill ic-badge--warn">
          <span className="ic-dot" aria-hidden="true" />
          unresolved
        </span>
        {row.identityDependencyDetail !== null && (
          <div className="ic-identity-detail">{row.identityDependencyDetail}</div>
        )}
      </div>
    );
  }
  return (
    <span className="ic-badge ic-badge--pill ic-badge--pos ok">
      <span className="ic-dot" aria-hidden="true" />
      resolved
    </span>
  );
}

/**
 * `S4-R5` — the issuer's method availability, with history and latest period kept apart.
 *
 * The sector-level `usableMethods` counter is existential over the whole annual-period history, so it cannot tell a
 * reader whether the NEWEST period supports a method. That is the distinction this cell renders: how many methods
 * qualify at the latest period, how many qualify only on an earlier period, and how many never qualify. A missing
 * block renders `not reported` rather than a zero, because "no data" and "zero methods" are different statements.
 */
function MethodAvailabilityCell({ row }: { readonly row: InvestmentCoverageIssuerRow }): JSX.Element {
  const availability = row.methodAvailability;
  if (availability === undefined) return <span className="muted">not reported</span>;
  if (availability.basis === 'NO_SECTOR_METHODS') {
    return <span className="muted">no method is declared for this sector</span>;
  }
  if (availability.basis === 'NO_ANNUAL_PERIODS') {
    return <span className="muted">no annual period — every method withheld</span>;
  }
  const latestCount = availability.latestPeriodAvailable.length;
  const earlierCount = availability.earlierPeriodsOnly.length;
  const neverCount = availability.neverAvailable.length;
  const total = latestCount + earlierCount + neverCount;
  const latestPct = clampPct(latestCount, total);
  const earlierPct = clampPct(earlierCount, total);
  const neverPct = clampPct(neverCount, total);

  return (
    <div className="ic-method-cell" data-method-availability="SECTOR_METHODS">
      {total > 0 && (
        <div
          className="ic-stacked-bar"
          aria-label={`${latestCount} at latest, ${earlierCount} earlier only, ${neverCount} never available`}
        >
          {latestPct > 0 && (
            <span className="ic-stacked-seg ic-stacked-seg--latest" style={{ width: `${latestPct}%` }} />
          )}
          {earlierPct > 0 && (
            <span className="ic-stacked-seg ic-stacked-seg--earlier" style={{ width: `${earlierPct}%` }} />
          )}
          {neverPct > 0 && (
            <span className="ic-stacked-seg ic-stacked-seg--never" style={{ width: `${neverPct}%` }} />
          )}
        </div>
      )}
      <div className="ic-method-summary">
        <span className="ok">{latestCount}</span> at latest
        {availability.latestPeriodEnd !== null && (
          <span className="muted ic-mono"> ({availability.latestPeriodEnd})</span>
        )}
      </div>
      <div className="ic-method-detail">
        {earlierCount} earlier period(s) only &middot; {neverCount} never available
      </div>
      {earlierCount > 0 && (
        <div className="ic-method-detail">
          earlier only: {availability.earlierPeriodsOnly.join(', ')}
        </div>
      )}
    </div>
  );
}

function TripleCount({
  securities,
  prices,
  metrics,
}: {
  readonly securities: number;
  readonly prices: number;
  readonly metrics: number;
}): JSX.Element {
  return (
    <span className="ic-triples">
      <span className={securities === 0 ? 'ic-zero' : undefined}>{securities}</span>
      <span className="ic-sep"> / </span>
      <span className={prices === 0 ? 'ic-zero' : undefined}>{prices}</span>
      <span className="ic-sep"> / </span>
      <span className={metrics === 0 ? 'ic-zero' : undefined}>{metrics}</span>
    </span>
  );
}

export default function InvestmentCoveragePage(): JSX.Element {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [density, setDensity] = useState<Density>('comfortable');
  const [sectorTab, setSectorTab] = useState<SectorTab>('all');
  const [selectedSector, setSelectedSector] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIssuers, setExpandedIssuers] = useState<ReadonlySet<string>>(() => new Set());
  const [showSourcePaths, setShowSourcePaths] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedDigest, setCopiedDigest] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchInvestmentCoverageInvestment()
      .then((report) => {
        if (!cancelled) setState({ kind: 'ready', report });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof InvestmentCoverageUnavailableError) {
          setState({ kind: 'unavailable', message: error.message, issues: error.issues });
          return;
        }
        setState({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function triggerToast(message: string): void {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }

  async function handleCopyDigest(digest: string): Promise<void> {
    const ok = await copyToClipboard(digest);
    if (ok) {
      setCopiedDigest(true);
      triggerToast('Copied full SHA-256 digest');
      window.setTimeout(() => setCopiedDigest(false), 1500);
    } else {
      triggerToast('Unable to copy digest');
    }
  }

  const report = state.kind === 'ready' ? state.report : null;

  const visibleSectors = useMemo(() => {
    if (!report) return [];
    if (sectorTab === 'measured') return report.sectors.filter((s) => s.measured);
    if (sectorTab === 'unmeasured') return report.sectors.filter((s) => !s.measured);
    return report.sectors;
  }, [report, sectorTab]);

  const measuredCountInRows = useMemo(
    () => (report ? report.sectors.filter((s) => s.measured).length : 0),
    [report],
  );
  const unmeasuredCountInRows = useMemo(
    () => (report ? report.sectors.filter((s) => !s.measured).length : 0),
    [report],
  );

  const filteredIssuers = useMemo(() => {
    if (!report) return [];
    const q = searchQuery.trim().toLowerCase();
    return report.issuers.filter((row) => {
      if (selectedSector !== null) {
        const rowSector = (row.sector ?? '').toLowerCase();
        if (rowSector !== selectedSector.toLowerCase()) return false;
      }
      if (q === '') return true;
      return (
        row.legalName.toLowerCase().includes(q) ||
        row.issuerId.toLowerCase().includes(q) ||
        (row.sector ?? '').toLowerCase().includes(q)
      );
    });
  }, [report, selectedSector, searchQuery]);

  const timelineMarkers = useMemo(() => {
    if (!report) return null;
    const startIso = report.dataset.earliestPeriodEnd;
    const endIso = report.dataset.latestPeriodEnd;
    if (startIso === null || endIso === null) return null;
    const startMs = Date.parse(`${startIso}T00:00:00Z`);
    const endMs = Date.parse(`${endIso}T00:00:00Z`);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return null;
    const span = endMs - startMs;
    const pct = (iso: string) => Math.max(0, Math.min(100, ((Date.parse(`${iso}T00:00:00Z`) - startMs) / span) * 100));

    const grouped = new Map<string, string[]>();
    for (const issuer of report.issuers) {
      const markerDate = issuer.methodAvailability?.latestPeriodEnd ?? issuer.latestPeriodEnd;
      if (markerDate === null) continue;
      const list = grouped.get(markerDate) ?? [];
      list.push(issuer.legalName);
      grouped.set(markerDate, list);
    }

    const pins = Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([iso, names]) => ({
        iso,
        names,
        leftPct: pct(iso),
        isEnd: iso === endIso,
      }));

    return { startIso, endIso, pins };
  }, [report]);

  function toggleIssuerExpanded(issuerId: string): void {
    setExpandedIssuers((prev) => {
      const next = new Set(prev);
      if (next.has(issuerId)) next.delete(issuerId);
      else next.add(issuerId);
      return next;
    });
  }

  function handleToggleAllIssuers(): void {
    const allExpanded =
      filteredIssuers.length > 0 && filteredIssuers.every((r) => expandedIssuers.has(r.issuerId));
    setExpandedIssuers((prev) => {
      const next = new Set(prev);
      if (allExpanded) {
        for (const r of filteredIssuers) next.delete(r.issuerId);
      } else {
        for (const r of filteredIssuers) next.add(r.issuerId);
      }
      return next;
    });
  }

  if (state.kind === 'loading') {
    return (
      <section className="investment-coverage">
        <div className="ic-state-card">
          <p role="status" className="muted" style={{ margin: 0 }}>
            Loading investment coverage…
          </p>
        </div>
      </section>
    );
  }

  if (state.kind === 'error') {
    return (
      <section className="investment-coverage">
        <div className="ic-callout ic-callout--error">
          <h1>Investment coverage</h1>
          <p role="alert">The investment coverage could not be loaded: {state.message}</p>
        </div>
      </section>
    );
  }

  if (state.kind === 'unavailable') {
    return (
      <section className="investment-coverage">
        <div className="ic-callout ic-callout--error">
          <h1>Investment coverage is unavailable</h1>
          <p role="alert">{state.message}</p>
          <p className="muted">
            The investment dataset could not be read, so no investment coverage could be computed. This is an
            investment-data problem, not an identity-source problem: identity coverage is a separate read and is
            unaffected either way.
          </p>
        </div>
        {state.issues.length > 0 && (
          <div className="ic-card">
            <div className="ic-table-scroll">
              <table className="ic-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Subject</th>
                    <th>Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {state.issues.map((issue, index) => (
                    <tr key={`${issue.code}-${index}`}>
                      <td className="ic-mono">{issue.code}</td>
                      <td>{issue.subject}</td>
                      <td>{issue.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    );
  }

  const readyReport = state.report;
  const datasetAbsent = readyReport.dataset.datasetClass === 'NONE';
  const totalMethods =
    readyReport.financialCoverage.usableMethods + readyReport.financialCoverage.withheldMethods;
  const issuersPct = clampPct(readyReport.counts.COVERED, readyReport.counts.observed);
  const sectorsPct = clampPct(readyReport.measuredSectors, readyReport.totalSectors);
  const methodsPct = clampPct(readyReport.financialCoverage.usableMethods, totalMethods);
  const depthTotal =
    readyReport.financialCoverage.xbrlMappedTags + readyReport.financialCoverage.derivationItems;
  const xbrlPct = clampPct(readyReport.financialCoverage.xbrlMappedTags, depthTotal);
  const derivationPct = clampPct(readyReport.financialCoverage.derivationItems, depthTotal);
  const outstandingCount = Math.max(0, readyReport.totalSectors - readyReport.measuredSectors);

  const sourceRights = readyReport.dataset.sourceRights ?? null;
  const parsedBasis =
    sourceRights && sourceRights.basis !== '' ? parseSourceBasis(sourceRights.basis) : null;
  const allFilteredExpanded =
    filteredIssuers.length > 0 && filteredIssuers.every((r) => expandedIssuers.has(r.issuerId));
  const hasFilters = selectedSector !== null || searchQuery.trim() !== '';

  return (
    <section className="investment-coverage" data-density={density}>
      {/* ====================================================================
          1. Sticky Audit Header
          ==================================================================== */}
      <header className="ic-header">
        <div className="ic-header__row">
          <div className="ic-header__left">
            <h1>Investment coverage</h1>
            <p className="ic-header__meta">
              <span>
                as of <strong className="ic-mono">{readyReport.asOf}</strong>
              </span>
              <span className="ic-sep" aria-hidden="true">
                &middot;
              </span>
              <span>
                Provider: <strong className="ic-mono">{readyReport.dataset.provider}</strong>
              </span>
              <span className="ic-sep" aria-hidden="true">
                &middot;
              </span>
              <span>
                Quality: <strong>{readyReport.dataset.quality}</strong>
              </span>
              <span className="ic-sep" aria-hidden="true">
                &middot;
              </span>
              <span>
                Completeness:{' '}
                <strong className="ic-mono">
                  {readyReport.dataset.completenessPct}%
                </strong>
                {readyReport.dataset.statementCompleteness != null && (
                  <span className="muted" style={{ marginLeft: '6px', fontSize: '0.78em' }}>
                    (schema density:{' '}
                    <span className="ic-mono">
                      {readyReport.dataset.statementCompleteness.completenessPct}%
                    </span>{' '}
                    &middot;{' '}
                    <span className="ic-mono">
                      {readyReport.dataset.statementCompleteness.populatedAnnualCells}/
                      {readyReport.dataset.statementCompleteness.expectedAnnualCells}
                    </span>{' '}
                    annual cells; excludes prices/metrics)
                  </span>
                )}
              </span>
            </p>
          </div>

          <div className="ic-header__controls">
            <div className="ic-badge-group">
              <span className={`ic-badge ic-badge--mono ${datasetBadgeClass(readyReport.dataset.datasetClass)}`}>
                {readyReport.dataset.datasetClass}
              </span>
              {sourceRights !== null && (
                <span className="ic-badge ic-badge--mono ic-badge--outline">{sourceRights.state}</span>
              )}
            </div>

            {readyReport.dataset.datasetVersion && (
              <div className="ic-digest-pill" title={readyReport.dataset.datasetVersion}>
                <span>{shortDigest(readyReport.dataset.datasetVersion)}</span>
                <button
                  type="button"
                  className={`ic-copy-btn${copiedDigest ? ' ic-copy-btn--copied' : ''}`}
                  onClick={() => void handleCopyDigest(readyReport.dataset.datasetVersion)}
                  aria-label="Copy full SHA-256 digest"
                  title="Copy full SHA-256 digest"
                >
                  {copiedDigest ? '✓' : 'Copy'}
                </button>
              </div>
            )}

            <div className="ic-segmented" role="group" aria-label="Display density">
              <button
                type="button"
                aria-pressed={density === 'comfortable'}
                onClick={() => setDensity('comfortable')}
              >
                Comfortable
              </button>
              <button
                type="button"
                aria-pressed={density === 'compact'}
                onClick={() => setDensity('compact')}
              >
                Compact
              </button>
            </div>
          </div>
        </div>

        <p className="ic-status-line">
          <strong>{readyReport.statusLine}</strong>
        </p>
      </header>

      {/*
        THE IDENTITY DISCLOSURE.

        This is the row-and-field-level disclosure the requirement calls for: when the identity
        sources could not be loaded, the fact is stated here and on each affected issuer row. It is
        NOT a page-level failure and it never hides the investment-coverage position below.
      */}
      {!readyReport.identitySourcesAvailable && (
        <section data-testid="identity-dependency-disclosure" className="ic-callout warn">
          <h2>Identity sources are unavailable</h2>
          <p>
            The eligible roster, listing map or corporate-action table could not be loaded, so no identity
            binding could be evaluated for any issuer. This does not change the investment coverage below: it
            describes the dataset, and the dataset does not depend on an identity file.
          </p>
          {readyReport.identitySourceDetail !== null && (
            <p className="muted ic-mono">{readyReport.identitySourceDetail}</p>
          )}
          <p className="muted">
            An identity-scoped assessment of an issuer cannot be opened while this holds. Open Identity Coverage
            for the governed identity position.
          </p>
        </section>
      )}

      {/*
        W12 DEP-9 — THE UNMEASURABLE POPULATION.

        Reported beside the measurable coverage, with the IPD-exported denominator (never a count
        taken here), the two distinct absence states and every holding named. An unmeasurable
        holding is not a zero-coverage holding and is excluded from every sector measurement.
      */}
      {readyReport.unmeasurablePopulation && (
        <section data-testid="unmeasurable-population" className="ic-callout warn">
          <h2>Unmeasurable sector population</h2>
          <p>
            {readyReport.unmeasurablePopulation.totalIssuers !== null ? (
              <>
                <strong>{readyReport.unmeasurablePopulation.totalIssuers}</strong> totalIssuers (IPD-exported
                denominator): {readyReport.unmeasurablePopulation.measurableIssuerCount} measurable /{' '}
                {readyReport.unmeasurablePopulation.unmeasurableIssuerCount} unmeasurable (
                {readyReport.unmeasurablePopulation.explicitlyUnclassified} UNCLASSIFIED,{' '}
                {readyReport.unmeasurablePopulation.undecidedNull} null).
              </>
            ) : (
              <>
                Denominator NOT declared (no population declaration consumed);{' '}
                {readyReport.unmeasurablePopulation.issuers.length} absence-state holding(s) in this dataset.
              </>
            )}
          </p>
          <p className="muted">
            Excluded from every sector measurement; not zero-coverage holdings. UNCLASSIFIED is an owner
            decision; null is the absence of one. They are distinct states and are never coerced into a
            sector or into each other.
          </p>
          {readyReport.unmeasurablePopulation.issuers.length > 0 && (
            <ul>
              {readyReport.unmeasurablePopulation.issuers.map((entry) => (
                <li key={entry.issuerId}>
                  <code>{entry.issuerId}</code> — {entry.legalName}:{' '}
                  {entry.state === 'NULL' ? 'null (undecided absence)' : 'UNCLASSIFIED (owner-ratified absence)'}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ====================================================================
          2. Top KPI Hero Row (4 Cards with Micro Progress Bars)
          ==================================================================== */}
      <section className="ic-kpi-grid" aria-label="Coverage summary metrics">
        <article className="ic-kpi-card">
          <div>
            <div className="ic-kpi-top">
              <span className="ic-kpi-label">Issuers Covered</span>
              <span className="ic-kpi-pct ok">{Math.round(issuersPct)}%</span>
            </div>
            <div className="ic-kpi-value-row">
              <div className="ic-kpi-value">
                {readyReport.counts.COVERED}
                <span className="ic-kpi-denom"> / {readyReport.counts.observed}</span>
              </div>
              {readyReport.counts.observed > 0 &&
                readyReport.counts.COVERED === readyReport.counts.observed && (
                  <span className="ic-badge ic-badge--pill ic-badge--pos">
                    <span className="ic-dot" aria-hidden="true" />
                    Complete
                  </span>
                )}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div className="ic-progress-track" aria-hidden="true">
              <div className="ic-progress-fill ic-progress-fill--pos" style={{ width: `${issuersPct}%` }} />
            </div>
            <p className="ic-kpi-sub">
              <strong>{readyReport.counts.NO_FINANCIALS}</strong> no financials &middot;{' '}
              <strong>{readyReport.counts.SECTOR_NOT_MEASURED}</strong> unmeasured sector &middot;{' '}
              <strong>{readyReport.counts.ISSUED_DATA}</strong> ingestion issues
            </p>
          </div>
        </article>

        <article className="ic-kpi-card">
          <div>
            <div className="ic-kpi-top">
              <span className="ic-kpi-label">Sectors Measured</span>
              <span className="ic-kpi-pct" style={{ color: 'var(--ic-info)' }}>
                {Math.round(sectorsPct)}%
              </span>
            </div>
            <div className="ic-kpi-value-row">
              <div className="ic-kpi-value">
                {readyReport.measuredSectors}
                <span className="ic-kpi-denom"> / {readyReport.totalSectors}</span>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div className="ic-progress-track" aria-hidden="true">
              <div className="ic-progress-fill ic-progress-fill--info" style={{ width: `${sectorsPct}%` }} />
            </div>
            <p className="ic-kpi-sub">
              <strong>{outstandingCount}</strong> outstanding sectors
            </p>
          </div>
        </article>

        <article className="ic-kpi-card">
          <div>
            <div className="ic-kpi-top">
              <span className="ic-kpi-label">Methods Available (Historical)</span>
              <span className="ic-kpi-pct" style={{ color: 'var(--ic-info)' }}>
                {Math.round(methodsPct)}%
              </span>
            </div>
            <div className="ic-kpi-value-row">
              <div className="ic-kpi-value">
                {readyReport.financialCoverage.usableMethods}
                <span className="ic-kpi-denom"> / {totalMethods}</span>
              </div>
              {readyReport.financialCoverage.withheldMethods > 0 && (
                <span className="ic-badge ic-badge--pill ic-badge--mono ic-badge--warn">
                  {readyReport.financialCoverage.withheldMethods} withheld
                </span>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div className="ic-progress-track" aria-hidden="true">
              <div className="ic-progress-fill ic-progress-fill--info" style={{ width: `${methodsPct}%` }} />
            </div>
            <p className="ic-kpi-sub">
              {readyReport.availabilitySemantics === 'EXISTENTIAL_ANNUAL_PERIOD'
                ? 'Existential over annual periods'
                : 'Historical annual-period count'}
            </p>
          </div>
        </article>

        <article className="ic-kpi-card">
          <div>
            <div className="ic-kpi-top">
              <span className="ic-kpi-label">Data Depth</span>
              <span className="ic-kpi-pct muted">XBRL / Items</span>
            </div>
            <div className="ic-kpi-value-row">
              <span className="ic-depth-pair">
                <span className="ic-kpi-value">{readyReport.financialCoverage.xbrlMappedTags}</span>
                <span className="ic-depth-unit">tags</span>
              </span>
              <span className="ic-sep" aria-hidden="true">
                /
              </span>
              <span className="ic-depth-pair">
                <span className="ic-kpi-value">{readyReport.financialCoverage.derivationItems}</span>
                <span className="ic-depth-unit">derivable</span>
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div className="ic-progress-track" aria-hidden="true">
              <div className="ic-progress-fill ic-progress-fill--neutral" style={{ width: `${xbrlPct}%` }} />
              <div className="ic-progress-fill ic-progress-fill--pos" style={{ width: `${derivationPct}%` }} />
            </div>
            <p className="ic-kpi-sub">
              <strong>{readyReport.dataset.annualPeriods}</strong> annual &middot;{' '}
              <strong>{readyReport.dataset.quarterlyPeriods}</strong> quarterly periods
            </p>
          </div>
        </article>
      </section>

      {/* ====================================================================
          3. Interactive Sector Measurement Matrix & Table
          ==================================================================== */}
      <section className="ic-card">
        <div className="ic-card__header">
          <div className="ic-card__title-group">
            <h2>Sector measurement</h2>
            <span className="ic-card__subtitle">
              {readyReport.measuredSectors} of {readyReport.totalSectors} sector(s) measured.
            </span>
          </div>

          <div className="ic-tabs" role="tablist" aria-label="Filter sectors by measurement status">
            <button
              type="button"
              role="tab"
              className="ic-tab"
              aria-selected={sectorTab === 'all'}
              onClick={() => setSectorTab('all')}
            >
              All ({readyReport.sectors.length})
            </button>
            <button
              type="button"
              role="tab"
              className="ic-tab"
              aria-selected={sectorTab === 'measured'}
              onClick={() => setSectorTab('measured')}
            >
              Measured ({measuredCountInRows})
            </button>
            <button
              type="button"
              role="tab"
              className="ic-tab"
              aria-selected={sectorTab === 'unmeasured'}
              onClick={() => setSectorTab('unmeasured')}
            >
              Unmeasured ({unmeasuredCountInRows})
            </button>
          </div>
        </div>

        <p
          className="ic-semantics-bar"
          data-availability-semantics={readyReport.availabilitySemantics ?? 'UNSTATED'}
          data-testid="availability-semantics"
        >
          Availability is <strong>historical</strong>: a method counts as usable when at least one eligible issuer and
          annual period carries every input it declares. It is not a valuation, and it does not mean the latest period
          supports the method — the <em>Method availability</em> column of the issuer table below keeps the two apart.
        </p>

        <div className="ic-table-scroll">
          <table className="ic-table">
            <thead>
              <tr>
                <th>Sector</th>
                <th>Stage</th>
                <th>Issuers</th>
              </tr>
            </thead>
            <tbody>
              {visibleSectors.map((sector) => {
                const isSelected = selectedSector === sector.sector;
                const rowClass = sector.measured
                  ? `ic-sector-row--measured${isSelected ? ' ic-sector-row--active' : ''}`
                  : 'ic-sector-row--unmeasured';
                return (
                  <tr
                    key={sector.sector}
                    data-sector={sector.sector}
                    className={rowClass}
                    tabIndex={sector.measured ? 0 : undefined}
                    title={
                      sector.measured
                        ? `Click to ${isSelected ? 'clear filter for' : 'filter issuers by'} ${sector.sector}`
                        : undefined
                    }
                    onClick={
                      sector.measured
                        ? () => setSelectedSector(isSelected ? null : sector.sector)
                        : undefined
                    }
                    onKeyDown={
                      sector.measured
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedSector(isSelected ? null : sector.sector);
                            }
                          }
                        : undefined
                    }
                  >
                    <td>
                      <span className="ic-sector-name-cell">
                        {sector.sector}
                        {isSelected && <span className="ic-badge ic-badge--info ic-badge--pill">Filtered</span>}
                      </span>
                    </td>
                    <td>
                      <span className={`ic-badge ic-badge--mono ${stageBadgeClass(sector.stage)}`}>
                        {sector.stage}
                      </span>
                    </td>
                    {/* The count is the sector's MEMBERSHIP: the served contract has no `issuerCount`
                        field, only the `issuersConsidered` list (the same derivation the server's own
                        HTML view uses). Reading a non-existent field rendered an empty cell. */}
                    <td className="ic-mono">{sector.issuersConsidered.length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {readyReport.outstandingSectors.length > 0 && (
          <div className="ic-outstanding-strip">
            Outstanding: {readyReport.outstandingSectors.join(', ')}.
          </div>
        )}

        {readyReport.offVocabularyIssuers && readyReport.offVocabularyIssuers.length > 0 && (
          <div className="ic-callout ic-callout--warn" data-testid="off-vocabulary-issuers" style={{ margin: '12px' }}>
            <p>
              <strong>
                {readyReport.offVocabularyIssuers.length} off-vocabulary issuer(s) excluded from sector measurement
              </strong>
            </p>
            <p className="muted">
              These issuers carry non-canonical sector strings and are not counted in{' '}
              <code className="ic-mono">measuredSectors</code>. Names are never silently normalised.
            </p>
            <ul>
              {readyReport.offVocabularyIssuers.map((entry) => (
                <li key={entry.issuerId}>
                  <strong>{entry.legalName}</strong> (<code className="ic-mono">{entry.issuerId}</code>):{' '}
                  written as <code className="ic-mono">{entry.sectorAsWritten}</code> —{' '}
                  <code className="ic-mono">{entry.reason}</code>
                  {entry.canonicalSector !== null && (
                    <>
                      {' '}
                      (canonical suggestion: <code className="ic-mono">{entry.canonicalSector}</code>)
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {visibleSectors.some((s) => s.methods !== undefined && s.methods.length > 0) && (
          <div className="ic-card__body" data-testid="sector-methods-breakdown" style={{ borderTop: '1px solid var(--ic-border)' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: '0.84rem', fontWeight: 650 }}>
              Sector method readiness &amp; withheld reasons
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {visibleSectors
                .filter((s) => s.methods !== undefined && s.methods.length > 0)
                .map((sector) => (
                  <div key={`${sector.sector}-methods`}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.8rem' }}>{sector.sector}</strong>
                      {sector.usableMethods !== undefined && (
                        <span className="ic-badge ic-badge--mono ic-badge--pos">
                          {sector.usableMethods.length} usable
                        </span>
                      )}
                      {sector.withheldMethods !== undefined && (
                        <span className="ic-badge ic-badge--mono ic-badge--warn">
                          {sector.withheldMethods.length} withheld
                        </span>
                      )}
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.78rem', lineHeight: 1.5 }}>
                      {(sector.methods ?? []).map((method) => (
                        <li key={`${sector.sector}-${method.methodId}`}>
                          <code className="ic-mono">{method.methodId}</code>{' '}
                          <span
                            className={`ic-badge ic-badge--mono ${
                              method.state === 'AVAILABLE' ? 'ic-badge--pos' : 'ic-badge--warn'
                            }`}
                          >
                            {method.state}
                          </span>
                          {method.reason !== null && (
                            <>
                              {' '}
                              &middot; <code className="ic-mono">{method.reason}</code>
                            </>
                          )}
                          {method.missing.length > 0 && (
                            <>
                              {' '}
                              — missing: <code className="ic-mono">{method.missing.join(', ')}</code>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </div>
        )}
      </section>

      {/* ====================================================================
          4. Issuer Coverage Data Grid
          ==================================================================== */}
      <section className="ic-card">
        <div className="ic-card__header">
          <div className="ic-card__title-group">
            <h2>Issuer coverage</h2>
            <span className="ic-card__subtitle">Click any row to inspect full period &amp; method breakdown</span>
          </div>
          <div className="ic-legend" aria-label="Method availability legend">
            <span className="ic-legend__item">
              <span className="ic-legend__swatch ic-legend__swatch--latest" aria-hidden="true" />
              Latest period
            </span>
            <span className="ic-legend__item">
              <span className="ic-legend__swatch ic-legend__swatch--earlier" aria-hidden="true" />
              Earlier only
            </span>
            <span className="ic-legend__item">
              <span className="ic-legend__swatch ic-legend__swatch--never" aria-hidden="true" />
              Never available
            </span>
          </div>
        </div>

        {readyReport.issuers.length === 0 ? (
          <div className="ic-empty-state">
            <p role="status" style={{ margin: 0 }}>
              {datasetAbsent
                ? 'No investment dataset is installed, so no issuer is covered.'
                : 'The installed dataset declares no issuer, so no issuer is covered.'}
            </p>
          </div>
        ) : (
          <>
            <div className="ic-toolbar">
              <div className="ic-toolbar__left">
                <input
                  type="search"
                  className="ic-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search issuer name, ID / CIN, or sector…"
                  aria-label="Search issuers"
                />
                {selectedSector !== null && (
                  <span className="ic-filter-chip">
                    Sector: {selectedSector}
                    <button
                      type="button"
                      onClick={() => setSelectedSector(null)}
                      aria-label="Clear sector filter"
                    >
                      &times;
                    </button>
                  </span>
                )}
              </div>

              <div className="ic-toolbar__right">
                <span className="ic-count-readout">
                  {filteredIssuers.length} / {readyReport.issuers.length}
                </span>
                <button
                  type="button"
                  className="ic-btn"
                  disabled={filteredIssuers.length === 0}
                  onClick={handleToggleAllIssuers}
                >
                  {allFilteredExpanded ? 'Collapse all' : 'Expand all'}
                </button>
              </div>
            </div>

            {filteredIssuers.length === 0 ? (
              <div className="ic-empty-state">
                <p style={{ margin: '0 0 10px' }}>No issuers match the current filter.</p>
                {hasFilters && (
                  <button
                    type="button"
                    className="ic-btn"
                    onClick={() => {
                      setSelectedSector(null);
                      setSearchQuery('');
                    }}
                  >
                    Reset filters
                  </button>
                )}
              </div>
            ) : (
              <div className="ic-table-scroll">
                <table className="ic-table">
                  <thead>
                    <tr>
                      <th>State</th>
                      <th>Issuer</th>
                      <th>Sector</th>
                      <th>Periods</th>
                      <th>Securities / prices / metrics</th>
                      <th>Method availability (historical vs latest period)</th>
                      <th>Identity dependency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredIssuers.map((row) => {
                      const isExpanded = expandedIssuers.has(row.issuerId);
                      const availability = row.methodAvailability;
                      return (
                        <Fragment key={row.issuerId}>
                          <tr
                            data-issuer-id={row.issuerId}
                            data-state={row.state}
                            className={`ic-issuer-row${isExpanded ? ' ic-issuer-row--expanded' : ''}`}
                            tabIndex={0}
                            aria-expanded={isExpanded}
                            onClick={() => toggleIssuerExpanded(row.issuerId)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                toggleIssuerExpanded(row.issuerId);
                              }
                            }}
                          >
                            <td className={tone(row.state)}>
                              <div className="ic-state-wrap">
                                <span
                                  className={`ic-chevron${isExpanded ? ' ic-chevron--open' : ''}`}
                                  aria-hidden="true"
                                >
                                  ▸
                                </span>
                                <div>
                                  <span className={`ic-badge ic-badge--pill ic-badge--mono ${stateBadgeClass(row.state)}`}>
                                    <span className="ic-dot" aria-hidden="true" />
                                    {row.state}
                                  </span>
                                  {row.issueCodes.length > 0 && (
                                    <div className="muted ic-mono" style={{ marginTop: '4px', fontSize: '0.7rem' }}>
                                      {row.issueCodes.join(', ')}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td>
                              <div className="ic-issuer-name">{row.legalName}</div>
                              <div className="ic-issuer-id">{row.issuerId}</div>
                            </td>
                            <td>
                              {row.sector === null ? (
                                <span className="muted">null (undecided absence)</span>
                              ) : (
                                <span className="ic-badge ic-badge--outline">{row.sector}</span>
                              )}
                            </td>
                            <td>
                              <div className="ic-periods">
                                {row.annualPeriods} annual <span className="ic-sep">/</span>{' '}
                                <span className={row.quarterlyPeriods === 0 ? 'ic-zero' : undefined}>
                                  {row.quarterlyPeriods} quarterly
                                </span>
                              </div>
                              {row.latestPeriodEnd !== null && (
                                <div className="ic-periods__sub">latest {row.latestPeriodEnd}</div>
                              )}
                              {row.freshness !== undefined && (
                                <div
                                  className="ic-periods__sub"
                                  data-testid={`issuer-freshness-${row.issuerId}`}
                                  style={{ marginTop: '3px', display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}
                                >
                                  <span
                                    className={`ic-badge ic-badge--mono ${
                                      row.freshness.status === 'FRESH'
                                        ? 'ic-badge--pos'
                                        : row.freshness.status === 'STALE'
                                          ? 'ic-badge--warn'
                                          : 'ic-badge--outline'
                                    }`}
                                  >
                                    {row.freshness.status}
                                  </span>
                                  {row.freshness.valuationBasis !== null && (
                                    <span className="ic-mono muted">
                                      {row.freshness.valuationBasis.daysSincePeriodEnd}d
                                    </span>
                                  )}
                                  {row.freshness.sequenceGapCount > 0 && (
                                    <span className="ic-mono warn">
                                      {row.freshness.sequenceGapCount} gap(s)
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td>
                              <TripleCount
                                securities={row.securities}
                                prices={row.prices}
                                metrics={row.operatingMetrics}
                              />
                            </td>
                            <td>
                              <MethodAvailabilityCell row={row} />
                            </td>
                            <td>
                              <IdentityDependencyCell row={row} />
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="ic-drawer-row">
                              <td colSpan={7}>
                                <div className="ic-drawer-grid">
                                  <div className="ic-drawer-panel">
                                    <h3>Issuer &amp; Period Breakdown</h3>
                                    <dl className="ic-kv-list">
                                      <dt>Legal name</dt>
                                      <dd>{row.legalName}</dd>
                                      <dt>Identifier</dt>
                                      <dd className="ic-mono">{row.issuerId}</dd>
                                      <dt>Sector / sub-segment</dt>
                                      <dd>
                                        {row.sector ?? 'null'}
                                        {row.subSegment ? ` · ${row.subSegment}` : ''}
                                      </dd>
                                      <dt>Currency / FYE</dt>
                                      <dd className="ic-mono">
                                        {row.reportingCurrency} · {row.fiscalYearEnd}
                                      </dd>
                                      <dt>Earliest / latest period</dt>
                                      <dd className="ic-mono">
                                        {row.earliestPeriodEnd ?? 'none'} / {row.latestPeriodEnd ?? 'none'}
                                      </dd>
                                      {row.freshness && (
                                        <>
                                          <dt>Freshness</dt>
                                          <dd className="ic-mono">
                                            {row.freshness.status}
                                            {row.freshness.reasons.length > 0
                                              ? ` (${row.freshness.reasons.join(', ')})`
                                              : ''}
                                          </dd>
                                          <dt>Valuation basis</dt>
                                          <dd className="ic-mono">
                                            {row.freshness.valuationBasis === null
                                              ? 'none'
                                              : `${row.freshness.valuationBasis.periodEnd} (${row.freshness.valuationBasis.periodType}, ${row.freshness.valuationBasis.daysSincePeriodEnd}d, filed ${row.freshness.valuationBasis.filedAt})`}
                                          </dd>
                                          <dt>Latest reported</dt>
                                          <dd className="ic-mono">
                                            {row.freshness.latestReported === null
                                              ? 'none'
                                              : `${row.freshness.latestReported.periodEnd} (${row.freshness.latestReported.periodType}, ${row.freshness.latestReported.daysSincePeriodEnd}d, filed ${row.freshness.latestReported.filedAt})`}
                                          </dd>
                                          <dt>Sequence gaps</dt>
                                          <dd className="ic-mono">{row.freshness.sequenceGapCount}</dd>
                                        </>
                                      )}
                                    </dl>
                                  </div>

                                  <div className="ic-drawer-panel">
                                    <h3>Method Availability Detail</h3>
                                    {availability === undefined ? (
                                      <p className="ic-drawer-note muted">
                                        Per-issuer method availability was not reported for this payload.
                                      </p>
                                    ) : (
                                      <dl className="ic-kv-list">
                                        <dt>Basis</dt>
                                        <dd className="ic-mono">{availability.basis}</dd>
                                        <dt>Latest annual period</dt>
                                        <dd className="ic-mono">{availability.latestPeriodEnd ?? 'none'}</dd>
                                        <dt>latestPeriodAvailable</dt>
                                        <dd className="ic-mono ok">{availability.latestPeriodAvailable.length}</dd>
                                        <dt>earlierPeriodsOnly</dt>
                                        <dd className="ic-mono warn">{availability.earlierPeriodsOnly.length}</dd>
                                        <dt>neverAvailable</dt>
                                        <dd className="ic-mono muted">{availability.neverAvailable.length}</dd>
                                      </dl>
                                    )}
                                    {availability && availability.latestPeriodAvailable.length > 0 && (
                                      <p className="ic-drawer-note">
                                        Latest: <code className="ic-mono">{availability.latestPeriodAvailable.join(', ')}</code>
                                      </p>
                                    )}
                                    {availability && availability.earlierPeriodsOnly.length > 0 && (
                                      <p className="ic-drawer-note warn">
                                        Earlier only:{' '}
                                        <code className="ic-mono">{availability.earlierPeriodsOnly.join(', ')}</code>
                                      </p>
                                    )}
                                    {availability && availability.neverAvailable.length > 0 && (
                                      <p className="ic-drawer-note muted">
                                        Never available:{' '}
                                        <code className="ic-mono">{availability.neverAvailable.join(', ')}</code>
                                      </p>
                                    )}
                                  </div>

                                  <div className="ic-drawer-panel">
                                    <h3>Identity Dependency Disclosure</h3>
                                    <p className="ic-drawer-note">
                                      Status:{' '}
                                      <strong>
                                        {row.identityDependency === null
                                          ? 'not evaluated'
                                          : row.identityDependency === 'UNRESOLVED'
                                          ? 'unresolved'
                                          : 'resolved'}
                                      </strong>
                                    </p>
                                    <p className="ic-drawer-note muted">
                                      {row.identityDependencyDetail ??
                                        'No additional identity dependency detail was reported.'}
                                    </p>
                                    <p className="ic-drawer-note muted">
                                      Withheld inputs are never substituted with zeros or older values.
                                    </p>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {/* Ingestion Issues */}
      {readyReport.issues.length > 0 && (
        <section className="ic-card">
          <div className="ic-card__header">
            <div className="ic-card__title-group">
              <h2>Ingestion issues</h2>
              <span className="ic-badge ic-badge--crit ic-badge--mono">{readyReport.issues.length}</span>
            </div>
          </div>
          <div className="ic-table-scroll">
            <table className="ic-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Subject</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {readyReport.issues.map((issue, index) => (
                  <tr key={`${issue.code}-${index}`}>
                    <td className="ic-mono warn">{issue.code}</td>
                    <td>{issue.subject}</td>
                    <td>{issue.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ====================================================================
          5. Dataset Provenance & Coverage Timeline Card
          ==================================================================== */}
      <section className="ic-card">
        <div className="ic-card__header">
          <div className="ic-card__title-group">
            <h2>Dataset</h2>
            <span className="ic-card__subtitle">Provenance, source rights, record counts &amp; period span</span>
          </div>
          <span className="ic-badge ic-badge--mono ic-badge--outline">
            {readyReport.dataset.issuers} / {readyReport.dataset.securities} / {readyReport.dataset.listings}
          </span>
        </div>

        <div className="ic-card__body">
          <div className="ic-provenance-grid">
            <div className="ic-meta-item">
              <span className="ic-meta-label">Dataset class</span>
              <span className="ic-meta-value">
                <span className={`ic-badge ic-badge--mono ${datasetBadgeClass(readyReport.dataset.datasetClass)}`}>
                  {readyReport.dataset.datasetClass}
                </span>
              </span>
            </div>

            {sourceRights !== null && (
              <div className="ic-meta-item">
                <span className="ic-meta-label">Source rights</span>
                <span className="ic-meta-value">
                  <span className="ic-badge ic-badge--mono ic-badge--outline">{sourceRights.state}</span>
                  {parsedBasis && parsedBasis.paths.length === 0 && (
                    <div className="muted" style={{ marginTop: '4px', fontSize: '0.74rem' }}>
                      {sourceRights.basis}
                    </div>
                  )}
                  {parsedBasis && parsedBasis.paths.length > 0 && (
                    <div className="muted" style={{ marginTop: '4px', fontSize: '0.74rem' }}>
                      {parsedBasis.prefix} ({parsedBasis.paths.length} paths below)
                    </div>
                  )}
                </span>
              </div>
            )}

            <div className="ic-meta-item">
              <span className="ic-meta-label">Dataset version</span>
              <span className="ic-meta-value ic-mono" title={readyReport.dataset.datasetVersion}>
                {shortDigest(readyReport.dataset.datasetVersion)}
              </span>
            </div>

            <div className="ic-meta-item">
              <span className="ic-meta-label">Content digest</span>
              <span className="ic-meta-value ic-mono" title={readyReport.dataset.contentDigest}>
                {shortDigest(readyReport.dataset.contentDigest)}
              </span>
            </div>

            <div className="ic-meta-item">
              <span className="ic-meta-label">Provider</span>
              <span className="ic-meta-value ic-mono">{readyReport.dataset.provider}</span>
            </div>

            <div className="ic-meta-item ic-meta-item--span2">
              <span className="ic-meta-label">Licence</span>
              <span className="ic-meta-value ic-mono">{readyReport.dataset.licence}</span>
            </div>

            <div className="ic-meta-item">
              <span className="ic-meta-label">Quality / Completeness</span>
              <span className="ic-meta-value ic-mono">
                {readyReport.dataset.quality} / {readyReport.dataset.completenessPct}%
              </span>
              {readyReport.dataset.statementCompleteness != null && (
                <div className="muted" style={{ marginTop: '3px', fontSize: '0.72rem' }}>
                  Schema density ({readyReport.dataset.statementCompleteness.schema}):{' '}
                  <span className="ic-mono">
                    {readyReport.dataset.statementCompleteness.completenessPct}%
                  </span>{' '}
                  ({readyReport.dataset.statementCompleteness.populatedAnnualCells}/
                  {readyReport.dataset.statementCompleteness.expectedAnnualCells} PRESENT cells
                  {readyReport.dataset.statementCompleteness.imputedAnnualCells > 0
                    ? `, ${readyReport.dataset.statementCompleteness.imputedAnnualCells} IMPUTED`
                    : ''}
                  ; excludes prices/metrics/corporate actions)
                </div>
              )}
            </div>

            <div className="ic-meta-item ic-meta-item--span2">
              <span className="ic-meta-label">Data as of / known as of</span>
              <span className="ic-meta-value ic-mono">
                {readyReport.dataset.dataAsOf ?? 'unknown'} / {readyReport.dataset.knownAsOf ?? 'unknown'}
              </span>
            </div>

            <div className="ic-meta-item ic-meta-item--span2">
              <span className="ic-meta-label">Imported at</span>
              <span className="ic-meta-value ic-mono">{readyReport.dataset.lastImportAt}</span>
            </div>

            <div className="ic-meta-item">
              <span className="ic-meta-label">Issuers / securities / listings</span>
              <span className="ic-meta-value ic-mono">
                {readyReport.dataset.issuers} / {readyReport.dataset.securities} / {readyReport.dataset.listings}
              </span>
            </div>

            <div className="ic-meta-item">
              <span className="ic-meta-label">Annual / quarterly periods</span>
              <span className="ic-meta-value ic-mono">
                {readyReport.dataset.annualPeriods} / {readyReport.dataset.quarterlyPeriods}
              </span>
            </div>

            <div className="ic-meta-item">
              <span className="ic-meta-label">Prices / operating metrics / corporate actions</span>
              <span
                className={`ic-meta-value ic-mono${
                  readyReport.dataset.prices === 0 &&
                  readyReport.dataset.operatingMetricRecords === 0 &&
                  readyReport.dataset.corporateActions === 0
                    ? ' ic-meta-value--muted'
                    : ''
                }`}
              >
                {readyReport.dataset.prices} / {readyReport.dataset.operatingMetricRecords} /{' '}
                {readyReport.dataset.corporateActions}
              </span>
            </div>

            <div className="ic-meta-item">
              <span className="ic-meta-label">Earliest / latest period end</span>
              <span className="ic-meta-value ic-mono">
                {readyReport.dataset.earliestPeriodEnd ?? 'none'} /{' '}
                {readyReport.dataset.latestPeriodEnd ?? 'none'}
              </span>
            </div>
          </div>

          {timelineMarkers !== null && (
            <div className="ic-timeline" aria-label="Coverage period timeline">
              <div className="ic-timeline__head">
                <span className="ic-timeline__title">Coverage period timeline</span>
                <span className="ic-timeline__range">
                  {timelineMarkers.startIso} → {timelineMarkers.endIso}
                </span>
              </div>

              <div className="ic-timeline__canvas">
                <div className="ic-timeline__track">
                  <span className="ic-timeline__endpoint ic-timeline__endpoint--start">
                    {timelineMarkers.startIso}
                  </span>
                  <span className="ic-timeline__endpoint ic-timeline__endpoint--end">
                    {timelineMarkers.endIso}
                  </span>
                  {timelineMarkers.pins.map((pin) => (
                    <span
                      key={pin.iso}
                      className={`ic-timeline__pin${pin.isEnd ? ' ic-timeline__pin--latest' : ''}`}
                      style={{ left: `${pin.leftPct}%` }}
                      title={`${pin.iso}: ${pin.names.join(', ')}`}
                    />
                  ))}
                </div>
              </div>

              <div className="ic-timeline__legend">
                {timelineMarkers.pins.map((pin) => (
                  <span key={pin.iso} className="ic-timeline__legend-item">
                    <span className="ic-mono">{pin.iso}</span>
                    <span className="muted">— {pin.names.join(' & ')}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {parsedBasis && parsedBasis.paths.length > 0 && (
            <div className="ic-paths-drawer">
              <button
                type="button"
                className="ic-btn"
                aria-expanded={showSourcePaths}
                onClick={() => setShowSourcePaths((prev) => !prev)}
              >
                {showSourcePaths ? 'Hide' : 'Show'} source input paths ({parsedBasis.paths.length})
              </button>

              {showSourcePaths && (
                <ul className="ic-paths-list">
                  {parsedBasis.paths.map((path) => (
                    <li key={path} className="ic-path-item">
                      <code>{path}</code>
                      <button
                        type="button"
                        className="ic-copy-btn"
                        onClick={() => {
                          void copyToClipboard(path).then((ok) =>
                            triggerToast(ok ? 'Copied source path' : 'Unable to copy path'),
                          );
                        }}
                      >
                        Copy
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ====================================================================
          6. Financial Coverage & Collapsible Notes
          ==================================================================== */}
      <section className="ic-card">
        <div className="ic-card__header">
          <div className="ic-card__title-group">
            <h2>Financial coverage</h2>
            <span className="ic-card__subtitle">Historical availability &amp; schema depth</span>
          </div>
        </div>

        <div className="ic-table-scroll">
          <table className="ic-table ic-table--kv">
            <tbody>
              <tr>
                <td>Sectors measured</td>
                <td className="ic-mono">
                  {readyReport.financialCoverage.measuredSectors} of {readyReport.financialCoverage.totalSectors}
                </td>
              </tr>
              <tr>
                <td>Outstanding sectors</td>
                <td>{readyReport.financialCoverage.outstandingSectors.join(', ') || 'none'}</td>
              </tr>
              <tr>
                <td>Methods historically available / withheld</td>
                <td className="ic-mono">
                  {readyReport.financialCoverage.usableMethods} / {readyReport.financialCoverage.withheldMethods}
                </td>
              </tr>
              <tr>
                <td>XBRL tags mapped</td>
                <td className="ic-mono">{readyReport.financialCoverage.xbrlMappedTags}</td>
              </tr>
              <tr>
                <td>Derivable line items</td>
                <td className="ic-mono">{readyReport.financialCoverage.derivationItems}</td>
              </tr>
              <tr>
                <td>Dataset</td>
                <td>
                  <span className={`ic-badge ic-badge--mono ${datasetBadgeClass(readyReport.financialCoverage.datasetClass)}`}>
                    {readyReport.financialCoverage.datasetClass}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="ic-fc-notes">
          <p className="muted">
            Historically available counts a method once when ANY eligible issuer and annual period satisfies its
            declared inputs; it is not a count of methods that would value on the latest period, and a withheld
            input is never replaced by a zero or an older value.
          </p>
          <p className="muted">{readyReport.financialCoverage.note}</p>
        </div>
      </section>

      <section className="ic-card">
        <details className="ic-notes-details">
          <summary>
            <span>Notes ({readyReport.notes.length})</span>
            <span className="muted" style={{ fontSize: '0.74rem', fontWeight: 500 }}>
              Methodology &amp; audit disclosures
            </span>
          </summary>
          <ul className="ic-notes-list">
            {readyReport.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </details>
      </section>

      {toast !== null && (
        <div className="ic-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </section>
  );
}
