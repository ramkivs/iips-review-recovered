/** Synthetic orchestration tests; authorization itself is tested separately with real registered records. */
import { test } from 'node:test';
import { createRequire } from 'node:module';
import ts from 'typescript';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { issuer, period } from './w10Fixtures';
import { identitySourceTexts } from './identityFixture';
import { writeDataset, readDataset } from '../../src/investment/ingestion/writer';
import { computeContentDigest } from '../../src/investment/fundamentals/manifest';
import { datasetContentDigest, prepareEngineExecution } from '../../src/investment/execution';
import { runBankingV3Q2Publication as realPublication } from '../../src/investment/ingestion/bankingV3DeltaPublication';
import { prepareBankingV3Delta, type BankingV3Delta } from '../../src/investment/ingestion/bankingV3Delta';
import type { DatasetContent } from '../../src/investment/fundamentals/types';

const banks = [
  ['IN:CIN:L65920MH1994PLC080618','IN:ISIN:INE040A01034','HDFC_Bank','IEA'],
  ['IN:CIN:L65190GJ1994PLC021012','IN:ISIN:INE090A01021','ICICI_Bank','ISSUER_REPORTED'],
  ['IN:EQISIN:INE062A01020','IN:ISIN:INE062A01020','SBI','WHOLE_BANK'],
  ['IN:CIN:L36911RJ1996PLC011381','IN:ISIN:INE949L01017','AU_SFB','ISSUER_REPORTED'],
] as const;

