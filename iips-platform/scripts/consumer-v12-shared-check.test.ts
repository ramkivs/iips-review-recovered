import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';

test('frozen shared-component replay reports changed P/E and ROIC without v1-only inputs',()=>{
 const output=execFileSync(process.execPath,['--import','tsx',resolve(__dirname,'consumer-v12-shared-check.ts')],{encoding:'utf8'});
 const x=JSON.parse(output);assert.equal(x.rows.length,14);
 const pe=x.summary.find((v:any)=>v.field==='peRatio');assert.deepEqual([pe.count,pe.higher],[1,1]);
 const roic=x.summary.find((v:any)=>v.field==='roic');assert.deepEqual([roic.count,roic.lower],[4,2]);
 assert.ok(x.rows.every((r:any)=>r.components.every((c:any)=>!['brandLoyalty','fcfYield'].includes(c.field))));
});

test('provisional source-extract ROIC run refuses positive-PBT out-of-range tax',()=>{
 const output=execFileSync(process.execPath,['--import','tsx',resolve(__dirname,'consumer-v10-godrej-extract-probe.ts')],{encoding:'utf8'});
 const x=JSON.parse(output);assert.equal(x.primaryPdfRehashed,false);assert.equal(x.resolverField.outcome,'INVALID');assert.deepEqual(x.resolverField.codes,['FIELD_OUT_OF_RANGE']);
});
