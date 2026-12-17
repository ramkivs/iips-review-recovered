/** Additive correction of the two Asian Paints records. Never replace the original pool. */
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {resolve,join} from 'node:path';
import {audit,recalculate,scoreCheck} from './consumer-pool-audit';
import {resolveExternalArchiveRoot,parseExternalReference,readExternalBytes} from '../src/qualification/observations/externalArchive';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';

const repo=resolve(__dirname,'../..');
const pins={pool:'c2a1fc34774b773538629e3e5f9734fa7bb4f019f3c811f55e3ea565f9774e40',
  bridge:'5e36c280906f6d511adb080c97455cb9325671ee63646071fa86d7fec9f39184',
  sample:'ff1eb2077256d004bb8984e8e93e772307b27a1b9294dd5f22328fe74c532f89'};
const hash=(x:unknown)=>createHash('sha256').update(Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
function read(file:string,pin?:string){
  const bytes=readFileSync(file);
  if(pin)assert.equal(hash(bytes),pin,`Changed report: ${file}`);
  return JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
}
function compare(actual:Record<string,number>,expected:any){
  assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort());
  for(const [key,v] of Object.entries(actual)) assert(Math.abs(v-Number(expected[key]))<1e-8,`Mismatch: ${key}`);
}
function cents(s:string){
  assert(/^\d+\.\d{2}$/.test(s));
  return Number(s.replace('.',''));
}
function statement(source:any,h:any){
  assert.equal(h.ref,`docs/ASIAN_PAINTS/${source.fiscalYear}/ANNUAL_REPORT/${source.sourcePdf}`);
  for(const k of ['sha256','pdfPage','panel','fiscalYear'])assert.equal(h[k],source[k]);
  const {rows,...rest}=source;
  function column(side:'current'|'prior',original:any){
    const v=h[side];
    for(const key of ['products','services','otherOperating','totalIncome','otherIncome','finance','da','pbt']){
      const hits=h.numericTrace.filter((r:any)=>r.labels.length===1&&r.labels[0]===key&&(key!=='da'||r.notes.length===1));
      assert.equal(hits.length,1,key);assert.equal(hits[0][side==='current'?'amount':'prior'],v[key]);
    }
    assert.deepEqual(original,{REVENUE_FROM_OPERATIONS:Number(v.products),PROFIT_BEFORE_TAX:Number(v.pbt),
      FINANCE_COSTS:Number(v.finance),DEPRECIATION_AND_AMORTISATION:Number(v.da)});
    const revenue=cents(v.products)+cents(v.services)+cents(v.otherOperating);
    assert.equal(revenue,cents(v.totalIncome)-cents(v.otherIncome));assert.equal(revenue,cents(v.revenue));
    return {...original,REVENUE_FROM_OPERATIONS:revenue/100};
  }
  const raw=column('current',source.raw),comparative=column('prior',source.comparative);
  return {...rest,originalRows:rows,raw,values:raw,comparative,margin:100*source.ebitda/raw.REVENUE_FROM_OPERATIONS,
    revenueBasis:'products + services + otherOperating = totalIncome - otherIncome',
    bridge:{current:h.current,prior:h.prior,trace:h.numericTrace.filter((r:any)=>r.labels.length)}};
}

// Independent check from the earlier sample, not the correction report's candidate values.
// Its middle component had no label, so use total income less other income, not its identity.
function sampleMetrics(record:any,docs:Map<string,string>){
  const asian=record.recordId.includes(':ASIAN_PAINTS:');
  const series=record.history.map((h:any)=>{
    assert.equal(docs.get(h.ref),h.sha256);
    if(!asian){assert.equal(record.status,'MATCH');return h.current;}
    assert.equal(h.problem,'REVENUE_SUBTOTAL_UNPROVEN');
    const [sales,middle,other,income,total]=h.numericTrace;
    assert.deepEqual(h.numericTrace.slice(0,5).map((r:any)=>r.labels),[['sales'],[],['otherOperating'],['otherIncome'],['totalIncome']]);
    const revenue=cents(total.amount)-cents(income.amount);
    assert.equal(revenue,cents(sales.amount)+cents(middle.amount)+cents(other.amount));
    function amount(label:string){
      const rows=h.numericTrace.filter((r:any)=>r.labels.includes(label));
      assert(rows.length===1||label==='da'&&rows.length===2);
      // The expense is the D&A line after finance costs, not the intermediate profit above it.
      if(label==='da'){
        const finance=h.numericTrace.find((r:any)=>r.labels.includes('finance'));
        const expense=rows.filter((r:any)=>r.y>finance.y);assert.equal(expense.length,1);return expense[0].amount;
      }
      return rows[0].amount;
    }
    return {revenue:revenue/100,pbt:amount('pbt'),finance:amount('finance'),da:amount('da')};
  });
  const m=series.map((v:any)=>100*(+v.pbt + +v.finance + +v.da)/v.revenue);
  if(m.length===1)return {ebitdaMargin:m[0]};
  assert.equal(m.length,3);
  const avg=(m[0]+m[1]+m[2])/3;
  return {ebitdaMargin:m[2],revenueGrowth:100*(series[2].revenue/series[1].revenue-1),
    marginResilience:1-Math.hypot(m[0]-avg,m[1]-avg,m[2]-avg)/Math.sqrt(3)/avg};
}

