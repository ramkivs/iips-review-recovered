/** Reissue local HUL FY25 evidence under a distinct candidate, never overwriting originals or changing gate state. */
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {buildHulAmendmentDraft} from './consumer-hul-amendment-draft';
import {consumerDigestOf} from './lib/consumerCanonical';
import {selectConsumerMinimumRecordSample} from './lib/consumerRecordAudit';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
const sha=(s:string|Buffer)=>createHash('sha256').update(s).digest('hex');
const POOL='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
function check(c:unknown,m:string):asserts c{if(!c)throw Error(m)}
export function reissueHulLocal(pool:any,base:any,supplement:any,restated:any,critical:any,originalPdfChecks:any){
 const draft=buildHulAmendmentDraft(pool,base,supplement,restated,critical);
 check(originalPdfChecks.evidenceCommit==='b7359b0b09c171a611e42b9604bf33d41b7528a3'&&
  originalPdfChecks.hulFY25Comparative?.determination==='RECLASSIFIED_COMPARATIVE_DIFFERENCE_CONFIRMED'&&
  originalPdfChecks.hulFY25Comparative?.fy23PbtComparative==='13344'&&!originalPdfChecks.gateCounted&&!originalPdfChecks.frozen,'Original PDF check missing');
 const p=restated.periods[0],corrected=Number(restated.reclassifiedResilience);
 check(p.terms.revenue==='60580'&&p.terms.pbt==='13344'&&p.terms.finance==='114'&&p.terms.da==='1137','Unexpected FY23 restated terms');
 const newBase=structuredClone(base);delete newBase.seal;
 const index=newBase.sources.findIndex((s:any)=>s.periodEnd==='2023-03-31');
 check(index>=0&&newBase.sources.filter((s:any)=>s.periodEnd==='2023-03-31').length===1,'FY23 source ambiguous');
 const old=newBase.sources[index],source24=newBase.sources.find((s:any)=>s.periodEnd==='2024-03-31');
 check(old.values.PROFIT_BEFORE_TAX===13345&&source24&&source24.pdfPage===179,'Unexpected baseline source');
 newBase.sources[index]={fiscalYear:'FY2022-23',periodEnd:'2023-03-31',sha256:source24.sha256,
  externalRef:source24.externalRef,pdfPage:179,sourceFilingFiscalYear:'FY2023-24',basis:'RECLASSIFIED_COMPARATIVE',
  values:{REVENUE_FROM_OPERATIONS:60580,PROFIT_BEFORE_TAX:13344,FINANCE_COSTS:114,DEPRECIATION_AND_AMORTISATION:1137},
  operatorCarryovers:[],supersedes:{externalRef:old.externalRef,sha256:old.sha256,pdfPage:old.pdfPage,pbt:13345}};
 newBase.inputs.marginResilience=corrected;
 newBase.boundary='LOCAL_CORRECTED_CANDIDATE_NOT_ADMITTED';newBase.independentAudit='NOT_PERFORMED';newBase.gateCounted=false;newBase.certified=false;
 const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
 const baseScore=engine.score(newBase.inputs as ConsumerInput);
 check(consumerDigestOf(baseScore)===consumerDigestOf(base.outputs),'Base score differs from original');
 const newBaseDigest=sha(JSON.stringify(newBase));newBase.seal={type:'LOCAL_SHA256',sealed:true,recordDigest:newBaseDigest};
 const newSupp=structuredClone(supplement);delete newSupp.seal;newSupp.baseSeal=newBaseDigest;
 newSupp.inputs.marginResilience=corrected;newSupp.earningsPdfPage=371;
 newSupp.boundary='LOCAL_CORRECTED_CANDIDATE_NOT_ADMITTED';newSupp.independentAudit='NOT_PERFORMED';newSupp.gateCounted=false;newSupp.certified=false;
 const score=engine.score(newSupp.inputs as ConsumerInput);
 check(consumerDigestOf(score)===consumerDigestOf(supplement.outputs),'Supplement score differs');
 const suppDigest=sha(JSON.stringify(newSupp));newSupp.seal={type:'LOCAL_SHA256',recordDigest:suppDigest};
 const observations=structuredClone(pool.observations);const entry=observations.find((x:any)=>x.recordId===draft.recordId);
 check(entry&&entry.base===draft.originalBaseDigest&&entry.supplement===draft.originalSupplementDigest,'Pool binding changed');
 entry.base=newBaseDigest;entry.supplement=suppDigest;entry.metrics.marginResilience=corrected;
 const sample=selectConsumerMinimumRecordSample(observations);
 const body={schema:'consumer-hul-corrected-local-pool/1',status:'CORRECTED_WORKING_CANDIDATE_NOT_ADMITTED',originalPoolSha256:POOL,
  originalHulBaseDigest:draft.originalBaseDigest,originalHulSupplementDigest:draft.originalSupplementDigest,
  evidenceCommit:originalPdfChecks.evidenceCommit,observationCount:observations.length,observations,samplePolicy:'MINIMUM_HASH_V3',sample,
  admitted:false,gateCounted:false,frozen:false,independentAuditComplete:false,estimatedObservationsVerified:null,
  limitations:['HUL record is locally reissued and rebound; source timing, eligible lookback, P/E action coverage and all record inputs remain unadmitted.',
   'The sample is recalculated, not precommitted or audited, and must change with any further candidate change.',
   'Pool candidate digest is not a source-bound dataset freeze or verification-state entry.']};
 return {base:newBase,supplement:newSupp,candidate:{...body,candidateDigest:consumerDigestOf(body)}};
}
if(require.main===module){
 const root=resolve(__dirname,'../..'),h=join(root,'handoff/consumer-e06-2026-12-13'),read=(p:string)=>JSON.parse(readFileSync(join(h,p),'utf8'));
 const pb=readFileSync(join(h,'reviews/consumer_asian_capital_pool.review.json'));check(sha(pb)===POOL,'Pool pin mismatch');
 const run=(name:string)=>JSON.parse(execFileSync('python',['-B',join(root,'scripts',name)],{cwd:root,encoding:'utf8'}));
 const result=reissueHulLocal(JSON.parse(pb.toString()),read('reconstructed-pilot/HINDUSTAN_UNILEVER_FY2024-25/consumer_v3_local_seal.json'),
  read('reconstructed-pilot/HINDUSTAN_UNILEVER_FY2024-25/consumer_v3_pe_supplement.json'),run('consumer_hul_restated_resilience_recheck.py'),
  run('consumer_critical_source_review.py'),run('consumer_archived_admission_checks.py'));
 const dir=join(h,'hul-fy25-corrected-local');mkdirSync(dir,{recursive:true});
 const files=[['consumer_v3_local_seal.json',result.base],['consumer_v3_pe_supplement.json',result.supplement],['consumer_corrected_pool_candidate.json',result.candidate]] as const;
 check(files.every(([n])=>!existsSync(join(dir,n))),'Refusing overwrite of existing candidate');
 for(const [name,obj] of files)writeFileSync(join(dir,name),JSON.stringify(obj,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({outputDirectory:dir,newBaseDigest:result.base.seal.recordDigest,newSupplementDigest:result.supplement.seal.recordDigest,
  candidateDigest:result.candidate.candidateDigest,sample:result.candidate.sample,gateCounted:false,frozen:false},null,2));
}
