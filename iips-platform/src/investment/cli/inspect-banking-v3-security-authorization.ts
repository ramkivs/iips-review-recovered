#!/usr/bin/env tsx
/** Read-only exact-byte decision preflight for a security proposal. */
import {lstatSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {readDataset} from '../ingestion/writer';
import {readIdentitySourceSet} from '../identity/provision';
import {authorizeBankingV3SecurityProposal} from '../ingestion/bankingV3SecurityAdmissionAuthorization';
const keys=['--dataset','--identity-source','--proposal','--authorization-record'] as const;
function readBounded(path:string):Buffer {
 const target=resolve(path),stat=lstatSync(target);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1||stat.size>5*1024*1024)throw new Error('Input must be an independent regular file at most 5 MiB');
 const bytes=readFileSync(target);if(bytes.length>5*1024*1024)throw new Error('Input exceeds 5 MiB');return bytes;
}
export function inspectSecurityAuthorizationFromArgs(argv:readonly string[]):object {
 if(argv.length!==keys.length*2)throw new Error('Four named arguments are required');
 const map=new Map<string,string>();for(let i=0;i<argv.length;i+=2){const k=argv[i],v=argv[i+1];if(!k||!v||v.startsWith('--')||!(keys as readonly string[]).includes(k)||map.has(k))throw new Error('Invalid or duplicate argument');map.set(k,v);}
 if(keys.some(k=>!map.has(k)))throw new Error('Required argument missing');const get=(k:string)=>map.get(k)!;
 const source=readIdentitySourceSet(get('--identity-source'));
 if(!source.ok)throw new Error('Identity source cannot be read');
 if(source.set.dataClass!=='OPERATOR_SUPPLIED'||source.set.unreadRecordArrays.length)throw new Error('Synthetic or unread identity records are not permitted');
 const base=readDataset(get('--dataset'));
 const result=authorizeBankingV3SecurityProposal(base,source.set.texts,get('--proposal'),readBounded(get('--proposal')),get('--authorization-record'),readBounded(get('--authorization-record')));
 return {state:'AUTHORIZED_SECURITY_CANDIDATE_NOT_PUBLISHED' as const,baseDatasetVersion:base.manifest.datasetVersion,
  candidateDatasetVersion:result.candidateDatasetVersion,proposalInputDigest:result.input.inputDigest,identityVersions:result.identityVersions,
  caveat:'Only the registered decision and exact proposal bytes were checked against the base. Identity/action source truth and coverage, active pins, stopped consumers, backup custody and coordinated installation are not established; no files were written.'};
}
export function run(argv:readonly string[]):number{try{console.log(JSON.stringify(inspectSecurityAuthorizationFromArgs(argv),null,2));return 0;}catch(error){console.error(error instanceof Error?error.message:'Security authorization inspection refused');return 1;}}
if(require.main===module)process.exitCode=run(process.argv.slice(2));
