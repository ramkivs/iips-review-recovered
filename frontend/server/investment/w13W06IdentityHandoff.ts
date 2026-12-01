/**
 * W13 identity handoff from the capture-bound W06 revision coverage report.
 *
 * W06 is the authority for an exchange-specific listing when a W09 capture omits exchange.
 * The W06 report's per-row `diagnostics.listingId` is copied only after the Coverage-to-W06
 * adapter has validated `binding.listingId` against the resolved identity and stored D114 row.
 * This adapter revalidates the report envelope, capture reference, deterministic holding row
 * IDs, and complete identity tuple before W13 uses that listing. It never derives an exchange
 * from CANONICAL_P04, an ISIN, or market-data response contents.
 */
import {
  listingParts,
  parseListingId,
  parseSecurityId,
  securityIsin,
} from '../../../iips-platform/src/investment/contracts/ids';
import {
  D114_SECURITY_ID_PATTERN,
  exchangeSegmentForExchange,
  validateCanonicalDhanIdentity,
  type DhanExchangeSegment,
} from '../market-data/dhanCanonicalIdentity';
import {
  DHAN_REVISION_COVERAGE_SCHEMA,
  validateCapturedRevisionRef,
  type CapturedHoldingRow,
  type CapturedRevisionRef,
} from '../market-data/dhanRevisionCoverage';
import { projectCoverageReportToW06Rows } from '../market-data/w06CoverageHandoff';

export interface W13CaptureIdentity {
  /** W13's existing position label; it is not used as the W06 join key. */
  readonly rowId: string;
  readonly companyId: string;
  readonly securityId: string | null;
  readonly exchangeSegment: DhanExchangeSegment | null;
  /** False explicitly prevents W06 quote/freshness reads for an unresolved listing. */
  readonly identityResolved?: boolean;
  /** The validated W06 listing, retained for diagnostics by the host runner. */
  readonly listingId: string | null;
}

export type W13W06IdentityHandoffOutcome =
  | { readonly ok: true; readonly identities: readonly W13CaptureIdentity[] }
  | {
      readonly ok: false;
      readonly code:
        | 'CAPTURE_REF_INCOMPLETE'
        | 'W06_REPORT_MALFORMED'
        | 'W06_CAPTURE_MISMATCH'
        | 'W06_ROW_MISMATCH'
        | 'W06_IDENTITY_CONFLICT';
      readonly message: string;
    };

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonBlankString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function sameCaptureRef(actual: CapturedRevisionRef, expected: CapturedRevisionRef): boolean {
  return actual.portfolioId === expected.portfolioId &&
    actual.revision === expected.revision &&
    actual.provenanceDigest === expected.provenanceDigest &&
    actual.capturedAt === expected.capturedAt;
}

function parseCaptureRef(value: unknown): CapturedRevisionRef | null {
  if (!isRecord(value)) return null;
  const candidate: CapturedRevisionRef = {
    portfolioId: typeof value.portfolioId === 'string' ? value.portfolioId : '',
    revision: typeof value.revision === 'number' ? value.revision : Number.NaN,
    provenanceDigest: typeof value.provenanceDigest === 'string' ? value.provenanceDigest : '',
    capturedAt: typeof value.capturedAt === 'string' ? value.capturedAt : '',
  };
  return validateCapturedRevisionRef(candidate).ok ? candidate : null;
}

function captureRowId(portfolioId: string, index: number): string {
  // Mirrors toHoldingObservation(): W06 holding observation IDs are 1-based and zero-padded.
  return `holding:${portfolioId}:${String(index + 1).padStart(4, '0')}`;
}

function w13PositionLabel(holding: RecordValue, index: number): string {
  return typeof holding.symbol === 'string' ? `${index}:${holding.symbol}` : `row-${index}`;
}

