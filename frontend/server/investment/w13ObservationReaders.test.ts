/**
 * W13 — captured W06 observation reader regressions.
 *
 * Every response below is a synthetic local fixture. These tests qualify envelope parsing,
 * canonical identity/portfolio association, quote/freshness pairing, and fail-closed missing or
 * malformed evidence handling; they do not assert live Infosys or vendor observations.
 *
 * @vitest-environment node
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import type { DhanQuoteView } from '../market-data/dhanMarketDataRoutes';
import type { IpdFreshnessStatus } from '../market-data/dhanMarketDataTransport';
import type { RevisionCoverageReaders } from '../market-data/dhanRevisionCoverage';
import { measurePositionValuation, type PositionValuationInput } from './positionValuation';
import { createW13ObservationReaders } from './w13ObservationReaders';

const CAPTURE = {
  portfolioId: 'DHAN_PORTFOLIO',
  revision: 12,
  provenanceDigest: 'sha256:w13-synthetic-capture',
  capturedAt: '2026-11-23T08:00:00.000Z',
} as const;

const COMPANY_ID = 'COMP-1';
const EXCHANGE_SEGMENT = 'NSE_EQ' as const;
const SECURITY_ID = 'ISIN:INE009A01021:EQ';
const OTHER_SECURITY_ID = 'ISIN:INE415A01038:EQ';
const OBSERVED_AT = '2026-11-23T09:30:00.000Z';
const ROW_ID = 'holding:DHAN_PORTFOLIO:0031';

interface Fixture {
  readonly root: string;
  readonly outputDir: string;
  readonly observationsDir: string;
}

const fixtures: string[] = [];

afterEach(() => {
  for (const root of fixtures.splice(0)) rmSync(root, { recursive: true, force: true });
});

function makeFixture(options: { readonly summary?: unknown; readonly includeSummary?: boolean } = {}): Fixture {
  const root = mkdtempSync(join(tmpdir(), 'w13-observation-reader-'));
  fixtures.push(root);
  const outputDir = join(root, 'output');
  const observationsDir = join(outputDir, 'observations');
  mkdirSync(observationsDir, { recursive: true });
  const includeSummary = options.includeSummary ?? true;
  if (includeSummary) {
    writeJson(join(outputDir, 'w06-observation-summary.json'), options.summary ?? summaryDoc());
  }
  return { root, outputDir, observationsDir };
}

function summaryRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    rowId: ROW_ID,
    companyId: COMPANY_ID,
    exchangeSegment: EXCHANGE_SEGMENT,
    storedSecurityId: SECURITY_ID,
    category: 'COVERAGE_GOOD',
    ...overrides,
  };
}

function summaryDoc(options: {
  readonly portfolioId?: string;
  readonly rows?: readonly Record<string, unknown>[];
} = {}): Record<string, unknown> {
  return {
    portfolioId: options.portfolioId ?? CAPTURE.portfolioId,
    rows: options.rows ?? [summaryRow()],
    totalDataCalls: 2,
  };
}

function rowDirectory(fixture: Fixture, rowId = ROW_ID): string {
  const safeRowId = rowId.replace(/[^A-Za-z0-9._-]/g, '_');
  const directory = join(fixture.observationsDir, safeRowId);
  mkdirSync(directory, { recursive: true });
  return directory;
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function quoteView(overrides: Partial<DhanQuoteView> = {}): DhanQuoteView {
  return {
    freshness: 'SNAPSHOT',
    qualityState: 'GOOD',
    asOf: OBSERVED_AT,
    receivedAt: '2026-11-23T09:30:01.000Z',
    evaluatedAt: '2026-11-23T09:30:02.000Z',
    quote: {
      companyId: COMPANY_ID,
      symbol: 'SYN',
      exchange: 'NSE',
      currency: 'INR',
      ltp: 250.5,
      open: 249,
      high: 251,
      low: 248,
      previousClose: 249.5,
      volume: 1000,
      change: 1,
      pctChange: 0.4,
      bid: 250,
      ask: 251,
    },
    securityId: SECURITY_ID,
    provenance: { sourceClassification: 'SYNTHETIC', dataVersion: 'synthetic/v1', lineageHash: 'synthetic-lineage', vendorTier: 'TEST' },
    providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
    freshnessStatus: null,
    freshnessStatusFailure: null,
    ...overrides,
  };
}

function freshnessStatus(overrides: Partial<IpdFreshnessStatus> = {}): IpdFreshnessStatus {
  return {
    domain: 'D01_QUOTES',
    cacheState: 'CURRENT',
    asOf: OBSERVED_AT,
    timestampEvidence: 'PROVIDER',
    receivedAt: '2026-11-23T09:30:01.000Z',
    evaluatedAt: '2026-11-23T09:30:03.000Z',
    observationEvaluatedAt: '2026-11-23T09:30:02.000Z',
    thresholdSeconds: 300,
    ageSeconds: 5,
    verdict: 'GOOD',
    staleConcessionActive: false,
    suppressExecution: false,
    eligibleForUse: true,
    lastRefresh: { outcome: 'SUCCESS', lastFailure: null },
    ...overrides,
  };
}

function writePair(
  fixture: Fixture,
  quoteBody: unknown = { data: quoteView() },
  freshnessBody: unknown = { data: freshnessStatus() },
): string {
  const directory = rowDirectory(fixture);
  writeJson(join(directory, 'quote-response.json'), quoteBody);
  writeJson(join(directory, 'freshness-response.json'), freshnessBody);
  return directory;
}

function readers(fixture: Fixture, portfolioId = CAPTURE.portfolioId): RevisionCoverageReaders {
  return createW13ObservationReaders({ observationsDir: fixture.observationsDir, portfolioId });
}

function position(overrides: Partial<PositionValuationInput> = {}): PositionValuationInput {
  return {
    rowId: '12:SYN',
    companyId: COMPANY_ID,
    exchangeSegment: EXCHANGE_SEGMENT,
    securityId: SECURITY_ID,
    quantity: 10,
    storedCurrentPrice: 240,
    storedMarketValue: 2400,
    storedWeightPercentage: 100,
    active: true,
    ...overrides,
  };
}

const SCOPE = { companyId: COMPANY_ID, securityId: SECURITY_ID, exchangeSegment: EXCHANGE_SEGMENT } as const;
const QUERY = { domain: 'D01_QUOTES' as const, ...SCOPE };

describe('W13 W06 observations — successful envelope and exact capture pairing', () => {
  it('unwraps successful {data: ...} quote and freshness views and values from the same captured row', async () => {
    const fixture = makeFixture();
    writePair(fixture, { data: quoteView() }, { data: freshnessStatus() });

    const outcome = await measurePositionValuation(CAPTURE, [position()], readers(fixture));
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.report.positions[0]?.status).toBe('VALUED');
    expect(outcome.report.positions[0]?.observedMarketValue).toBe(2505);
    if (outcome.report.positions[0]?.status === 'VALUED') {
      expect(outcome.report.positions[0].observation.securityId).toBe(SECURITY_ID);
      expect(outcome.report.positions[0].observation.freshnessVerdict).toBe('GOOD');
    }
  });

  it('accepts legacy top-level response identities and quote `requested` / freshness `query` identities', async () => {
    const fixture = makeFixture({ includeSummary: false });
    const legacyQuoteView = { ...quoteView(), securityId: undefined };
    const quoteBody = {
      requested: { companyId: COMPANY_ID, exchangeSegment: EXCHANGE_SEGMENT, securityId: SECURITY_ID },
      ...legacyQuoteView,
    };
    const freshnessBody = {
      query: { domain: 'D01_QUOTES', companyId: COMPANY_ID, exchangeSegment: EXCHANGE_SEGMENT, securityId: SECURITY_ID },
      ...freshnessStatus(),
    };
    writePair(fixture, quoteBody, freshnessBody);

    const result = await readers(fixture).readQuote(SCOPE);
    const freshness = await readers(fixture).readFreshness(QUERY);
    expect(result.ok).toBe(true);
    expect(freshness.ok).toBe(true);
  });

  it('accepts established top-level quote and freshness identity fields without wrappers', async () => {
    const fixture = makeFixture({ includeSummary: false });
    const quoteBody = { ...quoteView(), companyId: COMPANY_ID, exchangeSegment: EXCHANGE_SEGMENT };
    const freshnessBody = {
      ...freshnessStatus(),
      companyId: COMPANY_ID,
      exchangeSegment: EXCHANGE_SEGMENT,
      securityId: SECURITY_ID,
    };
    writePair(fixture, quoteBody, freshnessBody);

    const result = await readers(fixture).readQuote(SCOPE);
    const freshness = await readers(fixture).readFreshness(QUERY);
    expect(result.ok).toBe(true);
    expect(freshness.ok).toBe(true);
  });

  it('matches enveloped responses with top-level/requested quote identity and top-level/query freshness identity', async () => {
    const requestedFixture = makeFixture({ includeSummary: false });
    writePair(
      requestedFixture,
      {
        requested: { companyId: COMPANY_ID, exchangeSegment: EXCHANGE_SEGMENT, securityId: SECURITY_ID },
        data: quoteView({ securityId: null }),
      },
      {
        query: { domain: 'D01_QUOTES', companyId: COMPANY_ID, exchangeSegment: EXCHANGE_SEGMENT, securityId: SECURITY_ID },
        data: freshnessStatus(),
      },
    );
    expect(await readers(requestedFixture).readQuote(SCOPE)).toMatchObject({ ok: true });
    expect(await readers(requestedFixture).readFreshness(QUERY)).toMatchObject({ ok: true });

    const topLevelFixture = makeFixture({ includeSummary: false });
    writePair(
      topLevelFixture,
      {
        companyId: COMPANY_ID,
        exchangeSegment: EXCHANGE_SEGMENT,
        securityId: SECURITY_ID,
        data: quoteView({ securityId: null }),
      },
      {
        domain: 'D01_QUOTES',
        companyId: COMPANY_ID,
        exchangeSegment: EXCHANGE_SEGMENT,
        securityId: SECURITY_ID,
        data: freshnessStatus(),
      },
    );
    expect(await readers(topLevelFixture).readQuote(SCOPE)).toMatchObject({ ok: true });
    expect(await readers(topLevelFixture).readFreshness(QUERY)).toMatchObject({ ok: true });
  });

  it('does not pair summary-less responses by securityId without the full canonical identity', async () => {
    const fixture = makeFixture({ includeSummary: false });
    writePair(
      fixture,
      { securityId: SECURITY_ID, data: quoteView({ securityId: SECURITY_ID, quote: null }) },
      { query: { domain: 'D01_QUOTES', securityId: SECURITY_ID }, data: freshnessStatus() },
    );
    expect(await readers(fixture).readQuote(SCOPE)).toMatchObject({ ok: false, code: 'CAPTURED_IDENTITY_MISSING' });
    expect(await readers(fixture).readFreshness(QUERY)).toMatchObject({ ok: false, code: 'CAPTURED_IDENTITY_MISSING' });
  });

  it('refuses a freshness response from another identity or provider observation', async () => {
    const fixture = makeFixture();
    writePair(
      fixture,
      { data: quoteView() },
      {
        query: { domain: 'D01_QUOTES', companyId: COMPANY_ID, exchangeSegment: EXCHANGE_SEGMENT, securityId: OTHER_SECURITY_ID },
        data: freshnessStatus(),
      },
    );
    const mismatch = await readers(fixture).readFreshness(QUERY);
    expect(mismatch).toMatchObject({ ok: false, code: 'FRESHNESS_IDENTITY_MISMATCH' });

    const domainFixture = makeFixture();
    writePair(domainFixture, { data: quoteView() }, {
      query: { domain: 'D02_OHLCV', companyId: COMPANY_ID, exchangeSegment: EXCHANGE_SEGMENT, securityId: SECURITY_ID },
      data: freshnessStatus(),
    });
    expect(await readers(domainFixture).readFreshness(QUERY)).toMatchObject({ ok: false, code: 'FRESHNESS_DOMAIN_MISMATCH' });

    const timestampFixture = makeFixture();
    writePair(timestampFixture, { data: quoteView() }, { data: freshnessStatus({ asOf: '2026-11-23T09:31:00.000Z' }) });
    const timestampMismatch = await readers(timestampFixture).readFreshness(QUERY);
    expect(timestampMismatch).toMatchObject({ ok: false, code: 'FRESHNESS_OBSERVATION_MISMATCH' });
  });
});

describe('W13 W06 observations — fail-closed identity checks', () => {
  it('rejects a W06 summary row with the same ISIN but another company or exchange segment', async () => {
    const fixture = makeFixture({
      summary: summaryDoc({ rows: [summaryRow({ companyId: 'OTHER-COMPANY', exchangeSegment: 'BSE_EQ' })] }),
    });
    const quote = await readers(fixture).readQuote(SCOPE);
    const freshness = await readers(fixture).readFreshness(QUERY);
    expect(quote).toMatchObject({ ok: false, code: 'CAPTURED_IDENTITY_MISMATCH', identityFailure: true });
    expect(freshness).toMatchObject({ ok: false, code: 'CAPTURED_IDENTITY_MISMATCH' });
  });

  it('never combines quote and freshness files from different W06 row directories', async () => {
    const fixture = makeFixture({
      summary: summaryDoc({
        rows: [
          summaryRow(),
          summaryRow({ rowId: 'holding:DHAN_PORTFOLIO:other', storedSecurityId: OTHER_SECURITY_ID }),
        ],
      }),
    });
    const capturedRowDir = rowDirectory(fixture);
    const otherRowDir = rowDirectory(fixture, 'holding:DHAN_PORTFOLIO:other');
    writeJson(join(capturedRowDir, 'quote-response.json'), { data: quoteView() });
    writeJson(join(otherRowDir, 'freshness-response.json'), {
      query: { domain: 'D01_QUOTES', companyId: COMPANY_ID, exchangeSegment: EXCHANGE_SEGMENT, securityId: SECURITY_ID },
      data: freshnessStatus(),
    });

    expect(await readers(fixture).readQuote(SCOPE)).toMatchObject({ ok: true });
    expect(await readers(fixture).readFreshness(QUERY)).toMatchObject({ ok: false, code: 'MISSING_FRESHNESS_FILE' });
  });

  it('rejects a summary for a different captured portfolio', async () => {
    const fixture = makeFixture({ summary: summaryDoc({ portfolioId: 'ANOTHER_PORTFOLIO' }) });
    const quote = await readers(fixture).readQuote(SCOPE);
    expect(quote).toMatchObject({ ok: false, code: 'CAPTURE_PORTFOLIO_MISMATCH', identityFailure: true });
  });

  it('rejects an enveloped quote whose returned securityId contradicts the captured identity', async () => {
    const fixture = makeFixture();
    writePair(fixture, { data: quoteView({ securityId: OTHER_SECURITY_ID }) }, { data: freshnessStatus() });
    const quote = await readers(fixture).readQuote(SCOPE);
    expect(quote).toMatchObject({ ok: false, code: 'QUOTE_IDENTITY_MISMATCH', identityFailure: true });
  });
});

describe('W13 W06 observations — response diagnostics and missing inputs', () => {
  it('reports malformed JSON and unreadable response paths without throwing', async () => {
    const malformedFixture = makeFixture();
    const malformedDirectory = rowDirectory(malformedFixture);
    writeFileSync(join(malformedDirectory, 'quote-response.json'), '{broken JSON', 'utf8');
    writeJson(join(malformedDirectory, 'freshness-response.json'), { data: { domain: 'D01_QUOTES', verdict: 'GOOD' } });

    const malformedQuote = await readers(malformedFixture).readQuote(SCOPE);
    const malformedFreshness = await readers(malformedFixture).readFreshness(QUERY);
    expect(malformedQuote).toMatchObject({ ok: false, code: 'MALFORMED_QUOTE_RESPONSE' });
    expect(malformedFreshness).toMatchObject({ ok: false, code: 'MALFORMED_FRESHNESS_RESPONSE' });

    const unreadableFixture = makeFixture();
    const unreadableDirectory = rowDirectory(unreadableFixture);
    mkdirSync(join(unreadableDirectory, 'quote-response.json')); // a directory where the file must be
    writeJson(join(unreadableDirectory, 'freshness-response.json'), { data: freshnessStatus() });
    const unreadableQuote = await readers(unreadableFixture).readQuote(SCOPE);
    expect(unreadableQuote).toMatchObject({ ok: false, code: 'UNREADABLE_QUOTE_FILE' });
  });

  it('distinguishes missing response files from a directory that contains no matching observations', async () => {
    const pairedSummaryFixture = makeFixture();
    rowDirectory(pairedSummaryFixture); // existing row directory, but neither response file exists
    const quoteMissing = await readers(pairedSummaryFixture).readQuote(SCOPE);
    const freshnessMissing = await readers(pairedSummaryFixture).readFreshness(QUERY);
    expect(quoteMissing).toMatchObject({ ok: false, code: 'MISSING_QUOTE_FILE' });
    expect(freshnessMissing).toMatchObject({ ok: false, code: 'MISSING_FRESHNESS_FILE' });

    const emptyDirectoryFixture = makeFixture({ includeSummary: false });
    const emptyReaders = readers(emptyDirectoryFixture);
    expect(await emptyReaders.readQuote(SCOPE)).toMatchObject({ ok: false, code: 'NO_CAPTURED_QUOTE' });
    expect(await emptyReaders.readFreshness(QUERY)).toMatchObject({ ok: false, code: 'NO_CAPTURED_FRESHNESS' });

    const missingDirectoryReaders = createW13ObservationReaders({
      observationsDir: join(emptyDirectoryFixture.root, 'does-not-exist'),
      portfolioId: CAPTURE.portfolioId,
    });
    expect(await missingDirectoryReaders.readQuote(SCOPE)).toMatchObject({ ok: false, code: 'OBSERVATIONS_DIR_MISSING' });
  });

  it('reports missing quote and freshness data distinctly and preserves their diagnostics in W13', async () => {
    const quoteFixture = makeFixture();
    const quoteWithoutValue = { ...quoteView() } as Record<string, unknown>;
    delete quoteWithoutValue.quote;
    writePair(quoteFixture, { data: quoteWithoutValue }, { data: freshnessStatus() });
    const quoteOutcome = await measurePositionValuation(CAPTURE, [position()], readers(quoteFixture));
    expect(quoteOutcome.ok).toBe(true);
    if (!quoteOutcome.ok) return;
    expect(quoteOutcome.report.positions[0]).toMatchObject({
      status: 'OBSERVATION_MISSING',
      readError: { code: 'MISSING_QUOTE_DATA' },
      observedMarketValue: null,
    });

    const nullQuoteFixture = makeFixture();
    writePair(nullQuoteFixture, { data: quoteView({ quote: null }) }, { data: freshnessStatus() });
    const nullQuote = await readers(nullQuoteFixture).readQuote(SCOPE);
    expect(nullQuote).toMatchObject({ ok: false, code: 'MISSING_QUOTE_DATA' });

    const freshnessFixture = makeFixture();
    writePair(freshnessFixture, { data: quoteView() }, { data: null });
    const freshnessOutcome = await measurePositionValuation(CAPTURE, [position()], readers(freshnessFixture));
    expect(freshnessOutcome.ok).toBe(true);
    if (!freshnessOutcome.ok) return;
    expect(freshnessOutcome.report.positions[0]).toMatchObject({
      status: 'NOT_VALUED_STATUS_UNREADABLE',
      readError: { code: 'MISSING_FRESHNESS_DATA' },
      observedMarketValue: null,
    });
  });
});
