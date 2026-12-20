import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HDFC_LOCAL_PILOT} from './local_hdfc_q2_score';
import {manualRevisionTemplate,scoreLocalQ2RevisionArchive} from './local_hdfc_q2_revisions';
const version=(versionId:string,availableDate:string,roa=1.78)=>({versionId,availableDate,manualReviewConfirmed:true,ratios:HDFC_LOCAL_PILOT.ratios.map(r=>({...r,value:r.id==='BM-001'?roa:r.value}))});
const archive=(versions:unknown[])=>({schema:'hdfc-q2-manual-revisions-v1',asOfEod:'2026-12-13',versions});
// Alternative revisions and dates below are invented for tests, not issuer events.
test('one manually supplied snapshot reproduces personal local pilot',()=>{
 const r=scoreLocalQ2RevisionArchive(archive([version('test-v1','2026-11-01')]));assert.equal(r.selectedVersion,'test-v1');assert.equal(r.result.composite,69.6);
 assert.match(r.caveat,/only supplied versions/);assert.equal(r.result.status,'LOCAL_PROVISIONAL_ONLY');
});
test('post-cutoff fictional correction does not leak into EOD; eligible correction does',()=>{
 const base=version('test-v1','2026-11-01'),future=version('fictional-future','2026-12-14',1.9),eligible=version('fictional-revision','2026-12-12',1.9);
 const a=scoreLocalQ2RevisionArchive(archive([future,base]));assert.equal(a.selectedVersion,'test-v1');assert.equal(a.result.composite,69.6);
 const b=scoreLocalQ2RevisionArchive(archive([future,base,eligible]));assert.equal(b.selectedVersion,'fictional-revision');assert.notEqual(b.result.composite,a.result.composite);
});
test('refuses ambiguous same-day versions and incomplete or unreviewed latest without falling back',()=>{
 const base=version('v1','2026-11-01'),v2=version('v2','2026-12-12');
 assert.throws(()=>scoreLocalQ2RevisionArchive(archive([base,v2,version('v3','2026-12-12')])),/Multiple latest/);
 assert.throws(()=>scoreLocalQ2RevisionArchive(archive([base,{...v2,ratios:v2.ratios.slice(1)}])),/eight ratios/);
 assert.throws(()=>scoreLocalQ2RevisionArchive(archive([base,{...v2,manualReviewConfirmed:false}])),/manual review/);
 const bad={...v2,ratios:v2.ratios.map((r,i)=>i===0?{...r,basis:'DERIVED_4X'}:r)};assert.throws(()=>scoreLocalQ2RevisionArchive(archive([base,bad])),/reported basis/);
});
test('rejects unknown dates, duplicate version ids, future-only and future leaf evidence',()=>{
 const base=version('v1','2026-11-01');
 assert.throws(()=>scoreLocalQ2RevisionArchive(archive([base,{...version('v2','2026-12-12'),availableDate:'2026-02-30'}])),/date invalid/);
 assert.throws(()=>scoreLocalQ2RevisionArchive(archive([base,version('v1','2026-12-12')])),/duplicated/);
 assert.throws(()=>scoreLocalQ2RevisionArchive(archive([version('future','2026-12-14')])),/No version/);
 const bad={...base,ratios:base.ratios.map((r,i)=>i===0?{...r,dateEvidence:'2026-11-02'}:r)};assert.throws(()=>scoreLocalQ2RevisionArchive(archive([bad])),/later than selected version/);
});
test('template refuses until user supplies a real version date and confirms manual review',()=>{
 const t=manualRevisionTemplate();assert.equal(t.versions[0]!.availableDate,null);assert.equal(t.versions[0]!.manualReviewConfirmed,false);
 assert.throws(()=>scoreLocalQ2RevisionArchive(t),/identity or date/);
});
