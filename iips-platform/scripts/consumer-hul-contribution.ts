/** FY26 HUL CM-006 supplement. No change to earlier local seals or gate inputs. */
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {validateMetricValue} from '../src/investment/contracts/operatingMetrics';
import {resolveExternalArchiveRoot,reverifyExternalArchive} from '../src/qualification/observations/externalArchive';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';

const repo=resolve(__dirname,'../..');
const pilotDir=join(repo,'pilot');
const fy='FY2025-26';
const folder=join(pilotDir,'HINDUSTAN_UNILEVER_'+fy);
const basePin='589f04ed33cc8b094c5e7c5a8a7cf591040f0fd409cefa02012f8e7d0be0a851';
const metricId='CM_PRICE_CONTRIBUTION_PCT';
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const read=(file:string)=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
function check(ok:unknown,msg:string):asserts ok {if(!ok)throw Error(msg);}
const citations=[
  {kind:'ANNUAL_REPORT',pdfPage:41,reportPages:[78,79],pnlPdfPage:184,sha256:'98219f80b28472d4d11c893274e0537b5098c98f34dcc30c7f905db3cb7a929b'},
  {kind:'INVESTOR_PRESENTATION',pdfPage:6,section:'FY26 consolidated headline, not MQ26',sha256:'1aaa879c7c41d3da690f1010c5f7e650cadadaf4d4ea0332cc5dd381442590c0'},
  {kind:'RESULTS_RELEASE',pdfPage:47,section:'Financial Year 2025-26',footnote:3,sha256:'6dfddecd098fad0cdc5f992c255141601deb5db2b7a5a6053641fbb150e9decd'},
];
export function contribution(usg:number,uvg:number){
  check(Number.isFinite(usg)&&usg>0&&Number.isFinite(uvg),'Need positive sales growth and reported volume growth');
  const pct=100*(usg-uvg)/usg;
  check(!validateMetricValue(metricId,pct,'PERCENT').length,'Contribution outside contract range');
  return pct;
}
export function replay(base:any,pilot:any){
  const {seal,...body}=base;
  check(seal.sealed===true && seal.recordDigest===basePin && hash(body)===basePin,'FY26 base seal changed');
  check(hash(pilot)===base.pilotPin,'Original HUL pilot register source changed');
  const refs=citations.map(c=>{
    const docs=pilot.sourceRegister.documents.filter((d:any)=>d.fiscalYear===fy && d.docType===c.kind && d.sha256===c.sha256);
    check(docs.length===1,`Missing or ambiguous ${c.kind}`);return docs[0];
  });
  check(hash(read(join(repo,'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json')))===base.calibrationPin,'Calibration changed');
  const pnl=base.sources[0];
  // Operator-confirmed pair from one issuer basis. Neither leg is computed from as-filed turnover.
  const pair={sourceClass:'OPERATOR_ENTERED',scope:'CONSOLIDATED_CONTINUING_OPERATIONS',excluded:'ICE_CREAM',
    periodStart:'2025-04-01',periodEnd:'2026-03-31',periodType:'ANNUAL',unit:'PERCENT',usg:5,uvg:4};
  check(pnl.periodEnd===pair.periodEnd && base.scope===pair.scope && pnl.sha256===refs[0].sha256 && pnl.pdfPage===184,'Scope mismatch');
  const bridge={turnover:63763,otherOperatingRevenue:705,revenueFromOperations:pnl.values.REVENUE_FROM_OPERATIONS,unit:'INR_CRORES'};
  check(bridge.turnover+bridge.otherOperatingRevenue===bridge.revenueFromOperations,'Revenue mismatch');
  const priceContribution=contribution(pair.usg,pair.uvg);
  const {priceContribution:priorReason,...withheld}=base.withheld;
  check(priorReason && !('priceContribution' in base.inputs),'Unexpected prior coverage');
  const inputs={...base.inputs,priceContribution};
  const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
  check(hash(engine.score(base.inputs))===hash(base.outputs),'Baseline engine replay mismatch');
  const outputs=engine.score(inputs as ConsumerInput);
  check(!outputs.notApplicable.includes('quality') && Number.isFinite(outputs.composite),'CM-006 replay failed');
  const supplement={schema:'consumer-contribution-supplement/1',recordId:base.recordId,baseSeal:basePin,engineId:base.engineId,
    calibrationVersion:base.calibrationVersion,calibrationPin:base.calibrationPin,fiscalYear:fy,metricId,family:'CM-006-pricing-power',
    pair,bridge,formula:'100 * (usg - uvg) / usg',interpretation:'Price plus mix share of growth based on disclosed rounded rates',
    citations:citations.map((c,i)=>({...c,externalRef:refs[i].externalRef,bytes:refs[i].bytes})),inputs,outputs,withheld,
    boundary:'LOCAL_EVIDENCE_ONLY',independentAudit:'NOT_PERFORMED',gateCounted:false,certified:false};
  return {refs,record:{...supplement,seal:{type:'LOCAL_SHA256',recordDigest:hash(supplement)}}};
}
function main(){
  const mode=process.argv[2];
  check(mode==='--seal'||mode==='--verify','Specify --seal or --verify');
  const {refs,record}=replay(read(join(folder,'consumer_v3_local_seal.json')),
    read(join(pilotDir,'HINDUSTAN_UNILEVER_FY2024-25','consumer_v3_pilot_review.json')));
  const {root}=resolveExternalArchiveRoot(repo);
  check(root,'Set IIPS_EVIDENCE_ARCHIVE_DIR to docs');
  const verification=reverifyExternalArchive(refs,{repoRoot:repo,absoluteRoot:root.absoluteRoot,gateOwner:'Consumer pilot'});
  check(verification.ok,verification.findings.join('; '));
  const out=join(folder,'consumer_v3_contribution_supplement.json');
  if(mode==='--seal'&&!existsSync(out))writeFileSync(out,JSON.stringify(record,null,2)+'\n',{flag:'wx'});
  check(hash(read(out))===hash(record),'Supplement mismatch; nothing overwritten');
  console.log('HUL FY2025-26 | 3 PDFs matched | priceContribution:',record.inputs.priceContribution+'% |',record.seal.recordDigest,'| Not gate-counted');
}
if(require.main===module){try{main();}catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}}
