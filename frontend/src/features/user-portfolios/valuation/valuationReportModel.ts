/**
 * The valuation report model — ONE projection of one received `ValuationResponse`,
 * shared by the on-screen result page, the PDF export and the XLSX export.
 *
 * WHY A MODEL
 *
 *   The owner requires the PDF and the workbook to represent the SAME received response
 *   without recomputation drift. Building every surface from this single projection makes
 *   that structural: no surface recomputes a total, a weight or a count — each field is
 *   copied from the response (or labelled unavailable here, once, for all surfaces).
 *
 * HONESTY RULES ENCODED HERE (once, for every surface)
 *
 *   - `null` becomes an explicit unavailable/unknown label — never 0, never blank.
 *   - Stored values are labelled stored/revision facts; they are never called observed.
 *   - The observed/stored ratio is labelled a reference comparison — not coverage of the
 *     portfolio and not an investment return.
 *   - The observed total carries the PARTIAL marker whenever the server set it, so a
 *     partial report can never read as complete because unvalued rows exist elsewhere.
 *   - Weights state their basis (share OF THE VALUED SUBTOTAL), their distinct stored
 *     comparison, the server's suppression reasons and the rounding disclosure.
 *   - Server-only trace material (lineage hashes, read-error messages, raw payloads,
 *     internal row keys) is deliberately NOT projected into any surface.
 *   - Every timestamp stays exactly as returned; nothing infers accuracy or freshness
 *     beyond the server's own verdict string.
 */
import type { ValuationResponse, ValuationRow } from '../../../api/portfolioValuation';
import {
  EXCHANGE_SOURCE_LABEL,
  SUPPRESSION_TEXT,
  VALUATION_STATUS_LABEL,
  formatWeightPct,
} from '../PortfolioValuationPanel';
import {
  VALUATION_EXPORT_TIMEZONE_LABEL,
  valuationExportDateToken,
  valuationExportFilenameStem,
} from './valuationExportFilename';
import { readErrorDisplayText } from './valuationReadErrorReason';

/** One labelled fact line. */
export interface ReportField {
  readonly label: string;
  readonly value: string;
}

/** One titled block of labelled facts (rendered as a small table everywhere). */
export interface ReportSection {
  readonly title: string;
  readonly fields: readonly ReportField[];
}

/** One position, fully projected: raw numbers where numeric, explicit labels where not. */
export interface ReportPosition {
  readonly ordinal: number;
  readonly symbolText: string;
  readonly companyIdText: string;
  readonly quantity: number;
  readonly securityIdText: string;
  readonly segmentText: string;
  readonly exchangeSourceText: string;
  readonly statusText: string;
  /** Raw numeric cell value when available; `null` means the text label is shown instead. */
  readonly observedValue: number | null;
  readonly observedValueText: string;
  readonly currencyText: string;
  readonly ltp: number | null;
  readonly ltpText: string;
  readonly observedAsOfText: string;
  readonly freshnessText: string;
  readonly sourceClassificationText: string;
  readonly receivedAtText: string;
  readonly priorObservationText: string;
  readonly executionText: string;
  readonly quoteText: string;
  readonly readErrorText: string;
  readonly storedUnitPrice: number;
  readonly storedValue: number;
  readonly storedWeightPct: number;
  readonly observedSharePct: number | null;
  readonly observedShareText: string;
  readonly weightSuppressionText: string;
}

/** A disclosed warning or open methodology decision carried in the response. */
export interface ReportWarning {
  readonly kind: 'consistency' | 'methodology';
  readonly ordinal: number | null;
  readonly code: string;
  readonly detail: string;
}

export interface ValuationReportModel {
  /** Sanitised filename stem for this snapshot (name + evaluation date in IST). */
  readonly filenameStem: string;
  /** The `ddmmyyyy` evaluation-date token used in both filenames. */
  readonly dateToken: string;
  readonly portfolioNameText: string;
  readonly portfolioId: string;
  /** Ordered summary sections: snapshot identity, totals, coverage, weights, ladder, boundary, qualification. */
  readonly sections: readonly ReportSection[];
  readonly limitations: readonly string[];
  readonly warnings: readonly ReportWarning[];
  readonly positions: readonly ReportPosition[];
  readonly hasPartialMarker: boolean;
  /** The Totals section's "Observed total" value — one string shared by page and exports. */
  readonly observedTotalText: string;
}

/* ------------------------------------------------------------------ text helpers */

const UNAVAILABLE = 'unavailable';
const NOT_REPORTED = 'not reported';

