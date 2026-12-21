import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {fields,Observation,TEST_ISSUER} from './banking_quarterly_score_spike';
import {Snapshot} from './banking_versioned_score_spike';
import {Cell,Source} from './banking_quarterly_lineage_score_fixture';
import {prepareFictionalQuarter,requestDigest} from './banking_quarterly_request_fixture';
const end='2026-09-30',pub='2026-10-17',asOf='2026-12-13';
const nums:Record<string,number>={ROA:1,ROE:12,NIM:3.2,CASA:40,GNPA:2.5,NNPA:0.8,CET1:12,CAR:16};
function setup(){
 const root=mkdtempSync(join(tmpdir(),'fictional-request-'));
 const manifest=(id:string):Source=>{const data='fictional '+id;writeFileSync(join(root,id),data);return{id,path:id,sha256:createHash('sha256').update(data).digest('hex'),published:pub,permissionRef:'claimed permission',disclosureRef:'claimed notice'};};
 const sources=[manifest('bundle'),manifest('cells')];
 const observations:Observation[]=Object.entries(fields).map(([field,[,basis]])=>({field,basis,value:nums[field],issuer:TEST_ISSUER,scope:'STANDALONE',periodEnd:end,published:pub,unit:'PERCENT',sourceId:'cells',evidenceVerified:true,rightsVerified:true}));
 const snapshot:Snapshot={issuer:TEST_ISSUER,scope:'STANDALONE',periodEnd:end,published:pub,versionId:'bundle',observations};
 const cells:Cell[]=observations.map(o=>({field:o.field,issuer:o.issuer,scope:o.scope,periodEnd:o.periodEnd,unit:o.unit,value:o.value,sourceId:o.sourceId,locator:'row '+o.field,kind:'CELL'}));
 return{root,sources,snapshot,cells,clean:()=>rmSync(root,{recursive:true,force:true})};
}
const run=(f:ReturnType<typeof setup>,snapshots=[f.snapshot],sources=f.sources,cells:Record<string,Cell[]>={bundle:f.cells},day=asOf,issuer=TEST_ISSUER)=>prepareFictionalQuarter(f.root,snapshots,sources,cells,issuer,day);
test('immutable request retains all eight input and version-bound leaf claims, no score',()=>{const f=setup();try{const r=run(f);assert.equal(r.state,'SYNTHETIC_REQUEST_ONLY');if(r.state!=='SYNTHETIC_REQUEST_ONLY')return;assert.equal(r.request.periodType,'QUARTER');assert.equal(r.request.lineage.length,8);assert.equal(r.request.inputs['BM-001'],1);assert.ok(r.request.lineage.every(x=>x.versionId==='bundle'&&x.periodEnd===end&&x.statementScope==='STANDALONE'&&x.sourceSha256===f.sources[1].sha256));assert.ok(Object.isFrozen(r.request)&&Object.isFrozen(r.request.inputs)&&Object.isFrozen(r.request.lineage[0]));assert.ok(!('output' in r.request));assert.equal(requestDigest(r.request),r.digest);f.snapshot.observations[0].value=2;f.cells[0].value=2;f.sources[1].sha256='altered';assert.equal(r.request.inputs['BM-001'],1);assert.equal(requestDigest(r.request),r.digest);}finally{f.clean()}});
test('deterministic digest ignores input ordering, changes with lineage or as-of',()=>{const f=setup();try{const a=run(f),b=run(f,[{...f.snapshot,observations:[...f.snapshot.observations].reverse()}],[...f.sources].reverse(),{bundle:[...f.cells].reverse()});assert.equal(a.state,'SYNTHETIC_REQUEST_ONLY');assert.equal(b.state,'SYNTHETIC_REQUEST_ONLY');if(a.state!=='SYNTHETIC_REQUEST_ONLY'||b.state!=='SYNTHETIC_REQUEST_ONLY')return;assert.equal(a.digest,b.digest);const c=run(f,undefined,undefined,{bundle:f.cells.map(x=>x.field==='ROA'?{...x,locator:'other row'}:x)});assert.equal(c.state,'SYNTHETIC_REQUEST_ONLY');if(c.state==='SYNTHETIC_REQUEST_ONLY')assert.notEqual(a.digest,c.digest);const d=run(f,undefined,undefined,undefined,'2026-12-14');if(d.state==='SYNTHETIC_REQUEST_ONLY')assert.notEqual(a.digest,d.digest);else assert.fail('unexpected refusal');}finally{f.clean()}});
test('future leaf, missing cell, wrong scope and real issuer never prepare',()=>{const f=setup();try{assert.equal(run(f,undefined,f.sources.map(s=>s.id==='cells'?{...s,published:'2026-12-14'}:s)).state,'WITHHELD');assert.equal(run(f,undefined,undefined,{bundle:f.cells.slice(1)}).state,'WITHHELD');assert.equal(run(f,[{...f.snapshot,scope:'CONSOLIDATED'}]).state,'WITHHELD');assert.equal(run(f,undefined,undefined,undefined,asOf,'HDFC BANK').state,'WITHHELD');}finally{f.clean()}});
test('future revision excluded; publicly ambiguous version and stale quarter refuse',()=>{const f=setup();try{const revision={...f.snapshot,versionId:'later',published:'2026-12-14'};const r=run(f,[f.snapshot,revision]);assert.equal(r.state,'SYNTHETIC_REQUEST_ONLY');if(r.state==='SYNTHETIC_REQUEST_ONLY')assert.equal(r.request.versionId,'bundle');assert.equal(run(f,[f.snapshot,revision],undefined,undefined,'2026-12-14').state,'WITHHELD');assert.equal(run(f,undefined,undefined,undefined,'2027-02-13').state,'WITHHELD');}finally{f.clean()}});
