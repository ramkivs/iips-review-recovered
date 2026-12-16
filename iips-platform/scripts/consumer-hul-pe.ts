/** HUL historical P/E supplement only. From iips-platform: npx tsx scripts/consumer-hul-pe.ts --seal|--verify [CSV directory] */
import {createHash} from 'node:crypto';
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir} from 'node:os';
import {resolveExternalArchiveRoot,reverifyExternalArchive} from '../src/qualification/observations/externalArchive';
import {selectPrice} from '../src/investment/assessment/margin';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';

const repo=resolve(__dirname,'../..');
const dir=join(repo,'pilot/HINDUSTAN_UNILEVER_FY2024-25');
const basePin='8bca9d80cfa1f31ad4a8ff6f31e440149f061cca3191b07c348e921181e7965e';
const sha=(b:string|Buffer)=>createHash('sha256').update(b).digest('hex');
const hash=(x:unknown)=>sha(JSON.stringify(x));
const read=(file:string)=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
function check(ok:unknown,msg:string):asserts ok {if(!ok)throw Error(msg);}
function csv(folder:string,file:string,pin:string){
  const bytes=readFileSync(join(folder,file));
  check(sha(bytes)===pin,`Expected original ${file}`);
  return bytes.toString('utf8').replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
}
const cutoff='2025-05-30',knownAsOf='2025-05-29',periodEnd='2025-03-31';
const scope={basis:'OPERATOR_REPORTED_EFFECTIVE_DATE_COVERAGE',issuer:'HINDUSTAN_UNILEVER',securityId:'IN:ISIN:INE030A01027',
  after:periodEnd,through:cutoff,issuerAndSecurityAdjustments:0,
  excludedLaterEvent:{event:'Ice cream demerger into Kwality Wall’s (India) Limited',effectiveDate:'2025-12-01',recordDate:'2025-12-05',ratio:'1:1'}};
