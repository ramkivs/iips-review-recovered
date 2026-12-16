/** Actual resolver/engine replay of HUL's extracted restated comparative; NOT gate evidence. */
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
type Period={periodEnd:string;sourceRef:string;pdfPage:number;basis:string;terms:{revenue:string;pbt:string;finance:string;da:string}};
export function replayHulRestated(periods:readonly Period[],candidate:any){
 if(periods.length!==3||periods.map(p=>p.periodEnd).join('|')!=='2023-03-31|2024-03-31|2025-03-31')throw Error('Unexpected source periods');
 if(periods[0].basis!=='FY24_RECLASSIFIED_COMPARATIVE'||periods.slice(1).some(p=>p.basis!=='CURRENT_AS_FILED'))throw Error('Unexpected basis');
 if(candidate.recordId!=='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31')throw Error('Unexpected candidate');
 const annual=periods.map(p=>{
  if(!p.sourceRef||!Number.isInteger(p.pdfPage)||p.pdfPage<=0)throw Error('Source reference missing');
  const basis=p.basis==='FY24_RECLASSIFIED_COMPARATIVE'?'RESTATED' as const:'AS_FILED' as const;
  const src={kind:'FILING' as const,ref:`${p.sourceRef}#pdfPage=${p.pdfPage}`};
  const value=(v:string)=>{const n=Number(v);if(typeof v!=='string'||!v.trim()||!Number.isFinite(n))throw Error('Invalid term');return present(n,src,{periodEnd:p.periodEnd,basis});};
  const values={REVENUE_FROM_OPERATIONS:value(p.terms.revenue),PROFIT_BEFORE_TAX:value(p.terms.pbt),FINANCE_COSTS:value(p.terms.finance),DEPRECIATION_AND_AMORTISATION:value(p.terms.da)};
  const derived=deriveLineItems(values,p.periodEnd).values;if(derived.EBITDA?.presence!=='PRESENT')throw Error('EBITDA unavailable');
  const year=Number(p.periodEnd.slice(0,4));return {periodEnd:p.periodEnd,periodStart:`${year-1}-04-01`,fiscalYear:year,basis,
   statementScope:'CONSOLIDATED',periodType:'ANNUAL',quarterForm:null,filingRef:src.ref,filedAt:'',values,derived};
 }).reverse();
 const content:any={issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
 const context:any={content,issuerId:'HINDUSTAN_UNILEVER',legalName:'Hindustan Unilever Limited',sector:'Consumer',asOf:'2025-09-30',datasetVersion:null,period:null,prior:null,statementScope:'CONSOLIDATED',policy:DEFAULT_QUALIFICATION_POLICY};
 const series:any={annual,quarterly:[],ttm:null,statementScope:'CONSOLIDATED',scopeSubstitution:false,excludedForScope:[],notes:[]};
 const mapping=getEngineProfile('sector.consumer')?.fields.find(f=>f.field==='marginResilience');
 if(!mapping||mapping.source.kind!=='DERIVATION'||mapping.source.derivationId!=='MARGIN_RESILIENCE_INDEX')throw Error('Mapping changed');
 const result=new FieldResolver(content,context,series,annual[0] as any,annual[1] as any).resolve(mapping);
 if(result.outcome!=='RESOLVED'||typeof result.value!=='number')throw Error('Resolver refused: '+JSON.stringify(result));
 const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
 const old=engine.score({segment:candidate.segment,...candidate.metrics} as ConsumerInput);
 const proposed=engine.score({segment:candidate.segment,...candidate.metrics,marginResilience:result.value} as ConsumerInput);
 if(old.composite!==candidate.composite)throw Error('Candidate composite differs');
 return {resolverValue:result.value,note:result.note,candidateComposite:old.composite,proposedComposite:proposed.composite,
  candidateQuality:old.pillars.quality,proposedQuality:proposed.pillars.quality,outputsMatch:JSON.stringify(old)===JSON.stringify(proposed)};
}
if(require.main===module){
 const root=resolve(__dirname,'../..'),h=resolve(root,'handoff/consumer-e06-2026-12-13');
 const report=JSON.parse(execFileSync('python',['-B',resolve(root,'scripts/consumer_hul_restated_resilience_recheck.py')],{cwd:root,encoding:'utf8'}));
 const b=readFileSync(resolve(h,'reviews/consumer_asian_capital_pool.review.json')),pin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
 if(createHash('sha256').update(b).digest('hex')!==pin)throw Error('Pool pin mismatch');const pool=JSON.parse(b.toString());
 const candidate=pool.observations.find((o:any)=>o.recordId===report.recordId),result=replayHulRestated(report.periods,candidate);
 if(Math.abs(result.resolverValue-Number(report.reclassifiedResilience))>0.00000051)throw Error('Decimal/resolver mismatch');
 console.log(JSON.stringify({schema:'consumer-hul-restated-resilience-replay/1',status:'CORRECTION_CANDIDATE_NOT_ADMITTED',poolSha256:pin,
  recordId:report.recordId,decimalValue:report.reclassifiedResilience,candidateValue:report.candidateResilience,...result,
  sourcePdfBytesRead:false,gateCounted:false,frozen:false,
  limitations:['FY23 prior comparative is modelled as RESTATED from the FY24 statement; this is a source-extract replay, not accepted evidence.',
   'Hypothetical clock does not establish publication timing or complete eligible history.',
   'Output agreement does not verify remaining inputs, source interpretation, independence, or no estimates.']},null,2));
}
