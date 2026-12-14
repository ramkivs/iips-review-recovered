/**
 * W13 — per-position valuation and coverage from qualified observations.
 *
 * Read-only, fail-closed, IRR-only. Given one exact captured portfolio revision and its
 * holdings, this module values each active position from a QUALIFIED observation (a quote
 * with a GOOD freshness verdict) and classifies every position explicitly. The broker-stored
 * `currentPrice` / `marketValue` on a holding are revision facts, never treated as observed
 * quotes: they are reported alongside, but never promoted.
 *
 * Rules of record (W12/GD-4 bounded; open W12 decisions are NOT invented here):
 *
 *   - A position is VALUED only when (a) its stored D114 identity resolves, (b) exactly one
 *     read-only quote read returns a quote, and (c) exactly one read-only freshness read
 *     returns verdict GOOD with eligibleForUse. STALE / UNAVAILABLE / UNKNOWN / unreadable
 *     are named non-valued classes — a stale price is never used under a concession because
 *     no W12 decision authorises one.
 *   - marketValue is recomputed independently: quantity × ltp, rounded to 2 decimals. The
 *     stored marketValue is carried separately and any divergence is reported, not hidden.
 *   - Currency comes from the quote. Aggregation across positions with DIFFERENT currencies
 *     produces NO single portfolio total (mixed currencies are never summed); per-currency
 *     totals are reported instead.
 *   - Unvalued positions contribute UNKNOWN value — never zero. Portfolio coverage is
 *     reported against the stored total of active positions (a labelled revision fact) and
 *     the observed total is marked partial whenever any active position is unvalued.
 *   - The report is bound to the exact captured revision (portfolioId + revision +
 *     provenanceDigest + capturedAt); a missing digest fails closed before any read.
 *   - Deterministic: input order is preserved, one reader call per resolved identity
 *     (shared across positions of the same security), clock injected.
 *
 * No live vendor request is made by this module: the readers are injected, read-only, and
 * are called exactly once per resolved identity. No retry, no refresh, no write.
 */
import {
  MAX_COVERAGE_ROWS,
  validateCapturedRevisionRef,
  type CapturedRevisionRef,
  type RevisionCoverageReaders,
} from '../market-data/dhanRevisionCoverage';
import { formatCanonicalDhanIdentityKey, validateCanonicalDhanIdentity } from '../market-data/dhanCanonicalIdentity';

export const POSITION_VALUATION_SCHEMA = 'iips.w13.position-valuation/v1';

/** One holding of the captured revision, as the valuation module consumes it. */
export interface PositionValuationInput {
  readonly rowId: string;
  readonly companyId: string;
  /** Must be present for a resolved quote scope; absence is unresolved, never defaulted to NSE. */
  readonly exchangeSegment?: 'NSE_EQ' | 'BSE_EQ';
  /** The stored D114 identity; null/absent/invalid means unresolved (W04) — no data call. */
  readonly securityId?: string | null;
  readonly quantity: number;
  /** Broker-stored revision facts — reported, never promoted to observed. */
  readonly storedCurrentPrice: number;
  readonly storedMarketValue: number;
  readonly storedWeightPercentage: number;
  readonly active: boolean;
}

/** Per-position valuation status — a closed vocabulary; every position gets exactly one. */
export type PositionValuationStatus =
  | 'VALUED' // qualified observation (resolved identity + quote + GOOD freshness) valued it
  | 'IDENTITY_UNRESOLVED' // no stored canonical identity; no market-data call made
  | 'OBSERVATION_UNREADABLE' // quote or freshness read failed (non-identity cause)
  | 'OBSERVATION_MISSING' // quote absent (null quote) — stored price NOT used as observed
  | 'NOT_VALUED_STALE' // observation exists but verdict STALE; no concession authorised
  | 'NOT_VALUED_UNAVAILABLE' // verdict UNAVAILABLE (or unrecognised verdict, never promoted)
  | 'NOT_VALUED_UNKNOWN' // verdict UNKNOWN = no observation exists
  | 'NOT_VALUED_STATUS_UNREADABLE' // freshness status could not be read; never treated as fresh
  | 'POSITION_INACTIVE'; // inactive holding: excluded from totals, counted

