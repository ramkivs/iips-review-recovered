#!/usr/bin/env tsx
/** Explicit opt-in: copy only the three validated identity sources to a new review directory. */
import {exportBankingV3IdentityReview} from '../ingestion/bankingV3IdentityReviewExport';
export function exportIdentityReviewFromArgs(args:readonly string[]){
 const keys=['--data-root','--output'];if(args.length!==4)throw new Error('Exactly --data-root and --output are required');
 const m=new Map<string,string>();for(let i=0;i<args.length;i+=2){const k=args[i],v=args[i+1];if(!k||!v||v.startsWith('--')||!keys.includes(k)||m.has(k))throw new Error('Invalid or repeated argument');m.set(k,v);}
 if(keys.some(k=>!m.has(k)))throw new Error('Required argument missing');
 return exportBankingV3IdentityReview({dataRoot:m.get('--data-root')!,outputDir:m.get('--output')!});
}
export function run(args:readonly string[]):number{try{console.log(JSON.stringify(exportIdentityReviewFromArgs(args),null,2));return 0;}catch(e){console.error(e instanceof Error?e.message:'Identity review export failed');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
