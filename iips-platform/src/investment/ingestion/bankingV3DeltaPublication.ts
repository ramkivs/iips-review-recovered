/** Explicit source-basis attestations required before a Q2 delta can be published.
 * These are operator declarations, not independent verification of source documents. */
import type { BankingV3Delta } from './bankingV3Delta';
import type { ReadResult } from './writer';
import { prepareBankingV3Delta } from './bankingV3Delta';
import { authorizeBankingV3Delta, type AuthorizedBankingV3Candidate } from './bankingV3DeltaAuthorization';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { COVERAGE_FILE_NAME, readDataset, serializeDatasetFile, writeDataset } from './writer';
import { measureCoverage } from '../coverage/measure';
import { datasetContentDigest, prepareEngineExecution, routeEngine, versionAwareEngineExecutor } from '../execution';
import { unpublishableV3Result } from '../execution/route';
import { createBankingV3PairBackup } from './bankingV3PairBackup';
import { loadIdentitySourcesFromDir } from '../identity/sources';
import { observeBankingV3IdentityReadiness } from './bankingV3IdentityReadiness';

/** Refuse missing core inputs or source-basis attestations; never synthesize a score. */
export function bankingV3Q2PublicationGaps(delta: BankingV3Delta, options: {readonly allowMaskedSbiNpa?: boolean} = {}): readonly string[] {
  if (options.allowMaskedSbiNpa !== undefined && typeof options.allowMaskedSbiNpa !== 'boolean') throw new Error('Invalid masked SBI NPA policy');
  const gaps: string[] = [];
  const definitions = delta.definitions ?? [];
  if (!Array.isArray(definitions) || definitions.some(d => !d || typeof d !== 'object')) return ['Source-basis attestations must be an array of records'];
  for (const row of delta.evidence) {
    const issuer = row.issuerId;
    const values = row.input.values;
    const finite = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);
    for (const [field, value] of [['ROA', values.roa], ['NIM', values.nim], ['GNPA', values.gnpa], ['NNPA', values.nnpa]] as const) {
      if (!finite(value)) gaps.push(`${issuer}: ${field}`);
    }
    if (!finite(values.cet1) && !finite(values.car)) gaps.push(`${issuer}: CET1 or CAR`);
    if (!row.input.nimBasis) gaps.push(`${issuer}: NIM basis`);
    if (row.input.issuer === 'HDFC_Bank' && row.input.nimBasis !== 'IEA') gaps.push(`${issuer}: NIM basis must be IEA`);
    if (row.input.issuer === 'SBI' && row.input.nimBasis !== 'WHOLE_BANK') gaps.push(`${issuer}: NIM basis must be WHOLE_BANK`);
    const matches = definitions.filter(d => d.issuerId === issuer);
    if (matches.length !== 1) { gaps.push(`${issuer}: one set of source-basis attestations`); continue; }
    if (typeof matches[0]!.coveragePercent !== 'number' || !Number.isFinite(matches[0]!.coveragePercent) || matches[0]!.coveragePercent < 0 || matches[0]!.coveragePercent > 100) gaps.push(`${issuer}: PCR/coverage percentage`);
    if (typeof matches[0]!.coverageBasis !== 'string' || !matches[0]!.coverageBasis.trim()) gaps.push(`${issuer}: PCR/coverage basis`);
    const captured = new Set(row.input.sourceCaptures.map(c => c.sourceRef));
    for (const [label, ref] of [
      ['GNPA gross-advances source', matches[0]!.gnpaGrossAdvancesSourceRef],
      ['NNPA net-advances source', matches[0]!.nnpaNetAdvancesSourceRef],
      ['NIM basis source', matches[0]!.nimBasisSourceRef],
      ['PCR/coverage source', matches[0]!.coverageSourceRef],
    ] as const) {
      if (typeof ref !== 'string' || !ref.trim() || !captured.has(ref)) gaps.push(`${issuer}: ${label} must match a captured source`);
    }
  }
  for (const d of definitions) {
    if (!delta.evidence.some(row => row.issuerId === d.issuerId)) gaps.push(`${d.issuerId}: source-basis attestation has no evidence row`);
  }
  if (!options.allowMaskedSbiNpa) return gaps;
  // An explicit opt-in can preserve genuinely masked SBI NPA cells; it must never turn
  // a present, uncaptured or mismatched source claim into an admitted one. Structural
  // validation and exact-byte authorization remain mandatory.
  const sbi='IN:EQISIN:INE062A01020';
  const row=delta.evidence.find(e=>e.issuerId===sbi && e.input.issuer==='SBI');
  const defs=definitions.filter(d=>d.issuerId===sbi);
  if (!row || defs.length!==1) return gaps;
  const remove=new Set<string>();
  for (const [field,label,refLabel,ref] of [
    ['gnpa','GNPA','GNPA gross-advances source',defs[0]!.gnpaGrossAdvancesSourceRef],
    ['nnpa','NNPA','NNPA net-advances source',defs[0]!.nnpaNetAdvancesSourceRef],
  ] as const) {
    const reason=row.input.maskReasons[field];
    if (row.input.values[field]!==null || typeof reason!=='string' || !reason.trim()) continue;
    remove.add(`${sbi}: ${label}`);
    if (typeof ref==='string' && !ref.trim()) remove.add(`${sbi}: ${refLabel} must match a captured source`);
  }
  return gaps.filter(gap=>!remove.has(gap));
}


