/** Replays the actual EBITDA + margin-resilience path from already-extracted filing rows.
 * A source extract and this computation are NOT an admitted observation or independent audit.
 */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
import {resolve} from 'node:path';
import {deriveLineItems} from '../src/investment/fundamentals/derive';
import {getEngineProfile} from '../src/investment/qualification/mapping';
import {FieldResolver} from '../src/investment/qualification/resolve';
import {DEFAULT_QUALIFICATION_POLICY} from '../src/investment/qualification/types';
import {present} from '../src/investment/contracts/observation';

type History={fiscalYear:string;source:string;sha256:string;pdfPage:number;values:{revenue:string;pbt:string;finance:string;da:string}};

/** Reproduces local candidate dispositions, not an independent source audit or NA decision. */
export function candidateDispositions(candidate:any,artifact:any){
 const {seal,...body}=artifact;
 const digest=createHash('sha256').update(JSON.stringify(body)).digest('hex');
 if(!seal||seal.sealed!==true||seal.recordDigest!==candidate.base||digest!==candidate.base||artifact.recordId!==candidate.recordId)throw Error('Local seal mismatch');
 if(artifact.independentAudit!=='NOT_PERFORMED'||artifact.gateCounted!==false||artifact.classificationBasis!=='PILOT_ASSUMPTION')throw Error('Unexpected local evidence status');
 const fields=['ebitdaMargin','revenueGrowth','marginResilience','debtEbitda','roic','priceContribution','peRatio'];
 return Object.fromEntries(fields.map(field=>{
  if(Object.prototype.hasOwnProperty.call(candidate.metrics,field)){
   if(candidate.metrics[field]!==artifact.inputs[field]||Object.prototype.hasOwnProperty.call(artifact.withheld,field))throw Error('Present value conflict: '+field);
   return [field,{status:'PRESENT_CANDIDATE',value:candidate.metrics[field]}];
  }
  const reason=artifact.withheld?.[field];
  if(typeof reason!=='string'||!reason.trim()||Object.prototype.hasOwnProperty.call(artifact.inputs,field))throw Error('Missing field reason conflict: '+field);
  // An omitted or unverified input is MISSING, not evidence of genuine NA.
  return [field,{status:'MISSING_CANDIDATE',reason}];
 }));
}
export function replay(history:readonly History[]){
 if(history.length!==4)throw Error('Exactly four source periods are expected');
 const periods=history.map(h=>{
  const m=/^FY(\d{4})-(\d{2})$/.exec(h.fiscalYear);if(!m)throw Error('Invalid fiscal year');
  const year=Number(m[1])+1;if(year%100!==Number(m[2]))throw Error('Invalid fiscal-year range');
  if(!/^[a-f0-9]{64}$/.test(h.sha256)||!Number.isInteger(h.pdfPage)||h.pdfPage<=0)throw Error('Invalid source reference');
  const end=`${year}-03-31`;const src={kind:'FILING' as const,ref:`sha256:${h.sha256}#pdfPage=${h.pdfPage}`};
  const val=(v:string)=>{const n=Number(v);if(typeof v!=='string'||!v.trim()||!Number.isFinite(n))throw Error('Missing or invalid source term');return present(n,src,{periodEnd:end,basis:'AS_FILED'});};
  const values={REVENUE_FROM_OPERATIONS:val(h.values.revenue),PROFIT_BEFORE_TAX:val(h.values.pbt),
   FINANCE_COSTS:val(h.values.finance),DEPRECIATION_AND_AMORTISATION:val(h.values.da)};
  const derived=deriveLineItems(values,end).values;
  if(derived.EBITDA?.presence!=='PRESENT')throw Error('Canonical EBITDA derivation withheld');
  return {periodEnd:end,fiscalYear:year,periodStart:`${year-1}-04-01`,basis:'AS_FILED',statementScope:'CONSOLIDATED',
   periodType:'ANNUAL',quarterForm:null,filingRef:src.ref,filedAt:'',values,derived};
 }).sort((a,b)=>b.fiscalYear-a.fiscalYear);
 if(new Set(periods.map(p=>p.fiscalYear)).size!==4||periods[0].fiscalYear!==2026||periods.some((p,i)=>p.fiscalYear!==2026-i))throw Error('Expected consecutive FY2023–FY2026');
 const content:any={issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
 const context:any={content,issuerId:'DABUR',legalName:'Dabur India Limited',sector:'Consumer',asOf:'2026-09-30',datasetVersion:null,period:null,prior:null,statementScope:'CONSOLIDATED',policy:DEFAULT_QUALIFICATION_POLICY};
 const series:any={annual:periods,quarterly:[],ttm:null,statementScope:'CONSOLIDATED',scopeSubstitution:false,excludedForScope:[],notes:[]};
 const resolver=new FieldResolver(content,context,series,periods[0] as any,periods[1] as any);
 const expected={ebitdaMargin:'EBITDA_MARGIN_PCT',revenueGrowth:'REVENUE_GROWTH_YOY_PCT',marginResilience:'MARGIN_RESILIENCE_INDEX'} as const;
 const results=Object.fromEntries(Object.entries(expected).map(([field,id])=>{
  const mapping=getEngineProfile('sector.consumer')?.fields.find(f=>f.field===field);
  if(!mapping||mapping.source.kind!=='DERIVATION'||mapping.source.derivationId!==id)throw Error(`Consumer mapping changed: ${field}`);
  const result=resolver.resolve(mapping);
  if(result.outcome!=='RESOLVED')throw Error(`${field} derivation failed: ${JSON.stringify(result)}`);
  return [field,{value:result.value,note:result.note}];
 })) as Record<keyof typeof expected,{value:number;note:string}>;
 return {value:results.marginResilience.value,note:results.marginResilience.note,metrics:results,periods:periods.map(p=>({periodEnd:p.periodEnd,filingRef:p.filingRef,
  ebitda:p.derived.EBITDA?.value,revenue:p.values.REVENUE_FROM_OPERATIONS.value}))};
}
if(require.main===module){
 // The Python source-row reader verifies the extract pin and labels on every run.
 const root=resolve(__dirname,'../..');
 const data=JSON.parse(execFileSync('python',['-B',resolve(root,'scripts/consumer_record_audit_filing_check.py')],{cwd:root,encoding:'utf8'}));
 const record=data.results.find((r:any)=>r.recordId==='sector.consumer:DABUR:2026-03-31');
 const item=record?.checks.find((c:any)=>c.field==='marginResilience');
 if(!item||item.history.length!==4)throw Error('Source recheck missing');
 const result=replay(item.history);
 const poolBytes=readFileSync(resolve(root,'handoff/consumer-e06-2026-12-13/reviews/consumer_asian_capital_pool.review.json'));
 const poolPin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
 if(createHash('sha256').update(poolBytes).digest('hex')!==poolPin)throw Error('Pool pin mismatch');
 const pool=JSON.parse(poolBytes.toString('utf8'));const matches=pool.observations.filter((o:any)=>o.recordId===record.recordId);
 if(matches.length!==1)throw Error('Candidate missing or ambiguous');const candidate=matches[0];
 const local=JSON.parse(readFileSync(resolve(root,'handoff/consumer-e06-2026-12-13/reconstructed-pilot/DABUR_FY2025-26/consumer_v3_local_seal.json'),'utf8'));
 const dispositions=candidateDispositions(candidate,local);
 const extractBytes=readFileSync(resolve(root,'handoff/consumer-e06-2026-12-13/reviews/consumer_record_audit_pages.review.json'));
 if(createHash('sha256').update(extractBytes).digest('hex')!==data.reviewSha256)throw Error('Extract pin mismatch');
 const extract=JSON.parse(extractBytes.toString('utf8'));
 const doc=extract.documents.filter((d:any)=>d.ref==='docs/DABUR/FY2025-26/ANNUAL_REPORT/dabur-annual-report-2025-26.pdf');
 const pages=doc.length===1?doc[0].extractedPages.filter((p:any)=>p.pdfPage===412):[];
 if(pages.length!==1||!/Date\s*:\s*07 May 2026/i.test(pages[0].text))throw Error('Statement signature date missing');
 const fields=['ebitdaMargin','revenueGrowth','marginResilience'] as const;
 if(Object.keys(candidate.metrics).sort().join('|')!==[...fields].sort().join('|'))throw Error('Candidate input set changed');
 for(const f of fields)if(Math.abs(result.metrics[f].value-Number(candidate.metrics[f]))>0.00000051)throw Error('Resolver/candidate disagreement: '+f);
 const derivedInputs=Object.fromEntries(fields.map(f=>[f,result.metrics[f].value]));
 const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
 const scored=engine.score({segment:candidate.segment,...derivedInputs} as ConsumerInput);
 const original=engine.score({segment:candidate.segment,...candidate.metrics} as ConsumerInput);
 if(JSON.stringify(scored)!==JSON.stringify(original)||scored.composite!==candidate.composite)throw Error('Re-derived output differs from candidate score');
 console.log(JSON.stringify({schema:'consumer-dabur-source-resilience-replay/1',status:'EXTRACT_REPLAY_NOT_GATE_EVIDENCE',recordId:record.recordId,
  extractSha256:data.reviewSha256,poolSha256:poolPin,decimalRecomputed:item.independentCalculation,candidate:item.candidate,resolver:result,
  recordReplay:{candidateMetrics:candidate.metrics,rederivedMetrics:derivedInputs,engineOutput:scored,calculatedCompositeMatches:true,segment:candidate.segment,
   classificationBasis:local.classificationBasis,dispositions,statementSignedDate:'2026-05-07',statementSignedDateIsPublicationEvidence:false},
  independentRecordAuditComplete:false,sourcePdfBytesRead:false,gateCounted:false,frozen:false,
  limitations:['Source-page text and reported PDF hashes supplied by Windows; original PDF bytes not re-read.',
   '2026-09-30 is a hypothetical evaluation clock for the resolver, not proof of publication or availability.',
   'This replays the four periods supplied, not a determination that the full eligible lookback is complete.',
   'The four missing-field statuses reproduce the local seal; this is not proof that disclosures do not exist or a genuine NA. Independent source and classification review remains open.',
   'All three populated inputs replay, but source interpretation, classification, zero estimates and an independent full-record audit remain unverified.']},null,2));
}
