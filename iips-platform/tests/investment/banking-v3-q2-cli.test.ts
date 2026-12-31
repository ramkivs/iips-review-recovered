import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBankingV3Q2Args } from '../../src/investment/cli/publish-banking-v3-q2';

test('Banking Q2 CLI defaults to dry-run and rejects ambiguous modes', () => {
  const args=['--dataset-dir','dataset','--delta','banking-v3-q2fy27-delta.json','--authorization-record','record.md','--as-of','2026-12-13'];
  assert.equal(parseBankingV3Q2Args(args).execute,false);
  assert.equal(parseBankingV3Q2Args([...args,'--execute']).execute,true);
  assert.equal(parseBankingV3Q2Args([...args,'--dry-run','--allow-masked-sbi-npa']).allowMaskedSbiNpa,true);
  assert.throws(()=>parseBankingV3Q2Args([...args,'--allow-masked-sbi-npa','--allow-masked-sbi-npa']),/Repeated/);
  assert.throws(()=>parseBankingV3Q2Args([...args,'--execute','--dry-run']),/at most one/);
  assert.throws(()=>parseBankingV3Q2Args([...args,'--execute','--execute']),/at most one/);
  assert.throws(()=>parseBankingV3Q2Args(args.slice(0,-2)),/--as-of is required/);
});

test('standalone publisher bundle is reproducible and fails safely without required arguments',async()=>{
  const {build}=await import('esbuild');
  const {readFileSync,mkdtempSync,readdirSync,rmSync}=await import('node:fs');
  const {join}=await import('node:path');const {tmpdir}=await import('node:os');const {spawnSync}=await import('node:child_process');
  const platform=join(__dirname,'../..'),bundle=join(platform,'operator-tools','publish-banking-v3-q2.cjs');
  // GitHub PR jobs check out a synthetic merge. The shipped executable is explicitly pinned
  // to the session branch commit, so verify the branch source (second parent) on PR jobs.
  // A push to main still tests the actual checked-out source and must rebuild after a merge.
  const ref=process.env.IIPS_BUNDLE_SOURCE_REF ?? (process.env.GITHUB_EVENT_NAME==='pull_request'?'HEAD^2':null);
  let verifyDir:string|undefined;
  try {
    let source=platform;
    if(ref){
      verifyDir=mkdtempSync(join(platform,'.bundle-verify-'));
      const archive=spawnSync('git',['archive','--format=tar',ref,'iips-platform/src','iips-platform/tsconfig.json','iips-platform/package.json'],{cwd:join(platform,'..'),maxBuffer:100*1024*1024});
      assert.equal(archive.status,0,archive.stderr?.toString());
      const unpack=spawnSync('tar',['-xf','-','-C',verifyDir],{input:archive.stdout,maxBuffer:100*1024*1024});
      assert.equal(unpack.status,0,unpack.stderr?.toString());source=join(verifyDir,'iips-platform');
    }
    const out=await build({absWorkingDir:source,entryPoints:['src/investment/cli/publish-banking-v3-q2.ts'],outfile:'operator-tools/publish-banking-v3-q2.cjs',bundle:true,platform:'node',format:'cjs',target:'node18',write:false,logLevel:'silent'});
    assert.equal(Buffer.from(out.outputFiles[0]!.contents).toString('utf8'),readFileSync(bundle,'utf8').replace(/\r\n/g,'\n'));
  } finally {if(verifyDir)rmSync(verifyDir,{recursive:true,force:true});}
  const dir=mkdtempSync(join(tmpdir(),'bank-publisher-bundle-'));try{
    const child=spawnSync(process.execPath,[bundle,'--execute'],{cwd:dir,encoding:'utf8'});
    assert.equal(child.status,1);assert.match(child.stderr,/--dataset-dir is required/);assert.deepEqual(readdirSync(dir),[]);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('standalone publisher verifies the saved pair and a restored synthetic copy',async()=>{
 const {mkdtempSync,mkdirSync,writeFileSync,copyFileSync,cpSync,readFileSync,rmSync}=await import('node:fs');
 const {join}=await import('node:path');const {tmpdir}=await import('node:os');const {spawnSync}=await import('node:child_process');
 const {writeDataset}=await import('../../src/investment/ingestion/writer');
 const {createBankingV3PairBackup}=await import('../../src/investment/ingestion/bankingV3PairBackup');
 const {identitySourceTexts}=await import('./identityFixture');
 const dir=mkdtempSync(join(tmpdir(),'bank-restore-cli-'));
 try{
  const runtime=join(dir,'runtime'),dataset=join(runtime,'dataset'),identity=join(runtime,'identity');mkdirSync(runtime);mkdirSync(identity);
  writeDataset({dir:dataset,content:{issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]},provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'test',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
  const source=identitySourceTexts();for(const [name,data] of [['eligible-roster.json',source.roster],['listing-map.json',source.listingMap],['corporate-actions.json',source.corporateActions]])writeFileSync(join(identity,name!),data!);
  const backup=createBankingV3PairBackup({dataset,identity,backupDir:join(runtime,'dataset-backup-test')});writeFileSync(join(backup.backupDir,'receipt.json'),JSON.stringify(backup.receipt));
  const bundle=join(__dirname,'../../operator-tools/publish-banking-v3-q2.cjs');
  const check=(args:string[])=>spawnSync(process.execPath,[bundle,...args],{encoding:'utf8'});
  assert.equal(check(['--verify-backup',backup.backupDir]).status,0);
  const restored=join(dir,'restored');mkdirSync(restored);cpSync(backup.backupDataset,join(restored,'dataset'),{recursive:true});cpSync(backup.backupIdentity,join(restored,'identity'),{recursive:true});
  const result=check(['--verify-restored',backup.backupDir,'--dataset-dir',join(restored,'dataset')]);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).state,'RESTORED_PAIR_MATCHES_BACKUP');
  if(process.platform==='win32') {
   const pkg=join(dir,'package');mkdirSync(pkg);copyFileSync(bundle,join(pkg,'publish-banking-v3-q2.cjs'));
   copyFileSync(join(__dirname,'../../../scripts/restore-banking-v3-local-test.ps1'),join(pkg,'restore-banking-v3-local-test.ps1'));
   writeFileSync(join(pkg,'banking-v3-q2-result.json'),JSON.stringify({state:'PUBLISHED',identityChanged:false,backupRoot:backup.backupDir}));
   const ps=spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(pkg,'restore-banking-v3-local-test.ps1'),'-Dataset',dataset],{encoding:'utf8'});
   assert.equal(ps.status,0,`${ps.stdout} ${ps.stderr}`);assert.match(ps.stdout,/Restored and verified/);
  }
  const original=readFileSync(join(restored,'dataset','manifest.json'));writeFileSync(join(backup.backupDataset,'issuers.json'),'corrupt');
  assert.notEqual(check(['--verify-backup',backup.backupDir]).status,0);assert.ok(original.equals(readFileSync(join(restored,'dataset','manifest.json'))));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
