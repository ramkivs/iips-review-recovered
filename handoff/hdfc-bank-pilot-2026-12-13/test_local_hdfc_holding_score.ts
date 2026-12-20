import {test} from 'node:test';
import assert from 'node:assert/strict';
import {linkLocalHdfcHolding} from './local_hdfc_holding_score';
import {prepareQuarterlyBanking} from '../../iips-platform/src/investment/quarterly-banking';

test('exact domestic HDFC ISIN links to the local provisional score, not a portfolio assertion',()=>{
 const r=linkLocalHdfcHolding(' ine040a01034 ');assert.equal(r.state,'LOCAL_ISIN_MATCH');
 if(r.state!=='LOCAL_ISIN_MATCH')return;
 assert.equal(r.score.composite,69.6);assert.equal(r.score.status,'LOCAL_PROVISIONAL_ONLY');assert.match(r.caveat,/ownership/);
 assert.equal(prepareQuarterlyBanking(r).code,'QUARTERLY_PATH_DISABLED');
});
test('rejects absent, wrong, malformed and symbol-only identity without exposing a score',()=>{
 for(const input of [null,'','HDFCBANK','500180','HDB','INE040A01035','INE009A01021']){
  const r=linkLocalHdfcHolding(input);assert.equal(r.state,'NOT_MATCHED');assert.equal(r.score,null);
 }
});