function explicitCaptureSegment(
  holding: RecordValue,
): { readonly segment: DhanExchangeSegment | null; readonly malformed: boolean } {
  const read = (key: 'exchange' | 'exchangeSegment'): DhanExchangeSegment | null | 'MALFORMED' => {
    if (!Object.prototype.hasOwnProperty.call(holding, key) || holding[key] === null || holding[key] === undefined) {
      return null;
    }
    if (typeof holding[key] !== 'string') return 'MALFORMED';
    const value = (holding[key] as string).trim();
    if (value === '') return null;
    if (value === 'NSE' || value === 'NSE_EQ') return 'NSE_EQ';
    if (value === 'BSE' || value === 'BSE_EQ') return 'BSE_EQ';
    return 'MALFORMED';
  };

  const exchange = read('exchange');
  const segment = read('exchangeSegment');
  if (exchange === 'MALFORMED' || segment === 'MALFORMED') return { segment: null, malformed: true };
  if (exchange !== null && segment !== null && exchange !== segment) return { segment: null, malformed: true };
  return { segment: exchange ?? segment, malformed: false };
}

function captureD114Identity(holding: RecordValue): {
  readonly securityId: string | null;
  readonly isin: string | null;
  readonly series: string | null;
  readonly malformed: boolean;
} {
  if (holding.securityIdentity === null || holding.securityIdentity === undefined) {
    return { securityId: null, isin: nonBlankString(holding.isin), series: null, malformed: false };
  }
  if (!isRecord(holding.securityIdentity)) {
    return { securityId: null, isin: nonBlankString(holding.isin), series: null, malformed: true };
  }
  const identity = holding.securityIdentity;
  const securityId = nonBlankString(identity.securityId);
  const isin = nonBlankString(identity.isin) ?? nonBlankString(holding.isin);
  const series = nonBlankString(identity.series);
  const malformed =
    (identity.securityId !== undefined && identity.securityId !== null && securityId === null) ||
    (identity.isin !== undefined && identity.isin !== null && nonBlankString(identity.isin) === null) ||
    (identity.series !== undefined && identity.series !== null && series === null) ||
    (securityId !== null && !D114_SECURITY_ID_PATTERN.test(securityId));
  return { securityId, isin, series, malformed };
}

function sameOptionalText(left: string | null, right: string | null): boolean {
  return left === null || right === null || left.toUpperCase() === right.toUpperCase();
}

