/** Temporary synthetic fixtures only. No installed pin or Windows recovery is established. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,linkSync,mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {identitySourceTexts} from './identityFixture';
import {writeDataset} from '../../src/investment/ingestion/writer';
import {createBankingV3ExplicitBackup} from '../../src/investment/ingestion/bankingV3ExplicitBackup';
import {verifyBankingV3SavedExplicitPinBackup} from '../../src/investment/ingestion/bankingV3ExplicitPinBackup';
import {createExplicitBackupFromArgs} from '../../src/investment/cli/create-banking-v3-backup';
function setup(){
  const root=mkdtempSync(join(tmpdir(),'bank-real-backup-lab-')),dataset=join(root,'dataset'),identity=join(root,'identity'),pinFile=join(root,'pin'),backupDir=join(root,'new-backup');
  writeDataset({dir:dataset,content:{issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]},provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'test',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
  mkdirSync(identity);const texts=identitySourceTexts();
  writeFileSync(join(identity,'eligible-roster.json'),texts.roster);writeFileSync(join(identity,'listing-map.json'),texts.listingMap);writeFileSync(join(identity,'corporate-actions.json'),texts.corporateActions);writeFileSync(pinFile,'synthetic pin');
  return {root,dataset,identity,pinFile,backupDir};
}
test('creates and verifies one backup without changing synthetic sources; refuses overwrite',()=>{
  const p=setup();try{
    const before=readFileSync(p.pinFile,'utf8');const result=createBankingV3ExplicitBackup(p);
    assert.equal(result.state,'BACKUP_CREATED_VERIFIED_POINT_IN_TIME');assert.equal(result.activePin,'NOT_ESTABLISHED');
    assert.equal(readFileSync(p.pinFile,'utf8'),before);assert.equal(readFileSync(result.backupPinFile,'utf8'),before);
    assert.equal(verifyBankingV3SavedExplicitPinBackup({...result,receipt:result.receipt}).state,'MATCHES_SUPPLIED_RECEIPT');
    assert.throws(()=>createBankingV3ExplicitBackup(p));assert.equal(readFileSync(result.backupPinFile,'utf8'),before);
  }finally{rmSync(p.root,{recursive:true,force:true});}
});
test('invalid sources, nested paths, symlink and hardlink pins fail without a backup',()=>{
  const p=setup();try{
    assert.throws(()=>createBankingV3ExplicitBackup({...p,backupDir:join(p.dataset,'backup')}),/disjoint/);
    const symlink=join(p.root,'sym');symlinkSync(p.pinFile,symlink);assert.throws(()=>createBankingV3ExplicitBackup({...p,pinFile:symlink}),/independent/);
    const hard=join(p.root,'hard');linkSync(p.pinFile,hard);assert.throws(()=>createBankingV3ExplicitBackup(p),/independent/);rmSync(hard);
    writeFileSync(join(p.identity,'eligible-roster.json'),'broken');assert.throws(()=>createBankingV3ExplicitBackup(p),/Identity/);
    assert.equal(existsSync(p.backupDir),false);
  }finally{rmSync(p.root,{recursive:true,force:true});}
});
test('rejects links inside source and leaves failed backup only in new folder',()=>{
  const p=setup();try{
    symlinkSync(p.pinFile,join(p.identity,'extra-link'));
    assert.throws(()=>createBankingV3ExplicitBackup(p),/Backup incomplete/);
    assert.equal(existsSync(p.backupDir),true);assert.equal(readFileSync(p.pinFile,'utf8'),'synthetic pin');
  }finally{rmSync(p.root,{recursive:true,force:true});}
});
test('CLI requires explicit mode and exact nonrepeated options',()=>{
  const p=setup();try{
    const paths=['--dataset',p.dataset,'--identity',p.identity,'--pin-file',p.pinFile,'--backup-dir',p.backupDir];
    assert.throws(()=>createExplicitBackupFromArgs(paths),/explicit/i);
    assert.throws(()=>createExplicitBackupFromArgs(['--execute',...paths.slice(0,6),'--dataset',p.dataset]),/duplicate/);
    assert.equal(existsSync(p.backupDir),false);
    assert.equal((createExplicitBackupFromArgs(['--execute',...paths]) as {state:string}).state,'BACKUP_CREATED_VERIFIED_POINT_IN_TIME');
  }finally{rmSync(p.root,{recursive:true,force:true});}
});

test('pair-only backup is explicitly incomplete and verifies independently protected receipt',async()=>{
  const {createBankingV3PairBackup}=await import('../../src/investment/ingestion/bankingV3PairBackup');
  const {verifyBankingV3SavedBackup}=await import('../../src/investment/ingestion/bankingV3BackupVerification');
  const {createPairBackupFromArgs}=await import('../../src/investment/cli/create-banking-v3-pair-backup');
  const p=setup();try{
    const args=['--dataset',p.dataset,'--identity',p.identity,'--backup-dir',p.backupDir];
    assert.throws(()=>createPairBackupFromArgs(args),/explicit/i);
    assert.throws(()=>createPairBackupFromArgs(['--execute',...args.slice(0,4),'--dataset',p.dataset]),/duplicate/);
    assert.throws(()=>createBankingV3PairBackup({...p,backupDir:join(p.dataset,'backup')}),/disjoint/);
    assert.equal(existsSync(p.backupDir),false);
    const out=createPairBackupFromArgs(['--execute',...args]) as ReturnType<typeof createBankingV3PairBackup>;
    assert.equal(out.state,'PARTIAL_PAIR_BACKUP_CREATED_POINT_IN_TIME');assert.equal(out.pins,'NOT_BACKED_UP');assert.equal(out.completeRecovery,'NOT_ESTABLISHED');
    assert.equal(verifyBankingV3SavedBackup(out).state,'MATCHES_SUPPLIED_RECEIPT');
    assert.throws(()=>createBankingV3PairBackup(p));
    writeFileSync(join(out.backupIdentity,'eligible-roster.json'),'broken');
    assert.throws(()=>verifyBankingV3SavedBackup(out));
    assert.equal(readFileSync(p.pinFile,'utf8'),'synthetic pin');
  }finally{rmSync(p.root,{recursive:true,force:true});}
});
