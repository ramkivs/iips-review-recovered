#!/usr/bin/env tsx
/** Read-only combined preview; no output files, decisions, or live data changes. */
import {lstatSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {readDataset} from '../ingestion/writer';
import {readIdentitySourceSet} from '../identity/provision';
import {prepareBankingV3CombinedCandidate} from '../ingestion/bankingV3CombinedCandidate';
const keys=['--dataset','--identity-source','--review','--as-of','--reason-hdfc','--reason-icici','--reason-sbi','--reason-au'] as const;
export function inspectCombinedCandidateFromArgs(argv:readonly string[]):object {
 const flags=['--allow-incomplete','--allow-masked-sbi-npa'] as const;
 if(flags.some(flag=>argv.filter(arg=>arg===flag).length>1))throw new Error('Repeated preview flag');
 const allowIncomplete=argv.includes('--allow-incomplete'),allowMaskedSbiNpa=argv.includes('--allow-masked-sbi-npa');
 if(allowIncomplete&&allowMaskedSbiNpa)throw new Error('Incomplete preview and masked SBI opt-in are mutually exclusive');
 const args=argv.filter(arg=>!(flags as readonly string[]).includes(arg));
 if(args.length!==keys.length*2)throw new Error('Eight named arguments and an optional preview flag are required');
 const map=new Map<string,string>();for(let i=0;i<args.length;i+=2){const k=args[i],v=args[i+1];if(!k||!v||v.startsWith('--')||!(keys as readonly string[]).includes(k)||map.has(k))throw new Error('Invalid or duplicate argument');map.set(k,v);}
 if(keys.some(k=>!map.has(k)))throw new Error('Required argument missing');const get=(k:string)=>map.get(k)!;
 const path=resolve(get('--review')),stat=lstatSync(path);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||stat.size>5*1024*1024)throw new Error('Review must be an independent regular file at most 5 MiB');
 const bytes=readFileSync(path);if(bytes.length>5*1024*1024)throw new Error('Review exceeds 5 MiB');
 const source=readIdentitySourceSet(get('--identity-source'));
 if(!source.ok)throw new Error('Identity source cannot be read');
 if(source.set.dataClass!=='OPERATOR_SUPPLIED'||source.set.unreadRecordArrays.length)throw new Error('Synthetic or unread identity records are not permitted');
 return prepareBankingV3CombinedCandidate(readDataset(get('--dataset')),source.set.texts,get('--as-of'),
  {'HDFC Bank':get('--reason-hdfc'),'ICICI Bank':get('--reason-icici'),SBI:get('--reason-sbi'),'AU SFB':get('--reason-au')},JSON.parse(bytes.toString('utf8')),allowIncomplete,allowMaskedSbiNpa);
}
export function run(argv:readonly string[]):number{try{console.log(JSON.stringify(inspectCombinedCandidateFromArgs(argv),null,2));return 0;}catch(error){console.error(error instanceof Error?error.message:'Combined preview refused');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
