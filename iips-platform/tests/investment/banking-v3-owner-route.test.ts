import { test } from 'node:test';
import assert from 'node:assert/strict';
import { executeIssuerEngine, routeEngine } from '../../src/investment/execution';
import { EngineApiAdapter } from '../../src/integration/EngineApiAdapter';
import { scoreBankingOwnerLocked, type BankingOwnerLockedInput } from '../../src/sector-engines/banking/v3/BankingV3OwnerLocked';
import type { DatasetContent } from '../../src/investment/fundamentals/types';
import { issuer, period } from './w10Fixtures';
import { writeDataset, readDataset } from '../../src/investment/ingestion/writer';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const ISSUER='synthetic-banking-issuer', SECURITY='IN:ISIN:INE040A01034';
const input: BankingOwnerLockedInput = {
  issuer:'HDFC_Bank',quarter:'Q2FY27',values:{roa:1.5,roe:15,nim:3,casa:30,gnpa:1,nnpa:0.5,cet1:15,car:20,growth:10,efficiency:40,bookValuePerShare:100,marketClose:200},
  maskReasons:{},nimBasis:'IEA',sourceCaptures:[{sourceRef:'synthetic-filing',retrievedLater:true,capturePrecision:'DATE',captureTimestamp:null,captureDate:'2026-10-20'}],
  valuationProvenance:{bvpsBasis:'ISSUER_REPORTED_STANDALONE_ORDINARY',financialPublicationDate:'2026-10-17',closeDate:'2026-10-19'},
};
const q = period({issuerId:ISSUER,scope:'STANDALONE',fiscal:{periodStart:'2026-07-01',periodEnd:'2026-09-30',fiscalYear:2027},filedAt:'2026-10-17'});
const content: DatasetContent = {
  issuers:[issuer({issuerId:ISSUER,legalName:'Synthetic bank',sector:'Banking'})],
  securities:[{securityId:SECURITY,issuerId:ISSUER,instrumentType:'EQUITY',status:'ASSESSABLE',statusReason:null}],
  listings:[],periods:[{...q,period:{...q.period,periodType:'QUARTER',quarterIndex:2,quarterForm:'DISCRETE'}}],prices:[{securityId:SECURITY,value:200,currency:'INR',asOf:'2026-10-19',kind:'CLOSE',source:'DATASET_EOD',sourceRef:'synthetic-close',adjustment:null}],corporateActions:[],operatingMetrics:[],issues:[],
  bankingV3Evidence:[{issuerId:ISSUER,periodEnd:'2026-09-30',filingRef:q.filingRef,input}],
};
const holding={holdingIndex:0,securityId:SECURITY,isin:'synthetic',series:'EQ',issuerId:ISSUER,identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null,weightPercentage:100} as const;
const portfolio={portfolioId:'synthetic',revision:1,readSource:'synthetic',observedAt:'2026-10-20T00:00:00Z'} as const;
function run(data:DatasetContent=content, asOf='2026-10-20') {return executeIssuerEngine({content:data,issuerId:ISSUER,asOf,portfolio,holding,engineVersions:{'sector.banking':'3.0.0'}});}
test('Banking V3 live qualification routes to owner composite with valuation and provenance; V1 remains separate', () => {
  assert.equal(routeEngine('sector.banking',{'sector.banking':'3.0.0'}).ok,true);
  assert.deepEqual(routeEngine('sector.banking'),{ok:true,engineVersion:'1.0.0'});
  const {record,refusal}=run(); assert.equal(refusal,null,JSON.stringify(refusal)); assert.ok(record);
  assert.equal(record.engineVersion,'3.0.0'); assert.equal(record.statementScope,'STANDALONE');
  assert.equal(record.output.composite,scoreBankingOwnerLocked(input).composite);
  assert.equal(record.output.verdict,'OWNER_LOCKED_V3');
  const provenance=record.output.provenance!; assert.equal(provenance.engineVersion,'3.0.0'); assert.equal(provenance.calibrationProfile,'OWNER_LOCKED_V3');
  const details=provenance.bankingV3 as ReturnType<typeof scoreBankingOwnerLocked>;
  assert.equal(details.pillars.valuation,75); assert.equal(details.effectiveWeights.valuation,0.15);
  assert.ok(details.caveats.includes('owner-locked, previously unverified engineering calibration'));
  assert.ok(details.caveats.includes('HDFC_NIM_DENOMINATOR_NOTE')); assert.equal(details.sourceCaptures[0]?.retrievedLater,true);
});
test('missing or invalid V3 evidence refuses without invoking a V1 fallback', () => {
  const missing=run({...content,bankingV3Evidence:[]}); assert.equal(missing.record,null); assert.equal(missing.refusal?.code,'QUALIFICATION_NOT_QUALIFIED');
  const invalid=run({...content,bankingV3Evidence:[{...content.bankingV3Evidence![0]!,input:{...input,values:{...input.values,nnpa:9}}}]});
  assert.equal(invalid.record,null); assert.equal(invalid.refusal?.code,'ENGINE_EXECUTION_FAILED');
  const direct=new EngineApiAdapter().execute({apiVersion:'3.0',engineId:'sector.banking',requestId:'no-v1',inputs:{'BM-001':1.5}});
  assert.equal(direct.state,'FAILED'); assert.equal(direct.engineVersion,'3.0.0');
});
test('valuation with a future close or unbound publication is masked and other pillars renormalize', () => {
  for(const valuationProvenance of [{...input.valuationProvenance,closeDate:'2026-10-21'},{...input.valuationProvenance,financialPublicationDate:'2026-10-16'}]) {
    const out=run({...content,bankingV3Evidence:[{...content.bankingV3Evidence![0]!,input:{...input,valuationProvenance}}]});
    assert.equal(out.refusal,null,JSON.stringify(out.refusal));
    const details=out.record!.output.provenance!.bankingV3 as ReturnType<typeof scoreBankingOwnerLocked>;
    assert.equal(details.valuation.state,'MASKED'); assert.equal(details.pillars.valuation,null);
    assert.ok(Math.abs(Object.values(details.effectiveWeights).reduce((a,b)=>a+b,0)-1)<1e-12);
  }
});

