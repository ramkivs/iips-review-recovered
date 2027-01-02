/**
 * Phase 2 Item 2 — orchestration for the read-only completed-close reference route.
 *
 *   GET|HEAD /api/user-portfolios/:portfolioId/close-reference
 *
 * Composition only; no new valuation logic:
 *   1. the exact persisted revision arrives from the existing owner-scoped IPC port
 *      (the caller supplies the `G2PortfolioView`, exactly as the W-30 valuation route does);
 *   2. governed listing selections are derived through the EXISTING identity path
 *      (`loadRuntimeIdentitySources` + `resolveHoldingIdentities`, the same resolver the
 *      holding-identities surface uses) — symbols are never used to infer a listing, and
 *      rows without a governed listing simply get no selection, which the projector
 *      reports as `LISTING_ID_UNAVAILABLE` rather than guessing;
 *   3. the retained snapshot comes from the one governed adapter
 *      (`createEquicoreCloseReferenceSnapshotAdapter`, `EQUICORE_NSE_DAILY`, NSE-only);
 *   4. `buildCloseReferenceValuation` (unchanged) projects the report.
 *
 * Default-off: with no snapshot path configured the adapter reads `null` and every
 * otherwise-eligible row is `SOURCE_UNAVAILABLE` — the honest empty state, with no
 * network request at any point. Read-only: no holdings write, no store, no IPD call
 * beyond the caller's existing revision read.
 */
import { loadRuntimeIdentitySources } from '../../../iips-platform/src/investment/identity/runtime';
import { resolveHoldingIdentities } from '../investment/holding-identity-transport.js';
import type { G2PortfolioView } from './userPortfolioContract.js';
import {
  buildCloseReferenceValuation,
  type CloseReferenceListingSelection,
  type CloseReferenceValuationReport,
} from './closeReferenceValuation.js';
import {
  CLOSE_REFERENCE_SNAPSHOT_SOURCE,
  createEquicoreCloseReferenceSnapshotAdapter,
} from './closeReferenceSnapshotAdapter.js';

export interface CloseReferenceRequestDeps {
  /**
   * Test seam (and the production default below): exact governed listing selections for
   * the captured revision. Production resolves identity through the governed roster /
   * listing map; a row with no governed listing gets no selection.
   */
  readonly listingSelectionsFor?: (
    portfolioId: string,
    portfolio: G2PortfolioView,
    asOf: string,
  ) => readonly CloseReferenceListingSelection[];
  /** Retained-snapshot path; `null`/absent is the default-off state. Server-owned, never request-derived. */
  readonly snapshotPath?: string | null;
  /** Venue-local (Asia/Kolkata) today as `YYYY-MM-DD`; injectable for deterministic tests. */
  readonly today?: () => string;
  /** Evaluation instant as an ISO UTC string; injectable for deterministic tests. */
  readonly nowInstant?: () => string;
}

function governedListingSelections(
  portfolioId: string,
  portfolio: G2PortfolioView,
  asOf: string,
): readonly CloseReferenceListingSelection[] {
  const loaded = loadRuntimeIdentitySources();
  if (!loaded.available) return [];
  const identities = resolveHoldingIdentities(portfolioId, portfolio.holdings, loaded.sources, asOf);
  const { listingMapVersion, listingMapDigest } = loaded.sources.versions;
  return identities.flatMap((identity) => (
    identity.state === 'RESOLVED' && identity.listingId !== null
      ? [{ positionIndex: identity.holdingIndex, listingId: identity.listingId, listingMapVersion, listingMapDigest }]
      : []
  ));
}

function kolkataToday(instant: Date): string | null {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(instant);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value;
    const year = part('year');
    const month = part('month');
    const day = part('day');
    return year && month && day ? `${year}-${month}-${day}` : null;
  } catch {
    return null;
  }
}

export type CloseReferenceReportOutcome =
  | { readonly ok: true; readonly report: CloseReferenceValuationReport }
  | { readonly ok: false; readonly code: string; readonly message: string };

export async function buildCloseReferenceReport(
  portfolioId: string,
  portfolio: G2PortfolioView,
  deps: CloseReferenceRequestDeps = {},
): Promise<CloseReferenceReportOutcome> {
  const evaluatedAt = deps.nowInstant?.() ?? new Date().toISOString();
  const requestedThroughDate = deps.today?.()
    ?? kolkataToday(new Date(evaluatedAt))
    ?? evaluatedAt.slice(0, 10);
  const listingSelections = (deps.listingSelectionsFor ?? governedListingSelections)(
    portfolioId,
    portfolio,
    requestedThroughDate,
  );
  const adapter = createEquicoreCloseReferenceSnapshotAdapter(deps.snapshotPath ?? null);
  const context = await adapter.readContext();
  return buildCloseReferenceValuation({
    portfolio,
    requestedThroughDate,
    evaluatedAt,
    source: CLOSE_REFERENCE_SNAPSHOT_SOURCE,
    snapshot: context?.snapshot ?? null,
    calendar: context?.calendar ?? null,
    listingSelections,
  });
}
