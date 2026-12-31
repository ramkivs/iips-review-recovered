#!/usr/bin/env tsx
/** Inspect additive preservation for excluded review identities; never writes. */
import {readDataset} from '../ingestion/writer';
import {inspectBankingV3IdentityMergeReview} from '../ingestion/bankingV3IdentityMergeReview';
export function inspectIdentityMergeReviewFromArgs(args:readonly string[]){
 const keys=['--dataset','--uploaded-identity','--review-source','--as-of'];
 if(args.length!==keys.length*2)throw new Error('Four named arguments are required');
 const m=new Map<string,string>();for(let i=0;i<args.length;i+=2){const k=args[i],v=args[i+1];if(!k||!v||v.startsWith('--')||!keys.includes(k)||m.has(k))throw new Error('Invalid or repeated argument');m.set(k,v);}
 if(keys.some(k=>!m.has(k)))throw new Error('Required argument missing');
 return inspectBankingV3IdentityMergeReview(readDataset(m.get('--dataset')!),m.get('--uploaded-identity')!,m.get('--review-source')!,m.get('--as-of')!);
}
export function run(args:readonly string[]):number{try{console.log(JSON.stringify(inspectIdentityMergeReviewFromArgs(args),null,2));return 0;}catch(e){console.error(e instanceof Error?e.message:'Identity merge review failed');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
