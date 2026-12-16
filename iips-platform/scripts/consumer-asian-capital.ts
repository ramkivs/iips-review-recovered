/** Additive Asian Paints capital evidence on corrected revisions; never modify prior seals or gate state. */
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {correctedPool} from './consumer-asian-correction';
import {buildCapitalStructure} from '../src/investment/assessment/capitalStructure';
import {present} from '../src/investment/contracts/observation';
import {resolveExternalArchiveRoot,parseExternalReference,readExternalBytes} from '../src/qualification/observations/externalArchive';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';

const repo=resolve(__dirname,'../..');
const probePin='8fa0d7e177fab191babd5eccf0d6fb2a1f0b5d3154715faf0a369bfc6319db09';
const rawHash=(x:Buffer)=>createHash('sha256').update(x).digest('hex');
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
function check(ok:unknown,msg:string):asserts ok {if(!ok)throw Error(msg);}
function cents(token:string){
  check(/^\(?[\d,]+\.\d{2}\)?$/.test(token),'Unexpected monetary token');
  const neg=token.startsWith('('),v=Number(token.replace(/[(),.]/g,''));
  check(Number.isSafeInteger(v),'Unsafe amount');return neg?-v:v;
}
type Table={pdfPage:number,panel:string,rows:{row:number,signals:string[],cells:[number,string][]}[]};
function row(tables:Table[],p:number,side:string,n:number){
  const matches=tables.filter(t=>t.pdfPage===p&&t.panel===side);
  check(matches.length===1,`Missing panel ${p}/${side}`);
  const rows=matches[0].rows.filter(r=>r.row===n);check(rows.length===1,`Missing row ${p}/${side}/${n}`);return rows[0];
}
function amounts(tables:Table[],p:number,side:string,n:number){
  const r=row(tables,p,side,n),v=r.cells.map(c=>c[1]).filter(t=>/^\(?[\d,]+\.\d{2}\)?$/.test(t));
  check(v.length===2,`Expected 2 amount columns ${p}/${side}/${n}`);return v.map(cents);
}
const eq=(a:number,b:number,msg:string)=>check(a===b,`${msg}: ${a} != ${b}`);

