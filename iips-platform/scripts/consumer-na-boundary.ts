/** Read-only diagnostic: engine pillar NA is not a record-level applicability decision. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
const pin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
const fields=['ebitdaMargin','roic','revenueGrowth','priceContribution','marginResilience','debtEbitda','peRatio'] as const;
export function examine(bytes:Buffer){
 if(createHash('sha256').update(bytes).digest('hex')!==pin)throw Error('Pool pin mismatch');
 const p=JSON.parse(bytes.toString('utf8')) as {gateCounted:boolean;frozen:boolean;observations:{recordId:string;segment:string;metrics:Record<string,number>}[]};
 if(p.gateCounted!==false||p.frozen!==false||!Array.isArray(p.observations)||p.observations.length!==14||new Set(p.observations.map(r=>r.recordId)).size!==14)throw Error('Unexpected candidate population');
 const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
 const records=p.observations.map(r=>{
  const score=engine.score({segment:r.segment,...r.metrics} as ConsumerInput);
  const missingFields=fields.filter(f=>!Object.hasOwn(r.metrics,f));
  return {recordId:r.recordId,presentFields:fields.filter(f=>Object.hasOwn(r.metrics,f)),missingFields,
   enginePillarNotApplicable:score.notApplicable,
   structuralCapitalEfficiency:score.notApplicable.includes('capital-efficiency'),
   genuineRecordNaDecision:null};
 });
 const counts=Object.fromEntries(fields.map(f=>[f,records.filter(r=>r.missingFields.includes(f)).length]));
 return {schema:'consumer-na-boundary/1',status:'REVIEW_ONLY',poolSha256:pin,population:records.length,
  structuralPillarNaCount:records.filter(r=>r.structuralCapitalEfficiency).length,missingFieldCounts:counts,records,
  genuineRecordNaVerified:null,gateCounted:false,frozen:false,
  limitations:['A pillar NA from the engine is not a sealed input-level genuine NA decision.',
   'Missing from candidate metrics means absent, not proved genuinely not applicable.',
   'The plan mentions a real-observation genuine NA but also notes the structural capital-efficiency pillar is not a family; whether that pillar satisfies the requirement is not decided here.',
   'No PDF bytes, source applicability, or independence were verified.']};
}
if(require.main===module){
 const bytes=readFileSync(resolve(__dirname,'../../handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json'));
 console.log(JSON.stringify(examine(bytes),null,2));
}
