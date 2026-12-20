import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareQuarterlyBanking,QUARTERLY_BANKING_SCHEMA,type QuarterlyBankingRequestClaim} from '../../src/investment/quarterly-banking';

test('reserved schema refuses even a complete-shaped claim; no score or plan is returned',()=>{
 const claim:QuarterlyBankingRequestClaim={schema:QUARTERLY_BANKING_SCHEMA,asOfEodDate:'2026-12-13',portfolioId:'fictional',portfolioRevision:1,holdingIndex:0,securityId:'fictional',issuerId:'fictional',periodType:'QUARTER',statementScope:'STANDALONE',periodStart:'2026-07-01',periodEnd:'2026-09-30',snapshotVersion:'fictional',snapshotSha256:'asserted',snapshotPublishedDate:'2026-10-17',leaves:[]};
 const result=prepareQuarterlyBanking(claim);
 assert.deepEqual(result,{state:'WITHHELD',code:'QUARTERLY_PATH_DISABLED',detail:'Quarterly Banking qualification and execution are not enabled.'});
 assert.ok(Object.isFrozen(result));assert.ok(!('score' in result));assert.ok(!('inputs' in result));
});
test('malformed, null and apparent enable flags cannot bypass the disabled boundary',()=>{
 for(const request of [null,undefined,42,{}, {enabled:true,approved:true,issuerId:'HDFC BANK'}, {schema:QUARTERLY_BANKING_SCHEMA,leaves:[{valueDecimal:'1'}]}]) assert.equal(prepareQuarterlyBanking(request).code,'QUARTERLY_PATH_DISABLED');
});
test('disabled boundary does not access or mutate caller input',()=>{
 const value=new Proxy({},{get(){throw new Error('must not read');},ownKeys(){throw new Error('must not enumerate');}});
 assert.equal(prepareQuarterlyBanking(value).state,'WITHHELD');
});
