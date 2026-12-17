/** Consumer V3 audit-transcript consistency checker. No gate or freeze state writes.
 * Machine comparison cannot prove an auditor's independence or the correctness of a page reading.
 * Even a mechanically matching transcript is NOT an audit pass.
 */
import {consumerDigestOf} from './consumerCanonical';
import {buildConsumerFreezeCandidate,type Citation} from './consumerFreezeCandidate';
import {selectConsumerRecordSample,proposeConsumerCriticalSegmentSample,selectConsumerMinimumRecordSample} from './consumerRecordAudit';
import {ConsumerScoreEngineV3,type ConsumerPillarsV3} from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../../src/sector-engines/consumer/metrics/ConsumerMetrics';

type Snapshot=ReturnType<typeof buildConsumerFreezeCandidate>;
type Output={pillars:ConsumerPillarsV3;composite:number;notApplicable:readonly string[]};
export type Transcript={
 recordId:string; candidateRecordDigest:string;
 method:'INDEPENDENT_SOURCE_REDERIVATION'; methodExplanation:string;
 segment:string;businessModel:string;classificationExplanation:string;classificationEvidence:readonly Citation[];
 inputChecks:Readonly<Record<string,{value:number;explanation:string;evidence:readonly Citation[]}>>;
 dispositions:Readonly<Record<string,{status:'PRESENT'|'MISSING'|'NOT_APPLICABLE';explanation:string;evidence:readonly Citation[]}>>;
 estimateReview:{status:'NO_ESTIMATES_FOUND';explanation:string;evidence:readonly Citation[]};
 independentOutput:Output;
};
const METRICS=['ebitdaMargin','revenueGrowth','marginResilience','debtEbitda','roic','priceContribution','peRatio'] as const;
const nonempty=(s:unknown)=>typeof s==='string'&&s.trim().length>0;
const sorted=(a:readonly string[])=>[...a].sort().join('|');

