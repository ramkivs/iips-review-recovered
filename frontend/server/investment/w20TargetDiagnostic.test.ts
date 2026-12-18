import { describe, expect, it } from 'vitest';
import { buildW20TargetDiagnostic } from './w20TargetDiagnostic';
import type { PositionValuationInput, PositionValuationReport } from './positionValuation';
import type { ValuationReaderDiagnostics } from './portfolioValuationReaders';

const a = { rowId: 'g2:36', companyId: 'EQ_KMSUGAR_IN', securityId: 'ISIN:INE157H01023:EQ', exchangeSegment: 'NSE_EQ', active: true, quantity: 1, storedCurrentPrice: 1, storedMarketValue: 1, storedWeightPercentage: 1 } as const;
const b = { ...a, rowId: 'g2:51', companyId: 'EQ_SALASAR_IN', securityId: 'ISIN:INE170V01027:EQ' } as const;
const row = (p: typeof a | typeof b) => ({ rowId: p.rowId, securityId: p.securityId, status: 'OBSERVATION_UNREADABLE', readError: { code: 'INSTRUMENT_NOT_IN_RESPONSE', message: 'secret vendor body must never appear' } });
const call = (p: typeof a | typeof b) => ({ companyId: p.companyId, securityId: p.securityId, exchangeSegment: p.exchangeSegment, quoteOutcome: 'UNAVAILABLE', failureCode: 'INSTRUMENT_NOT_IN_RESPONSE', dispatched: true, notAttempted: false, freshnessRead: true });
function build(positions: readonly PositionValuationInput[], rows: unknown[], calls: unknown[], limited = false) {
  return buildW20TargetDiagnostic({ readId: 'w20-test', round: 1, reportSha256: 'a'.repeat(64), positions,
    report: { capture: { revision: 5, capturedAt: '2026-12-03T10:53:25Z' }, positions: rows } as unknown as PositionValuationReport,
    diagnostics: { calls, quoteDispatches: calls.length, rateLimited: limited } as unknown as ValuationReaderDiagnostics });
}

describe('W20 sanitized target diagnostic', () => {
  it('matches only exact identities and records local outcomes without raw messages or guessed provider IDs', () => {
    const result = build([a,b], [row(a),row(b)], [call(a),call(b)]);
    expect(result.targets).toHaveLength(2);
    expect(result.targets[0]).toMatchObject({ rowId: 'g2:36', match: 'EXACT', localDispatch: 'DISPATCHED', valuationErrorCode: 'INSTRUMENT_NOT_IN_RESPONSE', requestedNumericId: null, requestedIdPresentInNseEqResponse: null });
    expect(result.quoteDispatchesToLocalIpd).toBe(2);
    expect(result.providerStartSpacingMs).toBeNull();
    expect(JSON.stringify(result)).not.toContain('secret vendor body');
  });
  it('distinguishes a read-wide stop and unknown provider evidence from a negative vendor response', () => {
    const stopped = { ...call(b), dispatched: false, notAttempted: true, failureCode: 'RATE_LIMITED' };
    const result = build([a,b], [row(a),row(b)], [call(a),stopped], true);
    expect(result.readWideRateLimitStop.observed).toBe(true);
    expect(result.targets[1]).toMatchObject({ localDispatch: 'NOT_ATTEMPTED', boundaryFailureCode: 'RATE_LIMITED', upstreamHttpStatus: null, requestedIdPresentInNseEqResponse: null });
  });
  it('does not match the wrong company or exchange, or invent a call for inactive holdings', () => {
    const result = build([{ ...a, exchangeSegment: 'BSE_EQ' }, { ...b, active: false }], [row(a),row(b)], []);
    expect(result.targets[0]).toMatchObject({ match: 'NOT_FOUND', rowId: null });
    expect(result.targets[1]).toMatchObject({ match: 'EXACT', localDispatch: 'NO_CALL_RECORDED' });
  });
  it('refuses ambiguous duplicate holdings and report mismatches', () => {
    const result = build([a, { ...a, rowId: 'another' }, b], [row(a), { ...row(b), securityId: 'wrong' }], [call(a),call(b)]);
    expect(result.targets[0]).toMatchObject({ match: 'AMBIGUOUS_OR_REPORT_MISMATCH', rowId: null, localDispatch: 'NO_CALL_RECORDED' });
    expect(result.targets[1].match).toBe('AMBIGUOUS_OR_REPORT_MISMATCH');
  });
  it('does not echo unstructured error text', () => {
    const result = build([a], [{ ...row(a), readError: { code: 'token=secret', message: 'secret' } }], [{ ...call(a), failureCode: 'secret=token' }]);
    expect(result.targets[0]).toMatchObject({ boundaryFailureCode: null, valuationErrorCode: null });
    expect(JSON.stringify(result)).not.toContain('secret');
  });
  it('suppresses uppercase secret-shaped values in every code field', () => {
    const secret = 'SECRET_API_TOKEN_ABC123';
    const result = build([a], [{ ...row(a), status: secret, readError: { code: secret } }],
      [{ ...call(a), quoteOutcome: secret, failureCode: secret }]);
    expect(result.targets[0]).toMatchObject({ quoteOutcome: null, boundaryFailureCode: null, valuationStatus: null, valuationErrorCode: null });
    expect(JSON.stringify(result)).not.toContain(secret);
  });

});

it('matches a changed request series through the preserved stored row identity', () => {
  const request = { ...a, securityId: a.securityId.replace(':EQ', ':BE') };
  const result = buildW20TargetDiagnostic({ readId: 'w20-test', round: 1, reportSha256: 'a'.repeat(64), positions: [a], requestPositions: [request],
    report: { capture: { revision: 5, capturedAt: '2026-12-03T10:53:25Z' }, positions: [row(request as typeof a)] } as unknown as PositionValuationReport,
    diagnostics: { calls: [call(request as typeof a)], quoteDispatches: 1, rateLimited: false } as unknown as ValuationReaderDiagnostics });
  expect(result.targets[0]).toMatchObject({ match: 'EXACT', requestSecurityId: request.securityId, localDispatch: 'DISPATCHED' });
});