const Q2_BANKS = [
  'IN:CIN:L65920MH1994PLC080618',
  'IN:CIN:L65190GJ1994PLC021012',
  'IN:EQISIN:INE062A01020',
  'IN:CIN:L36911RJ1996PLC011381',
] as const;

/** Read-only preflight. Refuses incomplete core input before requesting admission. */
export function prepareBankingV3Q2Publication(
  base: ReadResult,
  deltaPath: string,
  deltaBytes: Uint8Array,
  recordPath: string,
  recordBytes: Uint8Array,
  options: {readonly allowMaskedSbiNpa?: boolean} = {},
): AuthorizedBankingV3Candidate {
  const delta = JSON.parse(Buffer.from(deltaBytes).toString('utf8')) as BankingV3Delta;
  prepareBankingV3Delta(base.content, delta);
  const found = delta.evidence.map(e => e.issuerId);
  const gaps = [...bankingV3Q2PublicationGaps(delta, options)];
  for (const issuerId of Q2_BANKS) {
    if (!found.includes(issuerId)) gaps.push(`${issuerId}: Q2 evidence and period`);
  }
  for (const issuerId of found) {
    if (!(Q2_BANKS as readonly string[]).includes(issuerId)) gaps.push(`${issuerId}: issuer is outside the authorized four-bank Q2 set`);
  }
  if (gaps.length) throw new Error(`Q2 core evidence gaps:\n${gaps.join('\n')}`);
  return authorizeBankingV3Delta(base, deltaPath, deltaBytes, recordPath, recordBytes);
}


/** Read-only timing disclosure, not independent publication or possession verification.
 * `retrievedLater` is preserved as supplied; it is not recomputed for a different as-of. */
export function inspectBankingV3CaptureTiming(delta:BankingV3Delta,asOf:string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || !Number.isFinite(Date.parse(asOf)) || new Date(asOf).toISOString().slice(0,10)!==asOf) throw new Error('asOf must be a real YYYY-MM-DD date');
  const issuers=delta.evidence.map(row=>{
    const period=delta.periods.find(p=>p.issuerId===row.issuerId);
    const captures=row.input.sourceCaptures.map(c=>{
      const date=c.capturePrecision==='TIMESTAMP'?c.captureTimestamp!.slice(0,10):c.captureDate;
      return {sourceRef:c.sourceRef,capturePrecision:c.capturePrecision,captureDate:date,retrievedLater:c.retrievedLater,
        relation:date===null?'UNKNOWN' as const:date>asOf?'CLAIMED_AFTER_AS_OF' as const:date===asOf?'CLAIMED_ON_AS_OF_DATE' as const:'CLAIMED_BEFORE_AS_OF' as const};
    });
    return {issuerId:row.issuerId,filingDateClaim:period?.filedAt??null,captures};
  });
  return {state:'TIMING_CLAIMS_NOT_INDEPENDENTLY_VERIFIED' as const,asOf,issuers,
    caveat:'Capture and filing dates are claims, not authentication or proof of historical possession. Date-only comparisons do not establish time of day or timezone. Retrieved-later flags are preserved, not reinterpreted; a later capture cannot establish earlier possession.'};
}

export interface BankingV3Q2PublicationOptions {
  readonly datasetDir: string;
  readonly deltaPath: string;
  readonly recordPath: string;
  readonly execute: boolean;
  readonly asOf: string;
  readonly allowMaskedSbiNpa?: boolean;
}

