import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EngineApiAdapter } from '../../src/integration/EngineApiAdapter';
import { getEngineEntryV3, getV3ProvisionalCertification } from '../../src/integration/EngineRegistry';
import type { BankingV3Input } from '../../src/sector-engines/banking/v3/BankingV3Local';
const input: BankingV3Input = {issuer:'SBI',quarter:'Q3FY26',nimBasis:'WHOLE_BANK',values:{roa:1.19,roe:null,nim:2.99,casa:39.13,gnpa:1.57,nnpa:0.39,cet1:10.99,car:14.04,growth:15.14,efficiency:48.29,bookValuePerShare:null,marketClose:982.2},maskReasons:{roe:'Not reported',bookValuePerShare:'Not reported'},sourceCaptures:[{sourceRef:'source',retrievedLater:true,capturePrecision:'DATE',captureTimestamp:null,captureDate:'2026-12-01'}]};
test('shadow runs alongside actual V1 with separate ephemeral tagged result and full caveats',()=>{
 const api=new EngineApiAdapter();const before=api.execute({apiVersion:'1.0',engineId:'sector.banking',requestId:'v1-reference',inputs:{'BM-001':1.19,'BM-003':2.99,'BM-004':39.13,'BM-005':1.57,'BM-006':0.39,'BM-014':10.99,'BM-015':14.04}});
 const output=api.executeBankingV3Shadow({executionScope:'LOCAL_SHADOW_ONLY',requestId:'v1-reference',input});
 assert.deepEqual(output.baselineV1,before);assert.equal(output.mode,'SHADOW_ONLY');assert.equal(output.shadowV3.outputTag,'BANKING_V3_SHADOW_NON_BASELINE');assert.equal(output.shadowV3.historyPolicy,'EXCLUDE_FROM_BASELINE_AND_DELTAS');assert.equal(output.shadowV3.persistence,'EPHEMERAL_NOT_PERSISTED');assert.equal(output.shadowV3.liveRoutingEligible,false);
 assert.equal(output.shadowV3.result.metadata.engineVersion,'RESEARCH_V02_PROVISIONAL');assert.equal(output.shadowV3.result.metadata.certificationStatus,'PROVISIONAL_WAIVED');assert.equal(output.shadowV3.result.metadata.sourceCaptures[0].retrievedLater,true);assert.equal(output.shadowV3.provenance_and_waivers.source_captures[0].retrieved_later,true);assert.equal(output.shadowV3.provenance_and_waivers.masked_cells.count,2);assert.equal(output.shadowV3.routing_eligibility,'SHADOW_ONLY');assert.equal(output.shadowV3.maskedCellRefs.length,2);assert.ok(output.shadowV3.result.metadata.caveats.some(x=>x.includes('SBI_Q3_NIM_1BP_FLAG')));assert.equal(getEngineEntryV3('sector.banking')?.verificationGate,'OWNER_LOCKED_V3');assert.equal(getV3ProvisionalCertification('sector.banking')?.shadowRoutingEligibility,'SHADOW_ONLY');
 assert.ok(!('snapshotRef' in output.shadowV3));
});
test('shadow errors never fallback to V1 and non-shadow execution is rejected',()=>{
 const api=new EngineApiAdapter();assert.throws(()=>api.executeBankingV3Shadow({executionScope:'LIVE' as 'LOCAL_SHADOW_ONLY',requestId:'bad',input}),/shadow-only/);
 assert.throws(()=>api.executeBankingV3Shadow({executionScope:'LOCAL_SHADOW_ONLY',requestId:'bad',input:{...input,values:{...input.values,nim:2.98}}}),/selects 2.99/);
});
test('AU waiver remains shadow-only and no masked cells become zero',()=>{
 const req:BankingV3Input={...input,issuer:'AU_SFB',quarter:'Q3FY26',nimBasis:'ISSUER_REPORTED',values:{...input.values,roe:14.3,bookValuePerShare:255,casa:null,growth:null,nim:5.7},maskReasons:{casa:'Not reported',growth:'Not reported'}};
 const out=new EngineApiAdapter().executeBankingV3Shadow({executionScope:'LOCAL_SHADOW_ONLY',requestId:'au-shadow',input:req});assert.equal(out.shadowV3.result.metadata.waiver,'AU_Q3_COVERAGE_WAIVER');assert.deepEqual(out.shadowV3.maskedCellRefs.map(x=>x.field),['casa','growth']);assert.equal(out.shadowV3.result.pillars.funding,null);
});
test('withheld shadow stays withheld even when V1 completes',()=>{
 const missing={...input,values:{...input.values,roa:null},maskReasons:{...input.maskReasons,roa:'Unavailable'}};
 const out=new EngineApiAdapter().executeBankingV3Shadow({executionScope:'LOCAL_SHADOW_ONLY',requestId:'withheld',input:missing});
 assert.equal(out.baselineV1.state,'COMPLETED');assert.equal(out.shadowV3.result.state,'WITHHELD');assert.equal(out.shadowV3.result.composite,null);assert.equal(out.shadowV3.provenance_and_waivers.masked_cells.count,3);
});
