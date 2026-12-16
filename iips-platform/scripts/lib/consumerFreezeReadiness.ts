/** Consumer E-06 preflight. No file I/O, no seal and no verification-state mutation.
 * Local candidate counts are NOT admitted observations. In particular this helper intentionally
 * does not call the Hospitality-only freeze builder and cannot manufacture independent audit results. */
import {OBSERVATION_FLOORS,e06Shortfalls} from './w11deGate';
import type {Candidate} from './consumerRecordAudit';
const fields=new Set(['ebitdaMargin','revenueGrowth','debtEbitda','roic','priceContribution','marginResilience','peRatio']);
const allowed=new Set(['staples','discretionary','luxury','retailer','restaurant','dtc']);
export function consumerFreezeReadiness(records:readonly Candidate[], replayedResilience:boolean) {
 if(new Set(records.map(r=>r.recordId)).size!==records.length)throw Error('Duplicate record ID');
 for(const r of records){
  if(!r.recordId.startsWith('sector.consumer:')||!allowed.has(r.segment))throw Error('Invalid Consumer candidate');
  for(const [k,v] of Object.entries(r.metrics))if(!fields.has(k)||!Number.isFinite(v))throw Error(`Invalid metric ${k}`);
 }
 const families=new Set(records.flatMap(r=>Object.keys(r.metrics)));
 const segments=[...new Set(records.map(r=>r.segment))].sort();
 const years=[...new Set(records.map(r=>r.fiscalYear))].sort();
 const models=[...new Set(records.map(r=>r.businessModel))].sort();
 const floor=OBSERVATION_FLOORS.find(f=>f.engineId==='sector.consumer');
 const projection={realIssuerObservations:records.length,bandFamiliesExercised:families.size,fiscalYears:years.length,
  segments,derivationsExercised:replayedResilience?['MARGIN_RESILIENCE_INDEX']:[],
  evidencePath:'candidate-only',auditSamplePercent:0,auditAgreementPercent:0};
 const gateShortfalls=e06Shortfalls('sector.consumer',floor,projection);
 return {status:'NOT_READY' as const,observations:records.length,families:families.size,segments,years,models,
  structuralProjectionShortfalls:gateShortfalls,additionalUnresolved:[
   'Candidate labels and inputs not independently admitted; replay is not a source audit.',
   'Zero estimates not verified; generic e06Shortfalls defaults missing estimate count to zero.',
   'Consumer-specific independent audit and verifiable freeze builder not yet implemented.',
   'Genuine NA and business model plan-versus-executor reconciliation remains open.'
  ],gateCounted:false,frozen:false,canFreeze:false};
}
