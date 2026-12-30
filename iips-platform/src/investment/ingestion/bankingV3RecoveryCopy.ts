/**
 * Materialize a verified backup into a NEW recovery directory. Never changes the live
 * dataset, identity or pin; it is not a restore or publication coordinator. This is a
 * bounded building block for an operator-reviewed recovery, not proof of receipt custody,
 * consumer quiescence, Windows behavior or completeness of pin discovery.
 */
import {lstatSync,realpathSync} from 'node:fs';
import {basename,dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {verifyBankingV3SavedExplicitPinBackup,type ExplicitPinBackupReceipt} from './bankingV3ExplicitPinBackup';
import {createBankingV3ExplicitBackup} from './bankingV3ExplicitBackup';
const inside=(a:string,b:string)=>{const r=relative(a,b);return r==='' || (!isAbsolute(r) && r!=='..' && !r.startsWith(`..${sep}`));};
function realDir(path:string):string {const p=resolve(path),s=lstatSync(p);if(!s.isDirectory() || s.isSymbolicLink()) throw new Error('Recovery source and live directories must be non-symlinks');return realpathSync(p);}
function realFile(path:string):string {const p=resolve(path),s=lstatSync(p);if(!s.isFile() || s.isSymbolicLink() || s.nlink!==1) throw new Error('Recovery source and live pins must be independent regular files');return realpathSync(p);}
export function materializeBankingV3RecoveryCopy(options:{readonly dataset:string;readonly identity:string;readonly pinFile:string;readonly backupDataset:string;readonly backupIdentity:string;readonly backupPinFile:string;readonly recoveryDir:string;readonly receipt:ExplicitPinBackupReceipt}) {
  const liveData=realDir(options.dataset),liveIdentity=realDir(options.identity),livePin=realFile(options.pinFile);
  const backupData=realDir(options.backupDataset),backupIdentity=realDir(options.backupIdentity),backupPin=realFile(options.backupPinFile);
  const root=resolve(options.recoveryDir),parent=realDir(dirname(root)),target=join(parent,basename(root));
  const dirs=[liveData,liveIdentity,backupData,backupIdentity];
  for(let i=0;i<dirs.length;i++)for(let j=i+1;j<dirs.length;j++)if(inside(dirs[i]!,dirs[j]!)||inside(dirs[j]!,dirs[i]!)) throw new Error('Live and saved directories must be disjoint');
  for(const dir of dirs) if(inside(dir,target)||inside(target,dir)||inside(dir,livePin)||inside(dir,backupPin)) throw new Error('Recovery directory and pin files must be outside all dataset and identity trees');
  if(livePin===backupPin || inside(target,livePin) || inside(target,backupPin)) throw new Error('Recovery must use independent pin files and destination');
  // Refuse modified or substituted saved material before any new recovery directory is made.
  verifyBankingV3SavedExplicitPinBackup({backupDataset:backupData,backupIdentity,backupPinFile:backupPin,receipt:options.receipt});
  const copy=createBankingV3ExplicitBackup({dataset:backupData,identity:backupIdentity,pinFile:backupPin,backupDir:target});
  // Check against the original receipt, not just the current backup, in case it changed.
  try {verifyBankingV3SavedExplicitPinBackup({backupDataset:copy.backupDataset,backupIdentity:copy.backupIdentity,backupPinFile:copy.backupPinFile,receipt:options.receipt});}
  catch(error){throw new Error(`Recovery copy did not match the supplied receipt; new folder retained: ${copy.backupDir}. ${error instanceof Error?error.message:String(error)}`);}
  return {state:'VERIFIED_RECOVERY_COPY_NOT_RESTORED' as const,recoveryDir:copy.backupDir,dataset:copy.backupDataset,identity:copy.backupIdentity,pinFile:copy.backupPinFile,
    liveChanges:false as const,receiptTrust:'NOT_ESTABLISHED' as const,consumerDiscovery:'NOT_PERFORMED' as const};
}
