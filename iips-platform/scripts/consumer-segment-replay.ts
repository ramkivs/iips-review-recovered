/** Local-only replay of the reviewed December batch. No registration, gate or HUL writes.
 * tsx scripts/consumer-segment-replay.ts --seal|--verify [review-directory]
 * JSON pins hash JSON.stringify(parsed) so CRLF changes are harmless. */
import {createHash} from 'node:crypto';
import {readFileSync, existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {homedir} from 'node:os';
import {resolveExternalArchiveRoot,reverifyExternalArchive} from '../src/qualification/observations/externalArchive';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';

const pins={review:'28f79a28587c3bac1c560f08053f1c09805206db50513bec9def7adc739cc0a7',
  calibration:'73fc19d7400bf2ccd9cc9face9064d9f7d27be297485630025aaa13936e51f15'};
const repo=resolve(__dirname,'../..');
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function check(ok:unknown,msg:string):asserts ok {if(!ok) throw Error(msg);}

const plans=[
  {issuer:'AVENUE_SUPERMARTS',segment:'retailer',panel:'full',page:196,activityPage:201,
    tags:['retail','stores'],bytes:3374853,sha256:'f5badec3455877b19c1638a043dae08936bc5f479c5537ab3e296f3d64317019'},
  {issuer:'JUBILANT_FOODWORKS',segment:'restaurant',panel:'right',page:75,activityPage:79,
    tags:['restaurants','franchise'],bytes:30501976,sha256:'35a92f90cd4c241df7b293dd851ff2d4f83026536533e57dccefab6be79aa82e'},
] as const;
type Row={row:number,labels:string[],years:string[],cells:[number,string][]};
// Exact hundredths of the source unit, keeping comparative checks separate from scoring.
function amount(cell:string){
  check(/^(?:\d+|\d{1,3}(?:,\d{3})+)\.\d{2}$/.test(cell.replace(/^\((.+)\)$/,'$1')),`Invalid amount ${cell}`);
  return Number(cell.replace(/[(),.]/g,''))*(cell.startsWith('(')?-1:1);
}
export function reconcile(rows:Row[],million:boolean){
  check(rows.some(r=>r.row===6 && r.years.join('/')==='2025/2024'),'Annual columns not aligned');
  const columns=[0,1].map(i=>{
    function v(n:number,label?:string){
      const row=rows.find(r=>r.row===n);
      check(row && row.cells.length>=2 && (!label || row.labels.includes(label)),`Missing P&L row ${n}`);
      return amount(row.cells[row.cells.length-2+i][1]);
    }
    const revenue=v(8,'revenue'),income=v(10,'totalIncome');
    check(revenue>0 && revenue+v(9,'otherIncome')===income,'Revenue and other income mismatch');
    const net=income-v(million?19:18,'expenses');
    const pbt=v(million?24:19,'pbt'),tax=v(million?28:24,'tax');
    if(million){
      check(net===v(20) && net+v(21)===v(22,'exceptional') && v(22)+v(23,'exceptional')===pbt,'Exceptional items do not reconcile');
      check(v(26)+v(27)===tax && pbt-tax===v(29) && v(29)+v(30)===v(31,'pat'),'Continuing/discontinued bridge failed');
      check(v(41,'owners')+v(42,'minority')===v(31),'Attribution mismatch');
    }else{
      check(net===pbt && v(21)+v(22)+v(23)===tax && pbt-tax===v(25,'pat'),'PBT or tax bridge failed');
      check(v(35,'owners')+v(36,'minority')===v(25),'Attribution mismatch');
    }
    const finance=v(million?16:15,'finance'),da=v(million?17:16,'da');
    const scale=million?1000:100;
    return {revenue:revenue/scale,pbt:pbt/scale,financeCosts:finance/scale,depreciationAndAmortisation:da/scale,
      ebitda:(pbt+finance+da)/scale,margin:100*(pbt+finance+da)/revenue};
  });
  return {values:columns[0],comparativeCheckOnly:columns[1]};
}
export function replay(dir:string){
  const review=read(join(dir,'consumer_segments.review.json'));
  check(hash(review)===pins.review && review.documents.length===2,'Expected the original two-issuer consumer_segments.review.json');
  check(hash(read(join(repo,'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json')))===pins.calibration,'Calibration changed');
  const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
  const records=plans.map(plan=>{
    const {issuer,segment,page,panel,activityPage}=plan;
    const doc=review.documents.find((d:any)=>d.issuer===issuer);
    const fiscalYear='FY2024-25',periodEnd='2025-03-31';
    check(doc && doc.folderYear===fiscalYear && doc.sha256===plan.sha256 && doc.bytes===plan.bytes &&
      doc.externalRef.startsWith(`external:${issuer}/${fiscalYear}/ANNUAL_REPORT/`),'Wrong source');
    const signals=['legalName','principalActivity','brand','consolidated',...plan.tags];
    check(signals.every(k=>doc.signalPages[k]?.includes(activityPage)),'Classification evidence changed');
    const million=segment==='restaurant';
    const layout=doc.layouts.find((l:any)=>l.pdfPage===page && l.panel===panel);
    check(layout && ['consolidated','pnl','annual','march25','march24',million?'million':'crore'].every(s=>layout.signals.includes(s))
      && !layout.signals.includes('standalone'),'Wrong scope, unit or period');
    const financials=reconcile(layout.rows,million);
    const inputs={segment,businessModel:segment,ebitdaMargin:financials.values.margin};
    const outputs=engine.score(inputs as unknown as ConsumerInput);
    check(Number.isFinite(outputs.composite)&&!outputs.notApplicable.includes('profitability'),'V3 replay failed');
    const source={externalRef:doc.externalRef,sha256:doc.sha256,bytes:doc.bytes,pdfPage:page,panel,periodEnd,fiscalYear,
      sourceUnit:million?'INR_MILLIONS':'INR_CRORES',unit:'INR_CRORES',rows:{revenue:8,pbt:million?24:19,finance:million?16:15,da:million?17:16},...financials};
    const body={schema:'consumer-local-evidence/2',recordId:`sector.consumer:${issuer}:${periodEnd}`,issuer,fiscalYear,
      engineId:'sector.consumer',calibrationVersion:'3.0.0',mapperVersion:'segment-pnl/1',pins,
      scope:million?'CONSOLIDATED_CONTINUING_OPERATIONS':'CONSOLIDATED_AS_FILED',sources:[source],
      classificationBasis:'PROVISIONAL_PAGE_SIGNALS',classificationEvidence:{pdfPage:activityPage,signals},inputs,outputs,
      withheld:{revenueGrowth:'No separate prior-year as-filed report; comparative used only for reconciliation',
        marginResilience:'No comparable three-year history',debtEbitda:'Unverified debt',roic:'Unverified capital',
        priceContribution:'No verified annual volume pair',peRatio:'No market evidence'},
      boundary:'LOCAL_EVIDENCE_ONLY',gateCounted:false,certified:false,independentAudit:'NOT_PERFORMED'};
    return {...body,seal:{type:'LOCAL_SHA256',sealed:true,recordDigest:hash(body)}};
  });
  return {records,refs:review.documents};
}
function main(){
  const [mode,dir=join(homedir(),'Downloads')]=process.argv.slice(2);
  check(mode==='--seal'||mode==='--verify','Use --seal or --verify [review-directory]');
  const {records,refs}=replay(dir);
  const {root}=resolveExternalArchiveRoot(repo);
  check(root,'Set IIPS_EVIDENCE_ARCHIVE_DIR to docs');
  const verified=reverifyExternalArchive(refs,{repoRoot:repo,absoluteRoot:root.absoluteRoot,gateOwner:'Consumer pilot'});
  check(verified.ok,verified.findings.join('; '));
  const files=records.map(record=>{
    const folder=join(repo,'pilot',`${record.issuer}_${record.fiscalYear}`);
    const file=join(folder,'consumer_v3_local_seal.json');
    if(mode==='--verify'||existsSync(file)) check(hash(read(file))===hash(record),`Different seal: ${file}`);
    return {folder,file,record};
  });
  for(const {folder,file,record} of files){
    if(mode==='--seal'&&!existsSync(file)){
      mkdirSync(folder,{recursive:true});
      writeFileSync(file,JSON.stringify(record,null,2)+'\n',{flag:'wx'});
    }
    check(hash(read(file))===hash(record),'Readback mismatch');
    console.log(record.issuer,record.fiscalYear,record.inputs.segment,record.seal.recordDigest);
  }
  console.log('2 PDF hashes matched; 2 partial records verified. Not gate-counted.');
}
if(require.main===module){try{main();}catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}}
