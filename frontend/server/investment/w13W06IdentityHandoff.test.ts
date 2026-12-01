/** @vitest-environment node */
import { describe, expect, it } from 'vitest';

import {
  DHAN_REVISION_COVERAGE_SCHEMA,
  measureDhanRevisionCoverage,
  type CapturedRevisionRef,
  type RevisionCoverageReaders,
} from '../market-data/dhanRevisionCoverage';
import { measurePositionValuation } from './positionValuation';
import { projectW06IdentityToW13Capture } from './w13W06IdentityHandoff';

const CAPTURE: CapturedRevisionRef = {
  portfolioId: 'DHAN_PORTFOLIO',
  revision: 4,
  provenanceDigest: '5c53e6ba269c1709d5598c8d5a448cd459b575317071a03f7905cbcde4b13e5b',
  capturedAt: '2026-11-26T04:43:41.135Z',
};

const INFY_SECURITY_ID = 'ISIN:INE009A01021:EQ';
const INFY_CAPTURED_HOLDING: Record<string, unknown> = {
  symbol: 'INFY',
  companyId: 'EQ_INFY_IN',
  quantity: 10,
  active: true,
  identityStatus: 'RESOLVED',
  resolutionDisposition: 'CANONICAL_P04',
  isin: 'INE009A01021',
  securityIdentity: {
    securityId: INFY_SECURITY_ID,
    isin: 'INE009A01021',
    series: 'EQ',
    isinAuthority: 'NON_AUTHORITATIVE',
  },
};

function captureObservationId(index: number): string {
  return `holding:${CAPTURE.portfolioId}:${String(index + 1).padStart(4, '0')}`;
}

function unresolvedW06Row(
  holding: Record<string, unknown>,
  index: number,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  const identity = holding.securityIdentity as Record<string, unknown> | null | undefined;
  const storedSecurityId = typeof identity?.securityId === 'string' ? identity.securityId : null;
  return {
    rowId: captureObservationId(index),
    companyId: typeof holding.companyId === 'string' ? holding.companyId : '',
    exchangeSegment: null,
    storedSecurityId,
    securityId: null,
    category: 'IDENTITY_UNRESOLVED',
    quotePresent: false,
    quoteError: null,
    verdict: null,
    freshness: null,
    freshnessView: null,
    freshnessError: null,
    asOf: null,
    ageSeconds: null,
    staleConcessionActive: false,
    suppressExecution: false,
    diagnostics: {
      identityState: 'AMBIGUOUS_LISTING',
      identityReason: 'MULTIPLE_SECURITIES_SHARE_LISTING',
      identityDetail: 'synthetic unresolved listing',
      storedSecurityId,
      canonicalSecurityId: null,
      listingId: null,
      isinAuthority: 'NON_AUTHORITATIVE',
    },
    ...overrides,
  };
}

function resolvedInfyW06Row(
  index: number,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    rowId: captureObservationId(index),
    companyId: 'EQ_INFY_IN',
    exchangeSegment: 'BSE_EQ',
    storedSecurityId: INFY_SECURITY_ID,
    securityId: INFY_SECURITY_ID,
    category: 'STATUS_UNREADABLE',
    quotePresent: false,
    quoteError: { code: 'NO_CAPTURED_QUOTE', message: 'synthetic test row', identityFailure: false },
    verdict: null,
    freshness: null,
    freshnessView: null,
    freshnessError: null,
    asOf: null,
    ageSeconds: null,
    staleConcessionActive: false,
    suppressExecution: false,
    diagnostics: {
      identityState: 'RESOLVED',
      identityReason: null,
      identityDetail: null,
      storedSecurityId: INFY_SECURITY_ID,
      canonicalSecurityId: 'IN:ISIN:INE009A01021',
      listingId: 'IN:BSE:500209:EQ:EQUITY',
      isinAuthority: 'NON_AUTHORITATIVE',
    },
    ...overrides,
  };
}

function buildCaptureRows(length: number): Record<string, unknown>[] {
  return Array.from({ length }, (_, index) => {
    if (index === 30) return { ...INFY_CAPTURED_HOLDING };
    return {
      symbol: `SYM${String(index + 1).padStart(4, '0')}`,
      companyId: `EQ_SYM${String(index + 1).padStart(4, '0')}_IN`,
      quantity: 1,
      active: true,
      securityIdentity: null,
    };
  });
}

