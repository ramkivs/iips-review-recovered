/** Read-only, candidate-pinned technical observations for Consumer V-01..V-13; not a gate writer. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import {CERTIFIED_ENGINES_V3} from '../src/integration/EngineRegistry';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
const root=resolve(__dirname,'../..');
const file=resolve(root,'docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json');
const buf=readFileSync(file);const sha=(s:Buffer|string)=>createHash('sha256').update(s).digest('hex');
if(sha(buf)!=='c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703')throw Error('Frozen dataset pin mismatch');
const data=JSON.parse(buf.toString()),candidate=data.candidate;
if(candidate.candidateDigest!=='1f73fc9f53c7645e1e506ef7310caadcdf7b049524a2eb0f97a6394eb70699cf'||candidate.observations.length!==14)throw Error('Candidate binding mismatch');
const calibration=loadConsumerCalibrationV3(),engine=new ConsumerScoreEngineV3(calibration);
const fieldFor:Record<string,string>={'CM-001-ebitda-margin':'ebitdaMargin','CM-002-revenue-growth':'revenueGrowth','CM-003-leverage':'debtEbitda','CM-005-roic':'roic','CM-006-pricing-power':'priceContribution','CM-008-margin-resilience':'marginResilience','CM-009-valuation':'peRatio'};
type Rule=(string|number)[];
// A separate interpreter of the published ordered rules; original score engine is also invoked independently.
function expected(rules:Rule[],v:number):number {
 for(const r of rules){if((r[0]==='gt'&&v>Number(r[1]))||(r[0]==='lt'&&v<Number(r[1])))return Number(r[2]);
  if(r[0]==='range'&&v>=Number(r[1])&&v<=Number(r[2]))return Number(r[3]);}
 throw Error('No expected rung for '+v);
}
const actual=(id:string,v:number):number=>(engine as unknown as {band:(id:string,v:number)=>number}).band(id,v);
const rows=candidate.observations.map((r:any)=>{const result=engine.score({segment:r.segment,businessModel:r.businessModel,...r.metrics} as ConsumerInput);return {recordId:r.recordId,segment:r.segment,metrics:r.metrics,recorded:r.composite,...result,baselineMatch:result.composite===r.composite};});
if(!rows.every((r:any)=>r.baselineMatch))throw Error('Candidate replay mismatch');
const coverage=Object.entries(fieldFor).map(([family,field])=>{
 const rules=(calibration.bandScores as Record<string,Rule[]>)[family];if(!rules)throw Error('Missing family');
 const thresholds=[...new Set(rules.flatMap(r=>r.slice(1,-1).filter(x=>typeof x==='number') as number[]))].sort((a,b)=>a-b);
 const observations=rows.filter((r:any)=>Number.isFinite(r.metrics[field])).map((r:any)=>({recordId:r.recordId,value:r.metrics[field] as number,band:actual(family,r.metrics[field])}));
 const boundaries=thresholds.map(t=>{
  const tested=[t-1e-6,t,t+1e-6].map(v=>({input:v,expected:expected(rules,v),actual:actual(family,v)}));
  return {threshold:t,tested,match:tested.every(z=>z.expected===z.actual),crossing:observations.some((o:any)=>o.value<t)&&observations.some((o:any)=>o.value>t)};
 });
 const possible=[...new Set(rules.map(r=>Number(r[r.length-1])))].sort((a,b)=>a-b);
 const actualRungs=[...new Set(observations.map((r:any)=>r.band))].sort((a,b)=>Number(a)-Number(b));
 // Search for transitions by bisection around each declared threshold. This only proves tested regions.
 const bisections=thresholds.map((t,i)=>{
  let lo=i===0?t-1:(thresholds[i-1]!+t)/2,hi=i===thresholds.length-1?t+1:(t+thresholds[i+1]!)/2;
  const left=actual(family,lo),right=actual(family,hi);if(left===right)return {threshold:t,error:'no change in bracket'};
  for(let n=0;n<60;n++){const mid=(lo+hi)/2;if(actual(family,mid)===left)lo=mid;else hi=mid;}
  return {threshold:t,left,right,transition:(lo+hi)/2,within1e6:Math.abs((lo+hi)/2-t)<=1e-6};
 });
 return {family,field,possibleRungs:possible,observedRungs:actualRungs,observations,boundaries,bisections,crossed:boundaries.filter(b=>b.crossing).map(b=>b.threshold)};
});
const segments=Object.entries(calibration.segments).map(([segment,v])=>({segment,weightSum:Object.values(v.weights).reduce((a,b)=>a+Number(b),0),weights:v.weights}));
const models=['branded','retailer','restaurant','dtc','multi-brand'];
const selectorMatrix=segments.flatMap(({segment})=>models.map(businessModel=>{const result=engine.score({segment,businessModel,ebitdaMargin:18,revenueGrowth:8,priceContribution:55,marginResilience:.7,debtEbitda:1.2,peRatio:42,roic:12} as ConsumerInput);return {segment,businessModel,composite:result.composite,finite:Number.isFinite(result.composite)};}));
const reg=CERTIFIED_ENGINES_V3.find(r=>r.engineId==='sector.consumer');
const hul=rows.find((r:any)=>r.recordId==='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31');
// Reproduce from emitted rounded pillars, never call missing input a genuine record-level NA.
const weights=calibration.segments.staples.weights;const active=[['quality',weights.quality],['growth',weights.growth],['risk',weights.risk],['profitability',weights.profitability],['capital-efficiency',weights.capitalEfficiency],['valuation',weights.valuation]] as const;
const keys:Record<string,string>={'capital-efficiency':'capitalEfficiency'};
const contributions=active.filter(([n,w])=>w!==0&&!hul.notApplicable.includes(n)).map(([n,w])=>({name:n,weight:w,score:hul.pillars[keys[n]??n]}));
const weightSum=contributions.reduce((a,x)=>a+x.weight,0),weightedSum=contributions.reduce((a,x)=>a+x.weight*x.score,0);
console.log(JSON.stringify({schema:'consumer-v3-adjudication-probe/1',datasetSha256:sha(buf),candidateDigest:candidate.candidateDigest,
 calibrationSha256:sha(readFileSync(resolve(root,'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json'))),
 posture:{governance:calibration.governance,registryEntry:reg??null},rows,coverage,segments,selectorMatrix,hulRenormalisation:{recordId:hul.recordId,notApplicable:hul.notApplicable,contributions,weightSum,weightedSum,unroundedComposite:weightedSum/weightSum,reportedComposite:hul.composite},
 limitations:['Read-only observations, not gate adjudication or proof of full independence.','Bisections and boundary probes are local tests, not exhaustive proof of no undeclared switch points.','Engine reports structural or missing-input pillar NA; this does not imply genuine record-level NOT_APPLICABLE.','V-08 and V-09 evaluate real-data rung/threshold coverage separately from E-06 populated-family count.']},null,2));
