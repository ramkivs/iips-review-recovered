/**
 * G-2 Durable User Portfolios — detail surface (read-only consumer).
 *
 * Renders one durable portfolio (GET /api/user-portfolios/:portfolioId) using
 * the platform design system. Read-only by construction: no mutation control
 * exists on this surface. The identifier is treated as opaque; missing,
 * foreign, tenant-mismatched, and tombstoned portfolios are indistinguishable
 * (404) by design, and this surface preserves that hiding.
 *
 * Digests (`provenanceDigest`, `lineageDigest`, `contentDigest`) are displayed
 * as opaque values — carried verbatim, never hashed, recomputed, compared, or
 * adjudicated client-side.
 */
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  fetchPortfolioDispositions,
  type PortfolioDispositionEntry,
} from '../../api/investmentDisposition';
import {
  fetchPortfolioHoldingIdentities,
  type HoldingIdentity,
} from '../../api/investmentDiscovery';
import { changeIntelligenceHref, companyAssessmentHref } from '../investment/investmentContext';
import { formatRatio4, notAvailable } from '../investment/investmentCopy';
import {
  fetchUserPortfolioRead,
  UserPortfolioApiError,
  type UserPortfolioRead,
} from '../../api/userPortfolios';
import type { ValuationResponse } from '../../api/portfolioValuation';
import { LoadingState, EmptyState } from '../../components/state/StateComponents';
import { DataTable, type Column } from '../../components/data/DataComponents';
import type { UserPortfolioHolding, UserPortfolioContribution } from '../../api/userPortfolios';
import { UserPortfolioErrorState, formatInr, formatPct, shortDigest } from './UserPortfolioStates';
import { PortfolioStatusSummary } from './PortfolioStatusSummary';
import type { ModeCoverageInput } from './portfolioMode';
import { AfterHoursCloseReference } from '../personal-portfolio/AfterHoursCloseReference';
import {
  PortfolioValuationPanel,
  type StoredFactsReadStatus,
  type StoredPortfolioIdentity,
} from './PortfolioValuationPanel';
import { publishValuationResult, deliverValuationWindow } from './valuation/valuationResultHandoff';

/**
 * IID-6 — one holding's disposition, as the portfolio list reports it.
 *
 * The list route reports facts read from each stored chain head. A null verb on an entry means the head could not be
 * read, which is rendered as unavailable — never as a neutral verdict and never as "no disposition" if the entry
 * exists.
 */
function holdingIsin(holding: UserPortfolioHolding): string | undefined {
  return holding.securityIdentity?.isin ?? holding.isin;
}

function dispositionFor(
  holding: UserPortfolioHolding,
  entries: readonly PortfolioDispositionEntry[],
): PortfolioDispositionEntry | null {
  const isin = holdingIsin(holding);
  if (isin === undefined) return null;
  const securityId = `IN:ISIN:${isin}`;
  return entries.find((entry) => entry.securityId === securityId) ?? null;
}

function DispositionCell({
  holding,
  entry,
  dispositionsRead,
}: {
  readonly holding: UserPortfolioHolding;
  readonly entry: PortfolioDispositionEntry | null;
  readonly dispositionsRead: boolean;
}): JSX.Element {
  if (holding.identityStatus === 'UNRESOLVED' || holding.identityStatus === undefined) {
    return <span className="muted">{notAvailable('identity unresolved, so no disposition is keyed')}</span>;
  }
  if (!dispositionsRead) {
    return <span className="muted">{notAvailable('disposition read unavailable')}</span>;
  }
  if (entry === null) {
    return <span className="muted">{notAvailable('no stored disposition for this security')}</span>;
  }
  if (entry.verb === null) {
    return <span className="muted">{notAvailable('stored disposition head could not be read')}</span>;
  }
  return (
    <span>
      <strong>{entry.verb}</strong>
      {entry.withheld === true ? ' (withheld)' : ''}
      <div className="muted">
        confidence{' '}
        {entry.confidence === null ? notAvailable('not recorded') : formatRatio4(entry.confidence)}
      </div>
    </span>
  );
}

