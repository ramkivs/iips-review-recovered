import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {selectConsumerRecordSample,selectConsumerMinimumRecordSample,replayConsumerScores,type Candidate} from './lib/consumerRecordAudit';
const pool=JSON.parse(readFileSync(resolve(__dirname,'../../handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json'),'utf8'));
const records:Candidate[]=pool.observations;
test('record audit sample is deterministic, 20 percent minimum, and includes extremes',()=>{
 const a=selectConsumerRecordSample(records);assert.deepEqual(a,selectConsumerRecordSample([...records].reverse()));
 assert.ok(a.length>=Math.ceil(records.length*.2));
 assert.ok(a.some(x=>x.reasons.includes('minimum-composite')));assert.ok(a.some(x=>x.reasons.includes('maximum-composite')));
 assert.equal(new Set(a.map(x=>x.recordId)).size,a.length);
});
test('refuses duplicate IDs, nonfinite values, and unknown segments',()=>{
 assert.throws(()=>selectConsumerRecordSample([...records,records[0]]),/Duplicate/);
 assert.throws(()=>selectConsumerRecordSample([{...records[0],composite:NaN}]),/Non-finite/);
 assert.throws(()=>selectConsumerRecordSample([{...records[0],metrics:{ebitdaMargin:NaN}}]),/Non-finite/);
 assert.throws(()=>replayConsumerScores([{...records[0],segment:'invented'}]),/Unknown segment/);
});
test('actual score engine reproduces all 14 candidate composites and notices tampering',()=>{
 const results=replayConsumerScores(records);assert.equal(results.length,14);assert.ok(results.every(x=>x.match));
 assert.equal(replayConsumerScores([{...records[0],composite:-1}])[0].match,false);
});
import {consumerFreezeReadiness} from './lib/consumerFreezeReadiness';
test('Consumer preflight uses the actual floor and refuses to claim a freeze or audit',()=>{
 const x=consumerFreezeReadiness(records,true);
 assert.equal(x.observations,14);assert.equal(x.families,7);assert.equal(x.canFreeze,false);
 assert.equal(x.gateCounted,false);assert.ok(x.structuralProjectionShortfalls.some(x=>x.includes('no dataset digest')));
 assert.ok(x.structuralProjectionShortfalls.some(x=>x.includes('audit sample 0%')));
 assert.ok(consumerFreezeReadiness(records,false).structuralProjectionShortfalls.some(x=>x.includes('MARGIN_RESILIENCE_INDEX')));
 assert.throws(()=>consumerFreezeReadiness([...records,records[0]],true),/Duplicate/);
});

test('optional proposed critical-segment sample adds sole segments without dropping the existing sample',()=>{
 const {proposeConsumerCriticalSegmentSample}=require('./lib/consumerRecordAudit') as typeof import('./lib/consumerRecordAudit');
 const original=selectConsumerRecordSample(records);const augmented=proposeConsumerCriticalSegmentSample(records);
 assert.deepEqual(augmented,proposeConsumerCriticalSegmentSample([...records].reverse()));
 assert.ok(original.every(r=>augmented.some(a=>a.recordId===r.recordId && r.reasons.every(x=>a.reasons.includes(x)))));
 assert.equal(augmented.length,10);
 assert.ok(augmented.some(r=>r.recordId==='sector.consumer:JUBILANT_FOODWORKS:2025-03-31'&&r.reasons.includes('sole-segment:restaurant')));
 assert.ok(augmented.some(r=>r.recordId==='sector.consumer:AVENUE_SUPERMARTS:2025-03-31'&&r.reasons.includes('sole-segment:retailer')));
 assert.throws(()=>proposeConsumerCriticalSegmentSample([...records,records[0]]),/Duplicate/);
 assert.throws(()=>proposeConsumerCriticalSegmentSample([{...records[0],segment:''}]),/Missing segment/);
});

test('optional minimum policy covers both 20% of records and 20% of populated metric values',()=>{
 const sample=selectConsumerMinimumRecordSample(records);
 assert.deepEqual(sample,selectConsumerMinimumRecordSample([...records].reverse()));
 const byId=new Map(records.map(r=>[r.recordId,r]));
 const values=sample.reduce((n,r)=>n+Object.keys(byId.get(r.recordId)!.metrics).length,0);
 assert.equal(sample.length,4);assert.equal(values,9);
 assert.ok(sample.length>=Math.ceil(records.length*.2));assert.ok(values>=Math.ceil(43*.2));
 // Additional snapshot metadata cannot change the sample; the separate snapshot digest still binds it.
 assert.deepEqual(sample,selectConsumerMinimumRecordSample(records.map(r=>({...r,sources:['metadata'],score:{fake:1}}))));
 assert.throws(()=>selectConsumerMinimumRecordSample([]),/Empty/);
 assert.throws(()=>selectConsumerMinimumRecordSample([...records,records[0]]),/Duplicate/);
 assert.throws(()=>selectConsumerMinimumRecordSample([{...records[0],metrics:{ebitdaMargin:NaN}}]),/Nonfinite/);
});
