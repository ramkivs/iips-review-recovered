/** Synthetic laboratory; a separate copy is not a live restore. */
import {test} from 'node:test';import assert from 'node:assert/strict';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {identitySourceTexts} from './identityFixture';import {writeDataset} from '../../src/investment/ingestion/writer';
import {createBankingV3ExplicitBackup} from '../../src/investment/ingestion/bankingV3ExplicitBackup';
import {materializeBankingV3RecoveryCopy} from '../../src/investment/ingestion/bankingV3RecoveryCopy';
import {prepareRecoveryFromArgs} from '../../src/investment/cli/prepare-banking-v3-recovery-copy';
function setup(){const root=mkdtempSync(join(tmpdir(),'bank-recovery-copy-')),dataset=join(root,'dataset'),identity=join(root,'identity'),pinFile=join(root,'pin');
  writeDataset({dir:dataset,content:{issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]},provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'test',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
  mkdirSync(identity);const t=identitySourceTexts();writeFileSync(join(identity,'eligible-roster.json'),t.roster);writeFileSync(join(identity,'listing-map.json'),t.listingMap);writeFileSync(join(identity,'corporate-actions.json'),t.corporateActions);writeFileSync(pinFile,'old-pin');
  const b=createBankingV3ExplicitBackup({dataset,identity,pinFile,backupDir:join(root,'backup')});writeFileSync(pinFile,'changed-live-pin');
  return {root,dataset,identity,pinFile,backupDataset:b.backupDataset,backupIdentity:b.backupIdentity,backupPinFile:b.backupPinFile,receipt:b.receipt,recoveryDir:join(root,'recovery')};}
test('creates a receipt-verified separate copy and never replaces live files',()=>{const p=setup();try{const x=materializeBankingV3RecoveryCopy(p);assert.equal(x.liveChanges,false);assert.equal(readFileSync(x.pinFile,'utf8'),'old-pin');assert.equal(readFileSync(p.pinFile,'utf8'),'changed-live-pin');assert.throws(()=>materializeBankingV3RecoveryCopy(p));}finally{rmSync(p.root,{recursive:true,force:true});}});
test('refuses substituted backups, live overlaps and missing receipt before making a copy',()=>{const p=setup();try{
  assert.throws(()=>materializeBankingV3RecoveryCopy({...p,recoveryDir:join(p.dataset,'copy')}),/outside/);
  assert.throws(()=>materializeBankingV3RecoveryCopy({...p,backupDataset:p.dataset}),/disjoint/);
  writeFileSync(p.backupPinFile,'substitution');assert.throws(()=>materializeBankingV3RecoveryCopy(p),/does not match/);
  assert.throws(()=>materializeBankingV3RecoveryCopy({...p,receipt:null as never}));assert.equal(existsSync(p.recoveryDir),false);assert.equal(readFileSync(p.pinFile,'utf8'),'changed-live-pin');
}finally{rmSync(p.root,{recursive:true,force:true});}});
test('CLI requires exact arguments and a valid independent receipt',()=>{const p=setup();try{
 const receipt=join(p.root,'receipt.json');writeFileSync(receipt,JSON.stringify(p.receipt));
 const args=['--dataset',p.dataset,'--identity',p.identity,'--pin-file',p.pinFile,'--backup-dataset',p.backupDataset,'--backup-identity',p.backupIdentity,'--backup-pin-file',p.backupPinFile,'--recovery-dir',p.recoveryDir,'--receipt',receipt];
 assert.throws(()=>prepareRecoveryFromArgs(args),/Explicit/);assert.equal((prepareRecoveryFromArgs(['--execute',...args]) as {state:string}).state,'VERIFIED_RECOVERY_COPY_NOT_RESTORED');
}finally{rmSync(p.root,{recursive:true,force:true});}});

test('actual CLI processes exchange a receipt without changing the synthetic live files',async()=>{
  const {spawnSync}=await import('node:child_process');
  const p=setup();try {
    const tsx=join(process.cwd(),'node_modules','tsx','dist','cli.mjs');
    const backupCli=join(process.cwd(),'src','investment','cli','create-banking-v3-backup.ts');
    const recoveryCli=join(process.cwd(),'src','investment','cli','prepare-banking-v3-recovery-copy.ts');
    const newBackup=join(p.root,'cli-backup'),newRecovery=join(p.root,'cli-recovery');
    const args=['--dataset',p.dataset,'--identity',p.identity,'--pin-file',p.pinFile,'--backup-dir',newBackup];
    const refused=spawnSync(process.execPath,[tsx,backupCli,...args],{encoding:'utf8'});
    assert.notEqual(refused.status,0);assert.equal(existsSync(newBackup),false);
    const created=spawnSync(process.execPath,[tsx,backupCli,'--execute',...args],{encoding:'utf8'});
    assert.equal(created.status,0,created.stderr);
    const output=JSON.parse(created.stdout) as {backupDataset:string;backupIdentity:string;backupPinFile:string;receipt:unknown};
    assert.ok(!created.stdout.includes('changed-live-pin'));
    const receipt=join(p.root,'cli-receipt.json');writeFileSync(receipt,JSON.stringify(output.receipt));
    const result=spawnSync(process.execPath,[tsx,recoveryCli,'--execute','--dataset',p.dataset,'--identity',p.identity,'--pin-file',p.pinFile,
      '--backup-dataset',output.backupDataset,'--backup-identity',output.backupIdentity,'--backup-pin-file',output.backupPinFile,'--recovery-dir',newRecovery,'--receipt',receipt],{encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).state,'VERIFIED_RECOVERY_COPY_NOT_RESTORED');
    assert.equal(readFileSync(p.pinFile,'utf8'),'changed-live-pin');
  }finally{rmSync(p.root,{recursive:true,force:true});}
});
