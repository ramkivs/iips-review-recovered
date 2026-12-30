/**
 * Explicit, operator-invoked backup creator for a dataset, identity and ONE identified
 * file-backed pin configuration. Does not discover pins or stop consumers and is not connected
 * to publication. The caller must quiesce all readers/writers and independently protect the
 * returned sensitive receipt. A failed attempt leaves its newly created folder for inspection.
 */
import {copyFileSync,cpSync,lstatSync,mkdirSync,realpathSync,constants} from 'node:fs';
import {basename,dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {readDataset} from './writer';
import {loadIdentitySourcesFromDir} from '../identity/sources';
import {verifyBankingV3ExplicitPinBackup} from './bankingV3ExplicitPinBackup';

const inside=(a:string,b:string)=>{const r=relative(a,b);return r==='' || (!isAbsolute(r) && r!=='..' && !r.startsWith(`..${sep}`));};
function directory(p:string):string {
  const path=resolve(p), stat=lstatSync(path);
  if(!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Source must be a non-symlink directory');
  return realpathSync(path);
}
function pinFile(p:string):string {
  const path=resolve(p),stat=lstatSync(path);
  if(!stat.isFile() || stat.isSymbolicLink() || stat.nlink!==1 || stat.size>1024*1024) throw new Error('Explicit pin must be an independent regular file at most 1 MiB');
  return realpathSync(path);
}

/**
 * Creates exactly one previously nonexistent directory with three children. The parent must
 * exist and all sources/target must be disjoint. Uses governed readers and compares the full
 * trees after copying. Verification is point-in-time, not a lock or proof of backup custody.
 */
export function createBankingV3ExplicitBackup(options:{readonly dataset:string;readonly identity:string;readonly pinFile:string;readonly backupDir:string}) {
  const dataset=directory(options.dataset),identity=directory(options.identity),pin=pinFile(options.pinFile);
  const requested=resolve(options.backupDir),parent=directory(dirname(requested)),target=join(parent,basename(requested));
  if(inside(dataset,identity)||inside(identity,dataset)) throw new Error('Dataset and identity must be disjoint');
  if(inside(dataset,pin)||inside(identity,pin)) throw new Error('Explicit pin must be outside source trees');
  for(const source of [dataset,identity]) if(inside(source,target)||inside(target,source)) throw new Error('Backup target must be disjoint from source trees');
  if(inside(target,pin)) throw new Error('Backup target must not contain source pin');
  // Fail before creating any output for invalid governed inputs.
  readDataset(dataset);
  if(!loadIdentitySourcesFromDir(identity).available) throw new Error('Identity source verification failed');
  // mkdir is exclusive, so an existing backup can never be overwritten or removed.
  mkdirSync(target,{mode:0o700});
  const backupDataset=join(target,'dataset'),backupIdentity=join(target,'identity'),backupPinFile=join(target,'pin-file');
  try {
    cpSync(dataset,backupDataset,{recursive:true,force:false,errorOnExist:true,dereference:false});
    cpSync(identity,backupIdentity,{recursive:true,force:false,errorOnExist:true,dereference:false});
    copyFileSync(pin,backupPinFile,constants.COPYFILE_EXCL);
    const verified=verifyBankingV3ExplicitPinBackup({dataset,identity,pinFile:pin,backupDataset,backupIdentity,backupPinFile});
    return {state:'BACKUP_CREATED_VERIFIED_POINT_IN_TIME' as const,backupDir:target,backupDataset,backupIdentity,backupPinFile,
      receipt:verified.receipt,consumerDiscovery:'NOT_PERFORMED' as const,activePin:'NOT_ESTABLISHED' as const,
      caveat:'Stop all readers and writers; retain the sensitive receipt independently. This does not authorize publication or establish complete recovery.'};
  } catch(error) {
    throw new Error(`Backup incomplete; newly created folder retained for inspection: ${target}. ${error instanceof Error?error.message:String(error)}`);
  }
}
