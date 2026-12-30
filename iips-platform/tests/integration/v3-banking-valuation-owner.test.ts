import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreBankingValuation, type BankingValuationInput } from '../../src/sector-engines/banking/v3/BankingV3Valuation';
const valid: BankingValuationInput = {bookValuePerShare:100, marketClose:100, bvpsBasis:'ISSUER_REPORTED_STANDALONE_ORDINARY', financialPublicationDate:'2026-04-24', closeDate:'2026-04-25'};
test('owner-locked P/B ladder scores endpoints and midpoints', () => {
  for (const [pb, expected] of [[0.5,100],[1,100],[1.5,87.5],[2,75],[2.5,62.5],[3,50],[3.5,37.5],[4,25],[4.5,12.5],[5,0],[6,0]]) {
    const result=scoreBankingValuation({...valid,marketClose:pb*100});
    assert.equal(result.state,'SCORED'); if (result.state==='SCORED') { assert.equal(result.score,expected); assert.equal(result.weight,15); }
  }
});
test('missing, non-positive or undated valuation masks without neutral substitution', () => {
  for (const override of [{bookValuePerShare:null},{bookValuePerShare:0},{bookValuePerShare:-1},{marketClose:null},{marketClose:0},{bvpsBasis:null},{financialPublicationDate:null},{financialPublicationDate:'2026-02-30'},{closeDate:'2026-04-24'},{closeDate:'2026-04-23'}] as const) {
    const result=scoreBankingValuation({...valid,...override}); assert.equal(result.state,'MASKED'); assert.equal(result.weight,0);
  }
});
