/** Local diagnostic: replay current-pool resilience through FieldResolver, without writing gate/evidence. */
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {auditData} from './consumer-asian-capital-audit';
import {getEngineProfile} from '../src/investment/qualification/mapping';
import {FieldResolver} from '../src/investment/qualification/resolve';
import {DEFAULT_QUALIFICATION_POLICY} from '../src/investment/qualification/types';
import {present} from '../src/investment/contracts/observation';

const repo=resolve(__dirname,'../..');
const root=join(repo,'handoff/consumer-e06-2026-12-13');
const pilot=join(root,'reconstructed-pilot');
const reviews=join(root,'reviews');
const {inv,docs}=auditData(pilot,reviews); // verifies pinned base records, revisions and supplements before use
const mapping=getEngineProfile('sector.consumer')?.fields.find(f=>f.field==='marginResilience');
if (!mapping || mapping.source.kind!=='DERIVATION' || mapping.source.derivationId!=='MARGIN_RESILIENCE_INDEX') throw Error('Consumer mapping changed');
const content:any={issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
const rows=[];
for (const o of inv.observations) {
 if (typeof o.metrics.marginResilience!=='number') continue;
 const record=JSON.parse(readFileSync(join(pilot,`${o.issuer}_${o.fiscalYear}`,o.issuer==='ASIAN_PAINTS'?'consumer_v3_revenue_revision.json':'consumer_v3_local_seal.json'),'utf8'));
 if (record.scope!=='CONSOLIDATED_AS_FILED') throw Error(`Unsupported scope ${o.recordId}: ${record.scope}`);
 const annual:any[]=record.sources.map((s:any)=>{
  const v=s.values, year=Number(s.periodEnd.slice(0,4));
  const revenue=v.REVENUE_FROM_OPERATIONS??v.revenue;
  const pbt=v.PROFIT_BEFORE_TAX??v.pbt, finance=v.FINANCE_COSTS??v.financeCosts, da=v.DEPRECIATION_AND_AMORTISATION??v.depreciationAndAmortisation;
  const ebitda=pbt+finance+da;
  if (![revenue,pbt,finance,da,ebitda].every(Number.isFinite) || (s.ebitda!==undefined && Math.abs(s.ebitda-ebitda)>1e-7)) throw Error(`Bad source ${o.recordId} ${s.periodEnd}`);
  const ref=s.externalRef??s.annualReport?.externalRef??`pinned:${s.sha256}`;
  const sha=s.sha256??s.annualReport?.sha256;
  if (!sha || ![...docs.values()].includes(sha)) throw Error(`Source not in pool pins: ${o.recordId} ${s.periodEnd}`);
  const source={kind:'FILING' as const,ref:`sha256:${sha}`};
  return {periodEnd:s.periodEnd,fiscalYear:year,periodStart:`${year-1}-04-01`,basis:'AS_FILED',statementScope:'CONSOLIDATED',periodType:'ANNUAL',quarterForm:null,filingRef:ref,filedAt:'',
   values:{REVENUE_FROM_OPERATIONS:present(revenue,source,{periodEnd:s.periodEnd,basis:'AS_FILED'})},
   derived:{EBITDA:present(ebitda,{kind:'DERIVED',ref:source.ref},{periodEnd:s.periodEnd,basis:'DERIVED'})}};
 }).sort((a:any,b:any)=>b.fiscalYear-a.fiscalYear);
 const target=annual[0];
 if (target.periodEnd!==o.recordId.split(':').at(-1)) throw Error(`Wrong target ${o.recordId}`);
 const asOf=target.periodEnd;
 const resolver=new FieldResolver(content,{content,issuerId:o.issuer,legalName:o.issuer,sector:'Consumer',asOf,datasetVersion:null,period:null,prior:null,statementScope:'CONSOLIDATED',policy:DEFAULT_QUALIFICATION_POLICY} as any,
   {annual,quarterly:[],ttm:null,statementScope:'CONSOLIDATED',scopeSubstitution:false,excludedForScope:[],notes:[]} as any,target,annual[1]??null);
 const result=resolver.resolve(mapping);
 if (result.outcome!=='RESOLVED' || result.unit!=='INDEX' || result.value!==Number(o.metrics.marginResilience.toFixed(6))) throw Error(`Mismatch ${o.recordId}: ${JSON.stringify(result)}`);
 rows.push({recordId:o.recordId,years:annual.map(p=>p.fiscalYear).reverse(),margins:annual.map(p=>100*p.derived.EBITDA.value/p.values.REVENUE_FROM_OPERATIONS.value).reverse(),value:result.value,note:result.note});
}
if (rows.length!==9) throw Error(`Unexpected resilience count ${rows.length}`);
console.log(JSON.stringify({boundary:'LOCAL_DIAGNOSTIC_ONLY',gateCounted:false,independentSourceAudit:false,filesRehashed:false,verifiedPoolRecords:inv.observationCount,sourceIdentities:docs.size,results:rows},null,2));
