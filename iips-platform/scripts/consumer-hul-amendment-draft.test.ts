import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {buildHulAmendmentDraft} from './consumer-hul-amendment-draft';
const root=resolve(__dirname,'../..'),h=resolve(root,'handoff/consumer-e06-2026-12-13');
const read=(p:string)=>JSON.parse(readFileSync(resolve(h,p),'utf8'));
const pool=read('reviews/consumer_asian_capital_pool.review.json');
const base=read('reconstructed-pilot/HINDUSTAN_UNILEVER_FY2024-25/consumer_v3_local_seal.json');
const supp=read('reconstructed-pilot/HINDUSTAN_UNILEVER_FY2024-25/consumer_v3_pe_supplement.json');
const run=(p:string)=>JSON.parse(execFileSync('python',['-B',resolve(root,'scripts',p)],{cwd:root,encoding:'utf8'}));
const restated=run('consumer_hul_restated_resilience_recheck.py'),critical=run('consumer_critical_source_review.py');
test('draft binds original seals and preserves P/E, pool and audit boundary',()=>{
 const draft=buildHulAmendmentDraft(pool,base,supp,restated,critical);
 assert.equal(draft.changes[0].field,'marginResilience');assert.ok(Math.abs(draft.changes[0].proposed!-.9749557776230518)<1e-15);
 assert.equal(draft.changes[1].original,370);assert.equal(draft.changes[1].proposed,371);
 assert.equal(draft.unchanged.peRatio,51.835968);assert.equal(draft.unchanged.composite,76.7);assert.equal(draft.unchanged.observationCount,14);
 assert.equal(draft.lineage.oldSupplementBindsAmendedBase,false);assert.equal(draft.admitted,false);assert.equal(draft.gateCounted,false);
 assert.equal(buildHulAmendmentDraft(pool,base,supp,restated,critical).draftDigest,draft.draftDigest);
});
test('rejects changed old seals, supplement misbinding, missing support and bad proposed source',()=>{
 const b=structuredClone(base);b.inputs.marginResilience=.5;assert.throws(()=>buildHulAmendmentDraft(pool,b,supp,restated,critical),/Base seal mismatch/);
 const s=structuredClone(supp);s.baseSeal='0'.repeat(64);assert.throws(()=>buildHulAmendmentDraft(pool,base,s,restated,critical),/P\/E supplement seal mismatch/);
 const c=structuredClone(critical);c.hul.annualP371='unrelated';assert.throws(()=>buildHulAmendmentDraft(pool,base,supp,restated,c),/Owner profit support missing/);
 const r=structuredClone(restated);r.periods[0].pdfPage=1;assert.throws(()=>buildHulAmendmentDraft(pool,base,supp,r,critical),/Reclassified reference mismatch/);
});