/**
 * IID WI-2 (P3) — company / history / candidate entry points for one holding.
 *
 * THE CORRECTION. This cell previously read `entry?.issuerId ?? null` from the DISPOSITION list, so a holding
 * with no recorded verb — or a disposition read that failed — lost its company and history links. Whether a
 * company can be assessed is independent of whether a disposition exists.
 *
 * Identity now comes from `/api/investment/portfolio/:id/identities`, which resolves each holding against the
 * governed roster and does not read dispositions at all. The issuer id is the server's; nothing is derived here.
 * An unresolved holding gets an honest reason and no company link, rather than a misleading one.
 *
 * IID Stage 5 D10 (2026-11-22) — WHERE "Change history →" GOES. It used to address the company assessment page
 * scrolled to its `#change-timeline` section. That section is mounted only once an assessment has been READ, so
 * for an issuer with no stored chain the link landed on the identical "No stored assessment exists" page and no
 * distinct history view was ever shown (operator browser finding). The link now addresses the IID-03 Historical
 * Change Intelligence workspace (`/investment/change-intelligence`), which is the capability's own working
 * destination: it lists the stored versions, mounts the existing `ChangeTimeline` for comparisons, and renders
 * its own honest unavailable / no-history state. The issuer, portfolio and security context travel in the query
 * string exactly as before; nothing is derived, defaulted or fabricated here.
 */
function LinksCell({
  portfolioId,
  holding,
  identity,
  identitiesRead,
}: {
  readonly portfolioId: string | undefined;
  readonly holding: UserPortfolioHolding;
  readonly identity: HoldingIdentity | null;
  readonly identitiesRead: boolean;
}): JSX.Element {
  const issuerId = identity?.issuerId ?? null;
  const fallbackIsin = holdingIsin(holding);
  // Prefer the server's resolved security id. The fallback below is the pre-existing candidate behaviour, kept
  // so a failed identity read does not remove the candidate entry point that worked before this change.
  const securityId = identity?.securityId ?? (fallbackIsin === undefined ? null : `IN:ISIN:${fallbackIsin}`);

  if (!identitiesRead) {
    return (
      <span>
        <span className="muted">{notAvailable('holding identity could not be read')}</span>{' '}
        {securityId === null ? null : (
          <Link to={`/investment/candidate/${encodeURIComponent(securityId)}`}>Candidate view →</Link>
        )}
      </span>
    );
  }

  if (issuerId === null) {
    return (
      <span>
        <span className="muted">
          {notAvailable(identity?.reasonText ?? 'no governed company identity for this holding')}
        </span>{' '}
        {securityId === null ? null : (
          <Link to={`/investment/candidate/${encodeURIComponent(securityId)}`}>Candidate view →</Link>
        )}
      </span>
    );
  }

  // Carry the portfolio and holding context so the company page can address THIS position, and so P4
  // preservation and the P5 history anchor keep working from this entry point.
  const context =
    portfolioId === undefined || securityId === null ? {} : { portfolioId, securityId };
  const companyHref = companyAssessmentHref(issuerId, context);
  return (
    <span>
      <Link to={companyHref}>Company assessment →</Link>{' '}
      <Link to={changeIntelligenceHref(issuerId, context)}>Change history →</Link>{' '}
      {securityId === null ? null : (
        <Link to={`/investment/candidate/${encodeURIComponent(securityId)}`}>Candidate view →</Link>
      )}
    </span>
  );
}

type ValuationFactsReadState = {
  readonly key: string;
  readonly status: StoredFactsReadStatus;
  readonly identity: StoredPortfolioIdentity | null;
};

type BoundValuationCoverage = {
  readonly readKey: string;
  readonly identity: StoredPortfolioIdentity;
  readonly coverage: ModeCoverageInput;
};

