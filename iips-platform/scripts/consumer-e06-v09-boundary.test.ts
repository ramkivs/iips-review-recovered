/** Contract boundary only: synthetic data are not gate evidence. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {e06Shortfalls,OBSERVATION_FLOORS} from './lib/w11deGate';
const floor=OBSERVATION_FLOORS.find(f=>f.engineId==='sector.consumer');
test('Consumer E-06 aggregate predicate does not test which side of a P/E threshold is exercised',()=>{
 const hypothetical={realIssuerObservations:12,datasetDigest:'synthetic-digest',evidencePath:'synthetic-only',
  bandFamiliesExercised:7,fiscalYears:2,segments:['staples','discretionary','retailer','restaurant'],
  derivationsExercised:['MARGIN_RESILIENCE_INDEX'],estimatedObservations:0,auditSamplePercent:25,auditAgreementPercent:100};
 // No actual records, metrics, sources or scores are supplied; this test is deliberately not a gate pass.
 assert.deepEqual(e06Shortfalls('sector.consumer',floor,hypothetical),[]);
 assert.equal(e06Shortfalls('sector.consumer',floor,{...hypothetical,bandFamiliesExercised:6}).some(x=>x.includes('band families')),true);
 assert.equal(e06Shortfalls('sector.consumer',floor,{...hypothetical,auditSamplePercent:0}).some(x=>x.includes('audit sample')),true);
});
