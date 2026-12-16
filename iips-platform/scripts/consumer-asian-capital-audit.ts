/** Read-only 14-observation / 43-metric pool re-audit. No seal, freeze or gate writes. */
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {correctedPool} from './consumer-asian-correction';
import {replay} from './consumer-asian-capital';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import {resolveExternalArchiveRoot,parseExternalReference,readExternalBytes} from '../src/qualification/observations/externalArchive';

const repo=resolve(__dirname,'../..');
const hash=(x:unknown)=>createHash('sha256').update(Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const correctedReport='7672bbc16668d0fa502f49c7dc88a374e8ec5c7f2d285322d60aa227a9c7b809';
function check(ok:unknown,msg:string):asserts ok {if(!ok)throw Error(msg);}

const pins=['76a6523854b095927b83018a5cfdc7e0bc3d05264a58a017af29ca95976451a3','959d102261ea709c3f41a8ca87e3ebbac58277aced576ac45a2b1ee3d6b58035'];
const fields:Record<string,string>={ebitdaMargin:'CM-001-ebitda-margin',revenueGrowth:'CM-002-revenue-growth',
 debtEbitda:'CM-003-leverage',roic:'CM-005-roic',priceContribution:'CM-006-pricing-power',
 marginResilience:'CM-008-margin-resilience',peRatio:'CM-009-valuation'};
function inventory(pilot:string,dir:string,checkStored=false){
 const {report}=correctedPool(pilot,dir);const {additions}=replay(pilot,dir);
 check(additions.length===2&&additions.every((a:any,i:number)=>a.seal.recordDigest===pins[i]),'Supplement digest differs from Windows verification');
 const observations=structuredClone(report.observations);
 for(const a of additions){
  const o=observations.find((x:any)=>x.recordId===a.recordId);check(o&&o.base===a.baseSeal&&o.supplement===null,'Active revision mismatch');
  if(checkStored){const p=join(pilot,`ASIAN_PAINTS_${a.fiscalYear}`,'consumer_v3_capital_supplement.json');
    const stored=JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));check(hash(stored)===hash(a),'Stored supplement differs');}
  check(!('debtEbitda' in o.metrics)&&!('roic' in o.metrics),'Unexpected existing metrics');
  o.supplement=a.seal.recordDigest;o.metrics.debtEbitda=a.capital.result.debtEbitda;o.metrics.roic=a.capital.result.roic;o.composite=a.outputs.composite;
 }
 const counts=Object.fromEntries(Object.keys(fields).map(f=>[f,observations.filter((o:any)=>Number.isFinite(o.metrics[f])).length]));
 check(observations.length===14&&new Set(observations.map((o:any)=>o.recordId)).size===14,'Observation cardinality changed');
 check(Object.values(counts).reduce((a,b)=>a+b,0)===43&&counts.roic===4&&counts.debtEbitda===4,'Metric cardinality changed');
 const bands=loadConsumerCalibrationV3().bandScores as Record<string,readonly (readonly unknown[])[]>;
 const coverage=Object.entries(fields).map(([metric,id])=>{
  const values=observations.map((o:any)=>o.metrics[metric]).filter(Number.isFinite);
  const cuts=new Set<number>();for(const r of bands[id])for(const v of r.slice(1,-1))if(typeof v==='number')cuts.add(v);
  const min=Math.min(...values),max=Math.max(...values);
  return {metric,count:values.length,min,max,crossed:[...cuts].filter(t=>min<t&&t<max)};
 });
 return {schema:'consumer-asian-capital-inventory/1',status:'PARTIAL_LOCAL_EVIDENCE_ONLY',engineId:'sector.consumer',
  basis:'Reconstructed from pinned reviews and matching user-reported Windows seal/verify digests; no fresh source-byte verification here.',
  gateCounted:false,certified:false,frozen:false,independentSourceAudit:'NOT_PERFORMED',
  observationCount:observations.length,supplementCount:6,metricValueCount:43,counts,provisionalSegments:report.provisionalSegments,
  years:report.years,thresholdCoverage:coverage,matchedWindowsSupplementDigests:pins,observations,
  caveats:['Classification remains provisional.','Threshold crossings are coverage diagnostics, not V-09 or E-06 passes.',
   'An independent input audit, zero-estimate checks, genuine-NA review, Consumer selection and freeze are not complete.',
   'Jubilant and Dabur capital candidates remain excluded. All 14 active observations are preserved.']};
}