/** The snapshot must have a pinned digest supplied from outside the submitted transcript. */
export function checkConsumerAuditTranscripts(input:{snapshot:Snapshot;expectedCandidateDigest:string;transcripts:readonly Transcript[]}) {
 const {snapshot,expectedCandidateDigest,transcripts}=input;
 if(!/^[a-f0-9]{64}$/.test(expectedCandidateDigest)||snapshot.candidateDigest!==expectedCandidateDigest)throw Error('Unexpected candidate digest');
 const {candidateDigest,...body}=snapshot;
 if(consumerDigestOf(body)!==candidateDigest)throw Error('Snapshot content digest mismatch');
 let sample:ReturnType<typeof selectConsumerRecordSample>;
 if(snapshot.schema==='consumer-freeze-candidate/1' && !('samplePolicy' in snapshot))sample=selectConsumerRecordSample(snapshot.records);
 else if(snapshot.schema==='consumer-freeze-candidate/2' && snapshot.samplePolicy==='CRITICAL_SEGMENTS_V2')sample=proposeConsumerCriticalSegmentSample(snapshot.records);
 else if(snapshot.schema==='consumer-freeze-candidate/3' && snapshot.samplePolicy==='MINIMUM_HASH_V3')sample=selectConsumerMinimumRecordSample(snapshot.records);
 else throw Error('Unsupported snapshot schema or sample policy');
 if(consumerDigestOf(sample)!==consumerDigestOf(snapshot.sample))throw Error('Sample differs from pinned snapshot');
 const ids=sample.map(x=>x.recordId);const got=transcripts.map(t=>t.recordId);
 if(new Set(got).size!==got.length)throw Error('Duplicate transcript record');
 if(got.some(id=>!ids.includes(id)))throw Error('Transcript record outside sample');
 const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
 const results=ids.map(id=>{
  const r=snapshot.records.find(x=>x.recordId===id)!;const t=transcripts.find(x=>x.recordId===id);const findings:string[]=[];
  if(!t)return {recordId:id,status:'MISSING' as const,findings:['No independent re-derivation transcript supplied']};
  if(t.candidateRecordDigest!==consumerDigestOf(r))findings.push('Record content digest mismatch');
  if(t.method!=='INDEPENDENT_SOURCE_REDERIVATION'||!nonempty(t.methodExplanation))findings.push('Independent method explanation missing');
  if(t.segment!==r.segment||t.businessModel!==r.businessModel||!nonempty(t.classificationExplanation))findings.push('Classification mismatch or explanation missing');
  const sourceRefs=new Set(r.sources.map(x=>x.ref));
  const evidenceValid=(list:readonly Citation[]|undefined)=>Array.isArray(list)&&list.length>0&&list.every(c=>{
   if(!c||!sourceRefs.has(c.sourceRef))return false;
   const p=Number.isInteger(c.pdfPage)&&Number(c.pdfPage)>0,l=Number.isInteger(c.csvLine)&&Number(c.csvLine)>0;return p!==l;
  });
  if(!evidenceValid(t.classificationEvidence))findings.push('Classification evidence missing/unbound');
  const keys=Object.keys(r.metrics).sort();
  if(!t.inputChecks||sorted(Object.keys(t.inputChecks))!==sorted(keys))findings.push('Re-derived input set differs');
  const rederived:Record<string,number>={};
  for(const field of keys){
   const item=t.inputChecks?.[field];
   if(!item||!Number.isFinite(item.value)||Math.abs(item.value-r.metrics[field])>1e-12||!nonempty(item.explanation)||!evidenceValid(item.evidence)){
    findings.push(`Input ${field} missing, disagrees or lacks evidence`);continue;
   }
   rederived[field]=item.value;
  }
  if(!t.dispositions||sorted(Object.keys(t.dispositions))!==sorted(METRICS))findings.push('All seven metric dispositions required');
  for(const f of METRICS){
   const d=t.dispositions?.[f],present=Object.prototype.hasOwnProperty.call(r.metrics,f);
   if(!d||!['PRESENT','MISSING','NOT_APPLICABLE'].includes(d.status)||!nonempty(d.explanation)||!evidenceValid(d.evidence)||present!==(d.status==='PRESENT'))findings.push(`Disposition ${f} missing/inconsistent`);
  }
  if(!t.estimateReview||t.estimateReview.status!=='NO_ESTIMATES_FOUND'||!nonempty(t.estimateReview.explanation)||!evidenceValid(t.estimateReview.evidence))findings.push('Estimate review missing/unbound');
  const out=t.independentOutput;
  if(!out||!out.pillars||!Array.isArray(out.notApplicable)||!Number.isFinite(out.composite))findings.push('Independent output missing');
  else{
   const expected=r.score;
   if(consumerDigestOf(out.pillars)!==consumerDigestOf(expected.pillars)||out.composite!==expected.composite||sorted(out.notApplicable)!==sorted(expected.notApplicable))findings.push('Independent output does not match recorded output');
   // Even a tiny numeric discrepancy must not cross a score threshold.
   if(Object.keys(rederived).length===keys.length){
    const derived=engine.score({segment:r.segment,...rederived} as ConsumerInput);
    if(consumerDigestOf(derived)!==consumerDigestOf(expected))findings.push('Re-derived inputs alter engine output');
   }
  }
  return {recordId:id,status:findings.length?'REVIEW_REQUIRED' as const:'MECHANICALLY_CONSISTENT' as const,findings};
 });
 return {schema:'consumer-audit-transcript-check/1' as const,candidateDigest,sampleSize:ids.length,population:snapshot.records.length,
  samplePercent:100*ids.length/snapshot.records.length,results,
  status:results.every(r=>r.status==='MECHANICALLY_CONSISTENT')?'MECHANICAL_CONSISTENCY_ONLY' as const:'INCOMPLETE' as const,
  auditPassed:false as const,gateCounted:false as const,
  limitations:['Matching transcript claims cannot prove the re-derivation was actually independent or that source interpretation was correct.',
   'Citation shape and source membership do not prove the cited page or line supports the claim.',
   'This checker does not independently execute a financial derivation or validate source timing.',
   'No Consumer gate freeze or audit pass is produced.']};
}
