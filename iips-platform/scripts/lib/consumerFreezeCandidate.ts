/**
 * Consumer-specific evidence snapshot builder, not an E-06 gate freeze. It checks actual source
 * bytes, record identity, per-metric citations and scores; it cannot prove that a human/source
 * interpretation, classification, timing, estimation policy or independent audit is correct.
 * Never writes files, updates verification-state, certifies or permits live routing.
 */
import {createHash} from 'node:crypto';
import {readFileSync,realpathSync} from 'node:fs';
import {isAbsolute,relative,resolve,sep} from 'node:path';
import {ConsumerScoreEngineV3} from '../../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../../src/sector-engines/consumer/metrics/ConsumerMetrics';
import {consumerDigestOf} from './consumerCanonical';
import {validateMetricValue} from '../../src/investment/contracts/operatingMetrics';
import {selectConsumerRecordSample,proposeConsumerCriticalSegmentSample,selectConsumerMinimumRecordSample,type Candidate} from './consumerRecordAudit';

export type ConsumerSamplePolicy='LEGACY_BOUNDARIES_V1'|'CRITICAL_SEGMENTS_V2'|'MINIMUM_HASH_V3';
export type SourceDoc={ref:string;sha256:string};
export type Citation={sourceRef:string;pdfPage?:number;csvLine?:number};
export type SnapshotRecord=Candidate & {
 periodEnd:string; sources:readonly SourceDoc[]; citations:Readonly<Record<string,readonly Citation[]>>;
 classificationCitation:Citation; reportedNotApplicable:readonly string[];
};
const BUSINESS_MODELS=new Set(['branded','retailer','restaurant','dtc','multi-brand']);
const METRICS=new Set(['ebitdaMargin','revenueGrowth','marginResilience','debtEbitda','roic','priceContribution','peRatio']);
/** Necessary numeric and vocabulary conditions only; never source-admissibility or audit. */
export function consumerV2ContractIssues(record:Pick<Candidate,'businessModel'|'metrics'>):string[] {
 const issues:string[]=[];
 if(!BUSINESS_MODELS.has(record.businessModel))issues.push('Unknown Consumer business model');
 for(const [field,v] of Object.entries(record.metrics)){
  if(!METRICS.has(field)||!Number.isFinite(v)){issues.push(`Invalid metric ${field}`);continue;}
  if(field==='marginResilience'&&(v<0||v>1))issues.push('marginResilience outside [0,1]');
  if(field==='peRatio'&&v<=0)issues.push('peRatio must be positive');
  if(field==='priceContribution'&&validateMetricValue('CM_PRICE_CONTRIBUTION_PCT',v,'PERCENT').length>0)issues.push('priceContribution outside [-100,100]');
 }
 return issues;
}
const sha=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
function assert(c:unknown,msg:string):asserts c {if(!c)throw new Error(msg)}

