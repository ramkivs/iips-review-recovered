/**
 * Explicit single-file pin update building block. This is not pin discovery, a Q2 publisher,
 * a cross-resource transaction, a restore tool, or proof that a process consumes this file.
 * Call only while every reader and writer is stopped; there is no interprocess lock.
 */
import {randomUUID} from 'node:crypto';
import {lstatSync,readFileSync,realpathSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {basename,dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {datasetContentDigest} from '../execution';
import {loadIdentitySourcesFromDir} from '../identity/sources';
import {readDataset} from './writer';
import {prepareBankingV3SingleKeyPinCandidate} from './bankingV3SingleKeyPinCandidate';
import {verifyBankingV3SavedExplicitPinBackup,type ExplicitPinBackupReceipt} from './bankingV3ExplicitPinBackup';

const inside=(dir:string,path:string)=>{const r=relative(dir,path);return r===''||(!isAbsolute(r)&&r!=='..'&&!r.startsWith(`..${sep}`));};
function regular(path:string):string {
 const p=resolve(path),s=lstatSync(p);
 if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size>1024*1024)throw new Error('Pin must be an independent regular file at most 1 MiB');
 return realpathSync(p);
}

/**
 * Verify the saved dataset/identity/pin against its receipt, derive the new pin from the
 * verified persisted dataset, and replace only the explicit singleton pin file. The receipt
 * must have been protected independently. Verification and rechecks are not locks. On a
 * post-rename failure this function reports the backup and does not guess whether to restore.
 */
export function updateBankingV3SingleKeyPin(options:{readonly dataset:string;readonly identity:string;readonly pinFile:string;
 readonly backupDataset:string;readonly backupIdentity:string;readonly backupPinFile:string;readonly receipt:ExplicitPinBackupReceipt}) {
 const pin=regular(options.pinFile),backupPin=regular(options.backupPinFile);
 const dirs=[options.dataset,options.identity,options.backupDataset,options.backupIdentity].map(p=>realpathSync(resolve(p)));
 for(let i=0;i<dirs.length;i++)for(let j=i+1;j<dirs.length;j++)if(inside(dirs[i]!,dirs[j]!)||inside(dirs[j]!,dirs[i]!))throw new Error('Live and backup trees must be disjoint');
 if(pin===backupPin||dirs.some(d=>inside(d,pin)||inside(d,backupPin)))throw new Error('Pin and backup must be independent and outside all trees');
 verifyBankingV3SavedExplicitPinBackup(options);
 const oldPin=readFileSync(pin),savedPin=readFileSync(backupPin);
 if(!oldPin.equals(savedPin))throw new Error('Live pin changed since backup; no update attempted');
 const base=readDataset(options.backupDataset),candidate=readDataset(options.dataset);
 if(!loadIdentitySourcesFromDir(options.identity).available)throw new Error('Live identity source verification failed');
 const next=prepareBankingV3SingleKeyPinCandidate(base.content,candidate.content,oldPin);
 // Refuse changes between preparation and the operation. The caller must stop consumers.
 verifyBankingV3SavedExplicitPinBackup(options);
 if(!readFileSync(regular(options.pinFile)).equals(oldPin)||datasetContentDigest(readDataset(options.dataset).content)!==next.newExecutionDigest)throw new Error('Live pin or dataset changed before update');
 const temporary=join(dirname(pin),`.${basename(pin)}.iips-${randomUUID()}.tmp`);
 let created=false,installed=false;
 try {
  writeFileSync(temporary,next.candidateBytes,{flag:'wx',mode:0o600});created=true;
  verifyBankingV3SavedExplicitPinBackup(options);
  if(!readFileSync(regular(options.pinFile)).equals(oldPin)||datasetContentDigest(readDataset(options.dataset).content)!==next.newExecutionDigest)throw new Error('Live pin or dataset changed before replacement');
  renameSync(temporary,pin);created=false;installed=true;
  if(!readFileSync(regular(options.pinFile)).equals(next.candidateBytes)||datasetContentDigest(readDataset(options.dataset).content)!==next.newExecutionDigest||!loadIdentitySourcesFromDir(options.identity).available)throw new Error('Pin or governed readback failed');
  return {state:'EXPLICIT_SINGLE_KEY_PIN_UPDATED' as const,oldExecutionDigest:next.oldExecutionDigest,newExecutionDigest:next.newExecutionDigest,
   backupReceipt:options.receipt,consumerDiscovery:'NOT_PERFORMED' as const,activePin:'NOT_ESTABLISHED' as const,
   caveat:'Only this explicit singleton file was updated. Stop all consumers and use the verified dataset, identity and pin backup for recovery if any other step fails.'};
 } catch(error) {
  const detail=error instanceof Error?error.message:String(error);
  throw new Error(installed?`Pin replaced but verification failed; keep consumers stopped and recover from the verified backup: ${detail}`:detail);
 } finally {if(created)try{rmSync(temporary,{force:true});}catch{/* Retained temp is never treated as a completed update. */}}
}
