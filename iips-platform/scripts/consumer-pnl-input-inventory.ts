/** Exploratory inventory of four base P&L terms; NOT a completed input audit. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {auditData} from './consumer-asian-capital-audit';
const hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
const poolPin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
const proposalPin='339f12e567e0c91b23c6df2853126387d0b914c602c19184082a5a5df3f56456';
const aliases:Record<string,string>={REVENUE_FROM_OPERATIONS:'revenue',revenue:'revenue',PROFIT_BEFORE_TAX:'pbt',pbt:'pbt',FINANCE_COSTS:'finance',financeCosts:'finance',DEPRECIATION_AND_AMORTISATION:'depreciation',depreciationAndAmortisation:'depreciation'};
type Entry={recordId:string,issuer:string,periodEnd:string,field:string,value:number,locators:{sourceSha256:string,pdfPage:number}[],selected:boolean,operatorCarryover:boolean};
export function inventoryPnlTerms(observations:any[],bases:Map<string,any>,sampleIds:string[]){
 if(new Set(sampleIds).size!==sampleIds.length||sampleIds.some(id=>!observations.some(r=>r.recordId===id)))throw Error('Invalid proposed sample');
 const terms:Entry[]=[];
 for(const obs of observations){
  const base=bases.get(obs.recordId);if(!base||base.recordId!==obs.recordId||base.seal?.recordDigest!==obs.base||base.gateCounted!==false)throw Error(`Invalid base ${obs.recordId}`);
  if(!Array.isArray(base.sources)||!base.sources.length)throw Error(`Missing sources ${obs.recordId}`);
  for(const source of base.sources){
   const locations=source.annualReport?[source.annualReport,source.resultsRelease]:[source];
   if(!/^\d{4}-\d{2}-\d{2}$/.test(source.periodEnd)||locations.some((x:any)=>!x||! /^[0-9a-f]{64}$/.test(x.sha256)||!Number.isInteger(x.pdfPage)||x.pdfPage<1))throw Error(`Invalid source ${obs.recordId}`);
   const locators=locations.map((x:any)=>({sourceSha256:x.sha256,pdfPage:x.pdfPage}));
   const fields=new Set<string>();
   for(const [key,value] of Object.entries(source.values??{})){
    const field=aliases[key];if(!field)continue;
    if(fields.has(field)||typeof value!=='number'||!Number.isFinite(value))throw Error(`Invalid field ${obs.recordId}`);
    fields.add(field);terms.push({recordId:obs.recordId,issuer:obs.issuer,periodEnd:source.periodEnd,field,value,locators,selected:sampleIds.includes(obs.recordId),operatorCarryover:(source.operatorCarryovers??[]).includes(key)});
   }
   if(fields.size!==4)throw Error(`Missing P&L fields ${obs.recordId} ${source.periodEnd}`);
  }
 }
 const groups=new Map<string,Entry[]>();for(const t of terms){const key=JSON.stringify([t.issuer,t.periodEnd,t.field]);groups.set(key,[...(groups.get(key)??[]),t]);}
 const unique=[...groups].map(([key,items])=>({key:JSON.parse(key),values:[...new Set(items.map(t=>t.value))],occurrences:items.length,selected:items.some(t=>t.selected),sources:[...new Set(items.flatMap(t=>t.locators.map(l=>l.sourceSha256)))]}));
 return {occurrences:terms.length,selectedOccurrences:terms.filter(t=>t.selected).length,distinctIssuerPeriodFields:unique.length,
  selectedDistinctIssuerPeriodFields:unique.filter(t=>t.selected).length,conflictingDistinctFields:unique.filter(t=>t.values.length>1),
  operatorCarryoverOccurrences:terms.filter(t=>t.operatorCarryover).length,terms,unique};
}
if(require.main===module){
 const root=resolve(__dirname,'../..'),h=join(root,'handoff/consumer-e06-2026-12-13'),pilot=join(h,'reconstructed-pilot'),reviews=join(h,'reviews');
 const poolBytes=readFileSync(join(reviews,'consumer_asian_capital_pool.review.json')),sampleBytes=readFileSync(join(h,'consumer-minimum-audit-proposal.json'));
 if(hash(poolBytes)!==poolPin||hash(sampleBytes)!==proposalPin)throw Error('Pool or proposal pin mismatch');
 const saved=JSON.parse(poolBytes.toString()),proposal=JSON.parse(sampleBytes.toString());const {inv}=auditData(pilot,reviews);
 if(JSON.stringify(saved.observations)!==JSON.stringify(inv.observations)||proposal.poolSha256!==poolPin)throw Error('Pool reconstruction mismatch');
 const dispositions=JSON.parse(readFileSync(join(h,'consumer-pool-disposition-inventory.json'),'utf8'));
 const bases=new Map<string,any>();for(const o of inv.observations){const d=dispositions.records.find((x:any)=>x.recordId===o.recordId);if(!d||!['consumer_v3_local_seal.json','consumer_v3_revenue_revision.json'].includes(d.baseArtifact))throw Error('Missing active base');
  const b=JSON.parse(readFileSync(join(pilot,`${o.issuer}_${o.fiscalYear}`,d.baseArtifact),'utf8').replace(/^\uFEFF/,''));bases.set(o.recordId,b);}
 const result=inventoryPnlTerms(inv.observations,bases,proposal.sample.map((s:any)=>s.recordId));
 console.log(JSON.stringify({schema:'consumer-pnl-input-inventory/1',status:'EXPLORATORY_NOT_AUDITED',poolSha256:poolPin,proposalSha256:proposalPin,
  ...result,denominatorScope:'Four stored P&L terms for each source period in active base seals only; record-term occurrences and issuer-period-field deduplication shown separately.',
  excluded:'Capital and price-contribution supplements, valuation, classification, source eligibility and any unstored raw terms; existing conflicts and alternate restated sources are not resolved.',
  selectedDoesNotMeanAudited:true,independentAuditComplete:false,gateCounted:false,frozen:false},null,2));
}
