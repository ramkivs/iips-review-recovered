import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HDFC_LOCAL_PILOT} from './local_hdfc_q2_score';
import {runLocalQuarterlyBanking} from './local_quarterly_banking_path';
const holding={active:true,isin:'INE040A01034'};
test('fixed HDFC inputs qualify locally and use unchanged frozen scorer',()=>{
 const r=runLocalQuarterlyBanking(holding);assert.equal(r.state,'LOCAL_PROVISIONAL');
 if(r.state!=='LOCAL_PROVISIONAL')return;
 assert.equal(r.contract,'LOCAL_QUARTERLY_NOT_ANNUAL_W10_W11');assert.equal(r.score.composite,69.6);
 assert.equal(r.score.pillars['asset-quality'],82.5);assert.equal(r.score.pillars.growth,50);
 assert.equal(r.score.ratios.find(x=>x.id==='BM-001')?.value,1.78);
});
test('rejects inactive, wrong, missing, malformed, or conflicting identity',()=>{
 for(const h of [{active:false,isin:holding.isin},{active:true,isin:'INE009A01021'},{active:true,symbol:'HDFCBANK'},
  {active:true,isin:holding.isin,securityIdentity:{}},{active:true,isin:holding.isin,securityIdentity:{isin:'INE009A01021'}}]){
  const r=runLocalQuarterlyBanking(h);assert.equal(r.state,'WITHHELD');assert.equal(r.score,null);
 }
 assert.equal(runLocalQuarterlyBanking({active:true,securityIdentity:{isin:' ine040a01034 '}}).state,'LOCAL_PROVISIONAL');
});
test('invalid quarter, basis, ratio, date or omitted input never returns a score',()=>{
 const modified=(i:number,patch:object)=>({...HDFC_LOCAL_PILOT,ratios:HDFC_LOCAL_PILOT.ratios.map((r,j)=>j===i?{...r,...patch}:r)});
 for(const p of [{...HDFC_LOCAL_PILOT,scope:'CONSOLIDATED'}, {...HDFC_LOCAL_PILOT,asOfEod:'2026-12-14'},
  {...HDFC_LOCAL_PILOT,ratios:HDFC_LOCAL_PILOT.ratios.slice(1)},modified(2,{basis:'REPORTED_NIM_TOTAL_ASSETS'}),
  modified(0,{dateEvidence:'2026-12-14'}),modified(5,{value:2})]){
  const r=runLocalQuarterlyBanking(holding,p);assert.equal(r.state,'WITHHELD');assert.equal(r.score,null);
 }
});
test('fictional corrected reported ratio changes the score without modifying original',()=>{
 const p={...HDFC_LOCAL_PILOT,ratios:HDFC_LOCAL_PILOT.ratios.map(r=>r.id==='BM-001'?{...r,value:1.9}:r)};
 const r=runLocalQuarterlyBanking(holding,p);assert.equal(r.state,'LOCAL_PROVISIONAL');
 if(r.state==='LOCAL_PROVISIONAL')assert.notEqual(r.score.composite,69.6);
 assert.equal(HDFC_LOCAL_PILOT.ratios[0]!.value,1.78);
});