test('missing or mismatched close evidence masks valuation without inventing a price', () => {
  for (const prices of [[],[{...content.prices[0]!,value:201}],[{...content.prices[0]!,securityId:'other'}],[{...content.prices[0]!,adjustment:{factor:2,corporateActionId:'synthetic'}}]]) {
    const out=run({...content,prices}); assert.equal(out.refusal,null,JSON.stringify(out.refusal));
    const details=out.record!.output.provenance!.bankingV3 as ReturnType<typeof scoreBankingOwnerLocked>;
    assert.equal(details.valuation.state,'MASKED'); assert.equal(details.pillars.valuation,null);
  }
});

test('SBI Q3 keeps the 1bp caveat and masked references without deriving BVPS or ROE', () => {
  const sbi:BankingOwnerLockedInput={...input,issuer:'SBI',quarter:'Q3FY26',nimBasis:'WHOLE_BANK',
    values:{...input.values,roe:null,nim:2.99,bookValuePerShare:null},maskReasons:{roe:'not reported',bookValuePerShare:'not reported'}};
  const p={...content.periods[0]!,period:{...content.periods[0]!.period,periodStart:'2025-10-01',periodEnd:'2025-12-31',fiscalYear:2026,quarterIndex:3},filedAt:'2026-01-20'};
  const out=run({...content,periods:[p],bankingV3Evidence:[{issuerId:ISSUER,periodEnd:'2025-12-31',filingRef:p.filingRef,input:sbi}]},'2026-02-10');
  assert.equal(out.refusal,null,JSON.stringify(out.refusal));
  const details=out.record!.output.provenance!.bankingV3 as ReturnType<typeof scoreBankingOwnerLocked>;
  assert.ok(details.caveats.includes('SBI_Q3_NIM_1BP_FLAG'));
  assert.deepEqual(details.maskedCells.map(c=>c.field).sort(),['bookValuePerShare','roe']);
  assert.equal(details.valuation.state,'MASKED');
});

