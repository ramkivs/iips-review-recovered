import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EngineApiAdapter } from '../../src/integration/EngineApiAdapter';
import { getEngineEntryV3, getV3ProvisionalCertification } from '../../src/integration/EngineRegistry';
import { planBankingV3DeltaMaintenance } from '../../src/sector-engines/banking/v3/BankingV3DeltaMaintenance';
import type { BankingV3Input } from '../../src/sector-engines/banking/v3/BankingV3Local';
const values={roa:1.78,roe:13.5,nim:3.32,casa:31.6,gnpa:1.11,nnpa:0.37,cet1:17.1,car:18.9,growth:16.3,efficiency:39.1,bookValuePerShare:379,marketClose:709.7};
const input:BankingV3Input={issuer:'HDFC_Bank',quarter:'Q2FY27',values,nimBasis:'IEA',maskReasons:{},sourceCaptures:[{sourceRef:'synthetic fixture',retrievedLater:true,capturePrecision:'DATE',captureTimestamp:null,captureDate:'2026-12-01'}]};
test('Phase 5 synthetic parity check confirms V3 hospitality runs and Banking remains isolated shadow',()=>{
 const api=new EngineApiAdapter();const h=api.execute({apiVersion:'3.0',engineId:'sector.hospitality',requestId:'phase5-hospitality',inputs:{businessModel:'owned',occupancy:75,adr:6500,revpar:6500,revparGrowth:6,gopMargin:30,ebitdaMargin:20,feeMix:8,debtEbitda:2.5,roic:12}});
 const first=api.executeBankingV3Shadow({executionScope:'LOCAL_SHADOW_ONLY',requestId:'phase5-banking',input});const second=api.executeBankingV3Shadow({executionScope:'LOCAL_SHADOW_ONLY',requestId:'phase5-banking',input});
 assert.equal(h.state,'COMPLETED');assert.equal(h.engineVersion,'3.0.0');assert.equal(first.baselineV1.engineVersion,'1.0.0');assert.deepEqual(first,second);assert.equal(first.shadowV3.engine_version,'RESEARCH_V02_PROVISIONAL');assert.equal(first.shadowV3.certification_status,'PROVISIONAL_WAIVED');assert.equal(first.shadowV3.routing_eligibility,'SHADOW_ONLY');
 assert.equal(first.shadowV3.result.metadata.calibration,'DRAFT_UNVERIFIED');assert.equal(first.shadowV3.result.pillars.valuation,null);assert.ok(first.shadowV3.result.metadata.caveats.some(c=>c.includes('HDFC_NIM_DENOMINATOR_NOTE')));assert.equal(first.shadowV3.provenance_and_waivers.source_captures[0].retrieved_later,true);
 assert.equal(first.shadowV3.historyPolicy,'EXCLUDE_FROM_BASELINE_AND_DELTAS');assert.equal(first.shadowV3.persistence,'EPHEMERAL_NOT_PERSISTED');assert.equal(first.shadowV3.liveRoutingEligible,false);assert.equal(getEngineEntryV3('sector.banking')?.verificationGate,'OWNER_LOCKED_V3');assert.equal(getV3ProvisionalCertification('sector.banking')?.formalPhase2Admission,false);
 assert.equal(api.execute({apiVersion:'3.0',engineId:'sector.banking',requestId:'phase5-live',inputs:{}}).state,'FAILED');
});
test('delta-only maintenance plans only explicit new or revised quarters without writing history',()=>{
 const existing=[{issuer:'HDFC_Bank' as const,quarter:'Q2FY27'}];const changes=[{issuer:'HDFC_Bank' as const,quarter:'Q3FY27',kind:'NEW_QUARTER' as const,sourceRef:null,retrievedLater:null}];const old=JSON.stringify({existing,changes});const plan=planBankingV3DeltaMaintenance(existing,changes);
 assert.equal(plan.mode,'DELTA_ONLY');assert.equal(plan.previousHistory,'READ_ONLY_UNCHANGED');assert.equal(plan.execution,'PLAN_ONLY_NO_WRITES');assert.equal(plan.liveRoutingEligible,false);assert.equal(plan.items[0].evidenceStatus,'UNVERIFIED');assert.equal(JSON.stringify({existing,changes}),old);
 assert.throws(()=>planBankingV3DeltaMaintenance(existing,[{...changes[0],quarter:'Q2FY27'}]),/already exists/);assert.throws(()=>planBankingV3DeltaMaintenance(existing,[{...changes[0],kind:'REVISION'}]),/requires existing/);
});
test('future quarter is available only as provisional shadow without automatically applying old waiver',()=>{
 const future:BankingV3Input={...input,issuer:'AU_SFB',quarter:'Q3FY27',nimBasis:'ISSUER_REPORTED',values:{...values,casa:null,growth:null},maskReasons:{casa:'unavailable',growth:'unavailable'}};
 const out=new EngineApiAdapter().executeBankingV3Shadow({executionScope:'LOCAL_SHADOW_ONLY',requestId:'phase5-future',input:future});assert.equal(out.shadowV3.result.state,'WITHHELD');assert.equal(out.shadowV3.result.metadata.waiver,null);assert.equal(out.shadowV3.liveRoutingEligible,false);
 assert.throws(()=>new EngineApiAdapter().executeBankingV3Shadow({executionScope:'LOCAL_SHADOW_ONLY',requestId:'bad-quarter',input:{...future,quarter:'Q5FY27'}}),/Invalid Banking V3 input/);
});
test('delta revision carries retrieval provenance without rechecking or changing the original',()=>{
 const existing=[{issuer:'SBI' as const,quarter:'Q3FY26'}];
 const update={issuer:'SBI' as const,quarter:'Q3FY26',kind:'REVISION' as const,sourceRef:'operator receipt',retrievedLater:true};
 const out=planBankingV3DeltaMaintenance(existing,[update]);assert.equal(out.items[0].retrievedLater,true);assert.equal(out.items[0].sourceRef,'operator receipt');assert.equal(out.items[0].liveEligible,false);assert.equal(out.previousHistory,'READ_ONLY_UNCHANGED');
 assert.throws(()=>planBankingV3DeltaMaintenance(existing,[update,update]),/Duplicate quarter delta/);
});
