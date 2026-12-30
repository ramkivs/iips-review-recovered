#!/usr/bin/env tsx
/** Read-only exact-input scope and identity design aid. Outputs JSON, never creates a record. */
import {lstatSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {readDataset} from '../ingestion/writer';
import {inspectBankingV3DecisionProposal} from '../ingestion/bankingV3DecisionProposal';
export function inspectDecisionProposalFromArgs(argv:readonly string[]) {
 const flag='--allow-masked-sbi-npa';if(argv.filter(x=>x===flag).length>1)throw new Error('Repeated masked SBI option');
 const masked=argv.includes(flag),args=argv.filter(x=>x!==flag),keys=['--dataset','--delta','--as-of'];
 if(args.length!==keys.length*2)throw new Error('Dataset, delta and as-of are required');
 const m=new Map<string,string>();for(let i=0;i<args.length;i+=2){const k=args[i],v=args[i+1];if(!k||!v||v.startsWith('--')||!keys.includes(k)||m.has(k))throw new Error('Invalid or repeated argument');m.set(k,v);}
 if(keys.some(k=>!m.has(k)))throw new Error('Required argument missing');
 const path=resolve(m.get('--delta')!),stat=lstatSync(path);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||stat.size>5*1024*1024)throw new Error('Delta must be an independent regular file at most 5 MiB');
 const bytes=readFileSync(path);if(bytes.length>5*1024*1024)throw new Error('Delta exceeds 5 MiB');
 return inspectBankingV3DecisionProposal(readDataset(m.get('--dataset')!),path,bytes,m.get('--as-of')!,masked);
}
export function run(argv:readonly string[]):number{try{console.log(JSON.stringify(inspectDecisionProposalFromArgs(argv),null,2));return 0;}catch(e){console.error(e instanceof Error?e.message:'Decision proposal inspection failed');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
