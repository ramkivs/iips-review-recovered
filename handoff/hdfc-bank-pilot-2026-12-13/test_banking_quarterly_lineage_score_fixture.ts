import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {fields,Observation,TEST_ISSUER} from './banking_quarterly_score_spike';
import {Snapshot} from './banking_versioned_score_spike';
import {Cell,Source,syntheticLineageScore} from './banking_quarterly_lineage_score_fixture';
const end='2026-09-30',pub='2026-10-17',asOf='2026-12-13';
const nums:Record<string,number>={ROA:1,ROE:12,NIM:3.2,CASA:40,GNPA:2.5,NNPA:0.8,CET1:12,CAR:16};
function fixture(){
 const root=mkdtempSync(join(tmpdir(),'fictional-quarter-'));
 const source=(id:string):Source=>{const text='fictional '+id;writeFileSync(join(root,id+'.txt'),text);return {id,path:id+'.txt',sha256:createHash('sha256').update(text).digest('hex'),published:pub,disclosureRef:'asserted notice',permissionRef:'asserted permission'};};
 const sources=[source('v1'),source('cells')];
 const observations:Observation[]=Object.entries(fields).map(([field,[,basis]])=>({field,basis,value:nums[field],issuer:TEST_ISSUER,scope:'STANDALONE',periodEnd:end,published:pub,unit:'PERCENT',sourceId:'cells',evidenceVerified:true,rightsVerified:true}));
 const snapshot:Snapshot={issuer:TEST_ISSUER,scope:'STANDALONE',periodEnd:end,published:pub,versionId:'v1',observations};
 const cells:Cell[]=observations.map(o=>({field:o.field,issuer:o.issuer,scope:o.scope,periodEnd:o.periodEnd,unit:o.unit,value:o.value,sourceId:o.sourceId,locator:'row '+o.field,kind:'CELL'}));
 return {root,sources,snapshot,cells,dispose:()=>rmSync(root,{recursive:true,force:true})};
}
const go=(f:ReturnType<typeof fixture>,snapshots=[f.snapshot],sources=f.sources,cells:Record<string,Cell[]>={v1:f.cells},day=asOf,issuer=TEST_ISSUER,pin?:string)=>syntheticLineageScore(f.root,snapshots,sources,cells,issuer,day,pin);
const has=(r:ReturnType<typeof go>,issue:string)=>assert.ok(r.state==='WITHHELD'&&r.issues.includes(issue),JSON.stringify(r));
test('selected reported-cell fixture reaches frozen scorer, not W11',()=>{const f=fixture();try{const r=go(f);assert.equal(r.state,'SYNTHETIC_LINEAGE_SCORE_ONLY');if(r.state==='SYNTHETIC_LINEAGE_SCORE_ONLY'){assert.equal(r.composite,65.1);assert.equal(r.versionId,'v1');assert.match(r.limitations.join(' '),/not W11/);}}finally{f.dispose()}});
test('future revision excluded then public ambiguity refuses before scoring',()=>{const f=fixture();try{const r={...f.snapshot,versionId:'v2',published:'2026-12-14',observations:f.snapshot.observations.map(o=>o.field==='ROA'?{...o,value:2}:o)};const x=go(f,[r,f.snapshot]);assert.equal(x.state,'SYNTHETIC_LINEAGE_SCORE_ONLY');if(x.state==='SYNTHETIC_LINEAGE_SCORE_ONLY')assert.equal(x.composite,65.1);has(go(f,[r,f.snapshot],f.sources,{v1:f.cells},'2026-12-14'),'AMBIGUOUS_PUBLIC_VERSIONS')}finally{f.dispose()}});
test('scope, version and period cannot be substituted',()=>{const f=fixture();try{assert.equal(go(f,[{...f.snapshot,scope:'CONSOLIDATED'}]).state,'WITHHELD');has(go(f,undefined,undefined,{v2:f.cells}),'VERSION_GRAPH_MISSING');has(go(f,undefined,undefined,undefined,asOf,TEST_ISSUER,'2026-06-30'),'NO_PUBLIC_QUARTER');const bad=f.cells.map(c=>c.field==='ROA'?{...c,periodEnd:'2026-06-30'}:c);has(go(f,undefined,undefined,{v1:bad}),'ROA:PERIOD_MISMATCH');}finally{f.dispose()}});
test('future source and mismatched claimed date refuse',()=>{const f=fixture();try{const sources=f.sources.map(s=>s.id==='cells'?{...s,published:'2026-12-14'}:s);has(go(f,undefined,sources),'ROA:NOT_YET_PUBLIC');has(go(f,undefined,sources),'ROA:PUBLICATION_MISMATCH');}finally{f.dispose()}});
test('tamper, unsafe symlink and missing permission refuse',()=>{const f=fixture();try{writeFileSync(join(f.root,'cells.txt'),'altered');has(go(f),'ROA:SHA_MISMATCH');symlinkSync('/etc/passwd',join(f.root,'escape'));const sources=f.sources.map(s=>s.id==='cells'?{...s,path:'escape',permissionRef:''}:s);has(go(f,undefined,sources),'ROA:FILE_UNAVAILABLE_OR_UNSAFE');has(go(f,undefined,sources),'ROA:PERMISSION_MISSING')}finally{f.dispose()}});
test('changed, duplicate, missing and derived cells refuse',()=>{const f=fixture();try{let bad=f.cells.map(c=>c.field==='ROA'?{...c,value:2}:c);has(go(f,undefined,undefined,{v1:bad}),'ROA:VALUE_MISMATCH');bad=f.cells.map(c=>c.field==='ROA'?{...c,kind:'SUM'}:c);has(go(f,undefined,undefined,{v1:bad}),'ROA:REPORTED_CELL_REQUIRED');has(go(f,undefined,undefined,{v1:[...f.cells,f.cells[0]]}),'ROA:CELL_AMBIGUOUS');has(go(f,undefined,undefined,{v1:f.cells.slice(1)}),'ROA:CELL_MISSING');}finally{f.dispose()}});
test('freshness, missing metric and real issuer fail closed',()=>{const f=fixture();try{assert.equal(go(f,undefined,undefined,undefined,'2027-02-12').state,'SYNTHETIC_LINEAGE_SCORE_ONLY');has(go(f,undefined,undefined,undefined,'2027-02-13'),'STALE_PERIOD');has(go(f,[{...f.snapshot,observations:f.snapshot.observations.slice(1)}]),'ROA:OBSERVATION_MISSING');has(go(f,undefined,undefined,undefined,asOf,'HDFC BANK'),'SYNTHETIC_ISSUER_ONLY')}finally{f.dispose()}});
