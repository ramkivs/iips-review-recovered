import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HDFC_LOCAL_PILOT,localHdfcQ2Score,type LocalPilot} from './local_hdfc_q2_score';

/** Alternative displayed presentation precision; values are manually transcribed,
 * not independently authenticated exchange bytes or a historical availability proof. */
const presentation:Record<string,number>={'BM-001':1.78,'BM-002':13.5,'BM-003':3.32,'BM-004':32,'BM-005':1.1,'BM-006':0.4,'BM-014':17.1,'BM-015':18.9};
function withValues(values:Record<string,number>):LocalPilot {
 return {...HDFC_LOCAL_PILOT,ratios:HDFC_LOCAL_PILOT.ratios.map(r=>({...r,value:values[r.id]??r.value}))};
}
test('presentation displayed precision produces identical frozen bands and score for this Q2 pilot',()=>{
 const original=localHdfcQ2Score(HDFC_LOCAL_PILOT),rounded=localHdfcQ2Score(withValues(presentation));
 assert.deepEqual(rounded.pillars,original.pillars);assert.equal(rounded.composite,69.6);
 assert.equal(rounded.ratios.find(r=>r.id==='BM-004')?.value,32);
});
test('a value across a threshold changes the score, so the result does not prove general precision safety',()=>{
 const original=localHdfcQ2Score(HDFC_LOCAL_PILOT),changed=localHdfcQ2Score(withValues({...presentation,'BM-005':0.99}));
 assert.equal(original.pillars['asset-quality'],82.5);assert.equal(changed.pillars['asset-quality'],90);
 assert.notEqual(changed.composite,original.composite);
});
test('the presentation precision scenario does not weaken the EOD and standalone guards',()=>{
 const p=withValues(presentation);
 assert.throws(()=>localHdfcQ2Score({...p,scope:'CONSOLIDATED'}));
 assert.throws(()=>localHdfcQ2Score({...p,ratios:p.ratios.map((r,i)=>i===0?{...r,dateEvidence:'2026-12-14'}:r)}));
});
