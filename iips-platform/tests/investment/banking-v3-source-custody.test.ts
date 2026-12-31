import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {inspectBankingV3SourceCustody} from '../../src/investment/ingestion/bankingV3SourceCustody';
import type {BankingV3Delta} from '../../src/investment/ingestion/bankingV3Delta';

function fixture(){
 const root=mkdtempSync(join(tmpdir(),'v3-source-custody-'));mkdirSync(join(root,'evidence'));
 const bytes=Buffer.from('%PDF-1.7\nsynthetic only\n'),hash=createHash('sha256').update(bytes).digest('hex');
 const file=join(root,'evidence','a.pdf');writeFileSync(file,bytes);
 const ref=`evidence/a.pdf#page=2;sha256=${hash}`;
 const capture={sourceRef:ref,retrievedLater:true,capturePrecision:'DATE' as const,captureTimestamp:null,captureDate:'2026-12-24'};
 const delta={periods:[{issuerId:'synthetic',filingRef:ref}],evidence:[{issuerId:'synthetic',filingRef:ref,input:{sourceCaptures:[capture]}}]} as unknown as BankingV3Delta;
 return {root,file,bytes,ref,delta};
}
test('checks source bytes and reports later capture without claiming historic possession',()=>{
 const f=fixture();try{
  const result=inspectBankingV3SourceCustody(f.delta,f.root,'2026-12-13');
  assert.equal(result.state,'SOURCE_BYTES_INSPECTED_NOT_ADMITTED');assert.equal(result.sourceFiles,1);assert.equal(result.captureAfterAsOf,1);
  assert.equal(inspectBankingV3SourceCustody(f.delta,f.root,'2026-12-24').captureAfterAsOf,0);
  assert.deepEqual(readFileSync(f.file),f.bytes);
  assert.throws(()=>inspectBankingV3SourceCustody(f.delta,f.root,'2026-02-30'),/real YYYY-MM-DD/);
  writeFileSync(f.file,'%PDF-tampered');assert.throws(()=>inspectBankingV3SourceCustody(f.delta,f.root,'2026-12-13'),/do not match/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
test('rejects traversal, duplicate captures, missing filing bindings and symlinks',()=>{
 const f=fixture();try{
  const row=f.delta.evidence[0]!;const cap=row.input.sourceCaptures[0]!;
  const changed=(sourceRef:string)=>({...f.delta,periods:[{...f.delta.periods[0]!,filingRef:sourceRef}],evidence:[{...row,filingRef:sourceRef,input:{...row.input,sourceCaptures:[{...cap,sourceRef}]}}]});
  assert.throws(()=>inspectBankingV3SourceCustody(changed(f.ref.replace('evidence/a.pdf','evidence/../a.pdf')),f.root,'2026-12-13'),/traversal/);
  assert.throws(()=>inspectBankingV3SourceCustody({...f.delta,evidence:[{...row,input:{...row.input,sourceCaptures:[cap,cap]}}]},f.root,'2026-12-13'),/Duplicate/);
  assert.throws(()=>inspectBankingV3SourceCustody({...f.delta,periods:[{...f.delta.periods[0]!,filingRef:'uncaptured'}]},f.root,'2026-12-13'),/filing reference/);
  try{symlinkSync(f.file,join(f.root,'evidence','link.pdf'));}catch(e){if(process.platform==='win32'&&(e as NodeJS.ErrnoException).code==='EPERM')return;throw e;}
  assert.throws(()=>inspectBankingV3SourceCustody(changed(f.ref.replace('a.pdf','link.pdf')),f.root,'2026-12-13'),/symlink/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
