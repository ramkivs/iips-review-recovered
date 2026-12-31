/**
 * Synthetic laboratory only. This is not a production coordinator or Windows runbook.
 * All paths below live in an isolated temporary directory. The simulated pin is not a
 * claim about any installed consumer. No authorization or Q2 execution gate is bypassed.
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {writeDataset,readDataset} from '../../src/investment/ingestion/writer';
import {verifyBankingV3BackupPair} from '../../src/investment/ingestion/bankingV3BackupVerification';
import {verifyBankingV3ExplicitPinBackup,verifyBankingV3SavedExplicitPinBackup,type ExplicitPinBackupReceipt} from '../../src/investment/ingestion/bankingV3ExplicitPinBackup';
import {planPublication,publishIdentitySources} from '../../src/investment/identity/provision';
import {loadIdentitySourcesFromDir} from '../../src/investment/identity/sources';
import type {DatasetContent} from '../../src/investment/fundamentals/types';
import {identitySourceTexts} from './identityFixture';
import {issuer} from './w10Fixtures';

const now='2026-10-20T00:00:00Z';
const content=(withIssuer:boolean):DatasetContent=>({issuers:withIssuer?[issuer({issuerId:'TEST:ISSUER:ONE',legalName:'Synthetic',sector:'Banking'})]:[],
  securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]});
const writeSynthetic=(dir:string,withIssuer:boolean)=>writeDataset({dir,content:content(withIssuer),provider:'synthetic',licence:'synthetic',now,importRunId:'test',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
const digest=(s:string)=>createHash('sha256').update(s).digest('hex');

function setup() {
  const root=mkdtempSync(join(tmpdir(),'bank-coordination-lab-'));
  const dataset=join(root,'runtime','investment','dataset'),identity=join(root,'runtime','investment','identity');
  const backupDataset=join(root,'backup','dataset'),backupIdentity=join(root,'backup','identity');
  const pin=join(root,'runtime','synthetic-pin.txt'),backupPin=join(root,'backup','synthetic-pin.txt');
  writeSynthetic(dataset,false);mkdirSync(identity,{recursive:true});
  const original=identitySourceTexts();
  writeFileSync(join(identity,'eligible-roster.json'),original.roster);writeFileSync(join(identity,'listing-map.json'),original.listingMap);writeFileSync(join(identity,'corporate-actions.json'),original.corporateActions);
  writeFileSync(pin,'synthetic-old-pin');
  mkdirSync(join(root,'backup'));cpSync(dataset,backupDataset,{recursive:true});cpSync(identity,backupIdentity,{recursive:true});cpSync(pin,backupPin);
  return {root,dataset,identity,backupDataset,backupIdentity,pin,backupPin,original};
}

function updateIdentity(p:ReturnType<typeof setup>) {
  const candidate={...p.original,roster:JSON.stringify({...JSON.parse(p.original.roster),rosterLabel:'SYNTHETIC_FIXTURE rehearsal updated'})};
  const candidateSha256={roster:digest(candidate.roster),listingMap:digest(candidate.listingMap),corporateActions:digest(candidate.corporateActions)};
  const candidateBytes={roster:Buffer.byteLength(candidate.roster),listingMap:Buffer.byteLength(candidate.listingMap),corporateActions:Buffer.byteLength(candidate.corporateActions)};
  const plan=planPublication({targetDir:p.identity,candidate,candidateSha256,candidateBytes});
  const outcome=publishIdentitySources({targetDir:p.identity,candidate,candidateSha256,plan});
  assert.equal(outcome.published,true,JSON.stringify(outcome.refusals));
}

/** Only test scaffolding: destructive copy is safe here solely because paths are disposable. */
function restoreLab(p:ReturnType<typeof setup>,receipt:ExplicitPinBackupReceipt) {
  verifyBankingV3SavedExplicitPinBackup({...p,backupPinFile:p.backupPin,receipt});
  rmSync(p.dataset,{recursive:true});rmSync(p.identity,{recursive:true});
  cpSync(p.backupDataset,p.dataset,{recursive:true});cpSync(p.backupIdentity,p.identity,{recursive:true});cpSync(p.backupPin,p.pin);
}