function resolvedListingSegment(
  row: RecordValue,
  holding: RecordValue,
): { readonly ok: true; readonly segment: DhanExchangeSegment; readonly listingId: string } | { readonly ok: false; readonly message: string } {
  const diagnostics = isRecord(row.diagnostics) ? row.diagnostics : null;
  const listingText = nonBlankString(diagnostics?.listingId);
  const canonicalSecurityText = nonBlankString(diagnostics?.canonicalSecurityId);
  const captured = captureD114Identity(holding);
  const companyId = nonBlankString(holding.companyId);
  const rowCompanyId = nonBlankString(row.companyId);
  const rowSecurityId = nonBlankString(row.securityId);
  const rowStoredSecurityId = nonBlankString(row.storedSecurityId);
  const diagnosticStoredSecurityId = nonBlankString(diagnostics?.storedSecurityId);

  if (diagnostics?.identityState !== 'RESOLVED' || listingText === null || canonicalSecurityText === null) {
    return { ok: false, message: 'W06 row is not a complete resolved listing binding.' };
  }
  if (captured.malformed || captured.securityId === null || companyId === null) {
    return { ok: false, message: 'The exact W09 holding identity is missing or malformed.' };
  }
  if (
    rowCompanyId !== companyId ||
    rowSecurityId !== captured.securityId ||
    rowStoredSecurityId !== captured.securityId ||
    diagnosticStoredSecurityId !== captured.securityId
  ) {
    return { ok: false, message: 'W06 companyId/securityId does not match the exact W09 capture row.' };
  }

  let listingId: string;
  let listing: ReturnType<typeof listingParts>;
  let canonicalSecurityId: string;
  try {
    listingId = parseListingId(listingText);
    listing = listingParts(listingId as never);
    canonicalSecurityId = parseSecurityId(canonicalSecurityText);
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'W06 listing or canonical security ID is malformed.',
    };
  }
  if (listing.instrumentType !== 'EQUITY') {
    return { ok: false, message: 'W06 resolved listing is not an equity listing.' };
  }

  const d114Match = D114_SECURITY_ID_PATTERN.exec(captured.securityId);
  if (d114Match === null) return { ok: false, message: 'The capture D114 security ID is malformed.' };
  const d114Isin = d114Match[1]!.toUpperCase();
  const d114Series = d114Match[2]!;
  const bindingIsin = securityIsin(canonicalSecurityId as never);
  if (
    bindingIsin !== d114Isin ||
    listing.series !== d114Series ||
    !sameOptionalText(captured.isin, d114Isin) ||
    !sameOptionalText(captured.series, d114Series)
  ) {
    return { ok: false, message: 'W06 binding security/listing conflicts with the exact W09 capture identity.' };
  }

  const explicit = explicitCaptureSegment(holding);
  if (explicit.malformed) return { ok: false, message: 'The exact W09 capture contains conflicting exchange fields.' };
  const segment = exchangeSegmentForExchange(listing.exchange);
  if (explicit.segment !== null && explicit.segment !== segment) {
    return { ok: false, message: 'W06 resolved listing conflicts with the exchange explicitly captured in W09.' };
  }
  if (row.exchangeSegment !== segment) {
    return { ok: false, message: 'W06 exchangeSegment does not agree with its validated listingId.' };
  }

  const canonical = validateCanonicalDhanIdentity(
    {
      companyId,
      securityId: captured.securityId,
      exchangeSegment: segment,
      isin: d114Isin,
      series: d114Series,
      exchange: listing.exchange,
    },
    'quote',
  );
  if (!canonical.ok) return { ok: false, message: canonical.message };

  return { ok: true, segment, listingId };
}

