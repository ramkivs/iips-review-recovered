/** Verify sampled local record bindings and score metadata; not source admission or complete audit. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {consumerDigestOf} from './lib/consumerCanonical';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
const root=resolve(__dirname,'../..'),h=join(root,'handoff/consumer-e06-2026-12-13');
const sha=(s:string|Buffer)=>createHash('sha256').update(s).digest('hex');
function check(x:unknown,s:string):asserts x {if(!x)throw Error(s)}
export function verifySeal(doc:any,expected:string){const {seal,...body}=doc;check(seal?.recordDigest===expected&&sha(JSON.stringify(body))===expected,'Local artifact digest mismatch');}
export function auditBinding(o:any,base:any,supp:any){
 verifySeal(base,o.base);verifySeal(supp,o.supplement);check(supp.baseSeal===o.base,'Supplement base binding mismatch');
 check(base.recordId===o.recordId&&supp.recordId===o.recordId,'Record identity mismatch');
 check((!base.issuer||base.issuer===o.issuer)&&(!base.fiscalYear||base.fiscalYear===o.fiscalYear),'Issuer/year mismatch');
 check(o.recordId===`sector.consumer:${o.issuer}:${o.fiscalYear==='FY2024-25'?'2025-03-31':'2026-03-31'}`,'Period mismatch');
 check(base.engineId==='sector.consumer'&&(!supp.engineId||supp.engineId==='sector.consumer')&&base.calibrationVersion==='3.0.0'&&(!supp.calibrationVersion||supp.calibrationVersion==='3.0.0'),'Engine version mismatch');
 check(base.inputs.segment===o.segment&&supp.inputs.segment===o.segment&&base.inputs.businessModel===o.businessModel&&supp.inputs.businessModel===o.businessModel,'Classification differs');
 check(Object.entries(o.metrics).every(([field,value])=>typeof value==='number'&&typeof supp.inputs[field]==='number'&&Math.abs(supp.inputs[field]-value)<=1e-10),'Supplement metric mismatch');
 check(Object.entries(base.inputs).every(([key,v])=>supp.inputs[key]===v),'Base input differs from supplement');
 const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());const score=engine.score(supp.inputs as ConsumerInput);
 check(consumerDigestOf(score)===consumerDigestOf(supp.outputs)&&score.composite===o.composite,'Score mismatch');
 return {recordId:o.recordId,base:o.base,supplement:o.supplement,mapperVersion:base.mapperVersion,engineId:base.engineId,calibrationVersion:base.calibrationVersion,
  supplementVersionMetadata:(!supp.engineId||!supp.calibrationVersion)?'ABSENT_BOUND_BASE_ONLY':'PRESENT_MATCH',identityPeriodBinding:(!base.issuer||!base.fiscalYear)?'RECORD_ID_MATCH_BASE_FIELDS_ABSENT':'MATCH',artifactDigestBinding:'MATCH',inputScoreReplay:'MATCH_WITH_1E-10_METRIC_TOLERANCE',classificationStatus:'PROVISIONAL_PILOT_NOT_CERTIFIED',recordAuditComplete:false};
}
function main(){
 const b=readFileSync(join(h,'lookback-working-candidate/consumer_lookback_candidate.json'));
 check(sha(b)==='117eeba45710188ec42798c79692df42308bcbc7006f70b45111838d1a524b13','Candidate file mismatch');
 const x=JSON.parse(b.toString()),{candidateDigest,...body}=x;check(consumerDigestOf(body)===candidateDigest,'Candidate canonical mismatch');
 const sample=x.sample.map((s:any)=>{const o=x.observations.find((r:any)=>r.recordId===s.recordId);check(o?.supplement,'Sample binding missing');
  const dir=o.issuer==='HINDUSTAN_UNILEVER'?join(h,'reconstructed-pilot',`${o.issuer}_${o.fiscalYear}`):join(h,'lookback-working-candidate',`${o.issuer}_${o.fiscalYear}`);
  const read=(file:string)=>JSON.parse(readFileSync(join(dir,file),'utf8'));
  return auditBinding(o,read(o.issuer==='HINDUSTAN_UNILEVER'?'consumer_v3_local_seal.json':'base.json'),read(o.issuer==='HINDUSTAN_UNILEVER'?'consumer_v3_contribution_supplement.json':'supplement.json'));
 });
 console.log(JSON.stringify({schema:'consumer-lookback-sample-integrity/1',status:'LOCAL_BINDINGS_MATCH_NOT_RECORD_ADMISSION',candidateDigest,sample,gateCounted:false,frozen:false,
 limitations:['Hashes verify content and linkage, not issuer-source meaning, public availability or zero estimates.',
 'Classification evidence requires judgment and annual freshness at the observation cutoff is not resolved.']},null,2));
}
if(require.main===module)main();
