/** Consumer V3 record-level audit planning and score replay. Read-only; not an audit or gate entry. */
import { ConsumerScoreEngineV3 } from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import { loadConsumerCalibrationV3 } from '../../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type { ConsumerInput } from '../../src/sector-engines/consumer/metrics/ConsumerMetrics';
import {createHash} from 'node:crypto';
import {consumerDigestOf} from './consumerCanonical';

export type Candidate = { recordId:string; issuer:string; fiscalYear:string; segment:string; businessModel:string;
  base:string; supplement:string|null; composite:number; metrics:Record<string,number> };
const family: Record<string,string> = {ebitdaMargin:'CM-001-ebitda-margin',revenueGrowth:'CM-002-revenue-growth',
 debtEbitda:'CM-003-leverage',roic:'CM-005-roic',priceContribution:'CM-006-pricing-power',
 marginResilience:'CM-008-margin-resilience',peRatio:'CM-009-valuation'};
const sortId=(a:Candidate,b:Candidate)=>a.recordId<b.recordId?-1:a.recordId>b.recordId?1:0;

/** Proposed Consumer-specific sample, not the Hospitality implementation: sorted stride, composite
 * extremes and nearest observation to every declared family threshold. All ties break by recordId.
 * Selection happens before audit results. Recompute when the candidate set changes. */
export function selectConsumerRecordSample(records: readonly Candidate[]): {recordId:string; reasons:string[]}[] {
 if(!records.length) return [];
 const sorted=[...records].sort(sortId);
 if(new Set(sorted.map(r=>r.recordId)).size!==sorted.length) throw Error('Duplicate record ID');
 const target=Math.ceil(sorted.length*.2);
 let stride=1;while(stride < sorted.length && Math.ceil(sorted.length/(stride+1))>=target)stride++;
 const reasons=new Map<string,Set<string>>();
 const add=(r:Candidate,why:string)=>{if(!reasons.has(r.recordId))reasons.set(r.recordId,new Set());reasons.get(r.recordId)!.add(why)};
 for(let i=0;i<sorted.length;i+=stride)add(sorted[i],`stride-${stride}`);
 if(sorted.some(r=>!Number.isFinite(r.composite)))throw Error('Non-finite composite');
 const byComposite=[...sorted].sort((a,b)=>a.composite-b.composite||sortId(a,b));
 add(byComposite[0],'minimum-composite');add(byComposite[byComposite.length-1],'maximum-composite');
 const cal=loadConsumerCalibrationV3();
 for(const [field,id] of Object.entries(family)){
  const bands=(cal.bandScores as Record<string,readonly (readonly unknown[])[]>)[id];
  if(!bands)throw Error(`Missing calibration family ${id}`);
  const cuts=new Set<number>();for(const b of bands)for(const v of b.slice(1,-1))if(typeof v==='number'&&Number.isFinite(v))cuts.add(v);
  const present=sorted.filter(r=>r.metrics[field]!==undefined);
  if(present.some(r=>!Number.isFinite(r.metrics[field])))throw Error(`Non-finite ${field}`);
  for(const cut of [...cuts].sort((a,b)=>a-b)){
   const nearest=[...present].sort((a,b)=>Math.abs(a.metrics[field]-cut)-Math.abs(b.metrics[field]-cut)||sortId(a,b))[0];
   if(nearest)add(nearest,`${field}@${cut}`);
  }
 }
 return sorted.filter(r=>reasons.has(r.recordId)).map(r=>({recordId:r.recordId,reasons:[...reasons.get(r.recordId)!].sort()}));
}

/** Independent invocation of the actual score engine, not independent source re-derivation. */
export function replayConsumerScores(records:readonly Candidate[]) {
 const cal=loadConsumerCalibrationV3();const engine=new ConsumerScoreEngineV3(cal);
 return [...records].sort(sortId).map(r=>{
  if(!Object.prototype.hasOwnProperty.call(cal.segments,r.segment))throw Error(`Unknown segment ${r.segment}`);
  if(Object.keys(r.metrics).some(k=>!Object.prototype.hasOwnProperty.call(family,k)))throw Error(`Unknown metric ${r.recordId}`);
  const score=engine.score({segment:r.segment,...r.metrics} as ConsumerInput);
  return {recordId:r.recordId,recorded:r.composite,recomputed:score.composite,match:score.composite===r.composite,
   notApplicable:score.notApplicable};
 });
}

/** Optional proposed *superset* of the earlier sample, never an approved/precommitted audit.
 * Add every sole segment representative by deterministic rule. The final dataset and sampling
 * rule must be pinned before any audit; do not use this to rewrite an existing snapshot. */
export function proposeConsumerCriticalSegmentSample(records:readonly Candidate[]) {
 const base=selectConsumerRecordSample(records);
 const reasons=new Map(base.map(r=>[r.recordId,new Set(r.reasons)]));
 const segments=new Map<string,Candidate[]>();
 for(const r of records){
  if(typeof r.segment!=='string'||!r.segment.trim())throw Error('Missing segment');
  const list=segments.get(r.segment)??[];list.push(r);segments.set(r.segment,list);
 }
 for(const [segment,list] of segments)if(list.length===1){
  const id=list[0].recordId;if(!reasons.has(id))reasons.set(id,new Set());
  reasons.get(id)!.add(`sole-segment:${segment}`);
 }
 return [...reasons].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([recordId,why])=>({recordId,reasons:[...why].sort()}));
}

/** Deterministic sample meeting 20% of records AND populated metric inputs.
 * This is an optional prospective rule, not an audit, admission or V-09 input sample.
 * The dataset and method must be committed before the independent re-derivation.
 */
export function selectConsumerMinimumRecordSample<T extends Candidate>(records:readonly T[]) {
 if(records.length===0)throw Error('Empty Consumer population');
 const sorted=[...records].sort(sortId);
 if(new Set(sorted.map(r=>r.recordId)).size!==sorted.length)throw Error('Duplicate record ID');
 if(sorted.some(r=>!Number.isFinite(r.composite)||Object.values(r.metrics).some(v=>!Number.isFinite(v))))throw Error('Nonfinite candidate value');
 // Keep the sampling basis identical for local candidate rows and fully sourced snapshots;
 // the latter additionally bind source bytes, citations and calibration in their digest.
 const populationDigest=consumerDigestOf(sorted.map(r=>({recordId:r.recordId,issuer:r.issuer,fiscalYear:r.fiscalYear,
  segment:r.segment,businessModel:r.businessModel,base:r.base,supplement:r.supplement,composite:r.composite,metrics:r.metrics})));
 const rank=(id:string)=>createHash('sha256').update('consumer-minimum-sample/1\0'+populationDigest+'\0'+id).digest('hex');
 const targetRecords=Math.ceil(sorted.length*.2);
 const targetInputs=Math.ceil(sorted.reduce((n,r)=>n+Object.keys(r.metrics).length,0)*.2);
 const ranked=sorted.map(r=>({recordId:r.recordId,rank:rank(r.recordId),inputCount:Object.keys(r.metrics).length}))
  .sort((a,b)=>a.rank<b.rank?-1:a.rank>b.rank?1:a.recordId<b.recordId?-1:a.recordId>b.recordId?1:0);
 let inputs=0,count=0;
 while(count<ranked.length&&(count<targetRecords||inputs<targetInputs)){inputs+=ranked[count].inputCount;count++;}
 return ranked.slice(0,count).map(({recordId})=>({recordId,reasons:['sha256-dual-minimum-20pct']}))
  .sort((a,b)=>a.recordId<b.recordId?-1:a.recordId>b.recordId?1:0);
}
