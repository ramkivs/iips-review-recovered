#!/usr/bin/env tsx
/**
 * Explicit-file, read-only backup inspection. Does not discover pins, write a receipt, restore,
 * stop consumers or enable publication. The JSON receipt may reveal a configuration digest;
 * keep it in independently protected custody and do not publish it.
 */
import {lstatSync,readFileSync} from 'node:fs';
import {verifyBankingV3ExplicitPinBackup,verifyBankingV3SavedExplicitPinBackup,type ExplicitPinBackupReceipt} from '../ingestion/bankingV3ExplicitPinBackup';
const PAIR=['--dataset','--identity','--backup-dataset','--backup-identity','--pin-file','--backup-pin-file'] as const;
const SAVED=['--backup-dataset','--backup-identity','--backup-pin-file','--receipt'] as const;
export function inspectExplicitPinBackup(argv:readonly string[]):object {
  const mode=argv[0];const keys=mode==='compare'?PAIR:mode==='saved'?SAVED:null;
  if(!keys || argv.length!==1+keys.length*2) throw new Error('Invalid mode or arguments');
  const values=new Map<string,string>();
  for(let i=1;i<argv.length;i+=2){
    const key=argv[i],value=argv[i+1];
    if(!key || !value || value.startsWith('--') || !(keys as readonly string[]).includes(key) || values.has(key)) throw new Error('Invalid or duplicate argument');
    values.set(key,value);
  }
  if(keys.some(key=>!values.has(key))) throw new Error('Required argument missing');
  const get=(key:string)=>values.get(key)!;
  if(mode==='compare') return verifyBankingV3ExplicitPinBackup({dataset:get('--dataset'),identity:get('--identity'),backupDataset:get('--backup-dataset'),backupIdentity:get('--backup-identity'),pinFile:get('--pin-file'),backupPinFile:get('--backup-pin-file')});
  // Receipts are bounded so a wrong path cannot load an arbitrary large local file.
  const receiptStat=lstatSync(get('--receipt'));
  if(!receiptStat.isFile() || receiptStat.isSymbolicLink() || receiptStat.nlink!==1 || receiptStat.size>65536) throw new Error('Receipt must be an independent regular file at most 64 KiB');
  const receiptBytes=readFileSync(get('--receipt'));
  if(receiptBytes.length>65536) throw new Error('Receipt exceeds 64 KiB');
  return verifyBankingV3SavedExplicitPinBackup({backupDataset:get('--backup-dataset'),backupIdentity:get('--backup-identity'),backupPinFile:get('--backup-pin-file'),receipt:JSON.parse(receiptBytes.toString('utf8')) as ExplicitPinBackupReceipt});
}
export function run(argv:readonly string[]):number {
  try {console.log(JSON.stringify(inspectExplicitPinBackup(argv),null,2));return 0;}
  catch {console.error('Explicit backup verification refused. Check supplied paths, file integrity and arguments. No files were written.');return 1;}
}
if(require.main===module) process.exitCode=run(process.argv.slice(2));