function buildW06Report(
  holdings: readonly Record<string, unknown>[],
  overrides: {
    readonly capture?: Partial<CapturedRevisionRef>;
    readonly identities?: Record<string, unknown>[];
  } = {},
): Record<string, unknown> {
  const identities = overrides.identities ?? holdings.map((holding, index) =>
    index === 30
      ? resolvedInfyW06Row(index)
      : unresolvedW06Row(holding, index),
  );
  return {
    schema: DHAN_REVISION_COVERAGE_SCHEMA,
    capture: { ...CAPTURE, ...overrides.capture },
    evaluatedAt: '2026-12-01T10:00:00.000Z',
    providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
    identities,
    totals: { rows: identities.length },
  };
}

function w06CoverageRowId(index: number): string {
  return `holding:${CAPTURE.portfolioId}:${String(index + 1).padStart(4, '0')}`;
}

function unresolvedCoverageItem(
  holding: Record<string, unknown>,
  index: number,
  state = 'NO_MATCH',
  overrides: { readonly portfolioId?: string; readonly raw?: Record<string, unknown> } = {},
): Record<string, unknown> {
  const observationId = w06CoverageRowId(index);
  const portfolioId = overrides.portfolioId ?? CAPTURE.portfolioId;
  const identity = holding.securityIdentity as Record<string, unknown> | null | undefined;
  const storedSecurityId = typeof identity?.securityId === 'string' ? identity.securityId : null;
  return {
    observationId,
    source: 'HOLDING',
    portfolioId,
    state,
    reason: state,
    reasonText: 'synthetic unresolved W06 listing',
    detail: 'synthetic unresolved W06 listing',
    outcomeClass: 'FAIL_CLOSED',
    binding: {
      observationId,
      source: 'HOLDING',
      portfolioId,
      status: state,
      issuerId: null,
      securityId: null,
      listingId: null,
      assessable: false,
    },
    resolution: {
      observationId,
      source: 'HOLDING',
      state,
      reason: state,
      issuerId: null,
      securityId: null,
      listingId: null,
      candidates: [],
      detail: 'synthetic unresolved W06 listing',
    },
    raw: {
      companyId: typeof holding.companyId === 'string' ? holding.companyId : '',
      active: true,
      portfolioRevision: CAPTURE.revision,
      ...(storedSecurityId === null ? {} : { 'securityIdentity.securityId': storedSecurityId }),
      ...overrides.raw,
    },
  };
}

function resolvedCoverageItem(
  index: number,
  overrides: {
    readonly portfolioId?: string;
    readonly observationId?: string;
    readonly portfolioRevision?: number;
    readonly companyId?: string;
    readonly storedSecurityId?: string;
    readonly missingListing?: boolean;
  } = {},
): Record<string, unknown> {
  const observationId = overrides.observationId ?? w06CoverageRowId(index);
  const portfolioId = overrides.portfolioId ?? CAPTURE.portfolioId;
  const companyId = overrides.companyId ?? 'EQ_INFY_IN';
  const storedSecurityId = overrides.storedSecurityId ?? INFY_SECURITY_ID;
  const issuerId = 'IN:EQISIN:INE009A01021';
  const canonicalSecurityId = 'IN:ISIN:INE009A01021';
  const listingId = overrides.missingListing ? null : 'IN:BSE:500209:EQ:EQUITY';
  return {
    observationId,
    source: 'HOLDING',
    portfolioId,
    state: 'RESOLVED',
    reason: null,
    reasonText: null,
    detail: null,
    outcomeClass: 'RESOLVED',
    binding: {
      observationId,
      source: 'HOLDING',
      portfolioId,
      status: 'RESOLVED',
      issuerId,
      securityId: canonicalSecurityId,
      listingId,
      reason: null,
      detail: null,
      assessable: true,
    },
    resolution: {
      observationId,
      source: 'HOLDING',
      state: 'RESOLVED',
      reason: null,
      issuerId,
      securityId: canonicalSecurityId,
      listingId,
      candidates: [],
      detail: null,
    },
    raw: {
      companyId,
      symbol: '500209',
      isin: 'INE009A01021',
      active: true,
      portfolioRevision: overrides.portfolioRevision ?? CAPTURE.revision,
      'securityIdentity.securityId': storedSecurityId,
      'securityIdentity.isin': 'INE009A01021',
      'securityIdentity.series': 'EQ',
      'securityIdentity.isinAuthority': 'NON_AUTHORITATIVE',
    },
  };
}

