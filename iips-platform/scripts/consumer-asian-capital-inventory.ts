/** Read-only reconstruction after matched Windows supplement verification; no source rehash or freeze. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {correctedPool} from './consumer-asian-correction';
import {replay} from './consumer-asian-capital';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const pins=['76a6523854b095927b83018a5cfdc7e0bc3d05264a58a017af29ca95976451a3','959d102261ea709c3f41a8ca87e3ebbac58277aced576ac45a2b1ee3d6b58035'];
const fields:Record<string,string>={ebitdaMargin:'CM-001-ebitda-margin',revenueGrowth:'CM-002-revenue-growth',
 debtEbitda:'CM-003-leverage',roic:'CM-005-roic',priceContribution:'CM-006-pricing-power',
 marginResilience:'CM-008-margin-resilience',peRatio:'CM-009-valuation'};
function check(c:unknown,m:string):asserts c {if(!c)throw Error(m);}
export function inventory(pilot:string,dir:string,checkStored=false){
 const {report}=correctedPool(pilot,dir);const {additions}=replay(pilot,dir);
 check(additions.length===2&&additions.every((a:any,i:number)=>a.seal.recordDigest===pins[i]),'Supplement digest differs from Windows verification');
 const observations=structuredClone(report.observations);
 for(const a of additions){
  const o=observations.find((x:any)=>x.recordId===a.recordId);check(o&&o.base===a.baseSeal&&o.supplement===null,'Active revision mismatch');
  if(checkStored){const p=join(pilot,`ASIAN_PAINTS_${a.fiscalYear}`,'consumer_v3_capital_supplement.json');
    const stored=JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));check(hash(stored)===hash(a),'Stored supplement differs');}
  check(!('debtEbitda' in o.metrics)&&!('roic' in o.metrics),'Unexpected existing metrics');
  o.supplement=a.seal.recordDigest;o.metrics.debtEbitda=a.capital.result.debtEbitda;o.metrics.roic=a.capital.result.roic;o.composite=a.outputs.composite;
 }
 const counts=Object.fromEntries(Object.keys(fields).map(f=>[f,observations.filter((o:any)=>Number.isFinite(o.metrics[f])).length]));
 check(observations.length===14&&new Set(observations.map((o:any)=>o.recordId)).size===14,'Observation cardinality changed');
 check(Object.values(counts).reduce((a,b)=>a+b,0)===43&&counts.roic===4&&counts.debtEbitda===4,'Metric cardinality changed');
 const bands=loadConsumerCalibrationV3().bandScores as Record<string,readonly (readonly unknown[])[]>;
 const coverage=Object.entries(fields).map(([metric,id])=>{
  const values=observations.map((o:any)=>o.metrics[metric]).filter(Number.isFinite);
  const cuts=new Set<number>();for(const r of bands[id])for(const v of r.slice(1,-1))if(typeof v==='number')cuts.add(v);
  const min=Math.min(...values),max=Math.max(...values);
  return {metric,count:values.length,min,max,crossed:[...cuts].filter(t=>min<t&&t<max)};
 });
 return {schema:'consumer-asian-capital-inventory/1',status:'PARTIAL_LOCAL_EVIDENCE_ONLY',engineId:'sector.consumer',
  basis:'Reconstructed from pinned reviews and matching user-reported Windows seal/verify digests; no fresh source-byte verification here.',
  gateCounted:false,certified:false,frozen:false,independentSourceAudit:'NOT_PERFORMED',
  observationCount:observations.length,supplementCount:6,metricValueCount:43,counts,provisionalSegments:report.provisionalSegments,
  years:report.years,thresholdCoverage:coverage,matchedWindowsSupplementDigests:pins,observations,
  caveats:['Classification remains provisional.','Threshold crossings are coverage diagnostics, not V-09 or E-06 passes.',
   'An independent input audit, zero-estimate checks, genuine-NA review, Consumer selection and freeze are not complete.',
   'Jubilant and Dabur capital candidates remain excluded. All 14 active observations are preserved.']};
}
if(require.main===module){try{
 const pilot=process.argv[2]??resolve(__dirname,'../../pilot'),dir=process.argv[3]??join(homedir(),'Downloads');
 console.log(JSON.stringify(inventory(pilot,dir,true),null,2));
}catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}}
