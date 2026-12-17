/** Phase D: read-only loader and independent numerical check of the pilot pool.
 * Source hashes verify identity, not the interpretation of a filing. No gate writes.
 * Run with tsx from iips-platform; pass a directory if the two CSVs are not in Downloads. */
import {createHash} from 'node:crypto';
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {resolveExternalArchiveRoot,parseExternalReference,readExternalBytes} from '../src/qualification/observations/externalArchive';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';

const repo=resolve(__dirname,'../..');
const hash=(v:unknown)=>createHash('sha256').update(Buffer.isBuffer(v)?v:JSON.stringify(v)).digest('hex');
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
function check(ok:unknown,why:string):asserts ok {if(!ok)throw Error(why);}
// External pins from the matched Windows seal/verify runs; don't trust a file's self-hash alone.
const manifest:Record<string,Record<string,string>>=
{
  "HINDUSTAN_UNILEVER_FY2024-25": {
    "local_seal": "8bca9d80cfa1f31ad4a8ff6f31e440149f061cca3191b07c348e921181e7965e",
    "pe_supplement": "602cef40185ab791b0d855727ccc16106e39240b55babb07efc36ebe05fc217b"
  },
  "HINDUSTAN_UNILEVER_FY2025-26": {
    "local_seal": "589f04ed33cc8b094c5e7c5a8a7cf591040f0fd409cefa02012f8e7d0be0a851",
    "contribution_supplement": "ca91774c185be499ce5d4eccf823f1f570babf63cf2b70ce2d8509da82760fe1"
  },
  "DABUR_FY2024-25": {
    "local_seal": "cd91b25c0fd09633c31da37b6be8e566153f12d51e06406b396bf628384678de"
  },
  "DABUR_FY2025-26": {
    "local_seal": "ce3f641b3517638c3f6c73572b5249e9222357fd32d4116a6feda1bd39c0054c"
  },
  "ASIAN_PAINTS_FY2024-25": {
    "local_seal": "c4282687f0927fa31b78329bf6bfb4335790d9f1f310a572205abbfd602d8c56"
  },
  "ASIAN_PAINTS_FY2025-26": {
    "local_seal": "c01fc02f86bba8fa84ff8e36bb0f5290ef098d4b0b979ad3b877dbac9fe9eca2"
  },
  "NESTLE_INDIA_FY2024-25": {
    "local_seal": "0a6fdb27e4061e0e41902eb8c37b3492bcaa8020080e250e1ed64fb1d82cc68a"
  },
  "NESTLE_INDIA_FY2025-26": {
    "local_seal": "78c9f1ca7fd59d0226eeec9ded87e75fa3e9f9426009d88873e0279e7aee9bff"
  },
  "BRITANNIA_FY2024-25": {
    "local_seal": "9f73c8117a9ec74af85c74ee3948ed27b87b21bdd93fa305c73d9dc7568a4560",
    "capital_supplement": "b2b9aa3fe662ac931018c8581ac7ea02a253db343e4323d1f8c3ab515ce83e56"
  },
  "BRITANNIA_FY2025-26": {
    "local_seal": "c4b7caac32a432248aeaf38933d832888f9ff6fc7b6ceaaa22959731ff5110ca",
    "capital_supplement": "9700615ffe549dcdf97a7b1e274c04fa4736abec7072c1b579ffd08ae51a2eec"
  },
  "MARICO_FY2024-25": {
    "local_seal": "581e6e4fdd2d03b9bb241a4df3f89bb79df40cbf0b38ee0116775664c9684b41"
  },
  "MARICO_FY2025-26": {
    "local_seal": "9016c1175ce7fc95f75a9c2a987b0d7e8dd395f775011294914361a53b63fcca"
  },
  "AVENUE_SUPERMARTS_FY2024-25": {
    "local_seal": "a53aba9b7313ca2d81a129b2df499a742896f0f392784326a95816a092513692"
  },
  "JUBILANT_FOODWORKS_FY2024-25": {
    "local_seal": "73e293bfd6e9d0ccd931f02b725c1e4468bb0eb98c1537b2d88abd7bbe76979e"
  }
};
const calibration=read(join(repo,'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json'));
const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
const families:Record<string,string>={ebitdaMargin:'CM-001-ebitda-margin',revenueGrowth:'CM-002-revenue-growth',
  debtEbitda:'CM-003-leverage',roic:'CM-005-roic',priceContribution:'CM-006-pricing-power',
  marginResilience:'CM-008-margin-resilience',peRatio:'CM-009-valuation'};
