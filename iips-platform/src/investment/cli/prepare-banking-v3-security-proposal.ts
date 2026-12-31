#!/usr/bin/env tsx
/** Prepare a proposal. Optional output is a new review artifact, never a decision or dataset write. */
import {openSync,writeFileSync,closeSync,realpathSync} from 'node:fs';
import {basename,dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {readDataset} from '../ingestion/writer';
import {readIdentitySourceSet} from '../identity/provision';
import {deriveBankingV3SecurityProposal} from '../ingestion/bankingV3SecurityProposalPreparation';
const keys=['--dataset','--identity-source','--as-of','--reason-hdfc','--reason-icici','--reason-sbi','--reason-au'] as const;
const inside=(dir:string,path:string)=>{const r=relative(dir,path);return r===''||(!isAbsolute(r)&&r!=='..'&&!r.startsWith(`..${sep}`));};
export function prepareSecurityProposalFromArgs(argv:readonly string[]):object {
 if(argv.length!==keys.length*2 && argv.length!==(keys.length+1)*2)throw new Error('Seven named arguments and optional --output are required');
 const map=new Map<string,string>();for(let i=0;i<argv.length;i+=2){const k=argv[i],v=argv[i+1];if(!k||!v||v.startsWith('--')||(!([...keys,'--output'] as readonly string[]).includes(k))||map.has(k))throw new Error('Invalid or duplicate argument');map.set(k,v);}
 if(keys.some(k=>!map.has(k)))throw new Error('Required argument missing');const get=(k:string)=>map.get(k)!;
 const source=readIdentitySourceSet(get('--identity-source'));
 if(!source.ok)throw new Error('Identity source cannot be read');
 if(source.set.dataClass!=='OPERATOR_SUPPLIED'||source.set.unreadRecordArrays.length)throw new Error('Synthetic or unread identity records are not permitted');
 const data=readDataset(get('--dataset'));
 const result=deriveBankingV3SecurityProposal(data,source.set.texts,get('--as-of'),{'HDFC Bank':get('--reason-hdfc'),'ICICI Bank':get('--reason-icici'),SBI:get('--reason-sbi'),'AU SFB':get('--reason-au')});
 if(!map.has('--output'))return result;
 const wanted=resolve(get('--output'));
 if(basename(wanted)!=='banking-v3-security-admission.json')throw new Error('Unexpected proposal output filename');
 // Resolve the existing parent to catch aliases; no artifacts within data or source trees.
 const path=join(realpathSync(dirname(wanted)),basename(wanted));
 if(inside(realpathSync(data.dir),path)||inside(realpathSync(source.set.dir),path))throw new Error('Proposal output must be outside dataset and identity source directories');
 // Exclusive creation; an existing file is never replaced. The exact bytes are subsequently
 // admitted by the registry, not a caller-supplied hash. A failed write is left for inspection.
 const fd=openSync(path,'wx',0o600);try{writeFileSync(fd,`${JSON.stringify(result.proposal,null,2)}\n`,'utf8');}finally{closeSync(fd);}
 return {...result,proposalOutput:path,artifact:'NEW_UNAUTHORIZED_PROPOSAL' as const};
}
export function run(argv:readonly string[]):number{try{console.log(JSON.stringify(prepareSecurityProposalFromArgs(argv),null,2));return 0;}catch(error){console.error(error instanceof Error?error.message:'Proposal preparation refused');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
