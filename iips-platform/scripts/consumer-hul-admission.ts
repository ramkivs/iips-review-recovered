/** HUL pilot only. Run with tsx from iips-platform. Default: check inputs without writing.
 * --seal is explicit; --verify rebuilds each seal from its evidence.
 * This is an evidence seal, NOT a W-R4 audit, dataset freeze or gate transition.
 * Reviewed JSON pins use JSON.stringify after parsing (CRLF independent).
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { reverifyExternalArchive, resolveExternalArchiveRoot } from '../src/qualification/observations/externalArchive';
import { loadConsumerCalibrationV3 } from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import { ConsumerScoreEngineV3 } from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import type { ConsumerInput } from '../src/sector-engines/consumer/metrics/ConsumerMetrics';

const issuer = 'HINDUSTAN_UNILEVER';
const years = ['FY2024-25', 'FY2025-26'];
const registerPin = 'f7ba93571452cfd9c6db35baf2ce506dc8d17e1246c403c613f8b319dd33b76c';
const calibrationPin = '73fc19d7400bf2ccd9cc9face9064d9f7d27be297485630025aaa13936e51f15';
const pilotPin = '2f2a1cc7d1548fd353c3ba078ffe6992d89e05e34269e3c3df76430a5daa8f4d';
const screeningPins = ['89e671f79b56bc260052ca6a2e2a7724ab6d9b8ab3e699f6dcb97b70202f3477',
  '7d71359812dffadddb58151f6ae93d63d10f55654ea8ab60605c7b2b6f6c76ac'];
const fields = ['REVENUE_FROM_OPERATIONS','PROFIT_BEFORE_TAX','FINANCE_COSTS','DEPRECIATION_AND_AMORTISATION'];
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
function check(ok: unknown, why: string): asserts ok { if (!ok) throw new Error(why); }
function once(path: string, value: unknown) {
  if (existsSync(path)) {
    check(hash(read(path)) === hash(value), `Different file exists: ${path}. Nothing overwritten.`);
  } else writeFileSync(path, JSON.stringify(value,null,2)+'\n', {flag:'wx'});
}

type Row = { fiscalYear:string; periodEnd:string; sha256:string; pdfPage:number; values:Record<string,number> };
export function derive(history: Row[], year: string) {
  const currentOnly = year === years[1];
  const expected = currentOnly ? ['FY2025-26'] : ['FY2022-23','FY2023-24','FY2024-25'];
  check(years.includes(year) && hash(history.map(h=>h.fiscalYear))===hash(expected),'Wrong period sequence');
  const margins = history.map(row=>{
    const [revenue,pbt,finance,da] = fields.map(k=>row.values[k]);
    check([revenue,pbt,finance,da].every(Number.isFinite) && revenue>0,'Missing/nonfinite P&L or invalid revenue');
    return 100*(pbt+finance+da)/revenue;
  });
  const ebitdaMargin = margins[margins.length-1];
  // No cross-demerger growth or resilience. The prior comparative is not an
  // original as-filed input, and there is no like-for-like three-year series.
  if (currentOnly) return {ebitdaMargin};
  const mean = margins.reduce((a,b)=>a+b,0)/margins.length;
  check(mean>0,'Nonpositive mean EBITDA margin');
  const sd = Math.sqrt(margins.reduce((s,x)=>s+(x-mean)**2,0)/margins.length);
  const prior = history[1].values.REVENUE_FROM_OPERATIONS;
  return {ebitdaMargin,revenueGrowth:100*(history[2].values.REVENUE_FROM_OPERATIONS-prior)/prior,
    marginResilience:Math.max(0,Math.min(1,1-sd/mean))};
}

export function prepare(pilot:any, screens:any[]) {
  check(hash(pilot)===pilotPin,'Wrong FY2024-25 consumer_v3_pilot_review.json');
  check(screens.length===2 && screens.every((s,i)=>hash(s)===screeningPins[i]),
    'Screening differs from the two reviewed pipeline outputs. Review changes before updating pins.');
  const docs=pilot.sourceRegister.documents;
  const rows:Row[] = screens[0].pnlHistory.concat(screens[1].pnlHistory.slice(-1));
  // The fresh FY26 screen missed the final PBT row. Carry only the operator's
  // confirmed p.184 value, bound to that report and rechecked in the worksheet.
  const last=rows[3];
  check(last.pdfPage===184 && last.sha256==='98219f80b28472d4d11c893274e0537b5098c98f34dcc30c7f905db3cb7a929b'
    && last.values.PROFIT_BEFORE_TAX===undefined, 'Unexpected FY26 PBT source');
  rows[3]={...last,values:{...last.values,PROFIT_BEFORE_TAX:13812}};
  return years.map((fy,i)=>{
    const target = i===0 ? rows.slice(0,3) : rows.slice(-1);
    const sources=target.map(row=>{
      const doc=docs.find((d:any)=>d.docType==='ANNUAL_REPORT' && d.fiscalYear===row.fiscalYear);
      check(doc && doc.sha256===row.sha256 && doc.periodEnd===row.periodEnd,'P&L source mismatch');
      return {fiscalYear:row.fiscalYear,periodEnd:row.periodEnd,sha256:row.sha256,externalRef:doc.externalRef,
        pdfPage:row.pdfPage,values:row.values,
        operatorCarryovers: ['FY2022-23','FY2025-26'].includes(row.fiscalYear)?['PROFIT_BEFORE_TAX']:[]};
    });
    const metrics=derive(sources,fy);
    for (const [name,value] of Object.entries(metrics)) {
      if(i===1){check(name==='ebitdaMargin' && Math.abs(value-24.12825)<0.00000051,'FY26 margin mismatch');continue;}
      check(Math.abs(value-screens[i].candidateMetrics[name])<0.00000051,`Failed to reproduce ${fy} ${name}`);
    }
    const withheld:Record<string,string> = i===0 ? {
      priceContribution:'No same-scope consolidated growth pair (pp. 26, 102).',
      debtEbitda:'Missing non-current borrowings (p. 369); current maturities nil does not resolve this.',
      roic:'W07 gross debt blocked by missing long-term borrowings.',
      peRatio:'Historical price only; effective-date coverage and filedAt not established.'
    } : {
      revenueGrowth:'Restated prior revenue (61328 vs 63121) on PDF p. 184. Original-basis growth rejected.',
      marginResilience:'No three-period comparable continuing-operations series.',
      priceContribution:'Consolidated annual volume and revenue pair not established.',
      debtEbitda:'No verified W07 debt components for FY2025-26.',
      roic:'No verified closing capital and tax inputs for FY2025-26.',
      peRatio:'No FY2025-26 R-6 evidence.'
    };
    const {segment,businessModel}=pilot.proposedClassification;
    return {segment:String(segment),businessModel:String(businessModel),recordId:`sector.consumer:${issuer}:${sources[sources.length-1].periodEnd}`,fy,
      scope:i===0?'CONSOLIDATED_AS_FILED':'CONSOLIDATED_CONTINUING_OPERATIONS',
      sources,metrics,withheld,screenDigest:screeningPins[i]};
  });
}

type Draft = ReturnType<typeof prepare>[number];
// PA-01 §2: verify the data, not a reviewer identity. This is not a second
// extraction from the PDFs or an independent audit.
export function buildRecord(draft:Draft) {
  const metrics=derive(draft.sources,draft.fy);
  check(hash(metrics)===hash(draft.metrics),'Derived inputs changed');
  const cal=loadConsumerCalibrationV3();
  check(cal.version==='3.0.0' && Object.keys(cal.bandScores).length===7,'Unexpected calibration');
  // V3 reads only finite scored fields. Never supply zeros or legacy brandLoyalty.
  const inputs={segment:draft.segment,businessModel:draft.businessModel,...metrics};
  const run=()=>new ConsumerScoreEngineV3(cal).score(inputs as ConsumerInput);
  const outputs=run();
  check(hash(outputs)===hash(run()) && Number.isFinite(outputs.composite),'Non-reproducible replay');
  const body={schema:'consumer-local-evidence/2',engineId:'sector.consumer',mapperVersion:'hul-pnl/1',
    calibrationVersion:cal.version,calibrationPin,registerPin,pilotPin,recordId:draft.recordId,scope:draft.scope,
    screenDigest:draft.screenDigest,sources:draft.sources,inputs,outputs,withheld:draft.withheld,
    classificationBasis:'PILOT_ASSUMPTION',unit:'INR_CRORES',
    validation:{partialReplay:true,sourceValuesRechecked:false,metricsRecomputed:true},
    boundary:'LOCAL_EVIDENCE_ONLY',independentAudit:'NOT_PERFORMED',gateCounted:false,certified:false};
  return {...body,seal:{type:'LOCAL_SHA256',sealed:true,recordDigest:hash(body)}};
}

function main() {
  const repo=resolve(__dirname,'../..');
  const dirs=years.map(y=>join(repo,'pilot',`${issuer}_${y}`));
  const args=process.argv.slice(2);
  check(args.length<=1 && (!args.length || ['--seal','--verify'].includes(args[0])),'Use no flags, --seal, or --verify');
  const pilot=read(join(dirs[0],'consumer_v3_pilot_review.json'));
  const drafts=prepare(pilot,dirs.map(d=>read(join(d,'consumer_v3_pipeline.review.json'))));
  const reg=read(join(repo,'iips-platform/qualification/hospitality-batch-1/external-registers/hindustan_unilever.json'));
  check(reg.registerDigest===registerPin && hash({...reg,registerDigest:undefined})===registerPin,'Register digest mismatch');
  const calibration=read(join(repo,'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json'));
  check(hash(calibration)===calibrationPin,'Calibration hash mismatch');
  const {root}=resolveExternalArchiveRoot(repo);
  check(root,'Set IIPS_EVIDENCE_ARCHIVE_DIR to an accessible external archive');
  const verified=reverifyExternalArchive(reg.documents,{repoRoot:repo,absoluteRoot:root.absoluteRoot,gateOwner:'Consumer pilot'});
  check(verified.ok,verified.findings.join('; '));
  const results=drafts.map(buildRecord);
  if(!args.length){
    for(const draft of drafts) console.log(`${draft.fy}: replay passed; ${Object.keys(draft.metrics).length} candidates; ${Object.keys(draft.withheld).length} withheld.`);
    return;
  }
  results.forEach((record,i)=>{
    const file=join(dirs[i],'consumer_v3_local_seal.json');
    if(args[0]==='--verify') check(hash(read(file))===hash(record),`Seal mismatch: ${years[i]}`);
    else once(file,record);
    console.log(`${years[i]}: local seal ${record?.seal.recordDigest}; NOT gate-counted`);
  });
}
if(require.main===module){
  try {main();} catch(e){console.error('BLOCKED:',e instanceof Error?e.message:e);process.exitCode=1;}
}
