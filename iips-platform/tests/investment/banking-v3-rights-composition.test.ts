/**
 * Read-only tests of the existing closed record rules, not an admission of any Q2 data.
 * Two historical records stand in for a base decision and a separate exact input decision.
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {AUTHORIZATION_RECORDS,authorizationReferenceFindings,citeAuthorizationRecords} from '../../src/investment/fundamentals/authorizationRecords';

const repo=join(__dirname,'../../..');
const bySuffix=(name:string)=>{const found=AUTHORIZATION_RECORDS.find(r=>r.record.endsWith(name));assert.ok(found);return found;};
const base=bySuffix('IID-O3-P3B-COMBINED-55-CA-ALL-PA-DECISION-2026-12-27.md');
const other=bySuffix('IID-O3-P3B-COMBINED-55-CA-VEDL-PA-DECISION-2026-12-27.md');
const baseInputs=base.admittedInputs.map(i=>i.inputDigest);
const outside=other.admittedInputs.find(i=>!baseInputs.includes(i.inputDigest));
assert.ok(outside);
const file=(r:typeof base)=>({suppliedPath:r.record,bytes:readFileSync(join(repo,r.record))});
const unbuilt=(inputDigest:string)=>({inputDir:'synthetic-test-only',inputDigest,datasetVersion:()=>{throw new Error('No stand-alone build expected');}});
const differentVersion='sha256:'+ 'a'.repeat(64);

test('a separately admitted extra input does not make the old record cover the new union',()=>{
 const union=[...baseInputs,outside.inputDigest];
 const refs=citeAuthorizationRecords([file(base),file(other)],union.map(unbuilt));
 assert.equal(union.length,56);
 assert.ok(refs.every(r=>r.inputDigests.length<union.length));
 assert.deepEqual(authorizationReferenceFindings(refs,{datasetVersion:differentVersion,inputs:union.map(inputDigest=>({inputDigest}))}),[]);
 // Without a record admitting the extra exact input, the union is refused.
 const baseRefs=citeAuthorizationRecords([file(base)],baseInputs.map(unbuilt));
 assert.match(authorizationReferenceFindings(baseRefs,{datasetVersion:differentVersion,inputs:union.map(inputDigest=>({inputDigest}))}).join(' '),/not admitted/);
});

test('a second record cannot bypass an old decision that covers the whole exact input set',()=>{
 const refs=citeAuthorizationRecords([file(base),file(other)],baseInputs.map(unbuilt));
 assert.match(authorizationReferenceFindings(refs,{datasetVersion:differentVersion,inputs:baseInputs.map(inputDigest=>({inputDigest}))}).join(' '),/states that exactly these inputs produce dataset/);
});

test('Q2 decision citation includes every admitted prior input in order, but must also admit the delta',async()=>{
 const {citeBankingV3DeltaDecision}=await import('../../src/investment/ingestion/bankingV3DeltaAuthorization');
 // Use the older 55-input decision as a synthetic base, with a different historical input
 // standing in for a delta. This does not admit, use or publish any Banking V3 Q2 bytes.
 const old=other.admittedInputs.map(i=>({inputDir:'synthetic-prior',inputDigest:i.inputDigest}));
 const newDigest=base.admittedInputs.find(i=>!old.some(v=>v.inputDigest===i.inputDigest));
 assert.ok(newDigest);
 const proposed={inputDir:'synthetic-delta',inputDigest:newDigest.inputDigest};
 const refs=citeBankingV3DeltaDecision(old,proposed,base.record,file(base).bytes);
 const expected=[...old.filter(i=>base.admittedInputs.some(a=>a.inputDigest===i.inputDigest)).map(i=>i.inputDigest),newDigest.inputDigest];
 assert.deepEqual(refs[0]!.inputDigests,expected);
 assert.ok(expected.length>1);
 assert.throws(()=>citeBankingV3DeltaDecision(old,{...proposed,inputDigest:'sha256:'+'f'.repeat(64)},base.record,file(base).bytes),/not an input/);
 assert.throws(()=>citeBankingV3DeltaDecision(old,proposed,'synthetic-unknown',Buffer.from('not a registered decision')),/not an authorization record/);
});

test('Q2 citation refuses a prior input requiring an unverified stand-alone dataset',async()=>{
 const {citeBankingV3DeltaDecision}=await import('../../src/investment/ingestion/bankingV3DeltaAuthorization');
 const record=AUTHORIZATION_RECORDS[0]!;
 const pinned=record.admittedInputs.find(i=>i.datasetVersionsAlone.length>0)!;
 const another=record.admittedInputs.find(i=>i.inputDigest!==pinned.inputDigest)!;
 assert.throws(()=>citeBankingV3DeltaDecision([{inputDir:'synthetic-prior',inputDigest:pinned.inputDigest}],{inputDir:'synthetic-delta',inputDigest:another.inputDigest},record.record,file(record).bytes),/not independently rebuilt/);
});

test('a decision that admits the whole enlarged input set enforces its stated candidate identity',async()=>{
 const {citeBankingV3DeltaDecision}=await import('../../src/investment/ingestion/bankingV3DeltaAuthorization');
 const prior=base.admittedInputs.slice(0,-1).map(i=>({inputDir:'synthetic-prior',inputDigest:i.inputDigest}));
 const delta=base.admittedInputs.at(-1)!;
 const refs=citeBankingV3DeltaDecision(prior,{inputDir:'synthetic-delta',inputDigest:delta.inputDigest},base.record,file(base).bytes);
 const inputs=[...prior,{inputDir:'synthetic-delta',inputDigest:delta.inputDigest}];
 const stated=base.admittedDatasets.find(d=>d.inputDigests.length===inputs.length)!.datasetVersion;
 assert.deepEqual(authorizationReferenceFindings(refs,{datasetVersion:stated,inputs}),[]);
 assert.match(authorizationReferenceFindings(refs,{datasetVersion:differentVersion,inputs}).join(' '),/states that exactly these inputs produce dataset/);
});

test('security proposal citation includes all prior inputs admitted by the decision, without bypassing whole-set pins',async()=>{
 const {citeBankingV3SecurityDecision}=await import('../../src/investment/ingestion/bankingV3SecurityAdmissionAuthorization');
 const prior=base.admittedInputs.slice(0,-1).map(i=>({inputDir:'synthetic-prior',inputDigest:i.inputDigest}));
 const proposal={inputDir:'synthetic-proposal',inputDigest:base.admittedInputs.at(-1)!.inputDigest};
 const refs=citeBankingV3SecurityDecision(prior,proposal,base.record,file(base).bytes);
 const inputs=[...prior,proposal];
 assert.deepEqual(refs[0]!.inputDigests,inputs.map(i=>i.inputDigest));
 const stated=base.admittedDatasets.find(d=>d.inputDigests.length===inputs.length)!.datasetVersion;
 assert.deepEqual(authorizationReferenceFindings(refs,{datasetVersion:stated,inputs}),[]);
 assert.match(authorizationReferenceFindings(refs,{datasetVersion:differentVersion,inputs}).join(' '),/states that exactly these inputs produce dataset/);
 assert.throws(()=>citeBankingV3SecurityDecision(prior,{...proposal,inputDigest:'sha256:'+'f'.repeat(64)},base.record,file(base).bytes),/not an input/);
 assert.throws(()=>citeBankingV3SecurityDecision(prior,proposal,'unregistered',Buffer.from('unknown')),/not an authorization record/);
});
