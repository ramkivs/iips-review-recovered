// Synthetic frozen-engine sensitivity only: not HDFC, calibration approval or qualification.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BankingScoreEngine} from '../../iips-platform/src/sector-engines/banking/scoring/BankingScoreEngine';
const engine = new BankingScoreEngine();
const base = {'BM-001':1.5,'BM-002':13,'BM-003':3,'BM-004':35,'BM-005':2,'BM-006':0.8,'BM-014':12,'BM-015':16};
const score = (change: Record<string,number> = {}) => engine.score({...base,...change});
test('fictional unannualized ROA versus annualized changes full score', () => {
  const a=score({'BM-001':0.45}), b=score({'BM-001':1.8});
  assert.equal(a.pillars.profitability,57.5);
  assert.equal(b.pillars.profitability,73.5);
  assert.equal(a.composite,64.4);
  assert.equal(b.composite,67.6);
});
test('strict ROA boundary moves composite even at tiny input difference', () => {
  const a=score({'BM-001':1.8}), b=score({'BM-001':1.8001});
  assert.equal(a.pillars.profitability,73.5);
  assert.equal(b.pillars.profitability,79.5);
  assert.equal(Math.round((b.composite-a.composite)*10)/10,1.2);
});
test('ROE boundary moves composite even at tiny input difference', () => {
  const a=score({'BM-002':12.9999}), b=score({'BM-002':13});
  assert.equal(a.pillars.profitability,69);
  assert.equal(b.pillars.profitability,73.5);
  assert.equal(Math.round((b.composite-a.composite)*10)/10,0.9);
});