function projectW06CoverageToW13Capture(
  capture: CapturedRevisionRef,
  holdings: readonly RecordValue[],
  coverageReport: unknown,
): W13W06IdentityHandoffOutcome {
  if (!isRecord(coverageReport) || !Array.isArray(coverageReport.items)) {
    return {
      ok: false,
      code: 'W06_REPORT_MALFORMED',
      message: 'W06 identity coverage input must contain an items array.',
    };
  }
  if (Object.prototype.hasOwnProperty.call(coverageReport, 'capture')) {
    const routeCapture = parseCaptureRef(coverageReport.capture);
    if (routeCapture === null || !sameCaptureRef(routeCapture, capture)) {
      return {
        ok: false,
        code: 'W06_CAPTURE_MISMATCH',
        message: 'W06 coverage report capture tuple must match the exact W09 portfolio, revision, provenance digest, and capturedAt.',
      };
    }
  }

  const projected = projectCoverageReportToW06Rows(coverageReport, capture.portfolioId);
  if (!projected.ok) {
    return { ok: false, code: 'W06_REPORT_MALFORMED', message: projected.message };
  }
  if (projected.rows.length !== holdings.length) {
    return {
      ok: false,
      code: 'W06_ROW_MISMATCH',
      message: 'W06 in-scope holding count does not match the exact W09 capture holdings count.',
    };
  }

  const routeItemsById = new Map<string, RecordValue>();
  for (const candidate of coverageReport.items) {
    if (!isRecord(candidate)) {
      return { ok: false, code: 'W06_REPORT_MALFORMED', message: 'Every W06 coverage item must be an object.' };
    }
    if (candidate.source !== 'HOLDING' || candidate.portfolioId !== capture.portfolioId) continue;
    if (typeof candidate.observationId !== 'string' || candidate.observationId.trim() !== candidate.observationId || candidate.observationId === '') {
      return { ok: false, code: 'W06_REPORT_MALFORMED', message: 'Every in-scope W06 holding needs an exact observationId.' };
    }
    const binding = isRecord(candidate.binding) ? candidate.binding : null;
    const resolution = isRecord(candidate.resolution) ? candidate.resolution : null;
    if (
      binding === null ||
      resolution === null ||
      binding.observationId !== candidate.observationId ||
      resolution.observationId !== candidate.observationId ||
      binding.portfolioId !== capture.portfolioId
    ) {
      return {
        ok: false,
        code: 'W06_ROW_MISMATCH',
        message: `W06 binding/resolution row or portfolio does not match ${candidate.observationId}.`,
      };
    }
    const bindingClaimsResolved = binding.status === 'RESOLVED' || binding.assessable === true;
    const resolutionClaimsResolved = resolution.state === 'RESOLVED';
    if (
      (candidate.state === 'RESOLVED' && (!bindingClaimsResolved || !resolutionClaimsResolved)) ||
      (candidate.state !== 'RESOLVED' && (bindingClaimsResolved || resolutionClaimsResolved))
    ) {
      return {
        ok: false,
        code: 'W06_IDENTITY_CONFLICT',
        message: `W06 state, binding, and resolution disagree for ${candidate.observationId}.`,
      };
    }
    if (routeItemsById.has(candidate.observationId)) {
      return { ok: false, code: 'W06_ROW_MISMATCH', message: `W06 coverage row ${candidate.observationId} is duplicated.` };
    }
    const raw = isRecord(candidate.raw) ? candidate.raw : null;
    if (raw === null || raw.portfolioRevision !== capture.revision) {
      return {
        ok: false,
        code: 'W06_CAPTURE_MISMATCH',
        message: `W06 coverage row ${candidate.observationId} must carry the exact captured portfolio revision ${capture.revision}.`,
      };
    }
    routeItemsById.set(candidate.observationId, candidate);
  }

  const projectedById = new Map<string, CapturedHoldingRow>();
  for (const row of projected.rows) {
    if (projectedById.has(row.rowId)) {
      return { ok: false, code: 'W06_ROW_MISMATCH', message: `W06 projected row ${row.rowId} is duplicated.` };
    }
    projectedById.set(row.rowId, row);
  }

  const identities: W13CaptureIdentity[] = [];
  for (let index = 0; index < holdings.length; index += 1) {
    const holding = holdings[index]!;
    const observationId = captureRowId(capture.portfolioId, index);
    const routeItem = routeItemsById.get(observationId);
    const row = projectedById.get(observationId);
    if (routeItem === undefined || row === undefined) {
      return {
        ok: false,
        code: 'W06_ROW_MISMATCH',
        message: `W06 has no unique exact holding observation ${observationId}.`,
      };
    }

    const captured = captureD114Identity(holding);
    const companyId = nonBlankString(holding.companyId) ?? '';
    const storedSecurityId = row.diagnostics?.storedSecurityId ?? null;
    if (
      captured.malformed ||
      row.rowId !== observationId ||
      row.companyId !== companyId ||
      storedSecurityId !== captured.securityId
    ) {
      return {
        ok: false,
        code: 'W06_IDENTITY_CONFLICT',
        message: `W06 companyId or stored D114 securityId does not match exact W09 row ${observationId}.`,
      };
    }

    const explicit = explicitCaptureSegment(holding);
    if (explicit.malformed) {
      return { ok: false, code: 'W06_IDENTITY_CONFLICT', message: `Capture exchange fields conflict for ${observationId}.` };
    }

    if (row.identityResolved === true) {
      const normalizedRow: RecordValue = {
        rowId: row.rowId,
        companyId: row.companyId,
        securityId: row.securityId ?? null,
        storedSecurityId,
        exchangeSegment: row.exchangeSegment ?? null,
        category: 'STATUS_UNREADABLE',
        diagnostics: row.diagnostics ?? null,
      };
      const resolved = resolvedListingSegment(normalizedRow, holding);
      if (!resolved.ok) {
        return { ok: false, code: 'W06_IDENTITY_CONFLICT', message: `${observationId}: ${resolved.message}` };
      }
      identities.push({
        rowId: w13PositionLabel(holding, index),
        companyId,
        securityId: captured.securityId,
        exchangeSegment: resolved.segment,
        identityResolved: true,
        listingId: resolved.listingId,
      });
      continue;
    }

    if (
      row.identityResolved !== false ||
      row.securityId !== null ||
      row.exchangeSegment !== null ||
      row.diagnostics?.identityState === 'RESOLVED' ||
      routeItem.state === 'RESOLVED'
    ) {
      return {
        ok: false,
        code: 'W06_IDENTITY_CONFLICT',
        message: `W06 unresolved row ${observationId} carries conflicting resolved identity fields.`,
      };
    }

    identities.push({
      rowId: w13PositionLabel(holding, index),
      companyId,
      securityId: captured.securityId,
      exchangeSegment: null,
      identityResolved: false,
      listingId: null,
    });
  }

  return { ok: true, identities };
}

