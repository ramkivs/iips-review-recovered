/** Inspect every bound artifact of the working Consumer candidate without estimating absent data. */
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {consumerDigestOf} from './lib/consumerCanonical';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
const root=resolve(__dirname,'../..'),h=join(root,'handoff/consumer-e06-2026-12-13');
const sha=(v:string|Buffer)=>createHash('sha256').update(v).digest('hex');
const fields=['ebitdaMargin','revenueGrowth','marginResilience','debtEbitda','roic','priceContribution','peRatio'];
function check(v:unknown,s:string):asserts v{if(!v)throw Error(s)}
function find(dirs:string[],digest:string){
 const found:any[]=[];
 for(const dir of dirs)if(existsSync(dir))for(const name of readdirSync(dir).filter(s=>s.endsWith('.json'))){
  const path=join(dir,name),doc=JSON.parse(readFileSync(path,'utf8'));if(doc.seal?.recordDigest!==digest)continue;
  const {seal,...body}=doc;check(sha(JSON.stringify(body))===digest,'Artifact hash mismatch '+path);found.push({path:resolve(path).slice(root.length+1),doc});
 }
 check(found.length===1,`Ambiguous/missing artifact ${digest}: ${found.length}`);return found[0];
}
function main(){
 const bytes=readFileSync(join(h,'lookback-working-candidate/consumer_lookback_candidate.json'));
 check(sha(bytes)==='117eeba45710188ec42798c79692df42308bcbc7006f70b45111838d1a524b13','Candidate mismatch');
 const candidate=JSON.parse(bytes.toString()),{candidateDigest,...body}=candidate;check(consumerDigestOf(body)===candidateDigest,'Canonical digest mismatch');
 const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());const missingReasons:any[]=[];let n=0;
 const records=candidate.observations.map((o:any)=>{
  const dirs=[join(h,'reconstructed-pilot',`${o.issuer}_${o.fiscalYear}`),join(h,'lookback-working-candidate',`${o.issuer}_${o.fiscalYear}`),join(h,'hul-fy25-corrected-local')];
  const base=find(dirs,o.base),supp=o.supplement?find(dirs,o.supplement):null;
  check(base.doc.recordId===o.recordId&&(!supp||supp.doc.recordId===o.recordId&&supp.doc.baseSeal===o.base),'Binding mismatch '+o.recordId);
  check(base.doc.engineId==='sector.consumer'&&base.doc.calibrationVersion==='3.0.0','Engine mismatch '+o.recordId);
  const active=supp?.doc??base.doc;check(active.inputs.segment===o.segment&&active.inputs.businessModel===o.businessModel,'Classification mismatch');
  for(const [field,value] of Object.entries(o.metrics)){
   check(fields.includes(field)&&typeof value==='number'&&typeof active.inputs[field]==='number'&&Math.abs(active.inputs[field]-(value as number))<=1e-10,'Input mismatch '+o.recordId+' '+field);n++;
  }
  check(fields.every(f=>(f in o.metrics)===(f in active.inputs)),'Engine field set mismatch '+o.recordId);
  const output=engine.score(active.inputs as ConsumerInput);check(output.composite===o.composite&&consumerDigestOf(output)===consumerDigestOf(active.outputs),'Score mismatch '+o.recordId);
  const missing=fields.filter(f=>!(f in o.metrics)).map(field=>{
   const reason=active.withheld?.[field]??base.doc.withheld?.[field]??null;
   if(!reason)missingReasons.push({recordId:o.recordId,field});return {field,reason};
  });
  return {recordId:o.recordId,baseArtifact:base.path,baseDigest:o.base,supplementArtifact:supp?.path??null,supplementDigest:o.supplement,
   mapperVersion:base.doc.mapperVersion??null,calibrationVersion:base.doc.calibrationVersion,sourceEntries:base.doc.sources?.length??0,
   hasSupplementVersionMetadata:supp?!!(supp.doc.engineId&&supp.doc.calibrationVersion):null,classificationBasis:base.doc.classificationBasis??null,
   metricFields:Object.keys(o.metrics),missing,scoreReplay:'MATCH',estimationStatus:'NOT_PROVEN_BY_ARTIFACT_BINDING'};
 });
 check(records.length===14&&n===43,'Unexpected population');
 console.log(JSON.stringify({schema:'consumer-population-provenance/1',status:'MECHANICAL_RECONCILIATION_NOT_ADMISSION',candidateDigest,
  population:records.length,populatedMetricValues:n,missingMetricValues:records.length*fields.length-n,
  missingWithoutReason:missingReasons,allArtifactHashesAndScoresReproduce:true,records,
  estimatedObservationsVerified:null,recordAuditCompleted:0,gateCounted:false,frozen:false,
  limitations:['Seals and a missing-field explanation do not prove input source timing, completeness, classification or absence of estimates.',
  'Supplements without explicit engine metadata inherit no unrecorded claims; base binding is reported only.',
  'Reasons are carried from the active supplement or base and may require consistency review; they are not certified NAs.']},null,2));
}
if(require.main===module)main();
