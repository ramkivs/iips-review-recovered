// Read-only component comparison: never supplies v1-only brand loyalty or FCF yield.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {ConsumerScoreEngine} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngine';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibration} from '../src/sector-engines/consumer/calibration/ConsumerCalibration';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
const root=resolve(__dirname,'../..');
const read=(p:string)=>readFileSync(resolve(root,p));
const hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
const path='docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json';
const bytes=read(path), sha=hash(bytes);
if(sha!=='c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703')throw Error('Unexpected frozen hash');
const v1=new ConsumerScoreEngine(loadConsumerCalibration()),v3=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
const fields=[['ebitdaMargin','CM-001-ebitda-margin','CM-001-ebitda-margin'],['revenueGrowth','CM-002-revenue-growth','CM-002-revenue-growth'],['priceContribution','CM-006-pricing-power','CM-006-pricing-power'],['marginResilience','CM-008-margin-resilience','CM-008-margin-resilience'],['debtEbitda','CM-003-leverage','CM-003-leverage'],['roic','CM-002-revenue-growth','CM-005-roic'],['peRatio','CM-003-leverage','CM-009-valuation']] as const;
const rows=JSON.parse(bytes.toString()).candidate.observations.map((r:any)=>{
 const metrics=r.metrics as Record<string,number>;const components=fields.flatMap(([field,a,b])=>{
 const x=metrics[field];if(typeof x!=='number'||!Number.isFinite(x))return [];
 const one=(v1 as any).band(a,x) as number,three=(v3 as any).band(b,x) as number;
 return [{field,input:x,v1Family:a,v3Family:b,v1:one,v3:three,delta:three-one}];});
 // Explicit allowlist: no v1-only fields are read or sent to either engine.
 const shared=Object.fromEntries(fields.flatMap(([f])=>Number.isFinite(metrics[f])?[[f,metrics[f]]]:[]));
 const result=v3.score({segment:r.segment,businessModel:r.businessModel,...shared} as ConsumerInput);
 const both=components.some(c=>c.field==='ebitdaMargin')&&components.some(c=>c.field==='roic');
 const oldP=both?Math.round((components.find(c=>c.field==='ebitdaMargin')!.v1*.7+components.find(c=>c.field==='roic')!.v1*.3)*10)/10:null;
 return {recordId:r.recordId,segment:r.segment,components,pillars:{v3:result.pillars,notApplicable:result.notApplicable,v1Growth:components.find(c=>c.field==='revenueGrowth')?.v1??null,v1Risk:components.find(c=>c.field==='debtEbitda')?.v1??null,v1Valuation:components.find(c=>c.field==='peRatio')?.v1??null,v1ProfitabilityComparable:oldP},limitations:'No v1 quality or composite computed; v3 zero placeholders identified by notApplicable.'};
});
const all=rows.flatMap((r:any)=>r.components.map((c:any)=>({recordId:r.recordId,...c})));
const summaries=fields.map(([field])=>{const xs=all.filter((c:any)=>c.field===field);return {field,count:xs.length,equal:xs.filter((x:any)=>x.delta===0).length,higher:xs.filter((x:any)=>x.delta>0).length,lower:xs.filter((x:any)=>x.delta<0).length};});
console.log(JSON.stringify({schema:'consumer-v12-shared-components/1',datasetSha256:sha,v1CalibrationSha256:hash(read('iips-platform/src/sector-engines/consumer/consumer-calibration-1.0.0.json')),v3CalibrationSha256:hash(read('iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json')),summary:summaries,rows},null,2));
