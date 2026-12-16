import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {replaySeries} from './consumer-lookback-reissue';
import {selectConsumerMinimumRecordSample,replayConsumerScores} from './lib/consumerRecordAudit';
import {consumerDigestOf} from './lib/consumerCanonical';
const h=resolve(__dirname,'../../handoff/consumer-e06-2026-12-13');
const candidate=JSON.parse(readFileSync(resolve(h,'lookback-working-candidate/consumer_lookback_candidate.json'),'utf8'));
const report=JSON.parse(readFileSync(resolve(h,'consumer-five-year-basis-recheck.json'),'utf8'));
test('all 14 scores and new sample replay; candidate binds content',()=>{
 const {candidateDigest,...body}=candidate;assert.equal(consumerDigestOf(body),candidateDigest);
 assert.equal(candidate.observations.length,14);assert.ok(replayConsumerScores(candidate.observations).every(x=>x.match));
 assert.deepEqual(selectConsumerMinimumRecordSample(candidate.observations),candidate.sample);
 assert.ok(candidate.sample.length>=3);
 const s=new Set(candidate.sample.map((x:any)=>x.recordId));
 const count=candidate.observations.filter((x:any)=>s.has(x.recordId)).reduce((n:number,x:any)=>n+Object.keys(x.metrics).length,0);
 assert.ok(count>=Math.ceil(candidate.observations.reduce((n:number,x:any)=>n+Object.keys(x.metrics).length,0)*.2));
});
test('resolver matches direct decimal and reports stale at actual cutoff',()=>{
 const r=report.records[0]; const o=candidate.observations.find((x:any)=>x.recordId===r.recordId);
 const result=replaySeries(o,r.periods,Number(r.fy22Inclusive));
 assert.equal(result.value,0.883093);assert.equal(result.cutoffOutcome,'STALE');
});
test('rejects gap, wrong target and tampered computation',()=>{
 const r=report.records[0];const o=candidate.observations.find((x:any)=>x.recordId===r.recordId);
 const gap=structuredClone(r.periods);gap[1].periodEnd='2021-03-31';assert.throws(()=>replaySeries(o,gap,Number(r.fy22Inclusive)),/Non-consecutive/);
 assert.throws(()=>replaySeries({...o,recordId:'sector.consumer:ASIAN_PAINTS:2026-03-31'},r.periods,Number(r.fy22Inclusive)),/Target period/);
 const bad=structuredClone(r.periods);bad[0].terms.revenue='1';assert.throws(()=>replaySeries(o,bad,Number(r.fy22Inclusive)),/disagreement/);
});
