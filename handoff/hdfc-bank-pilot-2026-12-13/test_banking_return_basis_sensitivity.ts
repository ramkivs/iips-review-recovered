// Synthetic test against the frozen engine: not HDFC data, calibration or approval.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BankingScoreEngine } from '../../iips-platform/src/sector-engines/banking/scoring/BankingScoreEngine';
const engine = new BankingScoreEngine();
// Omit all other profitability inputs intentionally to isolate a component, never as qualified output.
const profit = (id: string, value: number) => engine.score({[id]: value}).pillars.profitability;
test('ROA is sensitive to duration and the strict 1.8 threshold', () => {
  assert.equal(profit('BM-001', .45), 35);
  assert.equal(profit('BM-001', 1.8), 75);
  assert.equal(profit('BM-001', 1.8001), 90);
});
test('ROE bands include 13 and 16 percent', () => {
  assert.equal(profit('BM-002', 12.9999), 60);
  assert.equal(profit('BM-002', 13), 75);
  assert.equal(profit('BM-002', 16), 90);
});
test('NIM crosses at 3 percent', () => {
  assert.equal(profit('BM-003', 2.9999), 55);
  assert.equal(profit('BM-003', 3), 70);
});
test('raw engine supplies neutral missing profitability; this is not qualification', () => {
  assert.equal(engine.score({}).pillars.profitability, 50);
});
