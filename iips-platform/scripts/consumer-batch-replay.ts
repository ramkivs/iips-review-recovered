/** Local-only replay of the reviewed December batch. No registration, gate or HUL writes.
 * tsx scripts/consumer-batch-replay.ts --seal|--verify [review-directory]
 * JSON pins hash JSON.stringify(parsed) so CRLF changes are harmless. */
import {createHash} from 'node:crypto';
import {readFileSync, existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {homedir} from 'node:os';
import {resolveExternalArchiveRoot,reverifyExternalArchive} from '../src/qualification/observations/externalArchive';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';

const pins={batch:'2d2c226d6b7b476899ce083de985cd3d62cf048732b1ab80aef33c7ef39256b0',
  layout:'9d5dfde7f503939bac60472b1a180402f2c0b0f2d2a20e90e9e73bb287ab1ea7',
  calibration:'73fc19d7400bf2ccd9cc9face9064d9f7d27be297485630025aaa13936e51f15'};
const repo=resolve(__dirname,'../..');
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function check(ok:unknown,msg:string):asserts ok {if(!ok) throw Error(msg);}
const fields=['REVENUE_FROM_OPERATIONS','PROFIT_BEFORE_TAX','FINANCE_COSTS','DEPRECIATION_AND_AMORTISATION'];
type Row={row:number,labels:string[],years:string[],numericCells:[number,string][]};
type Plan={issuer:string,segment:string,businessModel:string,panel:string,pages:number[]};
const plans:Plan[]=[
  {issuer:'DABUR',segment:'staples',businessModel:'multi-brand',panel:'full',pages:[355,411,346,412]},
  {issuer:'ASIAN_PAINTS',segment:'discretionary',businessModel:'branded',panel:'left',pages:[191,210,223,233]},
  {issuer:'NESTLE_INDIA',segment:'staples',businessModel:'multi-brand',panel:'full',pages:[127,119]},
];
const fy=(end:number)=>`FY${end-1}-${end%100}`;
function amount(cell:[number,string]) {
  const token=cell[1].replace(/,/g,'');
  check(/^\d+(\.\d+)?$/.test(token),'Ambiguous number');
  return Number(token);
}
function extract(plan:Plan,end:number,pdfPage:number,docs:any[]) {
  const {issuer,panel}=plan;
  const doc=docs.find(d=>d.issuer===issuer && d.folderYear===fy(end) && d.kind==='ANNUAL_REPORT');
  const l=doc.layouts.find((p:any)=>p.pdfPage===pdfPage && p.panel===panel);
  const million=issuer==='NESTLE_INDIA';
  check(['consolidated','annual','march','pnl',million?'million':'crore'].every(k=>l.signals.includes(k)) &&
    !l.signals.includes('standalone'),`Invalid scope: ${issuer} ${end}`);
  const rows:Row[]=l.rows;
  check(rows.some(r=>r.years.includes(String(end))), 'Missing period header');
  const selected=fields.map(k=>{
    // Asian Paints has an intermediate profit subtotal also containing the D&A words.
    // Only the separate note-backed expense line is eligible on these four pinned pages.
    const hits=rows.filter(r=>r.labels.includes(k) && r.numericCells.length>=2 &&
      (k!==fields[3] || r.numericCells.length===3));
    check(hits.length===1,`Ambiguous ${issuer} ${end} ${k}`);
    return hits[0];
  });
  const pairs=selected.map(r=>r.numericCells.slice(-2));
  check(pairs.every(pair=>pair.every(([x],i)=>Math.abs(x-pairs[0][i][0])<2)), 'Column drift');
  const column=(i:number)=>Object.fromEntries(fields.map((k,j)=>[k,amount(pairs[j][i])]));
  const raw=column(0),comparative=column(1);
  const values=Object.fromEntries(fields.map(k=>[k,million?Number((raw[k]/10).toFixed(2)):raw[k]]));
  const revenue=values[fields[0]], ebitda=Number((values[fields[1]]+values[fields[2]]+values[fields[3]]).toFixed(2));
  check(revenue>0 && Number.isFinite(ebitda),'Invalid denominator or amounts');
  return {fiscalYear:fy(end),periodEnd:`${end}-03-31`,sourcePdf:doc.sourcePdf,sha256:doc.sha256,pdfPage,panel,
    rows:selected.map(r=>r.row),sourceUnit:million?'INR_MILLIONS':'INR_CRORES',raw,comparative,
    comparativeUsed:false,values,unit:'INR_CRORES',ebitda,margin:100*ebitda/revenue};
}
export function replay(directory:string){
  const batch=read(join(directory,'consumer_batch.review.json'));
  const layout=read(join(directory,'consumer_layout.review.json'));
  check(hash(batch)===pins.batch && hash(layout)===pins.layout,'Expected original 72-PDF batch and matching layout JSON');
  const refs=Object.values(batch.issuers).flatMap((v:any)=>v.documents);
  check(refs.length===72 && new Set(refs.map(d=>d.sha256)).size===72,'Batch count/uniqueness mismatch');
  for(const d of layout.documents){
    const ref=`external:${d.issuer}/${d.folderYear}/${d.kind}/${d.sourcePdf}`;
    check(refs.some(r=>r.externalRef===ref && r.sha256===d.sha256),'Layout/source mismatch');
  }
  check(hash(read(join(repo,'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json')))===pins.calibration,'Calibration mismatch');
  const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
  const records=[];
  for(const plan of plans){
    const {issuer,segment,businessModel,pages}=plan;
    const history=pages.map((page,i)=>extract(plan,2027-pages.length+i,page,layout.documents));
    for(let i=1;i<history.length;i++) check(hash(history[i].comparative)===hash(history[i-1].raw),`${issuer}: prior values differ`);
    if(issuer==='DABUR') for(const row of history){
      const doc=refs.find(r=>r.sha256===row.sha256);
      check(fields.every(k=>row.raw[k]===doc.pnlCandidate.values[k]),'Dabur input mismatch');
    }
    for(const end of [2025,2026]){
      const sources=history.slice(0,history.length-(2026-end));
      const last=sources[sources.length-1],prev=sources[sources.length-2];
      const metrics:Record<string,number>={ebitdaMargin:last.margin};
      if(prev) metrics.revenueGrowth=100*(last.values[fields[0]]/prev.values[fields[0]]-1);
      if(sources.length>=3){
        const mean=sources.reduce((s,r)=>s+r.margin,0)/sources.length;
        check(mean>0,'Invalid margin series');
        const sd=Math.sqrt(sources.reduce((s,r)=>s+(r.margin-mean)**2,0)/sources.length);
        metrics.marginResilience=Math.max(0,Math.min(1,1-sd/mean));
      }
      if(issuer==='DABUR'){
        const expected=layout.daburCandidates.find((v:any)=>v.fiscalYear===fy(end));
        check(Object.keys(metrics).every(k=>Math.abs(metrics[k]-expected[k])<=0.00000051),'Dabur replay differs');
      }
      const inputs={segment,businessModel,...metrics};
      const outputs=engine.score(inputs as unknown as ConsumerInput);
      check(Number.isFinite(outputs.composite),'Nonfinite replay');
      const withheld:Record<string,string>={debtEbitda:'Unverified debt components',roic:'Unverified capital and tax',
        priceContribution:'No verified paired consolidated annual volume input',peRatio:'No verified market evidence'};
      if(!prev) withheld.revenueGrowth='15-month comparative excluded';
      if(sources.length<3) withheld.marginResilience='Fewer than three comparable annual periods';
      const body={schema:'consumer-local-evidence/2',engineId:'sector.consumer',calibrationVersion:'3.0.0',pins,
        issuer,fiscalYear:fy(end),recordId:`sector.consumer:${issuer}:${last.periodEnd}`,scope:'CONSOLIDATED_AS_FILED',
        mapperVersion:'batch-pnl/1',classificationBasis:'PILOT_ASSUMPTION',sources,inputs,outputs,withheld,
        boundary:'LOCAL_EVIDENCE_ONLY',independentAudit:'NOT_PERFORMED',gateCounted:false,certified:false};
      records.push({...body,seal:{type:'LOCAL_SHA256',sealed:true,recordDigest:hash(body)}});
    }
  }
  return {refs,records};
}
function main(){
  const [mode,dir=join(homedir(),'Downloads')]=process.argv.slice(2);
  check(['--seal','--verify'].includes(mode),'Use --seal or --verify [review-directory]');
  const {refs,records}=replay(dir);
  const {root}=resolveExternalArchiveRoot(repo);
  check(root,'Set IIPS_EVIDENCE_ARCHIVE_DIR to the external docs directory');
  const verified=reverifyExternalArchive(refs,{repoRoot:repo,absoluteRoot:root.absoluteRoot,gateOwner:'Consumer pilot'});
  check(verified.ok,verified.findings.join('; '));
  const files=records.map(record=>{
    const folder=join(repo,'pilot',`${record.issuer}_${record.fiscalYear}`);
    const file=join(folder,'consumer_v3_local_seal.json');
    if(mode==='--verify'||existsSync(file)) check(hash(read(file))===hash(record),`Different local seal: ${file}`);
    return {folder,file,record};
  });
  for(const {folder,file,record} of files){
    if(mode==='--seal'&&!existsSync(file)){
      mkdirSync(folder,{recursive:true});
      writeFileSync(file,JSON.stringify(record,null,2)+'\n',{flag:'wx'});
    }
    check(hash(read(file))===hash(record),'Seal readback mismatch');
    console.log(record.issuer,record.fiscalYear,record.seal.recordDigest);
  }
  console.log('72 source hashes matched; 6 local records checked. Not gate-counted.');
}
if(require.main===module){try{main();}catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}}