/**
 * Joins W06 identity rows to W09 holdings by the canonical one-based holding observation ID.
 *
 * A capture-bound W06 revision report is preferred. The retained raw W06 coverage route is also
 * accepted: its resolved bindings are revalidated by the Coverage-to-W06 adapter, every in-scope
 * raw row must carry the exact portfolio revision, and its row/company/D114 identity must match
 * the exact W09 holding. Without either W06 source, existing W13 behavior is retained for an
 * explicit, valid capture exchange; a missing/invalid exchange remains unresolved. Unresolved W06
 * rows never lend an exchange segment to W13.
 */
export function projectW06IdentityToW13Capture(params: {
  readonly capture: CapturedRevisionRef;
  readonly holdings: readonly RecordValue[];
  readonly w06Report?: unknown;
  readonly w06CoverageReport?: unknown;
}): W13W06IdentityHandoffOutcome {
  const captureCheck = validateCapturedRevisionRef(params.capture);
  if (!captureCheck.ok) {
    return { ok: false, code: 'CAPTURE_REF_INCOMPLETE', message: captureCheck.message };
  }
  if (!Array.isArray(params.holdings) || params.holdings.length === 0) {
    return { ok: false, code: 'W06_ROW_MISMATCH', message: 'The exact W09 capture must contain a non-empty holdings array.' };
  }
  if (!params.holdings.every(isRecord)) {
    return { ok: false, code: 'W06_ROW_MISMATCH', message: 'Every exact W09 capture holding must be an object.' };
  }

  if (params.w06Report !== undefined && params.w06CoverageReport !== undefined) {
    return {
      ok: false,
      code: 'W06_REPORT_MALFORMED',
      message: 'Supply either a W06 revision report or raw W06 identity coverage, not both.',
    };
  }
  if (params.w06CoverageReport !== undefined) {
    return projectW06CoverageToW13Capture(params.capture, params.holdings, params.w06CoverageReport);
  }

  let rowsById: Map<string, RecordValue> | null = null;
  if (params.w06Report !== undefined) {
    if (
      !isRecord(params.w06Report) ||
      params.w06Report.schema !== DHAN_REVISION_COVERAGE_SCHEMA ||
      !Array.isArray(params.w06Report.identities) ||
      !isRecord(params.w06Report.totals) ||
      params.w06Report.totals.rows !== params.w06Report.identities.length
    ) {
      return {
        ok: false,
        code: 'W06_REPORT_MALFORMED',
        message: 'W06 input must be a complete iips.w06.dhan-revision-coverage/v1 report.',
      };
    }
    const reportCapture = parseCaptureRef(params.w06Report.capture);
    if (reportCapture === null || !sameCaptureRef(reportCapture, params.capture)) {
      return {
        ok: false,
        code: 'W06_CAPTURE_MISMATCH',
        message: 'W06 report portfolioId, revision, provenanceDigest, and capturedAt must exactly match the W09 capture.',
      };
    }
    if (params.w06Report.identities.length !== params.holdings.length) {
      return {
        ok: false,
        code: 'W06_ROW_MISMATCH',
        message: 'W06 report row count does not match the exact W09 capture holdings count.',
      };
    }
    rowsById = new Map<string, RecordValue>();
    for (const candidate of params.w06Report.identities) {
      if (!isRecord(candidate) || typeof candidate.rowId !== 'string' || candidate.rowId.trim() === '') {
        return { ok: false, code: 'W06_REPORT_MALFORMED', message: 'Every W06 identity row needs a rowId.' };
      }
      if (rowsById.has(candidate.rowId)) {
        return { ok: false, code: 'W06_ROW_MISMATCH', message: `W06 identity row ${candidate.rowId} is duplicated.` };
      }
      rowsById.set(candidate.rowId, candidate);
    }
  }

  const identities: W13CaptureIdentity[] = [];
  for (let index = 0; index < params.holdings.length; index += 1) {
    const holding = params.holdings[index]!;
    const rowId = w13PositionLabel(holding, index);
    const explicit = explicitCaptureSegment(holding);
    if (explicit.malformed) {
      if (rowsById !== null) {
        return { ok: false, code: 'W06_IDENTITY_CONFLICT', message: `Capture exchange fields conflict for ${captureRowId(params.capture.portfolioId, index)}.` };
      }
      identities.push({
        rowId,
        companyId: typeof holding.companyId === 'string' ? holding.companyId : '',
        securityId: captureD114Identity(holding).securityId,
        exchangeSegment: null,
        identityResolved: false,
        listingId: null,
      });
      continue;
    }

    const securityId = captureD114Identity(holding).securityId;
    const companyId = typeof holding.companyId === 'string' ? holding.companyId : '';
    if (rowsById === null) {
      identities.push({
        rowId,
        companyId,
        securityId,
        exchangeSegment: explicit.segment,
        ...(explicit.segment === null ? { identityResolved: false } : {}),
        listingId: null,
      });
      continue;
    }

    const observationId = captureRowId(params.capture.portfolioId, index);
    const w06Row = rowsById.get(observationId);
    if (w06Row === undefined) {
      return {
        ok: false,
        code: 'W06_ROW_MISMATCH',
        message: `W06 report has no exact holding observation ${observationId}.`,
      };
    }

    const category = w06Row.category;
    if (typeof category !== 'string') {
      return { ok: false, code: 'W06_REPORT_MALFORMED', message: `W06 row ${observationId} has no coverage category.` };
    }
    const diagnostics = isRecord(w06Row.diagnostics) ? w06Row.diagnostics : null;
    const identityState = nonBlankString(diagnostics?.identityState);
    const unresolved = category === 'IDENTITY_UNRESOLVED';

    if (unresolved) {
      if (identityState === 'RESOLVED' || w06Row.exchangeSegment !== null || w06Row.securityId !== null) {
        return { ok: false, code: 'W06_IDENTITY_CONFLICT', message: `W06 unresolved row ${observationId} carries resolved identity fields.` };
      }
      identities.push({
        rowId,
        companyId,
        securityId,
        exchangeSegment: null,
        identityResolved: false,
        listingId: null,
      });
      continue;
    }

    if (identityState !== 'RESOLVED') {
      return { ok: false, code: 'W06_IDENTITY_CONFLICT', message: `W06 row ${observationId} is not explicitly RESOLVED.` };
    }
    const resolved = resolvedListingSegment(w06Row, holding);
    if (!resolved.ok) {
      return { ok: false, code: 'W06_IDENTITY_CONFLICT', message: `${observationId}: ${resolved.message}` };
    }
    identities.push({
      rowId,
      companyId,
      securityId,
      exchangeSegment: resolved.segment,
      identityResolved: true,
      listingId: resolved.listingId,
    });
  }

  return { ok: true, identities };
}
