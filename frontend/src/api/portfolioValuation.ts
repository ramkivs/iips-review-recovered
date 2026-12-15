/**
 * Portfolio valuation — browser client for `POST /api/investment/valuation`.
 *
 * WHY THIS IS A SEPARATE MODULE FROM `api/userPortfolios.ts`
 *
 *   That client is the certified read-only G-2 consumer: `GET` only, no market data, no
 *   spend. This one addresses a route that *may dispatch vendor quote requests and consume
 *   vendor budget* (design §8.1). Mixing the two would put a spending call behind a client
 *   whose contract promises nothing of the kind. The types are MIRRORED here rather than
 *   imported from `server/`, following the same convention every other client in this
 *   directory uses.
 *
 * WHY POST — AND WHY THE UI MUST NOT CALL THIS ON MOUNT
 *
 *   `DUV-3` decided POST precisely because the call is not free. A `GET` implied a safe peek.
 *   The consequence for this client is a hard rule: nothing here may be called from a mount
 *   effect or a render. The only caller is an explicit operator action ("Value this
 *   portfolio"), so opening a screen never spends. That is enforced structurally — there is
 *   no hook in this module — and asserted in the tests.
 *
 * WHAT THIS CLIENT MUST NOT DO
 *
 *   - It does not choose a portfolio. Selection belongs to the server (`DUV-11`); this client
 *     only forwards the id the existing selector already holds, or omits it and lets the
 *     server resolve the default. There is no preference, no store, no fallback list here.
 *   - It does not compute a valuation, a total, a coverage figure or a weight. Every number
 *     rendered comes from the server envelope. Weights are computed server-side (`DUV-12`,
 *     decided 2026-12-12) and carried verbatim; this client never divides two figures it holds.
 *     It also does not choose which weight leads (`DUV-6`) or at what precision to show it
 *     (`DUV-13`): the basis block states the precision, and the panel honours it.
 *   - It does not promote a non-authoritative exchange source. `identity.exchangeSource` is
 *     carried through verbatim; the caller renders the distinction.
 *   - It does not retry. A spend-incurring call retried automatically is a second spend, and
 *     a partial failure cannot be safely repeated without the operator knowing.
 *
 * ERROR TAXONOMY
 *
 *   `USER_VISIBLE` — the operator can act (no portfolio yet, choose another portfolio).
 *   `UNAVAILABLE`  — a server precondition is absent; the screen says so and offers a retry
 *                    that DOES spend if it is pressed. Nothing is fabricated as zero.
 *   `FAILED`       — the request itself failed (network, unreadable envelope).
 */
import { noAuthFetch } from '../core/network/noAuthFetch';

export const PORTFOLIO_VALUATION_PATH = '/api/investment/valuation';

/** The only verb the route admits (`DUV-3`). */
export const PORTFOLIO_VALUATION_METHOD = 'POST';

/* ------------------------------------------------------------------ mirrored server types */

/** `DUV-2`: three rungs, only the first authoritative. */
export type ValuationExchangeSource = 'GOVERNED_LISTING' | 'STORED_HOLDING_ROW' | 'UNRESOLVED';

export type ValuationStatus =
  | 'VALUED'
  | 'IDENTITY_UNRESOLVED'
  | 'OBSERVATION_UNREADABLE'
  | 'OBSERVATION_MISSING'
  | 'NOT_VALUED_STALE'
  | 'NOT_VALUED_UNAVAILABLE'
  | 'NOT_VALUED_UNKNOWN'
  | 'NOT_VALUED_STATUS_UNREADABLE'
  | 'POSITION_INACTIVE';

export type ValuationExecutionStatus =
  | 'NOT_REQUIRED'
  | 'ATTEMPTED_AND_SERVED'
  | 'ATTEMPTED_AND_REFUSED'
  | 'ATTEMPTED_AND_ERROR'
  | 'NOT_ATTEMPTED';

/**
 * `DUV-12` weights, as the server publishes them.
 *
 * The client validates the SHAPE and enforces the suppression contract; it never recomputes a
 * share, so a client cannot disagree with the server about a denominator.
 */
export type ValuationWeightSuppressionReason =
  | 'ROW_NOT_VALUED'
  | 'MIXED_CURRENCIES'
  | 'NO_VALUED_SUBTOTAL';

