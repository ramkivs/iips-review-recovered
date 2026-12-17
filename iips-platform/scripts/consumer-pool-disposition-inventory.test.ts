import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {reconcileConsumerDisposition} from './consumer-pool-disposition-inventory';
const root=resolve(__dirname,'../..'),h=join(root,'handoff/consumer-e06-2026-12-13');
const pool=JSON.parse(readFileSync(join(h,'reviews/consumer_asian_capital_pool.review.json'),'utf8'));
const r=pool.observations.find((x:any)=>x.recordId==='sector.consumer:HINDUSTAN_UNILEVER:2026-03-31');
const dir=join(h,'reconstructed-pilot/HINDUSTAN_UNILEVER_FY2025-26');
const base={name:'base',record:JSON.parse(readFileSync(join(dir,'consumer_v3_local_seal.json'),'utf8'))};
const supplement={name:'supplement',record:JSON.parse(readFileSync(join(dir,'consumer_v3_contribution_supplement.json'),'utf8'))};
test('reconciles all 14 local-seal dispositions without treating missing as NA',()=>{
 const text=execFileSync(process.execPath,['--import','tsx',resolve(__dirname,'consumer-pool-disposition-inventory.ts')],{cwd:resolve(__dirname,'..'),encoding:'utf8'});
 const x=JSON.parse(text);assert.equal(x.recordsChecked,14);assert.equal(x.populatedMetricValues,43);assert.equal(x.missingMetricValues,55);
 assert.equal(x.missingWithoutRecordedReason,0);assert.equal(x.noEstimateStatus,'UNKNOWN');assert.equal(x.independentRecordsAudited,0);
 assert.equal(x.genuineNaVerified,0);assert.equal(x.frozen,false);assert.equal(x.gateCounted,false);
});
test('refuses changed inputs, wrong supplement binding and hidden metric',()=>{
 const x=reconcileConsumerDisposition(r,[base],[supplement]);assert.equal(x.dispositions.find(d=>d.field==='priceContribution')?.origin,'SUPPLEMENT');
 const changed=structuredClone(supplement);changed.record.inputs.priceContribution=21;
 assert.throws(()=>reconcileConsumerDisposition(r,[base],[changed]),/Value mismatch/);
 const wrong=structuredClone(supplement);wrong.record.baseSeal='0'.repeat(64);
 assert.throws(()=>reconcileConsumerDisposition(r,[base],[wrong]),/Supplement binding mismatch/);
 const hidden=structuredClone(supplement);hidden.record.inputs.revenueGrowth=4;
 assert.throws(()=>reconcileConsumerDisposition(r,[base],[hidden]),/Unaccounted input/);
});