for (const failAfter of ['identity','dataset','pin'] as const) {
  test(`synthetic stopped-consumer rehearsal restores both trees and a mock pin after ${failAfter}`,()=>{
    const p=setup();try {
      const initial=verifyBankingV3BackupPair(p);
      const {receipt}=verifyBankingV3ExplicitPinBackup({...p,pinFile:p.pin,backupPinFile:p.backupPin});
      const oldPin=readFileSync(p.pin,'utf8');
      updateIdentity(p);
      if (failAfter !== 'identity') writeSynthetic(p.dataset,true);
      if (failAfter === 'pin') writeFileSync(p.pin,'synthetic-new-pin');
      // Deliberately model a failure and operator-controlled rollback, not a live service.
      restoreLab(p,receipt);
      const restored=verifyBankingV3BackupPair(p);
      assert.equal(restored.datasetVersion,initial.datasetVersion);
      assert.deepEqual(restored.identityVersions,initial.identityVersions);
      assert.equal(readFileSync(p.pin,'utf8'),oldPin);
    } finally {rmSync(p.root,{recursive:true,force:true});}
  });
}

test('rehearsal refuses a corrupt dataset backup before it touches changed live test files',()=>{
  const p=setup();try {
    const {receipt}=verifyBankingV3ExplicitPinBackup({...p,pinFile:p.pin,backupPinFile:p.backupPin});updateIdentity(p);writeSynthetic(p.dataset,true);
    const changedVersion=readDataset(p.dataset).manifest.datasetVersion;
    const changedRoster=readFileSync(join(p.identity,'eligible-roster.json'),'utf8');
    writeFileSync(join(p.backupDataset,'issuers.json'),'corrupt');
    assert.throws(()=>restoreLab(p,receipt));
    assert.equal(readDataset(p.dataset).manifest.datasetVersion,changedVersion);
    assert.equal(readFileSync(join(p.identity,'eligible-roster.json'),'utf8'),changedRoster);
  } finally {rmSync(p.root,{recursive:true,force:true});}
});

test('rehearsal refuses an invalid identity backup before touching changed test files',()=>{
  const p=setup();try {
    const {receipt}=verifyBankingV3ExplicitPinBackup({...p,pinFile:p.pin,backupPinFile:p.backupPin});updateIdentity(p);writeSynthetic(p.dataset,true);
    const changedVersion=readDataset(p.dataset).manifest.datasetVersion;
    const changedRoster=readFileSync(join(p.identity,'eligible-roster.json'),'utf8');
    writeFileSync(join(p.backupIdentity,'eligible-roster.json'),'invalid');
    assert.throws(()=>restoreLab(p,receipt),/Identity source verification failed/);
    assert.equal(readDataset(p.dataset).manifest.datasetVersion,changedVersion);
    assert.equal(readFileSync(join(p.identity,'eligible-roster.json'),'utf8'),changedRoster);
  } finally {rmSync(p.root,{recursive:true,force:true});}
});

test('governed identity validation alone does not detect a valid but substituted backup',()=>{
  const p=setup();try {
    const {receipt}=verifyBankingV3ExplicitPinBackup({...p,pinFile:p.pin,backupPinFile:p.backupPin});
    updateIdentity(p);
    const path=join(p.backupIdentity,'eligible-roster.json');
    const altered={...JSON.parse(readFileSync(path,'utf8')),rosterLabel:'SYNTHETIC_FIXTURE substituted'};
    writeFileSync(path,JSON.stringify(altered));
    assert.equal(loadIdentitySourcesFromDir(p.backupIdentity).available,true);
    assert.throws(()=>verifyBankingV3SavedExplicitPinBackup({...p,backupPinFile:p.backupPin,receipt}),/does not match supplied receipt/);
    // Matching an untrusted receipt cannot establish receipt custody or origin.
  } finally {rmSync(p.root,{recursive:true,force:true});}
});


test('rehearsal refuses a substituted mock pin backup before touching changed test files',()=>{
  const p=setup();try {
    const {receipt}=verifyBankingV3ExplicitPinBackup({...p,pinFile:p.pin,backupPinFile:p.backupPin});
    updateIdentity(p);writeSynthetic(p.dataset,true);writeFileSync(p.pin,'synthetic-new-pin');
    const changedVersion=readDataset(p.dataset).manifest.datasetVersion;
    const changedRoster=readFileSync(join(p.identity,'eligible-roster.json'),'utf8');
    writeFileSync(p.backupPin,'substituted-pin');
    assert.throws(()=>restoreLab(p,receipt),/does not match supplied receipt/);
    assert.equal(readDataset(p.dataset).manifest.datasetVersion,changedVersion);
    assert.equal(readFileSync(join(p.identity,'eligible-roster.json'),'utf8'),changedRoster);
    assert.equal(readFileSync(p.pin,'utf8'),'synthetic-new-pin');
  } finally {rmSync(p.root,{recursive:true,force:true});}
});