export interface ValuationRowWeights {
  readonly storedPct: number;
  readonly observedShareOfValuedPct: number | null;
  readonly basis: 'OF_VALUED_SUBTOTAL';
  readonly suppressionReason: ValuationWeightSuppressionReason | null;
}

export interface ValuationWeights {
  readonly basis: 'OF_VALUED_SUBTOTAL';
  readonly observedValuedSubtotal: number | null;
  readonly currency: string | null;
  readonly mixedCurrencies: boolean;
  readonly asOf: string | null;
  /** Full-precision sum of the per-row shares (4 dp). Not what the user sees. */
  readonly publishedShareSumPct: number;
  /** `DUV-13`: the decimal places displayed. Every weight is rendered at exactly this precision. */
  readonly displayPrecisionPct: 2;
  /** The sum of the per-row shares each rounded to `displayPrecisionPct` — what the user can add up. */
  readonly displayedShareSumPct: number;
  /** `displayedShareSumPct - 100` at displayed precision. Never forced to zero by nudging rows. */
  readonly roundingResidualPct: number;
}

export interface ValuationRow {
  readonly holdingKey: string;
  readonly ordinal: number;
  readonly symbol: string | null;
  readonly companyId: string | null;
  readonly quantity: number;
  readonly stored: {
    readonly currentPrice: number;
    readonly marketValue: number;
    readonly weightPct: number;
  };
  readonly identity: {
    readonly securityId: string | null;
    readonly exchangeSegment: 'NSE_EQ' | 'BSE_EQ' | null;
    readonly exchangeSource: ValuationExchangeSource;
    readonly exchangeSourceAuthoritative: boolean;
  };
  readonly valuation: {
    readonly status: ValuationStatus;
    readonly observedMarketValue: number | null;
    readonly currency: string | null;
    readonly ltp: number | null;
    readonly observation: {
      readonly asOf: string | null;
      readonly receivedAt: string | null;
      readonly freshnessVerdict: string;
      readonly sourceClassification: string | null;
      readonly lineageHash: string | null;
    } | null;
    readonly staleObservation: {
      readonly asOf: string;
      readonly ltp: number;
      readonly currency: string | null;
      readonly freshnessVerdict: string | null;
      readonly sourceClassification: string | null;
      readonly lineageHash: string | null;
      readonly eligibleForCurrentValuation: false;
      readonly includedInObservedTotals: false;
    } | null;
    readonly storedDivergence: number | null;
    readonly readError: {
      readonly code: string;
      readonly message: string;
      readonly dispatched?: boolean;
      readonly notAttempted?: boolean;
    } | null;
  };
  readonly quote: {
    readonly outcome: 'CURRENT' | 'STALE' | 'UNAVAILABLE' | 'UNMAPPED' | 'MALFORMED_IDENTITY' | null;
    readonly failureCode: string | null;
    readonly notAttempted: boolean;
  };
  readonly execution: { readonly status: ValuationExecutionStatus };
  /** `DUV-12`. Always present; the observed share may be `null`, which is NOT zero. */
  readonly weights: ValuationRowWeights;
}

export interface ValuationTotals {
  readonly positions: number;
  readonly active: number;
  readonly inactive: number;
  readonly valued: number;
  readonly unvaluedActive: number;
  readonly identityUnresolved: number;
  /** `null` when nothing is valued or currencies are mixed. Never a fabricated zero. */
  readonly observedMarketValue: number | null;
  readonly observedTotalIsPartial: boolean;
  readonly partialMarker: 'PARTIAL' | null;
  readonly perCurrency: readonly {
    readonly currency: string;
    readonly valuedPositions: number;
    readonly observedMarketValue: number;
  }[];
  readonly mixedCurrencies: boolean;
  readonly storedActiveMarketValue: number;
  readonly storedActiveWeightPct: number;
  readonly observedCoverageOfStoredPct: number | null;
  readonly staleObservationCount: number;
}

/**
 * Server-computed W13 status-based coverage breakdown consumed verbatim by W17 mode selection.
 * The nine buckets after `activePositions` partition all active positions.
 */
