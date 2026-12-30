import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cpSync,linkSync,mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {verifyBankingV3BackupPair,verifyBankingV3SavedBackup} from '../../src/investment/ingestion/bankingV3BackupVerification';
import {writeDataset} from '../../src/investment/ingestion/writer';
import {identitySourceTexts} from './identityFixture';
import type {DatasetContent} from '../../src/investment/fundamentals/types';

function setup() {
  const root=mkdtempSync(join(tmpdir(),'bank-pair-test-'));
  const dataset=join(root,'dataset'),identity=join(root,'identity'),backupDataset=join(root,'saved-dataset'),backupIdentity=join(root,'saved-identity');
  const content:DatasetContent={issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
  writeDataset({dir:dataset,content,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
  mkdirSync(identity);const t=identitySourceTexts();
  writeFileSync(join(identity,'eligible-roster.json'),t.roster);writeFileSync(join(identity,'listing-map.json'),t.listingMap);writeFileSync(join(identity,'corporate-actions.json'),t.corporateActions);
  mkdirSync(join(dataset,'aux'));writeFileSync(join(dataset,'aux','view.json'),'original auxiliary bytes');
  cpSync(dataset,backupDataset,{recursive:true});cpSync(identity,backupIdentity,{recursive:true});
  return {root,dataset,identity,backupDataset,backupIdentity};
}

test('validates synthetic pair including auxiliary bytes without changing either tree',()=>{
  const p=setup();try {
    const manifest=readFileSync(join(p.dataset,'manifest.json'));
    const out=verifyBankingV3BackupPair(p);
    assert.equal(out.state,'VERIFIED_READ_ONLY');assert.equal(out.writes,false);assert.equal(out.consumerPins,'NOT_INSPECTED');
    assert.ok(out.datasetFiles>0);assert.equal(out.identityFiles,3);
    assert.deepEqual(readFileSync(join(p.dataset,'manifest.json')),manifest);
    assert.deepEqual(readFileSync(join(p.backupDataset,'manifest.json')),manifest);
  } finally {rmSync(p.root,{recursive:true,force:true});}
});

test('refuses auxiliary mismatch, extra files and invalid governed content',()=>{
  const p=setup();try {
    const aux=join(p.backupDataset,'aux','view.json');writeFileSync(aux,'changed');
    assert.throws(()=>verifyBankingV3BackupPair(p),/bytes or directory structure differ/);
    writeFileSync(aux,'original auxiliary bytes');writeFileSync(join(p.backupIdentity,'extra'),'extra');
    assert.throws(()=>verifyBankingV3BackupPair(p),/bytes or directory structure differ/);
    rmSync(join(p.backupIdentity,'extra'));writeFileSync(join(p.backupDataset,'issuers.json'),'invalid');
    assert.throws(()=>verifyBankingV3BackupPair(p));
  } finally {rmSync(p.root,{recursive:true,force:true});}
});

test('refuses overlapping trees and symlinks rather than following them',()=>{
  const p=setup();try {
    assert.throws(()=>verifyBankingV3BackupPair({...p,backupIdentity:p.identity}),/disjoint/);
    // The link is only created in a temporary synthetic fixture, never in the runtime.
    try {
      symlinkSync(join(p.identity,'eligible-roster.json'),join(p.backupIdentity,'link'));
      assert.throws(()=>verifyBankingV3BackupPair(p),/symbolic links/);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EPERM') throw error; // Windows may restrict symlink creation.
    }
  } finally {rmSync(p.root,{recursive:true,force:true});}
});

test('refuses hard links that could change the source and backup together',()=>{
  const p=setup();try {
    rmSync(join(p.backupIdentity,'eligible-roster.json'));
    linkSync(join(p.identity,'eligible-roster.json'),join(p.backupIdentity,'eligible-roster.json'));
    assert.throws(()=>verifyBankingV3BackupPair(p),/hard-linked/);
  } finally {rmSync(p.root,{recursive:true,force:true});}
});

test('saved backup matches the original receipt after the live pair changes',()=>{
  const p=setup();try {
    const {receipt}=verifyBankingV3BackupPair(p);
    // Changes to the original no longer need to be compared against its old backup.
    writeFileSync(join(p.dataset,'aux','view.json'),'changed live view');
    writeFileSync(join(p.identity,'eligible-roster.json'),'changed live roster');
    const out=verifyBankingV3SavedBackup({...p,receipt});
    assert.deepEqual(out,{state:'MATCHES_SUPPLIED_RECEIPT',writes:false,receiptTrust:'NOT_ESTABLISHED',consumerPins:'NOT_INSPECTED'});
  } finally {rmSync(p.root,{recursive:true,force:true});}
});

test('saved backup receipt detects changed auxiliary files and a valid substituted roster',()=>{
  const p=setup();try {
    const {receipt}=verifyBankingV3BackupPair(p);
    const aux=join(p.backupDataset,'aux','view.json');writeFileSync(aux,'changed auxiliary');
    assert.throws(()=>verifyBankingV3SavedBackup({...p,receipt}),/does not match/);
    writeFileSync(aux,'original auxiliary bytes');
    const path=join(p.backupIdentity,'eligible-roster.json');
    const roster=JSON.parse(readFileSync(path,'utf8'));roster.rosterLabel='SYNTHETIC_FIXTURE substituted';writeFileSync(path,JSON.stringify(roster));
    assert.throws(()=>verifyBankingV3SavedBackup({...p,receipt}),/does not match/);
  } finally {rmSync(p.root,{recursive:true,force:true});}
});

test('saved backup verification rejects malformed receipts and overlapping paths',()=>{
  const p=setup();try {
    const {receipt}=verifyBankingV3BackupPair(p);
    assert.throws(()=>verifyBankingV3SavedBackup({...p,receipt:{...receipt,datasetTreeDigest:'not-a-digest'}}),/Invalid backup receipt/);
    assert.throws(()=>verifyBankingV3SavedBackup({...p,backupIdentity:p.backupDataset,receipt}),/disjoint/);
  } finally {rmSync(p.root,{recursive:true,force:true});}
});

test('saved receipt detects a substituted, valid dataset',()=>{
  const p=setup();try {
    const {receipt}=verifyBankingV3BackupPair(p);
    const other:DatasetContent={issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
    // A new valid manifest with different metadata has the same content version but different bytes.
    writeDataset({dir:p.backupDataset,content:other,provider:'different synthetic metadata',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'other',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
    assert.throws(()=>verifyBankingV3SavedBackup({...p,receipt}),/does not match/);
  } finally {rmSync(p.root,{recursive:true,force:true});}
});