// Pure local replay: it verifies recorded digests but makes no claim to have read PDF bytes.
export function auditData(pilot:string,dir:string){
 const {docs,revisions,report}=correctedPool(pilot,dir);
 check(docs.size===32,'Unexpected source hash cardinality');
 const previous=read(join(dir,'consumer_corrected_pool.review.json'));
 check(hash(previous)===correctedReport && hash({...report,sourceHashesVerified:docs.size})===correctedReport,'Prior corrected pool differs');
 for(const r of revisions){
  const p=join(pilot,`ASIAN_PAINTS_${r.fiscalYear}`,'consumer_v3_revenue_revision.json');
  check(hash(read(p))===hash(r),`Stored Asian revision differs ${r.fiscalYear}`);
 }
 const inv=inventory(pilot,dir,true);
 check(inv.observationCount===14&&inv.metricValueCount===43&&inv.supplementCount===6,'Updated pool cardinality mismatch');
 check(inv.thresholdCoverage.filter(c=>c.crossed.length>0).length===3,'Updated threshold coverage mismatch');
 return {docs,inv};
}

// Called only on the real archive. Verify the same 32 source identities as the
// corrected-pool audit: docs, the explicitly separate corrections area and CSVs.
export function rehashSources(docs:Map<string,string>,archive:string,dir:string){
 const correctionRoot=resolve(archive,'../corrections');
 const {root:corrections}=resolveExternalArchiveRoot(repo,correctionRoot);
 check(corrections,'Expected corrections archive');
 for(const [ref,pin] of docs){
  const [area,...parts]=ref.split('/');
  if(area==='csv'){
   check(parts.length===1 && parts[0]!=='.' && parts[0]!=='..','Unsafe CSV reference');
   check(hash(readFileSync(join(dir,parts[0])))===pin,`Changed CSV ${ref}`);continue;
  }
  check(area==='docs'||area==='corrections',`Unexpected source area ${area}`);
  const base=area==='docs'?archive:corrections.absoluteRoot;
  const parsed=parseExternalReference('external:'+parts.join('/'),repo,base);
  check(parsed.relativePath,`Invalid external reference ${ref}`);
  const file=readExternalBytes(parsed.relativePath,base);
  check(file.status==='READ'&&hash(file.bytes)===pin,`Changed or unreadable PDF ${ref}`);
 }
 return docs.size;
}
function main(){
 const dir=process.argv[2]??join(homedir(),'Downloads'),pilot=join(repo,'pilot');
 const {docs,inv}=auditData(pilot,dir);
 const {root}=resolveExternalArchiveRoot(repo);check(root,'Set IIPS_EVIDENCE_ARCHIVE_DIR to docs');
 const output=join(dir,'consumer_asian_capital_pool.review.json');
 // Do not overwrite any report, even an identical earlier run.
 check(!existsSync(output),'Output already exists; rename it before rerunning');
 const verified=rehashSources(docs,root.absoluteRoot,dir);
 const result={...inv,schema:'consumer-asian-capital-pool-audit/1',
  basis:'Local replay of 14 original seals, 2 revisions and 6 supplements plus 32 current archive/CSV byte hashes. Source interpretation is not independently audited.',
  sourceHashesVerified:verified,priorCorrectedPoolDigest:correctedReport,
  limitations:[...inv.caveats,'Rehash confirms source identity, not independent accuracy of extraction or classification.'],
 };
 writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 check(hash(read(output))===hash(result),'Report readback mismatch');
 console.log('Verified 14 observations, 6 supplements, 43 metric values and',verified,'source hashes.');
 console.log('Provisional threshold crossings:',result.thresholdCoverage.filter(c=>c.crossed.length).map(c=>c.metric).join(', '));
 console.log('Not gate-counted. Review:',output);
}
if(require.main===module){try{main();}catch(e){console.error(e instanceof Error?e.message:e);process.exitCode=1;}}
