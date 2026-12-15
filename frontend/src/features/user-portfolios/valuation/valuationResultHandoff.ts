/**
 * Downloads-only handoff: the one successful valuation response waiting to be shown on
 * the dedicated valuation page.
 *
 * WHY THIS IS A MODULE VARIABLE AND NOT STORAGE
 *
 *   The owner chose downloads-only retention: no in-app valuation history. The response
 *   must survive exactly one navigation (detail → valuation page) and nothing else —
 *   a reload, a direct visit, or a later forward/back must find NO held result and must
 *   say so, never re-run the valuation. `localStorage`/`sessionStorage`/URL state would
 *   outlive the navigation (history state survives reload), so they are deliberately not
 *   used. A module variable dies with the page, which is exactly the retention decision.
 *
 * BINDING
 *
 *   The payload is keyed by the portfolio it was captured for. The valuation page takes
 *   the payload only when the route's `:portfolioId` matches, so a changed portfolio can
 *   never present an older portfolio's result as its own. The response's own capture /
 *   selection identity was already validated by the panel before publication; the page
 *   re-checks it against the route and withholds anything inconsistent.
 *
 * TAKE-ONCE SEMANTICS
 *
 *   `takeValuationResult` consumes the payload. A second visit to the valuation page
 *   (back/forward, remount) finds nothing and renders the unavailable state. Publish
 *   overwrites any held payload, so only the newest explicit result can ever open.
 */
import type { ValuationResponse } from '../../../api/portfolioValuation';

export interface ValuationResultPayload {
  /** Route identity this payload may be shown for; a mismatch refuses consumption. */
  readonly portfolioId: string;
  /** Display name from the detail read already on screen — never re-fetched here. */
  readonly portfolioName: string | null;
  readonly response: ValuationResponse;
}

let held: ValuationResultPayload | null = null;

/** Called exactly once per successful, identity-matched valuation response. */
export function publishValuationResult(payload: ValuationResultPayload): void {
  held = payload;
}

/**
 * Returns the held payload for `portfolioId` and clears it, or `null`.
 *
 * A payload for a DIFFERENT portfolio is left untouched (it is still valid for its own
 * route) and `null` is returned, so the wrong page never shows it.
 */
export function takeValuationResult(portfolioId: string): ValuationResultPayload | null {
  if (held === null || held.portfolioId !== portfolioId) return null;
  const payload = held;
  held = null;
  return payload;
}

/** Test isolation only — production code never clears the handoff explicitly. */
export function resetValuationResultHandoff(): void {
  held = null;
}