/** The qualified observation used for a valued position — full provenance retained. */
export interface QualifiedObservation {
  readonly securityId: string;
  readonly quoteCurrency: string;
  readonly ltp: number;
  /** Provider observation timestamp, when IPD supplied one. */
  readonly asOf: string | null;
  readonly receivedAt: string | null;
  readonly evaluatedAt: string | null;
  readonly freshnessVerdict: string;
  readonly providerQualification: string | null;
  readonly lineageHash: string | null;
  readonly sourceClassification: string | null;
}

export interface ValuedPosition {
  readonly rowId: string;
  readonly securityId: string;
  readonly status: 'VALUED';
  readonly quantity: number;
  /** Independently recomputed: quantity × ltp, 2 decimals. */
  readonly observedMarketValue: number;
  readonly currency: string;
  readonly observation: QualifiedObservation;
  /** Stored revision facts, carried separately; never used as the observed price. */
  readonly storedCurrentPrice: number;
  readonly storedMarketValue: number;
  readonly storedWeightPercentage: number;
  /** |observed − stored|, when both exist; reported, never reconciled away. */
  readonly storedDivergence: number | null;
  /**
   * `DUV-6` PRIMARY weight: this row's share of the observed valued subtotal, 2 dp.
   * Null when currencies are mixed (no cross-currency share exists) or the subtotal is 0.
   * Published BESIDE `storedWeightPercentage`, never in place of it.
   */
  readonly observedShareOfValuedPct: number | null;
  /** Why the observed share is absent. Null when it is present. */
  readonly observedShareSuppressionReason: 'MIXED_CURRENCIES' | 'NO_VALUED_SUBTOTAL' | null;
}

export interface UnvaluedPosition {
  readonly rowId: string;
  readonly securityId: string | null;
  readonly status: Exclude<PositionValuationStatus, 'VALUED'>;
  readonly quantity: number;
  /** Observed value is UNKNOWN — never zero. Null, not 0. */
  readonly observedMarketValue: null;
  readonly currency: null;
  readonly observation: QualifiedObservation | null;
  readonly storedCurrentPrice: number;
  readonly storedMarketValue: number;
  readonly storedWeightPercentage: number;
  readonly readError: {
    readonly code: string;
    readonly message: string;
    /** Boundary dispatch facts, when an observation request was refused or deliberately skipped. */
    readonly dispatched?: boolean;
    readonly notAttempted?: boolean;
  } | null;
  /** Always null: an unvalued row has no observed share. Declared so both row types agree. */
  readonly observedShareOfValuedPct: null;
  readonly observedShareSuppressionReason: 'NOT_VALUED';
}

export type PositionValuationEntry = ValuedPosition | UnvaluedPosition;

export interface PerCurrencyTotals {
  readonly currency: string;
  readonly valuedPositions: number;
  readonly observedMarketValue: number;
}

export interface PortfolioValuationTotals {
  readonly positions: number;
  readonly active: number;
  readonly inactive: number;
  readonly valued: number;
  readonly unvaluedActive: number;
  readonly identityUnresolved: number;
  /** Sum of observed market value, ONLY when all valued positions share one currency. */
  readonly observedMarketValueTotal: number | null;
  readonly perCurrency: readonly PerCurrencyTotals[];
  /** True when valued positions span more than one currency — no total is fabricated. */
  readonly mixedCurrencies: boolean;
  /** Stored total market value of active positions — a labelled revision fact (denominator). */
  readonly storedActiveMarketValue: number;
  readonly storedActiveWeightPct: number;
  /** Observed value / stored active total; null when nothing is valued. Never fabricated. */
  readonly observedCoverageOfStored: number | null;
  /** True whenever any active position is unvalued: the observed total is PARTIAL. */
  readonly observedTotalIsPartial: boolean;
  /**
   * `DUV-6` PRIMARY percentage: a valued row's share of the OBSERVED VALUED SUBTOTAL
   * (the sum of `observedMarketValue` over valued rows only), 2 dp.
   *
   * This is the pair D3 requires to be published side by side with `storedWeightPercentage`:
   * the observed share is what the portfolio is worth now; the stored percentage is the
   * revision's own weighting. `PositionValuationRow` carries both below.
   *
   * Null when nothing is valued, and null for EVERY row when currencies are mixed — the same
   * suppression `observedMarketValueTotal` uses, because a share of a subtotal that spans
   * currencies would divide across exchange rates that do not exist here.
   */
  readonly observedValuedSubtotal: number | null;
}