/** Indian-grouping, exactly 2 decimal places, locale-stable. Used only for text cells. */
const MONEY_FORMAT = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** A number as display text (2 dp). Locale-stable via `en-IN`. */
export function money2(value: number): string {
  return MONEY_FORMAT.format(value);
}

/**
 * Indian-grouping, minimum 2 dp (integral prices keep their familiar look) but up to
 * 8 dp so every decimal the response actually carried is displayed — a returned
 * 137.256 renders as 137.256, never a silently rounded 137.26. Inputs carrying more
 * than 8 decimals (or non-finite values) fall back to the number's own string form
 * rather than being rounded at all.
 */
const PRICE_FORMAT = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
});

/**
 * Strips IEEE-754 arithmetic noise from display numbers. A quantity × unit-price
 * product comes back as e.g. 3854.9999999999995 when the computed value is 3855;
 * printing the artifact describes the file differently from the screen (which
 * rounds money to 2 dp). When the value at 15 significant digits round-trips
 * within a few ULPs of the original, that is the number that was computed —
 * otherwise the input is untouched, so genuine returned precision
 * (1.123456789123) is preserved exactly.
 */
export function cleanFloat(value: number): number {
  if (!Number.isFinite(value)) return value;
  const cleaned = Number(value.toPrecision(15));
  if (cleaned === value) return value;
  return Math.abs(cleaned - value) <= Number.EPSILON * Math.abs(value) * 8 ? cleaned : value;
}

/** A price (per-unit or stored) as display text preserving the returned precision. */
export function priceText(value: number): string {
  const v = cleanFloat(value);
  const raw = String(v);
  // Scientific notation has no '.' to count: formatting 1e-9 would show 0.00,
  // silently erasing the value — print the exact string instead.
  if (!Number.isFinite(v) || raw.includes('e') || raw.includes('E')) return raw;
  const dot = raw.indexOf('.');
  const decimals = dot === -1 ? 0 : raw.length - dot - 1;
  if (decimals > 8) return raw;
  return PRICE_FORMAT.format(v);
}

/** A percentage as display text (2 dp), no unit sign beyond the label. */
export function pct2(value: number): string {
  return `${value.toFixed(2)}%`;
}

function orUnavailable(value: string | null | undefined): string {
  return value !== null && value !== undefined && value !== '' ? value : UNAVAILABLE;
}

function orNotReported(value: string | null | undefined): string {
  return value !== null && value !== undefined && value !== '' ? value : NOT_REPORTED;
}

/**
 * Mirrors the detail panel's execution rendering exactly (same strings, same order),
 * including the two rate-limit cases — the files must not describe an execution
 * differently from the screen it was produced on.
 */
function executionText(row: ValuationRow): string {
  if (row.execution.status === 'NOT_ATTEMPTED' && row.quote.failureCode === 'RATE_LIMITED') {
    return 'Not attempted after the read-wide rate-limit stop';
  }
  if (row.execution.status === 'ATTEMPTED_AND_REFUSED' && row.quote.failureCode === 'RATE_LIMITED') {
    return 'Attempted; local IPD boundary reported rate limit';
  }
  if (row.execution.status === 'ATTEMPTED_AND_ERROR') {
    return 'Attempted; quote outcome unavailable or unreadable';
  }
  return row.execution.status;
}

function quoteText(row: ValuationRow): string {
  const parts: string[] = [];
  parts.push(`outcome: ${row.quote.outcome ?? UNAVAILABLE}`);
  if (row.quote.failureCode !== null) parts.push(`failure: ${row.quote.failureCode}`);
  if (row.quote.notAttempted) parts.push('not attempted');
  return parts.join(' · ');
}

function priorObservationText(row: ValuationRow): string {
  const stale = row.valuation.staleObservation;
  if (stale === null) return 'none';
  return `as of ${stale.asOf}, unit ${priceText(stale.ltp)}${stale.currency === null ? '' : ` ${stale.currency}`} — prior only, not counted`;
}

function exchangeSourceText(row: ValuationRow): string {
  const label = EXCHANGE_SOURCE_LABEL[row.identity.exchangeSource] ?? row.identity.exchangeSource;
  return row.identity.exchangeSourceAuthoritative ? label : `${label} — not authoritative`;
}

