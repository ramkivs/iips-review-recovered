/** Local-only replay of the reviewed December batch. No registration, gate or HUL writes.
 * tsx scripts/consumer-britannia.ts --seal|--verify [review-directory]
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
  remaining:"e396a04ce2db0185a350e677c1e9fb6689a9db34ed923976e9f49264002d6a0f",
  layout:'9d5dfde7f503939bac60472b1a180402f2c0b0f2d2a20e90e9e73bb287ab1ea7',
  calibration:'73fc19d7400bf2ccd9cc9face9064d9f7d27be297485630025aaa13936e51f15'};
const repo=resolve(__dirname,'../..');
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function check(ok:unknown,msg:string):asserts ok {if(!ok) throw Error(msg);}
const issuer='BRITANNIA';
type Row={row:number,labels:string[],years:string[],cells:[number,string][]};
// Amounts in hundredths of INR crore for exact reconciliation of printed totals.
function pair(rows:Row[],n:number,label:string){
  const row=rows.find(r=>r.row===n);
  check(row && row.cells.length>=2 && (!label || row.labels.includes(label)),`Unexpected row ${n}`);
  return row.cells.slice(-2).map(([,token])=>{
    check(/^\d[\d,]*\.\d{2}$/.test(token),'Unexpected amount');
    return Number(token.replace(/[,.]/g,''));
  });
}
export function reconcile(ar:Row[],release:Row[],year:number){
  check(ar.some(r=>r.years.join('/')===`${year}/${year-1}`),'Annual columns not aligned');
  const goods=pair(ar,6,'goods'),other=pair(ar,7,'otherOperating'),nonOperating=pair(ar,9,'otherIncome'),total=pair(ar,10,'totalIncome');
  const revenue=pair(ar,8,'');
  for(const i of [0,1])check(goods[i]+other[i]===revenue[i] && revenue[i]+nonOperating[i]===total[i],`Revenue mismatch ${year}`);
  const annual=[revenue,pair(ar,24,'pbt'),pair(ar,16,'finance'),pair(ar,17,'depreciation')];
  const results=[pair(release,16,'revenue'),pair(release,32,'pbt'),pair(release,24,'finance'),pair(release,25,'depreciation')];
  check(hash(annual)===hash(results),`Results differ from annual report ${year}`);
  const col=(i:number)=>({revenue:annual[0][i]/100,pbt:annual[1][i]/100,financeCosts:annual[2][i]/100,depreciationAndAmortisation:annual[3][i]/100});
  const ebitda=annual[1][0]+annual[2][0]+annual[3][0];
  check(revenue[0]>0,'Invalid revenue');
  return {values:col(0),comparative:col(1),ebitda:ebitda/100,margin:100*ebitda/revenue[0]};
}
export function britannia(directory:string){
  const load=(key:'remaining'|'layout'|'batch')=>{
    const v=read(join(directory,`consumer_${key}.review.json`));
    check(hash(v)===pins[key],`Original ${key} review required`);return v;
  };
  const refs=load('batch').issuers.BRITANNIA.documents.filter((d:any)=>!d.externalRef.includes('/INVESTOR_PRESENTATION/'));
  const remaining=load('remaining'),layout=load('layout');
  check(refs.length===8 && new Set(refs.map((r:any)=>r.sha256)).size===8,'Unexpected inputs');
  const history=[2023,2024,2025,2026].map((year,i)=>{
    const fiscalYear=`FY${year-1}-${year%100}`;
    function source(kind:string,pdfPage:number){
      const ref=refs.find((r:any)=>r.externalRef.startsWith(`external:BRITANNIA/${fiscalYear}/${kind}/`));
      const doc=remaining.documents.find((d:any)=>d.externalRef===ref.externalRef && d.sha256===ref.sha256);
      const table=doc.tables.find((t:any)=>t.pdfPage===pdfPage);
      check(table && ref.evidencePages.consolidatedResultsLead.includes(pdfPage),'Missing consolidated table');
      return {locator:{externalRef:ref.externalRef,sha256:ref.sha256,pdfPage,panel:table.panel},rows:table.rows};
    }
    const ar=source('ANNUAL_REPORT',[114,117,132,132][i]),rel=source('RESULTS_RELEASE',i===0?7:3);
    const page=layout.documents.find((d:any)=>d.sha256===ar.locator.sha256).layouts.find((l:any)=>l.pdfPage===ar.locator.pdfPage && l.panel==='right');
    check(['pnl','consolidated','crore','annual','march'].every(s=>page.signals.includes(s)) && !page.signals.includes('standalone'),'Wrong scope');
    return {fiscalYear,periodEnd:`${year}-03-31`,unit:'INR_CRORES',annualReport:ar.locator,resultsRelease:rel.locator,...reconcile(ar.rows,rel.rows,year)};
  });
  for(let i=1;i<4;i++)check(hash(history[i].comparative)===hash(history[i-1].values),'Comparative changed');
  check(hash(read(join(repo,'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json')))===pins.calibration,'Calibration mismatch');
  const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
  const records=[3,4].map(n=>{
    const sources=history.slice(0,n),last=sources[n-1],prev=sources[n-2];
    const mean=sources.reduce((s,r)=>s+r.margin,0)/n;
    check(mean>0,'Nonpositive mean');
    const sd=Math.sqrt(sources.reduce((s,r)=>s+(r.margin-mean)**2,0)/n);
    const inputs={segment:'staples',businessModel:'multi-brand',ebitdaMargin:last.margin,
      revenueGrowth:100*(last.values.revenue/prev.values.revenue-1),marginResilience:Math.max(0,Math.min(1,1-sd/mean))};
    const outputs=engine.score(inputs as unknown as ConsumerInput);
    check(Number.isFinite(outputs.composite),'Nonfinite replay');
    const body={schema:'consumer-local-evidence/2',engineId:'sector.consumer',calibrationVersion:'3.0.0',pins,
      issuer,fiscalYear:last.fiscalYear,recordId:`sector.consumer:${issuer}:${last.periodEnd}`,scope:'CONSOLIDATED_AS_FILED',
      mapperVersion:'britannia-pnl/1',classificationBasis:'PILOT_ASSUMPTION',sources,inputs,outputs,
      withheld:{debtEbitda:'Debt incomplete',roic:'Capital and tax incomplete',peRatio:'No verified market evidence',priceContribution:'No verified volume pair'},
      boundary:'LOCAL_EVIDENCE_ONLY',independentAudit:'NOT_PERFORMED',gateCounted:false,certified:false};
    return {...body,seal:{type:'LOCAL_SHA256',sealed:true,recordDigest:hash(body)}};
  });
  return {refs,records};
}
function main(){
  const [mode,dir=join(homedir(),'Downloads')]=process.argv.slice(2);
  check(['--seal','--verify'].includes(mode),'Use --seal or --verify [review-directory]');
  const {refs,records}=britannia(dir);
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
  console.log('8 Britannia source hashes matched; 2 local records checked. Not gate-counted.');
}
if(require.main===module){try{main();}catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}}
