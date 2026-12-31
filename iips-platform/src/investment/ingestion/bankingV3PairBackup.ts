/**
 * Dataset + identity snapshot only. This is NOT a complete operational backup: it does not
 * discover or copy consumer pins, stop consumers, authorize publication or restore anything.
 */
import {cpSync,lstatSync,mkdirSync,realpathSync} from 'node:fs';
import {basename,dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {loadIdentitySourcesFromDir} from '../identity/sources';
import {readDataset} from './writer';
import {verifyBankingV3BackupPair} from './bankingV3BackupVerification';
const inside=(a:string,b:string)=>{const r=relative(a,b);return r===''||(!isAbsolute(r)&&r!=='..'&&!r.startsWith(`..${sep}`));};
function directory(p:string):string{const path=resolve(p),stat=lstatSync(path);if(!stat.isDirectory()||stat.isSymbolicLink())throw new Error('Source must be a non-symlink directory');return realpathSync(path);}
/** Exclusive new destination; failure retains the incomplete directory and changes no source. */
export function createBankingV3PairBackup(options:{readonly dataset:string;readonly identity:string;readonly backupDir:string}){
 const dataset=directory(options.dataset),identity=directory(options.identity);
 const requested=resolve(options.backupDir),target=join(directory(dirname(requested)),basename(requested));
 if(inside(dataset,identity)||inside(identity,dataset))throw new Error('Dataset and identity must be disjoint');
 for(const source of [dataset,identity])if(inside(source,target)||inside(target,source))throw new Error('Backup target must be disjoint from source trees');
 readDataset(dataset);if(!loadIdentitySourcesFromDir(identity).available)throw new Error('Identity source verification failed');
 mkdirSync(target,{mode:0o700});
 const backupDataset=join(target,'dataset'),backupIdentity=join(target,'identity');
 try{
  cpSync(dataset,backupDataset,{recursive:true,force:false,errorOnExist:true,dereference:false});
  cpSync(identity,backupIdentity,{recursive:true,force:false,errorOnExist:true,dereference:false});
  const verified=verifyBankingV3BackupPair({dataset,identity,backupDataset,backupIdentity});
  return {state:'PARTIAL_PAIR_BACKUP_CREATED_POINT_IN_TIME' as const,backupDir:target,backupDataset,backupIdentity,receipt:verified.receipt,
   pins:'NOT_BACKED_UP' as const,consumerDiscovery:'NOT_PERFORMED' as const,completeRecovery:'NOT_ESTABLISHED' as const,
   caveat:'Stop all readers and writers and independently protect the receipt. This pair excludes every consumer pin and does not authorize publication or establish a complete restore.'};
 }catch(error){throw new Error(`Partial pair backup incomplete; new folder retained for inspection: ${target}. ${error instanceof Error?error.message:String(error)}`);}
}
