/** Sanitized, read-only projection of a valuation read. Never reads raw IPD captures. */
import type { PositionValuationInput, PositionValuationReport } from './positionValuation.js';
import type { ValuationReaderDiagnostics } from './portfolioValuationReaders.js';

const TARGETS = [
  { companyId: 'EQ_KMSUGAR_IN', securityId: 'ISIN:INE157H01023:EQ', exchangeSegment: 'NSE_EQ' },
  { companyId: 'EQ_SALASAR_IN', securityId: 'ISIN:INE170V01027:EQ', exchangeSegment: 'NSE_EQ' },
] as const;

// These are deliberately closed lists, not syntax checks: provider-supplied strings may
// contain secrets even when they look like codes. New codes require an explicit review.
const QUOTE_OUTCOMES: ReadonlySet<string> = new Set([
  'CURRENT', 'STALE', 'UNAVAILABLE', 'UNMAPPED', 'MALFORMED_IDENTITY', 'NOT_REQUESTED',
]);
const VALUATION_STATUSES: ReadonlySet<string> = new Set([
  'VALUED', 'IDENTITY_UNRESOLVED', 'OBSERVATION_UNREADABLE', 'OBSERVATION_MISSING',
  'NOT_VALUED_STALE', 'NOT_VALUED_UNAVAILABLE', 'NOT_VALUED_UNKNOWN',
  'NOT_VALUED_STATUS_UNREADABLE', 'POSITION_INACTIVE',
]);
const ERROR_CODES: ReadonlySet<string> = new Set([
  'INSTRUMENT_NOT_IN_RESPONSE', 'RATE_LIMITED', 'REQUEST_TIMEOUT', 'TIMEOUT',
  'UNAUTHENTICATED', 'TRANSPORT_FAILURE', 'PROVIDER_STATUS_FAILURE', 'STALE_DATA_SUPPRESSED',
  'MALFORMED_RESPONSE', 'NOT_CONFIGURED', 'TRANSPORT_URL_INVALID', 'MALFORMED_BASE_URL',
  'NON_LOOPBACK_BASE_URL', 'UNRESOLVED_INSTRUMENT', 'IDENTITY_RESOLUTION_FAILURE',
  'MALFORMED_INSTRUMENT_MAPPING', 'CONFLICTING_INSTRUMENT_MAPPING', 'NOT_FOUND',
  'INVALID_REQUEST', 'MISSING_REQUIRED_FIELD', 'MALFORMED_REQUEST', 'IDENTITY_UNMAPPED',
  'IDENTITY_UNRESOLVED', 'UNAVAILABLE', 'UNRECOGNISED_OUTCOME',
  'EVIDENCE_UNUSABLE', 'EVIDENCE_STALE', 'EVIDENCE_AMBIGUOUS', 'EVIDENCE_NOT_IN_FORCE',
  'EVIDENCE_EXPIRED', 'EVIDENCE_CHANGED', 'EVIDENCE_RECORD_MISSING', 'EVIDENCE_RECORD_CONFLICT',
]);
const safeCode = (value: unknown, allowed: ReadonlySet<string>): string | null =>
  typeof value === 'string' && allowed.has(value) ? value : null;

export function buildW20TargetDiagnostic(input: {
  readId: string;
  round: number | null;
  reportSha256: string;
  positions: readonly PositionValuationInput[];
  requestPositions?: readonly PositionValuationInput[];
  report: PositionValuationReport;
  diagnostics: ValuationReaderDiagnostics;
}) {
  return {
    schema: 'iips.w20.target-diagnostic/v1',
    readId: /^w20-[a-z0-9]+-[a-f0-9]{12}$/.test(input.readId) ? input.readId : null,
    round: input.round,
    reportSha256: /^[a-f0-9]{64}$/.test(input.reportSha256) ? input.reportSha256 : null,
    capture: { revision: Number.isSafeInteger(input.report.capture.revision) ? input.report.capture.revision : null, capturedAt: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(input.report.capture.capturedAt) ? input.report.capture.capturedAt : null },
    quoteDispatchesToLocalIpd: input.diagnostics.quoteDispatches,
    providerRequestCount: null,
    providerStartSpacingMs: null,
    providerSpacingEvidence: 'NOT_AVAILABLE_NO_ATTRIBUTABLE_PROVIDER_STARTS',
    readWideRateLimitStop: { implemented: true, observed: input.diagnostics.rateLimited },
    limitations: [
      'Local IPD dispatch does not establish a vendor request; counts do not include provider retries.',
      'Numeric provider IDs and response keys are unavailable in the IRR report; null does not mean absent.',
      'No raw capture is read or correlated by this diagnostic. No previous run is reconstructed.',
    ],
    targets: TARGETS.map((target) => {
      const holdings = input.positions.filter((p) => p.companyId === target.companyId && p.securityId === target.securityId && p.exchangeSegment === target.exchangeSegment);
      const requested = (input.requestPositions ?? input.positions).filter((p) =>
        holdings.length === 1 && p.rowId === holdings[0]!.rowId &&
        p.companyId === target.companyId && p.exchangeSegment === target.exchangeSegment);
      const requestId = requested.length === 1 ? requested[0]!.securityId : null;
      const calls = input.diagnostics.calls.filter((c) => c.companyId === target.companyId && c.securityId === requestId && c.exchangeSegment === target.exchangeSegment);
      const rows = input.report.positions.filter((r) => holdings.some((h) => h.rowId === r.rowId) && r.securityId === requestId);
      const valid = holdings.length === 1 && requested.length === 1 && rows.length === 1 && calls.length <= 1;
      const row = valid ? rows[0] : undefined;
      const call = valid ? calls[0] : undefined;
      return {
        ...target,
        match: valid ? 'EXACT' : holdings.length === 0 ? 'NOT_FOUND' : 'AMBIGUOUS_OR_REPORT_MISMATCH',
        rowId: valid && /^g[0-9]+:[0-9]+$/.test(holdings[0]!.rowId) ? holdings[0]!.rowId : null,
        requestSecurityId: valid ? requestId : null,
        localDispatch: call ? (call.notAttempted ? 'NOT_ATTEMPTED' : call.dispatched ? 'DISPATCHED' : 'NOT_DISPATCHED') : 'NO_CALL_RECORDED',
        quoteOutcome: call ? safeCode(call.quoteOutcome, QUOTE_OUTCOMES) : null,
        boundaryFailureCode: call ? safeCode(call.failureCode, ERROR_CODES) : null,
        valuationStatus: row ? safeCode(row.status, VALUATION_STATUSES) : null,
        valuationErrorCode: row && 'readError' in row ? safeCode(row.readError?.code, ERROR_CODES) : null,
        upstreamHttpStatus: null,
        requestedNumericId: null,
        requestedIdPresentInNseEqResponse: null,
        providerEvidence: 'NOT_AVAILABLE_NOT_ATTRIBUTABLE',
      };
    }),
  };
}