test('standalone scope, issuer binding, filing time, duplicate evidence and unsupported generation fail closed', () => {
  const original=content.bankingV3Evidence![0]!;
  for(const data of [
    {...content,bankingV3Evidence:[{...original,issuerId:'another-issuer'}]},
    {...content,bankingV3Evidence:[original,original]},
    {...content,periods:[{...content.periods[0]!,filedAt:'2026-10-21'}]},
    {...content,periods:[{...content.periods[0]!,period:{...content.periods[0]!.period,statementScope:'CONSOLIDATED' as const}}]},
  ]) {const result=run(data);assert.equal(result.record,null);assert.ok(result.refusal);}
  const wrong=routeEngine('sector.banking',{'sector.banking':'2.0.0'});assert.equal(wrong.ok,false);
});

test('AU Q3 waiver is scoped to Q3FY26 with CASA and growth masked', () => {
  const au:BankingOwnerLockedInput={...input,issuer:'AU_SFB',quarter:'Q3FY26',nimBasis:'ISSUER_REPORTED',
    values:{...input.values,casa:null,growth:null},maskReasons:{casa:'not reported',growth:'not reported'}};
  const p={...content.periods[0]!,period:{...content.periods[0]!.period,periodStart:'2025-10-01',periodEnd:'2025-12-31',fiscalYear:2026,quarterIndex:3},filedAt:'2026-01-20'};
  const out=run({...content,periods:[p],bankingV3Evidence:[{issuerId:ISSUER,periodEnd:'2025-12-31',filingRef:p.filingRef,input:au}]},'2026-02-10');
  assert.equal(out.refusal,null,JSON.stringify(out.refusal));
  const details=out.record!.output.provenance!.bankingV3 as ReturnType<typeof scoreBankingOwnerLocked>;
  assert.ok(details.caveats.includes('AU_Q3_COVERAGE_WAIVER'));
  assert.deepEqual(details.maskedCells.map(c=>c.field).sort(),['casa','growth']);
  assert.equal(details.pillars.funding,null);assert.equal(details.pillars.growth,null);
  assert.equal(scoreBankingOwnerLocked({...au,quarter:'Q3FY27'}).state,'WITHHELD');
});

test('invalid valuation inputs are masked rather than blocking qualified core pillars', () => {
  for (const values of [{...input.values,marketClose:0},{...input.values,marketClose:NaN},{...input.values,bookValuePerShare:-1}]) {
    const out=run({...content,bankingV3Evidence:[{...content.bankingV3Evidence![0]!,input:{...input,values}}]});
    assert.equal(out.refusal,null,JSON.stringify(out.refusal));
    const details=out.record!.output.provenance!.bankingV3 as ReturnType<typeof scoreBankingOwnerLocked>;
    assert.equal(details.valuation.state,'MASKED');assert.equal(details.pillars.valuation,null);
    assert.ok(details.maskedCells.some(cell=>cell.field==='bookValuePerShare'||cell.field==='marketClose'));
  }
});

test('ambiguous issuer share classes mask valuation', () => {
  const other={...content.securities[0]!,securityId:'second-share-class'};
  const out=run({...content,securities:[...content.securities,other]});
  assert.equal(out.refusal,null,JSON.stringify(out.refusal));
  const details=out.record!.output.provenance!.bankingV3 as ReturnType<typeof scoreBankingOwnerLocked>;
  assert.equal(details.valuation.state,'MASKED');
});


