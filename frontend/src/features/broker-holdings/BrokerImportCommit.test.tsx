/**
 * BrokerImportCommit — the explicit commit surface's honest behaviour.
 *
 * These tests assert what the operator is told, not what the code contains:
 *   - nothing is committed until the operator acts, and a single click sends exactly one POST;
 *   - the destination and expected revision come from IPD's read surface, never from the receipt;
 *   - a persisted revision and count are reported only as IPD's own nested outcome describes them,
 *     and a duplicate no-op is never presented as a new save;
 *   - an unknown outcome locks further automatic submission and says so;
 *   - confirmation by retrieval is asserted only after an independent read, and the copy states
 *     plainly when the read does not confirm every submitted symbol.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { BrokerImportRequest } from 'iips-production-market-data/portfolio-ui';
import { BrokerImportCommit } from './BrokerImportCommit';
import { validateStage4Request } from '../../../server/broker-import/brokerImportStage4';
import type { PreparedBrokerImport } from '../../api/brokerImportStage4';
import type { PreparedFullSnapshotImport } from '../../api/brokerFullSnapshotImport';

const DIGEST = '1'.repeat(64);
const LINEAGE = '2'.repeat(64);

const prepared: PreparedBrokerImport = {
  holdings: [{
    symbol: 'INFY', isin: 'INE009A01021', exchange: 'NSE', quantity: 5, averageBuyPrice: 1500,
    currentPrice: 1600, marketValue: 8000, weightPercentage: 100, active: true,
    sourceBroker: 'DHAN', lineageDigest: LINEAGE,
  }],
  contentDigest: DIGEST,
  fileName: 'synthetic-infy.csv',
  sourceBroker: 'DHAN',
  importedAt: '2026-11-08T09:15:00.000Z',
  mode: 'MERGE',
};

const committed = {
  ok: true, disposition: 'SAVED_NEW_BATCH', revision: 1, noOp: false, storeEffect: 'REVISION_COMMITTED',
  holdingsPersisted: 1, totalMarketValue: 8000, contributions: 1, message: 'The import was committed as a new batch.',
};

const duplicate = {
  ok: true, disposition: 'ALREADY_IMPORTED_NO_OP', revision: 1, noOp: true, storeEffect: 'NONE',
  holdingsPersisted: 1, totalMarketValue: 8000, contributions: 0, message: 'already imported',
};

const snapshotHolding = {
  ...prepared.holdings[0]!, dpQty: 4, availableQty: null, profitLoss: -5, pnlPercentage: -1,
};
const fullSnapshotPrepared: PreparedFullSnapshotImport = {
  ...prepared,
  holdings: [snapshotHolding],
  fullSnapshot: true,
  clientIdentityPreview: { evaluated: 2, resolved: 1, unresolved: 1, ambiguous: 0 },
};

const partialAcceptanceSummary = {
  importId: 'i'.repeat(64),
  totalRows: 2,
  resolvedCount: 1,
  unresolvedCount: 1,
  resolvedMarketValue: 8000,
  refusedHoldings: [{
    symbol: 'UNKNOWNCO', quantity: 3, averageBuyPrice: 10, currentPrice: 11, marketValue: 33,
    sourceBroker: 'DHAN', lineageDigest: '3'.repeat(64), reason: 'NO_AUTHORITATIVE_IDENTIFIER_MATCH',
  }],
  duplicateSymbols: [] as { symbol: string; occurrences: number }[],
  summaryDigest: 'f'.repeat(64),
};

const partialAcceptanceRequired = { outcome: 'PARTIAL_ACCEPTANCE_REQUIRED', storeEffect: 'NONE', summary: partialAcceptanceSummary };

const PORTFOLIO_SUMMARY: Record<string, unknown> = {
  portfolioId: 'E2E_SYNTHETIC', portfolioName: 'E2E_SYNTHETIC', revision: 1, totalMarketValue: 8000,
  totalHoldingsCount: 1, weightSumPercentage: 100, lastUpdated: '2026-11-08T09:15:00.000Z',
  provenanceDigest: DIGEST, isSaved: false,
};

const W13_VALUATION = {
  schema: 'iips.w13.position-valuation/v1',
  requestAccounting: {
    positionsConsidered: 1, activePositionsConsidered: 1, uniqueResolvedIdentitiesConsidered: 1,
    duplicateActivePositions: 0, requestsSubmittedToW29Boundary: 1, ipdQuoteRequestAttempts: 1,
    rateLimitedResponses: 0, notAttemptedAfterRateLimit: 0, otherUnavailableOutcomes: 0,
    quoteObservationsReturned: 1, w13EligibleUniqueObservations: 1, valuedPositions: 1,
    unvaluedActivePositions: 0, transportConfigured: true, transportFailureCode: null,
    vendorRequestCount: 'UNKNOWN', rateLimitDisclosure: null,
  },
  capture: { portfolioId: 'E2E_SYNTHETIC', revision: 1, provenanceDigest: DIGEST, capturedAt: '2026-11-08T09:15:00.000Z' },
  evaluatedAt: '2026-11-08T09:16:00.000Z',
  positions: [{ rowId: 'opaque-row', securityId: 'ISIN:INE009A01021:EQ', status: 'VALUED', quantity: 5,
    observedMarketValue: 8100, currency: 'INR', storedCurrentPrice: 1600, storedMarketValue: 8000,
    observation: { ltp: 1620, quoteCurrency: 'INR', asOf: '2026-11-08T09:15:00.000Z', receivedAt: '2026-11-08T09:15:01.000Z', evaluatedAt: '2026-11-08T09:15:02.000Z', freshnessVerdict: 'GOOD', sourceClassification: 'SYNTHETIC_FIXTURE', providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED' } }],
  totals: { positions: 1, active: 1, inactive: 0, valued: 1, unvaluedActive: 0, identityUnresolved: 0,
    observedMarketValueTotal: 8100, perCurrency: [{ currency: 'INR', valuedPositions: 1, observedMarketValue: 8100 }],
    mixedCurrencies: false, storedActiveMarketValue: 8000, observedCoverageOfStored: 1.0125, observedTotalIsPartial: false },
};

const PORTFOLIO_READ: Record<string, unknown> = {
  portfolioId: 'E2E_SYNTHETIC', portfolioName: 'E2E_SYNTHETIC', revision: 1,
  holdings: [{
    symbol: 'INFY', companyId: 'EQ_INFY_IN', isin: 'INE009A01021', exchange: 'NSE',
    securityIdentity: { securityId: 'ISIN:INE009A01021:EQ', isin: 'INE009A01021', series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE' },
    quantity: 5, averageBuyPrice: 1500, currentPrice: 1600, marketValue: 8000, weightPercentage: 100, active: true,
    sourceBroker: 'DHAN', lineageDigest: LINEAGE, identityStatus: 'RESOLVED', resolutionDisposition: 'CANONICAL_P04',
  }],
  totalMarketValue: 8000, totalHoldingsCount: 1, weightSumPercentage: 100,
  lastUpdated: '2026-11-08T09:15:00.000Z', provenanceDigest: DIGEST, isSaved: false, contributions: [],
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

interface WireList {
  readonly portfolios: readonly Record<string, unknown>[];
}
interface WireRead {
  readonly portfolio: Record<string, unknown>;
  readonly holdingSourceIndices: readonly number[];
  readonly rejectedHoldings: number;
  readonly rejectedContributions: number;
}

interface Harness {
  readonly commits: readonly string[];
  setStatus(status: number, body: unknown): void;
  setRead(body: WireRead, status?: number): void;
  setList(body: WireList, status?: number): void;
  setValuation(body: unknown): void;
}

/** Routes the three read/write surfaces the component legitimately uses. */
function harness(options: { status?: number; body?: unknown; list?: unknown } = {}): Harness {
  const state = {
    status: options.status ?? 200,
    body: (options.body ?? committed) as unknown,
    list: (options.list ?? { portfolios: [PORTFOLIO_SUMMARY] }) as {} | WireList,
    listStatus: 200,
    read: { portfolio: PORTFOLIO_READ, holdingSourceIndices: [0], rejectedHoldings: 0, rejectedContributions: 0 } as WireRead,
    readStatus: 200,
    valuation: W13_VALUATION as unknown,
  };
  const commits: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const path = String(url);
    if (path.endsWith('/valuation')) return json(200, { valuation: state.valuation });
    if (path.includes('/api/user-portfolios?') || path === '/api/user-portfolios') {
      return json(state.listStatus, state.list);
    }
    if (path.startsWith('/api/user-portfolios/')) return json(state.readStatus, state.read);
    commits.push(String(init?.body ?? ''));
    return json(state.status, state.body);
  }));
  return {
    commits,
    setStatus(status, body) { state.status = status; state.body = body; },
    setRead(body, status = 200) { state.read = body; state.readStatus = status; },
    setList(body, status = 200) { state.list = body; state.listStatus = status; },
    setValuation(body) { state.valuation = body; },
  };
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('BrokerImportCommit — qualification and destination', () => {
  it('blocks commitment and says why when the import is not qualified', async () => {
    harness();
    render(<BrokerImportCommit prepared={null} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByRole('status');
    expect(screen.getByRole('status')).toHaveTextContent('not qualified for commitment');
    expect(screen.getByTestId('commit-holdings')).toBeDisabled();
    expect(screen.queryByTestId('qualified-count')).not.toBeInTheDocument();
  });

  it('reports the real destination list and the expected revision it will send', async () => {
    harness();
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    expect(screen.getByTestId('qualified-count')).toHaveTextContent('Qualified holdings: 1');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    expect(screen.getByTestId('commit-destination')).toHaveTextContent('E2E_SYNTHETIC');
    expect(screen.getByText(/expected revision 1/)).toBeInTheDocument();
  });

  it('refuses to offer a destination when the owner-scoped read is unavailable', async () => {
    harness({ list: { portfolios: ['not-an-object'] } });
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Destination and revision unavailable');
    expect(screen.getByTestId('commit-holdings')).toBeDisabled();
  });
});

describe('BrokerImportCommit — one click, one POST, honest receipt', () => {
  it('commits once with the full prepared body and reports IPD’s own revision and count', async () => {
    const h = harness();
    const onSuccess = vi.fn();
    render(<BrokerImportCommit prepared={prepared} onSuccess={onSuccess} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('commit-receipt');
    expect(h.commits).toHaveLength(1);
    const sent = JSON.parse(h.commits[0]!) as BrokerImportRequest;
    expect(sent).toMatchObject({ fileName: 'synthetic-infy.csv', contentDigest: DIGEST, sourceBroker: 'DHAN', expectedRevision: 1, mode: 'MERGE' });
    expect(JSON.stringify(sent)).not.toMatch(/ownerUserId|tenantId|companyId|identityStatus/);
    expect(screen.getByTestId('commit-receipt')).toHaveTextContent('Portfolio commit succeeded. Saved holdings: 1');
    expect(screen.getByTestId('commit-receipt')).toHaveTextContent('persisted revision 1');
    expect(screen.getByTestId('commit-receipt')).toHaveTextContent('SAVED_NEW_BATCH');
    expect(screen.getByTestId('commit-receipt')).toHaveTextContent('store effect REVISION_COMMITTED');
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('requests W-13 valuation only after exact independent readback and binds it to that revision', async () => {
    harness();
    const fetchMock = vi.mocked(fetch);
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/valuation'))).toBe(false);
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('commit-readback');
    expect(screen.getByTestId('commit-readback')).toHaveTextContent('revision 1 with 1 stored holdings');
    expect(screen.getByTestId('commit-readback')).toHaveTextContent('Independent readback confirms the newly committed revision, submitted ISINs, venues and quantities.');
    expect(await screen.findByTestId('w30-sourced-valuation')).toBeInTheDocument();
    expect(screen.getByTestId('w30-revision-binding')).toHaveTextContent('revision 1');
    expect(screen.getByTestId('w30-position-opaque-row')).toHaveTextContent('SYNTHETIC_FIXTURE');
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/valuation'))).toBe(true);
  });

  it('ignores an out-of-order older independent readback and its valuation', async () => {
    harness();
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('w30-sourced-valuation');

    let releaseOldRead!: (response: Response) => void;
    let readCount = 0;
    let valuationCount = 0;
    const newerDigest = '9'.repeat(64);
    const newerRead = { portfolio: { ...PORTFOLIO_READ, provenanceDigest: newerDigest }, holdingSourceIndices: [0], rejectedHoldings: 0, rejectedContributions: 0 };
    const newerValuation = { ...W13_VALUATION, capture: { ...W13_VALUATION.capture, provenanceDigest: newerDigest } };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/valuation')) {
        valuationCount += 1;
        return json(200, { valuation: newerValuation });
      }
      readCount += 1;
      if (readCount === 1) return new Promise<Response>((resolve) => { releaseOldRead = resolve; });
      return json(200, newerRead);
    }));

    const retrieveButton = screen.getByRole('button', { name: 'Retrieve committed portfolio' });
    fireEvent.click(retrieveButton);
    fireEvent.click(retrieveButton);
    await waitFor(() => expect(screen.getByTestId('w30-revision-binding')).toHaveTextContent(newerDigest));
    releaseOldRead(json(200, { portfolio: PORTFOLIO_READ, holdingSourceIndices: [0], rejectedHoldings: 0, rejectedContributions: 0 }));
    await waitFor(() => expect(readCount).toBe(2));
    expect(screen.getByTestId('w30-revision-binding')).toHaveTextContent(newerDigest);
    expect(valuationCount).toBe(1);
  });

  it('withholds valuation when readback has a venue drift even if symbol, ISIN and quantity match', async () => {
    const h = harness();
    const drifted = JSON.parse(JSON.stringify({ portfolio: PORTFOLIO_READ, holdingSourceIndices: [0], rejectedHoldings: 0, rejectedContributions: 0 })) as WireRead;
    (drifted.portfolio.holdings as Array<Record<string, unknown>>)[0]!.exchange = 'BSE';
    h.setRead(drifted);
    const fetchMock = vi.mocked(fetch);
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('commit-readback');
    expect(screen.getByTestId('commit-readback')).toHaveTextContent('exact identity, venue or revision confirmation is incomplete');
    expect(screen.queryByTestId('w30-sourced-valuation')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/valuation'))).toBe(false);
  });

  it('withholds a valuation containing an extra position even when it includes the saved holding', async () => {
    const h = harness();
    const extraPosition = { ...W13_VALUATION.positions[0]!, rowId: 'unexpected-row', securityId: 'ISIN:IN00000000001:EQ', quantity: 3, observedMarketValue: 900 };
    h.setValuation({
      ...W13_VALUATION,
      positions: [...W13_VALUATION.positions, extraPosition],
      totals: { ...W13_VALUATION.totals, positions: 2, active: 2, valued: 2, observedMarketValueTotal: 9000 },
    });
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    expect(await screen.findByTestId('commit-valuation-unavailable')).toHaveTextContent('does not match the independently retrieved portfolio revision and identities');
    expect(screen.queryByTestId('w30-sourced-valuation')).not.toBeInTheDocument();
    expect(screen.queryByText('9000')).not.toBeInTheDocument();
  });

  it('withholds valuation when readback is newer than the committed receipt revision', async () => {
    const h = harness();
    const newer = JSON.parse(JSON.stringify({ portfolio: PORTFOLIO_READ, holdingSourceIndices: [0], rejectedHoldings: 0, rejectedContributions: 0 })) as WireRead;
    (newer.portfolio as Record<string, unknown>).revision = 2;
    h.setRead(newer);
    const fetchMock = vi.mocked(fetch);
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('commit-readback');
    expect(screen.getByTestId('commit-readback')).toHaveTextContent('exact identity, venue or revision confirmation is incomplete');
    expect(screen.queryByTestId('w30-sourced-valuation')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/valuation'))).toBe(false);
  });

  it('withholds a W-13 response whose provenance digest drifted from the exact readback', async () => {
    const h = harness();
    h.setValuation({ ...W13_VALUATION, capture: { ...W13_VALUATION.capture, provenanceDigest: '9'.repeat(64) } });
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    expect(await screen.findByTestId('commit-valuation-unavailable')).toHaveTextContent('does not match the independently retrieved portfolio revision');
    expect(screen.queryByTestId('w30-sourced-valuation')).not.toBeInTheDocument();
  });

  it('does not claim confirmation when the read does not contain every submitted symbol', async () => {
    const h = harness();
    h.setRead({
      portfolio: { ...PORTFOLIO_READ, holdings: [], totalMarketValue: 0, totalHoldingsCount: 0, weightSumPercentage: 0 },
      holdingSourceIndices: [], rejectedHoldings: 0, rejectedContributions: 0,
    });
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('commit-readback');
    expect(screen.getByTestId('commit-readback')).toHaveTextContent('does not contain every submitted symbol');
    // The receipt stays, but it is not corroborated by retrieval.
    expect(screen.getByTestId('commit-receipt')).toBeInTheDocument();
  });

  it('presents a duplicate as a no-op and never as a new save', async () => {
    harness({ body: duplicate });
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('commit-receipt');
    expect(screen.getByTestId('commit-receipt')).toHaveTextContent('duplicate submission was a no-op');
    expect(screen.getByTestId('commit-receipt')).toHaveTextContent('store effect NONE');
    expect(screen.queryByText(/Saved holdings/)).not.toBeInTheDocument();
  });

  it('never sends a second request automatically when the acknowledgement is lost', async () => {
    const h = harness({ status: 503, body: { outcome: 'OUTCOME_UNKNOWN', retried: false } });
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    const alert = await screen.findByTestId('commit-refusal');
    expect(alert).toHaveTextContent('Commit outcome unknown');
    expect(alert).toHaveTextContent('Do not resubmit automatically');
    await waitFor(() => expect(h.commits).toHaveLength(1));
    // The ambiguous outcome locks another automatic commit for this snapshot.
    expect(screen.getByTestId('commit-holdings')).toBeDisabled();
    expect(screen.queryByTestId('commit-receipt')).not.toBeInTheDocument();
  });

  it('reports an authorization refusal with zero store effect and no retry', async () => {
    const h = harness({ status: 503, body: { outcome: 'WRITE_NOT_AUTHORIZED', storeEffect: 'NONE' } });
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    const alert = await screen.findByTestId('commit-refusal');
    expect(alert).toHaveTextContent('IPD did not authorize the local personal-use write');
    expect(alert).toHaveTextContent('No holdings were persisted by this request');
    expect(h.commits).toHaveLength(1);
    expect(screen.queryByTestId('commit-receipt')).not.toBeInTheDocument();
    // A refusal is not ambiguous, so the destination remains selectable for a reviewed retry.
    expect(screen.getByTestId('commit-holdings')).toBeEnabled();
  });

  it('clears a prior receipt before a new attempt so it cannot describe a later refusal', async () => {
    const h = harness();
    render(<BrokerImportCommit prepared={prepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('commit-receipt');
    h.setStatus(422, { outcome: 'REFUSED_STORE_GUARD', storeEffect: 'NONE' });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('commit-refusal');
    expect(screen.queryByTestId('commit-receipt')).not.toBeInTheDocument();
    expect(screen.queryByTestId('commit-readback')).not.toBeInTheDocument();
    expect(h.commits).toHaveLength(2);
  });
});

describe('BrokerImportCommit — PR #177/#178 full daily snapshot opt-in', () => {
  it('disables the full-snapshot toggle when no full-snapshot preparation is available', async () => {
    harness();
    render(<BrokerImportCommit prepared={prepared} fullSnapshotPrepared={null} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    expect(screen.getByTestId('full-snapshot-toggle')).toBeDisabled();
    expect(screen.getByTestId('full-snapshot-toggle')).not.toBeChecked();
  });

  it('switching to full-snapshot mode uses its holdings and shows the local, non-authoritative identity estimate', async () => {
    const h = harness();
    render(<BrokerImportCommit prepared={prepared} fullSnapshotPrepared={fullSnapshotPrepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.click(screen.getByTestId('full-snapshot-toggle'));
    expect(screen.getByTestId('client-identity-preview')).toHaveTextContent('1 of 2 rows resolved locally');
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('commit-receipt');
    const sent = JSON.parse(h.commits[0]!) as Record<string, unknown>;
    expect(sent).not.toHaveProperty('clientIdentityPreview');
    expect(sent).toMatchObject({
      fullSnapshot: true, expectedRevision: 1, mode: 'MERGE', fileName: prepared.fileName,
      contentDigest: prepared.contentDigest, sourceBroker: prepared.sourceBroker, importedAt: prepared.importedAt,
      holdings: [snapshotHolding],
    });
    // Cross the real browser serialization/server-validation boundary, rather
    // than accepting a canned fetch response alone. No IPC or live data.
    expect(validateStage4Request('E2E_SYNTHETIC', sent)).not.toBeNull();
    expect(validateStage4Request('E2E_SYNTHETIC', { ...sent, clientIdentityPreview: fullSnapshotPrepared.clientIdentityPreview })).toBeNull();
    expect(validateStage4Request('E2E_SYNTHETIC', { ...sent, unexpectedField: true })).toBeNull();
    expect(validateStage4Request('E2E_SYNTHETIC', { ...sent, canonicalOwnerId: 'synthetic' })).toBeNull();
  });

  it('on PARTIAL_ACCEPTANCE_REQUIRED, writes nothing and shows the exact resolved/unresolved summary', async () => {
    const h = harness({ status: 428, body: partialAcceptanceRequired });
    render(<BrokerImportCommit prepared={prepared} fullSnapshotPrepared={fullSnapshotPrepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.click(screen.getByTestId('full-snapshot-toggle'));
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    const panel = await screen.findByTestId('partial-acceptance-panel');
    expect(panel).toHaveTextContent('1');
    expect(panel).toHaveTextContent('UNKNOWNCO');
    expect(panel).toHaveTextContent('NO_AUTHORITATIVE_IDENTIFIER_MATCH');
    expect(screen.queryByTestId('commit-receipt')).not.toBeInTheDocument();
    expect(h.commits).toHaveLength(1);
    // Nothing is committed yet; the explicit commit button is disabled while approval is pending.
    expect(screen.getByTestId('commit-holdings')).toBeDisabled();
  });

  it('approving resubmits with partialAcceptance bound to IPD’s exact summaryDigest, never a recomputed one', async () => {
    const h = harness({ status: 428, body: partialAcceptanceRequired });
    render(<BrokerImportCommit prepared={prepared} fullSnapshotPrepared={fullSnapshotPrepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.click(screen.getByTestId('full-snapshot-toggle'));
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('partial-acceptance-panel');
    h.setStatus(200, {
      ...committed,
      revision: 2, snapshotState: 'PARTIALLY_ACCEPTED', unresolvedCount: 1,
      reconciliation: { observed: 1, exitedZeroQuantity: 0, carriedForwardAbsent: 0, unresolved: 1, stale: false, complete: false, totalMarketValue: 8000, absent: [] },
    });
    fireEvent.click(screen.getByTestId('approve-partial-acceptance'));
    await screen.findByTestId('commit-receipt');
    expect(h.commits).toHaveLength(2);
    const resubmitted = JSON.parse(h.commits[1]!) as { partialAcceptance?: Record<string, unknown> };
    expect(resubmitted).not.toHaveProperty('clientIdentityPreview');
    expect(resubmitted.partialAcceptance).toMatchObject({ approved: true, summaryDigest: partialAcceptanceSummary.summaryDigest, approvedBy: 'local-operator' });
    expect(validateStage4Request('E2E_SYNTHETIC', resubmitted)).not.toBeNull();
    expect(screen.getByTestId('commit-snapshot-state')).toHaveTextContent('PARTIALLY_ACCEPTED');
    expect(screen.getByTestId('commit-snapshot-state')).toHaveTextContent('1 row(s) remain unresolved');
    expect(screen.getByTestId('commit-reconciliation')).toHaveTextContent('1 observed');
  });

  it('declining the partial-acceptance panel writes nothing and clears the pending summary', async () => {
    const h = harness({ status: 428, body: partialAcceptanceRequired });
    render(<BrokerImportCommit prepared={prepared} fullSnapshotPrepared={fullSnapshotPrepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.click(screen.getByTestId('full-snapshot-toggle'));
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('partial-acceptance-panel');
    fireEvent.click(screen.getByTestId('decline-partial-acceptance'));
    expect(screen.queryByTestId('partial-acceptance-panel')).not.toBeInTheDocument();
    expect(h.commits).toHaveLength(1);
    expect(screen.queryByTestId('commit-receipt')).not.toBeInTheDocument();
  });

  it('blocks approval when duplicate symbol rows are present', async () => {
    const withDuplicates = {
      outcome: 'PARTIAL_ACCEPTANCE_REQUIRED', storeEffect: 'NONE',
      summary: { ...partialAcceptanceSummary, duplicateSymbols: [{ symbol: 'INFY', occurrences: 2 }] },
    };
    harness({ status: 428, body: withDuplicates });
    render(<BrokerImportCommit prepared={prepared} fullSnapshotPrepared={fullSnapshotPrepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.click(screen.getByTestId('full-snapshot-toggle'));
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    const panel = await screen.findByTestId('partial-acceptance-panel');
    expect(panel.parentElement).toHaveTextContent('Duplicate symbol rows block this snapshot');
    expect(screen.getByTestId('approve-partial-acceptance')).toBeDisabled();
  });

  it('switching the mode toggle clears a stale refusal or pending approval from the other mode', async () => {
    const h = harness({ status: 428, body: partialAcceptanceRequired });
    render(<BrokerImportCommit prepared={prepared} fullSnapshotPrepared={fullSnapshotPrepared} onSuccess={() => {}} onBusyChange={() => {}} />);
    await screen.findByText('E2E_SYNTHETIC (revision 1)');
    fireEvent.click(screen.getByTestId('full-snapshot-toggle'));
    fireEvent.change(screen.getByLabelText('Destination portfolio'), { target: { value: 'E2E_SYNTHETIC' } });
    fireEvent.click(screen.getByTestId('commit-holdings'));
    await screen.findByTestId('partial-acceptance-panel');
    h.setStatus(200, committed);
    fireEvent.click(screen.getByTestId('full-snapshot-toggle'));
    expect(screen.queryByTestId('partial-acceptance-panel')).not.toBeInTheDocument();
  });
});
