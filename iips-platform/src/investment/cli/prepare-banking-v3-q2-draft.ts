#!/usr/bin/env tsx
/** Derive base digest and prepare an explicitly unauthorized four-bank delta artifact. */
import {closeSync,lstatSync,openSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {basename,dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {readDataset} from '../ingestion/writer';
import {prepareBankingV3Q2Draft,inspectBankingV3Q2PartialDraft} from '../ingestion/bankingV3Q2DraftPreparation';
const inside=(dir:string,path:string)=>{const r=relative(dir,path);return r===''||(!isAbsolute(r)&&r!=='..'&&!r.startsWith(`..${sep}`));};
export function prepareQ2DraftFromArgs(argv:readonly string[]):object {
 const flagNames=['--allow-masked-sbi-npa','--allow-incomplete'] as const;
 if(flagNames.some(flag=>argv.filter(arg=>arg===flag).length>1))throw new Error('Repeated draft flag');
 const allowMasked=argv.includes('--allow-masked-sbi-npa'),allowIncomplete=argv.includes('--allow-incomplete');
 if(allowMasked&&allowIncomplete)throw new Error('Incomplete preview and masked SBI opt-in are mutually exclusive');
 const args=argv.filter(arg=>!(flagNames as readonly string[]).includes(arg));
 if(args.length!==4&&args.length!==6)throw new Error('Supply --dataset, --review and optional --output and --allow-masked-sbi-npa');
 const map=new Map<string,string>();for(let i=0;i<args.length;i+=2){const k=args[i],v=args[i+1];if(!k||!v||v.startsWith('--')||!['--dataset','--review','--output'].includes(k)||map.has(k))throw new Error('Invalid or duplicate argument');map.set(k,v);}
 if(!map.has('--dataset')||!map.has('--review'))throw new Error('Dataset and review paths are required');
 const path=resolve(map.get('--review')!),stat=lstatSync(path);if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||stat.size>5*1024*1024)throw new Error('Review must be an independent regular file at most 5 MiB');
 const bytes=readFileSync(path);if(bytes.length>5*1024*1024)throw new Error('Review exceeds 5 MiB');
 const base=readDataset(map.get('--dataset')!),review=JSON.parse(bytes.toString('utf8'));
 const result=allowIncomplete?inspectBankingV3Q2PartialDraft(base,review):prepareBankingV3Q2Draft(base,review,{allowMaskedSbiNpa:allowMasked});
 if(!map.has('--output'))return result;
 if(allowIncomplete)throw new Error('Incomplete preview cannot write a delta artifact');
 const wanted=resolve(map.get('--output')!);if(basename(wanted)!=='banking-v3-q2fy27-delta.json')throw new Error('Unexpected delta output filename');
 const output=join(realpathSync(dirname(wanted)),basename(wanted));
 if(inside(realpathSync(base.dir),output))throw new Error('Delta output must be outside the dataset directory');
 const fd=openSync(output,'wx',0o600);try{writeFileSync(fd,`${JSON.stringify(result.delta,null,2)}\n`,'utf8');}finally{closeSync(fd);}
 return {...result,deltaOutput:output,artifact:'NEW_UNAUTHORIZED_DELTA' as const};
}
export function run(argv:readonly string[]):number{try{console.log(JSON.stringify(prepareQ2DraftFromArgs(argv),null,2));return 0;}catch(error){console.error(error instanceof Error?error.message:'Q2 draft preparation refused');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