function close(a:number,b:number,label:string){
  check(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-8,`${label}: ${a} vs ${b}`);
}
function round1(v:number){
  const n=Math.round(10*v);
  return (n-10*v===0.5 && n%2 ? n-1 : n)/10;
}
// Independent band, pillar, applicability and weight calculation, not a call back to score().
export function scoreCheck(inputs:any,outputs:any){
  function band(key:string){
    if(!(key in inputs))return undefined;
    const x=inputs[key];
    for(const [op,a,b,c] of calibration.bandScores[families[key]]){
      if(op==='range'&&x>=a&&x<=b)return Number(c);
      if((op==='gt'&&x>a)||(op==='lt'&&x<a))return Number(b);
    }
    throw Error(`No band: ${key}`);
  }
  function mix(a:string,b:string,w1:number,w2:number){
    const x=band(a),y=band(b);
    if(x===undefined)return y;
    if(y===undefined)return x;
    return round1((x*w1+y*w2)/(w1+w2));
  }
  const pillar={quality:mix('priceContribution','marginResilience',4,3),growth:band('revenueGrowth'),risk:band('debtEbitda'),
    profitability:mix('ebitdaMargin','roic',7,3),capitalEfficiency:undefined,valuation:band('peRatio')};
  let sum=0,weight=0;
  for(const [key,value] of Object.entries(pillar)){
    const name=key==='capitalEfficiency'?'capital-efficiency':key;
    check(outputs.notApplicable.includes(name)===(value===undefined),`Applicability mismatch: ${key}`);
    close(outputs.pillars[key],value??0,key);
    if(value!==undefined){const w=calibration.segments[inputs.segment].weights[key];weight+=w;sum+=value*w;}
  }
  check(weight>0,'No active pillars');close(outputs.composite,round1(sum/weight),'composite');
}
function statement(s:any){
  const v=s.raw??s.values;
  const factor=s.raw&&s.sourceUnit==='INR_MILLIONS'?10:1;
  const revenue=(v.revenue??v.REVENUE_FROM_OPERATIONS)/factor;
  const pbt=(v.pbt??v.PROFIT_BEFORE_TAX)/factor;
  const finance=(v.financeCosts??v.FINANCE_COSTS)/factor;
  const da=(v.depreciationAndAmortisation??v.DEPRECIATION_AND_AMORTISATION)/factor;
  const ebitda=pbt+finance+da;
  check(revenue>0 && Number.isFinite(ebitda),'Invalid P&L');
  return {revenue,pbt,finance,ebitda,margin:100*ebitda/revenue};
}
export function recalculate(b:any,s:any){
  const series=b.sources.map(statement) as ReturnType<typeof statement>[];
  const latest=series[series.length-1];
  const m:Record<string,number>={ebitdaMargin:latest.margin};
  if(series.length>=2)m.revenueGrowth=100*(latest.revenue/series[series.length-2].revenue-1);
  if(series.length>=3){
    // Online population variance independent of the original two-pass deviation.
    let mean=0,m2=0,n=0;
    for(const {margin} of series){const delta=margin-mean;mean+=delta/++n;m2+=delta*(margin-mean);}
    check(n<=5 && mean>0,'Invalid resilience window');
    m.marginResilience=Math.max(0,Math.min(1,1-Math.sqrt(m2/n)/mean));
  }
  if(s?.schema==='consumer-capital-supplement/1'){
    const j=s.periodEnd==='2026-03-31'?1:0;
    const cell=(side:string,n:number)=>Number(s.evidence.find((r:any)=>r.pdfPage===132&&r.panel===side&&r.row===n)?.current);
    const bs=(n:number)=>cell('left',n),pl=(n:number)=>cell('right',n);
    // Use the BS current subtotal instead of adding maturities to it a second time.
    close(s.parts.shortTerm+s.parts.currentMaturities,bs(52-j),'current debt');
    const gross=bs(44-j)+bs(52-j)+bs(45-j)+bs(53-j);
    const capital=bs(40-j)+gross-bs(26),tax=pl(26)+pl(27);
    close(latest.pbt,pl(24),'PBT');close(gross,s.debt,'gross debt');close(capital,s.capital,'capital');
    check(capital>0&&latest.pbt>0&&latest.ebitda>0&&tax>=0&&tax<=latest.pbt,'Invalid capital inputs');
    m.debtEbitda=gross/latest.ebitda;
    m.roic=100*(latest.pbt+latest.finance)*(latest.pbt-tax)/(latest.pbt*capital);
  }else if(s?.schema==='consumer-pe-supplement/1'){
    check(s.r6==='PRESENT'&&s.earningsINRCrores>0&&s.shares.value>0,'P/E inputs');
    m.peRatio=Number((s.bse.price.value/(1e7*s.earningsINRCrores/s.shares.value)).toFixed(6));
  }else if(s?.schema==='consumer-contribution-supplement/1'){
    check(s.pair.scope===b.scope&&s.pair.usg>0&&Number.isFinite(s.pair.uvg),'Growth pair');
    m.priceContribution=100-100*s.pair.uvg/s.pair.usg;
  }else check(!s,'Unknown supplement');
  return m;
}
export function audit(pilot:string){
  check(hash(calibration)==='73fc19d7400bf2ccd9cc9face9064d9f7d27be297485630025aaa13936e51f15','Calibration changed');
  const docs=new Map<string,string>(),ids=new Set<string>();
  const counts:Record<string,number>=Object.fromEntries(Object.keys(families).map(k=>[k,0]));
  function add(path:string,pin:string){
    check(pin && (!docs.has(path)||docs.get(path)===pin),'Conflicting source pins');docs.set(path,pin);
  }
  const observations=Object.entries(manifest).map(([folder,files])=>{
    const [b,s]=Object.entries(files).map(([suffix,pin])=>{
      const record=read(join(pilot,folder,`consumer_v3_${suffix}.json`));
      const {seal,...body}=record;
      check(seal.recordDigest===pin&&hash(body)===pin,`Seal mismatch: ${folder}/${suffix}`);
      check(record.engineId==='sector.consumer' && record.calibrationVersion==='3.0.0' && record.gateCounted===false,'Wrong evidence class');
      return record;
    });
    const [issuer,fy]=folder.split('_FY'),end=Number(fy.slice(0,4))+1;
    check(b.recordId===`sector.consumer:${issuer}:${end}-03-31`&&!ids.has(b.recordId),'Duplicate/misaligned issuer period');ids.add(b.recordId);
    if(s)check(s.baseSeal===b.seal.recordDigest&&s.recordId===b.recordId,'Detached supplement');
    b.sources.forEach((r:any,i:number)=>{
      check(r.periodEnd===`${end+1-b.sources.length+i}-03-31`,'Nonconsecutive periods');
      for(const src of r.annualReport?[r.annualReport,r.resultsRelease]:[r]){
        const rel=src.externalRef?.slice(9)??`${issuer}/${r.fiscalYear}/ANNUAL_REPORT/${src.sourcePdf}`;
        add(`${r.archive??'docs'}/${rel}`,src.sha256);
      }
    });
    for(const c of s?.citations??[])add('docs/'+c.externalRef.slice(9),c.sha256);
    if(s?.bse){add('csv/BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV',s.bse.sha256);add('csv/nse_actions.csv',s.nse.sha256);}
    const active=s??b;
    for(const record of s?[b,s]:[b]){
      const derived=recalculate(b,record===b?null:s);
      for(const k of Object.keys(families)){
        check((k in derived)===(k in record.inputs)&&((k in derived)!==(k in record.withheld)),`${folder}: coverage ${k}`);
        if(k in derived)close(derived[k],record.inputs[k],`${folder} ${k}`);
      }
      scoreCheck(record.inputs,record.outputs);
      check(hash(engine.score(record.inputs))===hash(record.outputs),`Engine mismatch: ${folder}`);
    }
    const metrics=recalculate(b,s);
    for(const k of Object.keys(metrics))counts[k]++;
    return {issuer,fiscalYear:'FY'+fy,recordId:b.recordId,base:b.seal.recordDigest,supplement:s?.seal.recordDigest??null,
      segment:active.inputs.segment,businessModel:active.inputs.businessModel,metrics,composite:active.outputs.composite};
  });
  const unique=(key:'issuer'|'segment'|'businessModel'|'fiscalYear')=>[...new Set(observations.map(o=>o[key]))];
  return {docs,summary:{schema:'consumer-pool-check/1',boundary:'LOCAL_REPLAY_ONLY',gateCounted:false,sourceInterpretationAudited:false,
    records:observations.length,supplements:observations.filter(o=>o.supplement).length,issuers:unique('issuer'),years:unique('fiscalYear'),
    provisionalSegments:unique('segment'),provisionalModels:unique('businessModel'),counts,values:Object.values(counts).reduce((a,b)=>a+b,0),
    observations}};
}
function main(){
  const {docs,summary}=audit(join(repo,'pilot'));
  const downloads=process.argv[2]??join(homedir(),'Downloads');
  const {root}=resolveExternalArchiveRoot(repo);check(root,'Set IIPS_EVIDENCE_ARCHIVE_DIR to docs');
  const corrections=resolveExternalArchiveRoot(repo,resolve(root.absoluteRoot,'../corrections')).root;
  check(corrections,'Missing corrections folder');
  for(const [path,pin] of docs){
    const [area,...parts]=path.split('/');
    if(area==='csv'){check(hash(readFileSync(join(downloads,...parts)))===pin,`CSV mismatch: ${path}`);continue;}
    const base=area==='corrections'?corrections.absoluteRoot:root.absoluteRoot;
    const parsed=parseExternalReference('external:'+parts.join('/'),repo,base);
    check(parsed.relativePath,'Invalid archive reference');
    const file=readExternalBytes(parsed.relativePath,base);
    check(file.status==='READ'&&hash(file.bytes)===pin,`Missing or changed: ${path}`);
  }
  const body={...summary,sourceHashesVerified:docs.size,sourcePins:Object.fromEntries(docs)};
  const output=join(downloads,'consumer_pool_audit.review.json');
  if(!existsSync(output))writeFileSync(output,JSON.stringify(body,null,2)+'\n',{flag:'wx'});
  check(hash(read(output))===hash(body),'Different audit report exists; rename it before rerunning');
  console.log(`PASS: ${summary.records} records, ${summary.supplements} supplements, ${summary.values} metric values, ${docs.size} source hashes. Not gate-counted.`);
  console.log(output);
}
if(require.main===module){try{main();}catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}}
