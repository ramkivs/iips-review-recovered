/**
 * Portfolio valuation — the view contract (design §4.3, §5.2, §12, Appendix C).
 *
 * WHAT THIS MODULE IS
 *   A pure projection. It takes the W13 per-position report the engine already produced and
 *   composes the envelope the screen consumes. It performs NO valuation of its own, reads NO
 *   market data, and holds NO cache. Every number in its output is either copied from the
 *   report or is a count of rows.
 *
 * WHAT IT DELIBERATELY DOES NOT DO (this increment)
 *   - No rung 2 (`STORED_HOLDING_ROW`). `DUV-2` is undecided, so a row's exchange source is
 *     either `GOVERNED_LISTING` (supplied by the caller's governed resolution) or
 *     `UNRESOLVED`. There is no fallback branch and no default segment literal.
 *   - No weights of its own choosing. `DUV-12` is now DECIDED (2026-12-12) and the rule is
 *     applied here, but the basis is the design's, not an invention: see `composeWeights`.
 *   - No route, no UI, no readers. Composition and presentation only.
 *
 * THE FOUR RULES THIS MODULE EXISTS TO ENFORCE
 *
 *   1. THREE DIMENSIONS, NOT ONE (§12 / Appendix C). Valuation status, quote outcome and
 *      execution status are orthogonal. `RATE_LIMITED` lives on the quote outcome; it is
 *      never a valuation status. `NOT_ATTEMPTED` is an execution status; it is never a
 *      valuation status. Collapsing them loses the difference between "the vendor said no"
 *      and "we never asked".
 *
 *   2. NO STORED PRICE BECOMES AN OBSERVATION (B9a). `stored` is carried in its own block
 *      and every observed field is `null` unless the engine observed it.
 *
 *   3. P2 CARRIES ITS OWN INSTANT (P2-1). A `NOT_VALUED_STALE` row cannot currently retrieve
 *      its prior observation from the engine — `positionValuation.ts` discards it on that
 *      branch. The view therefore accepts the caller's captured observation for that row and
 *      preserves its original `asOf` verbatim. It is presented as `STALE_OBSERVATION`, a
 *      separate block from `observation`, so it cannot be mistaken for a current value and
 *      cannot reach a total.
 *
 *   4. `exchangeSource` IS NEVER DROPPED (C5). It is required on every row and counted in
 *      `rowsByExchangeSource`, which must sum to the row count. A missing classification is a
 *      contract error, never a default.
 *
 * Read-only and fail-closed: any incoherent input yields a typed refusal, never a
 * best-effort envelope.
 */

import { createHash } from 'node:crypto';

import type {
  PositionValuationEntry,
  PositionValuationReport,
  UnvaluedPosition,
} from './positionValuation';

/** Schema marker. A consumer that does not know this value must refuse the payload. */
export const PORTFOLIO_VALUATION_VIEW_SCHEMA = 'iips.portfolio-valuation-view/v1';

/**
 * Where a row's `exchangeSegment` came from (design §5.2, `DUV-2` decided 2026-12-11).
 *
 * Rung 2 (`STORED_HOLDING_ROW`) is a PRESENTATION-ONLY concession: it is what makes the screen
 * useful today, and it is the only source that is not a governed listing resolution. It is
 * labelled on every row it applies to, counted in `rowsByExchangeSource`, and disclosed.
 *
 * Containment (§5.2.1 C1-C5) is enforced by the type plus five tests, not by omission.
 */
export type ExchangeSource = 'GOVERNED_LISTING' | 'STORED_HOLDING_ROW' | 'UNRESOLVED';

/** The `exchangeSource` vocabulary, in reporting order: authoritative first. */
export const EXCHANGE_SOURCES: readonly ExchangeSource[] = [
  'GOVERNED_LISTING',
  'STORED_HOLDING_ROW',
  'UNRESOLVED',
];

/**
 * C1-C4 in one place: only a governed listing resolution is authoritative.
 *
 * `isAuthoritativeExchangeSource` is the single predicate every consumer must use. A rung-2
 * segment may never be treated as governed identity evidence (C3), may never influence W06,
 * W12, W13 or W20 acceptance (C4), and may not modify W13 identity resolution (C2) - all three
 * are consequences of this returning `false`.
 */
const AUTHORITATIVE_EXCHANGE_SOURCES: ReadonlySet<ExchangeSource> = new Set<ExchangeSource>(['GOVERNED_LISTING']);

export function isAuthoritativeExchangeSource(source: ExchangeSource): boolean {
  return AUTHORITATIVE_EXCHANGE_SOURCES.has(source);
}

/**
 * The execution status: did we even ask? (Appendix C)
 *
 * Derived, never invented. `NOT_REQUIRED` is reserved for rows the engine never called
 * market data for — unresolved identity or an inactive position.
 */
export type ExecutionStatus =
  | 'NOT_REQUIRED'
  | 'ATTEMPTED_AND_SERVED'
  | 'ATTEMPTED_AND_REFUSED'
  | 'ATTEMPTED_AND_ERROR'
  | 'NOT_ATTEMPTED';

export const EXECUTION_STATUSES: readonly ExecutionStatus[] = [
  'NOT_REQUIRED',
  'ATTEMPTED_AND_SERVED',
  'ATTEMPTED_AND_REFUSED',
  'ATTEMPTED_AND_ERROR',
  'NOT_ATTEMPTED',
];

/** The quote outcome dimension (boundary vocabulary plus the boundary's own failure code). */
export interface QuoteDimension {
  readonly outcome: 'CURRENT' | 'STALE' | 'UNAVAILABLE' | 'UNMAPPED' | 'MALFORMED_IDENTITY' | null;
  /** The boundary's failure code, e.g. `RATE_LIMITED`. Never a valuation status. */
  readonly failureCode: string | null;
  /** True only when the boundary stopped before dispatching this identity. */
  readonly notAttempted: boolean;
}

/**
 * A prior observation that is real but no longer eligible (design §7.2 P2).
 *
 * Separate from `observation` BY CONSTRUCTION. `asOf` is the provider's original instant and
 * is never rewritten to the read instant; if it is unknown the field is `null` and the row is
 * not presented as P2 at all.
 */