test('backup creator supplies verified synthetic material for a stopped-consumer recovery rehearsal',async()=>{
  const p=setup();try {
    const {createBankingV3ExplicitBackup}=await import('../../src/investment/ingestion/bankingV3ExplicitBackup');
    const backup=createBankingV3ExplicitBackup({dataset:p.dataset,identity:p.identity,pinFile:p.pin,backupDir:join(p.root,'created-backup')});
    const recovered={...p,backupDataset:backup.backupDataset,backupIdentity:backup.backupIdentity,backupPin:backup.backupPinFile};
    const before=verifyBankingV3BackupPair(recovered);
    updateIdentity(p);writeSynthetic(p.dataset,true);writeFileSync(p.pin,'synthetic-new-pin');
    restoreLab(recovered,backup.receipt);
    assert.equal(verifyBankingV3BackupPair(recovered).datasetVersion,before.datasetVersion);
    assert.equal(readFileSync(p.pin,'utf8'),'synthetic-old-pin');
  }finally{rmSync(p.root,{recursive:true,force:true});}
});

test('receipt-verified recovery copy can be rehearsed without touching changed live files during preparation',async()=>{
  const p=setup();try {
    const {materializeBankingV3RecoveryCopy}=await import('../../src/investment/ingestion/bankingV3RecoveryCopy');
    const {receipt}=verifyBankingV3ExplicitPinBackup({...p,pinFile:p.pin,backupPinFile:p.backupPin});
    updateIdentity(p);writeSynthetic(p.dataset,true);writeFileSync(p.pin,'synthetic-new-pin');
    const changed=readDataset(p.dataset).manifest.datasetVersion;
    const copy=materializeBankingV3RecoveryCopy({...p,pinFile:p.pin,backupPinFile:p.backupPin,recoveryDir:join(p.root,'recovery-copy'),receipt});
    assert.equal(readDataset(p.dataset).manifest.datasetVersion,changed);assert.equal(readFileSync(p.pin,'utf8'),'synthetic-new-pin');
    // This destructive swap remains isolated test scaffolding, not a provided restore command.
    restoreLab({...p,backupDataset:copy.dataset,backupIdentity:copy.identity,backupPin:copy.pinFile},receipt);
    assert.equal(readFileSync(p.pin,'utf8'),'synthetic-old-pin');
  }finally{rmSync(p.root,{recursive:true,force:true});}
});

test('explicit singleton pin candidate is prepared outside live trees, never installed, and is not active-pin proof',async()=>{
  const {prepareSinglePinCandidateFromArgs}=await import('../../src/investment/cli/prepare-banking-v3-single-pin-candidate');
  const {datasetContentDigest}=await import('../../src/investment/execution');
  const p=setup();try {
    const candidateDir=join(p.root,'candidate','investment','dataset');writeSynthetic(candidateDir,true);
    const oldDigest=datasetContentDigest(readDataset(p.dataset).content);
    const original=JSON.stringify({expectedDatasetDigest:oldDigest});writeFileSync(p.pin,original);
    const args=['--dataset',p.dataset,'--candidate-dataset',candidateDir,'--pin-file',p.pin];
    const preview=prepareSinglePinCandidateFromArgs(args) as {state:string;newExecutionDigest:string};
    assert.equal(preview.state,'SINGLE_KEY_PIN_CANDIDATE_NOT_APPLIED');
    const output=join(p.root,'banking-v3-proposed-pin.json');
    prepareSinglePinCandidateFromArgs([...args,'--output',output]);
    assert.equal(JSON.parse(readFileSync(output,'utf8')).expectedDatasetDigest,preview.newExecutionDigest);
    assert.equal(readFileSync(p.pin,'utf8'),original);
    assert.throws(()=>prepareSinglePinCandidateFromArgs([...args,'--output',output]));
    assert.throws(()=>prepareSinglePinCandidateFromArgs([...args,'--output',join(p.root,'runtime','investment','banking-v3-proposed-pin.json')]),/outside/);
    writeFileSync(p.pin,JSON.stringify({expectedDatasetDigest:oldDigest,another:'unknown'}));
    assert.throws(()=>prepareSinglePinCandidateFromArgs(args),/singleton/);
    writeFileSync(p.pin,`{"expectedDatasetDigest":"${oldDigest}","expectedDatasetDigest":"${oldDigest}"}`);
    assert.throws(()=>prepareSinglePinCandidateFromArgs(args),/singleton/);
    writeFileSync(p.pin,JSON.stringify({expectedDatasetDigest:'sha256:'+'0'.repeat(64)}));
    assert.throws(()=>prepareSinglePinCandidateFromArgs(args),/does not match/);
  }finally{rmSync(p.root,{recursive:true,force:true});}
});

