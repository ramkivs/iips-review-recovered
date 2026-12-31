#!/usr/bin/env tsx
/** Prepare, but never install, an explicitly supplied singleton JSON pin candidate. */
import {closeSync,lstatSync,openSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {basename,dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {readDataset} from '../ingestion/writer';
import {prepareBankingV3SingleKeyPinCandidate} from '../ingestion/bankingV3SingleKeyPinCandidate';
const keys=['--dataset','--candidate-dataset','--pin-file'] as const;
const inside=(dir:string,path:string)=>{const r=relative(dir,path);return r===''||(!isAbsolute(r)&&r!=='..'&&!r.startsWith(`..${sep}`));};
export function prepareSinglePinCandidateFromArgs(argv:readonly string[]):object {
 if(argv.length!==keys.length*2&&argv.length!==(keys.length+1)*2)throw new Error('Three named arguments and optional --output are required');
 const map=new Map<string,string>();for(let i=0;i<argv.length;i+=2){const k=argv[i],v=argv[i+1];if(!k||!v||v.startsWith('--')||!([...keys,'--output'] as readonly string[]).includes(k)||map.has(k))throw new Error('Invalid or duplicate argument');map.set(k,v);}
 if(keys.some(k=>!map.has(k)))throw new Error('Required argument missing');const get=(k:string)=>map.get(k)!;
 const pin=resolve(get('--pin-file')),stat=lstatSync(pin);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||stat.size>1024*1024)throw new Error('Explicit pin must be an independent regular file at most 1 MiB');
 const bytes=readFileSync(pin);if(bytes.length!==stat.size)throw new Error('Explicit pin changed during read');
 const base=readDataset(get('--dataset')),candidate=readDataset(get('--candidate-dataset'));
 const result=prepareBankingV3SingleKeyPinCandidate(base.content,candidate.content,bytes);
 const {candidateBytes,...summary}=result;
 if(!map.has('--output'))return summary;
 const wanted=resolve(get('--output'));if(basename(wanted)!=='banking-v3-proposed-pin.json')throw new Error('Unexpected pin candidate filename');
 const output=join(realpathSync(dirname(wanted)),basename(wanted));
 // Keep candidate material outside the source dataset's and candidate dataset's parent trees,
 // including their sibling identity directories. Never overwrite the explicit source pin.
 if(inside(realpathSync(dirname(base.dir)),output)||inside(realpathSync(dirname(candidate.dir)),output)||output===realpathSync(pin))throw new Error('Pin candidate must be outside both dataset parent trees and source pin');
 const fd=openSync(output,'wx',0o600);try{writeFileSync(fd,candidateBytes);}finally{closeSync(fd);}
 return {...summary,artifact:'NEW_UNAUTHORIZED_PIN_CANDIDATE' as const,output};
}
export function run(argv:readonly string[]):number{try{console.log(JSON.stringify(prepareSinglePinCandidateFromArgs(argv),null,2));return 0;}catch(error){console.error(error instanceof Error?error.message:'Pin candidate preparation refused');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