export interface StaleObservationView {
  readonly asOf: string;
  readonly ltp: number;
  readonly currency: string | null;
  readonly freshnessVerdict: string | null;
  readonly sourceClassification: string | null;
  readonly lineageHash: string | null;
  /** Always `false`: a stale observation is never eligible for current valuation. */
  readonly eligibleForCurrentValuation: false;
  /** Always `false`: no P2 value is ever summed. */
  readonly includedInObservedTotals: false;
}

/**
 * What the caller knows about one holding's exchange resolution.
 *
 * The ladder is applied HERE, in the view, so a caller cannot accidentally supply a rung-2
 * segment and have it treated as governed. The caller states the two facts it has; the view
 * decides the rung and the label.
 */
export interface HoldingExchangeResolution {
  /** The segment from a GOVERNED listing resolution, when one produced a segment. */
  readonly governedSegment: 'NSE_EQ' | 'BSE_EQ' | null;
  /**
   * The segment implied by the STORED holding row's `exchange` field (`'NSE' | 'BSE'`), when
   * the row carries one. Used ONLY when `governedSegment` is null - rung 2 never overrides
   * rung 1, and it is never authoritative.
   */
  readonly storedRowSegment?: 'NSE_EQ' | 'BSE_EQ' | null;
}

/**
 * One input row: the engine's position entry plus the two facts the engine does not carry —
 * the governed exchange resolution and (optionally) the prior observation for a stale row.
 */
export interface PortfolioValuationViewRowInput {
  readonly valuation: PositionValuationEntry;
  readonly exchange: HoldingExchangeResolution;
  /** Presentation-only identity labels the caller already holds. Never used for valuation. */
  readonly symbol?: string | null;
  readonly companyId?: string | null;
  readonly securityId?: string | null;
  readonly isin?: string | null;
  readonly sourceBroker?: string | null;
  readonly lineageDigest?: string | null;
  /**
   * The boundary's own entry for this identity, when the caller has one (Unit 3 readers).
   *
   * When supplied it is AUTHORITATIVE for the quote dimension: the boundary knows whether a
   * refusal was a rate limit or an ordinary failure, and re-deriving that from the valuation
   * status would be a guess. When absent, the dimension is derived from the status by the
   * normative Appendix C cross-tabulation.
   */
  readonly boundaryEntry?: {
    readonly outcome: string;
    readonly failureCode: string | null;
    readonly dispatched?: boolean;
    readonly notAttempted: boolean;
  } | null;
  /**
   * The prior observation for a `NOT_VALUED_STALE` row, supplied by the caller (P2-1
   * view-side composition). Ignored for every other status.
   */
  readonly staleObservation?: {
    readonly asOf: string | null;
    readonly ltp: number | null;
    readonly currency: string | null;
    readonly freshnessVerdict: string | null;
    readonly sourceClassification: string | null;
    readonly lineageHash: string | null;
  } | null;
}

/** Per-row projection. Every observed field is nullable and null means unknown. */
export interface PortfolioValuationRowView {
  /** Revision-scoped, ordinal-free key. Opaque; never a holding id. */
  readonly holdingKey: string;
  /** Positional. Changes when the revision changes. Never an identity. */
  readonly ordinal: number;
  readonly symbol: string | null;
  readonly companyId: string | null;
  readonly quantity: number;
  /** Stored revision facts. Never observed values. */
  readonly stored: {
    readonly currentPrice: number;
    readonly marketValue: number;
    readonly weightPct: number;
  };
  readonly identity: {
    readonly securityId: string | null;
    readonly exchangeSegment: 'NSE_EQ' | 'BSE_EQ' | null;
    readonly exchangeSource: ExchangeSource;
    readonly exchangeSourceAuthoritative: boolean;
  };
  readonly valuation: {
    readonly status: PositionValuationEntry['status'];
    readonly observedMarketValue: number | null;
    readonly currency: string | null;
    readonly ltp: number | null;
    /** The CURRENT qualified observation. Null for every non-valued row, by design. */
    readonly observation: {
      readonly asOf: string | null;
      readonly receivedAt: string | null;
      readonly freshnessVerdict: string;
      readonly sourceClassification: string | null;
      readonly lineageHash: string | null;
    } | null;
    /** P2: a real prior observation, not eligible now. Never merged with `observation`. */
    readonly staleObservation: StaleObservationView | null;
    readonly storedDivergence: number | null;
    readonly readError: {
      readonly code: string;
      readonly message: string;
      readonly dispatched?: boolean;
      readonly notAttempted?: boolean;
    } | null;
  };
  readonly quote: QuoteDimension;
  readonly execution: { readonly status: ExecutionStatus };
  /** `DUV-12` weights for this row. Always present; the observed share may be `null`. */
  readonly weights: RowWeights;
}

export interface RowsByExchangeSource {
  readonly exchangeSource: ExchangeSource;
  readonly authoritative: boolean;
  readonly rows: number;
  readonly valued: number;
}

export interface PortfolioValuationViewTotals {
  readonly positions: number;
  readonly active: number;
  readonly inactive: number;
  readonly valued: number;
  readonly unvaluedActive: number;
  readonly identityUnresolved: number;
  /** `null` when nothing is valued or currencies are mixed — never a fabricated zero. */
  readonly observedMarketValue: number | null;
  readonly observedTotalIsPartial: boolean;
  readonly partialMarker: 'PARTIAL' | null;
  readonly perCurrency: readonly { readonly currency: string; readonly valuedPositions: number; readonly observedMarketValue: number }[];
  readonly mixedCurrencies: boolean;
  /** A labelled revision fact: the denominator, not a valuation. */
  readonly storedActiveMarketValue: number;
  readonly storedActiveWeightPct: number;
  /** A labelled reference. Never called "coverage" in presentation. */
  readonly observedCoverageOfStoredPct: number | null;
  /** P2 population size. A count only — never a monetary total. */
  readonly staleObservationCount: number;
}

