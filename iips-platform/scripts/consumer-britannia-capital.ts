/** Additive local replay: never edit prior seals, assume share counts or admit to E-06. */
import {createHash} from 'node:crypto';
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {resolveExternalArchiveRoot,reverifyExternalArchive} from '../src/qualification/observations/externalArchive';
import {buildCapitalStructure} from '../src/investment/assessment/capitalStructure';
import {present} from '../src/investment/contracts/observation';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';

const repo=resolve(__dirname,'../..');
const pin='52c061e99f29bd84c1f4d405f3e244380fe250ac4209466442b19b65a0db4d53';
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
function check(ok:unknown,msg:string):asserts ok {if(!ok) throw Error(msg);}
// Bundled baseline replay: no dependency on a separately downloaded issuer script.
const pins={batch:'2d2c226d6b7b476899ce083de985cd3d62cf048732b1ab80aef33c7ef39256b0',
  remaining:"e396a04ce2db0185a350e677c1e9fb6689a9db34ed923976e9f49264002d6a0f",
  layout:'9d5dfde7f503939bac60472b1a180402f2c0b0f2d2a20e90e9e73bb287ab1ea7',
  calibration:'73fc19d7400bf2ccd9cc9face9064d9f7d27be297485630025aaa13936e51f15'};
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

function cents(x:number){check(Number.isFinite(x),'Missing amount');return Math.round(100*x);}
function tie(a:number,b:number){check(cents(a)===cents(b),`Amount mismatch ${a} vs ${b}`);}

type NoteRow={row:number,signals:string[],cells:[number,string][]};
export function split(rows:NoteRow[],i:number){
  function current(n:number,maturity=false){
    const row=rows.find(r=>r.row===n);
    check(row && row.cells.length===2 && row.signals.includes('maturity')===maturity,`Check borrowing row ${n}`);
    const token=row.cells[0][1];
    check(/^\d[\d,]*\.\d\d$/.test(token),'Missing current amount');
    return cents(Number(token.replace(/,/g,'')));
  }
  // Only positive reported amounts from the reviewed note. Dashes are not parsed as zero.
  const maturities=i===0?[23,33]:[17,23];
  const short=i===0?[26,36]:[20,26,27];
  const currentMaturities=maturities.reduce((s,n)=>s+current(n,true),0);
  const shortTerm=short.reduce((s,n)=>s+current(n),0);
  const subtotal=current(i===0?38:28);
  check(shortTerm+currentMaturities===subtotal,'Borrowings do not sum to the printed current subtotal');
  return {maturities,short,currentMaturities:currentMaturities/100,shortTerm:shortTerm/100,subtotal:subtotal/100};
}