test('persisted Banking V3 evidence reloads and executes with provenance intact', () => {
  const root = mkdtempSync(join(tmpdir(), 'banking-v3-write-'));
  const dir = join(root, 'dataset');
  try {
    writeDataset({dir, content, provider:'synthetic', licence:'synthetic', now:'2026-10-20T00:00:00Z', importRunId:'synthetic', sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
    const loaded = readDataset(dir);
    assert.deepEqual(loaded.content.bankingV3Evidence, content.bankingV3Evidence);
    const {record,refusal} = run(loaded.content); assert.equal(refusal,null,JSON.stringify(refusal));
    const details = record!.output.provenance!.bankingV3 as ReturnType<typeof scoreBankingOwnerLocked>;
    assert.equal(details.pillars.valuation,75);
    assert.ok(details.caveats.includes('HDFC_NIM_DENOMINATOR_NOTE'));
    assert.equal(details.sourceCaptures[0]?.retrievedLater,true);
    const withoutClose = run({...loaded.content,prices:[]});
    const masked = withoutClose.record!.output.provenance!.bankingV3 as ReturnType<typeof scoreBankingOwnerLocked>;
    assert.equal(masked.valuation.state,'MASKED'); assert.equal(masked.pillars.valuation,null);
    assert.equal(run({...loaded.content,bankingV3Evidence:[]}).record,null);
  } finally { rmSync(root, {recursive:true, force:true}); }
});

test('malformed Banking evidence is rejected before publication', () => {
  const root = mkdtempSync(join(tmpdir(), 'banking-v3-write-')); const dir=join(root,'dataset');
  try {
    const row=content.bankingV3Evidence![0]!;
    assert.throws(() => writeDataset({dir, content:{...content, bankingV3Evidence:[{...row,filingRef:'unbound'}]}, provider:'synthetic', licence:'synthetic', now:'2026-10-20T00:00:00Z', importRunId:'synthetic', sourceRights:{state:'SYNTHETIC',basis:'',note:''}}));
    assert.equal(existsSync(dir),false);
  } finally { rmSync(root, {recursive:true,force:true}); }
});

test('publication refuses missing rights, mismatched issuer identity, and undated captures', () => {
  const root=mkdtempSync(join(tmpdir(),'bank-v3-validation-')); const dir=join(root,'dataset');
  const common={dir,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic'};
  const rights={state:'SYNTHETIC' as const,basis:'',note:''};
  try {
    assert.throws(()=>writeDataset({...common,content}),/source-rights/);
    const row=content.bankingV3Evidence![0]!;
    assert.throws(()=>writeDataset({...common,sourceRights:rights,content:{...content,bankingV3Evidence:[{...row,input:{...row.input,issuer:'SBI'}}]}}),/identity/);
    assert.throws(()=>writeDataset({...common,sourceRights:rights,content:{...content,bankingV3Evidence:[{...row,input:{...row.input,sourceCaptures:[{sourceRef:'filing',retrievedLater:null,capturePrecision:'UNKNOWN',captureDate:null,captureTimestamp:null}]}}]}}),/source capture/);
    assert.equal(existsSync(dir),false);
  } finally {rmSync(root,{recursive:true,force:true});}
});

test('republishing cannot silently strip existing Banking evidence', () => {
  const root=mkdtempSync(join(tmpdir(),'bank-v3-republish-')); const dir=join(root,'dataset');
  const common={dir,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC' as const,basis:'',note:''}};
  try {
    writeDataset({...common,content});
    const {bankingV3Evidence:_,...withoutEvidence}=content;
    assert.throws(()=>writeDataset({...common,content:withoutEvidence}),/must be supplied explicitly/);
    assert.deepEqual(readDataset(dir).content.bankingV3Evidence,content.bankingV3Evidence);
    writeDataset({...common,content:{...content,bankingV3Evidence:[]}});
    assert.deepEqual(readDataset(dir).content.bankingV3Evidence,[]);
  } finally {rmSync(root,{recursive:true,force:true});}
});

test('Q2 delta preparation is read-only, base-bound and refuses conflicts or market closes', async () => {
  const { prepareBankingV3Delta } = await import('../../src/investment/ingestion/bankingV3Delta');
  const { computeContentDigest } = await import('../../src/investment/fundamentals/manifest');
  const base: DatasetContent = {...content, periods: [], bankingV3Evidence: []};
  const evidence = {...content.bankingV3Evidence![0]!, input: {...input,
    values: {...input.values, marketClose: null},
    valuationProvenance: {...input.valuationProvenance, closeDate: null}}};
  const delta = {schema:'IIPS_BANKING_V3_Q2FY27_DELTA_V1' as const,
    baseDatasetVersion:computeContentDigest(base), periods:content.periods, evidence:[evidence]};
  const before = JSON.stringify(base);
  const candidate = prepareBankingV3Delta(base, delta);
  assert.equal(JSON.stringify(base), before);
  assert.notEqual(candidate.baseDatasetVersion, candidate.candidateDatasetVersion);
  assert.equal(candidate.content.bankingV3Evidence![0]!.input.values.marketClose, null);
  assert.throws(()=>prepareBankingV3Delta(base, {...delta, baseDatasetVersion:'sha256:wrong'}), /identity mismatch/);
  assert.throws(()=>prepareBankingV3Delta(candidate.content, {...delta, baseDatasetVersion:candidate.candidateDatasetVersion}), /already exists/);
  assert.throws(()=>prepareBankingV3Delta(base, {...delta, evidence:[{...evidence,input:{...evidence.input,values:{...evidence.input.values,marketClose:1}}}]}), /market close/);
  assert.throws(()=>prepareBankingV3Delta(base, {...delta, periods:[{...content.periods[0]!,period:{...content.periods[0]!.period,statementScope:'CONSOLIDATED'}}]}), /standalone/);
  assert.throws(()=>prepareBankingV3Delta(base, {...delta, evidence:[{...evidence,filingRef:'wrong'}]}), /bind uniquely/);
  assert.throws(()=>prepareBankingV3Delta(base, {...delta, periods:[{...content.periods[0]!, values:{NET_PROFIT:{presence:'PRESENT',value:1} as never}}]}), /cannot add statement/);
});

test('evidence-only Q2 delta preserves security status and cannot promote a security', async () => {
  const { prepareBankingV3Delta } = await import('../../src/investment/ingestion/bankingV3Delta');
  const { computeContentDigest } = await import('../../src/investment/fundamentals/manifest');
  const evidence={...content.bankingV3Evidence![0]!,input:{...input,values:{...input.values,marketClose:null},
    valuationProvenance:{...input.valuationProvenance,closeDate:null}}};
  // The supplied runtime uses STAGED_NOT_ADMITTED even though InstrumentStatus does not list it.
  // The cast models observed input for a regression; it does not endorse or normalize that schema mismatch.
  for(const status of ['OUT_OF_SCOPE','STAGED_NOT_ADMITTED']) {
    const staged={...content,periods:[],bankingV3Evidence:[],
      securities:content.securities.map(s=>({...s,status,statusReason:'synthetic test'}))} as DatasetContent;
    const delta={schema:'IIPS_BANKING_V3_Q2FY27_DELTA_V1' as const,baseDatasetVersion:computeContentDigest(staged),periods:content.periods,evidence:[evidence]};
    const candidate=prepareBankingV3Delta(staged,delta);
    assert.deepEqual(candidate.content.securities,staged.securities);
    assert.equal(candidate.content.securities[0]!.status,status);
    assert.throws(()=>prepareBankingV3Delta(staged,{...delta,securities:content.securities}),/Unknown delta field/);
  }
});

test('a non-assessable dataset security masks V3 valuation despite a matching synthetic close', () => {
  for(const status of ['OUT_OF_SCOPE','STAGED_NOT_ADMITTED']) {
    const staged={...content,securities:content.securities.map(s=>({...s,status,statusReason:'synthetic test'}))} as DatasetContent;
    const out=run(staged);assert.equal(out.refusal,null,JSON.stringify(out.refusal));
    const details=out.record!.output.provenance!.bankingV3 as ReturnType<typeof scoreBankingOwnerLocked>;
    assert.equal(details.valuation.state,'MASKED');assert.equal(details.pillars.valuation,null);
  }
});

test('delta provenance is computed from exact bytes, not a filename or caller claim', async () => {
  const { bankingV3DeltaInput } = await import('../../src/investment/ingestion/bankingV3DeltaAuthorization');
  const a = bankingV3DeltaInput('/tmp/source/banking-v3-q2fy27-delta.json', Buffer.from('{"a":1}'), [ISSUER]);
  const b = bankingV3DeltaInput('/tmp/other/banking-v3-q2fy27-delta.json', Buffer.from('{"a":1}'), [ISSUER]);
  const changed = bankingV3DeltaInput('/tmp/source/banking-v3-q2fy27-delta.json', Buffer.from('{"a":2}'), [ISSUER]);
  assert.equal(a.inputDigest, b.inputDigest);
  assert.notEqual(a.inputDigest, changed.inputDigest);
  assert.deepEqual(a.issuerIds, [ISSUER]);
  assert.deepEqual(a.sectors, ['Banking']);
});

test('delta authorization refuses a base without recorded authorization and inputs', async () => {
  const { authorizeBankingV3Delta } = await import('../../src/investment/ingestion/bankingV3DeltaAuthorization');
  const root = mkdtempSync(join(tmpdir(), 'bank-v3-auth-'));
  try {
    const dir = join(root, 'dataset');
    writeDataset({dir, content, provider:'synthetic', licence:'synthetic', now:'2026-10-20T00:00:00Z', importRunId:'synthetic', sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
    const before = readDataset(dir);
    assert.throws(() => authorizeBankingV3Delta(before, join(root,'delta.json'), Buffer.from('{}'), join(root,'record.md'), Buffer.from('fake')), /recorded input provenance/);
    assert.equal(readDataset(dir).manifest.datasetVersion, before.manifest.datasetVersion);
  } finally { rmSync(root, {recursive:true, force:true}); }
});

test('an existing authorization record cannot be stretched to admit a new delta', async () => {
  const { authorizeBankingV3Delta } = await import('../../src/investment/ingestion/bankingV3DeltaAuthorization');
  const { AUTHORIZATION_RECORDS, authorizationBasisOf, citeAuthorizationRecords } = await import('../../src/investment/fundamentals/authorizationRecords');
  const { computeContentDigest } = await import('../../src/investment/fundamentals/manifest');
  const { readFileSync } = await import('node:fs');
  const root = mkdtempSync(join(tmpdir(), 'bank-v3-admission-'));
  try {
    const record = AUTHORIZATION_RECORDS.find(r => r.admittedInputs.some(i => i.datasetVersionsAlone.length === 0 && !r.admittedDatasets.some(d => d.inputDigests.length === 1 && d.inputDigests[0] === i.inputDigest)))!;
    const recordBytes = readFileSync(join(__dirname, '../../../', record.record));
    const admitted = record.admittedInputs.find(i => i.datasetVersionsAlone.length === 0 && !record.admittedDatasets.some(d => d.inputDigests.length === 1 && d.inputDigests[0] === i.inputDigest))!;
    const refs = citeAuthorizationRecords([{suppliedPath: record.record,bytes:recordBytes}], [{
      inputDir:'synthetic',inputDigest:admitted.inputDigest,datasetVersion:()=>admitted.datasetVersionsAlone[0]!,
    }]);
    const dir = join(root, 'dataset');
    const baseContent: DatasetContent = {...content,periods:[],bankingV3Evidence:[]};
    writeDataset({dir,content:baseContent,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
    const actual = readDataset(dir);
    // Only the in-memory manifest is fabricated for this authorization unit test.
    const base = {...actual,manifest:{...actual.manifest,sourceRights:{state:'OPERATOR_ASSERTED' as const,basis:authorizationBasisOf(refs),note:'',authorizationReferences:refs},inputs:[{inputDir:'synthetic',inputDigest:admitted.inputDigest,files:[],issuerIds:[],sectors:[]}]}};
    const evidence = {...content.bankingV3Evidence![0]!,input:{...input,values:{...input.values,marketClose:null},valuationProvenance:{...input.valuationProvenance,closeDate:null}}};
    const delta = {schema:'IIPS_BANKING_V3_Q2FY27_DELTA_V1',baseDatasetVersion:computeContentDigest(baseContent),periods:content.periods,evidence:[evidence]};
    assert.throws(() => authorizeBankingV3Delta(base,join(root,'banking-v3-q2fy27-delta.json'),Buffer.from(JSON.stringify(delta)),record.record,recordBytes), /not an input/);
    assert.equal(readDataset(dir).manifest.datasetVersion,actual.manifest.datasetVersion);
  } finally {rmSync(root,{recursive:true,force:true});}
});

test('publication preflight lists missing core fields and requires captured basis references', async () => {
  const { bankingV3Q2PublicationGaps } = await import('../../src/investment/ingestion/bankingV3DeltaPublication');
  const row = content.bankingV3Evidence![0]!;
  const delta = {schema:'IIPS_BANKING_V3_Q2FY27_DELTA_V1' as const,baseDatasetVersion:'test',periods:content.periods,evidence:[row]};
  const definitions = [{issuerId:ISSUER,gnpaGrossAdvancesSourceRef:'synthetic-filing',nnpaNetAdvancesSourceRef:'synthetic-filing',nimBasisSourceRef:'synthetic-filing',coverageSourceRef:'synthetic-filing',coveragePercent:75,coverageBasis:'synthetic basis'}];
  assert.deepEqual(bankingV3Q2PublicationGaps({...delta,definitions}), []);
  const missing = {...delta,evidence:[{...row,input:{...row.input,nimBasis:null,values:{...row.input.values,gnpa:null,car:null,cet1:null}}}]};
  const gaps = bankingV3Q2PublicationGaps({...missing,definitions:[{...definitions[0]!,coverageSourceRef:'unseen'}]});
  assert.ok(gaps.some(g=>g.endsWith('GNPA')));
  assert.ok(gaps.some(g=>g.endsWith('CET1 or CAR')));
  assert.ok(gaps.some(g=>g.endsWith('NIM basis')));
  assert.ok(gaps.some(g=>g.includes('PCR/coverage source')));
});

test('four-bank publication preflight reports missing issuers before any write', async () => {
  const { prepareBankingV3Q2Publication } = await import('../../src/investment/ingestion/bankingV3DeltaPublication');
  const { computeContentDigest } = await import('../../src/investment/fundamentals/manifest');
  const root = mkdtempSync(join(tmpdir(), 'bank-v3-preflight-'));
  try {
    const dir = join(root, 'dataset');
    const baseContent: DatasetContent = {...content,periods:[],bankingV3Evidence:[]};
    writeDataset({dir,content:baseContent,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
    const base=readDataset(dir);
    const evidence={...content.bankingV3Evidence![0]!,input:{...input,values:{...input.values,marketClose:null},valuationProvenance:{...input.valuationProvenance,closeDate:null}}};
    const delta={schema:'IIPS_BANKING_V3_Q2FY27_DELTA_V1',baseDatasetVersion:computeContentDigest(baseContent),periods:content.periods,evidence:[evidence],definitions:[]};
    assert.throws(()=>prepareBankingV3Q2Publication(base,join(root,'banking-v3-q2fy27-delta.json'),Buffer.from(JSON.stringify(delta)),'unused',Buffer.from('unused')), /Q2 core evidence gaps:[\s\S]*IN:CIN:L65920MH1994PLC080618/);
    assert.equal(readDataset(dir).manifest.datasetVersion,base.manifest.datasetVersion);
    const {readdirSync}=await import('node:fs'); assert.deepEqual(readdirSync(root),['dataset']);
  } finally {rmSync(root,{recursive:true,force:true});}
});

test('SBI Q2 missing NPA denominator evidence is withheld rather than scored or replaced', () => {
  // Synthetic values test the locked policy; these are not SBI financial evidence.
  const sbi:BankingOwnerLockedInput={...input,issuer:'SBI',nimBasis:'WHOLE_BANK',
    values:{...input.values,gnpa:null,nnpa:null,marketClose:null},
    maskReasons:{gnpa:'standalone gross-advances basis not established',nnpa:'standalone net-advances basis not established'},
    valuationProvenance:{...input.valuationProvenance,closeDate:null}};
  const result=scoreBankingOwnerLocked(sbi);
  assert.equal(result.state,'WITHHELD');
  assert.equal(result.composite,null);
  assert.equal(result.valuation.state,'MASKED');
  assert.deepEqual(result.maskedCells.filter(c=>c.field==='gnpa'||c.field==='nnpa').map(c=>c.field).sort(),['gnpa','nnpa']);
  assert.ok(!result.caveats.includes('SBI_Q3_NIM_1BP_FLAG'));
  const complete=scoreBankingOwnerLocked({...sbi,values:{...sbi.values,gnpa:1,nnpa:0.5},maskReasons:{}});
  assert.equal(complete.state,'COMPLETED');
  assert.equal(complete.valuation.state,'MASKED');
});

test('persisted synthetic SBI Q2 with masked NPAs never falls back to V1', () => {
  const root=mkdtempSync(join(tmpdir(),'banking-v3-sbi-partial-'));
  const dir=join(root,'dataset'),sbiId='synthetic-sbi-issuer',sbiSecurity='IN:ISIN:INE062A01020';
  const sbiPeriod=period({issuerId:sbiId,scope:'STANDALONE',fiscal:{periodStart:'2026-07-01',periodEnd:'2026-09-30',fiscalYear:2027},filedAt:'2026-10-17'});
  const sbiInput:BankingOwnerLockedInput={...input,issuer:'SBI',nimBasis:'WHOLE_BANK',
    values:{...input.values,gnpa:null,nnpa:null,marketClose:null},
    maskReasons:{gnpa:'synthetic unverified basis',nnpa:'synthetic unverified basis'},
    valuationProvenance:{...input.valuationProvenance,closeDate:null}};
  const data:DatasetContent={issuers:[issuer({issuerId:sbiId,legalName:'Synthetic SBI',sector:'Banking'})],
    securities:[{securityId:sbiSecurity,issuerId:sbiId,instrumentType:'EQUITY',status:'ASSESSABLE',statusReason:null}],
    listings:[],periods:[{...sbiPeriod,period:{...sbiPeriod.period,periodType:'QUARTER',quarterIndex:2,quarterForm:'DISCRETE'}}],
    prices:[],corporateActions:[],operatingMetrics:[],issues:[],bankingV3Evidence:[{issuerId:sbiId,periodEnd:'2026-09-30',filingRef:sbiPeriod.filingRef,input:sbiInput}]};
  try {
    writeDataset({dir,content:data,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
    const persisted=readDataset(dir);
    assert.deepEqual(persisted.content.bankingV3Evidence![0]!.input.values,sbiInput.values);
    assert.deepEqual(persisted.content.bankingV3Evidence![0]!.input.maskReasons,sbiInput.maskReasons);
    const out=executeIssuerEngine({content:persisted.content,issuerId:sbiId,asOf:'2026-10-20',portfolio,
      holding:{...holding,issuerId:sbiId,securityId:sbiSecurity},engineVersions:{'sector.banking':'3.0.0'}});
    assert.equal(out.record,null);
    assert.ok(out.refusal, 'a withheld V3 result must not be published as a score');
    assert.equal(out.refusal?.code,'ENGINE_EXECUTION_FAILED');
  } finally {rmSync(root,{recursive:true,force:true});}
});
