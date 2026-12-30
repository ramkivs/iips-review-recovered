import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {PDFDocument} from 'pdf-lib';
import {inspectBankingV3SourcePages} from '../../src/investment/ingestion/bankingV3SourcePages';
import type {BankingV3Delta} from '../../src/investment/ingestion/bankingV3Delta';

async function fixture(){
 const root=mkdtempSync(join(tmpdir(),'v3-source-pages-'));mkdirSync(join(root,'evidence'));
 const doc=await PDFDocument.create();doc.addPage();doc.addPage();const bytes=Buffer.from(await doc.save());
 const file=join(root,'evidence','synthetic.pdf');writeFileSync(file,bytes);
 const digest=createHash('sha256').update(bytes).digest('hex');
 const ref=(page:number)=>`evidence/synthetic.pdf#page=${page};sha256=${digest}`;
 const delta=(pages:number[])=>({periods:[{issuerId:'synthetic',filingRef:ref(pages[0]!)}],evidence:[{issuerId:'synthetic',filingRef:ref(pages[0]!),input:{sourceCaptures:pages.map(page=>({sourceRef:ref(page),retrievedLater:true,capturePrecision:'DATE',captureTimestamp:null,captureDate:'2026-12-24'}))}}]}) as unknown as BankingV3Delta;
 return {root,file,bytes,delta};
}
test('verified PDF physical locators exist without establishing document content',async()=>{
 const f=await fixture();try{
  const result=await inspectBankingV3SourcePages(f.delta([1,2]),f.root,'2026-12-13');
  assert.equal(result.state,'SOURCE_PAGE_LOCATORS_EXIST_NOT_ADMITTED');assert.equal(result.sourceFiles,1);assert.equal(result.sourceReferences,2);
  assert.deepEqual(result.observations.map(o=>[o.physicalPage,o.documentPages]),[[1,2],[2,2]]);
  assert.match(result.limitations.join(' '),/does not verify the field/);assert.deepEqual(readFileSync(f.file),f.bytes);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
test('out-of-range, malformed and altered PDF sources fail closed',async()=>{
 const f=await fixture();try{
  await assert.rejects(inspectBankingV3SourcePages(f.delta([3]),f.root,'2026-12-13'),/outside the document/);
  await assert.rejects(inspectBankingV3SourcePages(f.delta([0]),f.root,'2026-12-13'),/positive page/);
  writeFileSync(f.file,'%PDF-1.7 altered');
  await assert.rejects(inspectBankingV3SourcePages(f.delta([1]),f.root,'2026-12-13'),/do not match/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
