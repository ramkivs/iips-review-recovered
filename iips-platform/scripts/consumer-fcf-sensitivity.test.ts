import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
const root=resolve(__dirname,'../..');
const x=JSON.parse(execFileSync(resolve(root,'iips-platform/node_modules/.bin/tsx'),[resolve(__dirname,'consumer-fcf-sensitivity.ts')],{cwd:root,encoding:'utf8'}));
test('all 14 baseline scores replay and every scenario preserves monotonic ordering',()=>{
 assert.equal(x.rows.length,14);assert.equal(x.status,'HYPOTHETICAL_NOT_ADMITTED');
 for(const r of x.rows){const a=Object.values(r.scenarioComposite) as number[];assert.equal(a.length,4);assert.ok(a.every(Number.isFinite));assert.ok(a.every((v,i)=>i===0||v>=a[i-1]!));}
});
test('HUL FY25 scenario and frozen dataset binding',()=>{
 const h=x.rows.find((r:{recordId:string})=>r.recordId==='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31');
 assert.equal(h.baseline,76.7);assert.equal(h.scenarioComposite['60'],74.7);assert.equal(x.frozenDatasetSha256,'c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703');
});
