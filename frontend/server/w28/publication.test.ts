import { describe, expect, it } from 'vitest';
import { measureCoverage } from './coverageMeasurement';
import { buildPublicBlockerSummary, buildPublicCoverageSummary } from './publication';
import type { G2HoldingView, G2PortfolioView } from '../user-portfolio/userPortfolioContract';

const rawIsin = 'INE123A45678';
const rawSecurityId = `ISIN:${rawIsin}:EQ`;
const ownerToken = 'OWNER_TOKEN_SYNTHETIC_9f0d';
const privatePortfolioId = 'portfolio-sensitive-204';
const privateDigest = 'd'.repeat(64);
const summaryLeak = 'SUMMARY_SECRET_NESTED_aa71';

function makeHolding(): G2HoldingView {
  return {
    symbol: 'SYNTHETIC_SYMBOL_SECRET',
    companyId: 'COMPANY_SECRET_17',
    isin: rawIsin,
    exchange: 'NSE',
    quantity: 7,
    averageBuyPrice: 10,
    currentPrice: 11,
    marketValue: 77,
    weightPercentage: 100,
    active: true,
    sourceBroker: 'BROKER_SECRET',
    lineageDigest: privateDigest,
    identityStatus: 'RESOLVED',
    resolutionDisposition: 'CANONICAL_P04',
    securityIdentity: { securityId: rawSecurityId, isin: rawIsin, series: 'EQ', isinAuthority: 'NON_AUTHORITATIVE' },
  };
}

function makePortfolio(holding: G2HoldingView): G2PortfolioView {
  return {
    portfolioId: privatePortfolioId,
    portfolioName: 'PRIVATE_PORTFOLIO_NAME',
    revision: 81,
    holdings: [holding],
    totalMarketValue: 77,
    totalHoldingsCount: 1,
    weightSumPercentage: 100,
    lastUpdated: '2026-12-01T00:00:00.000Z',
    provenanceDigest: privateDigest,
    isSaved: true,
    contributions: [],
  };
}

function forbiddenStrings(): string[] {
  return [rawIsin, rawSecurityId, ownerToken, privatePortfolioId, privateDigest, 'SYNTHETIC_SYMBOL_SECRET', 'COMPANY_SECRET_17', 'PRIVATE_PORTFOLIO_NAME', 'BROKER_SECRET'];
}

describe('W-28 public publication allowlist', () => {
  it('serializes a successful measurement without raw identifiers, owner fields, or digests', () => {
    const holding = makeHolding();
    const portfolio = makePortfolio(holding);
    const measured = measureCoverage([holding], new Map([[portfolio.portfolioId, portfolio]]), {
      manifestCommit: ownerToken,
      pipelineCommit: ownerToken,
      manifestSha256: ownerToken,
      qualifiedRegistry: new Set([`COMPANY_SECRET_17|NSE_EQ|${rawSecurityId}`]),
      registryVersion: ownerToken,
    });
    const doc = buildPublicCoverageSummary({
      generatedAt: '2026-12-11T00:00:00.000Z',
      registry: {
        manifestCommit: ownerToken,
        pipelineCommit: ownerToken,
        manifestSha256: ownerToken,
        qualifiedRegistry: new Set([`COMPANY_SECRET_17|NSE_EQ|${rawSecurityId}`]),
        registryVersion: ownerToken,
        manifestCommittedAt: '2026-11-15T15:24:03Z',
      },
      installedIpdPackageCommit: ownerToken,
      captureOutcome: 'CONSISTENT_CAPTURE',
      captureAttempts: 1,
      listedPortfolioCount: 1,
      totalHoldings: 1,
      activeHoldings: 1,
      inactiveHoldings: 0,
      summary: {
        ...measured.summary,
        unresolvedReasons: { ...measured.summary.unresolvedReasons, [summaryLeak]: 1 },
        injectedFutureField: summaryLeak,
      } as typeof measured.summary,
      gaps: {
        topGapReason: summaryLeak,
        gaps: [{ reason: summaryLeak, count: 1, percentage: 100, description: summaryLeak }],
        injectedFutureField: summaryLeak,
      } as typeof measured.gaps,
      results: measured.results,
    });
    const serialized = JSON.stringify(doc);
    for (const secret of [...forbiddenStrings(), summaryLeak]) expect(serialized).not.toContain(secret);
    expect(serialized).toContain('rawIdentifiersPublished\":false');
    expect(serialized).toContain('EXACT_QUALIFIED_MATCH');
    expect((doc.registrySnapshot as { manifestAgeDaysAtMeasurement: number }).manifestAgeDaysAtMeasurement).toBe(25);
  });

  it('serializes blocker outputs without capture messages, paths, IDs, or tokens', () => {
    const doc = buildPublicBlockerSummary({
      generatedAt: '2026-12-11T00:00:00.000Z',
      registry: {
        manifestCommit: ownerToken,
        pipelineCommit: ownerToken,
        manifestSha256: ownerToken,
        qualifiedRegistry: new Set(),
        registryVersion: ownerToken,
      },
      installedIpdPackageCommit: ownerToken,
      outcome: ownerToken,
      exitCode: 2,
      attemptCount: 0,
      configurationProblemCount: 1,
    });
    const serialized = JSON.stringify(doc);
    for (const secret of forbiddenStrings()) expect(serialized).not.toContain(secret);
    expect(serialized).not.toContain('/tmp/');
    expect(serialized).not.toContain('\\\\Users\\\\');
    expect(serialized).toContain('captureMessagesPublished\":false');
  });
});
