/**
 * Read-only verification of one explicitly identified consumer configuration file alongside
 * a governed backup pair. Does not discover consumers, parse configuration, prove that this
 * file is an active pin, stop processes, publish or restore anything. Receipt custody remains
 * the operator's responsibility. Not wired to the disabled Q2 publisher.
 */
import {createHash} from 'node:crypto';
import {lstatSync,readFileSync,realpathSync} from 'node:fs';
import {isAbsolute,relative,resolve,sep} from 'node:path';
import {verifyBankingV3BackupPair,verifyBankingV3SavedBackup,type BankingV3BackupReceipt} from './bankingV3BackupVerification';

export interface ExplicitPinBackupReceipt {
  readonly schema:'IIPS_BANKING_V3_EXPLICIT_PIN_BACKUP_RECEIPT_V1';
  readonly pair:BankingV3BackupReceipt;
  readonly pinFileDigest:string;
}
const contains=(dir:string,file:string)=>{const rel=relative(dir,file);return rel==='' || (!isAbsolute(rel) && rel!=='..' && !rel.startsWith(`..${sep}`));};
function regular(path:string):string {
  const p=resolve(path), s=lstatSync(p);
  if(s.isSymbolicLink() || !s.isFile() || s.nlink!==1) throw new Error('Explicit pin backup must use independent regular files');
  return realpathSync(p);
}
function digest(path:string):string {
  const s=lstatSync(path);
  if(!s.isFile() || s.isSymbolicLink() || s.nlink!==1) throw new Error('Explicit pin backup must use independent regular files');
  // A bounded configuration file, not a database, secret store or arbitrary large artifact.
  if(s.size>1024*1024) throw new Error('Explicit pin configuration exceeds 1 MiB');
  const bytes=readFileSync(path);
  if(bytes.length!==s.size) throw new Error('Explicit pin file changed during verification');
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}
function outsideTrees(file:string,dirs:readonly string[]):void {
  if(dirs.some(d=>contains(realpathSync(resolve(d)),file))) throw new Error('Explicit pin files must be outside dataset and identity trees');
}

/** Compare only the two supplied files, with two reads around the governed pair verification. */
export function verifyBankingV3ExplicitPinBackup(options:{readonly dataset:string;readonly identity:string;readonly backupDataset:string;readonly backupIdentity:string;readonly pinFile:string;readonly backupPinFile:string}) {
  const pin=regular(options.pinFile),backup=regular(options.backupPinFile);
  if(pin===backup) throw new Error('Explicit pin file and backup must be distinct');
  const dirs=[options.dataset,options.identity,options.backupDataset,options.backupIdentity];
  outsideTrees(pin,dirs);outsideTrees(backup,dirs);
  const first=digest(pin),firstBackup=digest(backup);
  const pair=verifyBankingV3BackupPair(options);
  if(first!==digest(pin) || firstBackup!==digest(backup)) throw new Error('Explicit pin file changed during verification');
  if(first!==firstBackup) throw new Error('Explicit pin file and backup differ');
  return {state:'VERIFIED_EXPLICIT_FILE_ONLY' as const,writes:false as const,consumerDiscovery:'NOT_PERFORMED' as const,
    activePin:'NOT_ESTABLISHED' as const,receipt:{schema:'IIPS_BANKING_V3_EXPLICIT_PIN_BACKUP_RECEIPT_V1' as const,pair:pair.receipt,pinFileDigest:first}};
}

/** A later comparison to a separately retained receipt. Its trust and the pin's applicability are not established. */
export function verifyBankingV3SavedExplicitPinBackup(options:{readonly backupDataset:string;readonly backupIdentity:string;readonly backupPinFile:string;readonly receipt:ExplicitPinBackupReceipt}) {
  const receipt=options.receipt;
  if(!receipt || receipt.schema!=='IIPS_BANKING_V3_EXPLICIT_PIN_BACKUP_RECEIPT_V1' || !/^sha256:[0-9a-f]{64}$/.test(receipt.pinFileDigest)) throw new Error('Invalid explicit pin backup receipt');
  const pin=regular(options.backupPinFile);
  outsideTrees(pin,[options.backupDataset,options.backupIdentity]);
  const first=digest(pin);
  verifyBankingV3SavedBackup({backupDataset:options.backupDataset,backupIdentity:options.backupIdentity,receipt:receipt.pair});
  if(first!==digest(pin)) throw new Error('Explicit pin backup changed during verification');
  if(first!==receipt.pinFileDigest) throw new Error('Explicit pin backup does not match supplied receipt');
  return {state:'MATCHES_SUPPLIED_RECEIPT' as const,writes:false as const,receiptTrust:'NOT_ESTABLISHED' as const,activePin:'NOT_ESTABLISHED' as const};
}
