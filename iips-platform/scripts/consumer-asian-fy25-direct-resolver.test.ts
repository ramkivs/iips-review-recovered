import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {replayAsianDirect} from './consumer-asian-fy25-direct-resolver';
const root=resolve(__dirname,'../..');
const report=JSON.parse(execFileSync('python',['-B',resolve(root,'scripts/consumer_asian_fy25_direct_capital.py')],{cwd:root,encoding:'utf8'}));
test('actual W07 and resolver reproduce both capital metrics',()=>{
 const r=replayAsianDirect(report);assert.equal(r.grossDebt,2290.29);assert.equal(r.debtEbitda,.360311);assert.equal(r.roic,17.689614);assert.equal(r.frozen,false);
});
test('refuses altered component and wrong report',()=>{
 const r=structuredClone(report);r.components.currentMaturities='15.91';assert.throws(()=>replayAsianDirect(r),/W07 mismatch/);
 assert.throws(()=>replayAsianDirect({...report,gateCounted:true}),/Unexpected report/);
});
