import {test} from 'node:test';
import assert from 'node:assert/strict';
import {METHODOLOGY_STATUS,PILOT_EOD,PILOT_STATUS,REVIEW_VALUES,runHdfcQ2QuarantinedW11} from './hdfc_q2_pilot_w11_harness';

test('bounded current-EOD pilot maps six reported measures through actual annual W10/W11 and refuses scoring',()=>{
 const r=runHdfcQ2QuarantinedW11();
 assert.equal(r.status,PILOT_STATUS);assert.equal(r.methodology,METHODOLOGY_STATUS);assert.equal(r.eod,PILOT_EOD);
 assert.equal(r.qualification.periodEnd,null);assert.equal(r.qualification.engines[0]!.state,'NOT_QUALIFIED');
 assert.deepEqual(r.execution.executions,[]);assert.equal(r.executionsAttempted,0);
 assert.deepEqual(r.execution.refusals.map(x=>x.code),['QUALIFICATION_NOT_QUALIFIED']);
 assert.equal(REVIEW_VALUES.find(v=>v.metricId==='BM_NIM')!.value,3.32);
 assert.ok(REVIEW_VALUES.find(v=>v.metricId==='BM_CASA')!.basis.includes('end of period'));
});
