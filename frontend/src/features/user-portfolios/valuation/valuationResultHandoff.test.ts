/**
 * Take-once handoff tests — the downloads-only retention decision in code.
 *
 * The handoff must hold exactly one payload, survive exactly one navigation, refuse a
 * mismatched portfolio, and be consumed on take. Nothing here touches storage or URLs.
 *
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  VALUATION_RESULT_PAYLOAD_KEY,
  abandonValuationWindow,
  deliverValuationWindow,
  openValuationWindow,
  publishValuationResult,
  resetValuationResultHandoff,
  takeValuationResult,
} from './valuationResultHandoff';
import { valuationResponseFixture } from './valuationFixtures';

afterEach(() => {
  resetValuationResultHandoff();
  vi.restoreAllMocks();
  Object.defineProperty(window, 'opener', { configurable: true, value: null });
});

describe('valuation result handoff (downloads-only, take-once)', () => {
  it('returns the published payload exactly once for the matching portfolio', () => {
    const response = valuationResponseFixture();
    publishValuationResult({ portfolioId: 'PF-1', portfolioName: 'Fictional Fund', response });

    const first = takeValuationResult('PF-1');
    expect(first?.portfolioName).toBe('Fictional Fund');
    expect(first?.response).toBe(response);

    // Second take finds nothing: back/forward or a remount can never replay the result.
    expect(takeValuationResult('PF-1')).toBeNull();
  });

  it('refuses a payload published for a different portfolio and keeps it for its own route', () => {
    const response = valuationResponseFixture();
    publishValuationResult({ portfolioId: 'PF-OTHER', portfolioName: null, response });

    // A changed portfolio route must not see another portfolio's result…
    expect(takeValuationResult('PF-1')).toBeNull();
    // …and the payload is still intact for the route it belongs to.
    expect(takeValuationResult('PF-OTHER')?.response).toBe(response);
  });

  it('a newer publish replaces any older held result (only the newest can open)', () => {
    const first = valuationResponseFixture();
    const second = valuationResponseFixture();
    publishValuationResult({ portfolioId: 'PF-1', portfolioName: 'old', response: first });
    publishValuationResult({ portfolioId: 'PF-1', portfolioName: 'new', response: second });

    const taken = takeValuationResult('PF-1');
    expect(taken?.portfolioName).toBe('new');
    expect(taken?.response).toBe(second);
    expect(takeValuationResult('PF-1')).toBeNull();
  });

  it('takes nothing when nothing was ever published (reload / direct visit)', () => {
    expect(takeValuationResult('PF-1')).toBeNull();
  });
});

describe('valuation result handoff — new-window placeholder', () => {
  const route = '/user-portfolios/PF-1/valuation';

  function fakeChild(): Window & { close: ReturnType<typeof vi.fn> } {
    return { closed: false, location: { href: '' }, close: vi.fn() } as unknown as Window & {
      close: ReturnType<typeof vi.fn>;
    };
  }

  it('opens the placeholder synchronously at press time and delivers it to the result route', () => {
    const child = fakeChild();
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(child);
    openValuationWindow();
    expect(openSpy).toHaveBeenCalledWith('about:blank', '_blank');
    // Absolute URL: the placeholder is about:blank and cannot resolve a relative route.
    expect(deliverValuationWindow(route)).toBe(true);
    expect(child.location.href).toBe(new URL(route, window.location.href).href);
    // The pending window is consumed — nothing left to deliver.
    expect(deliverValuationWindow(route)).toBe(false);
  });

  it('closes the placeholder when the valuation fails — no blank window is left behind', () => {
    const child = fakeChild();
    vi.spyOn(window, 'open').mockReturnValue(child);
    openValuationWindow();
    abandonValuationWindow();
    expect(child.close).toHaveBeenCalledTimes(1);
    expect(deliverValuationWindow(route)).toBe(false);
  });

  it('treats a blocked window.open as unavailable so the caller falls back in-window', () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    openValuationWindow();
    expect(deliverValuationWindow(route)).toBe(false);
    expect(deliverValuationWindow(route)).toBe(false);
  });

  it('carries the payload to the new window through window.opener and clears it there', () => {
    const response = valuationResponseFixture();
    const opener = {} as Window;
    Object.defineProperty(window, 'opener', { configurable: true, value: opener });
    (opener as unknown as Record<string, unknown>)[VALUATION_RESULT_PAYLOAD_KEY] = {
      portfolioId: 'PF-1',
      portfolioName: 'A',
      response,
    };
    const taken = takeValuationResult('PF-1');
    expect(taken?.response).toBe(response);
    // Consumed from the producing page — a second visit finds nothing.
    expect((opener as unknown as Record<string, unknown>)[VALUATION_RESULT_PAYLOAD_KEY]).toBeUndefined();
    expect(takeValuationResult('PF-1')).toBeNull();
  });

  it('refuses an opener payload for a different portfolio and leaves it for its own route', () => {
    const response = valuationResponseFixture();
    const opener = {} as Window;
    Object.defineProperty(window, 'opener', { configurable: true, value: opener });
    (opener as unknown as Record<string, unknown>)[VALUATION_RESULT_PAYLOAD_KEY] = {
      portfolioId: 'PF-1',
      portfolioName: null,
      response,
    };
    expect(takeValuationResult('PF-2')).toBeNull();
    expect((opener as unknown as Record<string, unknown>)[VALUATION_RESULT_PAYLOAD_KEY]).toBeDefined();
    expect(takeValuationResult('PF-1')?.response).toBe(response);
  });
});
