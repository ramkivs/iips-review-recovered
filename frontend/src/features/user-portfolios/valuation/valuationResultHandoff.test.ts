/**
 * Take-once handoff tests — the downloads-only retention decision in code.
 *
 * The handoff must hold exactly one payload, survive exactly one navigation, refuse a
 * mismatched portfolio, and be consumed on take. Nothing here touches storage or URLs.
 *
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  publishValuationResult,
  resetValuationResultHandoff,
  takeValuationResult,
} from './valuationResultHandoff';
import { valuationResponseFixture } from './valuationFixtures';

afterEach(() => {
  resetValuationResultHandoff();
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
