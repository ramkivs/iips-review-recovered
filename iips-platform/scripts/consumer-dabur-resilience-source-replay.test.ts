import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {replay,candidateDispositions} from './consumer-dabur-resilience-source-replay';
const root=resolve(__dirname,'../..');
const result=JSON.parse(execFileSync('python',['-B',resolve(root,'scripts/consumer_record_audit_filing_check.py')],{cwd:root,encoding:'utf8'}));
const rec=result.results.find((r:any)=>r.recordId==='sector.consumer:DABUR:2026-03-31');
const history=rec.checks.find((c:any)=>c.field==='marginResilience').history;
test('actual source-extract rows feed canonical EBITDA and margin-resilience resolver',()=>{
 const out=replay(history);assert.equal(out.value,0.990067);assert.equal(out.periods.length,4);
 assert.equal(out.metrics.ebitdaMargin.value,23.003554);assert.equal(out.metrics.revenueGrowth.value,5.010551);
 assert.ok(Math.abs(out.periods[0].ebitda-3034.76)<1e-9);
 assert.deepEqual(replay([...history].reverse()),out);
});
test('refuses missing terms, wrong years, duplicates and invalid source pins',()=>{
 let h=structuredClone(history);delete h[0].values.finance;assert.throws(()=>replay(h),/Missing or invalid source term/);
 h=structuredClone(history);h[0].fiscalYear='FY2021-22';assert.throws(()=>replay(h),/consecutive/);
 h=structuredClone(history);h[0]=structuredClone(h[1]);assert.throws(()=>replay(h),/consecutive/);
 h=structuredClone(history);h[0].sha256='no-hash';assert.throws(()=>replay(h),/source reference/);
 h=structuredClone(history);h[3].values.revenue='0';assert.throws(()=>replay(h),/ebitdaMargin derivation failed/);
});

test('reproduces candidate missing reasons without claiming genuine NA or an audit',()=>{
 const base=resolve(root,'handoff/consumer-e06-2026-12-13');
 const pool=JSON.parse(readFileSync(resolve(base,'reviews/consumer_asian_capital_pool.review.json'),'utf8'));
 const candidate=pool.observations.find((o:any)=>o.recordId==='sector.consumer:DABUR:2026-03-31');
 const artifact=JSON.parse(readFileSync(resolve(base,'reconstructed-pilot/DABUR_FY2025-26/consumer_v3_local_seal.json'),'utf8'));
 const d=candidateDispositions(candidate,artifact);
 assert.equal(Object.values(d).filter((x:any)=>x.status==='PRESENT_CANDIDATE').length,3);
 assert.equal(Object.values(d).filter((x:any)=>x.status==='MISSING_CANDIDATE').length,4);
 assert.ok(Object.values(d).every((x:any)=>x.status!=='NOT_APPLICABLE'));
 const changed=structuredClone(artifact);changed.withheld.peRatio='changed';
 assert.throws(()=>candidateDispositions(candidate,changed),/seal mismatch/);
 delete changed.withheld.peRatio;const {seal:_seal,...body}=changed;
 changed.seal.recordDigest=createHash('sha256').update(JSON.stringify(body)).digest('hex');
 assert.throws(()=>candidateDispositions({...candidate,base:changed.seal.recordDigest},changed),/Missing field reason conflict/);
});
