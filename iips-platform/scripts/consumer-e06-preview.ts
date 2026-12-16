/** Read-only Consumer E-06 projection. No freeze, waiver, admission or state update.
 * Run alongside consumer-pool-audit.ts. Uses the exact matched Windows audit report.
 */
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {correctedPool} from './consumer-asian-correction';
import {OBSERVATION_FLOORS,e06Shortfalls,datasetDigestOf} from './lib/w11deGate';
import {getEngineProfile} from '../src/investment/qualification/mapping';
import {FieldResolver} from '../src/investment/qualification/resolve';
import {DEFAULT_QUALIFICATION_POLICY,type DatasetContent} from '../src/investment/qualification/types';
import type {FinancialPeriodView} from '../src/investment/assessment/types';
import {present} from '../src/investment/contracts/observation';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';

const engineId='sector.consumer';
const reportPin='7672bbc16668d0fa502f49c7dc88a374e8ec5c7f2d285322d60aa227a9c7b809';
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
function check(ok:unknown,msg:string):asserts ok {if(!ok)throw Error(msg);}

// Replay at the documented HUL historical price assessment, not at today's date.
// No earlier filing timestamps are inferred. This is a derivation check, not live qualification.
export function resilience(sources:any[],pins:Record<string,string>){
  const mapping=getEngineProfile(engineId)?.fields.find(f=>f.field==='marginResilience');
  check(mapping?.source.kind==='DERIVATION' && mapping.source.derivationId==='MARGIN_RESILIENCE_INDEX','Missing Consumer mapping');
  const annual:FinancialPeriodView[]=sources.map(s=>{
    const {periodEnd,externalRef,sha256,pdfPage,values:v}=s;
    check(pins['docs/'+externalRef.slice(9)]===sha256 && pdfPage>0,'Unpinned HUL annual statement');
    const fiscalYear=Number(periodEnd.slice(0,4));
    const ref=`sha256:${sha256}#pdfPage=${pdfPage}`;
    const ebitda=v.PROFIT_BEFORE_TAX+v.FINANCE_COSTS+v.DEPRECIATION_AND_AMORTISATION;
    return {periodEnd,fiscalYear,periodStart:`${fiscalYear-1}-04-01`,basis:'AS_FILED',statementScope:'CONSOLIDATED',
      periodType:'ANNUAL',quarterForm:null,filingRef:externalRef,filedAt:fiscalYear===2025?'2025-05-29':'',
      values:{REVENUE_FROM_OPERATIONS:present(v.REVENUE_FROM_OPERATIONS,{kind:'FILING',ref},{periodEnd,basis:'AS_FILED'})},
      derived:{EBITDA:present(ebitda,{kind:'DERIVED',ref},{periodEnd,basis:'DERIVED'})}};
  });
  annual.sort((a,b)=>b.fiscalYear-a.fiscalYear);
  check(annual[0]?.periodEnd==='2025-03-31','Unexpected HUL target');
  const content:DatasetContent={issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
  const resolver=new FieldResolver(content,{content,issuerId:'HINDUSTAN_UNILEVER',legalName:'Hindustan Unilever Limited',
    sector:'Consumer',asOf:'2025-05-30',datasetVersion:null,period:null,prior:null,statementScope:'CONSOLIDATED',policy:DEFAULT_QUALIFICATION_POLICY},
    {annual,quarterly:[],ttm:null,statementScope:'CONSOLIDATED',scopeSubstitution:false,excludedForScope:[],notes:[]},annual[0],annual[1]??null);
  const result=resolver.resolve(mapping);
  check(result.outcome==='RESOLVED' && typeof result.value==='number' && result.unit==='INDEX',`Margin resilience refused: ${result.note}`);
  return {derivation:mapping.source.derivationId,asOf:'2025-05-30',value:result.value,note:result.note,
    sources:sources.map(({periodEnd,pdfPage,sha256})=>({periodEnd,pdfPage,sha256}))};
}

export function preview(pilot:string,dir:string){
  const report=read(join(dir,'consumer_corrected_pool.review.json'));
  check(hash(report)===reportPin,'Expected the verified corrected pool');
  const {report:summary,docs,revisions}=correctedPool(pilot,dir);
  check(hash({...summary,sourceHashesVerified:docs.size})===reportPin,'Local replay differs from corrected pool');
  for(const r of revisions){
    const stored=read(join(pilot,`ASIAN_PAINTS_${r.fiscalYear}`,'consumer_v3_revenue_revision.json'));
    check(hash(stored)===hash(r),'Missing or altered revenue revision');
  }
  const target=summary.observations.find(o=>o.recordId==='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31');
  check(target,'No HUL FY25 observation');
  const {seal,...base}=read(join(pilot,'HINDUSTAN_UNILEVER_FY2024-25','consumer_v3_local_seal.json'));
  check(hash(base)===target.base && seal.recordDigest===target.base,'HUL base changed');
  const path=resilience(base.sources,report.sourcePins);
  check(path.value===Number(target.metrics.marginResilience.toFixed(6)),'Resolver and audit disagree');
  const floor=OBSERVATION_FLOORS.find(f=>f.engineId===engineId);
  const cal=loadConsumerCalibrationV3();
  check(floor && floor.minimumBandFamiliesExercised===Object.keys(cal.bandScores).length,'Consumer floor/calibration mismatch');
  check(summary.provisionalSegments.every(s=>Object.prototype.hasOwnProperty.call(cal.segments,s)),'Unknown segment');
  // Counterfactual coverage only: use the pool sizes, but deliberately leave freeze and
  // independent source audit fields absent. Never count a missing field as genuine NA.
  const projected={realIssuerObservations:summary.records,bandFamiliesExercised:Object.values(summary.counts).filter(n=>n>0).length,
    fiscalYears:summary.years.length,segments:summary.provisionalSegments,businessModels:summary.provisionalModels,
    derivationsExercised:[path.derivation],evidencePath:'pilot/'};
  const shortfalls=e06Shortfalls(engineId,floor,projected);
  // V-09 is stricter than the E-06 family count. Only observed values can straddle a cut.
  const families:Record<string,string>={ebitdaMargin:'CM-001-ebitda-margin',revenueGrowth:'CM-002-revenue-growth',
    debtEbitda:'CM-003-leverage',roic:'CM-005-roic',priceContribution:'CM-006-pricing-power',
    marginResilience:'CM-008-margin-resilience',peRatio:'CM-009-valuation'};
  const thresholdCoverage=Object.entries(families).map(([metric,id])=>{
    const values=summary.observations.map(o=>o.metrics[metric]).filter(Number.isFinite);
    const min=Math.min(...values),max=Math.max(...values);
    const cuts=new Set<number>();
    for(const rule of (cal.bandScores as Record<string,readonly (readonly unknown[])[]>)[id]){
      for(const cut of rule.slice(1,-1))if(typeof cut==='number')cuts.add(cut);
    }
    return {metric,id,count:values.length,min,max,crossed:[...cuts].filter(v=>min<v&&v<max)};
  });
  const v09Gaps=thresholdCoverage.filter(r=>!r.crossed.length).map(r=>r.metric);
  return {schema:'consumer-e06-preview/2',thresholdCoverage,v09Gaps,engineId,gateCounted:false,frozen:false,certified:false,sourceAuditClaimed:false,
    auditReportPin:reportPin,poolFingerprintNotFreezeDigest:datasetDigestOf(summary.observations),
    sourceVerification:'Prior Windows audit; no fresh byte check in this preview',provisionalCoverage:projected,
    fullPoolMetricCounts:summary.counts,derivationReplay:path,projectedShortfalls:shortfalls,
    limitations:['Local classifications are provisional.','Source interpretation and estimation exclusions are not certified by numerical replay.',
      'No dataset freeze or gate-state mutation.']};
}
if(require.main===module){
  try{
    const dir=process.argv[2]??join(homedir(),'Downloads');
    const report=preview(resolve(__dirname,'../../pilot'),dir);
    const file=join(dir,'consumer_e06_preview_v2.review.json');
    if(!existsSync(file))writeFileSync(file,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
    check(hash(read(file))===hash(report),'Different preview exists; rename it before rerunning');
    console.log('MARGIN_RESILIENCE_INDEX:',report.derivationReplay.value,'| Preview only, not gate-counted.');
    console.log('V-09 missing threshold crossings:',report.v09Gaps);console.log(report.projectedShortfalls.join('\n'));console.log(file);
  }catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}
}
