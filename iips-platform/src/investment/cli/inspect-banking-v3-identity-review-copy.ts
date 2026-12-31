#!/usr/bin/env tsx
/** Verify an explicitly supplied review copy and its receipt; nothing is installed. */
import {inspectBankingV3IdentityReviewCopy} from '../ingestion/bankingV3IdentityReviewExport';
export function inspectIdentityReviewCopyFromArgs(args:readonly string[]){
 if(args.length!==2||args[0]!=='--review-dir'||!args[1]||args[1].startsWith('--'))throw new Error('Exactly --review-dir is required');
 return inspectBankingV3IdentityReviewCopy(args[1]);
}
export function run(args:readonly string[]):number{try{console.log(JSON.stringify(inspectIdentityReviewCopyFromArgs(args),null,2));return 0;}catch(e){console.error(e instanceof Error?e.message:'Identity review inspection failed');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
