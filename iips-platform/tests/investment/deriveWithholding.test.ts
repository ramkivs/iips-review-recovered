import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { LINE_ITEMS } from '../../src/investment/contracts/lineItems';
import { missing, present } from '../../src/investment/contracts/observation';
import { deriveLineItems, reviewDerivationWithholding } from '../../src/investment/fundamentals/derive';
import { parsePeriodCsv } from '../../src/investment/ingestion/builder';

const PERIOD_END = '2026-03-31';
const REF = 'filing-derive-withholding';
const filed = (value: number) => present(value, { kind: 'FILING', ref: REF }, { periodEnd: PERIOD_END });

function csv(normalized: boolean, netCashFlow = '60'): string {
  const metadata = 'issuer_id,period_type,fiscal_year,period_start,period_end,statement_scope,taxonomy,basis,filing_ref,filed_at,source_scale';
  const version = normalized ? ',normalization_version' : '';
  const items = ',OPERATING_CASH_FLOW,INVESTING_CASH_FLOW,FINANCING_CASH_FLOW,NET_CASH_FLOW';
  const row = `IN:ISIN:TEST,ANNUAL,2026,2025-04-01,${PERIOD_END},CONSOLIDATED,INDAS,AS_FILED,${REF},2026-05-01,UNIT${normalized ? ',in-fin/1.0.0' : ''},10,20,30,${netCashFlow}`;
  return `${metadata}${version}${items}\n${row}\n`;
}

describe('derived cash-flow metadata and withholding review details', () => {
  test('NET_CASH_FLOW is derived while legacy filed observations remain readable', () => {
    assert.equal(LINE_ITEMS.NET_CASH_FLOW.reported, false);
    const legacy = parsePeriodCsv({ name: 'legacy.csv', text: csv(false) });
    assert.equal(legacy.issues.some((issue) => issue.code === 'DERIVED_ITEM_REPORTED'), false);
    assert.equal(legacy.periods[0]?.values.NET_CASH_FLOW?.value, 60);

    const normalized = parsePeriodCsv({ name: 'normalized.csv', text: csv(true) });
    assert.equal(normalized.issues.some((issue) => issue.code === 'DERIVED_ITEM_REPORTED'), true);
    assert.equal(normalized.periods[0]?.values.NET_CASH_FLOW?.presence, 'MISSING');
    assert.equal(normalized.periods[0]?.values.NET_CASH_FLOW?.value, null);
  });

  test('legacy filed NIL observations remain compatible while normalized NIL is refused', () => {
    const wording = 'NIL: the cash flow statement presents no net cash flow';
    const legacy = parsePeriodCsv({ name: 'legacy-nil.csv', text: csv(false, wording) });
    assert.equal(legacy.issues.some((issue) => issue.code === 'NIL_ON_DERIVED_ITEM'), false);
    assert.equal(legacy.periods[0]?.values.NET_CASH_FLOW?.presence, 'NIL_BY_DISCLOSURE');
    assert.equal(legacy.periods[0]?.values.NET_CASH_FLOW?.value, null);
    assert.equal(legacy.periods[0]?.values.NET_CASH_FLOW?.note, wording.slice('NIL:'.length).trim());

    const normalized = parsePeriodCsv({ name: 'normalized-nil.csv', text: csv(true, wording) });
    assert.equal(normalized.issues.some((issue) => issue.code === 'NIL_ON_DERIVED_ITEM'), true);
    assert.equal(normalized.periods[0]?.values.NET_CASH_FLOW?.presence, 'MISSING');
  });

  test('normalized input derives NET_CASH_FLOW from its three sections', () => {
    const text = [
      'issuer_id,period_type,fiscal_year,period_start,period_end,statement_scope,taxonomy,basis,filing_ref,filed_at,source_scale,normalization_version,OPERATING_CASH_FLOW,INVESTING_CASH_FLOW,FINANCING_CASH_FLOW',
      `IN:ISIN:TEST,ANNUAL,2026,2025-04-01,${PERIOD_END},CONSOLIDATED,INDAS,AS_FILED,${REF},2026-05-01,UNIT,in-fin/1.0.0,10,20,30`,
      '',
    ].join('\n');
    const normalized = parsePeriodCsv({ name: 'normalized-derived.csv', text });
    assert.equal(normalized.issues.some((issue) => issue.code === 'DERIVED_ITEM_REPORTED'), false);
    assert.equal(normalized.periods[0]?.values.NET_CASH_FLOW, undefined);
    assert.equal(normalized.periods[0]?.derived.NET_CASH_FLOW?.presence, 'PRESENT');
    assert.equal(normalized.periods[0]?.derived.NET_CASH_FLOW?.value, 60);
  });

  test('a withheld derivation names its missing input and reason without turning the blank into zero', () => {
    const values = {
      OPERATING_CASH_FLOW: filed(10),
      INVESTING_CASH_FLOW: filed(20),
      FINANCING_CASH_FLOW: missing('NOT_REPORTED', { periodEnd: PERIOD_END }),
    };
    const result = deriveLineItems(values, PERIOD_END);
    assert.deepEqual(result.withheld.find((entry) => entry.id === 'NET_CASH_FLOW'), {
      id: 'NET_CASH_FLOW',
      missing: ['FINANCING_CASH_FLOW'],
      reason: 'NOT_REPORTED',
    });
    assert.equal(result.values.NET_CASH_FLOW, undefined);
    assert.equal(values.FINANCING_CASH_FLOW.value, null);
    assert.equal(values.FINANCING_CASH_FLOW.presence, 'MISSING');
  });

  test('omitted observation maps withhold every required input without crashing or inventing zero', () => {
    const result = deriveLineItems(undefined, PERIOD_END);
    assert.deepEqual(result.withheld.find((entry) => entry.id === 'NET_CASH_FLOW'), {
      id: 'NET_CASH_FLOW',
      missing: ['OPERATING_CASH_FLOW', 'INVESTING_CASH_FLOW', 'FINANCING_CASH_FLOW'],
      reason: 'NOT_REPORTED',
    });
    assert.equal(result.values.NET_CASH_FLOW, undefined);
    const review = reviewDerivationWithholding(undefined, PERIOD_END);
    assert.deepEqual(review.find((entry) => entry.id === 'NET_CASH_FLOW')?.missingInputs, [
      'OPERATING_CASH_FLOW',
      'INVESTING_CASH_FLOW',
      'FINANCING_CASH_FLOW',
    ]);
  });

  test('the review projection carries missingInputs and reason without changing the observations', () => {
    const values = {
      OPERATING_CASH_FLOW: filed(10),
      INVESTING_CASH_FLOW: filed(20),
      FINANCING_CASH_FLOW: missing('NOT_REPORTED', { periodEnd: PERIOD_END }),
    };
    const review = reviewDerivationWithholding(values, PERIOD_END);
    assert.deepEqual(review.find((entry) => entry.id === 'NET_CASH_FLOW'), {
      id: 'NET_CASH_FLOW',
      missingInputs: ['FINANCING_CASH_FLOW'],
      reason: 'NOT_REPORTED',
    });
    assert.equal(deriveLineItems(values, PERIOD_END).values.NET_CASH_FLOW, undefined);
    assert.equal(values.FINANCING_CASH_FLOW.value, null);
    assert.equal(values.FINANCING_CASH_FLOW.presence, 'MISSING');
  });
});