function buildW06CoverageRoute(holdings: readonly Record<string, unknown>[]): Record<string, unknown> {
  return {
    reportVersion: 1,
    items: holdings.map((holding, index) => index === 30
      ? resolvedCoverageItem(index)
      : unresolvedCoverageItem(holding, index)),
  };
}

describe('W13 W06 listing handoff', () => {
  it('maps holding:DHAN_PORTFOLIO:0031 to capture position 30:INFY and derives BSE_EQ from the validated listing when exchange is absent', () => {
    const holdings = buildCaptureRows(31);
    const outcome = projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06Report: buildW06Report(holdings),
    });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.identities[30]).toMatchObject({
      rowId: '30:INFY',
      companyId: 'EQ_INFY_IN',
      securityId: INFY_SECURITY_ID,
      exchangeSegment: 'BSE_EQ',
      identityResolved: true,
      listingId: 'IN:BSE:500209:EQ:EQUITY',
    });
    expect(holdings[30]).not.toHaveProperty('exchange');
    expect(holdings[30]).not.toHaveProperty('exchangeSegment');
  });

  it('projects the validated W06 route listing after exact deterministic row, portfolio, revision, and D114 joins', () => {
    const holdings = buildCaptureRows(31);
    const route = buildW06CoverageRoute(holdings);
    const outcome = projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06CoverageReport: route,
    });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.identities[30]).toMatchObject({
      rowId: '30:INFY',
      companyId: 'EQ_INFY_IN',
      securityId: INFY_SECURITY_ID,
      exchangeSegment: 'BSE_EQ',
      identityResolved: true,
      listingId: 'IN:BSE:500209:EQ:EQUITY',
    });

    const wrongCapture = { ...route, capture: { ...CAPTURE, provenanceDigest: 'different-provenance' } };
    expect(projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06CoverageReport: wrongCapture,
    })).toMatchObject({ ok: false, code: 'W06_CAPTURE_MISMATCH' });

    const wrongRow = structuredClone(route) as { items: Record<string, unknown>[] };
    wrongRow.items[30] = resolvedCoverageItem(30, { observationId: 'holding:DHAN_PORTFOLIO:0030' });
    expect(projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06CoverageReport: wrongRow,
    })).toMatchObject({ ok: false, code: 'W06_ROW_MISMATCH' });

    const wrongPortfolio = structuredClone(route) as { items: Record<string, unknown>[] };
    wrongPortfolio.items[30] = resolvedCoverageItem(30, { portfolioId: 'OTHER_PORTFOLIO' });
    expect(projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06CoverageReport: wrongPortfolio,
    })).toMatchObject({ ok: false, code: 'W06_ROW_MISMATCH' });

    const wrongRevision = structuredClone(route) as { items: Record<string, unknown>[] };
    wrongRevision.items[30] = resolvedCoverageItem(30, { portfolioRevision: CAPTURE.revision + 1 });
    expect(projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06CoverageReport: wrongRevision,
    })).toMatchObject({ ok: false, code: 'W06_CAPTURE_MISMATCH' });

    const wrongIdentity = structuredClone(route) as { items: Record<string, unknown>[] };
    wrongIdentity.items[30] = resolvedCoverageItem(30, { companyId: 'EQ_OTHER_IN' });
    expect(projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06CoverageReport: wrongIdentity,
    })).toMatchObject({ ok: false, code: 'W06_IDENTITY_CONFLICT' });
  });

  it('requires exact capture portfolio, revision, provenance, timestamp, and deterministic row ID', () => {
    const holdings = [{ ...INFY_CAPTURED_HOLDING }];
    const base = buildW06Report(holdings, { identities: [resolvedInfyW06Row(0)] });

    for (const capture of [
      { portfolioId: 'OTHER_PORTFOLIO' },
      { revision: CAPTURE.revision + 1 },
      { provenanceDigest: 'different-provenance' },
      { capturedAt: '2026-11-26T04:43:42.000Z' },
    ]) {
      const outcome = projectW06IdentityToW13Capture({
        capture: CAPTURE,
        holdings,
        w06Report: buildW06Report(holdings, { identities: [resolvedInfyW06Row(0)], capture }),
      });
      expect(outcome).toMatchObject({ ok: false, code: 'W06_CAPTURE_MISMATCH' });
    }

    const wrongRow = resolvedInfyW06Row(0, { rowId: 'holding:OTHER_PORTFOLIO:0001' });
    expect(projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06Report: buildW06Report(holdings, { identities: [wrongRow] }),
    })).toMatchObject({ ok: false, code: 'W06_ROW_MISMATCH' });
  });

  it('fails closed on mismatched W06 company/security identity or conflicting listing segment', () => {
    const holdings = [{ ...INFY_CAPTURED_HOLDING }];
    const conflictingRows = [
      resolvedInfyW06Row(0, { companyId: 'EQ_OTHER_IN' }),
      resolvedInfyW06Row(0, { securityId: 'ISIN:INE415A01038:EQ' }),
      resolvedInfyW06Row(0, { exchangeSegment: 'NSE_EQ' }),
      resolvedInfyW06Row(0, { diagnostics: { identityState: 'RESOLVED', listingId: null, canonicalSecurityId: null, storedSecurityId: INFY_SECURITY_ID } }),
    ];

    for (const row of conflictingRows) {
      expect(projectW06IdentityToW13Capture({
        capture: CAPTURE,
        holdings,
        w06Report: buildW06Report(holdings, { identities: [row] }),
      })).toMatchObject({ ok: false, code: 'W06_IDENTITY_CONFLICT' });
    }
  });

  it('rejects a W06 BSE binding that conflicts with an explicit NSE exchange in the capture', () => {
    const holdings = [{ ...INFY_CAPTURED_HOLDING, exchange: 'NSE' }];
    expect(projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06Report: buildW06Report(holdings, { identities: [resolvedInfyW06Row(0)] }),
    })).toMatchObject({ ok: false, code: 'W06_IDENTITY_CONFLICT' });
  });

  it('keeps unresolved or ambiguous bindings segmentless and makes no quote or freshness reads', async () => {
    const holdings = [{ ...INFY_CAPTURED_HOLDING }];
    const unresolved = unresolvedW06Row(holdings[0]!, 0, {
      diagnostics: {
        identityState: 'AMBIGUOUS_LISTING',
        identityReason: 'MULTIPLE_SECURITIES_SHARE_LISTING',
        identityDetail: 'ambiguous listing',
        storedSecurityId: INFY_SECURITY_ID,
        canonicalSecurityId: null,
        listingId: null,
        isinAuthority: 'NON_AUTHORITATIVE',
      },
    });
    const projection = projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06Report: buildW06Report(holdings, { identities: [unresolved] }),
    });
    expect(projection.ok).toBe(true);
    if (!projection.ok) return;
    expect(projection.identities[0]).toMatchObject({ exchangeSegment: null, identityResolved: false, listingId: null });

    const calls = { quote: 0, freshness: 0 };
    const readers: RevisionCoverageReaders = {
      readQuote: async () => {
        calls.quote += 1;
        return { ok: false, code: 'UNEXPECTED_QUOTE', message: 'should not be called', identityFailure: false };
      },
      readFreshness: async () => {
        calls.freshness += 1;
        return { ok: false, code: 'UNEXPECTED_FRESHNESS', message: 'should not be called' };
      },
    };
    const projected = projection.identities[0]!;
    const coverage = await measureDhanRevisionCoverage(CAPTURE, [{
      rowId: projected.rowId,
      companyId: projected.companyId,
      securityId: projected.securityId,
      exchangeSegment: projected.exchangeSegment,
      identityResolved: projected.identityResolved,
    }], readers);
    expect(coverage.ok).toBe(true);
    if (coverage.ok) expect(coverage.report.identities[0]?.category).toBe('IDENTITY_UNRESOLVED');

    const valuation = await measurePositionValuation(CAPTURE, [{
      rowId: projected.rowId,
      companyId: projected.companyId,
      securityId: projected.securityId,
      exchangeSegment: projected.exchangeSegment ?? undefined,
      quantity: 10,
      storedCurrentPrice: 0,
      storedMarketValue: 0,
      storedWeightPercentage: 0,
      active: true,
    }], readers);
    expect(valuation.ok).toBe(true);
    if (valuation.ok) expect(valuation.report.positions[0]?.status).toBe('IDENTITY_UNRESOLVED');
    expect(calls).toEqual({ quote: 0, freshness: 0 });
  });

  it('makes no quote/freshness calls for ambiguous or missing W06 listings', async () => {
    const holdings = [{ ...INFY_CAPTURED_HOLDING }];
    const calls = { quote: 0, freshness: 0 };
    const readers: RevisionCoverageReaders = {
      readQuote: async () => {
        calls.quote += 1;
        return { ok: false, code: 'UNEXPECTED_QUOTE', message: 'should not be called', identityFailure: false };
      },
      readFreshness: async () => {
        calls.freshness += 1;
        return { ok: false, code: 'UNEXPECTED_FRESHNESS', message: 'should not be called' };
      },
    };

    const ambiguous = projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06CoverageReport: { items: [unresolvedCoverageItem(holdings[0]!, 0, 'AMBIGUOUS_LISTING')] },
    });
    expect(ambiguous.ok).toBe(true);
    if (!ambiguous.ok) return;
    expect(ambiguous.identities[0]).toMatchObject({ exchangeSegment: null, identityResolved: false, listingId: null });

    const identity = ambiguous.identities[0]!;
    const coverage = await measureDhanRevisionCoverage(CAPTURE, [{
      rowId: identity.rowId,
      companyId: identity.companyId,
      securityId: identity.securityId,
      exchangeSegment: identity.exchangeSegment,
      identityResolved: identity.identityResolved,
    }], readers);
    expect(coverage.ok).toBe(true);
    if (coverage.ok) expect(coverage.report.identities[0]?.category).toBe('IDENTITY_UNRESOLVED');
    const valuation = await measurePositionValuation(CAPTURE, [{
      rowId: identity.rowId,
      companyId: identity.companyId,
      securityId: identity.securityId,
      exchangeSegment: identity.exchangeSegment ?? undefined,
      quantity: 10,
      storedCurrentPrice: 0,
      storedMarketValue: 0,
      storedWeightPercentage: 0,
      active: true,
    }], readers);
    expect(valuation.ok).toBe(true);
    if (valuation.ok) expect(valuation.report.positions[0]?.status).toBe('IDENTITY_UNRESOLVED');
    expect(calls).toEqual({ quote: 0, freshness: 0 });

    const missingListing = projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06CoverageReport: { items: [resolvedCoverageItem(0, { missingListing: true })] },
    });
    expect(missingListing).toMatchObject({ ok: false, code: 'W06_IDENTITY_CONFLICT' });
    expect(calls).toEqual({ quote: 0, freshness: 0 });
  });

  it('does not infer an exchange from identityStatus, CANONICAL_P04, or ISIN without a W06 listing', () => {
    const holding = { ...INFY_CAPTURED_HOLDING };
    const outcome = projectW06IdentityToW13Capture({ capture: CAPTURE, holdings: [holding] });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.identities[0]).toMatchObject({
      securityId: INFY_SECURITY_ID,
      exchangeSegment: null,
      identityResolved: false,
      listingId: null,
    });
  });

  it('preserves existing W13 behavior for an explicit valid exchange when no W06 handoff is needed', () => {
    const outcome = projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings: [{ ...INFY_CAPTURED_HOLDING, exchange: 'BSE' }],
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.identities[0]).toMatchObject({ exchangeSegment: 'BSE_EQ', securityId: INFY_SECURITY_ID });
    expect(outcome.identities[0]?.identityResolved).toBeUndefined();
  });

  it('fails closed when a row claims RESOLVED but has no validated listing ID', () => {
    const holdings = [{ ...INFY_CAPTURED_HOLDING }];
    const missingListing = resolvedInfyW06Row(0, {
      diagnostics: {
        identityState: 'RESOLVED',
        identityReason: null,
        identityDetail: null,
        storedSecurityId: INFY_SECURITY_ID,
        canonicalSecurityId: 'IN:ISIN:INE009A01021',
        listingId: null,
        isinAuthority: 'NON_AUTHORITATIVE',
      },
    });
    expect(projectW06IdentityToW13Capture({
      capture: CAPTURE,
      holdings,
      w06Report: buildW06Report(holdings, { identities: [missingListing] }),
    })).toMatchObject({ ok: false, code: 'W06_IDENTITY_CONFLICT' });
  });
});
