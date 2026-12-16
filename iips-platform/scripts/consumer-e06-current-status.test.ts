import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';

test('actual local pool status distinguishes proposed sample from independent audits',()=>{
 const cwd=resolve(__dirname,'..');
 const text=execFileSync(resolve(cwd,'node_modules/.bin/tsx'),[resolve(__dirname,'consumer-e06-current-status.ts')],{cwd,encoding:'utf8'});
 const result=JSON.parse(text);
 assert.equal(result.status,'NOT_ENTERED');assert.equal(result.population,14);
 assert.equal(result.sample.count,10);assert.equal(result.sample.minimumRecordsIf14Selected,3);
 assert.equal(result.independentRecordsAudited,0);assert.equal(result.auditAgreementPercent,null);
 assert.equal(result.estimatedObservationsVerified,null);assert.equal(result.sourcePdfBytesRead,false);
 assert.equal(result.frozen,false);assert.equal(result.canFreeze,false);
 assert.ok(result.blockers.some((b:any)=>b.code==='CONSUMER_GATE_FREEZE_NOT_IMPLEMENTED'));
});
