#!/usr/bin/env tsx
/** Creates only an explicitly named dataset/identity pair backup, never a complete recovery. */
import {createBankingV3PairBackup} from '../ingestion/bankingV3PairBackup';
const keys=['--dataset','--identity','--backup-dir'] as const;
export function createPairBackupFromArgs(argv:readonly string[]):object{
 if(argv.length!==7||argv[0]!=='--execute')throw new Error('Explicit --execute and three named paths are required');
 const values=new Map<string,string>();
 for(let i=1;i<argv.length;i+=2){const k=argv[i],v=argv[i+1];if(!k||!v||v.startsWith('--')||!(keys as readonly string[]).includes(k)||values.has(k))throw new Error('Invalid or duplicate argument');values.set(k,v);}
 if(keys.some(k=>!values.has(k)))throw new Error('Missing path');
 return createBankingV3PairBackup({dataset:values.get('--dataset')!,identity:values.get('--identity')!,backupDir:values.get('--backup-dir')!});
}
export function run(argv:readonly string[]):number{try{console.log(JSON.stringify(createPairBackupFromArgs(argv),null,2));return 0;}catch(error){console.error(error instanceof Error?error.message:'Partial pair backup refused');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
