/**
 * Downloads-only handoff: the one successful valuation response waiting to be shown on
 * the dedicated valuation page — which opens in a NEW WINDOW (owner requirement: the
 * "Value this portfolio" press must not navigate the detail page away).
 *
 * WHY THE PAYLOAD LIVES ON THE PRODUCING WINDOW (AND NOT STORAGE)
 *
 *   The owner chose downloads-only retention: no in-app valuation history. The response
 *   must survive exactly one handoff (detail page → result window) and nothing else —
 *   a reload, a direct visit, or a later forward/back must find NO held result and must
 *   say so, never re-run the valuation. `localStorage`/`sessionStorage`/URL state would
 *   outlive the navigation (history state survives reload), so they are deliberately not
 *   used. A property on the producing window dies with that page, which is exactly the
 *   retention decision — and it is reachable from the result window through
 *   `window.opener` (same origin) without any storage at all.
 *
 * NEW-WINDOW FLOW
 *
 *   1. The button press opens a placeholder window synchronously inside the click
 *      (browsers block `window.open()` raised after the async valuation read).
 *   2. On success the producing page publishes the payload on itself, then points the
 *      placeholder at the result route.
 *   3. The result window takes the payload through `window.opener` and clears it there.
 *   4. On failure the placeholder is closed; if the placeholder is gone or blocked,
 *      the caller falls back to in-window navigation so the result stays reachable.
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
 *   `takeValuationResult` consumes the payload. A second visit to the result window
 *   (back/forward, remount, reload) finds nothing and renders the unavailable state.
 *   Publish overwrites any held payload, so only the newest explicit result can ever
 *   open.
 */
import type { ValuationResponse } from '../../../api/portfolioValuation';

export interface ValuationResultPayload {
  /** Route identity this payload may be shown for; a mismatch refuses consumption. */
  readonly portfolioId: string;
  /** Display name from the detail read already on screen — never re-fetched here. */
  readonly portfolioName: string | null;
  readonly response: ValuationResponse;
}

/**
 * Window property carrying the payload on the producing page. Part of the cross-window
 * contract (the result window reads it via `window.opener`); exported for tests.
 */
export const VALUATION_RESULT_PAYLOAD_KEY = '__iipsValuationResultPayload';

type PayloadBag = Record<string, ValuationResultPayload | undefined>;

function readPayload(w: Window): ValuationResultPayload | null {
  try {
    return (w as unknown as PayloadBag)[VALUATION_RESULT_PAYLOAD_KEY] ?? null;
  } catch {
    // A cross-origin or destroyed opener exposes nothing — same as nothing held.
    return null;
  }
}

function writePayload(w: Window, payload: ValuationResultPayload): void {
  (w as unknown as PayloadBag)[VALUATION_RESULT_PAYLOAD_KEY] = payload;
}

function clearPayload(w: Window): void {
  try {
    delete (w as unknown as PayloadBag)[VALUATION_RESULT_PAYLOAD_KEY];
  } catch {
    // Nothing to clear if the window refuses the delete; retention still dies with it.
  }
}

/** Placeholder result window opened at press time; navigated only on success. */
let pendingWindow: Window | null = null;

/**
 * Opens the placeholder result window synchronously inside the button's click (user
 * activation). Browsers block `window.open()` called after the async valuation read, so
 * the window must exist before the request starts; a failed valuation closes it again.
 */
export function openValuationWindow(): void {
  abandonValuationWindow();
  try {
    const opened = window.open('about:blank', '_blank') as Window | null | undefined;
    pendingWindow = opened ?? null;
  } catch {
    pendingWindow = null;
  }
}

/**
 * Success: point the placeholder at the result route. Returns `false` when there is no
 * usable placeholder (blocked, closed by the user) so the caller can fall back to
 * in-window navigation — the result must stay reachable either way.
 */
export function deliverValuationWindow(url: string): boolean {
  const target = pendingWindow;
  pendingWindow = null;
  if (target === null) return false;
  try {
    if (target.closed) return false;
    // Absolute: the placeholder is about:blank, which has no base for relative URLs.
    target.location.href = new URL(url, window.location.href).href;
    return true;
  } catch {
    return false;
  }
}

/** Failure or unmount: close the placeholder so no blank window is left behind. */
export function abandonValuationWindow(): void {
  const target = pendingWindow;
  pendingWindow = null;
  try {
    if (target !== null && !target.closed) target.close();
  } catch {
    // A window the browser already discarded needs no closing.
  }
}

/** Called exactly once per successful, identity-matched valuation response. */
export function publishValuationResult(payload: ValuationResultPayload): void {
  writePayload(window, payload);
}

/**
 * Returns the held payload for `portfolioId` and clears it, or `null`.
 *
 * The result window holds nothing of its own: it pulls the payload from the producing
 * page through `window.opener` and clears it there. A payload for a DIFFERENT
 * portfolio is left untouched (it is still valid for its own route) and `null` is
 * returned, so the wrong page never shows it.
 */
export function takeValuationResult(portfolioId: string): ValuationResultPayload | null {
  const own = readPayload(window);
  if (own !== null) {
    if (own.portfolioId !== portfolioId) return null;
    clearPayload(window);
    return own;
  }
  let opener: Window | null = null;
  try {
    opener = window.opener;
  } catch {
    opener = null;
  }
  if (opener !== null) {
    const carried = readPayload(opener);
    if (carried !== null && carried.portfolioId === portfolioId) {
      clearPayload(opener);
      return carried;
    }
  }
  return null;
}

/** Test isolation only — production code never clears the handoff explicitly. */
export function resetValuationResultHandoff(): void {
  clearPayload(window);
  abandonValuationWindow();
}
