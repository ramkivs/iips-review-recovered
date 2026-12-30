/** W-33: quote-backed valuation eligibility is distinct from the preserved R-6 dataset rule. */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { assessCompany } from '../../src/investment/assessment/engine';
import { selectPersonalQuotePrice, PERSONAL_QUOTE_VALUATION_POLICY } from '../../src/investment/assessment/margin';
import type { QuoteValuationEvidence } from '../../src/investment/assessment/types';
import type { CorporateActionRecord } from '../../src/investment/fundamentals/types';
import { techAssessmentInput, techDataset, TECH_ISSUER } from './assessmentFixtures';

const AS_OF = '2026-07-25T00:10:00.000Z';
const GENERATED_AT = '2026-07-25T00:15:00.000Z';
const quote = (overrides: Partial<QuoteValuationEvidence> = {}): QuoteValuationEvidence => ({
  source: 'W29_D01_QUOTE',
  issuerId: TECH_ISSUER,
  securityId: TECH_ISSUER,
  providerSecurityId: 'ISIN:IN00000000001:EQ',
  listingId: 'IN:NSE:TECH:EQ:EQUITY',
  identityMatch: 'MATCHED',
  exchange: 'NSE',
  exchangeSegment: 'NSE_EQ',
  companyId: 'EQ_PROVIDER_TEST',
  returnedCompanyId: 'EQ_PROVIDER_TEST',
  returnedExchange: 'NSE',
  providerSymbol: 'TECH',
  value: 850.25,
  currency: 'INR',
  asOf: AS_OF,
  receivedAt: '2026-07-25T00:10:00.100Z',
  evaluatedAt: '2026-07-25T00:10:00.200Z',
  outcome: 'CURRENT',
  qualityState: 'GOOD',
  freshness: 'SNAPSHOT',
  freshnessVerdict: 'GOOD',
  freshnessStatus: {
    asOf: AS_OF,
    evaluatedAt: '2026-07-25T00:10:01.000Z',
    verdict: 'GOOD',
    freshness: 'SNAPSHOT',
    eligibleForUse: true,
    staleConcessionActive: false,
    suppressExecution: false,
    timestampEvidence: 'VALID',
    ageSeconds: 1,
    thresholdSeconds: 900,
    calendarMode: 'SESSION_CALENDAR_CONFIGURED',
    calendarAssessment: 'COVERED',
    sessionState: 'OPEN',
    calendarVersion: 'synthetic-session-calendar-v1',
    calendarDigest: `sha256:${'a'.repeat(64)}`,
    sessionCalendarDigest: `sha256:${'a'.repeat(64)}`,
    sessionOpenAt: '2026-07-25T00:00:00.000Z',
    sessionCloseAt: '2026-07-25T01:00:00.000Z',
  },
  providerQualification: 'SYNTHETIC_ONLY_NOT_LIVE_QUALIFIED',
  corporateActionTableVersion: 'sha256:synthetic-actions-v1',
  corporateActionCoverage: {
    requiredFrom: '2026-07-23', issuerId: TECH_ISSUER, securityId: TECH_ISSUER,
    coveredFrom: '1900-01-01', coveredThrough: '2026-07-25',
    checkedAt: '2026-07-25T00:12:00.000Z', sourceRef: 'synthetic-coverage-attestation', status: 'COMPLETE',
  },
  corporateActions: [],

  provenance: {
    sourceClassification: 'SYNTHETIC_FIXTURE',
    dataVersion: 'synthetic-fixture-v1',
    lineageHash: 'synthetic-lineage-hash',
    vendorTier: 'TEST_ONLY',
  },
  adjustment: null,
  eligibility: {
    eligible: false,
    policy: 'personal-quote-valuation/1.0.0',
    maxAgeSeconds: PERSONAL_QUOTE_VALUATION_POLICY.maxAgeSeconds,
    providerThresholdSeconds: 900,
    effectiveAgeLimitSeconds: 900,
    observedAgeSeconds: null,
    refusal: 'NOT_EVALUATED',
  },
  ...overrides,
});