export function correctedPool(pilot:string,dir:string){
  const {docs,summary}=audit(pilot);
  const pool=read(join(dir,'consumer_pool_audit.review.json'),pins.pool);
  assert.deepEqual(pool,{...summary,sourceHashesVerified:docs.size,sourcePins:Object.fromEntries(docs)});
  const bridge=read(join(dir,'consumer_asian_bridge.review.json'),pins.bridge);
  const sample=read(join(dir,'consumer_source_sample_v2.review.json'),pins.sample);
  assert.equal(bridge.status,'BRIDGED_NOT_SEALED');assert.equal(bridge.poolPin,pins.pool);assert.equal(sample.poolPin,pins.pool);
  assert.equal(bridge.history.length,4);
  for(let i=1;i<4;i++)assert.deepEqual(bridge.history[i-1].current,bridge.history[i].prior);
  const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
  const revisions=summary.observations.filter(o=>o.issuer==='ASIAN_PAINTS').map(o=>{
    const {seal,...base}=read(join(pilot,`${o.issuer}_${o.fiscalYear}`,'consumer_v3_local_seal.json'));
    assert.equal(hash(base),o.base);assert.equal(seal.recordDigest,o.base);
    const candidate=bridge.candidates.find((r:any)=>r.recordId===o.recordId);
    assert.equal(candidate.originalSeal,o.base);compare(o.metrics,candidate.original);
    const sources=base.sources.map((s:any)=>statement(s,bridge.history.find((h:any)=>h.fiscalYear===s.fiscalYear)));
    // The bridge diagnostic used rolling three-year windows. Validate it separately;
    // the original FY26 observation uses all four comparable years, not just three.
    compare(recalculate({sources:sources.slice(-3)},null),candidate.recomputed);
    const metrics=recalculate({sources},null);
    const margins=sources.map((s:any)=>s.margin);
    const avg=margins.reduce((sum:number,v:number)=>sum+v,0)/margins.length;
    const sd=Math.hypot(...margins.map((v:number)=>v-avg))/Math.sqrt(margins.length);
    compare(metrics,{...candidate.recomputed,marginResilience:1-sd/avg});
    const inputs={...base.inputs,...metrics},outputs=engine.score(inputs);scoreCheck(inputs,outputs);
    const body={...base,mapperVersion:'asian-operating-revenue/1',supersedes:o.base,bridgePin:pins.bridge,sources,inputs,outputs};
    const recordDigest=hash(body);
    Object.assign(o,{base:recordDigest,metrics,composite:outputs.composite});
    return {...body,seal:{...seal,recordDigest}};
  });
  assert.equal(revisions.length,2);
  const checks=sample.records.map((s:any)=>{
    const target=summary.observations.find(o=>o.recordId===s.recordId);assert(target);
    const metrics=sampleMetrics(s,docs);compare(metrics,target.metrics);
    return {recordId:s.recordId,originalStatus:s.status,metrics,status:'MATCH'};
  });
  assert.equal(new Set(checks.map((s:any)=>s.recordId)).size,4);
  return {docs,revisions,report:{...summary,schema:'consumer-corrected-pool/1',pins,sourcePins:Object.fromEntries(docs),
    numericSample:{method:'Replay of fixed FY25 sample traces, not a fresh PDF audit',checks},
    revisions:revisions.map(r=>({recordId:r.recordId,supersedes:r.supersedes,digest:r.seal.recordDigest,resilienceYears:r.sources.length}))}};
}

function main(){
  const mode=process.argv[2];assert(mode==='--seal'||mode==='--verify','Use --seal or --verify');
  const dir=process.argv[3]??join(homedir(),'Downloads'),pilot=join(repo,'pilot');
  const {docs,revisions,report}=correctedPool(pilot,dir);
  const {root}=resolveExternalArchiveRoot(repo);assert(root,'Set IIPS_EVIDENCE_ARCHIVE_DIR');
  const corrections=resolveExternalArchiveRoot(repo,resolve(root.absoluteRoot,'../corrections')).root;assert(corrections);
  for(const [path,pin] of docs){
    const [area,...parts]=path.split('/');
    if(area==='csv'){assert.equal(hash(readFileSync(join(dir,...parts))),pin);continue;}
    const base=area==='corrections'?corrections.absoluteRoot:root.absoluteRoot;
    const parsed=parseExternalReference('external:'+parts.join('/'),repo,base);assert(parsed.relativePath);
    const file=readExternalBytes(parsed.relativePath,base);assert(file.status==='READ'&&hash(file.bytes)===pin,path);
  }
  const outputs:[string,unknown][]=revisions.map(r=>[join(pilot,`ASIAN_PAINTS_${r.fiscalYear}`,'consumer_v3_revenue_revision.json'),r]);
  outputs.push([join(dir,'consumer_corrected_pool.review.json'),{...report,sourceHashesVerified:docs.size}]);
  for(const [path,body] of outputs)if(existsSync(path)||mode==='--verify')assert.deepEqual(read(path),body);
  for(const [path,body] of outputs){
    if(!existsSync(path)&&mode==='--seal')writeFileSync(path,JSON.stringify(body,null,2)+'\n',{flag:'wx'});
    assert.deepEqual(read(path),body);console.log(path,hash(body));
  }
  console.log('Verified two revisions, 14 active records, 4/4 numeric sample replays. Not gate-counted.');
}
if(require.main===module)main();