export interface ValuationCoverage {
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

export interface ValuationRowCountBySource {
  readonly exchangeSource: ValuationExchangeSource;
  readonly authoritative: boolean;
  readonly rows: number;
  readonly valued: number;
}

export interface ValuationView {
  readonly schema: string;
  readonly capture: {
    readonly portfolioId: string;
    readonly revision: number;
    readonly provenanceDigest: string;
    readonly capturedAt: string;
  };
  readonly evaluatedAt: string;
  readonly providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED';
  readonly totals: ValuationTotals;
  readonly coverage: ValuationCoverage;
  readonly rowsByExchangeSource: readonly ValuationRowCountBySource[];
  readonly rows: readonly ValuationRow[];
  /** `DUV-12`, decided 2026-12-12: two bases side by side, never silently switched. */
  readonly weights: ValuationWeights;
  readonly exchangeLadder: 'GOVERNED_THEN_STORED_HOLDING_ROW_THEN_UNRESOLVED';
  /**
   * Disagreements between the engine's classification and the boundary's own account.
   *
   * Mirrors the server's `ConsistencyError` contract exactly: the explanation lives on
   * `detail` (the server sends NO `message` field), and the row is identified by its
   * revision-scoped `holdingKey` and `ordinal` so the surface can build a stable, unique,
   * row-scoped list key. The engine and execution statuses are intentionally NOT surfaced to
   * the browser: the `detail` text already explains the disagreement and no holding,
   * trace or portfolio identifier needs to leave the server.
   */
  readonly consistencyErrors: readonly {
    readonly code: string;
    readonly holdingKey: string;
    readonly ordinal: number;
    readonly detail: string;
  }[];
  readonly openMethodologyDecisions: readonly string[];
}

export interface ValuationSelection {
  readonly portfolioId: string;
  readonly reason: 'MOST_RECENTLY_UPDATED' | 'ONLY_PORTFOLIO' | 'REQUESTED';
  readonly candidates: number;
}

/** A16 counters. Four distinct fields — deliberately not one "calls" number. */
export interface ValuationReadCounters {
  readonly transportConfigured: boolean;
  readonly rateLimited: boolean;
  readonly identitiesAttempted: number;
  readonly identitiesServed: number;
  readonly identitiesRefused: number;
  readonly identitiesOtherUnavailable: number;
  readonly identitiesNotAttempted: number;
  readonly quoteDispatches: number;
  readonly providerRequestCount: 'UNKNOWN';
}

export interface ValuationResponse {
  readonly ok: true;
  readonly view: ValuationView;
  readonly selection: ValuationSelection;
  readonly read: ValuationReadCounters;
}

/* ---------------------------------------------------------------------------------- errors */

export type ValuationErrorClass = 'USER_VISIBLE' | 'UNAVAILABLE' | 'FAILED';

export class ValuationApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** The server's own error code, when it published one. */
    readonly code: string | null = null,
    readonly kind: ValuationErrorClass = 'FAILED',
  ) {
    super(message);
    this.name = 'ValuationApiError';
  }
}

/**
 * Maps a status onto a class. Kept separate from the fetching so the classification is
 * testable and so no branch can quietly treat a disclosure as a zero.
 */
export function classifyValuationStatus(status: number, code: string | null): ValuationErrorClass {
  if (status === 405) {
    // A GET reached the route: a wiring fault, never an operator-facing outcome.
    return 'FAILED';
  }
  if (status === 409) {
    // NO_PORTFOLIOS / UNREADABLE_SUMMARY: the operator can act.
    return 'USER_VISIBLE';
  }
  if (status === 400) return 'FAILED';
  if (status === 503) return 'UNAVAILABLE';
  if (status === 0) return 'FAILED';
  if (code !== null) return 'FAILED';
  return 'FAILED';
}

async function readErrorCode(res: Response): Promise<string | null> {
  try {
    const body: unknown = await res.json();
    if (typeof body !== 'object' || body === null) return null;
    const error = (body as { error?: unknown }).error;
    if (typeof error !== 'object' || error === null) return null;
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' && code.length > 0 ? code : null;
  } catch {
    return null;
  }
}