export interface PositionValuationReport {
  readonly schema: typeof POSITION_VALUATION_SCHEMA;
  /** The exact captured revision this report is bound to. */
  readonly capture: CapturedRevisionRef;
  /** Evaluation timestamp of THIS read (clock-injected). */
  readonly evaluatedAt: string;
  readonly positions: readonly PositionValuationEntry[];
  readonly totals: PortfolioValuationTotals;
  /**
   * Open W12 decisions this report does NOT resolve: the denominator policy beyond the
   * stored-total reference, stale-concession valuation, and value-weighting thresholds.
   */
  readonly openMethodologyDecisions: readonly string[];
}

export type MeasurePositionValuationOutcome =
  | { readonly ok: true; readonly report: PositionValuationReport }
  | { readonly ok: false; readonly code: string; readonly message: string };

// Every string below previously asserted that its question was UNDECIDED. D1, D2 and D3 were decided
// at policy level on 2026-12-08 (W12-METHODOLOGY-OWNER-DECISION-RECORD-2026-12-08), so for every W13
// report published after that date the old text was false - it told the reader the opposite of the
// governing record. What genuinely remains open is narrower and numeric: the denominator needs a
// completed measurement, the weighting rule needs a threshold number, and no stale concession exists
// to parameterise because none was granted.
// The array is still named OPEN_W13_METHODOLOGY_DECISIONS and still carries the open items, so the
// published schema key and its meaning (what this report cannot yet settle) are unchanged.
export const OPEN_W13_METHODOLOGY_DECISIONS: readonly string[] = [
  'W12 denominator policy for coverage (D1): DECIDED 2026-12-08 - the denominator is the full eligible portfolio population, and missing or stale valuation data is never excluded from it. What remains open is numeric, not methodological: an exact denominator requires every eligible row to carry a qualified valuation with a known exposure, so the stored active total is used here only as a labelled reference and this report publishes observedTotalIsPartial status.',
  'W12 stale-concession valuation (D2): DECIDED 2026-12-08 - no stale concession is granted. A STALE observation is never a qualified valuation, is never valued at a discount or at last trade, and remains in the eligible population with a null exposure. Nothing is open here: no stale price is used and no concession parameter exists to set.',
  'W12 value-weighting vs count-weighting (D3, GD-4): DECIDED 2026-12-08 - both weightings are published side by side and there is no silent switch between them. The numeric threshold at which one is preferred over the other remains UNSET because it must be derived from a complete actual-data distribution, which this report does not yet represent.',
] as const;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Values every position of one exact captured revision from qualified observations.
 * Read-only and deterministic; exactly one quote + one freshness call per resolved identity.
 */
