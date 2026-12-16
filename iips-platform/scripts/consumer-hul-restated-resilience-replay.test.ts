import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {replayHulRestated} from './consumer-hul-restated-resilience-replay';
const root=resolve(__dirname,'../..');
const report=JSON.parse(execFileSync('python',['-B',resolve(root,'scripts/consumer_hul_restated_resilience_recheck.py')],{cwd:root,encoding:'utf8'}));
const pool=JSON.parse(readFileSync(resolve(root,'handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json'),'utf8'));
const candidate=pool.observations.find((r:any)=>r.recordId===report.recordId);
test('actual resolver and engine replay reclassified comparative without changing candidate',()=>{
 const value=replayHulRestated(report.periods,candidate);
 assert.equal(value.resolverValue,.974956);assert.equal(value.candidateComposite,76.7);assert.equal(value.proposedComposite,76.7);assert.equal(value.outputsMatch,true);
 assert.equal(candidate.metrics.marginResilience,0.974985009540835);
});
test('rejects incomplete periods, wrong basis, missing terms and wrong candidate',()=>{
 assert.throws(()=>replayHulRestated(report.periods.slice(1),candidate),/Unexpected source periods/);
 const wrong=structuredClone(report.periods);wrong[0].basis='CURRENT_AS_FILED';assert.throws(()=>replayHulRestated(wrong,candidate),/Unexpected basis/);
 const missing=structuredClone(report.periods);missing[0].terms.finance='';assert.throws(()=>replayHulRestated(missing,candidate),/Invalid term/);
 assert.throws(()=>replayHulRestated(report.periods,{...candidate,recordId:'other'}),/Unexpected candidate/);
});