/** Evaluate only the persisted V3 route. A refusal is reported, never retried with V1. */
function evaluatePersisted(content: ReadResult['content'], issuerId: string, asOf: string, datasetVersion: string, executionDigest: string): object {
  // Carry persisted mask reasons into a refusal report, without exposing a synthetic score.
  const evidence=content.bankingV3Evidence?.find(row=>row.issuerId===issuerId && row.periodEnd==='2026-09-30');
  const maskedCoreNpa=(['gnpa','nnpa'] as const).flatMap(field=>evidence?.input.values[field]===null
    ? [{field,reason:evidence.input.maskReasons[field] ?? 'not available'}] : []);
  const route = routeEngine('sector.banking', {'sector.banking':'3.0.0'});
  if (!route.ok || !route.profiles) return {issuerId,datasetVersion,state:'UNAVAILABLE',reason:'V3_NOT_ROUTABLE',valuation:{state:'NOT_REPORTED'},maskedCoreNpa};
  const plan = prepareEngineExecution({content,issuerId,asOf,profiles:route.profiles,expectedDatasetDigest:executionDigest});
  if (plan.kind !== 'PREPARED' || plan.engineId !== 'sector.banking' || plan.engineVersion !== '3.0.0' || plan.statementScope !== 'STANDALONE') {
    return {issuerId,datasetVersion,state:'UNAVAILABLE',reason:'QUALIFICATION_REFUSED',detail:plan.kind === 'PREPARED' ? 'Unexpected route' : plan.refusal.detail,valuation:{state:'NOT_REPORTED'},maskedCoreNpa};
  }
  const output = versionAwareEngineExecutor().execute({engineId:plan.engineId,requestId:plan.requestId,inputs:plan.inputs,engineVersion:'3.0.0',apiVersion:'3.0',waivedFields:plan.waivedFields,notApplicableFields:plan.notApplicableFields});
  if (output.state !== 'COMPLETED' || unpublishableV3Result(output) !== null || output.verdict !== 'OWNER_LOCKED_V3' || typeof output.composite !== 'number') {
    return {issuerId,datasetVersion,state:'UNAVAILABLE',reason:'EXECUTION_REFUSED',valuation:{state:'NOT_REPORTED'},maskedCoreNpa};
  }
  const details = output.provenance?.bankingV3 as {valuation?:unknown;caveats?:unknown;maskedCells?:unknown} | undefined;
  return {issuerId,datasetVersion,state:'COMPLETED',score:output.composite,verdict:output.verdict,valuation:details?.valuation ?? null,caveats:details?.caveats ?? [],maskedCells:details?.maskedCells ?? [],provenance:output.provenance};
}

/**
 * Reads and checks the installed dataset, exact delta bytes, and a registered decision before any write.
 * Dry-run never creates a backup. Execute verifies a sibling dataset and identity backup before using writeDataset; it changes neither identity nor any external pin.
 */