export function UserPortfolioDetail() {
  const { portfolioId } = useParams<{ portfolioId: string }>();
  // IID WI-2A (Correction B): the read carries admissible records plus their ORIGINAL upstream indices,
  // so a malformed record can be excluded without mis-joining the P3 identities of the surviving rows.
  const [read, setRead] = useState<UserPortfolioRead | null>(null);
  const [error, setError] = useState<UserPortfolioApiError | null>(null);
  const [dispositions, setDispositions] = useState<readonly PortfolioDispositionEntry[] | null>(null);
  // IID WI-2 (P3): a SEPARATE read, so a disposition failure cannot suppress company/history navigation.
  const [identities, setIdentities] = useState<readonly HoldingIdentity[] | null>(null);
  // Bumping the token re-issues every read on this surface; the summary's Refresh uses it,
  // so one action re-observes the portfolio read and the revision history together.
  const [reloadToken, setReloadToken] = useState(0);
  const valuationReadKey = JSON.stringify([portfolioId ?? null, reloadToken]);
  const [valuationFactsRead, setValuationFactsRead] = useState<ValuationFactsReadState | null>(null);
  const currentValuationFactsRead = valuationFactsRead?.key === valuationReadKey ? valuationFactsRead : null;
  const [valuationCoverage, setValuationCoverage] = useState<BoundValuationCoverage | null>(null);
  const reload = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);
  const navigate = useNavigate();
  const handleValuationChange = useCallback(
    (response: ValuationResponse | null) => {
      if (response === null) {
        setValuationCoverage(null);
        return;
      }
      const { capture, coverage, consistencyErrors } = response.view;
      setValuationCoverage({
        readKey: valuationReadKey,
        identity: {
          portfolioId: capture.portfolioId,
          revision: capture.revision,
          provenanceDigest: capture.provenanceDigest,
        },
        coverage: {
          ...coverage,
          consistencyErrors: consistencyErrors.length,
        },
      });
      // The panel only emits an identity-matched response (its own binding checks passed:
      // selection, stored revision and provenance all agree with this route). The owner's
      // chosen flow opens the DEDICATED result page for it: publish the one-shot handoff
      // (downloads-only retention — no storage, no history) and hand the result to the
      // NEW WINDOW opened at press time. The page itself issues no request; it renders
      // exactly this response and exports from it. If that window is gone or was blocked,
      // fall back to the in-window route so the result stays reachable either way.
      publishValuationResult({
        portfolioId: capture.portfolioId,
        portfolioName: read?.portfolio.portfolioName ?? null,
        response,
      });
      const resultUrl = `/user-portfolios/${encodeURIComponent(capture.portfolioId)}/valuation`;
      if (!deliverValuationWindow(resultUrl)) {
        navigate(resultUrl);
      }
    },
    [valuationReadKey, read, navigate],
  );
  // Render-time binding check ensures coverage clears on the exact commit where the route,
  // refresh generation, stored-facts readiness, or stored revision/digest changes — never
  // waiting for a child effect or carrying a prior read's coverage into a new generation.
  const activeCoverage: ModeCoverageInput | null =
    portfolioId !== undefined &&
    read !== null &&
    currentValuationFactsRead?.status === 'ready' &&
    currentValuationFactsRead.identity !== null &&
    valuationCoverage !== null &&
    valuationCoverage.readKey === valuationReadKey &&
    valuationCoverage.identity.portfolioId === portfolioId &&
    valuationCoverage.identity.portfolioId === read.portfolio.portfolioId &&
    valuationCoverage.identity.portfolioId === currentValuationFactsRead.identity.portfolioId &&
    valuationCoverage.identity.revision === read.portfolio.revision &&
    valuationCoverage.identity.revision === currentValuationFactsRead.identity.revision &&
    valuationCoverage.identity.provenanceDigest === read.portfolio.provenanceDigest &&
    valuationCoverage.identity.provenanceDigest === currentValuationFactsRead.identity.provenanceDigest
      ? valuationCoverage.coverage
      : null;

  useEffect(() => {
    let cancelled = false;
    setValuationCoverage(null);
    setValuationFactsRead({ key: valuationReadKey, status: 'loading', identity: null });
    if (portfolioId === undefined) {
      setValuationFactsRead({ key: valuationReadKey, status: 'unavailable', identity: null });
      setError(new UserPortfolioApiError(404, 'User portfolio not found (404)'));
      return;
    }
    fetchUserPortfolioRead(portfolioId)
      .then((read) => {
        if (!cancelled) {
          setRead(read);
          setValuationFactsRead({
            key: valuationReadKey,
            status: 'ready',
            identity: {
              portfolioId: read.portfolio.portfolioId,
              revision: read.portfolio.revision,
              provenanceDigest: read.portfolio.provenanceDigest,
            },
          });
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setValuationFactsRead({ key: valuationReadKey, status: 'unavailable', identity: null });
          setError(e instanceof UserPortfolioApiError ? e : new UserPortfolioApiError(0, String(e)));
        }
      });
    // A failed disposition read must not hide the portfolio: it degrades each row to "not available — reason".
    fetchPortfolioDispositions(portfolioId)
      .then((list) => {
        if (!cancelled) setDispositions(list.dispositions);
      })
      .catch(() => {
        if (!cancelled) setDispositions(null);
      });
    // Independent of the disposition read above: this is what keeps company/history links available when no
    // disposition exists or that read fails. A failure here degrades only the identity-derived links.
    fetchPortfolioHoldingIdentities(portfolioId)
      .then((list) => {
        if (!cancelled) setIdentities(list.identities);
      })
      .catch(() => {
        if (!cancelled) setIdentities(null);
      });
    return () => {
      cancelled = true;
    };
  }, [portfolioId, reloadToken, valuationReadKey]);

  if (error !== null) {
    return (
      <section aria-label="User portfolio detail">
        <p style={{ fontSize: 13 }}>
          <Link to="/user-portfolios">← All user portfolios</Link>
        </p>
        <h2>User Portfolio</h2>
        <UserPortfolioErrorState error={error} />
      </section>
    );
  }
  const view = read === null ? null : read.portfolio;

  if (view === null || read === null) {
    return (
      <section aria-label="User portfolio detail">
        <p style={{ fontSize: 13 }}>
          <Link to="/user-portfolios">← All user portfolios</Link>
        </p>
        <h2>User Portfolio</h2>
        <LoadingState />
      </section>
    );
  }

  /**
   * IID WI-2 (P3): join each rendered row to its resolved identity by the row's ORIGINAL upstream index.
   * A Map keyed by the row object is used instead of `indexOf`, which would map duplicate rows to the first
   * occurrence. The server returns `holdingIndex` against the upstream holdings array.
   *
   * IID WI-2A (Correction B): malformed records are excluded from `view.holdings`, so the rendered position
   * is no longer the upstream position. `holdingSourceIndices` restores the original index; joining by the
   * filtered position would attach another holding's issuer links to this row.
   */
  const identityByRow = new Map<UserPortfolioHolding, HoldingIdentity>();
  if (identities !== null) {
    view.holdings.forEach((holding, position) => {
      const sourceIndex = read.holdingSourceIndices[position];
      if (sourceIndex === undefined) return;
      const identity = identities.find((item) => item.holdingIndex === sourceIndex);
      if (identity !== undefined) identityByRow.set(holding, identity);
    });
  }

  const holdingColumns: readonly Column<UserPortfolioHolding>[] = [
    { key: 'symbol', header: 'Symbol', render: (row) => row.symbol },
    { key: 'companyId', header: 'Company', render: (row) => row.companyId },
    { key: 'quantity', header: 'Quantity', render: (row) => row.quantity },
    { key: 'averageBuyPrice', header: 'Avg buy price', render: (row) => formatInr(row.averageBuyPrice) },
    { key: 'currentPrice', header: 'Current price', render: (row) => formatInr(row.currentPrice) },
    { key: 'marketValue', header: 'Market value', render: (row) => formatInr(row.marketValue) },
    { key: 'weightPercentage', header: 'Weight', render: (row) => formatPct(row.weightPercentage) },
    { key: 'active', header: 'Active', render: (row) => (row.active ? 'Yes' : 'No') },
    {
      key: 'sourceBroker',
      header: 'Source',
      render: (row) => row.sourceBroker,
    },
    { key: 'lineageDigest', header: 'Lineage', render: (row) => shortDigest(row.lineageDigest) },
    {
      key: 'disposition',
      header: 'Disposition',
      render: (row) => (
        <DispositionCell
          holding={row}
          entry={dispositionFor(row, dispositions ?? [])}
          dispositionsRead={dispositions !== null}
        />
      ),
    },
    {
      key: 'investmentLinks',
      header: 'Company, candidate and history',
      render: (row) => (
        <LinksCell
          portfolioId={portfolioId}
          holding={row}
          identity={identityByRow.get(row) ?? null}
          identitiesRead={identities !== null}
        />
      ),
    },
  ];

  const contributionColumns: readonly Column<UserPortfolioContribution>[] = [
    { key: 'sourceBroker', header: 'Source', render: (row) => row.sourceBroker },
    { key: 'fileName', header: 'File', render: (row) => row.fileName },
    { key: 'importedAt', header: 'Imported at', render: (row) => row.importedAt },
    { key: 'holdingsCount', header: 'Holdings', render: (row) => row.holdingsCount },
    { key: 'totalMarketValue', header: 'Total value', render: (row) => formatInr(row.totalMarketValue) },
    { key: 'contentDigest', header: 'Content digest', render: (row) => shortDigest(row.contentDigest) },
    { key: 'lineageDigest', header: 'Lineage digest', render: (row) => shortDigest(row.lineageDigest) },
  ];

  return (
    <section aria-label="User portfolio detail">
      <p style={{ fontSize: 13 }}>
        <Link to="/user-portfolios">← All user portfolios</Link>
      </p>
      <h2>{view.portfolioName}</h2>
      {/*
        The status summary replaces the former metric row and the `isSaved` line.
        `isSaved` alone is not a persistence verdict: IPD derives it from the current
        revision's operation, so an INITIAL revision that already carries persisted
        holdings reports isSaved=false. The summary derives the state from the stored
        operation and the revision's holdings count instead.
      */}
      <PortfolioStatusSummary
        portfolioId={portfolioId ?? ''}
        read={read}
        onRefresh={reload}
        coverage={activeCoverage}
      />

      {/* IID WI-2A (Correction B): a malformed record is disclosed, never rendered as a holding and never
          silently dropped. Upstream totals are shown verbatim and are not recomputed from the subset. */}
      {read.rejectedHoldings > 0 ? (
        <p role="status" data-testid="malformed-holdings-notice" style={{ fontSize: 13 }}>
          {notAvailable(
            `${String(read.rejectedHoldings)} holding record(s) could not be read and are not shown. ` +
              'Totals below are the recorded portfolio totals and include those records.',
          )}
        </p>
      ) : null}
      {read.rejectedContributions > 0 ? (
        <p role="status" data-testid="malformed-contributions-notice" style={{ fontSize: 13 }}>
          {notAvailable(
            `${String(read.rejectedContributions)} import contribution record(s) could not be read and are not shown.`,
          )}
        </p>
      ) : null}

      {/*
        Portfolio valuation (Increment 1, Unit 6 consumer). Mounted here because `:portfolioId`
        is the portfolio the existing selector already resolved, so this adds no second
        selection mechanism (DUV-11). The panel issues NO request until the operator presses
        its button: the route can spend market-data budget (DUV-3), and a mount-time call
        would quietly turn a stored-facts screen into a spending one.
      */}
      <PortfolioValuationPanel
        portfolioId={portfolioId ?? null}
        storedFactsStatus={currentValuationFactsRead?.status ?? 'loading'}
        storedPortfolioIdentity={
          currentValuationFactsRead?.status === 'ready' ? currentValuationFactsRead.identity : null
        }
        readGeneration={reloadToken}
        onValuationChange={handleValuationChange}
      />

      <section aria-label="After-hours close reference" style={{ marginTop: 16 }}>
        <h3>Completed daily close reference</h3>
        <AfterHoursCloseReference />
      </section>

      <h3 style={{ marginTop: 16, fontSize: 14 }}>Holdings</h3>
      <DataTable
        columns={holdingColumns}
        rows={view.holdings}
        emptyLabel={
          read.rejectedHoldings > 0
            ? 'No readable holding records. Unreadable records are not shown as holdings.'
            : 'No holdings on this portfolio.'
        }
      />

      <h3 style={{ marginTop: 16, fontSize: 14 }}>Import contributions</h3>
      {view.contributions.length === 0 ? (
        <EmptyState label="No import contributions recorded for this portfolio." />
      ) : (
        <DataTable
          columns={contributionColumns}
          rows={view.contributions}
          emptyLabel="No import contributions recorded."
        />
      )}
    </section>
  );
}
