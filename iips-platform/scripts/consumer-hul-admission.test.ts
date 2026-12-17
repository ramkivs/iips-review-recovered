import assert from 'node:assert/strict';
import test from 'node:test';
import {derive, buildRecord} from './consumer-hul-admission';

const rows = [2023,2024,2025,2026].map((year,i)=>({
  fiscalYear:`FY${year-1}-${year%100}`,periodEnd:`${year}-03-31`,pdfPage:i+1,sha256:'fixture',externalRef:'test',
  operatorCarryovers:[], values:{REVENUE_FROM_OPERATIONS:100+10*i,PROFIT_BEFORE_TAX:7+i,
    FINANCE_COSTS:1,DEPRECIATION_AND_AMORTISATION:2},
}));
test('three complete years; missing and mixed periods refuse',()=>{
  const series=rows.slice(0,3);
  const metrics=derive(series,'FY2024-25');
  assert.equal(metrics.marginResilience,1);
  assert.equal(metrics.ebitdaMargin,10);
  assert.throws(()=>derive(series.slice(1),'FY2024-25'));
  assert.throws(()=>derive(rows,'FY2025-26'));
  assert.throws(()=>derive([{...rows[3],values:{}}],'FY2025-26'));
});
test('post-demerger record cannot score growth or historical resilience',()=>{
  const sources=rows.slice(-1);
  const metrics=derive(sources,'FY2025-26');
  assert.deepEqual(metrics,{ebitdaMargin:10});
  const draft={recordId:'test',fy:'FY2025-26',scope:'test',screenDigest:'fixture',sources,metrics,withheld:{}};
  const local={...draft,segment:'staples',businessModel:'multi-brand'};
  const record=buildRecord(local);
  assert.deepEqual(record,buildRecord(local));
  assert.equal(record.gateCounted,false);
  assert.equal(record.validation.sourceValuesRechecked,false);
  assert.equal('reviewer' in record,false);
  assert.throws(()=>buildRecord({...local,metrics:{ebitdaMargin:11}}),/Derived inputs changed/);
});