export async function measurePositionValuation(
  capture: CapturedRevisionRef,
  positions: readonly PositionValuationInput[],
  readers: RevisionCoverageReaders,
): Promise<MeasurePositionValuationOutcome> {
  const refCheck = validateCapturedRevisionRef(capture);
  if (!refCheck.ok) return refCheck;

  if (!Array.isArray(positions)) {
    return { ok: false, code: 'MALFORMED_POSITIONS', message: 'positions must be an array.' };
  }
  if (positions.length > MAX_COVERAGE_ROWS) {
    return {
      ok: false,
      code: 'TOO_MANY_ROWS',
      message: `position count ${positions.length} exceeds the bound ${MAX_COVERAGE_ROWS}.`,
    };
  }

  const now = readers.now ?? (() => new Date());
  const entries: PositionValuationEntry[] = [];
  type ObservationReadResult =
    | QualifiedObservation
    | { readonly error: { readonly code: string; readonly message: string; readonly dispatched?: boolean; readonly notAttempted?: boolean } }
    | { readonly rateLimited: { readonly code: string; readonly message: string; readonly dispatched: true; readonly notAttempted: false } }
    | { readonly notAttempted: { readonly code: string; readonly message: string; readonly dispatched: false; readonly notAttempted: true } }
    | { readonly missing: { readonly code: string; readonly message: string } }
    | 'MISSING'
    | { readonly status: string | null; readonly unreadable: boolean; readonly error: { readonly code: string; readonly message: string } | null };
  // The identity is the complete D01 tuple, not securityId alone: the same ISIN on
  // different exchanges or under distinct company mappings is never cross-associated.
  const observationByIdentity = new Map<string, ObservationReadResult>();

  const readObservation = async (
    companyId: string,
    securityId: string,
    exchangeSegment: 'NSE_EQ' | 'BSE_EQ',
  ): Promise<ObservationReadResult> => {
    const identityKey = formatCanonicalDhanIdentityKey({ companyId, securityId, exchangeSegment });
    const cached = observationByIdentity.get(identityKey);
    if (cached !== undefined) return cached;
    const quote = await readers.readQuote({ companyId, securityId, exchangeSegment });
    // A read-wide stop means there is no quote observation to join; do not issue a separate
    // freshness read for this identity either. Preserve the rate-limit reason as the row result.
    const freshnessRead = !quote.ok && quote.notAttempted
      ? { ok: false as const, code: quote.code, message: quote.message }
      : await readers.readFreshness({
        domain: 'D01_QUOTES',
        companyId,
        exchangeSegment,
        securityId,
      });

    let result: ObservationReadResult;
    if (!quote.ok && quote.code === 'MISSING_QUOTE_DATA') {
      result = { missing: { code: quote.code, message: quote.message } };
    } else if (!quote.ok && quote.notAttempted && quote.code === 'RATE_LIMITED') {
      result = { notAttempted: { code: quote.code, message: quote.message, dispatched: false, notAttempted: true } };
    } else if (!quote.ok && quote.code === 'RATE_LIMITED') {
      result = { rateLimited: { code: quote.code, message: quote.message, dispatched: true, notAttempted: false } };
    } else if (!quote.ok) {
      result = {
        error: {
          code: quote.code,
          message: quote.message,
          ...(quote.dispatched !== undefined ? { dispatched: quote.dispatched } : {}),
          ...(quote.notAttempted !== undefined ? { notAttempted: quote.notAttempted } : {}),
        },
      };
    } else if (quote.view.quote === null || quote.view.quote === undefined) {
      result = 'MISSING';
    } else if (!freshnessRead.ok) {
      result = {
        status: null,
        unreadable: true,
        error: { code: freshnessRead.code, message: freshnessRead.message },
      };
    } else {
      const status = freshnessRead.status;
      const verdict = typeof status.verdict === 'string' ? status.verdict : null;
      const eligible = status.eligibleForUse === true && verdict === 'GOOD';
      if (!eligible) {
        result = { status: verdict, unreadable: false, error: null };
      } else {
        const q = quote.view.quote;
        result = {
          securityId,
          quoteCurrency: q.currency,
          ltp: q.ltp,
          asOf: quote.view.asOf,
          receivedAt: quote.view.receivedAt,
          evaluatedAt: quote.view.evaluatedAt,
          freshnessVerdict: verdict as string,
          providerQualification: quote.view.providerQualification,
          lineageHash: quote.view.provenance?.lineageHash ?? null,
          sourceClassification: quote.view.provenance?.sourceClassification ?? null,
        };
      }
    }
    observationByIdentity.set(identityKey, result);
    return result;
  };

  for (const position of positions) {
    if (
      !position ||
      typeof position !== 'object' ||
      typeof position.rowId !== 'string' ||
      position.rowId === '' ||
      !isFiniteNumber(position.quantity) ||
      !isFiniteNumber(position.storedCurrentPrice) ||
      !isFiniteNumber(position.storedMarketValue) ||
      !isFiniteNumber(position.storedWeightPercentage) ||
      typeof position.active !== 'boolean'
    ) {
      return { ok: false, code: 'MALFORMED_POSITIONS', message: 'every position needs rowId, numeric quantity/stored fields and an active flag.' };
    }

    const base = {
      rowId: position.rowId,
      quantity: position.quantity,
      storedCurrentPrice: position.storedCurrentPrice,
      storedMarketValue: position.storedMarketValue,
      storedWeightPercentage: position.storedWeightPercentage,
      // An unvalued row has no observed share by definition. Declared here so every row type
      // carries the field and a consumer never has to test for its presence.
      observedShareOfValuedPct: null as null,
      observedShareSuppressionReason: 'NOT_VALUED' as const,
    };

    if (!position.active) {
      entries.push({ ...base, securityId: typeof position.securityId === 'string' ? position.securityId : null, status: 'POSITION_INACTIVE', observedMarketValue: null, currency: null, observation: null, readError: null });
      continue;
    }

    const storedSecurityId = typeof position.securityId === 'string' ? position.securityId.trim() || null : null;
    const identity = validateCanonicalDhanIdentity(
      {
        companyId: position.companyId,
        securityId: position.securityId,
        exchangeSegment: position.exchangeSegment,
      },
      'quote',
    );
    if (!identity.ok) {
      // Missing or incoherent canonical identity is an identity gap, not a market-data gap.
      // Preserve any stored D114 value for diagnostics; exchangeSegment is never defaulted.
      entries.push({ ...base, securityId: storedSecurityId, status: 'IDENTITY_UNRESOLVED', observedMarketValue: null, currency: null, observation: null, readError: null });
      continue;
    }

    const { companyId, securityId, exchangeSegment } = identity;
    const observed = await readObservation(companyId, securityId, exchangeSegment);

    if (observed === 'MISSING') {
      entries.push({ ...base, securityId, status: 'OBSERVATION_MISSING', observedMarketValue: null, currency: null, observation: null, readError: null });
      continue;
    }
    if (typeof observed === 'object' && 'missing' in observed) {
      entries.push({ ...base, securityId, status: 'OBSERVATION_MISSING', observedMarketValue: null, currency: null, observation: null, readError: observed.missing });
      continue;
    }
    if (typeof observed === 'object' && 'notAttempted' in observed) {
      entries.push({ ...base, securityId, status: 'OBSERVATION_UNREADABLE', observedMarketValue: null, currency: null, observation: null, readError: observed.notAttempted });
      continue;
    }
    if (typeof observed === 'object' && 'rateLimited' in observed) {
      entries.push({ ...base, securityId, status: 'OBSERVATION_UNREADABLE', observedMarketValue: null, currency: null, observation: null, readError: observed.rateLimited });
      continue;
    }
    if (typeof observed === 'object' && 'status' in observed && 'unreadable' in observed) {
      const statusRead = observed as Extract<ObservationReadResult, { readonly unreadable: boolean }>;
      const verdict = statusRead.status;
      const status: PositionValuationStatus = statusRead.unreadable
        ? 'NOT_VALUED_STATUS_UNREADABLE'
        : verdict === 'STALE'
          ? 'NOT_VALUED_STALE'
          : verdict === 'UNKNOWN'
            ? 'NOT_VALUED_UNKNOWN'
            : 'NOT_VALUED_UNAVAILABLE'; // UNAVAILABLE or unrecognised — never promoted
      entries.push({ ...base, securityId, status, observedMarketValue: null, currency: null, observation: null, readError: statusRead.unreadable ? statusRead.error : null });
      continue;
    }
    if (typeof observed === 'object' && 'error' in observed) {
      entries.push({ ...base, securityId, status: 'OBSERVATION_UNREADABLE', observedMarketValue: null, currency: null, observation: null, readError: observed.error });
      continue;
    }

    // Qualified observation: value independently, keep stored facts separate.
    const observedMarketValue = round2(position.quantity * observed.ltp);
    const divergence = round2(Math.abs(observedMarketValue - position.storedMarketValue));
    entries.push({
      ...base,
      securityId,
      status: 'VALUED',
      observedMarketValue,
      currency: observed.quoteCurrency,
      observation: observed,
      storedDivergence: divergence,
      // Placeholder; assigned in the aggregation pass, where the subtotal exists.
      observedShareOfValuedPct: null,
      observedShareSuppressionReason: null,
    });
  }

  // Aggregation. Unvalued active positions contribute UNKNOWN (null), never zero.
  const activeEntries = entries.filter((entry) => entry.status !== 'POSITION_INACTIVE');
  const valued = entries.filter((entry): entry is ValuedPosition => entry.status === 'VALUED');
  const currencies = new Set(valued.map((entry) => entry.currency));
  const perCurrency: PerCurrencyTotals[] = [...currencies].sort().map((currency) => {
    const inCurrency = valued.filter((entry) => entry.currency === currency);
    return {
      currency,
      valuedPositions: inCurrency.length,
      observedMarketValue: round2(inCurrency.reduce((sum, entry) => sum + entry.observedMarketValue, 0)),
    };
  });
  const mixed = currencies.size > 1;
  const storedActiveMarketValue = round2(activeEntries.reduce((sum, entry) => sum + entry.storedMarketValue, 0));
  const storedActiveWeightPct = round2(activeEntries.reduce((sum, entry) => sum + entry.storedWeightPercentage, 0));
  // Null (unknown), never zero, when nothing is valued or currencies are mixed.
  const observedTotal = mixed || valued.length === 0 ? null : perCurrency[0].observedMarketValue;
  const observedCoverageOfStored = observedTotal !== null && storedActiveMarketValue > 0 ? round2((observedTotal / storedActiveMarketValue) * 100) : null;

  // D3 / DUV-6: the observed share is the PRIMARY weight and must be published BESIDE the
  // stored percentage, not instead of it.
  //
  // Numerator and denominator come from the SAME aggregation pass, so they share one
  // observation instant by construction. The subtotal is the sum over VALUED rows only -
  // that is what DUV-6 calls the observed valued subtotal - and it is deliberately NOT the
  // full eligible population's value, which does not exist while any active row is unvalued.
  //
  // Suppression matches `observedMarketValueTotal` exactly: mixed currencies produce no share
  // for any row, because the denominator would divide a rupee value by a subtotal spanning
  // currencies with no exchange rate behind it. Suppression is stated, never silent.
  const observedValuedSubtotal = mixed || valued.length === 0
    ? null
    : round2(valued.reduce((sum, entry) => sum + entry.observedMarketValue, 0));

  const shareOf = (entry: ValuedPosition): number | null => {
    if (observedValuedSubtotal === null || observedValuedSubtotal <= 0) return null;
    return round2((entry.observedMarketValue / observedValuedSubtotal) * 100);
  };

  // Build the published rows WITHOUT mutating. The row types are readonly by design, and the
  // first attempt assigned into them - which the strict replay-server typecheck rejected with
  // TS2540 while the plain `tsc --noEmit` target passed. A readonly violation caught by only
  // one of two typecheck targets is still a violation; the fields are derived here instead.
  //
  // `entries` order is preserved, so the report stays deterministic.
  const resolvedEntries: PositionValuationEntry[] = entries.map((entry) => {
    if (entry.status !== 'VALUED') return entry;
    const share = shareOf(entry);
    const reason: ValuedPosition['observedShareSuppressionReason'] =
      share !== null ? null : mixed ? 'MIXED_CURRENCIES' : 'NO_VALUED_SUBTOTAL';
    return { ...entry, observedShareOfValuedPct: share, observedShareSuppressionReason: reason };
  });

  const totals: PortfolioValuationTotals = {
    positions: entries.length,
    active: activeEntries.length,
    inactive: entries.length - activeEntries.length,
    valued: valued.length,
    unvaluedActive: activeEntries.length - valued.length,
    identityUnresolved: entries.filter((entry) => entry.status === 'IDENTITY_UNRESOLVED').length,
    observedMarketValueTotal: observedTotal,
    perCurrency,
    mixedCurrencies: mixed,
    storedActiveMarketValue,
    storedActiveWeightPct,
    observedCoverageOfStored,
    observedTotalIsPartial: activeEntries.length > valued.length,
    observedValuedSubtotal,
  };

  return {
    ok: true,
    report: {
      schema: POSITION_VALUATION_SCHEMA,
      capture,
      evaluatedAt: now().toISOString(),
      positions: resolvedEntries,
      totals,
      openMethodologyDecisions: OPEN_W13_METHODOLOGY_DECISIONS,
    },
  };
}
