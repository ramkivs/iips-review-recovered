import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HDFC_LOCAL_PILOT,localHdfcQ2Score} from './local_hdfc_q2_score';
import {prepareQuarterlyBanking} from '../../iips-platform/src/investment/quarterly-banking';

test('personal provisional score uses the eight reported ratios unchanged and frozen engine',()=>{
 const r=localHdfcQ2Score(HDFC_LOCAL_PILOT);assert.equal(r.status,'LOCAL_PROVISIONAL_ONLY');assert.equal(r.composite,69.6);
 assert.equal(r.pillars.profitability,73.5);assert.equal(r.pillars['asset-quality'],82.5);assert.equal(r.pillars['funding-quality'],60);assert.equal(r.pillars['capital-strength'],85);
 for(const p of ['growth','operating-efficiency','valuation'] as const)assert.equal(r.pillars[p],50);
 assert.equal(r.ratios.find(x=>x.id==='BM-001')!.value,1.78);assert.equal(r.ratios.find(x=>x.id==='BM-002')!.value,13.5);assert.equal(r.ratios.find(x=>x.id==='BM-003')!.value,3.32);
 assert.ok(r.caveats.some(x=>x.includes('UNVALIDATED_FOR_INTERIM')));assert.ok(r.caveats.some(x=>x.includes('not dissemination')));
 assert.equal(prepareQuarterlyBanking(HDFC_LOCAL_PILOT).code,'QUARTERLY_PATH_DISABLED');
});
test('refuses wrong scope, cutoff, quarter, missing or duplicated data',()=>{
 assert.throws(()=>localHdfcQ2Score({...HDFC_LOCAL_PILOT,scope:'CONSOLIDATED'}));
 assert.throws(()=>localHdfcQ2Score({...HDFC_LOCAL_PILOT,asOfEod:'2026-12-14'}));
 assert.throws(()=>localHdfcQ2Score({...HDFC_LOCAL_PILOT,periodEnd:'2026-06-30'}));
 assert.throws(()=>localHdfcQ2Score({...HDFC_LOCAL_PILOT,ratios:HDFC_LOCAL_PILOT.ratios.slice(1)}));
 assert.throws(()=>localHdfcQ2Score({...HDFC_LOCAL_PILOT,ratios:[...HDFC_LOCAL_PILOT.ratios.slice(0,7),HDFC_LOCAL_PILOT.ratios[0]!] }));
});
test('refuses post-cutoff and invalid dates, wrong basis and inverted displayed ratios',()=>{
 const modify=(i:number,patch:object)=>({...HDFC_LOCAL_PILOT,ratios:HDFC_LOCAL_PILOT.ratios.map((r,j)=>i===j?{...r,...patch}:r)});
 assert.throws(()=>localHdfcQ2Score(modify(0,{dateEvidence:'2026-12-14'})));
 assert.throws(()=>localHdfcQ2Score(modify(0,{dateEvidence:'2026-02-30'})));
 assert.throws(()=>localHdfcQ2Score(modify(2,{basis:'REPORTED_NIM_TOTAL_ASSETS'})));
 assert.throws(()=>localHdfcQ2Score(modify(5,{value:2})));
});
