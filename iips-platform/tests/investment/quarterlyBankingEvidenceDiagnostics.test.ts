import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inspectQuarterlyEvidenceBytes,prepareQuarterlyBanking,QUARTERLY_BANKING_SCHEMA,type QuarterlyBankingRequestClaim,type QuarterlyBankingLeafClaim,type QuarterlyEvidenceBundleClaim} from '../../src/investment/quarterly-banking';
const hash=(x:Uint8Array)=>createHash('sha256').update(x).digest('hex');
const end='2026-09-30',pub='2026-10-17';
const bases:Record<string,string>={ROA:'REPORTED_ANNUALIZED_AVERAGE_ASSETS',ROE:'REPORTED_ANNUALIZED_AVERAGE_EQUITY',NIM:'REPORTED_ANNUALIZED_AVERAGE_INTEREST_EARNING_ASSETS',CASA:'PERIOD_END_CASA_TO_DEPOSITS',GNPA:'PERIOD_END_GROSS_NPA_TO_GROSS_ADVANCES',NNPA:'PERIOD_END_NET_NPA_TO_NET_ADVANCES',CET1:'PERIOD_END_CET1_TO_RWA',CAR:'PERIOD_END_TOTAL_CAPITAL_TO_RWA'};
function fixture(){
 const snapshot=Buffer.from('fictional bundle bytes'),cells=Buffer.from('fictional cells bytes');
 const leaves:QuarterlyBankingLeafClaim[]=Object.entries(bases).map(([field,basis])=>({field,valueDecimal:'1.2',unit:'PERCENT',basis,issuerId:'FICTIONAL',statementScope:'STANDALONE',periodEnd:end,snapshotVersion:'version-not-source-id',sourceRef:'cells',sourceSha256:hash(cells),sourcePublishedDate:pub,cellLocator:'row '+field,disclosureEvidenceRef:'asserted-notice',permissionEvidenceRef:'asserted-permission'}));
 const q:QuarterlyBankingRequestClaim={schema:QUARTERLY_BANKING_SCHEMA,asOfEodDate:'2026-12-13',portfolioId:'fictional',portfolioRevision:1,holdingIndex:0,securityId:'fictional',issuerId:'FICTIONAL',periodType:'QUARTER',statementScope:'STANDALONE',periodStart:'2026-07-01',periodEnd:end,snapshotVersion:'version-not-source-id',snapshotSha256:hash(snapshot),snapshotPublishedDate:pub,leaves};
 const source=(sourceRef:string,bytes:Uint8Array)=>({sourceRef,bytes,publishedDate:pub,disclosureEvidenceRef:'asserted-notice',permissionEvidenceRef:'asserted-permission'});
 const bundle:QuarterlyEvidenceBundleClaim={snapshotSourceRef:'bundle',sources:[source('bundle',snapshot),source('cells',cells)]};
 return{q,bundle,snapshot,cells};
}
const has=(q:unknown,b:unknown,issue:string)=>assert.ok(inspectQuarterlyEvidenceBytes(q,b).issues.includes(issue),JSON.stringify(inspectQuarterlyEvidenceBytes(q,b)));
test('matching fictional bytes yield frozen informational manifest, never source admission or execution',()=>{
 const {q,bundle,cells}=fixture(),r=inspectQuarterlyEvidenceBytes(q,bundle);
 assert.equal(r.state,'WITHHELD');assert.equal(r.manifest.length,2);assert.equal(r.manifest[1].sha256,hash(cells));
 assert.ok(r.issues.includes('SOURCE_AUTHENTICITY_UNVERIFIED'));assert.ok(r.issues.includes('SOURCE_HISTORY_UNVERIFIED'));assert.ok(r.issues.includes('SOURCE_RIGHTS_UNVERIFIED'));assert.ok(r.issues.includes('IDENTITY_UNVERIFIED'));assert.ok(r.issues.includes('QUARTERLY_PATH_DISABLED'));
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.manifest)&&Object.isFrozen(r.manifest[0]));assert.ok(!('inputs' in r)&&!('qualified' in r));assert.equal(prepareQuarterlyBanking(q).code,'QUARTERLY_PATH_DISABLED');
 const original=r.manifest[1].sha256;cells[0]^=1;assert.equal(r.manifest[1].sha256,original);
});
test('modified snapshot or source bytes and missing source are refused',()=>{
 const f=fixture();f.cells[0]^=1;has(f.q,f.bundle,'ROA:SOURCE_BYTES_SHA_MISMATCH');f.snapshot[0]^=1;has(f.q,f.bundle,'SNAPSHOT:SOURCE_BYTES_SHA_MISMATCH');
 has(f.q,{...f.bundle,sources:f.bundle.sources.slice(0,1)},'ROA:SOURCE_BYTES_MISSING');has(f.q,{...f.bundle,snapshotSourceRef:'wrong'},'SNAPSHOT:SOURCE_BYTES_MISSING');
});
test('date, disclosure, permission and version are matched as claims, not authenticated',()=>{
 const {q,bundle}=fixture();const changed={...bundle,sources:bundle.sources.map(s=>s.sourceRef==='cells'?{...s,publishedDate:'2026-12-14',disclosureEvidenceRef:'different',permissionEvidenceRef:''}:s)};
 has(q,changed,'ROA:SOURCE_DATE_CLAIM_MISMATCH');has(q,changed,'ROA:DISCLOSURE_CLAIM_MISMATCH');has(q,changed,'ROA:PERMISSION_CLAIM_MISMATCH');has(q,changed,'ROA:SOURCE_EVIDENCE_CLAIM_MISSING');
 const future={...q,leaves:q.leaves.map(x=>({...x,sourcePublishedDate:'2026-12-14',snapshotVersion:'other'}))};
 has(future,bundle,'ROA:NOT_YET_PUBLIC');has(future,bundle,'ROA:VERSION_MISMATCH');
});
test('duplicate sources, extras, invalid bytes and oversized records withhold',()=>{
 const {q,bundle}=fixture();has(q,{...bundle,sources:[...bundle.sources,bundle.sources[0]]},'SOURCE_REF_DUPLICATE');has(q,{...bundle,sources:[...bundle.sources,{...bundle.sources[0],sourceRef:'unused'}]},'UNREFERENCED_SOURCE');
 has(q,{...bundle,sources:[{...bundle.sources[0],bytes:'not-bytes'},bundle.sources[1]]},'SOURCE_BYTES_INVALID');
 has(q,{...bundle,sources:[{...bundle.sources[0],bytes:new Uint8Array(10*1024*1024+1)},bundle.sources[1]]},'SOURCE_SIZE_LIMIT');
 has(q,{...bundle,sources:Array(33).fill(bundle.sources[0])},'SOURCE_COUNT_LIMIT');
 const shared=new Uint8Array(new SharedArrayBuffer(8));has(q,{...bundle,sources:[{...bundle.sources[0],bytes:shared},bundle.sources[1]]},'SOURCE_BYTES_INVALID');
});
test('malformed or unreadable inputs withhold without a score',()=>{
 has(null,null,'EVIDENCE_BUNDLE_INVALID');const {q}=fixture();has(q,new Proxy({},{get(){throw Error('bad')}}),'EVIDENCE_UNREADABLE');
});
