/**
 * Read-only verification of a proposed dataset + identity backup pair.
 * This is not a backup creator, lock, transaction, restore tool, admission or publication gate.
 * Caller must independently stop all writers/readers and protect the backup against modification.
 */
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { loadIdentitySourcesFromDir } from '../identity/sources';
import { readDataset } from './writer';

interface Tree { readonly entries: readonly string[]; readonly files: number; }

/** A comparison record, not a signature or evidence of trusted custody. */
export interface BankingV3BackupReceipt {
  readonly schema:'IIPS_BANKING_V3_BACKUP_RECEIPT_V1';
  readonly datasetTreeDigest:string;
  readonly identityTreeDigest:string;
  readonly datasetVersion:string;
}

function treeDigest(value: Tree): string {
  return `sha256:${createHash('sha256').update(JSON.stringify(value.entries),'utf8').digest('hex')}`;
}

function checkedRealDir(p: string): string {
  const path = resolve(p);
  if (lstatSync(path).isSymbolicLink()) throw new Error('Backup verification refuses symbolic links');
  return realpathSync(path);
}

function tree(dir: string): Tree {
  const entries: string[] = [];
  let files = 0;
  function visit(path: string, rel: string): void {
    for (const name of readdirSync(path).sort()) {
      const absolute = join(path, name);
      const part = rel ? `${rel}/${name}` : name;
      const stat = lstatSync(absolute);
      if (stat.isSymbolicLink()) throw new Error('Backup verification refuses symbolic links');
      if (stat.isDirectory()) { entries.push(`D ${part}`); visit(absolute, part); }
      else if (stat.isFile()) {
        // Hard-linked copies can change together and are not independent recovery material.
        if (stat.nlink > 1) throw new Error('Backup verification refuses hard-linked files');
        const digest = createHash('sha256').update(readFileSync(absolute)).digest('hex');
        entries.push(`F ${JSON.stringify(part)} ${stat.size} ${digest}`);
        files++;
      } else throw new Error('Backup verification refuses non-regular files');
    }
  }
  visit(dir, '');
  return {entries, files};
}

function nestedOrSame(a: string, b: string): boolean {
  const rel = relative(a, b);
  return rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${sep}`));
}

/**
 * Compare full directory trees (including undigested auxiliary files), reject hard links, and verify both governed
 * readers. All four real paths must be disjoint. No paths, contents or file hashes are returned.
 * A matching scan is a point-in-time observation, not proof of quiescence or future restorability.
 */
export function verifyBankingV3BackupPair(options: {
  readonly dataset: string; readonly identity: string;
  readonly backupDataset: string; readonly backupIdentity: string;
}): {readonly state:'VERIFIED_READ_ONLY'; readonly datasetVersion:string; readonly identityVersions:object;
  readonly datasetFiles:number; readonly identityFiles:number; readonly writes:false; readonly consumerPins:'NOT_INSPECTED';
  readonly receipt:BankingV3BackupReceipt} {
  const paths = [options.dataset, options.identity, options.backupDataset, options.backupIdentity].map(checkedRealDir);
  for (let i = 0; i < paths.length; i++) for (let j = i + 1; j < paths.length; j++) {
    if (nestedOrSame(paths[i]!, paths[j]!) || nestedOrSame(paths[j]!, paths[i]!)) throw new Error('Backup and source directories must be disjoint');
  }
  const [dataset, identity, backupDataset, backupIdentity] = paths as [string,string,string,string];
  const first = paths.map(tree);
  const a = readDataset(dataset), b = readDataset(backupDataset);
  const x = loadIdentitySourcesFromDir(identity), y = loadIdentitySourcesFromDir(backupIdentity);
  if (!x.available || !y.available) throw new Error('Identity source verification failed');
  if (a.manifest.datasetVersion !== b.manifest.datasetVersion ||
      JSON.stringify(x.sources.versions) !== JSON.stringify(y.sources.versions)) throw new Error('Source and backup governed versions differ');
  const second = paths.map(tree);
  const equal = (left: Tree, right: Tree): boolean => JSON.stringify(left.entries) === JSON.stringify(right.entries);
  for (let i=0;i<4;i++) if (!equal(first[i]!,second[i]!)) throw new Error('A directory changed during backup verification');
  if (!equal(first[0]!,first[2]!) || !equal(first[1]!,first[3]!)) throw new Error('Backup bytes or directory structure differ');
  return {state:'VERIFIED_READ_ONLY',datasetVersion:a.manifest.datasetVersion,identityVersions:x.sources.versions,
    datasetFiles:first[0]!.files,identityFiles:first[1]!.files,writes:false,consumerPins:'NOT_INSPECTED',
    receipt:{schema:'IIPS_BANKING_V3_BACKUP_RECEIPT_V1',datasetTreeDigest:treeDigest(first[0]!),identityTreeDigest:treeDigest(first[1]!),datasetVersion:a.manifest.datasetVersion}};
}

/**
 * Recheck a saved pair against a receipt supplied from independently protected custody.
 * The receipt's origin and integrity cannot be authenticated here. It must have been retained
 * unchanged when the original source and backup were compared; a replacement receipt plus a
 * replacement backup can pass. This function never writes, restores, locks or checks pins.
 */
export function verifyBankingV3SavedBackup(options: {
  readonly backupDataset:string; readonly backupIdentity:string; readonly receipt:BankingV3BackupReceipt;
}): {readonly state:'MATCHES_SUPPLIED_RECEIPT';readonly writes:false;readonly receiptTrust:'NOT_ESTABLISHED';readonly consumerPins:'NOT_INSPECTED'} {
  const receipt=options.receipt;
  const sha=/^sha256:[0-9a-f]{64}$/;
  if (!receipt || receipt.schema !== 'IIPS_BANKING_V3_BACKUP_RECEIPT_V1' ||
      !sha.test(receipt.datasetTreeDigest) || !sha.test(receipt.identityTreeDigest) || !sha.test(receipt.datasetVersion)) {
    throw new Error('Invalid backup receipt');
  }
  const dataset=checkedRealDir(options.backupDataset), identity=checkedRealDir(options.backupIdentity);
  if (nestedOrSame(dataset,identity) || nestedOrSame(identity,dataset)) throw new Error('Backup directories must be disjoint');
  const firstDataset=tree(dataset),firstIdentity=tree(identity);
  const data=readDataset(dataset), ids=loadIdentitySourcesFromDir(identity);
  if (!ids.available) throw new Error('Identity source verification failed');
  const secondDataset=tree(dataset),secondIdentity=tree(identity);
  const dataDigest=treeDigest(firstDataset),identityDigest=treeDigest(firstIdentity);
  if (dataDigest !== treeDigest(secondDataset) || identityDigest !== treeDigest(secondIdentity)) throw new Error('A backup changed during verification');
  if (dataDigest !== receipt.datasetTreeDigest || identityDigest !== receipt.identityTreeDigest || data.manifest.datasetVersion !== receipt.datasetVersion) {
    throw new Error('Backup does not match supplied receipt');
  }
  return {state:'MATCHES_SUPPLIED_RECEIPT',writes:false,receiptTrust:'NOT_ESTABLISHED',consumerPins:'NOT_INSPECTED'};
}
