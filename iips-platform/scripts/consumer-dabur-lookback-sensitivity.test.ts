import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {compareLookback} from './consumer-dabur-lookback-sensitivity';
const root=resolve(__dirname,'../..');
const data=JSON.parse(execFileSync('python',['-B',resolve(root,'scripts/consumer_dabur_fy25_recheck.py')],{cwd:root,encoding:'utf8'}));
const pool=JSON.parse(readFileSync(resolve(root,'handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json'),'utf8'));
test('real resolver measures FY22 comparative sensitivity without admitting it',()=>{
 const r=compareLookback(data.sourceHistory,pool.observations);
 assert.deepEqual(r.map(x=>[x.candidateWindow.resilience,x.hypotheticalExtraComparative.resilience]),[[0.98878,0.984863],[0.990067,0.986435]]);
 assert.deepEqual(r.map(x=>[x.candidateWindow.composite,x.hypotheticalExtraComparative.composite]),[[75,75],[82.5,82.5]]);
 assert.ok(r.every(x=>!x.extraYearEligibilityProven&&x.status==='SENSITIVITY_ONLY_NOT_ADMITTED'));
 assert.deepEqual(compareLookback([...data.sourceHistory].reverse(),pool.observations),r);
});
test('rejects missing years, absent terms, and changed baseline',()=>{
 assert.throws(()=>compareLookback(data.sourceHistory.slice(1),pool.observations),/four statements/);
 const missing=structuredClone(data.sourceHistory);missing[0].rows.pbt.prior='';
 assert.throws(()=>compareLookback(missing,pool.observations),/Missing pbt/);
 const altered=structuredClone(pool.observations);altered.find((x:any)=>x.recordId==='sector.consumer:DABUR:2025-03-31').metrics.marginResilience=.5;
 assert.throws(()=>compareLookback(data.sourceHistory,altered),/Baseline mismatch/);
});