/** Validates all source bytes, including symlink resolution, under the specified archive root. */
export function buildConsumerFreezeCandidate(input:{archiveRoot:string;records:readonly SnapshotRecord[];samplePolicy?:ConsumerSamplePolicy}) {
 const policy=input.samplePolicy??'LEGACY_BOUNDARIES_V1';
 assert(policy==='LEGACY_BOUNDARIES_V1'||policy==='CRITICAL_SEGMENTS_V2'||policy==='MINIMUM_HASH_V3','Unsupported Consumer sample policy');
 const root=realpathSync(input.archiveRoot);const cal=loadConsumerCalibrationV3();const score=new ConsumerScoreEngineV3(cal);
 assert(input.records.length>=12,'At least 12 candidate issuer-period records required');
 assert(new Set(input.records.map(r=>r.recordId)).size===input.records.length,'Duplicate record ID');
 const segments=new Set<string>(),years=new Set<string>(),models=new Set<string>(),families=new Set<string>();
 const sourceHashes=new Map<string,string>();
 const records=[...input.records].sort((a,b)=>a.recordId<b.recordId?-1:a.recordId>b.recordId?1:0).map(r=>{
  assert(/^[A-Z][A-Z0-9_]*$/.test(r.issuer),'Invalid issuer identifier');
  assert(/^\d{4}-\d{2}-\d{2}$/.test(r.periodEnd) && new Date(r.periodEnd).toISOString().slice(0,10)===r.periodEnd,'Invalid period end');
  assert(r.recordId===`sector.consumer:${r.issuer}:${r.periodEnd}`,'recordId does not match issuer and period');
  assert(Object.prototype.hasOwnProperty.call(cal.segments,r.segment),'Unknown segment');
  assert(typeof r.businessModel==='string'&&r.businessModel.trim().length>0,'Missing business model');
  assert(/^FY\d{4}-\d{2}$/.test(r.fiscalYear),'Invalid fiscal year label');
  assert(Number(r.fiscalYear.slice(2,6))+1===Number('20'+r.fiscalYear.slice(-2)) && Number(r.periodEnd.slice(0,4))===Number('20'+r.fiscalYear.slice(-2)),'Fiscal-year/period mismatch');
  assert(r.sources.length>0,'Missing source documents');
  const sources=new Map<string,string>();
  for(const doc of r.sources){
   assert(typeof doc.ref==='string'&&doc.ref.length>0&&!isAbsolute(doc.ref),'Invalid source path');
   const parts=doc.ref.replace(/\\/g,'/').split('/');assert(parts.every(p=>p!==''&&p!=='.'&&p!=='..'),'Unsafe source path');
   assert(/^[a-f0-9]{64}$/.test(doc.sha256),'Invalid source hash');
   const full=realpathSync(resolve(root,...parts));const rel=relative(root,full);
   assert(rel!==''&&rel!=='..'&&!rel.startsWith('..'+sep)&&!isAbsolute(rel),'Source escapes archive');
   assert(sha(readFileSync(full))===doc.sha256,`Source hash mismatch: ${doc.ref}`);
   assert(!sources.has(doc.ref),'Duplicate source reference');sources.set(doc.ref,doc.sha256);
   assert(!sourceHashes.has(doc.ref)||sourceHashes.get(doc.ref)===doc.sha256,'Source hash conflict');sourceHashes.set(doc.ref,doc.sha256);
  }
  const cite=(c:Citation)=>{
   assert(c&&sources.has(c.sourceRef),'Invalid or unbound citation');
   const page=Number.isInteger(c.pdfPage)&&Number(c.pdfPage)>0;const line=Number.isInteger(c.csvLine)&&Number(c.csvLine)>0;
   assert(page!==line,'Citation needs exactly one PDF page or CSV line');
  };
  cite(r.classificationCitation);
  const keys=Object.keys(r.metrics).sort();assert(keys.length>0,'No metrics');
  assert(Object.keys(r.citations).sort().join('|')===keys.join('|'),'Citations must cover exactly all provided metrics');
  for(const field of keys){
   assert(METRICS.has(field)&&Number.isFinite(r.metrics[field]),`Invalid metric ${field}`);
   const cites=r.citations[field];assert(Array.isArray(cites)&&cites.length>0,`Missing metric citation: ${field}`);cites.forEach(cite);families.add(field);
  }
  if(policy!=='LEGACY_BOUNDARIES_V1'){const issues=consumerV2ContractIssues(r);assert(issues.length===0,issues.join('; '));}
  const result=score.score({segment:r.segment,...r.metrics} as ConsumerInput);
  assert(result.composite===r.composite,`Composite mismatch: ${r.recordId}`);
  assert(Array.isArray(r.reportedNotApplicable)&&new Set(r.reportedNotApplicable).size===r.reportedNotApplicable.length,'Invalid NA list');
  assert([...r.reportedNotApplicable].sort().join('|')===[...result.notApplicable].sort().join('|'),`Output NA mismatch: ${r.recordId}`);
  segments.add(r.segment);years.add(r.fiscalYear);models.add(r.businessModel);
  return {...r,sources:[...r.sources].sort((a,b)=>a.ref.localeCompare(b.ref)),
   citations:Object.fromEntries(keys.map(k=>[k,[...r.citations[k]].sort((a,b)=>a.sourceRef.localeCompare(b.sourceRef)||(a.pdfPage??0)-(b.pdfPage??0)||(a.csvLine??0)-(b.csvLine??0))])),
   reportedNotApplicable:[...r.reportedNotApplicable].sort(),score:result};
 });
 assert(segments.size>=4,'Fewer than four Consumer segments');assert(years.size>=2,'Fewer than two fiscal years');
 assert(families.size===7,'Fewer than seven Consumer families');assert(models.size>=2,'Fewer than two business models');
 assert(records.some(r=>Object.prototype.hasOwnProperty.call(r.metrics,'marginResilience')),'No resilience input');
 const sample=policy==='CRITICAL_SEGMENTS_V2'?proposeConsumerCriticalSegmentSample(records):
  policy==='MINIMUM_HASH_V3'?selectConsumerMinimumRecordSample(records):selectConsumerRecordSample(records);
 const version=policy==='CRITICAL_SEGMENTS_V2'?{schema:'consumer-freeze-candidate/2' as const,samplePolicy:'CRITICAL_SEGMENTS_V2' as const}:
  policy==='MINIMUM_HASH_V3'?{schema:'consumer-freeze-candidate/3' as const,samplePolicy:'MINIMUM_HASH_V3' as const}:
   {schema:'consumer-freeze-candidate/1' as const};
 const body={...version,status:'NOT_A_GATE_FREEZE' as const,engineId:'sector.consumer',
  calibrationVersion:'3.0.0',calibrationDigest:consumerDigestOf(cal),observationCount:records.length,segments:[...segments].sort(),fiscalYears:[...years].sort(),
  businessModels:[...models].sort(),metricFamilies:[...families].sort(),sample,records,
  verifiedSourceFiles:sourceHashes.size,gateCounted:false as const,certified:false as const,
  limitations:['Source bytes and citations are checked for identity, not interpreted or proven time-eligible.',
   'Sample is a proposed rule, not a completed independent audit.',
   'NOT_APPLICABLE output is a scoring result, not automatically a genuine NA observation.',
   'This candidate cannot enter E-06 or replace the Consumer-specific gate freeze/audit adapter.']};
 return {...body,candidateDigest:consumerDigestOf(body)};
}