/* ----------------------------------------------------------------------------- validation */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validates the envelope before anything renders it.
 *
 * Fail closed: a malformed success envelope is a transport fault, not an empty valuation.
 * This deliberately checks the structural fields the surface reads and nothing about the
 * *values* — no arithmetic, no reconciliation, no promotion. The server decides those.
 */
export function parseValuationResponse(body: unknown): ValuationResponse {
  if (!isRecord(body)) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid envelope');
  }
  const view = body.view;
  const selection = body.selection;
  const read = body.read;
  if (!isRecord(view) || !isRecord(selection) || !isRecord(read)) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid envelope');
  }
  if (!Array.isArray(view.rows) || !Array.isArray(view.rowsByExchangeSource)) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid envelope');
  }
  if (!isRecord(view.totals) || !isRecord(view.capture)) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid envelope');
  }
  if (typeof selection.portfolioId !== 'string' || selection.portfolioId.length === 0) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid envelope');
  }
  // The three-rung vocabulary must be intact. A response that dropped a rung would silently
  // make the ladder look like it had two outcomes, so it is refused rather than tolerated.
  const sources = view.rowsByExchangeSource.map((entry) =>
    isRecord(entry) ? entry.exchangeSource : undefined,
  );
  for (const rung of ['GOVERNED_LISTING', 'STORED_HOLDING_ROW', 'UNRESOLVED'] as const) {
    if (!sources.includes(rung)) {
      throw new ValuationApiError(500, 'valuation transport omitted an exchange ladder rung');
    }
  }
  // `DUV-12` is now live, so the guard changes meaning: instead of refusing weights outright,
  // refuse a weights block that violates the basis it claims. A share may only be present when the
  // envelope is single-currency and has a real denominator — otherwise an absent share would read
  // as a zero share.
  const weights = view.weights;
  if (!isRecord(weights)) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid weights block');
  }
  if (weights.basis !== 'OF_VALUED_SUBTOTAL') {
    throw new ValuationApiError(500, 'valuation transport returned an unknown weights basis');
  }
  if (weights.mixedCurrencies === true && weights.observedValuedSubtotal !== null) {
    // A mixed-currency read must not carry a single-currency denominator.
    throw new ValuationApiError(500, 'valuation transport published a cross-currency weight denominator');
  }

  // --- nested validation. The envelope above is untrusted: it crossed the network and a
  // malformed success payload is a transport fault, not an empty valuation. Each row's nested
  // fields are checked here so the surface can render them without defensive `?.` gymnastics and
  // without crashing on a `undefined.code` (the exact incident crash). A malformed structure is
  // refused up front and surfaces as an unavailable state, never as a blank page or a fabricated zero.

  // Consistency diagnostics: the server contract carries `detail` (NOT `message`). A list item
  // missing `code` or `detail` would otherwise render as a `undefined`-keyed, duplicated entry.
  const consistencyErrors = view.consistencyErrors;
  if (!Array.isArray(consistencyErrors)) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid consistency block');
  }
  for (const item of consistencyErrors) {
    // `holdingKey` + `ordinal` are what the surface builds its row-scoped list keys from; a
    // missing one would resurrect the duplicate `:undefined`-keyed list the incident reported.
    if (
      !isRecord(item) ||
      typeof item.code !== 'string' ||
      typeof item.detail !== 'string' ||
      typeof item.holdingKey !== 'string' ||
      typeof item.ordinal !== 'number'
    ) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid consistency error');
    }
  }

  // Capture line: `portfolioId`, `provenanceDigest` and `capturedAt` are rendered directly as
  // React children — an object there is "Objects are not valid as a React child", i.e. a crash.
  const capture = view.capture;
  if (
    typeof capture.portfolioId !== 'string' ||
    typeof capture.provenanceDigest !== 'string' ||
    typeof capture.capturedAt !== 'string' ||
    typeof capture.revision !== 'number'
  ) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid capture');
  }

  // Totals: every counter and value the surface renders must be the shape it renders FROM.
  // A string or missing counter would display as garbage (or silently fail a `> 0` check), and
  // a non-number `observedCoverageOfStoredPct` would reach `.toFixed` and crash the page.
  const totals = view.totals;
  const totalsNumberKeys: readonly string[] = [
    'positions',
    'active',
    'inactive',
    'valued',
    'unvaluedActive',
    'identityUnresolved',
    'staleObservationCount',
  ];
  for (const key of totalsNumberKeys) {
    if (typeof (totals as Record<string, unknown>)[key] !== 'number') {
      throw new ValuationApiError(500, 'valuation transport returned an invalid totals counter');
    }
  }
  const isNumberOrNull = (value: unknown): boolean => value === null || typeof value === 'number';
  if (!isNumberOrNull(totals.observedMarketValue)) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid observed total');
  }
  if (!isNumberOrNull(totals.observedCoverageOfStoredPct)) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid observed coverage');
  }
  if (typeof totals.observedTotalIsPartial !== 'boolean' || typeof totals.mixedCurrencies !== 'boolean') {
    throw new ValuationApiError(500, 'valuation transport returned an invalid totals flag');
  }

  // Coverage breakdown: server-computed W13 status counts consumed verbatim by W17 mode
  // selection (the client computes no coverage figures of its own). Fail closed if any counter
  // is missing, non-integer, negative, or inconsistent with `totals` or the active partition.
  const coverage = view.coverage;
  if (!isRecord(coverage)) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid coverage block');
  }
  const coverageKeys = [
    'activePositions',
    'valuedPositions',
    'unresolvedIdentity',
    'staleObservations',
    'unavailableObservations',
    'unknownObservations',
    'unreadableStatus',
    'missingObservations',
    'unreadableObservations',
    'notAttemptedObservations',
  ] as const;
  for (const key of coverageKeys) {
    const value = coverage[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid coverage counter');
    }
  }
  const checkedCoverage = coverage as unknown as ValuationCoverage;
  if (
    checkedCoverage.activePositions !== totals.active ||
    checkedCoverage.valuedPositions !== totals.valued ||
    checkedCoverage.unresolvedIdentity !== totals.identityUnresolved
  ) {
    throw new ValuationApiError(500, 'valuation transport returned coverage counts inconsistent with totals');
  }
  const coveragePartitionSum =
    checkedCoverage.valuedPositions +
    checkedCoverage.unresolvedIdentity +
    checkedCoverage.staleObservations +
    checkedCoverage.unavailableObservations +
    checkedCoverage.unknownObservations +
    checkedCoverage.unreadableStatus +
    checkedCoverage.missingObservations +
    checkedCoverage.unreadableObservations +
    checkedCoverage.notAttemptedObservations;
  if (coveragePartitionSum !== checkedCoverage.activePositions) {
    throw new ValuationApiError(500, 'valuation transport returned coverage counts that do not partition active positions');
  }

  // View-level weights: the panel feeds these straight to `.toFixed` / branch text.
  // (`weights` is the envelope-stage local, already narrowed to a record by its guard.)
  const viewWeights = weights;
  if (!isNumberOrNull(viewWeights.observedValuedSubtotal)) {
    throw new ValuationApiError(500, 'valuation transport returned an invalid valued subtotal');
  }
  const weightsNumberKeys: readonly string[] = [
    'publishedShareSumPct',
    'displayPrecisionPct',
    'displayedShareSumPct',
    'roundingResidualPct',
  ];
  for (const key of weightsNumberKeys) {
    if (typeof (viewWeights as Record<string, unknown>)[key] !== 'number') {
      throw new ValuationApiError(500, 'valuation transport returned an invalid weights number');
    }
  }
  if (typeof viewWeights.mixedCurrencies !== 'boolean') {
    throw new ValuationApiError(500, 'valuation transport returned an invalid weights flag');
  }
  if (viewWeights.currency !== null && typeof viewWeights.currency !== 'string') {
    throw new ValuationApiError(500, 'valuation transport returned an invalid weights currency');
  }

  // The exchange-ladder buckets publish counters the surface renders as counts.
  for (const bucket of view.rowsByExchangeSource) {
    if (
      !isRecord(bucket) ||
      typeof bucket.rows !== 'number' ||
      typeof bucket.valued !== 'number' ||
      typeof bucket.exchangeSource !== 'string'
    ) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid ladder bucket');
    }
  }

  // Each row: structural fields the surface reads, checked before rendering.
  for (const rawRow of view.rows) {
    if (!isRecord(rawRow) || !isRecord(rawRow.valuation)) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid row');
    }
    const valuation = rawRow.valuation;

    // Row identity: `holdingKey` + `ordinal` scope every row-scoped key and testid on the surface.
    if (typeof rawRow.holdingKey !== 'string' || typeof rawRow.ordinal !== 'number') {
      throw new ValuationApiError(500, 'valuation transport returned an invalid row identity');
    }

    // `symbol` renders directly as a React child (`row.symbol ?? fallback`): an object child
    // crashes React, so a non-string non-null value must be refused before rendering.
    if (
      (rawRow.symbol !== null && typeof rawRow.symbol !== 'string') ||
      (rawRow.companyId !== null && typeof rawRow.companyId !== 'string')
    ) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid row label');
    }

    // Stored revision facts, rendered as numbers (e.g. `formatInr(row.stored.marketValue)`).
    const stored = rawRow.stored;
    if (
      !isRecord(stored) ||
      typeof stored.currentPrice !== 'number' ||
      typeof stored.marketValue !== 'number' ||
      typeof stored.weightPct !== 'number'
    ) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid stored facts');
    }

    // `readError` is either `null` (the server always makes it explicit) or an object carrying a
    // string `code`. A truthy non-object or a non-string code is malformed and must not reach the
    // panel's `readError.code` access unguarded.
    const readError = valuation.readError;
    if (readError !== null && (!isRecord(readError) || typeof readError.code !== 'string')) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid read error');
    }

    // Observed valuation values: `observedMarketValue` and `ltp` are `number | null` on the wire;
    // a non-number would render as `₹NaN` (a value the reader cannot tell from a real one).
    if (
      typeof valuation.status !== 'string' ||
      !isNumberOrNull(valuation.observedMarketValue) ||
      !isNumberOrNull(valuation.ltp)
    ) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid valuation');
    }

    // `weights` is a ROW-LEVEL sibling of `valuation` in the wire contract, not a child of it.
    // `storedPct` is fed to `toFixed` by the panel's weight cell: a missing or non-number value
    // is a page crash, so it is refused here (the reviewer's reproduced payload).
    if (
      !isRecord(rawRow.weights) ||
      typeof rawRow.weights.basis !== 'string' ||
      typeof rawRow.weights.storedPct !== 'number'
    ) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid weights block');
    }
    const observedShare = rawRow.weights.observedShareOfValuedPct;
    if (observedShare !== null && typeof observedShare !== 'number') {
      throw new ValuationApiError(500, 'valuation transport returned an invalid observed share');
    }
    if (
      rawRow.weights.suppressionReason !== null &&
      typeof rawRow.weights.suppressionReason !== 'string'
    ) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid suppression reason');
    }

    // Observation: record or null, and when present every field the surface may render must be
    // the shape it renders FROM — `asOf` goes straight into a React child ("as of {…}"), where
    // an object would be rejected by React and blank the page.
    const observation = valuation.observation;
    if (observation !== null) {
      if (!isRecord(observation)) {
        throw new ValuationApiError(500, 'valuation transport returned an invalid observation');
      }
      if (
        (observation.asOf !== null && typeof observation.asOf !== 'string') ||
        (observation.receivedAt !== null && typeof observation.receivedAt !== 'string') ||
        typeof observation.freshnessVerdict !== 'string' ||
        (observation.sourceClassification !== null && typeof observation.sourceClassification !== 'string') ||
        (observation.lineageHash !== null && typeof observation.lineageHash !== 'string')
      ) {
        throw new ValuationApiError(500, 'valuation transport returned an invalid observation field');
      }
    }

    // Stale observation: when present, `asOf` (a React child) and `ltp` (fed to formatInr) are
    // guaranteed a string and a number by the projection, so a deviation is malformed.
    const staleObservation = valuation.staleObservation;
    if (staleObservation !== null) {
      if (!isRecord(staleObservation)) {
        throw new ValuationApiError(500, 'valuation transport returned an invalid stale observation');
      }
      if (typeof staleObservation.asOf !== 'string' || typeof staleObservation.ltp !== 'number') {
        throw new ValuationApiError(500, 'valuation transport returned an invalid stale observation field');
      }
    }

    // Identity: `exchangeSource` falls back to being rendered directly when the label lookup
    // misses, so it must be a string; the authoritative flag gates rendered text.
    const identity = rawRow.identity;
    if (!isRecord(identity)) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid row structure');
    }
    if (
      (identity.securityId !== null && typeof identity.securityId !== 'string') ||
      (identity.exchangeSegment !== null && typeof identity.exchangeSegment !== 'string') ||
      typeof identity.exchangeSource !== 'string' ||
      typeof identity.exchangeSourceAuthoritative !== 'boolean'
    ) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid row identity fields');
    }

    const quote = rawRow.quote;
    if (!isRecord(quote)) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid row structure');
    }
    // `outcome` is `null` when the boundary never produced one (e.g. a not-attempted row) —
    // that is a legitimate wire value, not a malformed payload.
    if (
      (quote.outcome !== null && typeof quote.outcome !== 'string') ||
      (quote.failureCode !== null && typeof quote.failureCode !== 'string') ||
      typeof quote.notAttempted !== 'boolean'
    ) {
      throw new ValuationApiError(500, 'valuation transport returned an invalid quote dimension');
    }

    if (!isRecord(rawRow.execution) || typeof rawRow.execution.status !== 'string') {
      throw new ValuationApiError(500, 'valuation transport returned an invalid row structure');
    }
  }

  // The read-receipt counters must be present and shaped so the surface never sums an undefined.
  // `read` is a TOP-LEVEL sibling of `view` in the wire contract, not a child of it.
  const readBlock = read;
  // Per-key types: the two transport flags are booleans, the six counters are numbers. A
  // boolean where a count belongs would render as "true" beside an honest-counter label, so a
  // request count must never be accepted in a boolean shape.
  const booleanCounterKeys: readonly string[] = ['transportConfigured', 'rateLimited'];
  const numberCounterKeys: readonly string[] = [
    'identitiesAttempted',
    'identitiesServed',
    'identitiesRefused',
    'identitiesOtherUnavailable',
    'identitiesNotAttempted',
    'quoteDispatches',
  ];
  for (const key of booleanCounterKeys) {
    if (typeof (readBlock as Record<string, unknown>)[key] !== 'boolean') {
      throw new ValuationApiError(500, 'valuation transport returned an invalid read flag');
    }
  }
  for (const key of numberCounterKeys) {
    if (typeof (readBlock as Record<string, unknown>)[key] !== 'number') {
      throw new ValuationApiError(500, 'valuation transport returned an invalid read counter');
    }
  }
  if ((readBlock as Record<string, unknown>).providerRequestCount !== 'UNKNOWN') {
    throw new ValuationApiError(500, 'valuation transport returned an invalid read counter');
  }

  return body as unknown as ValuationResponse;
}

