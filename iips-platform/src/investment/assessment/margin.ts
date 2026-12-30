/**
 * IID-2 — price alignment and margin of safety (R-6, `mos-policy/1.0.0`).
 *
 * A margin of safety is only an answer if the price is the right price on the right day. Refusals are
 * enforced here, and each names itself in `refusal` so the surface can say why rather than showing a dash:
 *
 *   0. an empty/invalid filing or knowledge date                      → `FILING_DATE_UNKNOWN`
 *   1. no price for the security at or before `generatedAt`           → `PRICE_UNAVAILABLE`
 *   2. price older than the policy window (default 7 calendar days)    → `PRICE_STALE`
 *   3. price dated before `knownAsOf` (look-ahead)                     → `PRICE_STALE`
 *   4. a per-share-affecting corporate action between the price date and the period end with no applied
 *      factor                                                        → `PRICE_STALE` (refused, not adjusted)
 *
 * No substitution of any kind is performed: not yesterday's close, not another listing's price, not an
 * unadjusted price across a split.
 */
import type { NumericObservation } from '../contracts/observation';
import { missing, notComputable, present } from '../contracts/observation';
import type { CorporateActionRecord, PriceRecord } from '../fundamentals/types';
import type { QuoteValuationEvidence } from './types';
import { MOS_POLICY_VERSION } from './types';
import { VALUATION_POLICY, mosBandFor } from './policy';
import type { IntrinsicRange, MarginOfSafetyBlock } from './types';
import { filingDateDay } from './filingDate';

export interface PriceAlignmentInput {
  readonly issuerId?: string;
  readonly securityId: string;
  readonly prices: readonly PriceRecord[];
  readonly corporateActions: readonly CorporateActionRecord[];
  readonly knownAsOf: string;
  readonly generatedAt: string;
  readonly dataAsOf: string;
}

export interface PriceSelection {
  readonly observation: NumericObservation;
  readonly asOf: string | null;
  readonly refusal: string | null;
  readonly quoteEvidence?: QuoteValuationEvidence | null;
  readonly priceBasis?: 'R6_DATASET' | 'PERSONAL_W29_QUOTE';
}

/** The separately labelled personal quote rule; R-6 dataset limits remain unchanged. */
export const PERSONAL_QUOTE_VALUATION_POLICY = {
  version: 'personal-quote-valuation/1.0.0' as const,
  maxAgeSeconds: 15 * 60,
};

const DAY_MS = 24 * 60 * 60 * 1000;

function isSha256Digest(value: string | null): value is string {
  return typeof value === 'string' && /^sha256:[0-9a-f]{64}$/.test(value);
}

