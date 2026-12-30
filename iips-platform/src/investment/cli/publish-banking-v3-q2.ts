#!/usr/bin/env tsx
/** Local governed Q2 publication; default mode is read-only. */
import { runBankingV3Q2Publication, type BankingV3Q2PublicationOptions } from '../ingestion/bankingV3DeltaPublication';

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
    console.log(JSON.stringify(runBankingV3Q2Publication(parseBankingV3Q2Args(argv)),null,2));
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

if (require.main === module) process.exitCode=run(process.argv.slice(2));
