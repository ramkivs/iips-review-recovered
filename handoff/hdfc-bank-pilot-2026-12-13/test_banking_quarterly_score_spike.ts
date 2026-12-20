import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fields, Observation, runSyntheticQuarter, TEST_ISSUER} from './banking_quarterly_score_spike';
const end='2026-09-30', published='2026-10-17', asOf='2026-12-13';
const nums:Record<string,number> = {ROA:1, ROE:12, NIM:3.2, CASA:40, GNPA:2.5, NNPA:0.8, CET1:12, CAR:16};
const rows=():Observation[] => Object.entries(fields).map(([field,[,basis]])=>({field,basis,value:nums[field],issuer:TEST_ISSUER,scope:'STANDALONE',periodEnd:end,published,unit:'PERCENT',sourceId:'fictional',evidenceVerified:true,rightsVerified:true}));
const change=(name:string,patch:Partial<Observation>)=>rows().map(r=>r.field===name?{...r,...patch}:r);
const run=(r=rows(), issuer=TEST_ISSUER, date=asOf)=>runSyntheticQuarter(r,issuer,end,date);
const has=(r:ReturnType<typeof run>, issue:string)=>assert.ok(r.state==='WITHHELD' && r.issues.includes(issue),JSON.stringify(r));
test('complete fictional quarter runs through frozen engine only',()=>{
 const r=run(); assert.equal(r.state,'SYNTHETIC_SCORE_ONLY'); if(r.state!=='SYNTHETIC_SCORE_ONLY') return;
 assert.equal(r.composite,65.1); assert.equal(r.pillars.profitability,61); assert.equal(r.pillars['growth'],50); assert.equal(r.pillars['valuation'],50); assert.equal(r.pillars['operating-efficiency'],50); assert.match(r.limitations.join(' '),/not an HDFC score/);
});
test('real issuer is rejected and cannot be routed',()=>{has(run(rows(),'HDFC BANK'),'SYNTHETIC_ISSUER_ONLY');});
test('same-day EOD works, future and malformed publication refuse',()=>{
 assert.equal(run(rows(),TEST_ISSUER,published).state,'SYNTHETIC_SCORE_ONLY');
 has(run(change('ROA',{published:'2026-12-14'})),'ROA:NOT_YET_PUBLIC');
 has(run(change('ROA',{published:'bad'})),'ROA:INVALID_PUBLICATION_DATE');
 has(run(change('ROA',{published:'2026-09-29'})),'ROA:PUBLICATION_BEFORE_PERIOD');
});
test('135 days inclusive; day 136 and malformed dates refuse',()=>{
 assert.equal(run(rows(),TEST_ISSUER,'2027-02-12').state,'SYNTHETIC_SCORE_ONLY');
 has(run(rows(),TEST_ISSUER,'2027-02-13'),'STALE_PERIOD');
 has(run(rows(),TEST_ISSUER,'2026-02-30'),'INVALID_DATE');
});
test('missing, duplicate, nonfinite and wrong basis all refuse',()=>{
 has(run(rows().slice(1)),'ROA:MISSING_FIELD'); has(run([...rows(),rows()[0]]),'ROA:DUPLICATE_FIELD');
 has(run(change('ROA',{value:NaN})),'ROA:VALUE_INVALID'); has(run(change('ROA',{basis:'NOT_ANNUALIZED'})),'ROA:BASIS_MISMATCH');
});
test('inverted asserted cross-field displays withhold for review, not issuer error',()=>{
 has(run(change('NNPA',{value:3})),'NNPA:GNPA:ORDER_REQUIRES_REVIEW');
 has(run(change('CET1',{value:17})),'CET1:CAR:ORDER_REQUIRES_REVIEW');
 const ambiguous=change('GNPA',{value:0.98}).map(row=>row.field==='NNPA'?{...row,value:1.0}:row);
 has(run(ambiguous),'NNPA:GNPA:ORDER_REQUIRES_REVIEW');
});
test('mixed scopes, wrong quarter, rights and evidence refuse',()=>{
 has(run(change('ROE',{scope:'CONSOLIDATED'})),'ROE:SCOPE_MISMATCH'); has(run(change('ROE',{periodEnd:'2026-06-30'})),'ROE:PERIOD_MISMATCH');
 has(run(change('ROE',{rightsVerified:false})),'ROE:RIGHTS_UNVERIFIED'); has(run(change('ROE',{evidenceVerified:false})),'ROE:EVIDENCE_UNVERIFIED');
});
