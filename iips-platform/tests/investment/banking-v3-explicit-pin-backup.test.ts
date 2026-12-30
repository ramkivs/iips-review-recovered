/** Synthetic only: pin bytes and configuration do not model an installed consumer. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,linkSync,mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {writeDataset} from '../../src/investment/ingestion/writer';
import {identitySourceTexts} from './identityFixture';
import {verifyBankingV3ExplicitPinBackup,verifyBankingV3SavedExplicitPinBackup} from '../../src/investment/ingestion/bankingV3ExplicitPinBackup';
import {inspectExplicitPinBackup} from '../../src/investment/cli/inspect-banking-v3-pin-backup';
function setup() {
  const root=mkdtempSync(join(tmpdir(),'explicit-pin-lab-'));
  const dataset=join(root,'dataset'),identity=join(root,'identity'),backupDataset=join(root,'backup-dataset'),backupIdentity=join(root,'backup-identity');
  writeDataset({dir:dataset,content:{issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]},provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'test',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
  mkdirSync(identity);const texts=identitySourceTexts();
  writeFileSync(join(identity,'eligible-roster.json'),texts.roster);writeFileSync(join(identity,'listing-map.json'),texts.listingMap);writeFileSync(join(identity,'corporate-actions.json'),texts.corporateActions);
  cpSync(dataset,backupDataset,{recursive:true});cpSync(identity,backupIdentity,{recursive:true});
  const pinFile=join(root,'pin'),backupPinFile=join(root,'pin-backup');writeFileSync(pinFile,'synthetic secret; do not print');cpSync(pinFile,backupPinFile);
  return {root,dataset,identity,backupDataset,backupIdentity,pinFile,backupPinFile};
}
test('compares explicit synthetic pin file and protected receipt without exposing contents',()=>{
  const p=setup();try {
    const result=verifyBankingV3ExplicitPinBackup(p);
    assert.equal(result.activePin,'NOT_ESTABLISHED');assert.equal(result.consumerDiscovery,'NOT_PERFORMED');
    assert.ok(!JSON.stringify(result).includes('synthetic secret'));
    assert.equal(verifyBankingV3SavedExplicitPinBackup({...p,receipt:result.receipt}).state,'MATCHES_SUPPLIED_RECEIPT');
    writeFileSync(p.backupPinFile,'substituted');
    assert.throws(()=>verifyBankingV3SavedExplicitPinBackup({...p,receipt:result.receipt}),/does not match/);
    assert.throws(()=>verifyBankingV3ExplicitPinBackup(p),/differ/);
  }finally{rmSync(p.root,{recursive:true,force:true});}
});
test('refuses same, hard-linked, symlinked or nested explicit pin files',()=>{
  const p=setup();try {
    assert.throws(()=>verifyBankingV3ExplicitPinBackup({...p,backupPinFile:p.pinFile}),/distinct/);
    const hard=join(p.root,'hard');linkSync(p.pinFile,hard);
    assert.throws(()=>verifyBankingV3ExplicitPinBackup({...p,backupPinFile:hard}),/independent/);rmSync(hard);
    const sym=join(p.root,'sym');symlinkSync(p.pinFile,sym);
    assert.throws(()=>verifyBankingV3ExplicitPinBackup({...p,backupPinFile:sym}),/independent/);
    const nested=join(p.backupDataset,'nested');writeFileSync(nested,readFileSync(p.pinFile));
    assert.throws(()=>verifyBankingV3ExplicitPinBackup({...p,backupPinFile:nested}),/outside/);
  }finally{rmSync(p.root,{recursive:true,force:true});}
});
test('refuses altered governed backup or receipt before accepting the explicit pin',()=>{
  const p=setup();try {
    const {receipt}=verifyBankingV3ExplicitPinBackup(p);
    writeFileSync(join(p.backupIdentity,'eligible-roster.json'),'corrupt');
    assert.throws(()=>verifyBankingV3SavedExplicitPinBackup({...p,receipt}));
    assert.throws(()=>verifyBankingV3SavedExplicitPinBackup({...p,receipt:{...receipt,pinFileDigest:'invalid'}}),/Invalid/);
  }finally{rmSync(p.root,{recursive:true,force:true});}
});

test('refuses oversized or non-file configuration without changing it',()=>{
  const p=setup();try {
    writeFileSync(p.pinFile,Buffer.alloc(1024*1024+1));
    assert.throws(()=>verifyBankingV3ExplicitPinBackup(p),/exceeds 1 MiB/);
    assert.throws(()=>verifyBankingV3ExplicitPinBackup({...p,pinFile:p.root}),/regular files/);
  }finally{rmSync(p.root,{recursive:true,force:true});}
});

test('read-only CLI compares and rechecks an explicit synthetic configuration',()=>{
  const p=setup();try {
    const pair=['--dataset',p.dataset,'--identity',p.identity,'--backup-dataset',p.backupDataset,'--backup-identity',p.backupIdentity,'--pin-file',p.pinFile,'--backup-pin-file',p.backupPinFile];
    const compared=inspectExplicitPinBackup(['compare',...pair]) as ReturnType<typeof verifyBankingV3ExplicitPinBackup>;
    assert.equal(compared.state,'VERIFIED_EXPLICIT_FILE_ONLY');
    const receiptPath=join(p.root,'sensitive-receipt.json');writeFileSync(receiptPath,JSON.stringify(compared.receipt));
    const args=['saved','--backup-dataset',p.backupDataset,'--backup-identity',p.backupIdentity,'--backup-pin-file',p.backupPinFile,'--receipt',receiptPath];
    assert.equal((inspectExplicitPinBackup(args) as {state:string}).state,'MATCHES_SUPPLIED_RECEIPT');
    assert.throws(()=>inspectExplicitPinBackup(['compare',...pair.slice(0,-2),'--pin-file',p.pinFile]),/duplicate/);
    assert.throws(()=>inspectExplicitPinBackup(['compare',...pair,'--extra','x']),/Invalid/);
    writeFileSync(receiptPath,'not-json');assert.throws(()=>inspectExplicitPinBackup(args));
    writeFileSync(receiptPath,Buffer.alloc(65537));assert.throws(()=>inspectExplicitPinBackup(args),/64 KiB/);
    assert.equal(readFileSync(p.pinFile,'utf8'),'synthetic secret; do not print');
  }finally{rmSync(p.root,{recursive:true,force:true});}
});
