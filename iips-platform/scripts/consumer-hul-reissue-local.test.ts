import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {reissueHulLocal} from './consumer-hul-reissue-local';
const root=resolve(__dirname,'../..'),h=join(root,'handoff/consumer-e06-2026-12-13');
const read=(p:string)=>JSON.parse(readFileSync(join(h,p),'utf8'));
const run=(p:string)=>JSON.parse(execFileSync('python',['-B',join(root,'scripts',p)],{cwd:root,encoding:'utf8'}));
const pool=read('reviews/consumer_asian_capital_pool.review.json'),base=read('reconstructed-pilot/HINDUSTAN_UNILEVER_FY2024-25/consumer_v3_local_seal.json'),
 supp=read('reconstructed-pilot/HINDUSTAN_UNILEVER_FY2024-25/consumer_v3_pe_supplement.json'),restated=run('consumer_hul_restated_resilience_recheck.py'),
 critical=run('consumer_critical_source_review.py'),pdf=run('consumer_archived_admission_checks.py');
test('corrected base, supplement and pool stay linked and not gate counted',()=>{
 const r=reissueHulLocal(pool,base,supp,restated,critical,pdf);const {seal,...body}=r.base;
 assert.equal(createHash('sha256').update(JSON.stringify(body)).digest('hex'),seal.recordDigest);
 const {seal:seal2,...body2}=r.supplement;assert.equal(createHash('sha256').update(JSON.stringify(body2)).digest('hex'),seal2.recordDigest);
 assert.equal(r.supplement.baseSeal,seal.recordDigest);assert.equal(r.supplement.earningsPdfPage,371);
 assert.equal(r.base.sources[0].values.PROFIT_BEFORE_TAX,13344);assert.equal(r.base.sources[0].basis,'RECLASSIFIED_COMPARATIVE');
 assert.equal(r.candidate.observationCount,14);assert.equal(r.candidate.frozen,false);assert.equal(r.candidate.gateCounted,false);
 assert.notEqual(r.candidate.sample.map(x=>x.recordId).join(),read('consumer-minimum-audit-proposal.json').sample.map((x:any)=>x.recordId).join());
 assert.equal(base.sources[0].values.PROFIT_BEFORE_TAX,13345);assert.equal(supp.earningsPdfPage,370);
 assert.equal(r.candidate.candidateDigest,reissueHulLocal(pool,base,supp,restated,critical,pdf).candidate.candidateDigest);
});
test('refuses changed PDF findings and changed original seals',()=>{
 const bad=structuredClone(pdf);bad.hulFY25Comparative.fy23PbtComparative='13345';assert.throws(()=>reissueHulLocal(pool,base,supp,restated,critical,bad),/Original PDF check missing/);
 const b=structuredClone(base);b.inputs.marginResilience=.5;assert.throws(()=>reissueHulLocal(pool,b,supp,restated,critical,pdf),/Base seal mismatch/);
});
