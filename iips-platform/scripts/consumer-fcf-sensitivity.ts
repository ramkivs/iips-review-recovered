/** Read-only Consumer FCF-yield proposal; computes hypothetical pillar scores, not issuer yields. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
const root=resolve(__dirname,'../..');
const path=resolve(root,'docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json');
const bytes=readFileSync(path);
if(createHash('sha256').update(bytes).digest('hex')!=='c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703')throw new Error('Frozen dataset byte pin mismatch');
const dataset=JSON.parse(bytes.toString());
const candidate=dataset.candidate;
if(candidate.candidateDigest!=='1f73fc9f53c7645e1e506ef7310caadcdf7b049524a2eb0f97a6394eb70699cf'||candidate.observations.length!==14)throw new Error('Unexpected candidate');
const cal=loadConsumerCalibrationV3();const engine=new ConsumerScoreEngineV3(cal);
function round(x:number):number {const n=x*10;const f=Math.floor(n);return (n-f===.5?(f%2===0?f:f+1):Math.round(n))/10;}
const names={quality:'quality',growth:'growth',risk:'risk',profitability:'profitability',capitalEfficiency:'capital-efficiency',valuation:'valuation'} as const;
const rows=candidate.observations.map((o:any)=>{
 const current=engine.score({segment:o.segment,businessModel:o.businessModel,...o.metrics} as ConsumerInput);
 if(current.composite!==o.composite)throw new Error(`Baseline replay mismatch: ${o.recordId}`);
 const weights=cal.segments[o.segment as keyof typeof cal.segments].weights;
 let numerator=0,denominator=0;
 for(const key of Object.keys(names) as (keyof typeof names)[]){
  if(key==='capitalEfficiency'||current.notApplicable.includes(names[key]))continue;
  numerator+=current.pillars[key]*weights[key];denominator+=weights[key];
 }
 const baseline=round(numerator/denominator);
 if(baseline!==o.composite)throw new Error(`Baseline calculation mismatch: ${o.recordId}`);
 const scores=Object.fromEntries([40,60,75,90].map(s=>[String(s),round((numerator+s*weights.capitalEfficiency)/(denominator+weights.capitalEfficiency))]));
 return {recordId:o.recordId,segment:o.segment,baseline:o.composite,applicableWeight:denominator,scenarioComposite:scores};
});
console.log(JSON.stringify({schema:'consumer-fcf-yield-sensitivity/1',status:'HYPOTHETICAL_NOT_ADMITTED',frozenDatasetSha256:createHash('sha256').update(bytes).digest('hex'),candidateDigest:candidate.candidateDigest,asOf:candidate.observationAsOf,proposal:{bands:[{condition:'yield < 0',score:40},{condition:'0 <= yield < 3',score:60},{condition:'3 <= yield <= 6',score:75},{condition:'yield > 6',score:90}],capitalEfficiencyWeight:0.1,source:'Energy ladder used as an illustrative Consumer proposal, not an approved Consumer calibration',missing:'No FCF pillar when required inputs unavailable'},limitations:['Columns are hypothetical band-score scenarios, not observed issuer yields or predictions.','All existing metrics and pillar eligibility are held fixed; applicability renormalisation follows current v3 engine.','Baseline historical admission qualifications, live freshness and corporate-action constraints remain in force.'],rows},null,2));
