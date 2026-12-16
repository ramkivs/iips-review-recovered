/** Local-only replay of the reviewed December batch. No registration, gate or HUL writes.
 * tsx scripts/consumer-marico.ts --seal|--verify [review-directory]
 * JSON pins hash JSON.stringify(parsed) so CRLF changes are harmless. */
import {createHash} from 'node:crypto';
import {readFileSync, existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {homedir} from 'node:os';
import {resolveExternalArchiveRoot,reverifyExternalArchive} from '../src/qualification/observations/externalArchive';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';

const pins={marico:'5af8a07b3c6e36457a5265acb93e94c6cd4d571b456e509509575aaff57e2b63',
  calibration:'73fc19d7400bf2ccd9cc9face9064d9f7d27be297485630025aaa13936e51f15'};
const repo=resolve(__dirname,'../..');
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function check(ok:unknown,msg:string):asserts ok {if(!ok) throw Error(msg);}
const issuer='MARICO';
const labels=['REVENUE_FROM_OPERATIONS','PROFIT_BEFORE_TAX','FINANCE_COSTS','DEPRECIATION_AND_AMORTISATION'];
type Row={labels:string[],years:string[],numericCells:[number,string][]};
function amounts(row:Row){
  return row.numericCells.map(([,v])=>{
    check(/^(?:\d+|\d{1,3},\d{3})$/.test(v),'Ambiguous amount');
    return Number(v.replace(',',''));
  });
}
export function extract(doc:any,i:number){
  const year=2023+i, fiscalYear=`FY${year-1}-${year%100}`;
  check(doc.fiscalYear===fiscalYear && doc.archive===(i?'corrections':'docs') &&
    doc.relativeRef.startsWith(`MARICO/${fiscalYear}/ANNUAL_REPORT/`),'Period or archive mismatch');
  check(!doc.flags.length && doc.signalPages.indiaISIN.length && doc.signalPages.indiaExchange.length,
    'India identity check failed');
  check((doc.sha256===doc.originalSha256)===(i===0),'Wrong correction lineage');
  const pdfPage=[149,174,171,190][i],checkPage=[237,254,253,275][i];
  const pnl=doc.layouts.find((l:any)=>l.pdfPage===pdfPage && l.panel==='right');
  const summary=doc.layouts.find((l:any)=>l.pdfPage===checkPage && l.signals.includes('consolidated'));
  check(['consolidated','pnl','annual','march','crore'].every(s=>pnl.signals.includes(s)) &&
    !pnl.signals.includes('standalone') && pnl.rows.some((r:Row)=>r.years.join('/')===`${year}/${year-1}`),'Wrong statement');
  const pairs=labels.map(label=>{
    const rows=pnl.rows.filter((r:Row)=>r.labels.includes(label));
    check(rows.length===1 && rows[0].numericCells.length>=2,'Ambiguous P&L row');
    const pair=amounts(rows[0]).slice(-2);
    // The separate summary has four quarter columns and a full-year total.
    // Finance can also match an intermediate profit line; require an exact tie (finance can repeat).
    const totals=summary.rows.filter((r:Row)=>r.labels.includes(label) && r.numericCells.length===5).map(amounts);
    for(const value of pair){
      const matches=totals.filter((a:number[])=>a[4]===value && a.slice(0,4).reduce((s,v)=>s+v,0)===value);
      check(matches.length>0,`${fiscalYear}: ${label} failed quarterly reconciliation`);
    }
    return pair;
  });
  const col=(j:number)=>({revenue:pairs[0][j],pbt:pairs[1][j],financeCosts:pairs[2][j],depreciationAndAmortisation:pairs[3][j]});
  const values=col(0),ebitda=values.pbt+values.financeCosts+values.depreciationAndAmortisation;
  check(values.revenue>0,'Invalid revenue');
  return {fiscalYear,periodEnd:`${year}-03-31`,unit:'INR_CRORES',pdfPage,checkPage,panel:'right',
    archive:doc.archive,externalRef:'external:'+doc.relativeRef,sha256:doc.sha256,bytes:doc.bytes,
    originalSha256:doc.originalSha256,values,comparative:col(1),ebitda,margin:100*ebitda/values.revenue};
}
export function marico(directory:string){
  const review=read(join(directory,'consumer_marico.review.json'));
  check(hash(review)===pins.marico,'Expected the reviewed Marico JSON');
  const history:ReturnType<typeof extract>[]=review.reports.map(extract);
  check(history.length===4 && new Set(history.map(r=>r.sha256)).size===4,'Expected four different reports');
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
      mapperVersion:'marico-pnl/1',classificationBasis:'PILOT_ASSUMPTION',sources,inputs,outputs,
      withheld:{debtEbitda:'Debt incomplete',roic:'Capital and tax incomplete',peRatio:'No verified market evidence',priceContribution:'No verified volume pair'},
      boundary:'LOCAL_EVIDENCE_ONLY',independentAudit:'NOT_PERFORMED',gateCounted:false,certified:false};
    return {...body,seal:{type:'LOCAL_SHA256',sealed:true,recordDigest:hash(body)}};
  });
  return {history,records};
}
function main(){
  const [mode,dir=join(homedir(),'Downloads')]=process.argv.slice(2);
  check(['--seal','--verify'].includes(mode),'Use --seal or --verify [review-directory]');
  const {history,records}=marico(dir);
  const {root}=resolveExternalArchiveRoot(repo);
  check(root,'Set IIPS_EVIDENCE_ARCHIVE_DIR to the external docs directory');
  const corrections=resolveExternalArchiveRoot(repo,resolve(root.absoluteRoot,'../corrections')).root;
  check(corrections,'Missing external corrections folder beside docs');
  for(const {archive,externalRef,sha256,bytes} of history){
    const absoluteRoot=archive==='docs'?root.absoluteRoot:corrections.absoluteRoot;
    // Reverification reads only these three metadata fields, not acquisition attestations.
    const ref={externalRef,sha256,bytes} as Parameters<typeof reverifyExternalArchive>[0][number];
    const verified=reverifyExternalArchive([ref],{repoRoot:repo,absoluteRoot,gateOwner:'Consumer pilot'});
    check(verified.ok,verified.findings.join('; '));
  }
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
  console.log('4 Marico source hashes matched; 2 local records checked. Not gate-counted.');
}
if(require.main===module){try{main();}catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}}
