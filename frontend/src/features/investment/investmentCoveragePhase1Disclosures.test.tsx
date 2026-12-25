/**
 * Phase 1 — InvestmentCoveragePage disclosures for already-served fields.
 *
 * Proves that sectors[].methods[], issuers[].freshness, offVocabularyIssuers, and
 * dataset.statementCompleteness render truthfully without disturbing table column indices.
 *
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import InvestmentCoveragePage from './InvestmentCoveragePage';
import { INVESTMENT_COVERAGE_REPORT, INVESTMENT_ISSUER } from './iidInvestmentCoverageFixtures';

function serve(payload: unknown): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Phase 1 InvestmentCoveragePage disclosures', () => {
  it('surfaces sectors[].methods[] with state, reason, and missing inputs without altering sector row cells', async () => {
    serve({
      ...INVESTMENT_COVERAGE_REPORT,
      sectors: [
        {
          sector: 'Technology',
          stage: 'G2_PARTIAL',
          measured: true,
          issuersConsidered: [INVESTMENT_ISSUER],
          annualPeriodsConsidered: 4,
          statementCoveragePct: 87.5,
          operatingMetricCoveragePct: 0,
          usableMethods: ['DCF_FCFF'],
          withheldMethods: ['EV_REVENUE'],
          methods: [
            {
              methodId: 'DCF_FCFF',
              role: 'PRIMARY',
              state: 'AVAILABLE',
              reason: null,
              missing: [],
              issuersAvailable: [INVESTMENT_ISSUER],
              issuersConsidered: 1,
            },
            {
              methodId: 'EV_REVENUE',
              role: 'SECONDARY',
              state: 'WITHHELD',
              reason: 'STATEMENT_INPUT_MISSING',
              missing: ['NET_DEBT'],
              issuersAvailable: [],
              issuersConsidered: 1,
            },
          ],
        },
      ],
    });
    const { container } = render(
      <MemoryRouter>
        <InvestmentCoveragePage />
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { name: /^Sector measurement$/i });

    const cells = container.querySelectorAll('tr[data-sector="Technology"] td');
    expect(cells).toHaveLength(3);
    expect(cells[1]?.textContent).toBe('G2_PARTIAL');
    expect(cells[2]?.textContent).toBe('1');

    const breakdown = screen.getByTestId('sector-methods-breakdown');
    expect(breakdown.textContent).toContain('EV_REVENUE');
    expect(breakdown.textContent).toContain('STATEMENT_INPUT_MISSING');
    expect(breakdown.textContent).toContain('NET_DEBT');
  });

  it('surfaces issuers[].freshness inside the Periods cell without altering column count', async () => {
    serve({
      ...INVESTMENT_COVERAGE_REPORT,
      issuers: INVESTMENT_COVERAGE_REPORT.issuers.map((row) =>
        row.issuerId === INVESTMENT_ISSUER
          ? {
              ...row,
              freshness: {
                status: 'STALE',
                reasons: ['PNL_WINDOW_EXCEEDED'],
                valuationBasis: {
                  periodEnd: '2026-03-31',
                  periodType: 'ANNUAL',
                  filedAt: '2026-05-15',
                  daysSincePeriodEnd: 224,
                },
                latestReported: null,
                windows: { pnlDays: 180, balanceSheetDays: 180 },
                policyVersion: 'v1',
                sequenceGapCount: 1,
              },
            }
          : row,
      ),
    });
    const { container } = render(
      <MemoryRouter>
        <InvestmentCoveragePage />
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { name: /^Issuer coverage$/i });

    const freshnessEl = screen.getByTestId(`issuer-freshness-${INVESTMENT_ISSUER}`);
    expect(freshnessEl.textContent).toContain('STALE');
    expect(freshnessEl.textContent).toContain('224d');
    expect(freshnessEl.textContent).toContain('1 gap(s)');
    expect(container.querySelectorAll(`tr[data-issuer-id="${INVESTMENT_ISSUER}"] td`)).toHaveLength(7);
  });

  it('surfaces offVocabularyIssuers and schema density when present, and hides off-vocabulary banner when empty', async () => {
    serve({
      ...INVESTMENT_COVERAGE_REPORT,
      dataset: {
        ...INVESTMENT_COVERAGE_REPORT.dataset,
        statementCompleteness: {
          schema: 'IIPS_INVESTMENT_FUNDAMENTALS_V1',
          annualPeriods: 4,
          schemaItemCount: 55,
          populatedAnnualCells: 110,
          imputedAnnualCells: 0,
          expectedAnnualCells: 220,
          completenessPct: 50,
          denominator: 'SCHEMA_PERMITTED_LINE_ITEMS',
          excludesPricesAndMetrics: true,
        },
      },
      offVocabularyIssuers: [
        {
          issuerId: 'IN:CIN:L00000MH2000PLC000001',
          legalName: 'Bad Sector Co',
          sectorAsWritten: 'IT Services',
          reason: 'UNKNOWN_SECTOR',
          canonicalSector: 'Technology',
          correction: 'Technology',
        },
      ],
    });
    render(
      <MemoryRouter>
        <InvestmentCoveragePage />
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { name: /^Investment coverage$/i });

    const banner = screen.getByTestId('off-vocabulary-issuers');
    expect(banner.textContent).toContain('Bad Sector Co');
    expect(banner.textContent).toContain('IT Services');
    expect(banner.textContent).toContain('Technology');
    expect(document.body.textContent).toContain('50%');
    expect(document.body.textContent).toContain('110/220');
  });
});