function observedValueParts(row: ValuationRow): { readonly raw: number | null; readonly text: string } {
  const { observedMarketValue, currency } = row.valuation;
  if (observedMarketValue === null) {
    return { raw: null, text: `unavailable — ${row.valuation.status === 'VALUED' ? 'not reported' : 'not valued'}` };
  }
  return {
    raw: observedMarketValue,
    text: `${money2(observedMarketValue)}${currency === null ? '' : ` ${currency}`}`,
  };
}

function ltpParts(row: ValuationRow): { readonly raw: number | null; readonly text: string } {
  const { ltp, currency } = row.valuation;
  if (ltp === null) return { raw: null, text: UNAVAILABLE };
  return { raw: ltp, text: `${priceText(ltp)}${currency === null ? '' : ` ${currency}`}` };
}

function positionFrom(row: ValuationRow): ReportPosition {
  const observed = observedValueParts(row);
  const ltp = ltpParts(row);
  const share = row.weights.observedShareOfValuedPct;
  const suppression = row.weights.suppressionReason;
  return {
    ordinal: row.ordinal,
    symbolText: orUnavailable(row.symbol),
    companyIdText: orUnavailable(row.companyId),
    quantity: row.quantity,
    securityIdText: orUnavailable(row.identity.securityId),
    segmentText: orUnavailable(row.identity.exchangeSegment),
    exchangeSourceText: exchangeSourceText(row),
    statusText: VALUATION_STATUS_LABEL[row.valuation.status] ?? row.valuation.status,
    observedValue: observed.raw,
    observedValueText: observed.text,
    currencyText: orUnavailable(row.valuation.currency),
    ltp: ltp.raw,
    ltpText: ltp.text,
    observedAsOfText: row.valuation.observation?.asOf ?? (row.valuation.observation === null ? 'no observation' : 'unknown instant'),
    freshnessText: row.valuation.observation?.freshnessVerdict ?? UNAVAILABLE,
    sourceClassificationText: orNotReported(row.valuation.observation?.sourceClassification ?? null),
    receivedAtText: orNotReported(row.valuation.observation?.receivedAt ?? null),
    priorObservationText: priorObservationText(row),
    executionText: executionText(row),
    quoteText: quoteText(row),
    // Safe projection only: the code, plus a fixed label for the exact allowlisted IPD
    // grammar — never the raw message (see valuationReadErrorReason.ts).
    readErrorText: row.valuation.readError === null ? 'none' : readErrorDisplayText(row.valuation.readError),
    storedUnitPrice: row.stored.currentPrice,
    storedValue: row.stored.marketValue,
    storedWeightPct: row.stored.weightPct,
    observedSharePct: share,
    observedShareText: share === null
      ? (SUPPRESSION_TEXT[suppression ?? ''] ?? 'no current weight')
      : `${formatWeightPct(share)} of valued subtotal`,
    weightSuppressionText: suppression ?? 'none',
  };
}

/* ------------------------------------------------------------------ model builder */

/**
 * Builds the report model from the response the valuation page is already holding.
 * Performs no fetching and no recomputation of any server figure.
 */
