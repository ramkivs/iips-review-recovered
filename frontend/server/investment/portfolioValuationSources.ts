/**
 * Portfolio valuation — the two dependencies the U6 route needs, wired to the EXISTING infrastructure.
 *
 * WHY THIS FILE EXISTS
 *
 *   The route (`portfolioValuationTransport.ts`) was written against injected ports:
 *   `listPortfolios` and `readPortfolio`. Until those are supplied, every real request answers
 *   `503 PORTFOLIO_SOURCE_UNAVAILABLE` — the route is mounted and inert. This module supplies them
 *   from the same components the rest of the application already uses, so nothing new decides whose
 *   portfolios exist or what a holding is:
 *
 *   | Route dependency | Supplied by                                        | Reused from |
 *   |---|---|---|
 *   | `listPortfolios` | `IpcUserPortfolioPort.listPortfolios` over the D03 v2 read channel | `user-portfolio-transport.ts` list path, `createPortfolioHoldingsProvider` |
 *   | `readPortfolio`  | `createPortfolioViewProvider()` → `G2PortfolioView`                 | `investment/sources.ts:245` |
 *   | governed rung    | `resolveHoldingIdentities()` → `listingId` → `listingParts()`        | `holding-identity-transport.ts:123` |
 *
 * WHAT THIS FILE DELIBERATELY DOES NOT DO
 *
 *   - It does not introduce a selection mechanism. `listPortfolios` returns the owner-scoped list;
 *     WHICH entry is the default is decided by `portfolioValuationSelection.ts` (DUV-11), unchanged.
 *   - It does not read or write IPD beyond the existing read-only port. No write capability is used.
 *   - It does not call market data. It only assembles inputs; the spend happens later, inside
 *     `measurePositionValuation`, and only when the operator pressed the button.
 *   - It does not swallow an owner-context failure. The binding precondition is read here exactly as
 *     the existing providers do, so an unestablished owner answers 503 rather than an empty list.
 *
 * THE GOVERNED RUNG (DUV-2, rung 1)
 *
 *   Rung 1 is `GOVERNED_LISTING` and is the only authoritative rung. It is produced from the governed
 *   roster resolution, not from the stored row: `resolveIdentity` yields a `listingId` of the form
 *   `LISTING:<exchange>:<symbol>:<series>:<instrumentType>`; `listingParts().exchange` gives the venue.
 *   A listing that resolves on an exchange this screen cannot quote yields **no** governed segment —
 *   the ladder then falls to rung 2 or 3. Nothing here defaults an exchange.
 *
 *   This is the design's own concern (§5.2: "adopting the stored row for the UI creates a second
 *   exchange authority"). Wiring rung 1 to the roster keeps that authority singular.
 */
import { listingParts } from '../../../iips-platform/src/investment/contracts/ids';
import { loadRuntimeIdentitySources } from '../../../iips-platform/src/investment/identity/runtime';
import type { G2HoldingView, G2PortfolioView } from '../user-portfolio/userPortfolioContract.js';
import type { SelectablePortfolio } from './portfolioValuationSelection';
import type { ValuationHoldingInput } from './portfolioValuationTransport';
import { createPortfolioViewProvider } from './sources';
import { resolveHoldingIdentities } from './holding-identity-transport';

/**
 * Maps a governed listing's exchange to a quote segment.
 *
 * Returns `null` — never a default — for any exchange this screen cannot address. An unknown venue
 * must fall to rung 3 (`UNRESOLVED`) and be counted as such, not be coerced onto NSE.
 */
export function governedSegmentForExchange(exchange: string | undefined): 'NSE_EQ' | 'BSE_EQ' | null {
  if (exchange === 'NSE') return 'NSE_EQ';
  if (exchange === 'BSE') return 'BSE_EQ';
  return null;
}

/** Maps a broker row's own `exchange` field to a segment (rung 2). Never guesses. */
export function storedRowSegmentOf(holding: G2HoldingView): 'NSE_EQ' | 'BSE_EQ' | null {
  if (holding.exchange === 'NSE') return 'NSE_EQ';
  if (holding.exchange === 'BSE') return 'BSE_EQ';
  return null;
}

/**
 * The governed segments for a portfolio's holdings, by ORIGINAL upstream index.
 *
 * Kept separate from the holding projection so a rung-1 failure degrades to rung 2 rather than
 * aborting the read: identity resolution is best-effort, and its absence is a labelled state.
 * A roster that will not load yields an empty map — every row then carries `UNRESOLVED` or falls to
 * rung 2, which is the honest outcome and is visible in `rowsByExchangeSource`.
 */
