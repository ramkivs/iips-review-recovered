/** Active local-seal field reconciliation. Diagnostic only: no source admission or gate changes. */
import {createHash} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {auditData} from './consumer-asian-capital-audit';
const root=resolve(__dirname,'../..'),h=join(root,'handoff/consumer-e06-2026-12-13'),pilot=join(h,'reconstructed-pilot'),reviews=join(h,'reviews');
const fields=['ebitdaMargin','revenueGrowth','marginResilience','debtEbitda','roic','priceContribution','peRatio'] as const;
const hash=(b:Buffer|string)=>createHash('sha256').update(b).digest('hex');
const pin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
const data=readFileSync(join(reviews,'consumer_asian_capital_pool.review.json'));if(hash(data)!==pin)throw Error('Pool mismatch');
const saved=JSON.parse(data.toString());const {inv}=auditData(pilot,reviews);
if(JSON.stringify(saved.observations)!==JSON.stringify(inv.observations))throw Error('Population mismatch');
function load(p:string){return JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));}
export function reconcileConsumerDisposition(r:any,candidates:readonly {name:string;record:any}[],supplements:readonly {name:string;record:any}[]){
 const base=candidates.filter(x=>x.record.seal?.recordDigest===r.base);
 if(base.length!==1)throw Error(`Active base missing or ambiguous: ${r.recordId}`);
 const seal=base[0].record;
 if(seal.recordId!==r.recordId||seal.gateCounted!==false||seal.independentAudit!=='NOT_PERFORMED')throw Error(`Unexpected base status: ${r.recordId}`);
 const match=supplements.filter(x=>x.record.seal?.recordDigest===r.supplement);
 if((r.supplement===null&&match.length!==0)||(r.supplement!==null&&match.length!==1))throw Error(`Active supplement missing or ambiguous: ${r.recordId}`);
 const s=match[0]?.record;
 if(s&&(s.baseSeal!==r.base||s.recordId!==r.recordId||s.gateCounted!==false||s.independentAudit!=='NOT_PERFORMED'))throw Error(`Supplement binding mismatch: ${r.recordId}`);
 const inputs=s?.inputs??seal.inputs;
 if(inputs.segment!==r.segment||inputs.businessModel!==r.businessModel)throw Error(`Classification mismatch: ${r.recordId}`);
 const dispositions=fields.map(field=>{
  const present=Object.prototype.hasOwnProperty.call(r.metrics,field);
  if(present){
   const v=inputs[field];if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v-r.metrics[field])>1e-12)throw Error(`Value mismatch ${r.recordId} ${field}`);
   const baseValue=seal.inputs[field];const origin=typeof baseValue==='number'&&Math.abs(baseValue-v)<1e-12?'BASE':'SUPPLEMENT';
   return {field,status:'PRESENT_CANDIDATE',value:r.metrics[field],origin,admitted:false};
  }
  if(Object.prototype.hasOwnProperty.call(inputs,field))throw Error(`Unaccounted input ${r.recordId} ${field}`);
  const reason=s?.withheld?.[field]??seal.withheld?.[field]??null;
  return {field,status:'MISSING_CANDIDATE',reason,admitted:false};
 });
 return {recordId:r.recordId,classificationBasis:seal.classificationBasis,baseArtifact:base[0].name,baseDigest:r.base,
  supplementArtifact:match[0]?.name??null,supplementDigest:r.supplement,dispositions,
  operatorCarryovers:(Array.isArray(seal.sources)?seal.sources:[]).filter((x:any)=>Array.isArray(x.operatorCarryovers)&&x.operatorCarryovers.length)
   .map((x:any)=>({fiscalYear:x.fiscalYear,pdfPage:x.pdfPage,fields:x.operatorCarryovers})),gateCounted:false};
}
if(require.main===module){
const records=inv.observations.map((r:any)=>{
 const dir=join(pilot,`${r.issuer}_${r.fiscalYear}`);
 const readChoices=(names:string[])=>names.filter(n=>existsSync(join(dir,n))).map(n=>({name:n,record:load(join(dir,n))}));
 return reconcileConsumerDisposition(r,readChoices(['consumer_v3_local_seal.json','consumer_v3_revenue_revision.json']),
  readChoices(['consumer_v3_capital_supplement.json','consumer_v3_contribution_supplement.json','consumer_v3_pe_supplement.json']));
});
const present=records.flatMap((r:any)=>r.dispositions).filter((d:any)=>d.status==='PRESENT_CANDIDATE').length;
const missing=records.flatMap((r:any)=>r.dispositions).filter((d:any)=>d.status==='MISSING_CANDIDATE');
const unresolvedReason=missing.filter((d:any)=>typeof d.reason!=='string'||!d.reason.trim()).length;
if(records.length!==14||present!==43||missing.length!==55)throw Error('Unexpected disposition cardinality');
console.log(JSON.stringify({schema:'consumer-pool-disposition-inventory/1',status:'LOCAL_SEAL_RECONCILIATION_NOT_ADMISSION',poolSha256:pin,
 recordsChecked:14,populatedMetricValues:present,missingMetricValues:missing.length,missingWithoutRecordedReason:unresolvedReason,
 fields:fields.map(field=>({field,present:records.filter((r:any)=>r.dispositions.find((d:any)=>d.field===field).status==='PRESENT_CANDIDATE').length,
  missing:records.filter((r:any)=>r.dispositions.find((d:any)=>d.field===field).status==='MISSING_CANDIDATE').length})),
 classificationBasisCounts:Object.fromEntries([...new Set(records.map((r:any)=>r.classificationBasis))].map(b=>[b,records.filter((r:any)=>r.classificationBasis===b).length])),
 independentRecordsAudited:0,genuineNaVerified:0,noEstimateStatus:'UNKNOWN',sourcePdfBytesRead:false,
 records,gateCounted:false,frozen:false,
 limitations:['Missing reason is a local pilot claim, not verified source evidence or a genuine NA.',
  'Seals and supplements are reconstructed and compared; original PDF bytes, interpretation, time eligibility and completeness are not validated.',
  'Operator carryover identifies a transcription route, not proof of an estimate or an error.',
  'Reported classification and no-estimate status are not established by value reconciliation.']},null,2));

}
