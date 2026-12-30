import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parsePeriodCsv } from '../../src/investment/ingestion/builder';
import type { Scale } from '../../src/investment/contracts/period';

const ISSUER = 'IN:EQISIN:IN0000000011';
const REQUIRED_COLUMNS = [
  'issuer_id',
  'period_type',
  'fiscal_year',
  'period_start',
  'period_end',
  'statement_scope',
  'taxonomy',
  'basis',
  'filing_ref',
  'filed_at',
  'source_scale',
] as const;

function csvCell(value: string): string {
  return /[",]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function parseOne(field: string, raw: string, sourceScale: Scale) {
  const header = [...REQUIRED_COLUMNS, field];
  const row = [
    ISSUER,
    'ANNUAL',
    '2026',
    '2025-04-01',
    '2026-03-31',
    'CONSOLIDATED',
    'INDAS',
    'AS_FILED',
    'FIL-DECIMAL-TEST',
    '2026-08-26',
    sourceScale,
    raw,
  ].map(csvCell);
  return parsePeriodCsv({ name: 'periods.csv', text: `${header.join(',')}\n${row.join(',')}\n` }, undefined, true);
}

test('filed lakh decimals are shifted exactly for every previously affected value', () => {
  const cases = [
    ['OTHER_INCOME', '4937.39', 493_739_000],
    ['FINANCE_COSTS', '278.16', 27_816_000],
    ['NET_PROFIT', '16725.85', 1_672_585_000],
    ['TOTAL_ASSETS', '143774.52', 14_377_452_000],
    ['INVENTORIES', '17137.83', 1_713_783_000],
    ['INTEREST_PAID', '278.16', 27_816_000],
    ['OTHER_INCOME', '4957.65', 495_765_000],
    ['TAX_EXPENSE', '5187.31', 518_731_000],
    ['NET_PROFIT', '16402.58', 1_640_258_000],
    ['TOTAL_ASSETS', '144473.08', 14_447_308_000],
    ['CAPITAL_EXPENDITURE', '5365.31', 536_531_000],
  ] as const;

  for (const [field, raw, expected] of cases) {
    const { periods, issues } = parseOne(field, raw, 'LAKH');
    assert.deepEqual(issues, [], field);
    const observation = periods[0]?.values[field];
    assert.equal(observation?.presence, 'PRESENT', field);
    assert.equal(observation?.value, expected, field);
    assert.equal(JSON.stringify(observation?.value), JSON.stringify(expected), `${field} JSON representation`);
  }
});

test('decimal exponents, signs, separators, and all scale exponents are handled without float multiplication', () => {
  const cases = [
    ['1.23', 'UNIT', 1.23],
    ['1.23', 'THOUSAND', 1_230],
    ['1.23', 'LAKH', 123_000],
    ['1.23', 'MILLION', 1_230_000],
    ['1.23', 'CRORE', 12_300_000],
    ['-1.25', 'CRORE', -12_500_000],
    ['1e2', 'LAKH', 10_000_000],
    ['1.2e2', 'LAKH', 12_000_000],
    ['0.000001', 'LAKH', 0.1],
    ['1,234.56', 'THOUSAND', 1_234_560],
  ] as const;

  for (const [raw, scale, expected] of cases) {
    const field = raw.startsWith('-') ? 'NET_PROFIT' : 'REVENUE_FROM_OPERATIONS';
    const { periods, issues } = parseOne(field, raw, scale);
    assert.deepEqual(issues, [], `${raw} ${scale}`);
    assert.equal(periods[0]?.values[field]?.value, expected, `${raw} ${scale}`);
  }
});

test('per-share values remain unscaled and blank cells remain MISSING', () => {
  const perShare = parseOne('EPS_DILUTED', '3.69', 'LAKH');
  assert.deepEqual(perShare.issues, []);
  assert.equal(perShare.periods[0]?.values.EPS_DILUTED?.value, 3.69);

  const blank = parseOne('REVENUE_FROM_OPERATIONS', '', 'LAKH');
  assert.deepEqual(blank.issues, []);
  const observation = blank.periods[0]?.values.REVENUE_FROM_OPERATIONS;
  assert.equal(observation?.presence, 'MISSING');
  assert.equal(observation?.value, null);
  assert.equal(observation?.reason, 'NOT_REPORTED');
});
