/** Local, source-traceable lookback reissue. Not admission, audit, or a gate freeze. */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {deriveLineItems} from '../src/investment/fundamentals/derive';
import {present} from '../src/investment/contracts/observation';
import {getEngineProfile} from '../src/investment/qualification/mapping';
import {FieldResolver} from '../src/investment/qualification/resolve';
import {DEFAULT_QUALIFICATION_POLICY} from '../src/investment/qualification/types';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
import {selectConsumerMinimumRecordSample,replayConsumerScores} from './lib/consumerRecordAudit';
import {consumerDigestOf} from './lib/consumerCanonical';
const root=resolve(__dirname,'../..'), h=join(root,'handoff/consumer-e06-2026-12-13');
const sha=(x:string|Buffer)=>createHash('sha256').update(x).digest('hex');
function check(x:unknown,message:string):asserts x {if(!x)throw Error(message)}
export function replaySeries(record:any, periods:any[], expected:number){
 check(periods.length>=3&&periods.length<=5,'Invalid lookback length');
 check(periods.at(-1).periodEnd===record.recordId.split(':').at(-1),'Target period mismatch');
 const annual=periods.map((p,i)=>{
  const y=Number(p.periodEnd.slice(0,4));
  check(p.periodEnd===`${y}-03-31`&&(!i||y===Number(periods[i-1].periodEnd.slice(0,4))+1),'Non-consecutive periods');
  check(p.source?.ref&&p.source?.sha256&&p.source?.pdfPage,'Missing source');
  const src={kind:'FILING' as const,ref:`${p.source.ref}#pdfPage=${p.source.pdfPage}`};
  const val=(key:string)=>{const n=Number(p.terms[key]);check(Number.isFinite(n)&&p.terms[key]!==undefined,`Invalid ${key}`);return present(n,src,{periodEnd:p.periodEnd,basis:'AS_FILED'});};
  const values={REVENUE_FROM_OPERATIONS:val('revenue'),PROFIT_BEFORE_TAX:val('pbt'),FINANCE_COSTS:val('finance'),DEPRECIATION_AND_AMORTISATION:val('depreciation')};
  const derived=deriveLineItems(values,p.periodEnd).values;check(derived.EBITDA?.presence==='PRESENT','EBITDA absent');
  return {periodEnd:p.periodEnd,periodStart:`${y-1}-04-01`,fiscalYear:y,basis:'AS_FILED',statementScope:'CONSOLIDATED',periodType:'ANNUAL',quarterForm:null,filingRef:src.ref,filedAt:'',values,derived};
 }).reverse();
 const content:any={issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
 const context:any={content,issuerId:record.issuer,legalName:record.issuer,sector:'Consumer',asOf:`${annual[0].fiscalYear}-09-01`,datasetVersion:null,period:null,prior:null,statementScope:'CONSOLIDATED',policy:DEFAULT_QUALIFICATION_POLICY};
 const series:any={annual,quarterly:[],ttm:null,statementScope:'CONSOLIDATED',scopeSubstitution:false,excludedForScope:[],notes:[]};
 const mapping=getEngineProfile('sector.consumer')?.fields.find(f=>f.field==='marginResilience');
 check(mapping?.source.kind==='DERIVATION'&&mapping.source.derivationId==='MARGIN_RESILIENCE_INDEX','Mapping changed');
 const result=new FieldResolver(content,context,series,annual[0] as any,annual[1] as any).resolve(mapping);
 check(result.outcome==='RESOLVED'&&typeof result.value==='number','Resolver refused '+JSON.stringify(result));
 check(Math.abs(result.value-expected)<=0.000000501,'Decimal / resolver disagreement');
 const cutoffResult=new FieldResolver(content,{...context,asOf:'2026-12-04'},series,annual[0] as any,annual[1] as any).resolve(mapping);
 return {value:result.value,note:result.note,diagnosticAsOf:context.asOf,cutoffOutcome:cutoffResult.outcome,cutoffNote:cutoffResult.note};
}
function reissue(body:any){delete body.seal;const digest=sha(JSON.stringify(body));body.seal={type:'LOCAL_SHA256',sealed:true,recordDigest:digest};return digest;}
function main(){
 const poolBytes=readFileSync(join(h,'hul-fy25-corrected-local/consumer_corrected_pool_candidate.json'));
 check(sha(poolBytes)==='3ac60d13951a048eb75090e32f3fcd7d56f25b5ec25cb236190d2a0be9c16471','Pool bytes mismatch');
 const pool=JSON.parse(poolBytes.toString()); const {candidateDigest,...oldBody}=pool;
 check(consumerDigestOf(oldBody)===candidateDigest,'Pool candidate digest mismatch');
 const report=JSON.parse(execFileSync('python',['-B',join(root,'scripts/consumer_five_year_basis_recheck.py')],{cwd:root,encoding:'utf8',env:{...process.env,PYTHONPATH:join(root,'.cache/consumer-pymupdf')}}));
 check(report.currentCandidateDigest===candidateDigest&&report.records.length===8,'Unexpected source report');
 const observations=structuredClone(pool.observations),engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
 const out=join(h,'lookback-working-candidate');mkdirSync(out,{recursive:true});const changes=[];
 for(const entry of report.records){
  const o=observations.find((r:any)=>r.recordId===entry.recordId);check(o,'Record missing');
  const sourceDir=join(h,'reconstructed-pilot',`${o.issuer}_${o.fiscalYear}`);
  const baseName=o.issuer==='ASIAN_PAINTS'?'consumer_v3_revenue_revision.json':'consumer_v3_local_seal.json';
  const base=JSON.parse(readFileSync(join(sourceDir,baseName),'utf8'));check(base.seal?.recordDigest===o.base,'Base binding mismatch');
  const before=engine.score({segment:o.segment,...o.metrics} as ConsumerInput);check(before.composite===o.composite,'Old score mismatch');
  const replay=replaySeries(o,entry.periods,Number(entry.fy22Inclusive));
  const oldBase=o.base,oldSupplement=o.supplement;
  base.supersedes=oldBase;base.inputs.marginResilience=Number(entry.fy22Inclusive);
  base.lookbackBasis={observationAsOf:'2026-12-04',policy:'UP_TO_FIVE_CONSECUTIVE_AVAILABLE_MINIMUM_THREE',periods:entry.periods,
   directDecimalIndex:entry.fy22Inclusive,resolverValue:replay.value,resolverNote:replay.note,resolverDiagnosticAsOf:replay.diagnosticAsOf,cutoffOutcome:replay.cutoffOutcome,cutoffNote:replay.cutoffNote,
   limitations:['FY21 was not supplied as an annual report in this archive; four periods do not establish five unavailable elsewhere.',
    'PDF identity and extracted figures do not establish filing publication timing or complete record audit.']};
  base.boundary='LOOKBACK_WORKING_CANDIDATE_NOT_ADMITTED';base.independentAudit='NOT_PERFORMED';base.gateCounted=false;base.certified=false;
  base.outputs=engine.score(base.inputs as ConsumerInput);o.base=reissue(base);
  const dir=join(out,`${o.issuer}_${o.fiscalYear}`);mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'base.json'),JSON.stringify(base,null,2)+'\n');
  if(oldSupplement){
   const supplement=JSON.parse(readFileSync(join(sourceDir,'consumer_v3_capital_supplement.json'),'utf8'));
   check(supplement.seal?.recordDigest===oldSupplement&&supplement.baseSeal===oldBase,'Supplement binding mismatch');
   supplement.supersedes=oldSupplement;supplement.baseSeal=o.base;supplement.inputs.marginResilience=Number(entry.fy22Inclusive);
   supplement.outputs=engine.score(supplement.inputs as ConsumerInput);supplement.boundary='LOOKBACK_WORKING_CANDIDATE_NOT_ADMITTED';
   supplement.independentAudit='NOT_PERFORMED';supplement.gateCounted=false;supplement.certified=false;
   o.supplement=reissue(supplement);writeFileSync(join(dir,'supplement.json'),JSON.stringify(supplement,null,2)+'\n');
  }
  const oldValue=o.metrics.marginResilience;o.metrics.marginResilience=Number(entry.fy22Inclusive);
  const after=engine.score({segment:o.segment,...o.metrics} as ConsumerInput);o.composite=after.composite;
  changes.push({recordId:o.recordId,oldValue,newValue:o.metrics.marginResilience,resolverValue:replay.value,cutoffOutcome:replay.cutoffOutcome,periods:entry.periods.map((p:any)=>p.periodEnd),oldComposite:before.composite,newComposite:after.composite,oldBase,newBase:o.base,oldSupplement,newSupplement:o.supplement});
 }
 const scoreReplay=replayConsumerScores(observations);check(scoreReplay.every(x=>x.match),'Scoring replay mismatch');
 const sample=selectConsumerMinimumRecordSample(observations);
 const body={schema:'consumer-lookback-working-candidate/1',status:'WORKING_CANDIDATE_NOT_ADMITTED',observationAsOf:'2026-12-04',
  asOfQualification:'Working observation cutoff; filing availability and market-action completeness remain unverified.',
  lookbackPolicy:'Up to five most recent consecutive comparable consolidated annual periods from the supplied archive; minimum three; no skipping.',
  previousCandidateDigest:candidateDigest,evidenceCommit:report.evidenceCommit,observationCount:observations.length,observations,changes,scoreReplay,
  samplePolicy:'MINIMUM_HASH_V3',sample,admitted:false,gateCounted:false,frozen:false,independentAuditComplete:false,
  limitations:['FY25 four-period series is conditional on archive coverage; FY21 elsewhere was not proven unavailable.',
   'HUL FY25 retains its three-period FY24 reclassified consistent series; FY22 discontinued-operation components are not established on that reclassified basis.',
   'Resolver calculation uses a diagnostic period-relative as-of; the actual 2026-12-04 resolver outcomes are recorded and can be STALE under runtime freshness policy.',
   'Five missing resilience values remain withheld, not declared genuine NA; original comparability and source availability require further assessment.',
   'Sample is newly calculated but not precommitted or audited; no claim of independent audit or zero estimates.']};
 const candidate={...body,candidateDigest:consumerDigestOf(body)};writeFileSync(join(out,'consumer_lookback_candidate.json'),JSON.stringify(candidate,null,2)+'\n');
 console.log(JSON.stringify({candidateDigest:candidate.candidateDigest,changes,sample,scoreReplay:scoreReplay.length},null,2));
}
if(require.main===module)main();