test('synthetic dry-run and simulated future execute back up, publish, reload and evaluate V3 once', async () => {
  const root=mkdtempSync(join(tmpdir(),'bank-v3-q2-publish-'));
  try {
    const dir=join(root,'dataset');
    const base:DatasetContent={issuers:banks.map(([id])=>issuer({issuerId:id,legalName:'Synthetic bank',sector:'Banking'})),
      securities:banks.map(([id,securityId])=>({securityId,issuerId:id,instrumentType:'EQUITY' as const,status:'ASSESSABLE' as const,statusReason:null})),
      listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
    const rights={state:'SYNTHETIC' as const,basis:'',note:''};
    writeDataset({dir,content:base,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:rights});
    const periods=banks.map(([id])=>{const p=period({issuerId:id,scope:'STANDALONE',fiscal:{periodStart:'2026-07-01',periodEnd:'2026-09-30',fiscalYear:2027},filedAt:'2026-10-17'});return {...p,period:{...p.period,periodType:'QUARTER' as const,quarterIndex:2,quarterForm:'DISCRETE' as const}};});
    const evidence=banks.map(([id,,name,nimBasis],i)=>({issuerId:id,periodEnd:'2026-09-30',filingRef:periods[i]!.filingRef,input:{issuer:name,quarter:'Q2FY27',
      values:{roa:1.5,roe:15,nim:3,casa:30,gnpa:1,nnpa:0.5,cet1:15,car:20,growth:10,efficiency:40,bookValuePerShare:100,marketClose:null},
      maskReasons:{},nimBasis,sourceCaptures:[{sourceRef:'synthetic-source',retrievedLater:true,capturePrecision:'DATE' as const,captureTimestamp:null,captureDate:'2026-10-20'}],
      valuationProvenance:{bvpsBasis:'ISSUER_REPORTED_STANDALONE_ORDINARY' as const,financialPublicationDate:'2026-10-17',closeDate:null}}}));
    const definitions=banks.map(([issuerId])=>({issuerId,gnpaGrossAdvancesSourceRef:'synthetic-source',nnpaNetAdvancesSourceRef:'synthetic-source',nimBasisSourceRef:'synthetic-source',coverageSourceRef:'synthetic-source',coveragePercent:75,coverageBasis:'synthetic basis'}));
    const delta:BankingV3Delta={schema:'IIPS_BANKING_V3_Q2FY27_DELTA_V1',baseDatasetVersion:computeContentDigest(base),periods,evidence,definitions};
    const deltaPath=join(root,'banking-v3-q2fy27-delta.json'),recordPath=join(root,'synthetic-record.md');
    writeFileSync(deltaPath,JSON.stringify(delta));writeFileSync(recordPath,'synthetic testing only');
    // Simulate only the already-tested admission boundary. The actual governed writer and reader execute.
    const candidate=prepareBankingV3Delta(base,delta);
    const sourcePath=join(__dirname,'../../src/investment/ingestion/bankingV3DeltaPublication.ts');
    const compiled=ts.transpileModule(readFileSync(sourcePath,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
    const localRequire=createRequire(sourcePath);
    const exportsObject:Record<string,unknown>={};
    const testRequire=(name:string):unknown => name === './bankingV3DeltaAuthorization'
      ? {authorizeBankingV3Delta:(read:{content:DatasetContent},_path:string,bytes:Uint8Array)=>({...prepareBankingV3Delta(read.content,JSON.parse(Buffer.from(bytes).toString('utf8'))),deltaInput:{inputDir:root,inputDigest:'synthetic',files:[],issuerIds:[],sectors:[]},inputProvenance:[],sourceRights:rights})}
      : name === './bankingV3IdentityPublicationGate'
        ? {assertBankingV3IdentityPublicationReady:()=>undefined} // Test-only simulation: the real gate blocks all execution.
        : localRequire(name);
    const moduleObject={exports:exportsObject};
    new Function('require','module','exports','__filename','__dirname',compiled)(testRequire,moduleObject,exportsObject,sourcePath,join(__dirname,'../../src/investment/ingestion'));
    const runBankingV3Q2Publication=moduleObject.exports.runBankingV3Q2Publication as (options:unknown)=>unknown;
    {
      const before=readFileSync(join(dir,'manifest.json'));
      writeFileSync(deltaPath,JSON.stringify({...delta,definitions:[]}));
      assert.throws(()=>runBankingV3Q2Publication({datasetDir:dir,deltaPath,recordPath,execute:true,asOf:'2026-12-01'}),/source-basis attestations/);
      assert.deepEqual(readdirSync(root).filter(s=>s.startsWith('dataset-backup-')),[]);
      assert.ok(before.equals(readFileSync(join(dir,'manifest.json'))));
      writeFileSync(deltaPath,JSON.stringify(delta));
      const dry=runBankingV3Q2Publication({datasetDir:dir,deltaPath,recordPath,execute:false,asOf:'2026-12-01'}) as {state:string;backup:null;preview:{identityObservation:{state:string};captureTiming:{state:string;issuers:unknown[]}}};
      assert.equal(dry.preview.captureTiming.state,'TIMING_CLAIMS_NOT_INDEPENDENTLY_VERIFIED');assert.equal(dry.preview.captureTiming.issuers.length,4);
      assert.equal(dry.preview.identityObservation.state,'IDENTITY_UNAVAILABLE');
      assert.equal(dry.state,'DRY_RUN');assert.equal(dry.backup,null);assert.ok(before.equals(readFileSync(join(dir,'manifest.json'))));
      assert.deepEqual(readdirSync(root).filter(s=>s.startsWith('dataset-backup-')),[]);
      const identityDir=join(root,'identity'),identity=identitySourceTexts();mkdirSync(identityDir);
      writeFileSync(join(identityDir,'eligible-roster.json'),identity.roster);
      writeFileSync(join(identityDir,'listing-map.json'),identity.listingMap);
      writeFileSync(join(identityDir,'corporate-actions.json'),identity.corporateActions);
      const observed=runBankingV3Q2Publication({datasetDir:dir,deltaPath,recordPath,execute:false,asOf:'2026-12-01'}) as {preview:{identityObservation:{state:string;identityDataClass:string;banks:unknown[]}}};
      assert.equal(observed.preview.identityObservation.state,'OBSERVATIONS_NOT_AUTHORIZATION');
      assert.equal(observed.preview.identityObservation.identityDataClass,'SYNTHETIC_FIXTURE');
      assert.equal(observed.preview.identityObservation.banks.length,4);
      assert.ok(before.equals(readFileSync(join(dir,'manifest.json'))));
      // Separate synthetic path: explicit opt-in preserves missing SBI NPAs. This substitutes
      // the decision and live gate only in this test; it is not a real authorization or readiness.
      const maskedDir=join(root,'masked-dataset');
      writeDataset({dir:maskedDir,content:base,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:rights});
      const sbi=evidence[2]!,masked={...sbi,input:{...sbi.input,values:{...sbi.input.values,gnpa:null,nnpa:null},maskReasons:{gnpa:'synthetic unresolved',nnpa:'synthetic unresolved'}}};
      const maskedDelta={...delta,evidence:[...evidence.slice(0,2),masked,evidence[3]!],definitions:definitions.map((d,i)=>i===2?{...d,gnpaGrossAdvancesSourceRef:'',nnpaNetAdvancesSourceRef:''}:d)};
      const {bankingV3Q2PublicationGaps}=await import('../../src/investment/ingestion/bankingV3DeltaPublication');
      assert.ok(bankingV3Q2PublicationGaps(maskedDelta).some(g=>g.endsWith('GNPA')));
      assert.deepEqual(bankingV3Q2PublicationGaps(maskedDelta,{allowMaskedSbiNpa:true}),[]);
      const noReason={...maskedDelta,evidence:maskedDelta.evidence.map((r,i)=>i===2?{...r,input:{...r.input,maskReasons:{...r.input.maskReasons,gnpa:''}}}:r)};
      assert.ok(bankingV3Q2PublicationGaps(noReason,{allowMaskedSbiNpa:true}).some(g=>g.endsWith('GNPA')));
      const unbound={...maskedDelta,definitions:maskedDelta.definitions.map((d,i)=>i===2?{...d,gnpaGrossAdvancesSourceRef:'uncaptured'}:d)};
      assert.ok(bankingV3Q2PublicationGaps(unbound,{allowMaskedSbiNpa:true}).some(g=>g.includes('GNPA gross-advances source')));
      const other={...maskedDelta,evidence:maskedDelta.evidence.map((r,i)=>i===0?{...r,input:{...r.input,values:{...r.input.values,gnpa:null},maskReasons:{gnpa:'synthetic missing'}}}:r)};
      assert.ok(bankingV3Q2PublicationGaps(other,{allowMaskedSbiNpa:true}).some(g=>g.startsWith(banks[0][0])&&g.endsWith('GNPA')));
      writeFileSync(deltaPath,JSON.stringify(maskedDelta));
      assert.throws(()=>runBankingV3Q2Publication({datasetDir:maskedDir,deltaPath,recordPath,execute:false,asOf:'2026-12-01'}),/GNPA/);
      const partialDry=runBankingV3Q2Publication({datasetDir:maskedDir,deltaPath,recordPath,execute:false,asOf:'2026-12-01',allowMaskedSbiNpa:true}) as {state:string;preview:{maskedSbiNpaPolicy:string}};
      assert.equal(partialDry.state,'DRY_RUN');assert.equal(partialDry.preview.maskedSbiNpaPolicy,'EXPLICIT_OPT_IN_WITHHOLD_IF_MASKED');
      const partialOut=runBankingV3Q2Publication({datasetDir:maskedDir,deltaPath,recordPath,execute:true,asOf:'2026-12-01',allowMaskedSbiNpa:true}) as {state:string;maskedSbiNpaPolicy:string;evaluations:{state:string;reason?:string;score?:number;valuation?:{state:string};maskedCoreNpa?:{field:string;reason:string}[]}[]};
      assert.equal(partialOut.state,'PUBLISHED');assert.equal(partialOut.evaluations.length,4);
      assert.equal(partialOut.evaluations[2]!.state,'UNAVAILABLE');assert.equal(partialOut.evaluations[2]!.reason,'EXECUTION_REFUSED');assert.equal(partialOut.evaluations[2]!.score,undefined);
      assert.equal(partialOut.maskedSbiNpaPolicy,'EXPLICIT_OPT_IN_WITHHOLD_IF_MASKED');
      assert.equal(partialOut.evaluations[2]!.valuation?.state,'NOT_REPORTED');
      assert.deepEqual(partialOut.evaluations[2]!.maskedCoreNpa,[{field:'gnpa',reason:'synthetic unresolved'},{field:'nnpa',reason:'synthetic unresolved'}]);
      assert.ok(partialOut.evaluations.filter((_,i)=>i!==2).every(e=>e.state==='COMPLETED'));
      assert.equal(readDataset(maskedDir).content.bankingV3Evidence![2]!.input.values.gnpa,null);
      // Issuer-only evaluation does not promote staged securities. This is NOT a holding or
      // portfolio resolution and does not replace identity coverage or security admission.
      const stagedDir=join(root,'staged-dataset');
      const stagedBase={...base,securities:base.securities.map(s=>({...s,status:'STAGED_NOT_ADMITTED',statusReason:'synthetic staged'}))} as unknown as DatasetContent;
      writeDataset({dir:stagedDir,content:stagedBase,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:rights});
      const stagedDelta={...maskedDelta,baseDatasetVersion:computeContentDigest(stagedBase)};
      writeFileSync(deltaPath,JSON.stringify(stagedDelta));
      // End-to-end test-only coordination: independently verify the backup pair and
      // compute a singleton execution pin for the exact Q2 candidate before writing.
      const {createBankingV3ExplicitBackup}=await import('../../src/investment/ingestion/bankingV3ExplicitBackup');
      const {verifyBankingV3SavedExplicitPinBackup}=await import('../../src/investment/ingestion/bankingV3ExplicitPinBackup');
      const {prepareBankingV3SingleKeyPinCandidate}=await import('../../src/investment/ingestion/bankingV3SingleKeyPinCandidate');
      const stagedPin=join(root,'staged-synthetic-pin.json');
      const oldPin=Buffer.from(JSON.stringify({expectedDatasetDigest:datasetContentDigest(readDataset(stagedDir).content)}));
      writeFileSync(stagedPin,oldPin);
      const recovery=createBankingV3ExplicitBackup({dataset:stagedDir,identity:identityDir,pinFile:stagedPin,backupDir:join(root,'staged-synthetic-recovery')});
      const future=prepareBankingV3Delta(readDataset(stagedDir).content,stagedDelta);
      const proposedPin=prepareBankingV3SingleKeyPinCandidate(readDataset(stagedDir).content,future.content,oldPin);
      const stagedOut=runBankingV3Q2Publication({datasetDir:stagedDir,deltaPath,recordPath,execute:true,asOf:'2026-12-01',allowMaskedSbiNpa:true}) as {evaluations:{state:string;score?:number;valuation?:{state:string}}[]};
      assert.deepEqual(stagedOut.evaluations.map(x=>x.state),['COMPLETED','COMPLETED','UNAVAILABLE','COMPLETED']);
      for(const [index,row] of stagedOut.evaluations.entries()) if(index!==2) assert.equal(row.valuation?.state,'MASKED');
      assert.ok(readDataset(stagedDir).content.securities.every(s=>String(s.status)==='STAGED_NOT_ADMITTED'));
      // The following overwrite/restore is disposable test scaffolding, not a live
      // update or restore tool. It demonstrates why pin and dataset must travel together.
      assert.equal(datasetContentDigest(readDataset(stagedDir).content),proposedPin.newExecutionDigest);
      writeFileSync(stagedPin,proposedPin.candidateBytes);
      verifyBankingV3SavedExplicitPinBackup({dataset:stagedDir,identity:identityDir,backupDataset:recovery.backupDataset,backupIdentity:recovery.backupIdentity,backupPinFile:recovery.backupPinFile,receipt:recovery.receipt});
      rmSync(stagedDir,{recursive:true});rmSync(identityDir,{recursive:true});
      cpSync(recovery.backupDataset,stagedDir,{recursive:true});cpSync(recovery.backupIdentity,identityDir,{recursive:true});cpSync(recovery.backupPinFile,stagedPin);
      assert.deepEqual(readFileSync(stagedPin),oldPin);
      assert.equal(datasetContentDigest(readDataset(stagedDir).content),proposedPin.oldExecutionDigest);
      assert.equal(readDataset(stagedDir).content.bankingV3Evidence,undefined);
      assert.equal(readFileSync(join(identityDir,'eligible-roster.json'),'utf8'),identity.roster);
      writeFileSync(deltaPath,JSON.stringify(delta));
      const out=runBankingV3Q2Publication({datasetDir:dir,deltaPath,recordPath,execute:true,asOf:'2026-12-01'}) as {state:string;backup:string;datasetVersion:string;executionDigest:string;evaluations:{state:string;verdict?:string;valuation?:{state:string};caveats?:string[]}[]};
      assert.equal(out.state,'PUBLISHED');assert.equal(out.datasetVersion,candidate.candidateDatasetVersion);
      assert.equal(readDataset(out.backup).manifest.datasetVersion,computeContentDigest(base));
      const persisted = readDataset(dir);
      assert.equal(persisted.manifest.datasetVersion,out.datasetVersion);
      assert.equal(out.executionDigest,datasetContentDigest(persisted.content));
      assert.notEqual(out.executionDigest,out.datasetVersion, 'execution and manifest identities have different scopes');
      const mismatch = prepareEngineExecution({content:persisted.content,issuerId:banks[0][0],asOf:'2026-12-01',expectedDatasetDigest:out.datasetVersion});
      assert.equal(mismatch.kind, 'REFUSED');
      if (mismatch.kind === 'REFUSED') assert.equal(mismatch.refusal.code, 'DATASET_DIGEST_MISMATCH');
      assert.equal(JSON.parse(readFileSync(join(dir,'coverage-report.json'),'utf8')).datasetVersion,out.datasetVersion);
      assert.equal(out.evaluations.length,4);
      for(const evaluation of out.evaluations) {assert.equal(evaluation.state,'COMPLETED');assert.equal(evaluation.verdict,'OWNER_LOCKED_V3');assert.equal(evaluation.valuation?.state,'MASKED');assert.ok(!(evaluation.caveats ?? []).includes('AU_Q3_COVERAGE_WAIVER'));assert.ok(!(evaluation.caveats ?? []).includes('SBI_Q3_NIM_1BP_FLAG'));}
    }
  } finally {rmSync(root,{recursive:true,force:true});}
});

test('real publication gate refuses execute before reading or writing any path', () => {
  const root = mkdtempSync(join(tmpdir(),'bank-v3-q2-gate-'));
  try {
    assert.throws(() => realPublication({datasetDir:join(root,'nonexistent-dataset'),deltaPath:join(root,'none'),recordPath:join(root,'none'),execute:true,asOf:'2026-12-01',allowMaskedSbiNpa:true}), /execution disabled.*identity\/dataset-pin/);
    assert.deepEqual(readdirSync(root), []);
  } finally { rmSync(root,{recursive:true,force:true}); }
});

test('capture timing reports claims without changing retrieved-later or proving possession',async()=>{
  const {inspectBankingV3CaptureTiming}=await import('../../src/investment/ingestion/bankingV3DeltaPublication');
  const make=(captureDate:string,retrievedLater:boolean)=>({sourceRef:`synthetic-${captureDate}`,capturePrecision:'DATE' as const,captureTimestamp:null,captureDate,retrievedLater});
  const delta={periods:[{issuerId:'synthetic',filedAt:'2026-10-17'}],evidence:[{issuerId:'synthetic',input:{sourceCaptures:[make('2026-12-12',true),make('2026-12-13',false),make('2026-12-24',true)]}}]} as unknown as BankingV3Delta;
  const result=inspectBankingV3CaptureTiming(delta,'2026-12-13');
  assert.equal(result.state,'TIMING_CLAIMS_NOT_INDEPENDENTLY_VERIFIED');
  assert.deepEqual(result.issuers[0]!.captures.map(c=>c.relation),['CLAIMED_BEFORE_AS_OF','CLAIMED_ON_AS_OF_DATE','CLAIMED_AFTER_AS_OF']);
  assert.deepEqual(result.issuers[0]!.captures.map(c=>c.retrievedLater),[true,false,true]);
  assert.match(result.caveat,/not authentication or proof of historical possession/);
  assert.throws(()=>inspectBankingV3CaptureTiming(delta,'2026-02-30'),/real YYYY-MM-DD/);
});
