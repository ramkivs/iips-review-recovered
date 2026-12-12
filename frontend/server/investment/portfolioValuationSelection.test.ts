/**
 * Portfolio valuation — default selection (`DUV-11`, decided 2026-12-11).
 *
 * The decision was "use the existing portfolio ownership/default-selection mechanism, and do
 * not introduce another selection system". No server-side active-portfolio field exists, so the
 * *existing* mechanism is the owner-scoped summary list the browser already reads. These tests
 * pin the two things that decision makes testable: (a) the ordering rule, including its
 * tie-break, and (b) the refusal to guess when the list cannot be ordered or is empty.
 *
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';

import { resolveRequestedPortfolio, selectDefaultPortfolio, type SelectablePortfolio } from './portfolioValuationSelection';

function summary(portfolioId: string, lastUpdated: string, revision = 1): SelectablePortfolio {
  return { portfolioId, lastUpdated, revision };
}

describe('selectDefaultPortfolio — ordering', () => {
  it('takes the most recently updated portfolio, not the first in the array', () => {
    const result = selectDefaultPortfolio([
      summary('PF-OLD', '2026-10-01T09:00:00.000Z'),
      summary('PF-NEW', '2026-11-22T10:00:00.000Z'),
      summary('PF-MID', '2026-11-01T09:00:00.000Z'),
    ]);
    expect(result).toEqual({
      ok: true,
      portfolioId: 'PF-NEW',
      reason: 'MOST_RECENTLY_UPDATED',
      candidates: 3,
    });
  });

  it('is independent of the array order it is handed', () => {
    const entries = [
      summary('PF-A', '2026-11-01T09:00:00.000Z'),
      summary('PF-B', '2026-11-22T10:00:00.000Z'),
      summary('PF-C', '2026-11-10T09:00:00.000Z'),
    ];
    const forward = selectDefaultPortfolio(entries);
    const reversed = selectDefaultPortfolio([...entries].reverse());
    expect(forward).toEqual(reversed);
    expect(forward.ok && forward.portfolioId).toBe('PF-B');
  });

  it('breaks a same-instant tie by portfolioId, deterministically', () => {
    const same = '2026-11-22T10:00:00.000Z';
    const ascending = selectDefaultPortfolio([summary('PF-B', same), summary('PF-A', same)]);
    const descending = selectDefaultPortfolio([summary('PF-A', same), summary('PF-B', same)]);
    expect(ascending.ok && ascending.portfolioId).toBe('PF-A');
    expect(descending.ok && descending.portfolioId).toBe('PF-A');
  });

  it('reports a single portfolio as ONLY_PORTFOLIO rather than as a ranking', () => {
    const result = selectDefaultPortfolio([summary('PF-1', '2026-11-22T10:00:00.000Z')]);
    expect(result).toEqual({
      ok: true,
      portfolioId: 'PF-1',
      reason: 'ONLY_PORTFOLIO',
      candidates: 1,
    });
  });
});

describe('selectDefaultPortfolio — refusals', () => {
  it('refuses an empty list instead of returning an empty portfolio', () => {
    const result = selectDefaultPortfolio([]);
    expect(result).toEqual({
      ok: false,
      code: 'NO_PORTFOLIOS',
      message: expect.any(String) as unknown as string,
    });
  });

  it('refuses the WHOLE list when one entry cannot be ordered, rather than dropping it', () => {
    // The negative control: if this function silently filtered, it would return PF-GOOD.
    const result = selectDefaultPortfolio([
      summary('PF-GOOD', '2026-11-22T10:00:00.000Z'),
      summary('PF-BAD', 'not-a-timestamp'),
    ]);
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.code).toBe('UNREADABLE_SUMMARY');
  });

  it('refuses an entry with no usable portfolioId', () => {
    for (const bad of ['', '   ']) {
      const result = selectDefaultPortfolio([
        summary('PF-1', '2026-11-22T10:00:00.000Z'),
        summary(bad, '2026-11-23T10:00:00.000Z'),
      ]);
      expect(result.ok, `portfolioId=${JSON.stringify(bad)}`).toBe(false);
    }
  });

  it('refuses a non-array summary rather than iterating it', () => {
    const result = selectDefaultPortfolio(null as unknown as SelectablePortfolio[]);
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.code).toBe('UNREADABLE_SUMMARY');
  });
});

describe('resolveRequestedPortfolio — the caller always wins', () => {
  const summaries = [
    summary('PF-NEW', '2026-11-22T10:00:00.000Z'),
    summary('PF-OLD', '2026-10-01T09:00:00.000Z'),
  ];

  it('honours an explicit id even when it is not the newest', () => {
    const result = resolveRequestedPortfolio({ requestedPortfolioId: 'PF-OLD', summaries });
    expect(result.ok && result.portfolioId).toBe('PF-OLD');
    expect(result.ok && result.candidates).toBe(2);
  });

  it('falls back to the default when nothing was requested', () => {
    const result = resolveRequestedPortfolio({ requestedPortfolioId: null, summaries });
    expect(result.ok && result.portfolioId).toBe('PF-NEW');
  });

  it('refuses an id that is not on this owner binding instead of reading it anyway', () => {
    // Scoping matters: an arbitrary id must not become a read of someone else's portfolio.
    const result = resolveRequestedPortfolio({ requestedPortfolioId: 'PF-ELSEWHERE', summaries });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.message).toContain('PF-ELSEWHERE');
  });

  it('still refuses an empty list when a specific id was requested', () => {
    const result = resolveRequestedPortfolio({ requestedPortfolioId: 'PF-1', summaries: [] });
    expect(result.ok).toBe(false);
  });
});