for(const failure of ['identity','dataset','pin'] as const) {
 test(`computed execution pin and verified backup restore in stopped synthetic rehearsal after ${failure}`,async()=>{
  const {prepareBankingV3SingleKeyPinCandidate}=await import('../../src/investment/ingestion/bankingV3SingleKeyPinCandidate');
  const {datasetContentDigest}=await import('../../src/investment/execution');
  const {createBankingV3ExplicitBackup}=await import('../../src/investment/ingestion/bankingV3ExplicitBackup');
  const p=setup();try {
   const oldContent=readDataset(p.dataset).content;
   writeFileSync(p.pin,JSON.stringify({expectedDatasetDigest:datasetContentDigest(oldContent)}));
   const backup=createBankingV3ExplicitBackup({dataset:p.dataset,identity:p.identity,pinFile:p.pin,backupDir:join(p.root,'computed-pin-backup')});
   const backedUpPin=readFileSync(p.pin);
   const candidateDir=join(p.root,'disposable-candidate','dataset');writeSynthetic(candidateDir,true);
   const candidate=readDataset(candidateDir).content;
   const proposal=prepareBankingV3SingleKeyPinCandidate(oldContent,candidate,backedUpPin);
   assert.notEqual(proposal.oldExecutionDigest,proposal.newExecutionDigest);
   updateIdentity(p);
   if(failure!=='identity')writeSynthetic(p.dataset,true);
   if(failure==='pin') {
    // Disposable test files only. This deliberately does not provide a live pin updater.
    writeFileSync(p.pin,proposal.candidateBytes);
    assert.equal(JSON.parse(readFileSync(p.pin,'utf8')).expectedDatasetDigest,datasetContentDigest(readDataset(p.dataset).content));
   }
   restoreLab({...p,backupDataset:backup.backupDataset,backupIdentity:backup.backupIdentity,backupPin:backup.backupPinFile},backup.receipt);
   assert.equal(datasetContentDigest(readDataset(p.dataset).content),proposal.oldExecutionDigest);
   assert.deepEqual(readFileSync(p.pin),backedUpPin);
   assert.equal(JSON.parse(readFileSync(p.pin,'utf8')).expectedDatasetDigest,datasetContentDigest(readDataset(p.dataset).content));
   assert.equal(readFileSync(join(p.identity,'eligible-roster.json'),'utf8'),p.original.roster);
  }finally{rmSync(p.root,{recursive:true,force:true});}
 });
}

for(const failAfter of ['identity','dataset'] as const){
 test(`pair-only stopped synthetic rehearsal restores dataset and identity after ${failAfter} without claiming pin recovery`,async()=>{
  const {createBankingV3PairBackup}=await import('../../src/investment/ingestion/bankingV3PairBackup');
  const {verifyBankingV3SavedBackup}=await import('../../src/investment/ingestion/bankingV3BackupVerification');
  const p=setup();try{
   const created=createBankingV3PairBackup({dataset:p.dataset,identity:p.identity,backupDir:join(p.root,'partial-pair')});
   const oldVersion=readDataset(p.dataset).manifest.datasetVersion;
   updateIdentity(p);if(failAfter==='dataset')writeSynthetic(p.dataset,true);
   verifyBankingV3SavedBackup(created);
   // Disposable test directories only. This is not a live restore operation.
   rmSync(p.dataset,{recursive:true});rmSync(p.identity,{recursive:true});
   cpSync(created.backupDataset,p.dataset,{recursive:true});cpSync(created.backupIdentity,p.identity,{recursive:true});
   assert.equal(readDataset(p.dataset).manifest.datasetVersion,oldVersion);
   assert.equal(readFileSync(join(p.identity,'eligible-roster.json'),'utf8'),p.original.roster);
   assert.equal(created.pins,'NOT_BACKED_UP');assert.equal(created.completeRecovery,'NOT_ESTABLISHED');
  }finally{rmSync(p.root,{recursive:true,force:true});}
 });
}
