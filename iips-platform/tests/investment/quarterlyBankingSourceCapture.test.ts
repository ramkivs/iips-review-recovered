import {test} from 'node:test';
import assert from 'node:assert/strict';
import {captureQuarterlySourceClaims,inspectQuarterlyEvidenceBytes,prepareQuarterlyBanking,QUARTERLY_BANKING_SCHEMA} from '../../src/investment/quarterly-banking';
const pub='2026-10-17',end='2026-09-30';
const row=(sourceRef:string,bytes:Uint8Array)=>({sourceRef,publishedDate:pub,disclosureEvidenceRef:'claimed-notice',permissionEvidenceRef:'claimed-rights',bytes});
const fixture=()=>({snapshotSourceRef:'snapshot',sources:[row('snapshot',Buffer.from('fictional bundle')),row('source',Buffer.from('fictional data'))]});
function capture(input:unknown=fixture()){
 const r=captureQuarterlySourceClaims(input);assert.equal(r.state,'CAPTURED_UNTRUSTED');
 if(r.state!=='CAPTURED_UNTRUSTED')throw Error('capture unexpectedly withheld');return r;
}
const has=(r:ReturnType<typeof captureQuarterlySourceClaims>,reason:string)=>{assert.equal(r.state,'WITHHELD');if(r.state==='WITHHELD')assert.ok(r.issues.includes(reason));};

test('captured bytes and manifest are insulated from caller mutation and returned copies',()=>{
 const f=fixture(),captured=capture(f),digest=captured.digest,sourceRecord=captured.sources.find(s=>s.sourceRef==='source')!;
 f.sources[1].bytes[0]^=1;f.sources[1].permissionEvidenceRef='altered';
 const first=captured.evidenceCopy();assert.equal(Buffer.from(first.sources[1].bytes).toString(),'fictional data');
 assert.equal(first.sources[1].permissionEvidenceRef,'claimed-rights');first.sources[1].bytes[0]^=1;
 assert.equal(Buffer.from(captured.evidenceCopy().sources[1].bytes).toString(),'fictional data');
 assert.equal(captured.digest,digest);assert.ok(Object.isFrozen(captured)&&Object.isFrozen(captured.sources)&&Object.isFrozen(sourceRecord));
});
test('capture digest binds byte hashes and metadata, not input order',()=>{
 const f=fixture(),original=capture(f);
 assert.equal(capture({...f,sources:[...f.sources].reverse()}).digest,original.digest);
 const changed=fixture();changed.sources[1].bytes[0]^=1;assert.notEqual(capture(changed).digest,original.digest);
 const changedMeta=fixture();changedMeta.sources[1].permissionEvidenceRef='different';assert.notEqual(capture(changedMeta).digest,original.digest);
 assert.notEqual(capture({...f,snapshotSourceRef:'source'}).digest,original.digest);
});
test('rejects duplicate, missing, malformed, oversized and shared-memory source claims',()=>{
 const f=fixture();has(captureQuarterlySourceClaims({...f,sources:[f.sources[0],f.sources[0]]}),'SOURCE_REF_DUPLICATE');
 has(captureQuarterlySourceClaims({...f,snapshotSourceRef:'missing'}),'SNAPSHOT_SOURCE_MISSING');
 has(captureQuarterlySourceClaims({...f,sources:[{...f.sources[0],publishedDate:'2026-02-30'}]}),'SOURCE_METADATA_INVALID');
 has(captureQuarterlySourceClaims({...f,sources:[{...f.sources[0],bytes:new Uint8Array()}]}),'SOURCE_SIZE_INVALID');
 has(captureQuarterlySourceClaims({...f,sources:[{...f.sources[0],bytes:new Uint8Array(10*1024*1024+1)}]}),'SOURCE_SIZE_INVALID');
 has(captureQuarterlySourceClaims({...f,sources:[{...f.sources[0],bytes:new Uint8Array(new SharedArrayBuffer(4))}]}),'SOURCE_BYTES_INVALID');
 has(captureQuarterlySourceClaims({...f,sources:Array(33).fill(f.sources[0])}),'SOURCE_COUNT_INVALID');
 has(captureQuarterlySourceClaims(new Proxy({},{get(){throw Error('unreadable')}})),'CAPTURE_UNREADABLE');
});
test('captured fictional evidence connects to existing byte checker without authorizing scoring',()=>{
 const c=capture(),manifest=new Map(c.sources.map(s=>[s.sourceRef,s]));
 const basis:Record<string,string>={ROA:'REPORTED_ANNUALIZED_AVERAGE_ASSETS',ROE:'REPORTED_ANNUALIZED_AVERAGE_EQUITY',NIM:'REPORTED_ANNUALIZED_AVERAGE_INTEREST_EARNING_ASSETS',CASA:'PERIOD_END_CASA_TO_DEPOSITS',GNPA:'PERIOD_END_GROSS_NPA_TO_GROSS_ADVANCES',NNPA:'PERIOD_END_NET_NPA_TO_NET_ADVANCES',CET1:'PERIOD_END_CET1_TO_RWA',CAR:'PERIOD_END_TOTAL_CAPITAL_TO_RWA'};
 const leaves=Object.entries(basis).map(([field,b])=>({field,valueDecimal:'1',unit:'PERCENT',basis:b,issuerId:'FICTIONAL',statementScope:'STANDALONE',periodEnd:end,snapshotVersion:'v1',sourceRef:'source',sourceSha256:manifest.get('source')!.sha256,sourcePublishedDate:pub,cellLocator:'row '+field,disclosureEvidenceRef:'claimed-notice',permissionEvidenceRef:'claimed-rights'}));
 const q={schema:QUARTERLY_BANKING_SCHEMA,asOfEodDate:'2026-12-13',portfolioId:'fictional',portfolioRevision:1,holdingIndex:0,securityId:'fictional',issuerId:'FICTIONAL',periodType:'QUARTER',statementScope:'STANDALONE',periodStart:'2026-07-01',periodEnd:end,snapshotVersion:'v1',snapshotSha256:manifest.get('snapshot')!.sha256,snapshotPublishedDate:pub,leaves};
 const r=inspectQuarterlyEvidenceBytes(q,c.evidenceCopy());assert.equal(r.state,'WITHHELD');
 assert.ok(!r.issues.includes('ROA:SOURCE_BYTES_SHA_MISMATCH'));assert.ok(r.issues.includes('SOURCE_AUTHENTICITY_UNVERIFIED'));assert.ok(r.issues.includes('SOURCE_HISTORY_UNVERIFIED'));
 assert.equal(prepareQuarterlyBanking(q).code,'QUARTERLY_PATH_DISABLED');
});
