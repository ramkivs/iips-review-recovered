/** Read-only mathematical checks for adjudication; synthetic cases explicitly labelled. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import {loadConsumerCalibration} from '../src/sector-engines/consumer/calibration/ConsumerCalibration';
import {ConsumerScoreEngine} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngine';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
const root=resolve(__dirname,'../..'),p=resolve(root,'docs/integration/artifacts/w11-de-2026-12-04/consumer-e06-frozen-dataset.json');
const bytes=readFileSync(p);if(createHash('sha256').update(bytes).digest('hex')!=='c6189de0fe2df720d38b5d0f543405746eb7ca0d73f5af0400c2a1e21d9a9703')throw Error('frozen bytes changed');
const d=JSON.parse(bytes.toString());const cal=loadConsumerCalibrationV3();const engine=new ConsumerScoreEngineV3(cal);
const band=(id:string,x:number)=>(engine as any).band(id,x) as number;
type Rule=(string|number)[];
function independent(rules:Rule[],x:number){for(const r of rules){if(r[0]==='gt'&&x>Number(r[1]))return Number(r[2]);if(r[0]==='lt'&&x<Number(r[1]))return Number(r[2]);if(r[0]==='range'&&x>=Number(r[1])&&x<=Number(r[2]))return Number(r[3]);}throw Error('not covered');}
const partitions=Object.entries(cal.bandScores).map(([family,unknownRules])=>{const rules=unknownRules as Rule[];const cuts=[...new Set(rules.flatMap(r=>r.slice(1,-1).filter(x=>typeof x==='number') as number[]))].sort((a,b)=>a-b);const vals=[cuts[0]!-100,...cuts.flatMap((c,i)=>[c,...(i<cuts.length-1?[(c+cuts[i+1]!)/2]:[])]),cuts[cuts.length-1]!+100];const checks=vals.map(x=>({x,independent:independent(rules,x),actual:band(family,x)}));return {family,cuts,checks,allMatch:checks.every(x=>x.independent===x.actual),rungs:[...new Set(checks.map(x=>x.actual))].sort((a,b)=>a-b)};});
const base={segment:'staples',businessModel:'branded',ebitdaMargin:18,revenueGrowth:8,priceContribution:55,marginResilience:.7,debtEbitda:1.2,peRatio:42,roic:12};
const score=(input:any,e=engine)=>e.score(input as ConsumerInput);
const roicScenario=[12,45].map(roic=>({roic,newRung:band('CM-005-roic',roic),oldGrowthRung:band('CM-002-revenue-growth',roic),newProfitability:score({...base,roic}).pillars.profitability}));
const real=d.candidate.observations.filter((r:any)=>r.issuer==='ASIAN_PAINTS').map((r:any)=>{const inp={segment:r.segment,businessModel:r.businessModel,...r.metrics};const out=score(inp);const roic=r.metrics.roic,ebitda=r.metrics.ebitdaMargin;const old=band('CM-002-revenue-growth',roic),now=band('CM-005-roic',roic);return {recordId:r.recordId,ebitdaMargin:ebitda,roic,oldRung:old,newRung:now,newProfitability:out.pillars.profitability,oldCounterfactualProfitability:Math.round((band('CM-001-ebitda-margin',ebitda)*.7+old*.3)*10)/10,sourceMatch:'43/43 locked source arithmetic; not full record audit'};});
const alt=structuredClone(cal);(alt.bandScores as Record<string,unknown>)['CM-009-valuation']=structuredClone(cal.bandScores['CM-003-leverage']);const oldEngine=new ConsumerScoreEngineV3(alt);
const fullOld1=score({...base,peRatio:1},oldEngine),fullOld40=score({...base,peRatio:40},oldEngine);
const sparseOld1=score({segment:'staples',businessModel:'branded',peRatio:1},oldEngine),sparseOld40=score({segment:'staples',businessModel:'branded',peRatio:40},oldEngine);
const noEffect=['fcfYield','brandLoyalty'].map(field=>{const a=score({...base,[field]:-100}),b=score({...base,[field]:100});return {field,unchanged:JSON.stringify(a)===JSON.stringify(b),scores:[a.composite,b.composite]};});
const mappingFields=['revenueGrowth','priceContribution','brandLoyalty','marginResilience','fcfYield','ebitdaMargin','debtEbitda','peRatio','roic'];
const v1Engine=new ConsumerScoreEngine(loadConsumerCalibration());
const v1Availability=d.candidate.observations.map((r:any)=>{
 const input={segment:r.segment,businessModel:r.businessModel,...r.metrics};let outcome:string;
 try{outcome='SCORED: '+v1Engine.score(input as ConsumerInput).composite;}catch(e){outcome='REFUSED: '+(e instanceof Error?e.message:String(e));}
 return {recordId:r.recordId,missingV1Fields:mappingFields.filter(f=>!Object.hasOwn(r.metrics,f)),outcome};
});
const result={schema:'consumer-v3-exit-extra/1',datasetSha256:createHash('sha256').update(bytes).digest('hex'),partitionAnalysis:partitions,roicScenario,realAsianPaints:real,residualBound:{scope:'Synthetic historical-binding simulation using current v3 renormalisation; NOT an archived historical run and not proof original 3.0 figure used identical eligibility.',oldLeverageBandsAtPe1And40:{fullPillars:[fullOld1.composite,fullOld40.composite],fullDifference:Math.abs(fullOld1.composite-fullOld40.composite),valuationOnly:[sparseOld1.composite,sparseOld40.composite],valuationOnlyDifference:Math.abs(sparseOld1.composite-sparseOld40.composite)},noEffect},v1Availability};
console.log(JSON.stringify(result,null,2));