export function buildValuationReportModel(
  response: ValuationResponse,
  portfolioName: string | null,
): ValuationReportModel {
  const view = response.view;
  const { totals, coverage, weights } = view;
  const filenameStem = valuationExportFilenameStem(portfolioName, view.evaluatedAt);
  const dateToken = valuationExportDateToken(view.evaluatedAt);

  const partialLine = totals.partialMarker === 'PARTIAL'
    ? 'PARTIAL — some active holdings are not valued, so the observed total is not a complete portfolio value.'
    : totals.observedTotalIsPartial
      ? 'Partial — some active holdings are not valued.'
      : 'Not marked partial by the server.';

  const observedTotalLine = totals.observedMarketValue === null
    ? totals.mixedCurrencies
      ? 'unavailable — valued holdings span more than one currency and no cross-currency total exists'
      : 'unavailable — nothing in this portfolio could be valued'
    : `${money2(totals.observedMarketValue)}${totals.perCurrency.length === 1 && totals.perCurrency[0] !== undefined ? ` ${totals.perCurrency[0].currency}` : ''}${totals.observedTotalIsPartial ? ' (PARTIAL — not a complete portfolio value)' : ''}`;

  const referenceRatioLine = totals.observedCoverageOfStoredPct === null
    ? 'unavailable'
    : `${pct2(totals.observedCoverageOfStoredPct)} — observed total ÷ stored active value; a reference comparison only, not portfolio coverage and not an investment return`;

  const sections: readonly ReportSection[] = [
    {
      title: 'Snapshot identity',
      fields: [
        { label: 'Portfolio name', value: portfolioName ?? `${UNAVAILABLE} — no display name was carried with this result` },
        { label: 'Portfolio identifier', value: view.capture.portfolioId },
        { label: 'Captured revision', value: String(view.capture.revision) },
        { label: 'Provenance digest', value: view.capture.provenanceDigest },
        { label: 'Captured at (as returned)', value: view.capture.capturedAt },
        { label: 'Evaluated at (as returned)', value: view.evaluatedAt },
        { label: 'Filename date basis', value: `${dateToken} — dd.mm.yyyy of the evaluation time in ${VALUATION_EXPORT_TIMEZONE_LABEL}` },
        { label: 'Report timezone (filenames only)', value: VALUATION_EXPORT_TIMEZONE_LABEL },
        { label: 'Selection', value: selectionText(response) },
        { label: 'View schema', value: view.schema },
      ],
    },
    {
      title: 'Totals',
      fields: [
        { label: 'Positions (rows in this response)', value: String(totals.positions) },
        { label: 'Active / inactive', value: `${String(totals.active)} / ${String(totals.inactive)}` },
        { label: 'Valued', value: String(totals.valued) },
        { label: 'Unvalued (active)', value: String(totals.unvaluedActive) },
        { label: 'Identity unresolved', value: String(totals.identityUnresolved) },
        { label: 'Observed total', value: observedTotalLine },
        { label: 'Completeness', value: partialLine },
        {
          label: 'Per currency (observed)',
          value: totals.perCurrency.length === 0
            ? 'none — nothing valued'
            : totals.perCurrency.map((entry) => `${entry.currency}: ${String(entry.valuedPositions)} valued, ${money2(entry.observedMarketValue)}`).join(' | '),
        },
        { label: 'Mixed currencies', value: totals.mixedCurrencies ? 'yes — no cross-currency total is shown' : 'no' },
        { label: 'Stored active value (stored, at import)', value: `${money2(totals.storedActiveMarketValue)} — stored revision fact, not an observation` },
        { label: 'Stored active weight (stored, at import)', value: `${pct2(totals.storedActiveWeightPct)} — stored revision fact` },
        { label: 'Observed ÷ stored reference ratio', value: referenceRatioLine },
        { label: 'Rows with a prior (stale) observation only', value: String(totals.staleObservationCount) },
      ],
    },
    {
      title: 'Coverage (server-computed)',
      fields: [
        { label: 'Active positions', value: String(coverage.activePositions) },
        { label: 'Valued positions', value: String(coverage.valuedPositions) },
        { label: 'Unresolved identity', value: String(coverage.unresolvedIdentity) },
        { label: 'Stale observations', value: String(coverage.staleObservations) },
        { label: 'Unavailable observations', value: String(coverage.unavailableObservations) },
        { label: 'Unknown (not attempted) observations', value: String(coverage.unknownObservations) },
        { label: 'Unreadable status', value: String(coverage.unreadableStatus) },
        { label: 'Missing observations', value: String(coverage.missingObservations) },
        { label: 'Unreadable observations', value: String(coverage.unreadableObservations) },
        { label: 'Not-attempted observations', value: String(coverage.notAttemptedObservations) },
      ],
    },
    {
      title: 'Weights',
      fields: [
        { label: 'Basis', value: 'share OF THE VALUED SUBTOTAL — not a share of the whole portfolio' },
        {
          label: 'Observed valued subtotal',
          value: weights.observedValuedSubtotal === null
            ? weights.mixedCurrencies
              ? 'unavailable — mixed currencies, no cross-currency subtotal'
              : 'unavailable — nothing in this portfolio could be valued'
            : `${money2(weights.observedValuedSubtotal)}${weights.currency === null ? '' : ` ${weights.currency}`}`,
        },
        { label: 'Weights as of', value: weights.asOf ?? 'unknown instant' },
        {
          label: 'Rounding disclosure',
          value: `each share displayed at ${String(weights.displayPrecisionPct)} decimal places; displayed shares sum to ${pct2(weights.displayedShareSumPct)}${weights.roundingResidualPct === 0 ? '' : `, leaving a rounding residual of ${pct2(weights.roundingResidualPct)} — no weight was adjusted to tidy the total`}`,
        },
        { label: 'Stored weights', value: 'shown per position as stored revision facts, for comparison only' },
      ],
    },
    {
      title: 'Exchange sources',
      fields: [
        { label: 'Ladder', value: 'governed listing → stored holding row (non-authoritative) → unresolved' },
        ...view.rowsByExchangeSource.map((bucket) => ({
          label: EXCHANGE_SOURCE_LABEL[bucket.exchangeSource] ?? bucket.exchangeSource,
          value: `${String(bucket.rows)} row(s), ${String(bucket.valued)} valued${bucket.authoritative ? '' : ' — non-authoritative rung'}`,
        })),
      ],
    },
    {
      title: 'Local read boundary (counts as returned)',
      fields: [
        { label: 'Transport configured', value: String(response.read.transportConfigured) },
        { label: 'Identity dispatch attempts', value: String(response.read.identitiesAttempted) },
        { label: 'Served', value: String(response.read.identitiesServed) },
        { label: 'Rate-limited (refused)', value: String(response.read.identitiesRefused) },
        { label: 'Other unavailable', value: String(response.read.identitiesOtherUnavailable) },
        { label: 'Not attempted', value: String(response.read.identitiesNotAttempted) },
        { label: 'Quote dispatches', value: String(response.read.quoteDispatches) },
        { label: 'Read-wide rate-limit stop', value: response.read.rateLimited ? 'yes — undispatched identities were not requested' : 'no' },
        { label: 'Provider request count', value: `${String(response.read.providerRequestCount)} — local boundary dispatch does not establish provider contact` },
      ],
    },
    {
      title: 'Provider qualification',
      fields: [
        { label: 'Provider-level marker (as returned)', value: view.providerQualification },
        {
          label: 'What it means',
          value: 'a fixed provider-level qualification marker; it does not classify this or any individual observation as live or synthetic, and it is not a per-observation source claim',
        },
      ],
    },
  ];

  const limitations: readonly string[] = [
    'This report is a historical snapshot of ONE valuation response as returned — not a live price feed and not a current market quote.',
    totals.partialMarker === 'PARTIAL' || totals.observedTotalIsPartial
      ? 'The observed total is PARTIAL: unvalued rows are listed below and are never omitted to make the report look complete.'
      : 'The observed total covers only rows the server valued; every row of the response is listed below regardless.',
    'Stored values and stored weights are revision facts recorded at import. They are labelled stored throughout and are never presented as observed or current.',
    'The observed ÷ stored ratio is a reference comparison only — it is not portfolio coverage and not an investment return.',
    totals.mixedCurrencies
      ? 'Currencies are mixed in this response: no cross-currency observed total or subtotal is shown, and per-currency figures are listed separately.'
      : 'Currency handling follows the response: observed figures carry the response currency.',
    'Freshness and source-classification strings are the server verdicts for each observation; nothing here infers timestamp accuracy or a live exchange feed.',
    'This is a daily valuation report, not a saved W-33 company assessment; no assessment chain is read, written or implied.',
    'Provider request count is unknown by construction: local boundary counts do not establish how many provider contacts occurred.',
    `Filename dates use ${VALUATION_EXPORT_TIMEZONE_LABEL} derived from the evaluation time; the original timestamps inside this report and both files are unchanged.`,
    'Both files were generated in your browser from the response shown on this page. No additional valuation, quote, freshness or provider request was made to produce them.',
    'Downloaded files contain your personal financial information. They are saved through your browser to your chosen download location — store and delete them accordingly.',
  ];

  const warnings: readonly ReportWarning[] = [
    ...view.consistencyErrors.map((error) => ({
      kind: 'consistency' as const,
      ordinal: error.ordinal,
      code: error.code,
      detail: error.detail,
    })),
    ...view.openMethodologyDecisions.map((decision) => ({
      kind: 'methodology' as const,
      ordinal: null,
      code: 'OPEN_METHODOLOGY_DECISION',
      detail: decision,
    })),
  ];

  return {
    filenameStem,
    dateToken,
    portfolioNameText: portfolioName ?? `${UNAVAILABLE} — no display name was carried with this result`,
    portfolioId: view.capture.portfolioId,
    sections,
    limitations,
    warnings,
    positions: view.rows.map(positionFrom),
    hasPartialMarker: totals.partialMarker === 'PARTIAL',
    observedTotalText: observedTotalLine,
  };
}

function selectionText(response: ValuationResponse): string {
  const { reason, candidates } = response.selection;
  const reasonText =
    reason === 'REQUESTED'
      ? 'the portfolio selected on the detail page'
      : reason === 'ONLY_PORTFOLIO'
        ? 'the only portfolio on this binding'
        : 'default: the most recently updated portfolio on this binding';
  return `${reasonText} (${String(candidates)} candidate(s) on the binding)`;
}
