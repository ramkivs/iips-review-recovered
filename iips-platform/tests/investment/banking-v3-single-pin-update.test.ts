import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {writeDataset,readDataset} from '../../src/investment/ingestion/writer';
import {datasetContentDigest} from '../../src/investment/execution';
import {createBankingV3ExplicitBackup} from '../../src/investment/ingestion/bankingV3ExplicitBackup';
import {updateBankingV3SingleKeyPin} from '../../src/investment/ingestion/bankingV3SingleKeyPinUpdate';
import type {DatasetContent} from '../../src/investment/fundamentals/types';
import {identitySourceTexts} from './identityFixture';import {issuer} from './w10Fixtures';
function content(changed:boolean):DatasetContent{return {issuers:changed?[issuer({issuerId:'TEST:PIN',sector:'Banking'})]:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};}
function write(dir:string,changed:boolean){writeDataset({dir,content:content(changed),provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'test',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});}
function setup(){
 const root=mkdtempSync(join(tmpdir(),'bank-pin-update-')),dataset=join(root,'dataset'),identity=join(root,'identity'),pinFile=join(root,'pin.json');
 write(dataset,false);mkdirSync(identity);const source=identitySourceTexts();
 writeFileSync(join(identity,'eligible-roster.json'),source.roster);writeFileSync(join(identity,'listing-map.json'),source.listingMap);writeFileSync(join(identity,'corporate-actions.json'),source.corporateActions);
 writeFileSync(pinFile,JSON.stringify({expectedDatasetDigest:datasetContentDigest(readDataset(dataset).content)}));
 const backup=createBankingV3ExplicitBackup({dataset,identity,pinFile,backupDir:join(root,'backup')});
 write(dataset,true);
 return {root,dataset,identity,pinFile,backupDataset:backup.backupDataset,backupIdentity:backup.backupIdentity,backupPinFile:backup.backupPinFile,receipt:backup.receipt};
}
test('updates the explicit singleton pin to the verified persisted dataset and retains backup',()=>{
 const f=setup();try{
  const old=readFileSync(f.backupPinFile,'utf8');const result=updateBankingV3SingleKeyPin(f);
  assert.equal(result.state,'EXPLICIT_SINGLE_KEY_PIN_UPDATED');
  assert.equal(JSON.parse(readFileSync(f.pinFile,'utf8')).expectedDatasetDigest,datasetContentDigest(readDataset(f.dataset).content));
  assert.equal(readFileSync(f.backupPinFile,'utf8'),old);assert.equal(result.activePin,'NOT_ESTABLISHED');
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
test('refuses changed pin or substituted backup without replacing pin',()=>{
 const f=setup();try{
  writeFileSync(f.pinFile,'changed');assert.throws(()=>updateBankingV3SingleKeyPin(f),/changed since backup/);assert.equal(readFileSync(f.pinFile,'utf8'),'changed');
  writeFileSync(f.pinFile,readFileSync(f.backupPinFile));writeFileSync(f.backupPinFile,'corrupt');
  assert.throws(()=>updateBankingV3SingleKeyPin(f),/does not match supplied receipt/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
test('rejects unknown pin shape without replacement',()=>{
 const f=setup();try{
  const same=readFileSync(f.backupPinFile);writeFileSync(f.pinFile,same);
  // Restoring the old dataset is not needed to exercise malformed configuration: a new
  // backup with malformed pin must still be refused by singleton parsing.
  writeFileSync(f.pinFile,JSON.stringify({expectedDatasetDigest:JSON.parse(same.toString()).expectedDatasetDigest,extra:true}));
  const b=createBankingV3ExplicitBackup({dataset:f.backupDataset,identity:f.backupIdentity,pinFile:f.pinFile,backupDir:join(f.root,'second-backup')});
  assert.throws(()=>updateBankingV3SingleKeyPin({...f,backupDataset:b.backupDataset,backupIdentity:b.backupIdentity,backupPinFile:b.backupPinFile,receipt:b.receipt}),/singleton/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});

test('refuses an unchanged dataset without replacing the pin',()=>{
 const f=setup();try{
  write(f.dataset,false);const before=readFileSync(f.pinFile);
  assert.throws(()=>updateBankingV3SingleKeyPin(f),/does not change/);
  assert.ok(readFileSync(f.pinFile).equals(before));
 }finally{rmSync(f.root,{recursive:true,force:true});}
});

test('the updated synthetic pin can be recovered with the verified original pair',()=>{
 const f=setup();try{
  const old=readFileSync(f.backupPinFile),oldVersion=readDataset(f.backupDataset).manifest.datasetVersion;
  updateBankingV3SingleKeyPin(f);
  // Disposable fixture paths only: this is not an operational restore implementation.
  rmSync(f.dataset,{recursive:true});rmSync(f.identity,{recursive:true});
  cpSync(f.backupDataset,f.dataset,{recursive:true});cpSync(f.backupIdentity,f.identity,{recursive:true});cpSync(f.backupPinFile,f.pinFile);
  assert.equal(readDataset(f.dataset).manifest.datasetVersion,oldVersion);
  assert.ok(readFileSync(f.pinFile).equals(old));
  assert.equal(JSON.parse(readFileSync(f.pinFile,'utf8')).expectedDatasetDigest,datasetContentDigest(readDataset(f.dataset).content));
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
