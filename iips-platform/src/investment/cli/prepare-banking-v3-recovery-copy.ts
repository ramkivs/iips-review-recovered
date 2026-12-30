#!/usr/bin/env tsx
/** Creates a separate recovery copy, never replaces any live component. */
import {lstatSync,readFileSync} from 'node:fs';
import {materializeBankingV3RecoveryCopy} from '../ingestion/bankingV3RecoveryCopy';
import type {ExplicitPinBackupReceipt} from '../ingestion/bankingV3ExplicitPinBackup';
const keys=['--dataset','--identity','--pin-file','--backup-dataset','--backup-identity','--backup-pin-file','--recovery-dir','--receipt'] as const;
export function prepareRecoveryFromArgs(argv:readonly string[]):object {
  if(argv.length!==1+keys.length*2 || argv[0]!=='--execute') throw new Error('Explicit --execute and eight named paths are required');
  const map=new Map<string,string>();
  for(let i=1;i<argv.length;i+=2){const k=argv[i],v=argv[i+1];if(!k||!v||v.startsWith('--')||!(keys as readonly string[]).includes(k)||map.has(k))throw new Error('Invalid or duplicate argument');map.set(k,v);}
  if(keys.some(k=>!map.has(k)))throw new Error('Missing path');
  const get=(k:string)=>map.get(k)!;const stat=lstatSync(get('--receipt'));
  if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||stat.size>65536)throw new Error('Receipt must be an independent regular file at most 64 KiB');
  const bytes=readFileSync(get('--receipt'));if(bytes.length>65536)throw new Error('Receipt exceeds 64 KiB');
  const receipt=JSON.parse(bytes.toString('utf8')) as ExplicitPinBackupReceipt;
  return materializeBankingV3RecoveryCopy({dataset:get('--dataset'),identity:get('--identity'),pinFile:get('--pin-file'),backupDataset:get('--backup-dataset'),backupIdentity:get('--backup-identity'),backupPinFile:get('--backup-pin-file'),recoveryDir:get('--recovery-dir'),receipt});
}
export function run(argv:readonly string[]):number {try{console.log(JSON.stringify(prepareRecoveryFromArgs(argv),null,2));return 0;}catch(error){console.error(error instanceof Error?error.message:'Recovery copy refused');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
