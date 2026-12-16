/** Hypothetical comparative-column lookback sensitivity, not an eligible observation or gate audit. */
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {deriveLineItems} from '../src/investment/fundamentals/derive';
import {getEngineProfile} from '../src/investment/qualification/mapping';
import {FieldResolver} from '../src/investment/qualification/resolve';
import {DEFAULT_QUALIFICATION_POLICY} from '../src/investment/qualification/types';
import {present} from '../src/investment/contracts/observation';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';

type History={fiscalYear:string;source:string;sourceSha256:string;pdfPage:number;rows:Record<string,{current:string;prior:string}>};
function check(x:unknown,message:string):asserts x {if(!x)throw Error(message)}
export function compareLookback(history:readonly History[],candidates:readonly any[]){
 check(history.length===4,'Expected four statements');
 const sorted=[...history].sort((a,b)=>a.fiscalYear.localeCompare(b.fiscalYear));
 check(sorted.map(x=>x.fiscalYear).join('|')==='FY2022-23|FY2023-24|FY2024-25|FY2025-26','Unexpected years');
 const terms=['revenue','pbt','finance','da'] as const;
 const make=(h:History,year:number,comparative:boolean)=>{
  check(/^[a-f0-9]{64}$/.test(h.sourceSha256)&&Number.isInteger(h.pdfPage)&&h.pdfPage>0,'Bad source');
  const end=`${year}-03-31`,src={kind:'FILING' as const,ref:`sha256:${h.sourceSha256}#pdfPage=${h.pdfPage}`};
  const val=(key:typeof terms[number])=>{const text=h.rows[key]?.[comparative?'prior':'current'];const n=Number(text);
   check(typeof text==='string'&&text.trim().length>0&&Number.isFinite(n),`Missing ${key}`);
   return present(n,src,{periodEnd:end,basis:'AS_FILED'});};
  const values={REVENUE_FROM_OPERATIONS:val('revenue'),PROFIT_BEFORE_TAX:val('pbt'),FINANCE_COSTS:val('finance'),DEPRECIATION_AND_AMORTISATION:val('da')};
  const derived=deriveLineItems(values,end).values;check(derived.EBITDA?.presence==='PRESENT','EBITDA missing');
  return {periodEnd:end,periodStart:`${year-1}-04-01`,fiscalYear:year,basis:'AS_FILED',statementScope:'CONSOLIDATED',periodType:'ANNUAL',quarterForm:null,filingRef:src.ref,filedAt:'',values,derived};
 };
 // FY22 comes solely from the FY23 comparative, not an authenticated FY22 period.
 const years=[make(sorted[0],2022,true),...sorted.map((h,i)=>make(h,2023+i,false))];
 const content:any={issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
 const mapping=getEngineProfile('sector.consumer')?.fields.find(f=>f.field==='marginResilience');
 check(mapping?.source.kind==='DERIVATION'&&mapping.source.derivationId==='MARGIN_RESILIENCE_INDEX','Mapping changed');
 const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
 return [2025,2026].map(target=>{
  const candidate=candidates.find(r=>r.recordId===`sector.consumer:DABUR:${target}-03-31`);check(candidate,'Candidate absent');
  const evaluate=(includeComparative:boolean)=>{
   const annual=years.filter(p=>p.fiscalYear<=target&&(includeComparative||p.fiscalYear>=2023)).reverse();
   const series:any={annual,quarterly:[],ttm:null,statementScope:'CONSOLIDATED',scopeSubstitution:false,excludedForScope:[],notes:[]};
   const context:any={content,issuerId:'DABUR',legalName:'Dabur India Limited',sector:'Consumer',asOf:`${target}-09-30`,datasetVersion:null,period:null,prior:null,statementScope:'CONSOLIDATED',policy:DEFAULT_QUALIFICATION_POLICY};
   const result=new FieldResolver(content,context,series,annual[0] as any,annual[1] as any).resolve(mapping);
   check(result.outcome==='RESOLVED'&&typeof result.value==='number','Resolver refused series');
   const score=engine.score({segment:candidate.segment,...candidate.metrics,marginResilience:result.value} as ConsumerInput);
   return {periods:annual.map(p=>p.periodEnd),resilience:result.value,composite:score.composite,quality:score.pillars.quality,note:result.note};
  };
  const candidateWindow=evaluate(false),hypotheticalExtraComparative=evaluate(true);
  check(Math.abs(candidateWindow.resilience-candidate.metrics.marginResilience)<0.00000051,'Baseline mismatch');
  check(candidateWindow.composite===candidate.composite,'Baseline score mismatch');
  return {recordId:candidate.recordId,candidateIndex:candidate.metrics.marginResilience,candidateWindow,hypotheticalExtraComparative,
   status:'SENSITIVITY_ONLY_NOT_ADMITTED',extraYearEligibilityProven:false};
 });
}
if(require.main===module){
 const root=resolve(__dirname,'../..'),h=resolve(root,'handoff/consumer-e06-2026-12-13');
 const data=JSON.parse(execFileSync('python',['-B',resolve(root,'scripts/consumer_dabur_fy25_recheck.py')],{cwd:root,encoding:'utf8'}));
 const b=readFileSync(resolve(h,'reviews/consumer_asian_capital_pool.review.json'));const pin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
 check(createHash('sha256').update(b).digest('hex')===pin,'Pool mismatch');const pool=JSON.parse(b.toString());
 console.log(JSON.stringify({schema:'consumer-dabur-lookback-sensitivity/1',status:'HYPOTHETICAL_NOT_GATE_EVIDENCE',poolSha256:pin,extractSha256:data.reviewSha256,
  records:compareLookback(data.sourceHistory,pool.observations),sourcePdfBytesRead:false,gateCounted:false,frozen:false,
  limitations:['FY22 terms are the FY23 comparative; assumed annual period and as-filed scope are hypothetical, not established.',
   'Hypothetical clock is not source publication proof. Up to five supplied annual periods are used; completeness and point-in-time eligibility need separate verification.',
   'The score is a sensitivity, not an independently audited or admitted observation.']},null,2));
}