export function governedSegmentsFor(
  portfolioId: string,
  holdings: readonly G2HoldingView[],
  loadSources: typeof loadRuntimeIdentitySources = loadRuntimeIdentitySources,
  today: () => string = () => new Date().toISOString().slice(0, 10),
): Map<number, 'NSE_EQ' | 'BSE_EQ'> {
  const segments = new Map<number, 'NSE_EQ' | 'BSE_EQ'>();
  let loaded: ReturnType<typeof loadRuntimeIdentitySources>;
  try {
    loaded = loadSources();
  } catch {
    return segments;
  }
  if (!loaded.available) return segments;

  let identities: ReturnType<typeof resolveHoldingIdentities>;
  try {
    identities = resolveHoldingIdentities(portfolioId, holdings, loaded.sources, today());
  } catch {
    return segments;
  }

  for (const identity of identities) {
    if (identity.listingId === null) continue;
    let exchange: string;
    try {
      exchange = listingParts(identity.listingId as never).exchange;
    } catch {
      // A malformed listing id is not a governed resolution. No rung 1 for this row.
      continue;
    }
    const segment = governedSegmentForExchange(exchange);
    if (segment !== null) segments.set(identity.holdingIndex, segment);
  }
  return segments;
}

/**
 * Projects a `G2PortfolioView` onto the route's holding input.
 *
 * Every value is copied from the stored revision; nothing is derived. The two exchange facts are
 * stated separately and unmerged, so the view can apply the ladder itself (it owns the rung order,
 * not this module).
 */
export function toValuationHoldings(
  portfolio: G2PortfolioView,
  segments: ReadonlyMap<number, 'NSE_EQ' | 'BSE_EQ'>,
): readonly ValuationHoldingInput[] {
  return portfolio.holdings.map((holding, index) => ({
    rowId: `g2:${String(index)}`,
    symbol: holding.symbol ?? null,
    companyId: holding.companyId ?? null,
    securityId: holding.securityIdentity?.securityId ?? null,
    quantity: holding.quantity,
    storedCurrentPrice: holding.currentPrice,
    storedMarketValue: holding.marketValue,
    storedWeightPercentage: holding.weightPercentage,
    active: holding.active,
    governedSegment: segments.get(index) ?? null,
    storedRowExchange: holding.exchange ?? null,
    isin: holding.isin ?? holding.securityIdentity?.isin ?? null,
    sourceBroker: holding.sourceBroker ?? null,
    lineageDigest: holding.lineageDigest ?? null,
  }));
}

export interface PortfolioSourceOptions {
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Test seam: the same factory the existing providers accept. */
  readonly viewProvider?: (portfolioId: string) => Promise<G2PortfolioView>;
  readonly listProvider?: () => Promise<readonly SelectablePortfolio[]>;
  readonly loadSources?: typeof loadRuntimeIdentitySources;
  readonly today?: () => string;
}

/**
 * The route dependencies, wired to existing infrastructure.
 *
 * `listPortfolios` uses the SAME `IpcUserPortfolioPort` list call and the SAME server-owned binding
 * precondition as `/api/user-portfolios`. It narrows each summary to the three fields selection needs,
 * so this module cannot become a second summary source.
 */
export function createPortfolioValuationSources(options: PortfolioSourceOptions = {}) {
  const viewProvider = options.viewProvider ?? createPortfolioViewProvider(
    options.env === undefined ? {} : { env: options.env as Record<string, string | undefined> },
  );

  return {
    listPortfolios:
      options.listProvider ??
      (async (): Promise<readonly SelectablePortfolio[]> => {
        const { readBindingPrecondition } = await import('../user-portfolio/ownerContextFromBinding');
        const { IpcUserPortfolioPort } = await import('../user-portfolio/ipcPortAdapter');
        const precondition = readBindingPrecondition(process.env);
        const port = new IpcUserPortfolioPort({
          precondition,
          protocolVersion: 2 as never,
        });
        const summaries = await port.listPortfolios({ scope: {} });
        return summaries.map((summary) => ({
          portfolioId: summary.portfolioId,
          lastUpdated: summary.lastUpdated,
          revision: summary.revision,
        }));
      }),

    readPortfolio: async (portfolioId: string) => {
      const view = await viewProvider(portfolioId);
      const segments = governedSegmentsFor(
        portfolioId,
        view.holdings,
        options.loadSources ?? loadRuntimeIdentitySources,
        options.today ?? (() => new Date().toISOString().slice(0, 10)),
      );
      // G2PortfolioView carries no capture instant; `lastUpdated` is its revision fact. The route
      // records it as `capturedAt` and the view labels it as IPD's stored instant, never "now".
      return {
        revision: view.revision,
        provenanceDigest: view.provenanceDigest,
        capturedAt: view.lastUpdated,
        holdings: toValuationHoldings(view, segments),
      };
    },
  };
}
