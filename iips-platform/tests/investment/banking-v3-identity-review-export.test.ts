import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {identitySourceTexts} from './identityFixture';
import {exportBankingV3IdentityReview,inspectBankingV3IdentityReviewCopy} from '../../src/investment/ingestion/bankingV3IdentityReviewExport';
import {inspectIdentityReviewCopyFromArgs} from '../../src/investment/cli/inspect-banking-v3-identity-review-copy';
import {exportIdentityReviewFromArgs} from '../../src/investment/cli/export-banking-v3-identity-review';
function fixture(){
 const root=mkdtempSync(join(tmpdir(),'bank-identity-review-')),dataRoot=join(root,'runtime');
 const source=join(dataRoot,'investment','identity');mkdirSync(source,{recursive:true});
 const texts=identitySourceTexts();const files={'eligible-roster.json':texts.roster,'listing-map.json':texts.listingMap,'corporate-actions.json':texts.corporateActions};
 for(const [name,text] of Object.entries(files))writeFileSync(join(source,name),text);
 return {root,dataRoot,source,files};
}
test('explicit review export copies only validated identity bytes and leaves the runtime unchanged',()=>{
 const f=fixture();try{
  const output=join(f.root,'review'),before=Object.fromEntries(Object.keys(f.files).map(n=>[n,readFileSync(join(f.source,n))]));
  const result=exportIdentityReviewFromArgs(['--data-root',f.dataRoot,'--output',output]);
  assert.equal(result.state,'IDENTITY_COPY_CREATED_FOR_REVIEW_NOT_ADMITTED');assert.equal(result.runtimeWrites,false);assert.equal(result.activePin,'NOT_INSPECTED');
  assert.deepEqual(readdirSync(output).sort(),['corporate-actions.json','eligible-roster.json','listing-map.json','review-receipt.json']);
  for(const [name,bytes] of Object.entries(before)){assert.deepEqual(readFileSync(join(output,name)),bytes);assert.deepEqual(readFileSync(join(f.source,name)),bytes);}
  const receipt=JSON.parse(readFileSync(join(output,'review-receipt.json'),'utf8'));assert.equal(receipt.state,'IDENTITY_COPY_NOT_A_BACKUP_OR_ADMISSION');assert.equal(receipt.consumerDiscovery,'NOT_PERFORMED');
  const checked=inspectIdentityReviewCopyFromArgs(['--review-dir',output]);assert.equal(checked.state,'REVIEW_COPY_MATCHES_SUPPLIED_RECEIPT_NOT_ADMITTED');assert.equal(checked.receiptTrust,'NOT_ESTABLISHED');
  writeFileSync(join(output,'listing-map.json'),'{}');assert.throws(()=>inspectBankingV3IdentityReviewCopy(output),/does not match/);
  assert.throws(()=>exportIdentityReviewFromArgs(['--data-root',f.dataRoot,'--output',output]));
  assert.throws(()=>exportIdentityReviewFromArgs(['--data-root',f.dataRoot,'--output',join(f.dataRoot,'review')]),/disjoint/);
  assert.throws(()=>exportIdentityReviewFromArgs(['--data-root',f.dataRoot,'--output',join(f.root,'other'),'--extra','x']),/Exactly/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
test('invalid and linked identity inputs are refused before creating an output',()=>{
 const f=fixture();try{
  const name='eligible-roster.json',source=join(f.source,name),original=readFileSync(source),out=join(f.root,'review');
  writeFileSync(source,'{}');assert.throws(()=>exportBankingV3IdentityReview({dataRoot:f.dataRoot,outputDir:out}),/governed validation/);assert.throws(()=>readdirSync(out));
  writeFileSync(source,original);const external=join(f.root,'external.json');writeFileSync(external,original);rmSync(source);
  try{symlinkSync(external,source);}catch(e){if(process.platform==='win32'&&(e as NodeJS.ErrnoException).code==='EPERM')return;throw e;}
  assert.throws(()=>exportBankingV3IdentityReview({dataRoot:f.dataRoot,outputDir:out}),/independent regular/);assert.throws(()=>readdirSync(out));
 }finally{rmSync(f.root,{recursive:true,force:true});}
});

test('PowerShell 5.1 wrapper exports only synthetic identity fixture', {skip:process.platform!=='win32'},()=>{
 const f=fixture();try{
  const repo=join(__dirname,'../../..'),out=join(f.root,'review-powershell'),script=join(repo,'scripts','export-banking-v3-identity-review.ps1');
  const raw=execFileSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',script,'-DataRoot',f.dataRoot,'-OutputDir',out],{cwd:repo,encoding:'utf8'});
  const result=JSON.parse(raw);assert.equal(result.state,'IDENTITY_COPY_CREATED_FOR_REVIEW_NOT_ADMITTED');assert.equal(result.runtimeWrites,false);
  assert.equal(readdirSync(out).length,4);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});

test('review receipt is checked but is not authenticated or a proof of installation',()=>{
 const f=fixture();try{
  const out=join(f.root,'review');exportBankingV3IdentityReview({dataRoot:f.dataRoot,outputDir:out});
  const receiptPath=join(out,'review-receipt.json'),original=readFileSync(receiptPath);
  const changed=JSON.parse(original.toString('utf8'));changed.pinState='ACTIVE';writeFileSync(receiptPath,JSON.stringify(changed));
  assert.throws(()=>inspectBankingV3IdentityReviewCopy(out),/Invalid identity review receipt/);
  writeFileSync(receiptPath,original);writeFileSync(join(out,'unexpected.json'),'{}');
  assert.throws(()=>inspectBankingV3IdentityReviewCopy(out),/exactly the four expected files/);
  rmSync(join(out,'unexpected.json'));assert.match(inspectBankingV3IdentityReviewCopy(out).caveat,/not proof of origin/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});

test('standalone review CLI matches its bundled source and runs without checkout branch changes',async()=>{
 const f=fixture();try{
  const platform=join(__dirname,'../..'),bundle=join(platform,'operator-tools','export-banking-v3-identity-review.cjs');
  const {build}=await import('esbuild');
  const ref=process.env.IIPS_BUNDLE_SOURCE_REF ?? (process.env.GITHUB_EVENT_NAME==='pull_request'?'HEAD^2':null);
  let verifyDir:string|undefined;
  try {
   let source=platform;
   if(ref){
    verifyDir=mkdtempSync(join(platform,'.identity-bundle-verify-'));
    const archive=spawnSync('git',['archive','--format=tar',ref,'iips-platform/src','iips-platform/tsconfig.json','iips-platform/package.json'],{cwd:join(platform,'..'),maxBuffer:100*1024*1024});
    assert.equal(archive.status,0,archive.stderr?.toString());
    const unpack=spawnSync('tar',['-xf','-','-C',verifyDir],{input:archive.stdout,maxBuffer:100*1024*1024});
    assert.equal(unpack.status,0,unpack.stderr?.toString());source=join(verifyDir,'iips-platform');
   }
   const built=await build({absWorkingDir:source,entryPoints:['src/investment/cli/export-banking-v3-identity-review.ts'],outfile:'operator-tools/export-banking-v3-identity-review.cjs',bundle:true,platform:'node',format:'cjs',target:'node18',write:false,logLevel:'silent'});
   assert.equal(Buffer.from(built.outputFiles[0]!.contents).toString('utf8'),readFileSync(bundle,'utf8').replace(/\r\n/g,'\n'),'standalone artifact must be rebuilt when its source changes');
  } finally {if(verifyDir)rmSync(verifyDir,{recursive:true,force:true});}
  const output=join(f.root,'standalone-review');
  const raw=execFileSync(process.execPath,[bundle,'--data-root',f.dataRoot,'--output',output],{cwd:f.root,encoding:'utf8'});
  const result=JSON.parse(raw);assert.equal(result.state,'IDENTITY_COPY_CREATED_FOR_REVIEW_NOT_ADMITTED');assert.equal(result.runtimeWrites,false);
  assert.equal(inspectBankingV3IdentityReviewCopy(output).state,'REVIEW_COPY_MATCHES_SUPPLIED_RECEIPT_NOT_ADMITTED');
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