export function replay(base:any,pilot:any,folder:string){
  const {seal,...original}=base;
  check(seal.sealed===true && seal.recordDigest===basePin && hash(original)===basePin,'Original HUL seal mismatch');
  check(hash(pilot)===base.pilotPin,'Original HUL pilot mismatch');
  check(hash(read(join(repo,'iips-platform/src/sector-engines/consumer/consumer-calibration-3.0.0.json')))===base.calibrationPin,'Calibration changed');
  const b=pilot.valuation.bse,a=pilot.valuation.nseScreen.actions,issuer=pilot.issuer;
  const shares=pilot.capital.closingShares,pnl=pilot.financialStatements.consolidated_pnl;
  const filing=base.sources[base.sources.length-1];
  check(filing.sha256===shares.sourceSha256 && filing.sha256===b.reportSha256 && filing.periodEnd===periodEnd &&
    b.reportedPublicationDate===knownAsOf && b.historicalAssessmentAsOf===cutoff,'Filing or date mismatch');
  const bseFile='BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV';
  const rows=csv(folder,bseFile,b.csvSha256);
  // Only this exact pinned file is accepted. The selected record has no quoted fields.
  const headers=rows[0].split(',');
  const matches=rows.slice(1).filter(line=>line.split(',').includes(issuer.isin));
  check(matches.length===1 && rows[b.csvLine-1]===matches[0],'Ambiguous security');
  const values=matches[0].split(',');
  const cell=(name:string)=>values[headers.indexOf(name)];
  check(cell('Src')==='BSE' && cell('Sgmt')==='CM' && cell('FinInstrmTp')==='STK' && cell('TradDt')===cutoff &&
    cell('BizDt')===cutoff && cell('FinInstrmId')===issuer.bse_scrip_code && cell('ISIN')===issuer.isin &&
    cell('TckrSymb')===issuer.nse_symbol,'Price identity or date mismatch');
  const price=b.prices[0];
  check(price.securityId===scope.securityId && price.value===Number(cell('ClsPric')) && price.currency==='INR' &&
    price.value>0 && price.adjustment===null && price.asOf===cutoff,'Unexpected quote');
  const actions=csv(folder,'nse_actions.csv',a.sourceSha256).slice(1);
  const hul=actions.filter(line=>/HINDUNILVR|Hindustan Unilever/i.test(line));
  check(actions.length===339 && hul.length===1 && hul[0].split('","')[5]==='23-Jun-2025','NSE ex-date screen changed');
  // Empty in-window action list rests on the operator's evidence, not on the ex-date CSV alone.
  check(scope.issuerAndSecurityAdjustments===0 && scope.excludedLaterEvent.effectiveDate>cutoff,'Reassess action boundary');
  const selected=selectPrice({issuerId:scope.issuer,securityId:scope.securityId,prices:[price],corporateActions:[],knownAsOf,generatedAt:cutoff,dataAsOf:periodEnd});
  check(selected.refusal===null && selected.observation.presence==='PRESENT' && selected.asOf===cutoff && selected.observation.value===price.value,'R-6 refused quote');
  const earnings=pnl.profit_attributable_to_owners;
  check(earnings>0 && earnings===b.ownerProfitINRCrores && earnings+pnl.profit_attributable_to_non_controlling_interests===pnl.profit_for_the_year &&
    shares.unit==='COUNT' && shares.value===b.closingShares && Number.isSafeInteger(shares.value) && shares.value>0,'Invalid earnings or shares');
  const marketCapINRCrores=Number(BigInt(Math.round(price.value*100))*BigInt(shares.value))/1e9;
  const peRatio=Number((marketCapINRCrores/earnings).toFixed(6));
  check(peRatio===b.indicativePE,'P/E mismatch');
  const inputs={...base.inputs,peRatio};
  const outputs=new ConsumerScoreEngineV3(loadConsumerCalibrationV3()).score(inputs as ConsumerInput);
  check(Number.isFinite(outputs.composite) && !outputs.notApplicable.includes('valuation'),'V3 valuation missing');
  const {peRatio:previousReason,...withheld}=base.withheld;
  check(previousReason && !('peRatio' in base.inputs),'Unexpected prior valuation');
  const body={schema:'consumer-pe-supplement/1',recordId:base.recordId,engineId:base.engineId,calibrationVersion:base.calibrationVersion,
    baseSeal:basePin,periodEnd,asOf:cutoff,publication:{knownAsOf,basis:'OPERATOR_REPORTED_ISSUER_IR_NOT_EXCHANGE_RECEIPT',
      locator:'https://www.hul.co.in/investors/annual-reports-and-performance-highlights/annual-reports/annual-report-archives/'},
    actionCoverage:scope,nse:{sha256:a.sourceSha256,rows:actions.length,onlyHulExDate:'2025-06-23',basis:'EX_DATE_ONLY'},
    bse:{sha256:b.csvSha256,line:b.csvLine,price},r6:selected.observation.presence,shares,earningsINRCrores:earnings,
    earningsPdfPage:filing.pdfPage,marketCapINRCrores,inputs,outputs,withheld,boundary:'LOCAL_EVIDENCE_ONLY',
    independentAudit:'NOT_PERFORMED',gateCounted:false,certified:false};
  return {...body,seal:{type:'LOCAL_SHA256',recordDigest:hash(body)}};
}
function main(){
  const [mode,folder=join(homedir(),'Downloads')]=process.argv.slice(2);
  check(mode==='--seal'||mode==='--verify','Use --seal or --verify [CSV directory]');
  const pilot=read(join(dir,'consumer_v3_pilot_review.json'));
  const result=replay(read(join(dir,'consumer_v3_local_seal.json')),pilot,folder);
  const {root}=resolveExternalArchiveRoot(repo);
  check(root,'Set IIPS_EVIDENCE_ARCHIVE_DIR to docs');
  const refs=pilot.sourceRegister.documents.filter((r:any)=>r.sha256===result.shares.sourceSha256);
  check(refs.length===1,'Expected one FY25 annual report');
  const verified=reverifyExternalArchive(refs,{repoRoot:repo,absoluteRoot:root.absoluteRoot,gateOwner:'Consumer pilot'});
  check(verified.ok,verified.findings.join('; '));
  const file=join(dir,'consumer_v3_pe_supplement.json');
  if(mode==='--seal'&&!existsSync(file))writeFileSync(file,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  check(hash(read(file))===hash(result),'Different supplement; not overwritten');
  console.log('HUL FY2024-25 | R-6:',result.r6,'| P/E:',result.inputs.peRatio,'|',result.seal.recordDigest,'| Not gate-counted');
}
if(require.main===module){try{main();}catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}}
