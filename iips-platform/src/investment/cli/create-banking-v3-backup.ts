#!/usr/bin/env tsx
/** Explicitly creates one new backup directory; does not publish, restore or stop consumers. */
import {createBankingV3ExplicitBackup} from '../ingestion/bankingV3ExplicitBackup';
const keys=['--dataset','--identity','--pin-file','--backup-dir'] as const;
export function createExplicitBackupFromArgs(argv:readonly string[]):object {
  if(argv.length!==9 || argv[0]!=='--execute') throw new Error('Explicit --execute and four named paths are required');
  const values=new Map<string,string>();
  for(let i=1;i<argv.length;i+=2) {
    const key=argv[i],value=argv[i+1];
    if(!key || !value || value.startsWith('--') || !(keys as readonly string[]).includes(key) || values.has(key)) throw new Error('Invalid or duplicate argument');
    values.set(key,value);
  }
  if(keys.some(k=>!values.has(k))) throw new Error('Missing path');
  return createBankingV3ExplicitBackup({dataset:values.get('--dataset')!,identity:values.get('--identity')!,pinFile:values.get('--pin-file')!,backupDir:values.get('--backup-dir')!});
}
export function run(argv:readonly string[]):number {
  try {console.log(JSON.stringify(createExplicitBackupFromArgs(argv),null,2));return 0;}
  catch(error){console.error(error instanceof Error?error.message:'Backup refused');return 1;}
}
if(require.main===module) process.exitCode=run(process.argv.slice(2));
