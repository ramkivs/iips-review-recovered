/** Draft only: propose HUL correction and locator repair without resealing or changing pool/gate. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {consumerDigestOf} from './lib/consumerCanonical';
import {replayHulRestated} from './consumer-hul-restated-resilience-replay';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
import type {ConsumerInput} from '../src/sector-engines/consumer/metrics/ConsumerMetrics';
const sha=(b:Buffer|string)=>createHash('sha256').update(b).digest('hex');
const POOL='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
const SOURCE='84cd1ac3a3b913102cc0cff970e858680fd9c454dd9d5724e9a824ac8dabaff2';
function check(c:unknown,msg:string):asserts c {if(!c)throw Error(msg)}
export function buildHulAmendmentDraft(pool:any,base:any,supplement:any,restated:any,critical:any){
 check(pool.observations.length===14&&new Set(pool.observations.map((r:any)=>r.recordId)).size===14,'Working pool cardinality changed');
 const matches=pool.observations.filter((r:any)=>r.recordId==='sector.consumer:HINDUSTAN_UNILEVER:2025-03-31');
 check(matches.length===1,'HUL candidate missing');const candidate=matches[0];
 const {seal:baseSeal,...baseBody}=base,{seal:suppSeal,...suppBody}=supplement;
 check(sha(JSON.stringify(baseBody))===baseSeal.recordDigest&&baseSeal.recordDigest===candidate.base,'Base seal mismatch');
 check(sha(JSON.stringify(suppBody))===suppSeal.recordDigest&&suppSeal.recordDigest===candidate.supplement,'P/E supplement seal mismatch');
 check(base.recordId===candidate.recordId&&supplement.recordId===candidate.recordId&&supplement.baseSeal===candidate.base,'Original supplement does not bind to base');
 check(base.gateCounted===false&&supplement.gateCounted===false&&base.independentAudit==='NOT_PERFORMED'&&supplement.independentAudit==='NOT_PERFORMED','Unexpected source status');
 check(restated.poolSha256===POOL&&restated.recordId===candidate.recordId&&restated.gateCounted===false&&restated.independentRecordAuditComplete===false,'Unexpected restatement source');
 check(Number(restated.candidateResilience)===candidate.metrics.marginResilience&&base.inputs.marginResilience===candidate.metrics.marginResilience&&supplement.inputs.marginResilience===candidate.metrics.marginResilience,'Original resilience mismatch');
 check(critical.sourceExtractSha256===SOURCE&&critical.gateCounted===false&&critical.independentRecordAuditPassed===false,'Unexpected critical-page review');
 check(critical.hul.profitINRCrore==='10649'&&/profit attributable to: owners of the company 10,649/i.test(critical.hul.annualP371), 'Owner profit support missing');
 check(supplement.earningsINRCrores===10649&&supplement.earningsPdfPage===370,'Unexpected P/E source or old locator');
 const period=restated.periods[0],source24=base.sources.find((s:any)=>s.fiscalYear==='FY2023-24');
 check(period.periodEnd==='2023-03-31'&&period.basis==='FY24_RECLASSIFIED_COMPARATIVE'&&period.pdfPage===179&&
  period.sourceRef.startsWith('docs/')&&source24?.externalRef==='external:'+period.sourceRef.slice(5)&&source24?.pdfPage===179,'Reclassified reference mismatch');
 const proposed=Number(restated.reclassifiedResilience);check(Number.isFinite(proposed)&&proposed!==candidate.metrics.marginResilience,'Invalid replacement');
 const replay=replayHulRestated(restated.periods,candidate);
 check(Math.abs(replay.resolverValue-proposed)<0.00000051,'Resolver disagrees');
 const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
 const before=engine.score({segment:candidate.segment,...candidate.metrics} as ConsumerInput);
 const after=engine.score({segment:candidate.segment,...candidate.metrics,marginResilience:proposed} as ConsumerInput);
 check(before.composite===candidate.composite&&JSON.stringify(before)===JSON.stringify(after),'Unexpected output change');
 const body={schema:'consumer-hul-amendment-draft/1' as const,status:'PROPOSED_NOT_SEALED_OR_ADMITTED' as const,
  poolSha256:POOL,recordId:candidate.recordId,originalBaseDigest:candidate.base,originalSupplementDigest:candidate.supplement,
  changes:[{field:'marginResilience',original:candidate.metrics.marginResilience,proposed,sourceRef:period.sourceRef,
    sourceSha256:source24.sha256,pdfPage:179,basis:'FY24_RECLASSIFIED_COMPARATIVE',
    reason:'Use complete FY23 comparative as reclassified in FY24 statement; no discontinued component filled with zero.'},
   {field:'peSupplement.earningsPdfPage',original:370,proposed:371,sourceExtractSha256:SOURCE,
    reason:'FY25 owner-attributable profit is on PDF page 371; page 370 is the preceding P&L page.'}],
  unchanged:{peRatio:candidate.metrics.peRatio,composite:before.composite,quality:before.pillars.quality,observationCount:pool.observations.length},
  lineage:{oldSupplementBindsOriginalBase:true,oldSupplementBindsAmendedBase:false,
   reissueRequired:'If amendment is accepted, the base and P/E supplement must be reissued together and rebound; the current supplement cannot be attached to a changed base.'},
  sample:'NOT_RECOMPUTED_UNTIL_FINAL_BASE_AND_SUPPLEMENT_ARE_SELECTED' as const,admitted:false as const,gateCounted:false as const,frozen:false as const,
  limitations:['A draft digest is not a sealed record, a selected dataset, an audit, source admission or a gate freeze.',
   'Original PDF bytes were not reread here; source interpretation, availability, classification, complete history, no estimates and independent audit remain open.',
   'P/E source timing and full share-action coverage remain unverified; the locator correction does not resolve those issues.',
   'Sample and candidate digest must be recomputed after any accepted base and supplement change.']};
 return {...body,draftDigest:consumerDigestOf(body)};
}
if(require.main===module){
 const root=resolve(__dirname,'../..'),h=resolve(root,'handoff/consumer-e06-2026-12-13'),read=(p:string)=>JSON.parse(readFileSync(resolve(h,p),'utf8'));
 const poolBytes=readFileSync(resolve(h,'reviews/consumer_asian_capital_pool.review.json'));check(sha(poolBytes)===POOL,'Pool pin mismatch');const pool=JSON.parse(poolBytes.toString());
 const base=read('reconstructed-pilot/HINDUSTAN_UNILEVER_FY2024-25/consumer_v3_local_seal.json');
 const supplement=read('reconstructed-pilot/HINDUSTAN_UNILEVER_FY2024-25/consumer_v3_pe_supplement.json');
 const run=(script:string)=>JSON.parse(execFileSync('python',['-B',resolve(root,'scripts',script)],{cwd:root,encoding:'utf8'}));
 const result=buildHulAmendmentDraft(pool,base,supplement,run('consumer_hul_restated_resilience_recheck.py'),run('consumer_critical_source_review.py'));
 console.log(JSON.stringify(result,null,2));
}
