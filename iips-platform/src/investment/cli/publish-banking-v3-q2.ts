#!/usr/bin/env tsx
/** Local governed Q2 publication; default mode is read-only. */
import { runBankingV3Q2Publication, type BankingV3Q2PublicationOptions } from '../ingestion/bankingV3DeltaPublication';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { verifyBankingV3SavedBackup, verifyBankingV3BackupPair, type BankingV3BackupReceipt } from '../ingestion/bankingV3BackupVerification';

export function parseBankingV3Q2Args(argv: readonly string[]): BankingV3Q2PublicationOptions {
  const fields: Record<string,string> = {};
  let mode: 'dry' | 'execute' | undefined;
  let allowMaskedSbiNpa=false;
  for (let i=0;i<argv.length;i++) {
    const token=argv[i]!;
    if (token === '--allow-masked-sbi-npa') {
      if (allowMaskedSbiNpa) throw new Error('Repeated masked SBI NPA option');
      allowMaskedSbiNpa=true; continue;
    }
    if (token === '--dry-run' || token === '--execute') {
      if (mode) throw new Error('Specify at most one mode');
      mode=token === '--execute' ? 'execute' : 'dry';
      continue;
    }
    if (!['--dataset-dir','--delta','--authorization-record','--as-of'].includes(token) || fields[token] !== undefined) throw new Error(`Unknown or repeated argument: ${token}`);
    const value=argv[++i];
    if (!value || value.startsWith('--')) throw new Error(`${token} requires a value`);
    fields[token]=value;
  }
  for (const name of ['--dataset-dir','--delta','--authorization-record','--as-of']) if (!fields[name]) throw new Error(`${name} is required`);
  return {datasetDir:fields['--dataset-dir']!,deltaPath:fields['--delta']!,recordPath:fields['--authorization-record']!,asOf:fields['--as-of']!,execute:mode === 'execute',...(allowMaskedSbiNpa?{allowMaskedSbiNpa:true}:{})};
}

export function run(argv: readonly string[]): number {
  try {
    if (argv[0] === '--verify-backup' || argv[0] === '--verify-restored') {
      const restored=argv[0] === '--verify-restored';
      if ((!restored && argv.length!==2) || (restored && (argv.length!==4 || argv[2]!=='--dataset-dir')) || !argv[1] || (restored && !argv[3])) throw new Error('Usage: --verify-backup <backup-root> OR --verify-restored <backup-root> --dataset-dir <dataset>');
      const root=resolve(argv[1]),backupDataset=join(root,'dataset'),backupIdentity=join(root,'identity');
      const receipt=JSON.parse(readFileSync(join(root,'receipt.json'),'utf8')) as BankingV3BackupReceipt;
      verifyBankingV3SavedBackup({backupDataset,backupIdentity,receipt});
      if (restored) {
        const dataset=resolve(argv[3]!);
        const pair=verifyBankingV3BackupPair({dataset,identity:join(dirname(dataset),'identity'),backupDataset,backupIdentity});
        console.log(JSON.stringify({state:'RESTORED_PAIR_MATCHES_BACKUP',datasetVersion:pair.datasetVersion,writes:false},null,2));
      } else console.log(JSON.stringify({state:'BACKUP_MATCHES_RECEIPT',datasetVersion:receipt.datasetVersion,writes:false},null,2));
      return 0;
    }
    console.log(JSON.stringify(runBankingV3Q2Publication(parseBankingV3Q2Args(argv)),null,2));
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

if (require.main === module) process.exitCode=run(process.argv.slice(2));
