import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
test('local inventory distinguishes CSV bytes from operator-reported PDF hashes',()=>{
 const out=execFileSync(process.execPath,['--import','tsx',resolve(__dirname,'consumer-source-inventory.ts')],{cwd:resolve(__dirname,'..'),encoding:'utf8'});
 const x=JSON.parse(out);assert.equal(x.population,14);assert.equal(x.sourceIdentities,32);
 assert.equal(x.localSourceBytesVerified,2);assert.equal(x.pdfSourceBytesVerified,0);assert.equal(x.extractReportedHashMatches,20);
 assert.equal(x.records.filter((r:any)=>r.locallyVerifiedSourceBytes).every((r:any)=>r.ref.startsWith('csv/')),true);
 assert.equal(x.sourcePdfBytesRead,false);assert.equal(x.gateCounted,false);assert.equal(x.frozen,false);
});