/**
 * W13 status-based coverage breakdown consumed by W17 mode selection (`selectPortfolioMode`).
 *
 * Every active position falls into exactly one bucket below, so the nine counts after
 * `activePositions` sum to `activePositions`. `staleObservations` counts ALL rows whose engine
 * status is `NOT_VALUED_STALE` (unlike `totals.staleObservationCount`, which counts only rows that
 * also carry a non-null P2 `staleObservation` block). `notAttemptedObservations` isolates
 * `OBSERVATION_UNREADABLE` rows that both the boundary and engine recorded as skipped
 * (`notAttempted: true`, e.g. after a read-wide rate-limit stop), so they are never labelled
 * unavailable.
 */
export interface PortfolioValuationCoverage {
  readonly activePositions: number;
  readonly valuedPositions: number;
  readonly unresolvedIdentity: number;
  readonly staleObservations: number;
  readonly unavailableObservations: number;
  readonly unknownObservations: number;
  readonly unreadableStatus: number;
  readonly missingObservations: number;
  readonly unreadableObservations: number;
  readonly notAttemptedObservations: number;
}

/**
 * Why a row carries no observed share. A closed vocabulary, so a consumer cannot invent one.
 */
export type WeightSuppressionReason =
  /** The row was not valued on this read, so it has no observed market value to divide. */
  | 'ROW_NOT_VALUED'
  /** The read spans more than one currency; a cross-currency share would have no meaning. */
  | 'MIXED_CURRENCIES'
  /** Nothing in the portfolio could be valued, so there is no subtotal to divide by. */
  | 'NO_VALUED_SUBTOTAL';

/**
 * One row's weights (`DUV-12`).
 *
 * `storedPct` is IPD's stored `weightPercentage`: a labelled revision fact, always available, and
 * the only weight that is complete (it covers the whole eligible portfolio, valued or not).
 *
 * `observedShareOfValuedPct` is `observedMarketValue / observedValuedSubtotal × 100`, on the
 * `OF_VALUED_SUBTOTAL` basis. Its denominator is **the valued subtotal, not the portfolio**, so:
 *   - it sums to 100 only over the VALUED rows;
 *   - an unvalued holding contributes NOTHING to the denominator (it is not silently counted as
 *     zero value, which would inflate every other row's share), and carries `null`, never `0`;
 *   - when currencies are mixed it is `null` for every row, because dividing across currencies
 *     would produce a number with no exchange rate behind it.
 *
 * The numerator and the denominator come from the SAME engine report, so they share one
 * observation instant by construction; `asOf` is carried below so a consumer can prove it.
 *
 * WHICH IS PRIMARY (`DUV-6`, decided 2026-12-12). `observedShareOfValuedPct` is the PRIMARY
 * percentage: it is what the portfolio is worth now. `storedPct` is retained as SECONDARY
 * comparison information — the revision's own weighting, shown beside it. Both are labelled in the
 * UI so neither can be read as the other. "Primary" is a presentation decision and is reflected in
 * how the panel renders them; the payload keeps both as equally-named fields with no hierarchy
 * implied, because a consumer that wants the stored figure is not making an error.
 *
 * DISPLAY PRECISION (`DUV-13`, decided 2026-12-12). Both are displayed at exactly 2 dp. The values
 * here keep full calculated precision; the rounding happens in the presentation layer only.
 */
export interface RowWeights {
  readonly storedPct: number;
  readonly observedShareOfValuedPct: number | null;
  readonly basis: 'OF_VALUED_SUBTOTAL';
  /** Why the observed share is absent. `null` when it is present. */
  readonly suppressionReason: WeightSuppressionReason | null;
}

/** The envelope-level weights block: the basis, the denominator, and its provenance. */
export interface PortfolioValuationWeights {
  readonly basis: 'OF_VALUED_SUBTOTAL';
  /** The exact denominator used, copied from the engine. `null` when nothing is valued or mixed. */
  readonly observedValuedSubtotal: number | null;
  readonly currency: string | null;
  readonly mixedCurrencies: boolean;
  /** The instant the numerator and denominator both come from. */
  readonly asOf: string | null;
  /**
   * The sum of the per-row shares at full calculated precision (4 dp). This is the INTERNAL
   * figure; it is not what the user sees, because the column is displayed at 2 dp (`DUV-13`).
   */
  readonly publishedShareSumPct: number;
  /**
   * `DUV-13`: the decimal places the UI displays. Every weight — per row and total — is rendered
   * at exactly this precision; the underlying values keep full precision.
   */
  readonly displayPrecisionPct: 2;
  /**
   * The sum of the per-row shares EACH ROUNDED TO `displayPrecisionPct` — i.e. the number a user
   * gets by adding up the column as displayed. Published so the residual below is checkable
   * against what is actually on screen rather than against an invisible 4 dp column.
   */
  readonly displayedShareSumPct: number;
  /**
   * `displayedShareSumPct - 100`, at displayed precision: the residual left by per-row rounding,
   * expressed on the same basis the user reads. Negative when the column sums just short of 100.
   *
   * Individual weights are NEVER adjusted to force this to zero (`DUV-13`): nudging rows to make a
   * tidy total would make each row disagree with its own numerator, and the residual is the honest
   * report of what the rounding actually cost.
   */
  readonly roundingResidualPct: number;
}

export interface PortfolioValuationView {
  readonly schema: typeof PORTFOLIO_VALUATION_VIEW_SCHEMA;
  readonly capture: PositionValuationReport['capture'];
  readonly evaluatedAt: string;
  readonly providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED';
  readonly totals: PortfolioValuationViewTotals;
  readonly coverage: PortfolioValuationCoverage;
  readonly rowsByExchangeSource: readonly RowsByExchangeSource[];
  readonly rows: readonly PortfolioValuationRowView[];
  /**
   * Portfolio weights (`DUV-12`, decided 2026-12-12).
   *
   * Two bases are published SIDE BY SIDE and never switched between (W12 D3): the stored
   * revision weight and the observed share of the valued subtotal. Neither is silently preferred.
   */
  readonly weights: PortfolioValuationWeights;
  /** `DUV-2` decided: the three-rung ladder is implemented and labelled. */
  readonly exchangeLadder: 'GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED';
  /**
   * Disagreements between the engine's classification and the boundary's own account.
   *
   * Empty on every coherent read. A non-empty array is NOT an error status: the envelope is
   * still served, and the disagreement is exposed rather than smoothed. That is the P2-2
   * decision (see `P2_2_PRECEDENCE`).
   */
  readonly consistencyErrors: readonly ConsistencyError[];
  /** Open methodology decisions carried forward verbatim from the engine. */
  readonly openMethodologyDecisions: readonly string[];
}