/** Integer-cents reconciliation; no dash is interpreted as zero. */
export function reconcile(b:any,i:number){
  const T:Table[]=b.tables, bs=i?232:222,pl=i?233:223,note=i?258:248,chart=i?256:246;
  const val=(p:number,s:string,n:number)=>amounts(T,p,s,n);
  const get=(p:number,s:string,n:number)=>val(p,s,n)[0];
  const raw=(k:string)=>cents(b.observed[k][0]);
  const matRow=i?17:26, matLabel=i?16:24;
  check(row(T,note,'left',matLabel).signals.includes('currentMaturities'),'Maturity label missing');
  const maturity=get(note,'left',matRow);
  const grouped:(readonly [number,string,number])[]=i?[[257,'left',51],[257,'left',70],[257,'right',22],[257,'right',47],[257,'right',58],[258,'left',15]]:
    [[247,'left',63],[247,'right',29],[247,'right',59],[248,'left',23]];
  const short=grouped.reduce((sum,[p,s,n])=>{
    if(i===1&&p===258&&n===15){
      const cells=row(T,p,s,n).cells.map(c=>c[1]);
      check(cells.length===2&&cells[1]==='-', 'Expected current amount and unparsed prior dash');
      return sum+cents(cells[0]);
    }
    return sum+get(p,s,n);
  },0);
  const total=get(bs,'right',10);
  eq(total,raw('currentBorrowing'),'Balance current');
  eq(short+maturity,total,'Current borrowing decomposition');
  const noteTotal=get(note,'left',i?19:28);eq(total,noteTotal,'Note current total');
  const reclass=val(chart,'right',i?55:60);eq(reclass[0],-maturity,'Reclassification in long-term schedule');
  const long=get(bs,'left',i?46:44),leaseLong=get(bs,'left',i?47:45),leaseCurrent=get(bs,'right',11);
  const leaseNote=row(T,note,i?'right':'left',i?7:62).cells.map(c=>c[1]).filter(t=>/^\(?[\d,]+\.\d{2}\)?$/.test(t)).map(cents);
  check(leaseNote.length===4,'Lease note expects 4 columns');eq(leaseNote[0],leaseLong,'Long lease note');eq(leaseNote[2],leaseCurrent,'Current lease note');
  for(const [key,v] of Object.entries({longTerm:long,noncurrentLease:leaseLong,currentLease:leaseCurrent}))eq(v,raw(key),key);
  const cash=get(bs,'left',i?29:28),equity=get(bs,'left',i?42:40),pbt=get(pl,'left',i?29:28),finance=get(pl,'left',22),da=get(pl,'left',23),tax=get(pl,'left',i?34:33);
  for(const [key,v] of Object.entries({cash,equity,pbt,finance,da,tax}))eq(v,raw(key),key);
  eq(get(pl,'left',i?31:30)+get(pl,'left',i?32:31)+get(pl,'left',i?33:32),tax,'Tax components');
  eq(pbt-tax,get(pl,'left',i?35:34),'After-tax profit');
  const debt=long+short+maturity+leaseLong+leaseCurrent,ebitda=pbt+finance+da,capital=equity+debt-cash;
  check(capital>0&&ebitda>0&&pbt>0&&tax>=0&&tax<=pbt,'Invalid ratio base');
  const result={shortTerm:short/100,maturities:maturity/100,currentBorrowing:total/100,longTerm:long/100,
    leases:(leaseLong+leaseCurrent)/100,cash:cash/100,equity:equity/100,pbt:pbt/100,finance:finance/100,da:da/100,tax:tax/100,
    debt:debt/100,ebitda:ebitda/100,investedCapital:capital/100,
    debtEbitda:debt/ebitda,roic:100*(pbt+finance)*(1-tax/pbt)/capital};
  return {result,locators:{balanceSheet:bs,profitLoss:pl,notes:{noncurrentChart:chart,current:note,lease:note},shortSubtotalRows:grouped,maturityRow:matRow}};
}
export function replay(pilot:string,dir:string){
  const buf=readFileSync(join(dir,'consumer_asian_capital_probe.review.json'));
  check(rawHash(buf)===probePin,'Original Asian capital probe bytes required');
  const probe=JSON.parse(buf.toString('utf8').replace(/^\uFEFF/,''));
  check(probe.schema==='consumer-asian-capital-probe/1'&&probe.gateCounted===false&&probe.records.length===2,'Unexpected probe');
  const {revisions,report}=correctedPool(pilot,dir);
  const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
  const additions=revisions.map((base:any,i:number)=>{
    const b=probe.records[i],last=base.sources[base.sources.length-1];
    check(base.issuer==='ASIAN_PAINTS'&&b.recordId===base.recordId&&b.base===base.seal.recordDigest&&
      b.sha256===last.sha256&&b.ref===`docs/ASIAN_PAINTS/${base.fiscalYear}/ANNUAL_REPORT/${last.sourcePdf}`&&
      report.sourcePins[b.ref]===b.sha256,'Source/active revision mismatch');
    const {seal,...body}=base;check(hash(body)===seal.recordDigest,'Revision digest mismatch');
    const evidence=reconcile(b,i),v=evidence.result;
    eq(Math.round(last.values.PROFIT_BEFORE_TAX*100),Math.round(v.pbt*100),'PBT base');
    eq(Math.round(last.values.FINANCE_COSTS*100),Math.round(v.finance*100),'Finance base');
    eq(Math.round(last.values.DEPRECIATION_AND_AMORTISATION*100),Math.round(v.da*100),'DA base');
    const periodEnd=last.periodEnd,obs=(x:number)=>present(x,{kind:'DERIVED',ref:`sha256:${b.sha256}`},{periodEnd,basis:'DERIVED'});
    const {grossDebt}=buildCapitalStructure({statementScope:'CONSOLIDATED',scopeSubstitution:false,quarterly:[],ttm:null,excludedForScope:[],notes:[],annual:[{
      periodEnd,periodStart:`${2024+i}-04-01`,fiscalYear:2025+i,periodType:'ANNUAL',statementScope:'CONSOLIDATED',quarterForm:null,basis:'AS_FILED',filedAt:'',filingRef:'external:'+b.ref.slice(5),values:{},
      derived:{SHORT_TERM_BORROWINGS:obs(v.shortTerm),CURRENT_MATURITIES_OF_LONG_TERM_DEBT:obs(v.maturities),LONG_TERM_BORROWINGS:obs(v.longTerm),LEASE_LIABILITIES:obs(v.leases),CASH_AND_CASH_EQUIVALENTS:obs(v.cash)}}]},
      {asOf:'2026-12-13T00:00:00Z'});
    check(grossDebt.presence==='PRESENT'&&typeof grossDebt.value==='number','W07 blocked');
    eq(Math.round(grossDebt.value*100),Math.round(v.debt*100),'W07 gross debt');
    check(hash(engine.score(base.inputs))===hash(base.outputs),'Corrected baseline score mismatch');
    check(!('debtEbitda' in base.inputs)&&!('roic' in base.inputs),'Prior capital values exist');
    const inputs={...base.inputs,debtEbitda:v.debtEbitda,roic:v.roic},outputs=engine.score(inputs as ConsumerInput);
    check(Number.isFinite(outputs.composite)&&!outputs.notApplicable.includes('risk'),'Incomplete scoring replay');
    const supplement={schema:'consumer-asian-capital-supplement/1',recordId:base.recordId,fiscalYear:base.fiscalYear,baseSeal:seal.recordDigest,
      probePin,sha256:b.sha256,source:b.ref,sourceUnit:'INR_CRORES',capital:evidence,inputs,outputs,
      boundary:'LOCAL_EVIDENCE_ONLY',independentAudit:'NOT_PERFORMED',gateCounted:false,certified:false};
    return {...supplement,seal:{type:'LOCAL_SHA256',recordDigest:hash(supplement)}};
  });
  check(additions.length===2,'Expected two supplements');return {revisions,additions,probe};
}
function main(){
  const mode=process.argv[2];check(mode==='--seal'||mode==='--verify','Use --seal or --verify [review-directory]');
  const dir=process.argv[3]??join(homedir(),'Downloads'),pilot=join(repo,'pilot');
  const {revisions,additions,probe}=replay(pilot,dir);
  const {root}=resolveExternalArchiveRoot(repo);check(root,'Set IIPS_EVIDENCE_ARCHIVE_DIR to docs');
  const files=additions.map((a:any,i:number)=>{
    const folder=join(pilot,`ASIAN_PAINTS_${a.fiscalYear}`);
    check(hash(read(join(folder,'consumer_v3_revenue_revision.json')))===hash(revisions[i]),'Active stored revision changed');
    const parsed=parseExternalReference('external:'+probe.records[i].ref.slice(5),repo,root.absoluteRoot);
    check(parsed.relativePath,'Invalid archive reference');const file=readExternalBytes(parsed.relativePath,root.absoluteRoot);
    check(file.status==='READ'&&rawHash(file.bytes)===a.sha256,'Annual report changed');
    const dest=join(folder,'consumer_v3_capital_supplement.json');
    if(mode==='--verify'||existsSync(dest))check(hash(read(dest))===hash(a),'Existing supplement differs');
    return dest;
  });
  for(let i=0;i<files.length;i++){
    if(mode==='--seal'&&!existsSync(files[i]))writeFileSync(files[i],JSON.stringify(additions[i],null,2)+'\n',{flag:'wx'});
    check(hash(read(files[i]))===hash(additions[i]),'Supplement readback failed');
    console.log(additions[i].recordId,additions[i].seal.recordDigest,'debt/EBITDA',additions[i].capital.result.debtEbitda,'ROIC',additions[i].capital.result.roic);
  }
  console.log('Two additive local supplements. Original seals and revisions unchanged. Not gate-counted.');
}
if(require.main===module){try{main();}catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}}
