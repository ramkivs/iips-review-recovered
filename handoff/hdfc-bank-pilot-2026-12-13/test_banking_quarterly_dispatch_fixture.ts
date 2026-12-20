import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import type {EngineExecutor,PortfolioRevisionEvidence} from '../../iips-platform/src/investment/execution';
import {fields,Observation,TEST_ISSUER} from './banking_quarterly_score_spike';
import {Snapshot} from './banking_versioned_score_spike';
import {Cell,Source} from './banking_quarterly_lineage_score_fixture';
import {exerciseQuarterDispatch} from './banking_quarterly_dispatch_fixture';
const end='2026-09-30',pub='2026-10-17',asOf='2026-12-13';
const nums:Record<string,number>={ROA:1,ROE:12,NIM:3.2,CASA:40,GNPA:2.5,NNPA:0.8,CET1:12,CAR:16};
function setup(){
 const root=mkdtempSync(join(tmpdir(),'test-dispatch-'));
 const manifest=(id:string):Source=>{const bytes='fictional '+id;writeFileSync(join(root,id),bytes);return{id,path:id,sha256:createHash('sha256').update(bytes).digest('hex'),published:pub,permissionRef:'asserted permission',disclosureRef:'asserted notice'};};
 const sources=[manifest('bundle'),manifest('cells')];
 const observations:Observation[]=Object.entries(fields).map(([field,[,basis]])=>({field,basis,value:nums[field],issuer:TEST_ISSUER,scope:'STANDALONE',periodEnd:end,published:pub,unit:'PERCENT',sourceId:'cells',evidenceVerified:true,rightsVerified:true}));
 const snapshot:Snapshot={issuer:TEST_ISSUER,scope:'STANDALONE',periodEnd:end,published:pub,versionId:'bundle',observations};
 const cells:Cell[]=observations.map(o=>({field:o.field,issuer:o.issuer,scope:o.scope,periodEnd:o.periodEnd,unit:o.unit,value:o.value,sourceId:o.sourceId,locator:'row '+o.field,kind:'CELL'}));
 const portfolio:PortfolioRevisionEvidence={portfolioId:'FICTIONAL_PORTFOLIO_ONLY',revision:1,readSource:'TEST_ONLY',observedAt:asOf,holdings:[{holdingIndex:0,securityId:'FICTIONAL_SECURITY_ONLY',isin:'FICTIONAL_ISIN_ONLY',series:'EQ',issuerId:TEST_ISSUER,identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]};
 const calls:Parameters<EngineExecutor['execute']>[0][]=[];
 const executor:EngineExecutor={execute(r){calls.push(r);return {state:'COMPLETED',provenance:{fixture:true}}}};
 const run=(p=portfolio, snapshots=[snapshot], src=sources, graph:Record<string,Cell[]>={bundle:cells}, day=asOf, revision=1, exec=executor)=>exerciseQuarterDispatch(root,snapshots,src,graph,p,revision,day,exec);
 return{root,sources,snapshot,cells,portfolio,calls,run,clean:()=>rmSync(root,{recursive:true,force:true})};
}
test('one fictional resolved holding reaches injected W11-shaped stub with bound request id',()=>{const f=setup();try{const r=f.run();assert.equal(r.state,'SYNTHETIC_STUB_EXECUTED');assert.equal(f.calls.length,1);if(r.state==='SYNTHETIC_STUB_EXECUTED'){assert.equal(f.calls[0].engineId,'sector.banking');assert.equal(f.calls[0].requestId,r.requestId);assert.equal(f.calls[0].inputs['BM-001'],1);assert.equal(Object.keys(f.calls[0].inputs).length,8);assert.ok(Object.isFrozen(f.calls[0].inputs));assert.equal(r.outcome.composite,undefined);}}finally{f.clean()}});
test('revision, identity, holding cardinality and dates fail before stub',()=>{const f=setup();try{assert.equal(f.run(f.portfolio,undefined,undefined,undefined,asOf,2).state,'WITHHELD');assert.equal(f.run({...f.portfolio,holdings:[]}).state,'WITHHELD');assert.equal(f.run({...f.portfolio,holdings:[{...f.portfolio.holdings[0],identityState:'UNMATCHED'}]}).state,'WITHHELD');assert.equal(f.run({...f.portfolio,holdings:[{...f.portfolio.holdings[0],issuerId:'HDFC BANK'}]}).state,'WITHHELD');assert.equal(f.run({...f.portfolio,observedAt:'2026-12-14'}).state,'WITHHELD');assert.equal(f.calls.length,0);}finally{f.clean()}});
test('future and public revisions, altered bytes, and missing graph fail closed',()=>{const f=setup();try{const v2={...f.snapshot,versionId:'other',published:'2026-12-14'};assert.equal(f.run(f.portfolio,[f.snapshot,v2]).state,'SYNTHETIC_STUB_EXECUTED');assert.equal(f.calls.length,1);assert.equal(f.run(f.portfolio,[f.snapshot,v2],undefined,undefined,'2026-12-14').state,'WITHHELD');assert.equal(f.run(f.portfolio,undefined,undefined,{}).state,'WITHHELD');writeFileSync(join(f.root,'cells'),'tampered');assert.equal(f.run().state,'WITHHELD');assert.equal(f.calls.length,1);}finally{f.clean()}});
test('request digest binds portfolio revision and version-specific leaf',()=>{const f=setup();try{const a=f.run(),b=f.run({...f.portfolio,revision:2},undefined,undefined,undefined,asOf,2);const changed=f.cells.map(c=>c.field==='ROA'?{...c,locator:'changed row'}:c);const c=f.run(f.portfolio,undefined,undefined,{bundle:changed});assert.equal(a.state,'SYNTHETIC_STUB_EXECUTED');assert.equal(b.state,'SYNTHETIC_STUB_EXECUTED');assert.equal(c.state,'SYNTHETIC_STUB_EXECUTED');if(a.state==='SYNTHETIC_STUB_EXECUTED'&&b.state==='SYNTHETIC_STUB_EXECUTED'&&c.state==='SYNTHETIC_STUB_EXECUTED'){assert.notEqual(a.requestId,b.requestId);assert.notEqual(a.requestId,c.requestId);assert.equal(a.quarterDigest,b.quarterDigest);assert.notEqual(a.quarterDigest,c.quarterDigest)}}finally{f.clean()}});
test('inverted fictional cross-field inputs never reach executor',()=>{const f=setup();try{
 const observations=f.snapshot.observations.map(o=>o.field==='NNPA'?{...o,value:3}:o);
 const cells=f.cells.map(c=>c.field==='NNPA'?{...c,value:3}:c);
 const r=f.run(f.portfolio,[{...f.snapshot,observations}],undefined,{bundle:cells});
 assert.equal(r.state,'WITHHELD');if(r.state==='WITHHELD')assert.ok(r.issues.includes('NNPA:GNPA:ORDER_REQUIRES_REVIEW'));
 assert.equal(f.calls.length,0);
}finally{f.clean()}});
test('throwing stub yields refusal',()=>{const f=setup();try{const r=f.run(f.portfolio,undefined,undefined,undefined,asOf,1,{execute(){throw Error('test only')}});assert.equal(r.state,'WITHHELD');if(r.state==='WITHHELD')assert.ok(r.issues.includes('SYNTHETIC_EXECUTOR_FAILED'));}finally{f.clean()}});