/**
 * P2-2 — which source governs which dimension, decided 2026-12-11.
 *
 * The engine's classification and the boundary's account can disagree in one specific way:
 * the boundary reports `notAttempted` for an identity the engine nonetheless classified (for
 * example, a batch that stopped on a rate limit after a quote was cached). Appendix C fixes
 * what must then be true, and the two sources do not each get a vote on the same question.
 *
 *   - The BOUNDARY governs EXECUTION STATUS. It is the only component that knows whether a
 *     request was issued. `notAttempted: true` therefore means `NOT_ATTEMPTED`, always.
 *   - The ENGINE governs VALUATION OUTCOME. It is the only component that knows whether a
 *     qualified observation existed. Its status is carried through untouched.
 *   - Appendix C's invariant `NOT_ATTEMPTED ⟹ NOT_VALUED_UNKNOWN` is then ENFORCED, not
 *     merely hoped for.
 *
 * Because the engine's status is not overwritten, enforcing the invariant and surfacing a
 * disagreement are the same act: a `NOT_ATTEMPTED` row whose engine status is anything other
 * than `NOT_VALUED_UNKNOWN` is reported as a `CONSISTENCY_VIOLATION`. Nothing is silently
 * reclassified in either direction.
 */
export const P2_2_PRECEDENCE = Object.freeze({
  executionStatus: 'BOUNDARY_NOT_ATTEMPTED',
  valuationOutcome: 'ENGINE_CLASSIFICATION',
  invariant: 'NOT_ATTEMPTED_IMPLIES_NOT_VALUED_UNKNOWN',
  onDisagreement: 'SURFACE_AS_CONSISTENCY_ERROR',
} as const);

/** One disagreement between the two sources. Explicit, never a silent correction. */
export interface ConsistencyError {
  readonly code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE';
  /** The row this concerns, by its revision-scoped key. */
  readonly holdingKey: string;
  readonly ordinal: number;
  readonly engineValuationStatus: PositionValuationEntry['status'];
  readonly executionStatus: ExecutionStatus;
  readonly detail: string;
}

export type PortfolioValuationViewOutcome =
  | { readonly ok: true; readonly view: PortfolioValuationView }
  | { readonly ok: false; readonly code: string; readonly message: string };

/* ------------------------------------------------------------------------------------- *
 * holdingKey
 * ------------------------------------------------------------------------------------- */

/**
 * The identifying fields that feed `holdingKey`, in a fixed order (design §4.3.2).
 *
 * Order matters: the key must be stable for one revision, so the serialisation is explicit
 * rather than relying on object key order.
 */
