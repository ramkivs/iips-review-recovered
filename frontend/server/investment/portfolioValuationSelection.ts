/**
 * Portfolio valuation — default portfolio selection (`DUV-11`, decided 2026-12-11).
 *
 * THE DECISION, AND WHAT IT ACTUALLY MEANS IN THIS CODEBASE
 *
 *   "Use the existing application portfolio ownership/default-selection mechanism. Resolve
 *    the active portfolio through the established owner context rather than introducing
 *    another portfolio-selection system."
 *
 * Verified before writing this module:
 *
 *   - The owner context EXISTS: `ownerContextFromBinding` / `isOwnerContextEstablished`
 *     establish WHOSE portfolios may be read. That is the mechanism this module uses.
 *   - The owner context does NOT name a portfolio. There is no server-side "active portfolio"
 *     field anywhere in this repository, and no stored default preference.
 *   - The application has always selected a portfolio in the BROWSER, from
 *     `GET /api/user-portfolios` (`BrokerImportCommit.tsx:92`, `PersonalPortfolio.tsx`).
 *   - `G2PortfolioSummary.lastUpdated` exists and is orderable.
 *
 * So "the existing mechanism" resolves the owner-scoped list and takes its most recently
 * updated entry. That is NOT a new selection system: it introduces no store, no preference
 * file and no second source of truth. It is the same list the browser already reads, ordered.
 *
 * WHY A PURE FUNCTION
 *
 *   The ordering rule is the only decision worth testing, and it does not need IPC to test.
 *   Keeping it pure means the route's IPC precondition and the selection rule are verifiably
 *   separate concerns.
 *
 * WHY IT RETURNS NULL RATHER THAN THROWING
 *
 *   "No portfolio" is a normal, disclosable state for a single local user who has not created
 *   one yet. It is not an error, and it must not be rendered as an empty portfolio (which would
 *   be a fabricated zero). The caller decides how to present it; this function only refuses to
 *   guess.
 */

/** The only fields selection needs. Kept narrow so a caller cannot smuggle in derivation. */
export interface SelectablePortfolio {
  readonly portfolioId: string;
  readonly lastUpdated: string;
  readonly revision: number;
}

export type DefaultPortfolioSelection =
  | {
      readonly ok: true;
      readonly portfolioId: string;
      /** Why this one, so the screen can say it and an operator can check it. */
      readonly reason: 'MOST_RECENTLY_UPDATED' | 'ONLY_PORTFOLIO';
      readonly candidates: number;
    }
  | {
      readonly ok: false;
      readonly code: 'NO_PORTFOLIOS' | 'UNREADABLE_SUMMARY';
      readonly message: string;
    };

/**
 * Chooses the default portfolio from the owner-scoped summaries.
 *
 * Ordering: `lastUpdated` descending, then `portfolioId` ascending as a deterministic
 * tie-break. The tie-break matters — without it, two portfolios updated in the same millisecond
 * would make the default depend on array order, which is not a contract.
 */
export function selectDefaultPortfolio(
  summaries: readonly SelectablePortfolio[],
): DefaultPortfolioSelection {
  if (!Array.isArray(summaries)) {
    return {
      ok: false,
      code: 'UNREADABLE_SUMMARY',
      message: 'the portfolio list was not an array; refusing to guess a default',
    };
  }

  // A summary that cannot be ordered is not silently dropped: a list of three with one
  // unorderable entry is not the same as a list of two, and picking the "best of the
  // remainder" would hide a malformed read.
  for (const summary of summaries) {
    if (
      summary === null ||
      typeof summary !== 'object' ||
      typeof summary.portfolioId !== 'string' ||
      summary.portfolioId.trim() === '' ||
      typeof summary.lastUpdated !== 'string' ||
      Number.isNaN(Date.parse(summary.lastUpdated))
    ) {
      return {
        ok: false,
        code: 'UNREADABLE_SUMMARY',
        message: 'a portfolio summary has no usable portfolioId or lastUpdated; refusing to guess a default',
      };
    }
  }

  if (summaries.length === 0) {
    return {
      ok: false,
      code: 'NO_PORTFOLIOS',
      message: 'no portfolio exists on this owner binding',
    };
  }

  if (summaries.length === 1) {
    return {
      ok: true,
      portfolioId: summaries[0]!.portfolioId,
      reason: 'ONLY_PORTFOLIO',
      candidates: 1,
    };
  }

  const ordered = [...summaries].sort((left, right) => {
    const byTime = Date.parse(right.lastUpdated) - Date.parse(left.lastUpdated);
    if (byTime !== 0) return byTime;
    // Deterministic tie-break: never depend on the array order the transport happened to use.
    return left.portfolioId < right.portfolioId ? -1 : left.portfolioId > right.portfolioId ? 1 : 0;
  });

  return {
    ok: true,
    portfolioId: ordered[0]!.portfolioId,
    reason: 'MOST_RECENTLY_UPDATED',
    candidates: summaries.length,
  };
}

/** A caller-supplied id always wins: the screen's own selector is never overridden. */
export function resolveRequestedPortfolio(params: {
  readonly requestedPortfolioId: string | null;
  readonly summaries: readonly SelectablePortfolio[];
}): DefaultPortfolioSelection {
  if (params.requestedPortfolioId !== null) {
    const exists = params.summaries.some((summary) => summary.portfolioId === params.requestedPortfolioId);
    if (!exists) {
      return {
        ok: false,
        code: 'UNREADABLE_SUMMARY',
        message: `portfolio ${params.requestedPortfolioId} was requested but is not on this owner binding`,
      };
    }
    return {
      ok: true,
      portfolioId: params.requestedPortfolioId,
      reason: 'ONLY_PORTFOLIO',
      candidates: params.summaries.length,
    };
  }
  return selectDefaultPortfolio(params.summaries);
}