function isIsoInstant(value: string | null): value is string {
  if (value === null || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return false;
  const day = value.slice(0, 10);
  const parsedDay = new Date(`${day}T00:00:00.000Z`);
  return !Number.isNaN(parsedDay.getTime()) && parsedDay.toISOString().slice(0, 10) === day && Number.isFinite(Date.parse(value));
}

function daysBetween(earlier: string, later: string): number {
  return Math.round((new Date(`${later}T00:00:00Z`).getTime() - new Date(`${earlier}T00:00:00Z`).getTime()) / DAY_MS);
}

/** Choose the price the assessment is allowed to use, or refuse and say why. */
export function selectPrice(input: PriceAlignmentInput): PriceSelection {
  const knownAsOfDay = filingDateDay(input.knownAsOf);
  if (knownAsOfDay === null) {
    return {
      observation: missing('PRICE_UNAVAILABLE', {
        note: 'filing date is unknown or invalid; the knowledge cutoff cannot be established',
      }),
      asOf: null,
      refusal: 'FILING_DATE_UNKNOWN',
    };
  }

  const generatedDate = input.generatedAt.slice(0, 10);
  const candidates = input.prices
    .filter((price) => price.securityId === input.securityId)
    .filter((price) => price.asOf <= generatedDate)
    .sort((a, b) => (a.asOf < b.asOf ? 1 : a.asOf > b.asOf ? -1 : 0));

  if (candidates.length === 0) {
    return { observation: missing('PRICE_UNAVAILABLE'), asOf: null, refusal: 'NO_PRICE_OBSERVATION' };
  }

  const price = candidates[0]!;
  const source = {
    kind: 'MARKET_PRICE' as const,
    ref: price.sourceRef,
    filedAt: price.asOf,
  };
  const asObservation = (note?: string): NumericObservation =>
    note === undefined
      ? present(price.value, source, { basis: 'AS_FILED', periodEnd: price.asOf })
      : { ...present(price.value, source, { basis: 'AS_FILED', periodEnd: price.asOf }), note };

  if (price.source !== 'PIT_D01' && price.source !== 'DATASET_EOD') {
    return {
      observation: {
        ...asObservation(`price source "${String(price.source)}" is not admissible under R-6 (expected PIT_D01 or DATASET_EOD)`),
        presence: 'MISSING',
        value: null,
        reason: 'PRICE_UNAVAILABLE',
      },
      asOf: price.asOf,
      refusal: 'INADMISSIBLE_PRICE_SOURCE',
    };
  }

  if (price.asOf < knownAsOfDay) {
    return {
      observation: { ...asObservation('price predates the knowledge cutoff'), presence: 'MISSING', value: null, reason: 'PRICE_STALE' },
      asOf: price.asOf,
      refusal: 'PRICE_PREDATES_KNOWLEDGE_CUTOFF',
    };
  }

  const age = daysBetween(price.asOf, generatedDate);
  if (age > VALUATION_POLICY.freshness.priceMaxAgeDays) {
    return {
      observation: {
        ...asObservation(`price is ${age} days old; the policy window is ${VALUATION_POLICY.freshness.priceMaxAgeDays}`),
        presence: 'MISSING',
        value: null,
        reason: 'PRICE_STALE',
      },
      asOf: price.asOf,
      refusal: 'PRICE_OUTSIDE_POLICY_WINDOW',
    };
  }

  // An action becomes a comparability break from the moment it is effective: a price observed after it sits
  // on the post-action share base while the filings are on the pre-action base, and a price observed before
  // it sits on the pre-action base while later filings are restated. In both directions the record must
  // carry the applied factor, or the comparison is refused rather than half-made.
  //
  // Both security-specific actions and issuer-wide (`subjectSecurityId === null`) actions apply; unadjusted
  // prices (or adjustments with invalid/mismatched factors) are refused unconditionally.
  const appliesToSubject = (action: CorporateActionRecord): boolean =>
    action.subjectSecurityId === input.securityId ||
    (action.subjectSecurityId === null &&
      input.issuerId !== undefined &&
      action.subjectIssuerId === input.issuerId);

  const hasValidAdjustment = (action: CorporateActionRecord): boolean => {
    if (price.adjustment === null) return false;
    if (price.adjustment.corporateActionId !== action.actionId) return false;
    if (!Number.isFinite(price.adjustment.factor) || price.adjustment.factor <= 0) return false;
    if (action.adjustmentFactor !== null && Math.abs(price.adjustment.factor - action.adjustmentFactor) > 1e-9) {
      return false;
    }
    return true;
  };

  const needingAdjustment = input.corporateActions.filter(
    (action) => appliesToSubject(action) && action.perShareComparable === false && action.effectiveDate <= generatedDate,
  );
  const unadjusted = needingAdjustment.filter((action) => !hasValidAdjustment(action));
  if (unadjusted.length > 0) {
    return {
      observation: {
        ...asObservation(`unadjusted across ${unadjusted.map((action) => action.actionId).join(', ')}`),
        presence: 'MISSING',
        value: null,
        reason: 'PRICE_STALE',
      },
      asOf: price.asOf,
      refusal: 'UNADJUSTED_PRICE_ACROSS_CORPORATE_ACTION',
    };
  }

  return { observation: asObservation(), asOf: price.asOf, refusal: null };
}

/**
 * Evaluate a W-29 quote as a distinct personal-use source. Supplying this input is an explicit source choice:
 * every refusal remains a refusal and never falls back to the dataset's R-6 price.
 */
export function selectPersonalQuotePrice(input: {
  readonly quote: QuoteValuationEvidence;
  readonly issuerId: string;
  readonly securityId: string;
  readonly knownAsOf: string;
  readonly generatedAt: string;
  readonly coverageRequiredFrom: string | null;
  readonly corporateActionCoverage: QuoteValuationEvidence['corporateActionCoverage'];
  readonly corporateActions: readonly CorporateActionRecord[];
}): PriceSelection {
  const quote = input.quote;
  const knownAsOfDay = filingDateDay(input.knownAsOf);
  const generatedMs = isIsoInstant(input.generatedAt) ? Date.parse(input.generatedAt) : Number.NaN;
  const quoteMs = isIsoInstant(quote.asOf) ? Date.parse(quote.asOf) : Number.NaN;
  const ageSeconds = Number.isFinite(generatedMs) && Number.isFinite(quoteMs) ? Math.floor((generatedMs - quoteMs) / 1000) : null;
  const segment = quote.exchange === 'NSE' ? 'NSE_EQ' : quote.exchange === 'BSE' ? 'BSE_EQ' : null;
  const relatedActions = input.corporateActions.filter((action) =>
    action.subjectSecurityId === input.securityId || (action.subjectSecurityId === null && action.subjectIssuerId === input.issuerId),
  );
  let refusal: string | null = null;
  if (knownAsOfDay === null) {
    // An unknown filing date cannot establish a point-in-time cutoff; never pass it through as an empty bound.
    refusal = 'FILING_DATE_UNKNOWN';
  } else if (quote.identityMatch === 'MISMATCHED' || quote.issuerId !== input.issuerId || quote.securityId !== input.securityId ||
    quote.listingId.trim() === '' || segment === null || quote.exchangeSegment !== segment ||
    (quote.value !== null && (quote.companyId.trim() === '' || quote.providerSecurityId.trim() === '' ||
      quote.returnedCompanyId !== quote.companyId || quote.returnedExchange !== quote.exchange))) refusal = 'QUOTE_IDENTITY_MISMATCH';
  else if (quote.outcome !== 'CURRENT' || quote.value === null) refusal = quote.outcome === 'UNMAPPED' ? 'QUOTE_IDENTITY_UNMAPPED' : 'QUOTE_UNAVAILABLE_OR_SUPPRESSED';
  else if (quote.identityMatch !== 'MATCHED' || quote.companyId.trim() === '' || quote.providerSecurityId.trim() === '' ||
    quote.returnedCompanyId !== quote.companyId || quote.returnedExchange !== quote.exchange) refusal = 'QUOTE_IDENTITY_MISMATCH';
  else if (!isIsoInstant(input.generatedAt) || !isIsoInstant(quote.asOf) || !isIsoInstant(quote.receivedAt) ||
    !isIsoInstant(quote.evaluatedAt) || !isIsoInstant(quote.freshnessStatus?.evaluatedAt ?? null)) refusal = 'QUOTE_TEMPORAL_PROVENANCE_INCOMPLETE';
  else if (quote.freshnessStatus?.asOf !== quote.asOf || quote.freshnessStatus?.timestampEvidence !== 'VALID') refusal = 'QUOTE_FRESHNESS_TIMESTAMP_MISMATCH';
  else if (Date.parse(quote.asOf!) > Date.parse(quote.receivedAt!)) refusal = 'QUOTE_RECEIVED_BEFORE_OBSERVATION';
  else if (Date.parse(quote.receivedAt!) > Date.parse(quote.evaluatedAt!)) refusal = 'QUOTE_EVALUATED_BEFORE_RECEIPT';
  else if (Date.parse(quote.evaluatedAt!) > Date.parse(quote.freshnessStatus!.evaluatedAt!)) refusal = 'QUOTE_FRESHNESS_EVALUATED_BEFORE_QUOTE';
  else if (Date.parse(quote.freshnessStatus!.evaluatedAt!) > generatedMs) refusal = 'QUOTE_EVALUATION_AFTER_RUN_CLOCK';
  else if (quote.qualityState !== 'GOOD' || quote.freshness !== 'SNAPSHOT' || quote.freshnessVerdict !== 'GOOD' ||
    quote.freshnessStatus?.freshness !== 'SNAPSHOT' || quote.freshnessStatus.verdict !== 'GOOD' ||
    quote.freshnessStatus.eligibleForUse !== true || quote.freshnessStatus.suppressExecution !== false ||
    quote.freshnessStatus.staleConcessionActive !== false) refusal = 'QUOTE_NOT_ELIGIBLE';
  else if (quote.freshnessStatus?.calendarMode !== 'SESSION_CALENDAR_CONFIGURED' ||
    quote.freshnessStatus.calendarAssessment !== 'COVERED' || quote.freshnessStatus.sessionState !== 'OPEN' ||
    typeof quote.freshnessStatus.calendarVersion !== 'string' || quote.freshnessStatus.calendarVersion.trim() === '' ||
    !isSha256Digest(quote.freshnessStatus.calendarDigest) ||
    !isSha256Digest(quote.freshnessStatus.sessionCalendarDigest) ||
    quote.freshnessStatus.calendarDigest !== quote.freshnessStatus.sessionCalendarDigest ||
    !isIsoInstant(quote.freshnessStatus.sessionOpenAt) || !isIsoInstant(quote.freshnessStatus.sessionCloseAt) ||
    Date.parse(quote.freshnessStatus.sessionOpenAt!) >= Date.parse(quote.freshnessStatus.sessionCloseAt!) ||
    Date.parse(quote.freshnessStatus.evaluatedAt!) < Date.parse(quote.freshnessStatus.sessionOpenAt!) ||
    Date.parse(quote.freshnessStatus.evaluatedAt!) >= Date.parse(quote.freshnessStatus.sessionCloseAt!) ||
    generatedMs < Date.parse(quote.freshnessStatus.sessionOpenAt!) ||
    generatedMs >= Date.parse(quote.freshnessStatus.sessionCloseAt!) ||
    quoteMs < Date.parse(quote.freshnessStatus.sessionOpenAt!)) refusal = 'QUOTE_SESSION_NOT_OPEN_OR_COVERED';
  else if (!Number.isFinite(generatedMs) || !Number.isFinite(quoteMs) || ageSeconds === null || ageSeconds < 0) refusal = 'QUOTE_TIMESTAMP_INVALID_OR_FUTURE';
  else if (quote.freshnessStatus?.thresholdSeconds === null || !Number.isFinite(quote.freshnessStatus?.thresholdSeconds) ||
    quote.freshnessStatus.thresholdSeconds <= 0 || quote.freshnessStatus.ageSeconds === null ||
    !Number.isFinite(quote.freshnessStatus.ageSeconds) || quote.freshnessStatus.ageSeconds < 0 ||
    Math.abs((Date.parse(quote.freshnessStatus.evaluatedAt!) - quoteMs) / 1000 - quote.freshnessStatus.ageSeconds) > 2) refusal = 'QUOTE_FRESHNESS_AGE_INCONSISTENT';
  else if (ageSeconds > quote.freshnessStatus.thresholdSeconds) refusal = 'QUOTE_OUTSIDE_PROVIDER_FRESHNESS_LIMIT';
  else if (ageSeconds > PERSONAL_QUOTE_VALUATION_POLICY.maxAgeSeconds) refusal = 'QUOTE_OUTSIDE_VALUATION_AGE_LIMIT';
  else if (quote.asOf.slice(0, 10) < knownAsOfDay!) refusal = 'PRICE_PREDATES_KNOWLEDGE_CUTOFF';
  else if (!Number.isFinite(quote.value) || quote.value <= 0 || quote.currency !== 'INR') refusal = 'QUOTE_VALUE_INVALID';
  else if (input.coverageRequiredFrom === null || input.corporateActionCoverage === null || input.corporateActionCoverage.status !== 'COMPLETE' ||
    input.corporateActionCoverage.issuerId !== input.issuerId || input.corporateActionCoverage.securityId !== input.securityId ||
    input.corporateActionCoverage.coveredFrom > input.coverageRequiredFrom ||
    input.corporateActionCoverage.coveredThrough < input.generatedAt.slice(0, 10) ||
    !isIsoInstant(input.corporateActionCoverage.checkedAt) ||
    Date.parse(input.corporateActionCoverage.checkedAt) > generatedMs) refusal = 'CORPORATE_ACTION_COVERAGE_UNESTABLISHED';
  else if (relatedActions.some((action) =>
    action.perShareComparable === false && action.effectiveDate <= input.generatedAt.slice(0, 10),
  )) refusal = 'UNADJUSTED_PRICE_ACROSS_CORPORATE_ACTION';

  const providerThresholdSeconds = quote.freshnessStatus?.thresholdSeconds ?? null;
  const evidence: QuoteValuationEvidence = {
    ...quote,
    corporateActionCoverage: input.corporateActionCoverage === null ? null : {
      ...input.corporateActionCoverage,
      ...(input.coverageRequiredFrom === null ? {} : { requiredFrom: input.coverageRequiredFrom }),
    },
    corporateActions: relatedActions.map((action) => ({
      actionId: action.actionId,
      type: action.type,
      effectiveDate: action.effectiveDate,
      perShareComparable: action.perShareComparable,
      adjustmentFactor: action.adjustmentFactor,
      factorBasis: action.factorBasis,
      sourceRef: action.sourceRef,
    })),
    eligibility: {
      eligible: refusal === null,
      policy: PERSONAL_QUOTE_VALUATION_POLICY.version,
      maxAgeSeconds: PERSONAL_QUOTE_VALUATION_POLICY.maxAgeSeconds,
      providerThresholdSeconds,
      effectiveAgeLimitSeconds: providerThresholdSeconds === null ? null : Math.min(PERSONAL_QUOTE_VALUATION_POLICY.maxAgeSeconds, providerThresholdSeconds),
      observedAgeSeconds: ageSeconds,
      refusal,
    },
  };
  const source = {
    kind: 'MARKET_PRICE' as const,
    ref: `W29_D01_QUOTE:${quote.companyId}:${quote.securityId}:${quote.listingId}:${quote.asOf ?? 'NO_AS_OF'}`,
    filedAt: quote.asOf ?? input.generatedAt,
  };
  const presentQuote = quote.value === null ? null : present(quote.value, source, { basis: 'AS_FILED', periodEnd: quote.asOf?.slice(0, 10) ?? input.generatedAt.slice(0, 10) });
  const observation: NumericObservation = refusal === null && presentQuote !== null
    ? presentQuote
    : {
        ...(presentQuote ?? { value: null, presence: 'MISSING' as const, reason: 'PRICE_UNAVAILABLE' as const, source }),
        value: null,
        presence: 'MISSING',
        reason: refusal === 'PRICE_OUTSIDE_VALUATION_AGE_LIMIT' || refusal === 'QUOTE_OUTSIDE_PROVIDER_FRESHNESS_LIMIT' || refusal === 'QUOTE_FRESHNESS_AGE_INCONSISTENT' || refusal === 'PRICE_PREDATES_KNOWLEDGE_CUTOFF' || refusal === 'UNADJUSTED_PRICE_ACROSS_CORPORATE_ACTION'
          ? 'PRICE_STALE'
          : 'PRICE_UNAVAILABLE',
        note: refusal === 'FILING_DATE_UNKNOWN'
          ? 'filing date is unknown or invalid; the knowledge cutoff cannot be established'
          : refusal ?? 'QUOTE_UNAVAILABLE',
      };
  return {
    observation,
    asOf: quote.asOf,
    refusal,
    quoteEvidence: evidence,
    priceBasis: 'PERSONAL_W29_QUOTE',
  };
}

/** Margin of safety against the intrinsic midpoint and low, with the policy band. */
export function buildMarginOfSafety(price: PriceSelection, intrinsic: IntrinsicRange | null): MarginOfSafetyBlock {
  const priceObservation = price.observation;
  if (intrinsic === null) {
    return {
      price: priceObservation,
      priceAsOf: price.asOf,
      mosVsMid: notComputable('POLICY_INPUTS_UNAVAILABLE'),
      mosVsLow: notComputable('POLICY_INPUTS_UNAVAILABLE'),
      band: null,
      bandPolicyVersion: MOS_POLICY_VERSION,
      refusal: price.refusal ?? 'INTRINSIC_WITHHELD',
    };
  }

  const mid = intrinsic.perShare.mid;
  const low = intrinsic.perShare.low;
  if (priceObservation.presence !== 'PRESENT' || priceObservation.value === null) {
    return {
      price: priceObservation,
      priceAsOf: price.asOf,
      mosVsMid: notComputable(priceObservation.reason ?? 'PRICE_UNAVAILABLE'),
      mosVsLow: notComputable(priceObservation.reason ?? 'PRICE_UNAVAILABLE'),
      band: null,
      bandPolicyVersion: MOS_POLICY_VERSION,
      refusal: price.refusal ?? 'PRICE_UNAVAILABLE',
    };
  }

  const priceValue = priceObservation.value;
  if (mid.presence !== 'PRESENT' || mid.value === null || mid.value === 0) {
    return {
      price: priceObservation,
      priceAsOf: price.asOf,
      mosVsMid: notComputable('DIVISION_BY_ZERO'),
      mosVsLow: notComputable('DIVISION_BY_ZERO'),
      band: null,
      bandPolicyVersion: MOS_POLICY_VERSION,
      refusal: 'INTRINSIC_WITHHELD',
    };
  }

  const mosMid = (mid.value - priceValue) / mid.value;
  const mosLow =
    low.presence === 'PRESENT' && low.value !== null && low.value !== 0
      ? (low.value - priceValue) / low.value
      : null;

  return {
    price: priceObservation,
    priceAsOf: price.asOf,
    mosVsMid: present(mosMid, { kind: 'DERIVED', ref: 'mos/1.0.0' }, { basis: 'DERIVED' }),
    mosVsLow:
      mosLow === null
        ? notComputable('POLICY_INPUTS_UNAVAILABLE')
        : present(mosLow, { kind: 'DERIVED', ref: 'mos/1.0.0' }, { basis: 'DERIVED' }),
    band: mosBandFor(mosMid),
    bandPolicyVersion: MOS_POLICY_VERSION,
    refusal: null,
  };
}
