import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fields, Observation, TEST_ISSUER} from './banking_quarterly_score_spike';
import {selectAndScore,Snapshot} from './banking_versioned_score_spike';
const end='2026-09-30', pub='2026-10-17', asOf='2026-12-13';
const nums:Record<string,number>={ROA:1,ROE:12,NIM:3.2,CASA:40,GNPA:2.5,NNPA:0.8,CET1:12,CAR:16};
const original=():Snapshot=>({issuer:TEST_ISSUER,scope:'STANDALONE',periodEnd:end,published:pub,versionId:'original',observations:Object.entries(fields).map(([field,[,basis]]):Observation=>({field,basis,value:nums[field],issuer:TEST_ISSUER,scope:'STANDALONE',periodEnd:end,published:pub,unit:'PERCENT',sourceId:'fictional',evidenceVerified:true,rightsVerified:true}))});
const score=(xs:Snapshot[], day=asOf, pinned?:string)=>selectAndScore(xs,TEST_ISSUER,day,pinned);
const has=(x:ReturnType<typeof score>,v:string)=>assert.ok(x.state==='WITHHELD' && x.issues.includes(v),JSON.stringify(x));
test('original runs selected version through score',()=>{const r=score([original()]); assert.equal(r.state,'SYNTHETIC_SCORE_ONLY'); if(r.state==='SYNTHETIC_SCORE_ONLY'){assert.equal(r.versionId,'original'); assert.equal(r.score.composite,65.1);}});
test('future restatement never contaminates prior score; public ambiguity refuses',()=>{
 const o=original(), r={...original(),versionId:'restated',published:'2026-12-14',observations:original().observations.map(x=>x.field==='ROA'?{...x,value:2}:x)};
 const before=score([r,o]); assert.equal(before.state,'SYNTHETIC_SCORE_ONLY'); if(before.state==='SYNTHETIC_SCORE_ONLY') assert.equal(before.score.composite,65.1);
 has(score([o,r],'2026-12-14'),'AMBIGUOUS_PUBLIC_VERSIONS');
});
test('same-day competing revisions refuse without invented order',()=>has(score([original(),{...original(),versionId:'other'}]),'AMBIGUOUS_PUBLIC_VERSIONS'));
test('unknown date refuses even when original exists',()=>has(score([original(),{...original(),published:'',versionId:'unknown'}]),'SNAPSHOT_DATE_INVALID'));
test('latest incomplete quarter does not fall back',()=>{
 const old={...original(),periodEnd:'2026-06-30',versionId:'old',published:'2026-07-20'};
 const newer=original(); newer.observations=newer.observations.filter(x=>x.field!=='ROA'); has(score([old,newer]),'ROA:MISSING_FIELD');
});
test('pinned period cannot substitute another',()=>has(score([original()],asOf,'2026-06-30'),'NO_PUBLIC_QUARTER'));
test('consolidated snapshot and wrong-issuer inputs do not contaminate bank',()=>{
 assert.equal(score([original(),{...original(),scope:'CONSOLIDATED'}]).state,'SYNTHETIC_SCORE_ONLY');
 const bad=original();bad.observations[0]={...bad.observations[0],issuer:'other'};has(score([bad]),'ROA:ISSUER_MISMATCH');
});
test('field release dates and rights separately enforced',()=>{
 const s=original();s.observations[0]={...s.observations[0],published:'2026-12-14',rightsVerified:false}; const r=score([s]);has(r,'ROA:NOT_YET_PUBLIC');has(r,'ROA:RIGHTS_UNVERIFIED');
});
test('reused version identifier, invalid chronology and invalid dates refuse',()=>{
 has(score([original(),{...original(),periodEnd:'2026-06-30',published:'2026-07-20'}]),'VERSION_ID_AMBIGUOUS');
 has(score([{...original(),published:'2026-09-29'}]),'PUBLICATION_BEFORE_PERIOD');
 has(score([original()],'2026-02-30'),'INVALID_DATE');
});
test('real issuer and stale selected period refuse',()=>{
 const r=selectAndScore([original()],'HDFC BANK',asOf); assert.equal(r.state,'WITHHELD');
 has(score([original()],'2027-02-13'),'STALE_PERIOD');
});