function select(q: QuoteValuationEvidence, extra: Partial<Parameters<typeof selectPersonalQuotePrice>[0]> = {}) {
  return selectPersonalQuotePrice({
    quote: q,
    issuerId: TECH_ISSUER,
    securityId: TECH_ISSUER,
    knownAsOf: '2026-07-23T17:44:46Z',
    generatedAt: GENERATED_AT,
    coverageRequiredFrom: '2026-07-23',
    corporateActionCoverage: extra.corporateActionCoverage === undefined ? q.corporateActionCoverage : extra.corporateActionCoverage,
    corporateActions: [],
    ...extra,
  });
}

describe('W-33 personal quote valuation policy', () => {
  test('accepts an exact NSE identity and retains the distinct quote source evidence', () => {
    const selected = select(quote());
    assert.equal(selected.refusal, null);
    assert.equal(selected.observation.value, 850.25);
    assert.equal(selected.priceBasis, 'PERSONAL_W29_QUOTE');
    assert.equal(selected.quoteEvidence?.source, 'W29_D01_QUOTE');
    assert.equal(selected.quoteEvidence?.eligibility.eligible, true);
    assert.equal(selected.quoteEvidence?.provenance?.sourceClassification, 'SYNTHETIC_FIXTURE');
  });

  test('accepts BSE only when the BSE listing, BSE segment and returned venue agree exactly', () => {
    const bse = quote({ listingId: 'IN:BSE:500209:EQ:EQUITY', exchange: 'BSE', exchangeSegment: 'BSE_EQ', returnedExchange: 'BSE' });
    assert.equal(select(bse).refusal, null);
    assert.equal(select(quote({ exchange: 'BSE' })).refusal, 'QUOTE_IDENTITY_MISMATCH');
  });

  test('blank and invalid filing dates refuse the personal quote explicitly', () => {
    for (const knownAsOf of ['', 'not-a-date', '2026-02-30']) {
      const selected = select(quote(), { knownAsOf });
      assert.equal(selected.refusal, 'FILING_DATE_UNKNOWN');
      assert.equal(selected.observation.presence, 'MISSING');
      assert.equal(selected.observation.reason, 'PRICE_UNAVAILABLE');
      assert.match(selected.observation.note ?? '', /unknown or invalid/);
      assert.equal(selected.quoteEvidence?.eligibility.refusal, 'FILING_DATE_UNKNOWN');
    }
  });

  test('earlier and later valid filing dates retain their personal-quote cutoff outcomes', () => {
    const earlier = select(quote(), { knownAsOf: '2026-07-23' });
    assert.equal(earlier.refusal, null);
    assert.equal(earlier.observation.presence, 'PRESENT');

    const later = select(quote(), { knownAsOf: '2026-07-26' });
    assert.equal(later.refusal, 'PRICE_PREDATES_KNOWLEDGE_CUTOFF');
    assert.equal(later.observation.presence, 'MISSING');
  });

  test('rejects a stale quote even when upstream still says CURRENT, using the valuation-specific 15 minute limit', () => {
    const selected = select(quote(), { generatedAt: '2026-07-25T00:26:00.000Z' });
    assert.equal(selected.refusal, 'QUOTE_OUTSIDE_PROVIDER_FRESHNESS_LIMIT');
    assert.equal(selected.quoteEvidence?.eligibility.maxAgeSeconds, 900);
    assert.equal(selected.observation.presence, 'MISSING');
  });

  test('rechecks stricter provider threshold against assessment clock, even when source verdict says GOOD', () => {
    const q = quote({ freshnessStatus: { ...quote().freshnessStatus!, thresholdSeconds: 60 } });
    assert.equal(select(q, { generatedAt: '2026-07-25T00:12:00.000Z' }).refusal, 'QUOTE_OUTSIDE_PROVIDER_FRESHNESS_LIMIT');
  });

  test('empty corporate-action rows do not establish issuer/security coverage', () => {
    const q = quote({ corporateActionCoverage: null });
    assert.equal(select(q).refusal, 'CORPORATE_ACTION_COVERAGE_UNESTABLISHED');
  });

  test('refuses a same-version local calendar whose content digest differs from IPD', () => {
    const q = quote({
      freshnessStatus: { ...quote().freshnessStatus!, sessionCalendarDigest: `sha256:${'b'.repeat(64)}` },
    });
    assert.equal(select(q).refusal, 'QUOTE_SESSION_NOT_OPEN_OR_COVERED');
  });

  test('refuses after-hours or unproven session evidence', () => {
    const q = quote({ freshnessStatus: { ...quote().freshnessStatus!, sessionState: 'CLOSED' } });
    assert.equal(select(q).refusal, 'QUOTE_SESSION_NOT_OPEN_OR_COVERED');
    const missingCalendar = quote({ freshnessStatus: { ...quote().freshnessStatus!, calendarAssessment: 'NOT_CONFIGURED' } });
    assert.equal(select(missingCalendar).refusal, 'QUOTE_SESSION_NOT_OPEN_OR_COVERED');
    const missingSessionBounds = quote({ freshnessStatus: { ...quote().freshnessStatus!, sessionCloseAt: null } });
    assert.equal(select(missingSessionBounds).refusal, 'QUOTE_SESSION_NOT_OPEN_OR_COVERED');
  });

  test('refuses when assessment time crosses the attested session close after freshness was evaluated open', () => {
    const q = quote({
      freshnessStatus: { ...quote().freshnessStatus!, sessionCloseAt: '2026-07-25T00:15:00.000Z' },
    });
    assert.equal(select(q, { generatedAt: '2026-07-25T00:16:00.000Z' }).refusal, 'QUOTE_SESSION_NOT_OPEN_OR_COVERED');
  });

  test('rejects freshness evaluations later than the stated assessment clock', () => {
    assert.equal(select(quote(), { generatedAt: '2026-07-25T00:10:00.500Z' }).refusal, 'QUOTE_EVALUATION_AFTER_RUN_CLOCK');
  });

  test('requires observation, receipt, quote evaluation, freshness evaluation, and assessment clocks in order', () => {
    const badOrder = quote({ receivedAt: '2026-07-25T00:10:00.300Z' });
    assert.equal(select(badOrder).refusal, 'QUOTE_EVALUATED_BEFORE_RECEIPT');
  });

  test('rejects quote/freshness timestamp disagreement', () => {
    const selected = select(quote({
      freshnessStatus: { ...quote().freshnessStatus!, asOf: '2026-07-25T00:09:59.000Z' },
    }));
    assert.equal(selected.refusal, 'QUOTE_FRESHNESS_TIMESTAMP_MISMATCH');
  });

  test('identity mismatch is a distinct refusal even when W-32 has already redacted the returned value', () => {
    const selected = select(quote({ identityMatch: 'MISMATCHED', outcome: 'UNAVAILABLE', value: null }));
    assert.equal(selected.refusal, 'QUOTE_IDENTITY_MISMATCH');
    assert.equal(selected.observation.value, null);
  });

  test('suppressed and unmapped outcomes are refused rather than treated as a zero or a price', () => {
    assert.equal(select(quote({ outcome: 'UNAVAILABLE', value: null, qualityState: null, freshness: 'UNAVAILABLE' })).refusal, 'QUOTE_UNAVAILABLE_OR_SUPPRESSED');
    assert.equal(select(quote({ outcome: 'UNMAPPED', value: null })).refusal, 'QUOTE_IDENTITY_UNMAPPED');
  });

  test('a per-share corporate action without a quote adjustment factor withholds the quote', () => {
    const split: CorporateActionRecord = {
      actionId: 'CA-TECH-W33-SPLIT', type: 'SPLIT', effectiveDate: '2026-07-24',
      subjectIssuerId: TECH_ISSUER, subjectSecurityId: TECH_ISSUER, perShareComparable: false,
      adjustmentFactor: 2, factorBasis: 'synthetic action table evidence', successors: [], sourceRef: 'synthetic-action-row',
    };
    const selected = select(quote(), { corporateActions: [split] });
    assert.equal(selected.refusal, 'UNADJUSTED_PRICE_ACROSS_CORPORATE_ACTION');
    assert.equal(selected.quoteEvidence?.corporateActions[0]?.actionId, split.actionId);
    assert.equal(selected.quoteEvidence?.adjustment, null);
  });

  test('an explicitly selected but suppressed quote never falls back to an otherwise valid dataset price', () => {
    const rejectedQuote = quote({
      outcome: 'UNAVAILABLE', value: null, qualityState: null, freshness: 'UNAVAILABLE',
      freshnessVerdict: null, freshnessStatus: null,
    });
    const input = techAssessmentInput({
      generatedAt: GENERATED_AT,
      knownAsOf: '2026-07-23T17:44:46Z',
      dataset: techDataset({ prices: [{
        securityId: TECH_ISSUER, value: 800, currency: 'INR', asOf: '2026-07-24', kind: 'CLOSE',
        source: 'DATASET_EOD', sourceRef: 'synthetic-valid-dataset-eod', adjustment: null,
      }] }),
      marketQuote: rejectedQuote,
    });
    const result = assessCompany(input);
    assert.equal(result.payload.valuation.marginOfSafety?.price.value, null);
    assert.equal(result.payload.valuation.marginOfSafety?.refusal, 'QUOTE_UNAVAILABLE_OR_SUPPRESSED');
    assert.equal(result.payload.valuation.marginOfSafety?.priceBasis, 'PERSONAL_W29_QUOTE');
    assert.equal(result.payload.valuation.runLabel, 'PERSONAL_QUOTE_BACKED_NON_PRODUCTION');
  });

  test('uses the earliest selected financial period for action coverage and hashes the separate attestation', () => {
    const base = techAssessmentInput({ generatedAt: GENERATED_AT, knownAsOf: '2026-07-23T17:44:46Z' });
    const financialStart = base.dataset.periods
      .filter((period) => period.issuerId === TECH_ISSUER)
      .map((period) => period.period.periodEnd)
      .sort()[0]!;
    const q = quote();
    const complete = q.corporateActionCoverage!;
    const noActionsInput = { ...base, dataset: { ...base.dataset, corporateActions: [] } };
    const accepted = assessCompany({
      ...noActionsInput, marketQuote: q, marketQuoteCorporateActionCoverage: complete,
    });
    const late = assessCompany({
      ...noActionsInput, marketQuote: q,
      marketQuoteCorporateActionCoverage: { ...complete, coveredFrom: '2026-07-24' },
    });
    assert.equal(accepted.payload.valuation.marginOfSafety?.quoteEvidence?.corporateActionCoverage?.requiredFrom, financialStart);
    assert.equal(accepted.payload.valuation.marginOfSafety?.refusal, null);
    assert.equal(late.payload.valuation.marginOfSafety?.refusal, 'CORPORATE_ACTION_COVERAGE_UNESTABLISHED');
    assert.notEqual(accepted.inputDigest, late.inputDigest);
  });

  test('a different selected quote changes the input digest without changing dataset content identity', () => {
    const base = techAssessmentInput({ generatedAt: GENERATED_AT, knownAsOf: '2026-07-23T17:44:46Z' });
    const q1 = quote();
    const q2 = quote({ value: 851.25, asOf: '2026-07-25T00:11:00.000Z', receivedAt: '2026-07-25T00:11:00.100Z', evaluatedAt: '2026-07-25T00:11:00.200Z', freshnessStatus: { ...q1.freshnessStatus!, asOf: '2026-07-25T00:11:00.000Z', evaluatedAt: '2026-07-25T00:11:01.000Z', ageSeconds: 1 } });
    const first = assessCompany({ ...base, marketQuote: q1 });
    const second = assessCompany({ ...base, marketQuote: q2 });
    assert.notEqual(first.inputDigest, second.inputDigest);
    assert.equal(first.payload.data.contentDigest, second.payload.data.contentDigest);
    assert.equal(first.payload.valuation.marginOfSafety?.quoteEvidence?.asOf, AS_OF);
    assert.equal(second.payload.valuation.marginOfSafety?.quoteEvidence?.asOf, q2.asOf);
  });
});
