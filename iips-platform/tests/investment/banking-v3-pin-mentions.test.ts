import {test} from 'node:test';import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {inspectPinMentions,run} from '../../src/investment/cli/inspect-banking-v3-pin-mentions';
test('reports names but never configuration contents or values; skipped directories are explicit',()=>{
 const root=mkdtempSync(join(tmpdir(),'pin-mentions-'));try{
 mkdirSync(join(root,'config'));mkdirSync(join(root,'dataset'));writeFileSync(join(root,'config','app.json'),'{"expectedDatasetDigest":"private-example"}');
 writeFileSync(join(root,'config','unrelated.json'),'{"password":"private-example"}');writeFileSync(join(root,'dataset','hidden.json'),'expectedDatasetDigest');
 const out=inspectPinMentions(root) as {matches:string[];excludedEntries:number;activePinEstablished:boolean;writes:boolean};
 assert.deepEqual(out.matches,['config/app.json']);assert.ok(out.excludedEntries>0);assert.equal(out.activePinEstablished,false);assert.equal(out.writes,false);assert.ok(!JSON.stringify(out).includes('private-example'));
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('refuses link root and does not follow an internal link or oversized file',()=>{
 const root=mkdtempSync(join(tmpdir(),'pin-mentions-'));try{
 mkdirSync(join(root,'dir'));writeFileSync(join(root,'outside.json'),'expectedDatasetDigest');symlinkSync(join(root,'outside.json'),join(root,'dir','link.json'));
 writeFileSync(join(root,'dir','big.json'),Buffer.alloc(1024*1024+1));const result=inspectPinMentions(join(root,'dir')) as {matches:string[];excludedEntries:number};
 assert.deepEqual(result.matches,[]);assert.equal(result.excludedEntries,2);
 const link=join(root,'linkdir');symlinkSync(join(root,'dir'),link,'dir');assert.throws(()=>inspectPinMentions(link),/non-symlink/);
 assert.equal(run([]),1);
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('depth limit cannot be confused with a complete scan',()=>{
 const root=mkdtempSync(join(tmpdir(),'pin-mentions-'));try{
 let path=root;for(let i=0;i<10;i++){path=join(path,'level');mkdirSync(path);}writeFileSync(join(path,'config.json'),'expectedDatasetDigest');
 const out=inspectPinMentions(root) as {matches:string[];excludedEntries:number;activePinEstablished:boolean};
 assert.deepEqual(out.matches,[]);assert.ok(out.excludedEntries>0);assert.equal(out.activePinEstablished,false);
 }finally{rmSync(root,{recursive:true,force:true});}
});