/* ------------------------------------------------------------------------------- the call */

export interface ValuationRequestOptions {
  /** The id the existing selector holds. Omitted means the server resolves the default. */
  readonly portfolioId?: string | null;
  readonly baseUrl?: string;
}

/**
 * Reads one portfolio's valuation. **This may spend vendor budget.**
 *
 * Call it only from an explicit operator action. It performs exactly one request and never
 * retries, so the spend is bounded by what the operator asked for exactly once.
 */
export async function fetchPortfolioValuation(
  options: ValuationRequestOptions = {},
): Promise<ValuationResponse> {
  const base = options.baseUrl ?? '';
  const portfolioId = options.portfolioId ?? null;
  const body = portfolioId === null ? {} : { portfolioId };

  let res: Response;
  try {
    res = await noAuthFetch(`${base}${PORTFOLIO_VALUATION_PATH}`, {
      method: PORTFOLIO_VALUATION_METHOD,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ValuationApiError(0, 'Network error contacting the valuation transport');
  }

  if (!res.ok) {
    const code = await readErrorCode(res);
    throw new ValuationApiError(
      res.status,
      `valuation transport returned ${String(res.status)}${code === null ? '' : ` (${code})`}`,
      code,
      classifyValuationStatus(res.status, code),
    );
  }

  let parsed: unknown;
  try {
    parsed = await res.json();
  } catch {
    throw new ValuationApiError(500, 'valuation transport returned an invalid envelope');
  }
  return parseValuationResponse(parsed);
}
