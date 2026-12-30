#!/usr/bin/env tsx
/**
 * Read-only, bounded diagnostic for four Q2 Banking identities. This does not scan
 * configuration, running processes, holdings, portfolios or arbitrary files, and
 * does not claim to discover the pin used by a consumer outside the dataset.
 */
import { join, resolve } from 'node:path';
import { readDataset } from '../ingestion/writer';
import { datasetContentDigest } from '../execution';
import { loadIdentitySourcesFromDir } from '../identity/sources';

const BANKS = [
  {name:'HDFC Bank',issuerId:'IN:CIN:L65920MH1994PLC080618',securityId:'IN:ISIN:INE040A01034'},
  {name:'ICICI Bank',issuerId:'IN:CIN:L65190GJ1994PLC021012',securityId:'IN:ISIN:INE090A01021'},
  {name:'SBI',issuerId:'IN:EQISIN:INE062A01020',securityId:'IN:ISIN:INE062A01020'},
  {name:'AU SFB',issuerId:'IN:CIN:L36911RJ1996PLC011381',securityId:'IN:ISIN:INE949L01017'},
] as const;

export function inspectBankingV3Runtime(dataRoot: string): object {
  const root = resolve(dataRoot);
  const dataDir = join(root,'investment','dataset');
  const identityDir = join(root,'investment','identity');
  const identity = loadIdentitySourcesFromDir(identityDir);
  const identitySummary = identity.available ? {
    state:'AVAILABLE', dataClass:identity.sources.rosterDataClass,
    versions:identity.sources.versions,
    summary:identity.sources.sourceSummary ?? null,
    banks:BANKS.map(bank => {
      const issuers = identity.sources.roster.issuers.filter(i=>i.issuerId === bank.issuerId);
      const securities = identity.sources.roster.securities.filter(s=>s.securityId === bank.securityId && s.issuerId === bank.issuerId);
      return {name:bank.name,issuerMatches:issuers.length,issuerStatus:issuers[0]?.status ?? null,
        securityMatches:securities.length,securityStatus:securities[0]?.status ?? null,
        listingCount:identity.sources.listingMap.entries.filter(l=>l.issuerId === bank.issuerId && l.securityId === bank.securityId).length};
    }),
  } : {state:'UNAVAILABLE',issueCodes:[...new Set(identity.issues.map(issue=>issue.code))].sort()};
  try {
    const data = readDataset(dataDir);
    return {
      schema:'IIPS_BANKING_V3_RUNTIME_INSPECTION_V1',
      dataset:{state:'VERIFIED_READ',manifestDatasetVersion:data.manifest.datasetVersion,
        executionContentDigest:datasetContentDigest(data.content),
        bankStatuses:BANKS.map(bank=>({name:bank.name,
          issuerMatches:data.content.issuers.filter(i=>i.issuerId === bank.issuerId).length,
          securities:data.content.securities.filter(s=>s.issuerId === bank.issuerId && s.securityId === bank.securityId).map(s=>s.status),
          standaloneQ2Periods:data.content.periods.filter(p=>p.issuerId === bank.issuerId && p.period.periodEnd === '2026-09-30' && p.period.periodType === 'QUARTER' && p.period.statementScope === 'STANDALONE').length,
          q2Evidence:(data.content.bankingV3Evidence ?? []).filter(e=>e.issuerId === bank.issuerId && e.periodEnd === '2026-09-30').length,
        }))},
      identity:identitySummary,
      externalConsumerPin:{state:'NOT_INSPECTED',reason:'Consumer configuration and running processes are outside this read-only check.'},
      writes:false, scoring:false, authorization:false,
    };
  } catch {
    // Avoid printing paths or arbitrary manifest content from a local personal dataset.
    return {schema:'IIPS_BANKING_V3_RUNTIME_INSPECTION_V1',dataset:{state:'UNAVAILABLE_OR_FAILED_VERIFICATION'},
      identity:identitySummary,externalConsumerPin:{state:'NOT_INSPECTED',reason:'Consumer configuration and running processes are outside this read-only check.'},
      writes:false,scoring:false,authorization:false};
  }
}

export function run(argv: readonly string[]): number {
  if (argv.length !== 2 || argv[0] !== '--data-root' || !argv[1] || argv[1].startsWith('--')) {
    console.error('Usage: inspect-banking-v3-runtime --data-root <runtime data root>'); return 2;
  }
  console.log(JSON.stringify(inspectBankingV3Runtime(argv[1]),null,2));
  return 0; // An unavailable dataset/identity is explicitly represented, not a successful verification.
}
if (require.main === module) process.exitCode=run(process.argv.slice(2));
