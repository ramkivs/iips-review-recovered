/** Enumerate exact comparison partitions and bisect each declared switch, no gate writes. */
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());const cal=loadConsumerCalibrationV3();
const actual=(family:string,x:number)=>(engine as any).band(family,x) as number;
type Rule=(string|number)[];
function interp(rules:Rule[],x:number){for(const r of rules){const op=r[0];if(op==='gt'&&x>Number(r[1]))return Number(r[2]);if(op==='lt'&&x<Number(r[1]))return Number(r[2]);if(op==='range'&&x>=Number(r[1])&&x<=Number(r[2]))return Number(r[3]);}throw Error('uncovered '+x);}
const families=Object.entries(cal.bandScores).map(([family,value])=>{
 const rules=value as Rule[];if(rules.some(r=>!['gt','lt','range'].includes(String(r[0]))))throw Error('unknown rule operator');
 const cuts=[...new Set(rules.flatMap(r=>r.slice(1,-1).filter(x=>typeof x==='number') as number[]))].sort((a,b)=>a-b);
 const points=[cuts[0]!-100,...cuts.flatMap((c,i)=>[c,...(i+1<cuts.length?[(c+cuts[i+1]!)/2]:[])]),cuts[cuts.length-1]!+100];
 const partitions=points.map(x=>({x,expected:interp(rules,x),actual:actual(family,x)}));
 const bisections=cuts.map((threshold,i)=>{let lo=i===0?threshold-1:(cuts[i-1]!+threshold)/2;let hi=i===cuts.length-1?threshold+1:(cuts[i+1]!+threshold)/2;const left=actual(family,lo),right=actual(family,hi);if(left===right)throw Error('no switch '+family+' '+threshold);for(let k=0;k<60;k++){const mid=(lo+hi)/2;if(actual(family,mid)===left)lo=mid;else hi=mid;}return {threshold,observed:(lo+hi)/2,error:Math.abs((lo+hi)/2-threshold)};});
 const declared=[...new Set(rules.map(r=>Number(r[r.length-1])))].sort((a,b)=>a-b);const reached=[...new Set(partitions.map(x=>x.actual))].sort((a,b)=>a-b);
 return {family,cuts,partitions,bisections,declared,reached,passed:partitions.every(x=>x.actual===x.expected)&&bisections.every(x=>x.error<=1e-6)&&JSON.stringify(declared)===JSON.stringify(reached)};
});
// The audited band() implementation compares x only to the calibration's gt/lt/range endpoints.
// Open-interval + endpoint samples therefore cover its finite-number equivalence classes;
// the source hash allows the manual inspection to be reproduced (not a generic theorem prover).
const enginePath=resolve(__dirname,'../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3.ts');
console.log(JSON.stringify({schema:'consumer-v3-band-partition/1',engineSha256:createHash('sha256').update(readFileSync(enginePath)).digest('hex'),families,allPassed:families.every(x=>x.passed),proofScope:'finite numeric band input; source inspection establishes band() uses only calibrated gt/lt/range comparison endpoints; does not assert upstream resolver/source validity'},null,2));
