#!/usr/bin/env tsx
/** Verify captured PDF bytes without authorizing, installing or evaluating the draft. */
import {lstatSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {readDataset} from '../ingestion/writer';
import {prepareBankingV3Delta,type BankingV3Delta} from '../ingestion/bankingV3Delta';
import {inspectBankingV3SourceCustody} from '../ingestion/bankingV3SourceCustody';
export function inspectSourceCustodyFromArgs(argv:readonly string[]){
 const keys=['--dataset','--delta','--source-root','--as-of'];
 if(argv.length!==keys.length*2)throw new Error('Four named arguments are required');
 const m=new Map<string,string>();for(let i=0;i<argv.length;i+=2){const k=argv[i],v=argv[i+1];if(!k||!v||v.startsWith('--')||!keys.includes(k)||m.has(k))throw new Error('Invalid or repeated argument');m.set(k,v);}
 if(keys.some(k=>!m.has(k)))throw new Error('Required argument missing');
 const file=resolve(m.get('--delta')!),stat=lstatSync(file);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.size>5*1024*1024)throw new Error('Delta must be a regular file at most 5 MiB');
 const bytes=readFileSync(file);if(bytes.length>5*1024*1024)throw new Error('Delta exceeds 5 MiB');
 const delta=JSON.parse(bytes.toString('utf8')) as BankingV3Delta;
 prepareBankingV3Delta(readDataset(m.get('--dataset')!).content,delta);
 return inspectBankingV3SourceCustody(delta,m.get('--source-root')!,m.get('--as-of')!);
}
export function run(argv:readonly string[]):number{try{console.log(JSON.stringify(inspectSourceCustodyFromArgs(argv),null,2));return 0;}catch(e){console.error(e instanceof Error?e.message:'Source inspection failed');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