export function runBankingV3Q2Publication(options: BankingV3Q2PublicationOptions): object {
  if (typeof options.execute !== 'boolean') throw new Error('execute must be explicitly true or false');
  if (options.allowMaskedSbiNpa !== undefined && typeof options.allowMaskedSbiNpa !== 'boolean') throw new Error('allowMaskedSbiNpa must be boolean');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(options.asOf) || !Number.isFinite(Date.parse(options.asOf)) || new Date(options.asOf).toISOString().slice(0,10) !== options.asOf) throw new Error('asOf must be a real YYYY-MM-DD date');
  const dir = resolve(options.datasetDir);
  const baseManifestBytes = readFileSync(join(dir, 'manifest.json'));
  const base = readDataset(dir);
  const deltaBytes = readFileSync(resolve(options.deltaPath));
  const recordBytes = readFileSync(resolve(options.recordPath));
  const candidate = prepareBankingV3Q2Publication(base, options.deltaPath, deltaBytes, options.recordPath, recordBytes, {allowMaskedSbiNpa:options.allowMaskedSbiNpa});
  const delta = JSON.parse(deltaBytes.toString('utf8')) as BankingV3Delta;
  const now = new Date().toISOString();
  const coveragePath = join(dir, COVERAGE_FILE_NAME);
  if (existsSync(coveragePath)) {
    const oldCoverage = JSON.parse(readFileSync(coveragePath,'utf8')) as {unmeasurablePopulation?: unknown;datasetVersion?: unknown};
    if (!Object.prototype.hasOwnProperty.call(oldCoverage, 'unmeasurablePopulation') || oldCoverage.unmeasurablePopulation !== null || oldCoverage.datasetVersion !== base.manifest.datasetVersion) {
      throw new Error('Cannot safely reconstruct the existing coverage population; nothing was written');
    }
  }
  const report = measureCoverage(candidate.content, {datasetVersion:candidate.candidateDatasetVersion,generatedAt:now,population:null});
  // Observations are not a gate or admission. Load only the sibling governed identity files.
  const identity = loadIdentitySourcesFromDir(join(dirname(dir),'identity'));
  const identityObservation = identity.available
    ? observeBankingV3IdentityReadiness(candidate.content,identity.sources,options.asOf)
    : {state:'IDENTITY_UNAVAILABLE' as const,issueCodes:[...new Set(identity.issues.map(i=>i.code))].sort()};
  const preview = {baseDatasetVersion:base.manifest.datasetVersion,candidateDatasetVersion:candidate.candidateDatasetVersion,
    deltaInputDigest:candidate.deltaInput.inputDigest,periods:delta.periods,evidence:delta.evidence,definitions:delta.definitions,identityObservation,
    captureTiming:inspectBankingV3CaptureTiming(delta,options.asOf),
    maskedSbiNpaPolicy:options.allowMaskedSbiNpa===true?'EXPLICIT_OPT_IN_WITHHOLD_IF_MASKED':'STRICT_REQUIRED'};
  if (!options.execute) return {state:'DRY_RUN',preview,backup:null};

  // Reserve a unique timestamped sibling, and verify the complete copy before publication.
  const backup = join(dirname(dir), `${basename(dir)}-backup-${now.replace(/[:.]/g,'-')}`);
  const saved = createBankingV3PairBackup({dataset:dir,identity:join(dirname(dir),'identity'),backupDir:backup});
  writeFileSync(join(backup,'receipt.json'),`${JSON.stringify(saved.receipt,null,2)}\n`,{flag:'wx',mode:0o600});
  const verifiedBackup = readDataset(saved.backupDataset);
  const rechecked = readDataset(dir);
  if (verifiedBackup.manifest.datasetVersion !== base.manifest.datasetVersion || rechecked.manifest.datasetVersion !== base.manifest.datasetVersion ||
      !readFileSync(join(saved.backupDataset,'manifest.json')).equals(baseManifestBytes) ||
      !readFileSync(join(dir,'manifest.json')).equals(baseManifestBytes)) {
    throw new Error(`Dataset changed during backup; no publication attempted. Backup: ${backup}`);
  }
  try {
    const written = writeDataset({dir,content:candidate.content,provider:base.manifest.provider,licence:base.manifest.licence,
      now,importRunId:`banking-v3-q2fy27-${now}`,sourceRights:candidate.sourceRights,inputProvenance:candidate.inputProvenance,
      derivedFiles:()=>({[COVERAGE_FILE_NAME]:serializeDatasetFile(report)})});
    const persisted = readDataset(dir);
    if (written.manifest.datasetVersion !== candidate.candidateDatasetVersion || persisted.manifest.datasetVersion !== candidate.candidateDatasetVersion) {
      throw new Error('Persisted dataset identity mismatch');
    }
    // Execution's content digest is a different canonicalization from the manifest digest.
    const executionDigest = datasetContentDigest(persisted.content);
    const evaluations = Q2_BANKS.map(issuerId => {
      try { return evaluatePersisted(persisted.content,issuerId,options.asOf,persisted.manifest.datasetVersion,executionDigest); }
      catch (error) { return {issuerId,datasetVersion:persisted.manifest.datasetVersion,state:'UNAVAILABLE',reason:'EVALUATION_ERROR',detail:error instanceof Error ? error.message : String(error)}; }
    });
    return {state:'PUBLISHED',datasetVersion:persisted.manifest.datasetVersion,executionDigest,backup:saved.backupDataset,backupRoot:backup,identityBackup:saved.backupIdentity,backupReceipt:join(backup,'receipt.json'),identityChanged:false,pinUpdated:false,evaluations,
      maskedSbiNpaPolicy:options.allowMaskedSbiNpa===true?'EXPLICIT_OPT_IN_WITHHOLD_IF_MASKED':'STRICT_REQUIRED',
      rollback:`Stop consumers, preserve the current dataset, then restore the verified dataset backup ${saved.backupDataset} to ${dir}. The identity was not changed; its backup is ${saved.backupIdentity}.`};
  } catch (error) {
    throw new Error(`Publication or readback failed; verified backup: ${backup}. ${error instanceof Error ? error.message : String(error)}`);
  }
}