function canonicalHoldingSerialisation(input: PortfolioValuationViewRowInput, revision: number): string {
  const fields = [
    `revision=${revision}`,
    `symbol=${input.symbol ?? ''}`,
    `companyId=${input.companyId ?? ''}`,
    `isin=${input.isin ?? ''}`,
    `securityId=${input.securityId ?? ''}`,
    `exchangeSegment=${resolveExchangeLadder(input.exchange).exchangeSegment ?? ''}`,
    `exchangeSource=${exchangeSourceFor(input)}`,
    `sourceBroker=${input.sourceBroker ?? ''}`,
    `lineageDigest=${input.lineageDigest ?? ''}`,
    `quantity=${input.valuation.quantity}`,
  ];
  return fields.join('\u001f');
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/**
 * Computes revision-scoped, ordinal-free holding keys and disambiguates collisions.
 *
 * Two lots of the same security with identical quantity, cost basis and lineage produce the
 * SAME fingerprint. That is detected here, not assumed away: the collision is resolved with a
 * `lotDisambiguator` derived from the row's ordinal WITHIN THIS REVISION. Because the
 * revision is part of the fingerprint, a disambiguator can never link two revisions.
 *
 * The disambiguator is only appended when a collision actually occurs, so a non-colliding row
 * keeps a key that does not depend on its position at all.
 */
export function computeHoldingKeys(
  inputs: readonly PortfolioValuationViewRowInput[],
  revision: number,
): readonly string[] {
  const fingerprints = inputs.map((input) => sha256(canonicalHoldingSerialisation(input, revision)));

  // How many rows share each fingerprint. A collision is a fact about the rows, not about
  // their order, so it is detected across the whole set before any key is emitted.
  const occurrences = new Map<string, number>();
  for (const fingerprint of fingerprints) {
    occurrences.set(fingerprint, (occurrences.get(fingerprint) ?? 0) + 1);
  }

  return fingerprints.map((fingerprint, index) => {
    const base = `r${revision}:sha256:${fingerprint}`;
    // A unique row keeps an ordinal-free key, so reordering cannot change it. Only rows that
    // genuinely collide carry the ordinal-derived disambiguator — and then EVERY member of
    // the collision carries one, so no lot is silently the "primary" one.
    return (occurrences.get(fingerprint) ?? 0) > 1 ? `${base}:lot${index}` : base;
  });
}

/* ------------------------------------------------------------------------------------- *
 * Dimension derivation (Appendix C)
 * ------------------------------------------------------------------------------------- */

/**
 * Applies the `DUV-2` ladder. Rung 1 wins unconditionally; rung 2 is consulted only when
 * rung 1 produced nothing; `UNRESOLVED` when neither did.
 *
 * `exchangeSegmentFor` returns the segment the row should be quoted with, which is `null`
 * exactly for `UNRESOLVED` — so an unresolved row cannot carry a segment and a resolved row
 * cannot lack one.
 */
export function resolveExchangeLadder(input: HoldingExchangeResolution): {
  readonly exchangeSource: ExchangeSource;
  readonly exchangeSegment: 'NSE_EQ' | 'BSE_EQ' | null;
} {
  if (input.governedSegment !== null) {
    // Rung 1: the only authoritative source. Rung 2 is never even consulted.
    return { exchangeSource: 'GOVERNED_LISTING', exchangeSegment: input.governedSegment };
  }
  if (input.storedRowSegment !== null && input.storedRowSegment !== undefined) {
    return { exchangeSource: 'STORED_HOLDING_ROW', exchangeSegment: input.storedRowSegment };
  }
  return { exchangeSource: 'UNRESOLVED', exchangeSegment: null };
}

function exchangeSourceFor(input: PortfolioValuationViewRowInput): ExchangeSource {
  return resolveExchangeLadder(input.exchange).exchangeSource;
}

/**
 * Derives the quote outcome and execution status from the valuation entry alone.
 *
 * There is no separate quote read in this increment: the engine's status IS the consequence
 * of the boundary's behaviour, so the two dimensions are derived from it by the normative
 * cross-tabulation in Appendix C. When the readers land (Unit 3) they will pass the boundary
 * entry through instead, and this function is the single place that changes.
 */
function deriveDimensions(entry: PositionValuationEntry): {
  readonly quote: QuoteDimension;
  readonly execution: ExecutionStatus;
} {
  // A valued entry is the only member WITHOUT a `readError` field, and its status is the
  // literal `VALUED`. Narrowing first keeps the rest of the switch exhaustive over
  // `UnvaluedPosition` and lets every branch read `readError` honestly.
  if (entry.status === 'VALUED') {
    return {
      quote: { outcome: 'CURRENT', failureCode: null, notAttempted: false },
      execution: 'ATTEMPTED_AND_SERVED',
    };
  }

  const readErrorCode: string | null = entry.readError?.code ?? null;

  switch (entry.status) {
    case 'NOT_VALUED_STALE':
      return {
        quote: { outcome: 'STALE', failureCode: null, notAttempted: false },
        execution: 'ATTEMPTED_AND_SERVED',
      };
    case 'OBSERVATION_MISSING':
      // Served, but the envelope carried no quote. Never a substituted stored price.
      return {
        quote: { outcome: 'UNAVAILABLE', failureCode: readErrorCode, notAttempted: false },
        execution: 'ATTEMPTED_AND_ERROR',
      };
    case 'NOT_VALUED_UNAVAILABLE':
      return {
        quote: { outcome: 'UNAVAILABLE', failureCode: readErrorCode, notAttempted: false },
        execution: executionFromReadError(entry.readError),
      };
    case 'NOT_VALUED_UNKNOWN':
      // No observation exists. If nothing was asked, execution says so — and Appendix C
      // requires NOT_ATTEMPTED to imply NOT_VALUED_UNKNOWN, which holds here.
      return {
        quote: { outcome: null, failureCode: readErrorCode, notAttempted: readErrorCode === null },
        execution: readErrorCode === null ? 'NOT_ATTEMPTED' : executionFromReadError(entry.readError),
      };
    case 'NOT_VALUED_STATUS_UNREADABLE':
      return {
        quote: { outcome: 'UNAVAILABLE', failureCode: readErrorCode, notAttempted: false },
        execution: executionFromReadError(entry.readError),
      };
    case 'OBSERVATION_UNREADABLE':
      return {
        quote: { outcome: 'UNAVAILABLE', failureCode: readErrorCode, notAttempted: false },
        execution: executionFromReadError(entry.readError),
      };
    case 'IDENTITY_UNRESOLVED':
      // Zero data calls. The engine never asked, so the quote dimension is empty.
      return {
        quote: { outcome: null, failureCode: null, notAttempted: false },
        execution: 'NOT_REQUIRED',
      };
    case 'POSITION_INACTIVE':
      return {
        quote: { outcome: null, failureCode: null, notAttempted: false },
        execution: 'NOT_REQUIRED',
      };
    default: {
      // Unreachable for a closed union; fail closed rather than defaulting to "served".
      const unreachable: never = entry;
      throw new Error(`unhandled valuation status: ${JSON.stringify(unreachable)}`);
    }
  }
}

/**
 * Builds the quote dimension and execution status from the boundary's OWN entry.
 *
 * This is the honest path once Unit 3's readers are in the loop: a `RATE_LIMITED` refusal, an
 * unmapped identity and an ordinary unavailable read are three different facts, and only the
 * boundary can tell them apart. Returns `null` when no entry was supplied, so the caller falls
 * back to the normative cross-tabulation rather than to a guess.
 */
function dimensionsFromBoundaryEntry(
  entry: PortfolioValuationViewRowInput['boundaryEntry'],
): { readonly quote: QuoteDimension; readonly execution: ExecutionStatus } | null {
  if (entry === null || entry === undefined) return null;

  const outcome: QuoteDimension['outcome'] =
    entry.outcome === 'CURRENT' || entry.outcome === 'STALE' || entry.outcome === 'UNAVAILABLE' ||
    entry.outcome === 'UNMAPPED' || entry.outcome === 'MALFORMED_IDENTITY'
      ? entry.outcome
      : null;

  const execution: ExecutionStatus =
    entry.notAttempted
      ? 'NOT_ATTEMPTED'
      : entry.dispatched === false || entry.outcome === 'MALFORMED_IDENTITY'
        ? 'NOT_REQUIRED'
        : entry.failureCode === 'RATE_LIMITED'
          ? 'ATTEMPTED_AND_REFUSED'
          : outcome === 'CURRENT' || outcome === 'STALE'
            ? 'ATTEMPTED_AND_SERVED'
            : 'ATTEMPTED_AND_ERROR';

  return {
    quote: { outcome, failureCode: entry.failureCode, notAttempted: entry.notAttempted },
    execution,
  };
}

/** A refusal is a specific, named failure to dispatch — not a generic read error. */
function executionFromReadError(error: { readonly code: string; readonly dispatched?: boolean; readonly notAttempted?: boolean } | null): ExecutionStatus {
  if (error?.notAttempted === true) return 'NOT_ATTEMPTED';
  if (error?.dispatched === false) return 'NOT_REQUIRED';
  if (error?.code === 'RATE_LIMITED') return 'ATTEMPTED_AND_REFUSED';
  return 'ATTEMPTED_AND_ERROR';
}

/* ------------------------------------------------------------------------------------- *
 * P2-1 — view-side stale observation
 * ------------------------------------------------------------------------------------- */

/**
 * Builds the P2 block for a stale row, or `null` when it cannot be built honestly.
 *
 * DESIGN §7.2 requires a non-null `asOf`: "last observed" without an instant is not a fact.
 * So a stale row whose caller did not supply an instant degrades to having no P2 block at
 * all, rather than showing a value with no time attached.
 */
function buildStaleObservation(
  entry: UnvaluedPosition,
  supplied: PortfolioValuationViewRowInput['staleObservation'],
): StaleObservationView | null {
  if (entry.status !== 'NOT_VALUED_STALE') return null;
  if (supplied === null || supplied === undefined) return null;
  if (typeof supplied.asOf !== 'string' || supplied.asOf.trim() === '') return null;
  if (typeof supplied.ltp !== 'number' || !Number.isFinite(supplied.ltp)) return null;

  return {
    // Verbatim: the provider's own instant, never the read instant.
    asOf: supplied.asOf,
    ltp: supplied.ltp,
    currency: supplied.currency,
    freshnessVerdict: supplied.freshnessVerdict,
    sourceClassification: supplied.sourceClassification,
    lineageHash: supplied.lineageHash,
    eligibleForCurrentValuation: false,
    includedInObservedTotals: false,
  };
}

/* ------------------------------------------------------------------------------------- *
 * The projection
 * ------------------------------------------------------------------------------------- */

export function buildPortfolioValuationView(
  report: PositionValuationReport,
  inputs: readonly PortfolioValuationViewRowInput[],
): PortfolioValuationViewOutcome {
  if (!report || typeof report !== 'object') {
    return { ok: false, code: 'MALFORMED_REPORT', message: 'a valued report is required.' };
  }
  if (!Array.isArray(inputs) || inputs.length !== report.positions.length) {
    return {
      ok: false,
      code: 'ROW_COUNT_MISMATCH',
      message: 'every engine position needs exactly one view input, in the same order.',
    };
  }

  const revision = report.capture.revision;
  const holdingKeys = computeHoldingKeys(inputs, revision);
  /**
   * Rows BEFORE weights are attached. Weights depend on the finished observed values, and the
   * denominator must be computed from exactly the values published on these rows, so the two steps
   * are ordered rather than interleaved.
   */
  const rows: Omit<PortfolioValuationRowView, 'weights'>[] = [];
  const consistencyErrors: ConsistencyError[] = [];

  for (let index = 0; index < inputs.length; index += 1) {
    const input = inputs[index]!;
    const entry = input.valuation;
    if (entry !== report.positions[index]) {
      return {
        ok: false,
        code: 'ROW_MISMATCH',
        message: `view input ${index} does not carry the engine's position ${index}; order must be preserved.`,
      };
    }
    // The ladder is total over its inputs, so the only incoherence is a CALLER claiming a
    // governed segment that is not one of the two valid values. Failing closed here keeps a
    // malformed segment from being quoted.
    if (
      input.exchange.governedSegment !== null &&
      input.exchange.governedSegment !== 'NSE_EQ' &&
      input.exchange.governedSegment !== 'BSE_EQ'
    ) {
      return {
        ok: false,
        code: 'INCOHERENT_EXCHANGE_RESOLUTION',
        message: `row ${index}: a governed segment must be NSE_EQ or BSE_EQ, or null.`,
      };
    }

    const ladder = resolveExchangeLadder(input.exchange);
    const exchangeSource = ladder.exchangeSource;
    // The boundary's own account wins for EXECUTION; the engine's status is never overwritten.
    const dimensions = dimensionsFromBoundaryEntry(input.boundaryEntry) ?? deriveDimensions(entry);

    /**
     * P2-2 ENFORCEMENT.
     *
     * `NOT_ATTEMPTED` means nothing was asked, so nothing can be known: the only coherent
     * engine status is `NOT_VALUED_UNKNOWN`. Rather than overwrite the engine's classification
     * (which would hide the fact that the two sources disagree), the row is served as-is and
     * the disagreement is recorded. The verification below is what makes the invariant an
     * assertion rather than an intention.
     *
     * EXPECTED SKIPS ARE NOT A DISAGREEMENT. When the read-wide rate-limit stop (or any other
     * deliberate non-dispatch) skipped an identity, BOTH sources record the non-attempt: the
     * boundary reports `notAttempted`, and the engine's own `readError` carries
     * `notAttempted: true` alongside the reason. The engine's `OBSERVATION_UNREADABLE` label is
     * then its vocabulary for "unreadable, because we deliberately did not ask" — a claim of
     * ABSENCE, not of knowledge. Reporting that as `NOT_ATTEMPTED_WITH_KNOWLEDGE` would make
     * every normal rate-limit skip look like a fault.
     *
     * The genuine case stays visible: the boundary says NOT_ATTEMPTED while the engine's
     * readError does NOT record the non-attempt (it believes a dispatch happened and failed,
     * e.g. `TRANSPORT_ERROR`), or the engine reached a status that asserts knowledge such as
     * `VALUED`. Those still surface as a consistency error.
     */
    const engineReadError = entry.status === 'VALUED' ? null : entry.readError;
    const engineRecordedTheSkip = engineReadError?.notAttempted === true;
    if (
      dimensions.execution === 'NOT_ATTEMPTED' &&
      entry.status !== 'NOT_VALUED_UNKNOWN' &&
      !engineRecordedTheSkip
    ) {
      consistencyErrors.push({
        code: 'NOT_ATTEMPTED_WITH_KNOWLEDGE',
        holdingKey: holdingKeys[index]!,
        ordinal: index,
        engineValuationStatus: entry.status,
        executionStatus: dimensions.execution,
        detail:
          'the boundary reports this identity was never attempted, but the engine classified it as ' +
          `${entry.status}; NOT_ATTEMPTED implies nothing was asked and therefore nothing is known`,
      });
    }
    const valued = entry.status === 'VALUED';

    rows.push({
      holdingKey: holdingKeys[index]!,
      ordinal: index,
      symbol: input.symbol ?? null,
      companyId: input.companyId ?? null,
      quantity: entry.quantity,
      stored: {
        currentPrice: entry.storedCurrentPrice,
        marketValue: entry.storedMarketValue,
        weightPct: entry.storedWeightPercentage,
      },
      identity: {
        securityId: entry.securityId,
        exchangeSegment: ladder.exchangeSegment,
        exchangeSource,
        exchangeSourceAuthoritative: isAuthoritativeExchangeSource(exchangeSource),
      },
      valuation: {
        status: entry.status,
        // A stored price never becomes an observed value: this reads the ENGINE's value only.
        observedMarketValue: valued ? entry.observedMarketValue : null,
        currency: valued ? entry.currency : null,
        ltp: valued ? entry.observation.ltp : null,
        observation:
          valued && entry.observation !== null
            ? {
                asOf: entry.observation.asOf,
                receivedAt: entry.observation.receivedAt,
                freshnessVerdict: entry.observation.freshnessVerdict,
                sourceClassification: entry.observation.sourceClassification,
                lineageHash: entry.observation.lineageHash,
              }
            : null,
        staleObservation: valued ? null : buildStaleObservation(entry, input.staleObservation),
        storedDivergence: valued ? entry.storedDivergence : null,
        // A valued entry carries no `readError` field (it is the only member of the union
        // WITHOUT one), so `entry.readError` is `undefined` here. Make the absence explicit as
        // `null` rather than letting `undefined` reach the wire: a row with `readError:
        // undefined` is exactly what crashed the panel (`reading 'code'`), and an explicit
        // `null` is what the panel and every consumer are written to expect.
        readError: entry.readError ?? null,
      },
      quote: dimensions.quote,
      execution: { status: dimensions.execution },
    });
  }

  // Weights need the finished rows (they divide each row's observed value), and each row needs
  // its weight. Compose rows first, then attach — so the denominator is computed from exactly the
  // values published on those rows and from nothing else.
  const weights = composeWeights(report, rows);
  const rowsWithWeights: PortfolioValuationRowView[] = rows.map((row, index) => ({
    ...row,
    weights: weights.perRow[index]!,
  }));

  const totals = composeTotals(report, rowsWithWeights);
  const coverage = composeCoverage(totals, rowsWithWeights);
  const rowsByExchangeSource = countByExchangeSource(rowsWithWeights);

  return {
    ok: true,
    view: {
      schema: PORTFOLIO_VALUATION_VIEW_SCHEMA,
      capture: report.capture,
      evaluatedAt: report.evaluatedAt,
      providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
      totals,
      coverage,
      rowsByExchangeSource,
      rows: rowsWithWeights,
      weights: weights.block,
      exchangeLadder: 'GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED',
      consistencyErrors,
      openMethodologyDecisions: report.openMethodologyDecisions,
    },
  };
}

/**
 * `DUV-12` — portfolio weights.
 *
 * THE RULE (owner decision 2026-12-12, applying the design's own `DUV-12` answer)
 *
 *   weight_i = observedMarketValue_i / SUM(observedMarketValue over VALUED rows) × 100
 *
 * NUMERATOR AND DENOMINATOR SHARE ONE INSTANT. Both are read from the SAME engine report, whose
 * per-position values were all valued against one read and whose `evaluatedAt` is the single
 * instant the report was produced at. No second read, no cache, no recomputation: there is no
 * code path here that can divide a value from one snapshot by a subtotal from another. The
 * envelope carries that instant as `asOf` so a consumer can check it rather than trust it.
 *
 * THE DENOMINATOR IS THE VALUED SUBTOTAL, NOT THE PORTFOLIO. This is the design's
 * `OF_VALUED_SUBTOTAL` basis and it is stated in the payload, not just in prose. Consequences:
 *
 *   - An UNVALUED holding contributes `null` and is EXCLUDED from the denominator. Including it
 *     as a zero would inflate every valued row's share while looking correct; including its
 *     STORED value would mix a revision fact into an observed denominator, which is the exact
 *     error `storedActiveMarketValue` exists to avoid elsewhere.
 *   - An INACTIVE holding contributes `null` and is excluded; the engine already reports it as
 *     `POSITION_INACTIVE` and it was never in the active population.
 *   - So the published shares sum to 100 over the VALUED rows and to less than 100 over the
 *     portfolio whenever anything is unvalued. That is not a rounding artefact and it is not
 *     hidden: `unvaluedActive` and `observedTotalIsPartial` say so on the same envelope.
 *
 * MIXED CURRENCIES (`DUV-12` option (a)). When the read spans more than one currency the
 * denominator is `null` and EVERY observed share is `null`, with `suppressionReason:
 * 'MIXED_CURRENCIES'`. A share across currencies would be a number with no exchange rate behind
 * it. `storedPct` remains: IPD's stored weights are already per-currency-consistent facts.
 *
 * ROUNDING. Each share is rounded to 4 dp individually and then SUMMED from those published
 * values. The sum is exposed as `publishedShareSumPct`, and `roundingResidualPct` is its
 * deviation from 100. Publishing the residual is what stops a reader from assuming an exact 100:
 * with three equal thirds the published shares are 33.3333 each and sum to 99.9999, and this
 * envelope says so instead of hiding it. No largest-remainder redistribution is applied, because
 * that would invent precision the source does not have and would make one row disagree with its
 * own numerator.
 */
function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function composeWeights(
  report: PositionValuationReport,
  rows: readonly Omit<PortfolioValuationRowView, 'weights'>[],
): { readonly perRow: readonly RowWeights[]; readonly block: PortfolioValuationWeights } {
  const engine = report.totals;

  // The denominator is the engine's own valued subtotal. It is `null` when nothing is valued or
  // when currencies are mixed — never 0, which would make every division undefined-but-silent.
  const subtotal = engine.observedMarketValueTotal;
  const denominator: number | null =
    engine.mixedCurrencies || subtotal === null || subtotal <= 0 ? null : subtotal;

  const blockReason: WeightSuppressionReason | null = engine.mixedCurrencies
    ? 'MIXED_CURRENCIES'
    : denominator === null
      ? 'NO_VALUED_SUBTOTAL'
      : null;

  const perRow: RowWeights[] = rows.map((row) => {
    const observed = row.valuation.observedMarketValue;
    const rowIsValued = row.valuation.status === 'VALUED' && observed !== null;

    // Why this row has no share, most-specific reason first.
    const suppressionReason: WeightSuppressionReason | null = !rowIsValued
      ? 'ROW_NOT_VALUED'
      : blockReason;

    const share =
      suppressionReason === null && denominator !== null && observed !== null
        ? round4((observed / denominator) * 100)
        : null;

    return {
      storedPct: row.stored.weightPct,
      observedShareOfValuedPct: share,
      basis: 'OF_VALUED_SUBTOTAL',
      suppressionReason,
    };
  });

  // Sum the PUBLISHED (already-rounded) shares, so the figure a reader can add up on screen is
  // the figure reported here. Summing unrounded and rounding once would disagree with the column.
  const published = perRow.filter((row) => row.observedShareOfValuedPct !== null);
  const publishedShareSumPct = round4(
    published.reduce((sum, row) => sum + (row.observedShareOfValuedPct ?? 0), 0),
  );

  /*
   * `DUV-13`. The column is DISPLAYED at 2 dp, so the residual must be computed from the 2 dp
   * figures the user can actually add up — not from the 4 dp values behind them. Calculating it at
   * full precision would report a remainder nobody can see while hiding the one they can.
   *
   * The rounding happens here, at the point of display, and nowhere else: `perRow` above keeps its
   * 4 dp values, and no row is nudged to make the total tidy.
   */
  const DISPLAY_PRECISION_PCT = 2;
  const displayedShares = published.map(
    (row) => Math.round((row.observedShareOfValuedPct ?? 0) * 10 ** DISPLAY_PRECISION_PCT) /
      10 ** DISPLAY_PRECISION_PCT,
  );
  const displayedShareSumPct = round4(
    displayedShares.reduce((sum, share) => sum + share, 0),
  );
  const roundingResidualPct =
    denominator === null || published.length === 0
      ? 0
      : Math.round((displayedShareSumPct - 100) * 10 ** DISPLAY_PRECISION_PCT) /
        10 ** DISPLAY_PRECISION_PCT;

  return {
    perRow,
    block: {
      basis: 'OF_VALUED_SUBTOTAL',
      observedValuedSubtotal: denominator,
      currency: denominator === null ? null : (engine.perCurrency[0]?.currency ?? null),
      mixedCurrencies: engine.mixedCurrencies,
      // The single instant numerator and denominator share: the report's own evaluation instant.
      asOf: report.evaluatedAt,
      publishedShareSumPct,
      displayPrecisionPct: DISPLAY_PRECISION_PCT,
      displayedShareSumPct,
      roundingResidualPct,
    },
  };
}

function composeTotals(
  report: PositionValuationReport,
  rows: readonly PortfolioValuationRowView[],
): PortfolioValuationViewTotals {
  const engine = report.totals;
  return {
    positions: engine.positions,
    active: engine.active,
    inactive: engine.inactive,
    valued: engine.valued,
    unvaluedActive: engine.unvaluedActive,
    identityUnresolved: engine.identityUnresolved,
    // Copied from the engine, never re-derived: the aggregate is the engine's, expressed on
    // the same rounded basis, so the total equals the sum of the rows the user can add up.
    observedMarketValue: engine.observedMarketValueTotal,
    observedTotalIsPartial: engine.observedTotalIsPartial,
    partialMarker: engine.observedTotalIsPartial ? 'PARTIAL' : null,
    perCurrency: engine.perCurrency.map((entry) => ({
      currency: entry.currency,
      valuedPositions: entry.valuedPositions,
      observedMarketValue: entry.observedMarketValue,
    })),
    mixedCurrencies: engine.mixedCurrencies,
    storedActiveMarketValue: engine.storedActiveMarketValue,
    storedActiveWeightPct: engine.storedActiveWeightPct,
    observedCoverageOfStoredPct: engine.observedCoverageOfStored,
    // A COUNT, never a monetary total: P2 values are never summed.
    staleObservationCount: rows.filter((row) => row.valuation.staleObservation !== null).length,
  };
}

function composeCoverage(
  totals: PortfolioValuationViewTotals,
  rows: readonly PortfolioValuationRowView[],
): PortfolioValuationCoverage {
  let staleObservations = 0;
  let unavailableObservations = 0;
  let unknownObservations = 0;
  let unreadableStatus = 0;
  let missingObservations = 0;
  let unreadableObservations = 0;
  let notAttemptedObservations = 0;

  for (const row of rows) {
    switch (row.valuation.status) {
      case 'VALUED':
      case 'POSITION_INACTIVE':
      case 'IDENTITY_UNRESOLVED':
        break;
      case 'NOT_VALUED_STALE':
        staleObservations += 1;
        break;
      case 'NOT_VALUED_UNAVAILABLE':
        unavailableObservations += 1;
        break;
      case 'NOT_VALUED_UNKNOWN':
        unknownObservations += 1;
        break;
      case 'NOT_VALUED_STATUS_UNREADABLE':
        unreadableStatus += 1;
        break;
      case 'OBSERVATION_MISSING':
        missingObservations += 1;
        break;
      case 'OBSERVATION_UNREADABLE':
        if (row.execution.status === 'NOT_ATTEMPTED' && row.valuation.readError?.notAttempted === true) {
          notAttemptedObservations += 1;
        } else {
          unreadableObservations += 1;
        }
        break;
      default: {
        const unreachable: never = row.valuation.status;
        throw new Error(`unhandled valuation status: ${String(unreachable)}`);
      }
    }
  }

  return {
    activePositions: totals.active,
    valuedPositions: totals.valued,
    unresolvedIdentity: totals.identityUnresolved,
    staleObservations,
    unavailableObservations,
    unknownObservations,
    unreadableStatus,
    missingObservations,
    unreadableObservations,
    notAttemptedObservations,
  };
}

function countByExchangeSource(rows: readonly PortfolioValuationRowView[]): readonly RowsByExchangeSource[] {
  return EXCHANGE_SOURCES.map((exchangeSource) => ({
    exchangeSource,
    authoritative: isAuthoritativeExchangeSource(exchangeSource),
    rows: rows.filter((row) => row.identity.exchangeSource === exchangeSource).length,
    valued: rows.filter((row) => row.identity.exchangeSource === exchangeSource && row.valuation.status === 'VALUED').length,
  }));
}
