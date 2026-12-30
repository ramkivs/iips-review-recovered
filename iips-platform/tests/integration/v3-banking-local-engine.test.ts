import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BANKING_V3_FIELDS, scoreBankingV3Local, type BankingV3Input, type BankingV3Values } from '../../src/sector-engines/banking/v3/BankingV3Local';
import { getEngineEntryV3 } from '../../src/integration/EngineRegistry';
import { makeRegisteredEngineV3 } from '../../src/integration/EngineApiAdapter';

const values: BankingV3Values = {roa:1.78,roe:13.5,nim:3.32,casa:31.6,gnpa:1.11,nnpa:0.37,cet1:17.1,car:18.9,growth:16.3,efficiency:39.1,bookValuePerShare:379,marketClose:709.7};
const input: BankingV3Input = {issuer:'HDFC_Bank',quarter:'Q2FY27',values,maskReasons:{},nimBasis:'IEA',sourceCaptures:[]};

test('candidate uses locked provisional transform and exposes caveats without routing', () => {
 const result=scoreBankingV3Local(input);
 assert.equal(result.state,'COMPLETED');assert.equal(result.metadata.calibration,'DRAFT_UNVERIFIED');assert.equal(result.metadata.routingEligibility,'SHADOW_ONLY');assert.equal(result.metadata.liveQualified,false);assert.equal(result.pillars.valuation,null);assert.ok(result.metadata.caveats.some(x=>x.includes('HDFC_NIM_DENOMINATOR_NOTE')));
 assert.equal(getEngineEntryV3('sector.banking')?.verificationGate,'OWNER_LOCKED_V3');assert.notEqual(makeRegisteredEngineV3('sector.banking').identity.engineVersion,'RESEARCH_V02_PROVISIONAL');
});
test('provisional TS engine matches the twelve locked Python fixture scores', () => {
 const file=resolve(process.cwd(),'../handoff/banking-v3-blueprint/phase1-closeout-runs/v02-provisional-locked-score/draft_score_results.json');
 const fixture=JSON.parse(readFileSync(file,'utf8')) as Array<{bank:BankingV3Input['issuer'];quarter:BankingV3Input['quarter'];draft_score:string;input_values_as_unverified_leads:Record<string,string|null>}>;
 assert.equal(fixture.length,12);
 for(const row of fixture){
  const vals=Object.fromEntries(BANKING_V3_FIELDS.map(f=>[f,row.input_values_as_unverified_leads[f]===null?null:Number(row.input_values_as_unverified_leads[f])])) as unknown as BankingV3Values;
  const reasons=Object.fromEntries(BANKING_V3_FIELDS.filter(f=>vals[f]===null).map(f=>[f,'Not reported']));
  const score=scoreBankingV3Local({issuer:row.bank,quarter:row.quarter,values:vals,maskReasons:reasons,nimBasis:row.bank==='SBI'?'WHOLE_BANK':row.bank==='HDFC_Bank'?'IEA':'ISSUER_REPORTED',sourceCaptures:[]});
  assert.equal(score.composite,Number(row.draft_score),`${row.bank} ${row.quarter}`);
 }
});
test('AU Q3 waiver is scoped and absent metrics are never neutral scores', () => {
 const candidate: BankingV3Input={...input,issuer:'AU_SFB',quarter:'Q3FY26',nimBasis:'ISSUER_REPORTED',values:{...values,casa:null,growth:null},maskReasons:{casa:'Not reported',growth:'Not reported'}};
 const result=scoreBankingV3Local(candidate);assert.equal(result.metadata.waiver,'AU_Q3_COVERAGE_WAIVER');assert.equal(result.pillars.funding,null);assert.equal(result.pillars.growth,null);assert.equal(result.pillars.valuation,null);
 assert.equal(scoreBankingV3Local({...candidate,quarter:'Q4FY26'}).state,'WITHHELD');
});
test('invalid data, missing reasons and wrong NIM scope fail closed', () => {
 assert.throws(()=>scoreBankingV3Local({...input,values:{...values,roa:NaN}}),/Invalid input/);
 assert.throws(()=>scoreBankingV3Local({...input,values:{...values,roe:null}}),/Mask reason/);
 assert.throws(()=>scoreBankingV3Local({...input,values:{...values,nnpa:2}}),/NNPA exceeds/);
 assert.throws(()=>scoreBankingV3Local({...input,nimBasis:'ISSUER_REPORTED'}),/interest-earning/);
 assert.throws(()=>scoreBankingV3Local({...input,issuer:'SBI',quarter:'Q3FY26',nimBasis:'WHOLE_BANK',values:{...values,nim:2.98}}),/selects 2.99/);
});
test('capture precision is retained and invalid capture is rejected',()=>{
 const capture={sourceRef:'local receipt',retrievedLater:true,capturePrecision:'DATE' as const,captureTimestamp:null,captureDate:'2026-12-01'};
 const result=scoreBankingV3Local({...input,sourceCaptures:[capture]});assert.deepEqual(result.metadata.sourceCaptures,[capture]);
 assert.throws(()=>scoreBankingV3Local({...input,sourceCaptures:[{...capture,captureTimestamp:'2026-12-01T00:00:00Z'}]}),/date-only/);
});
test('capture timestamps do not accept normalized invalid calendar dates',()=>{
 const capture={sourceRef:'source',retrievedLater:true,capturePrecision:'TIMESTAMP' as const,captureTimestamp:'2026-02-30T12:00:00+05:30',captureDate:null};
 assert.throws(()=>scoreBankingV3Local({...input,sourceCaptures:[capture]}),/valid explicit offset/);
});
test('local SectorPlugin emits a snapshot-shaped provisional result without runtime registration',async()=>{
 const {BankingEngineV3Local}=await import('../../src/sector-engines/banking/v3/BankingEngineV3Local');
 const snapshots: unknown[][]=[];
 const fakeRuntime={recordSnapshot:(...args:unknown[])=>{snapshots.push(args);return {snapshotId:'local-test-snapshot'};}};
 const ctx={resolve:()=>fakeRuntime} as unknown as import('../../src/di/Container').Container;
 const engine=new BankingEngineV3Local();engine.onDiscover();assert.equal(engine.onRegister(ctx),true);engine.onInitialize(ctx);
 const output=engine.execute(ctx,{requestId:'local-test',inputs:input as unknown as Record<string,unknown>});
 assert.equal(output.state,'COMPLETED');assert.equal(output.snapshotRef,'local-test-snapshot');assert.equal(output.metadata.verdict,'DRAFT_UNVERIFIED');assert.equal(snapshots.length,1);assert.equal(engine.identity.engineVersion,'RESEARCH_V02_PROVISIONAL');
 assert.equal(getEngineEntryV3('sector.banking')?.verificationGate,'OWNER_LOCKED_V3');assert.notEqual(makeRegisteredEngineV3('sector.banking').identity.engineVersion,'RESEARCH_V02_PROVISIONAL');
});