export function replayCapital(dir:string){
  const {refs,records}=britannia(dir);
  const bridge=read(join(dir,'consumer_capital_bridge.review.json'));
  check(hash(bridge)===pin,'Expected the original capital bridge JSON');
  const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
  const additions=records.map((base,i)=>{
    const b=bridge.records[i],last=base.sources[base.sources.length-1];
    check(b.sealRef===base.seal.recordDigest && b.fiscalYear===base.fiscalYear && b.sha256===last.annualReport.sha256 &&
      b.unit==='INR_CRORES' && b.source==='docs/'+last.annualReport.externalRef.slice(9),'Source or period changed');
    const parts=split(b.borrowingsNote.rows,i);
    const cell=(p:number,side:string,n:number)=>{
      const row=b.evidence.find((r:any)=>r.pdfPage===p && r.panel===side && r.row===n);
      check(row && Number.isFinite(row.current),'Missing evidence cell');return Number(row.current);
    };
    const bs=(n:number)=>cell(132,'left',n), pl=(n:number)=>cell(132,'right',n);
    const longTerm=bs(44-i),leases=(cents(bs(45-i))+cents(bs(53-i)))/100;
    tie(bs(52-i),parts.subtotal);tie(cell(149+i,'right',18-i*7),longTerm);
    const lease=(n:number)=>cell(150+i,'left',n);
    tie(lease(8)+lease(11),bs(45-i));tie(lease(16+i)+lease(19+i),bs(53-i));
    const equity=bs(40-i),cash=bs(26),tax=(cents(pl(26))+cents(pl(27)))/100;
    const {pbt,financeCosts}=last.values;
    tie(equity,bs(38-i)+bs(39-i));tie(equity+bs(62-i),bs(63-i));
    tie(pbt,pl(24));tie(pbt-tax,pl(41));tie(pl(39)+pl(40),pl(41));
    const periodEnd=last.periodEnd;
    const obs=(value:number)=>present(value,{kind:'DERIVED',ref:`sha256:${b.sha256}`},{periodEnd,basis:'DERIVED'});
    // A single annual observation for W07 only. filedAt is unknown, never used for price eligibility.
    const {grossDebt}=buildCapitalStructure({statementScope:'CONSOLIDATED',scopeSubstitution:false,quarterly:[],ttm:null,
      excludedForScope:[],notes:[],annual:[{periodEnd,periodStart:`${2024+i}-04-01`,fiscalYear:2025+i,periodType:'ANNUAL',
        statementScope:'CONSOLIDATED',quarterForm:null,basis:'AS_FILED',filedAt:'',filingRef:last.annualReport.externalRef,
        values:{},derived:{SHORT_TERM_BORROWINGS:obs(parts.shortTerm),CURRENT_MATURITIES_OF_LONG_TERM_DEBT:obs(parts.currentMaturities),
          LONG_TERM_BORROWINGS:obs(longTerm),LEASE_LIABILITIES:obs(leases),CASH_AND_CASH_EQUIVALENTS:obs(cash)}}]},
      {asOf:'2026-12-13T00:00:00Z'});
    check(grossDebt.presence==='PRESENT' && typeof grossDebt.value==='number','W07 gross debt unavailable');
    const debt=cents(grossDebt.value)/100,capital=(cents(equity)+cents(debt)-cents(cash))/100;
    tie(debt,longTerm+parts.subtotal+leases);tie(debt,b.candidate.grossDebtCandidate);
    check(pbt>0 && tax>=0 && tax<=pbt && capital>0 && last.ebitda>0,'Invalid capital base');
    const debtEbitda=debt/last.ebitda,roic=100*(pbt+financeCosts)*(1-tax/pbt)/capital;
    check(Math.abs(debtEbitda-b.candidate.debtEbitda)<0.00000051 && Math.abs(roic-b.candidate.roic)<0.00000051,'Bridge calculation differs');
    const inputs={...base.inputs,debtEbitda,roic};
    const outputs=engine.score(inputs as unknown as ConsumerInput);
    check(Number.isFinite(outputs.composite) && !outputs.notApplicable.includes('risk'),'Incomplete V3 replay');
    const body={schema:'consumer-capital-supplement/1',recordId:base.recordId,periodEnd,engineId:base.engineId,
      calibrationVersion:base.calibrationVersion,baseSeal:b.sealRef,bridgePin:pin,unit:b.unit,source:b.source,sha256:b.sha256,
      evidence:b.evidence,borrowingsNote:b.borrowingsNote,parts,longTerm,leases,debt,equity,cash,tax,capital,inputs,outputs,
      withheld:{peRatio:base.withheld.peRatio,priceContribution:base.withheld.priceContribution},
      boundary:'LOCAL_EVIDENCE_ONLY',gateCounted:false,certified:false,independentAudit:'NOT_PERFORMED'};
    return {...body,seal:{type:'LOCAL_SHA256',recordDigest:hash(body)}};
  });
  return {refs,records,additions};
}
function main(){
  const [mode,dir=join(homedir(),'Downloads')]=process.argv.slice(2);
  check(mode==='--seal'||mode==='--verify','Use --seal or --verify [review-directory]');
  const {refs,records,additions}=replayCapital(dir);
  const {root}=resolveExternalArchiveRoot(repo);
  check(root,'Set IIPS_EVIDENCE_ARCHIVE_DIR');
  const verified=reverifyExternalArchive(refs,{repoRoot:repo,absoluteRoot:root.absoluteRoot,gateOwner:'Consumer pilot'});
  check(verified.ok,verified.findings.join('; '));
  const files=records.map((record,i)=>{
    const folder=join(repo,'pilot',`BRITANNIA_${record.fiscalYear}`);
    check(hash(read(join(folder,'consumer_v3_local_seal.json')))===hash(record),'Britannia base seal changed');
    const file=join(folder,'consumer_v3_capital_supplement.json');
    if(mode==='--verify'||existsSync(file))check(hash(read(file))===hash(additions[i]),`Supplement mismatch ${record.fiscalYear}`);
    return file;
  });
  files.forEach((file,i)=>{
    const a=additions[i];
    if(mode==='--seal'&&!existsSync(file))writeFileSync(file,JSON.stringify(a,null,2)+'\n',{flag:'wx'});
    check(hash(read(file))===hash(a),'Supplement readback failed');
    console.log(a.recordId,a.seal.recordDigest);
  });
  console.log('2 local supplements verified. Original seals unchanged. Not gate-counted.');
}
if(require.main===module){try{main();}catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}}
