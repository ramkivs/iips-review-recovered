#!/usr/bin/env tsx
/** Read-only physical PDF page locator check, never an authorization. */
import {lstatSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {readDataset} from '../investment/ingestion/writer';
import {prepareBankingV3Delta,type BankingV3Delta} from '../investment/ingestion/bankingV3Delta';
import {inspectBankingV3SourcePages} from './bankingV3SourcePages';
export async function inspectSourcePagesFromArgs(argv:readonly string[]){
 const keys=['--dataset','--delta','--source-root','--as-of'];
 if(argv.length!==keys.length*2)throw new Error('Four named arguments are required');
 const m=new Map<string,string>();for(let i=0;i<argv.length;i+=2){const k=argv[i],v=argv[i+1];if(!k||!v||v.startsWith('--')||!keys.includes(k)||m.has(k))throw new Error('Invalid or repeated argument');m.set(k,v);}
 if(keys.some(k=>!m.has(k)))throw new Error('Required argument missing');
 const file=resolve(m.get('--delta')!),stat=lstatSync(file);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||stat.size>5*1024*1024)throw new Error('Delta must be an independent regular file at most 5 MiB');
 const bytes=readFileSync(file);if(bytes.length>5*1024*1024)throw new Error('Delta exceeds 5 MiB');
 const delta=JSON.parse(bytes.toString('utf8')) as BankingV3Delta;prepareBankingV3Delta(readDataset(m.get('--dataset')!).content,delta);
 return inspectBankingV3SourcePages(delta,m.get('--source-root')!,m.get('--as-of')!);
}
export async function run(argv:readonly string[]):Promise<number>{try{console.log(JSON.stringify(await inspectSourcePagesFromArgs(argv),null,2));return 0;}catch(e){console.error(e instanceof Error?e.message:'Source page inspection failed');return 1;}}
if(require.main===module)run(process.argv.slice(2)).then(code=>{process.exitCode=code;});
