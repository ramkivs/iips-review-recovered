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
