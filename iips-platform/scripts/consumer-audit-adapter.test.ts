import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {buildConsumerFreezeCandidate,type SnapshotRecord} from './lib/consumerFreezeCandidate';
import {checkConsumerAuditTranscripts,type Transcript} from './lib/consumerAuditAdapter';
import {consumerDigestOf} from './lib/consumerCanonical';
import {assembleConsumerEvidencePackage} from './lib/consumerEvidencePackage';
import {inspectConsumerFreeze} from './lib/consumerFreezeGate';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
const root=mkdtempSync(join(tmpdir(),'consumer-audit-adapter-'));const data=Buffer.from('synthetic source; not issuer evidence');
writeFileSync(join(root,'source.pdf'),data);const hash=createHash('sha256').update(data).digest('hex');
const fields=['ebitdaMargin','revenueGrowth','marginResilience','debtEbitda','roic','priceContribution','peRatio'];
const segments=['staples','discretionary','retailer','restaurant'];const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
const citation={sourceRef:'source.pdf',pdfPage:1};
function make(policy?:'CRITICAL_SEGMENTS_V2'|'MINIMUM_HASH_V3'){
 const records:SnapshotRecord[]=Array.from({length:12},(_,i)=>{
  const issuer=`TEST_${String(i).padStart(2,'0')}`,year=i%2?2026:2025,periodEnd=`${year}-03-31`,segment=policy?(i===10?'retailer':i===11?'restaurant':i%2?'staples':'discretionary'):segments[i%4],field=fields[i%7],metrics={[field]:policy&&field==='marginResilience'?0.8:i===0?25:10+i};
  const out=engine.score({segment,...metrics} as any);
  return {recordId:`sector.consumer:${issuer}:${periodEnd}`,issuer,fiscalYear:`FY${year-1}-${String(year).slice(-2)}`,periodEnd,
   segment,businessModel:i%2?'retailer':'branded',base:'fixture',supplement:null,composite:out.composite,metrics,
   sources:[{ref:'source.pdf',sha256:hash}],citations:{[field]:[citation]},classificationCitation:citation,reportedNotApplicable:out.notApplicable};
 });
 const snapshot=buildConsumerFreezeCandidate({archiveRoot:root,records,...(policy?{samplePolicy:policy}:{})});
 const transcripts:Transcript[]=snapshot.sample.map(({recordId})=>{
  const r=snapshot.records.find(r=>r.recordId===recordId)!;
  const dispositions=Object.fromEntries(fields.map(f=>[f,{status:f in r.metrics?'PRESENT':'MISSING',explanation:'synthetic example',evidence:[citation]}]));
  return {recordId,candidateRecordDigest:consumerDigestOf(r),method:'INDEPENDENT_SOURCE_REDERIVATION',methodExplanation:'synthetic demonstration only',
   segment:r.segment,businessModel:r.businessModel,classificationExplanation:'synthetic',classificationEvidence:[citation],
   inputChecks:Object.fromEntries(Object.entries(r.metrics).map(([f,v])=>[f,{value:v,explanation:'synthetic',evidence:[citation]}])),
   dispositions:dispositions as Transcript['dispositions'],estimateReview:{status:'NO_ESTIMATES_FOUND',explanation:'synthetic',evidence:[citation]},independentOutput:r.score};
 });return {snapshot,transcripts};
}
test('even complete matching synthetic transcripts cannot claim independent audit pass',()=>{
 const {snapshot,transcripts}=make();const x=checkConsumerAuditTranscripts({snapshot,expectedCandidateDigest:snapshot.candidateDigest,transcripts});
 assert.equal(x.status,'MECHANICAL_CONSISTENCY_ONLY');assert.equal(x.auditPassed,false);assert.equal(x.gateCounted,false);
 assert.ok(x.samplePercent>=20);assert.ok(x.results.every(r=>r.status==='MECHANICALLY_CONSISTENT'));
});
test('Consumer freeze diagnostics reject matching claims and do not accept forged aggregate flags',()=>{
 const {snapshot,transcripts}=make('CRITICAL_SEGMENTS_V2');
 const input={archiveRoot:root,snapshot,expectedCandidateDigest:snapshot.candidateDigest,transcripts,
  auditPassed:true,estimatedObservations:0,independentRecordsAudited:12,genuineNaVerified:true};
 const result=inspectConsumerFreeze(input);
 assert.equal(result.status,'NOT_READY');assert.equal(result.canFreeze,false);assert.equal(result.independentlyAuditedRecords,null);
 assert.ok(result.blockers.some(b=>b.code==='INDEPENDENT_SOURCE_AUDIT_NOT_VERIFIED'));
 assert.ok(result.blockers.some(b=>b.code==='ZERO_ESTIMATES_NOT_VERIFIED'));
 assert.ok(result.blockers.some(b=>b.code==='CONSUMER_FREEZE_WRITER_NOT_IMPLEMENTED'));
 const incomplete=inspectConsumerFreeze({...input,transcripts:transcripts.slice(1)});
 assert.ok(incomplete.blockers.some(b=>b.code==='SAMPLE_TRANSCRIPTS_MISSING'));
 writeFileSync(join(root,'source.pdf'),'changed');
 try{assert.throws(()=>inspectConsumerFreeze(input),/Source hash mismatch/)}finally{writeFileSync(join(root,'source.pdf'),data)}
});

test('minimum 20 percent sample binds V3 policy and cannot become an audit by matching claims',()=>{
 const {snapshot,transcripts}=make('MINIMUM_HASH_V3');
 assert.equal(snapshot.schema,'consumer-freeze-candidate/3');assert.equal(snapshot.sample.length,3);
 const p=assembleConsumerEvidencePackage({archiveRoot:root,snapshot,expectedCandidateDigest:snapshot.candidateDigest,transcripts});
 assert.equal(p.transcriptCounts.mechanical,3);assert.equal(p.auditPassed,false);assert.equal(p.canFreeze,false);
 const records=snapshot.records.map(({score:_score,...r})=>r);
 const reverse=buildConsumerFreezeCandidate({archiveRoot:root,records:[...records].reverse(),samplePolicy:'MINIMUM_HASH_V3'});
 assert.equal(reverse.candidateDigest,snapshot.candidateDigest);
 const altered:any=structuredClone(snapshot);altered.sample=altered.sample.slice(1);
 const {candidateDigest:_,...body}=altered;altered.candidateDigest=consumerDigestOf(body);
 assert.throws(()=>checkConsumerAuditTranscripts({snapshot:altered,expectedCandidateDigest:altered.candidateDigest,transcripts:[]}),/Sample differs/);
 const changed:any=structuredClone(snapshot);changed.samplePolicy='CRITICAL_SEGMENTS_V2';
 const {candidateDigest:__,...body2}=changed;changed.candidateDigest=consumerDigestOf(body2);
 assert.throws(()=>checkConsumerAuditTranscripts({snapshot:changed,expectedCandidateDigest:changed.candidateDigest,transcripts:[]}),/Unsupported snapshot schema or sample policy/);
});

test('missing transcript, metric discrepancy and incomplete disposition fail closed',()=>{
 const {snapshot,transcripts}=make();let x=checkConsumerAuditTranscripts({snapshot,expectedCandidateDigest:snapshot.candidateDigest,transcripts:transcripts.slice(1)});
 assert.equal(x.status,'INCOMPLETE');assert.ok(x.results.some(r=>r.status==='MISSING'));
 const t=structuredClone(transcripts),field=Object.keys(t[0].inputChecks)[0];(t[0].inputChecks as any)[field].value+=1;delete (t[0].dispositions as any).roic;
 x=checkConsumerAuditTranscripts({snapshot,expectedCandidateDigest:snapshot.candidateDigest,transcripts:t});
 assert.equal(x.status,'INCOMPLETE');assert.ok(x.results.some(r=>r.findings.some(x=>x.includes('Input '))));
 assert.ok(x.results.some(r=>r.findings.some(x=>x.includes('disposition'))));
});
test('rejects candidate tampering, outside sample and duplicate submissions',()=>{
 const {snapshot,transcripts}=make();assert.throws(()=>checkConsumerAuditTranscripts({snapshot,expectedCandidateDigest:'0'.repeat(64),transcripts}),/Unexpected/);
 const tampered=structuredClone(snapshot);tampered.records[0].composite=-123;
 assert.throws(()=>checkConsumerAuditTranscripts({snapshot:tampered,expectedCandidateDigest:snapshot.candidateDigest,transcripts}),/digest mismatch/);
 assert.throws(()=>checkConsumerAuditTranscripts({snapshot,expectedCandidateDigest:snapshot.candidateDigest,transcripts:[...transcripts,transcripts[0]]}),/Duplicate/);
 assert.throws(()=>checkConsumerAuditTranscripts({snapshot,expectedCandidateDigest:snapshot.candidateDigest,transcripts:[{...transcripts[0],recordId:'outside'}]}),/outside/);
});

test('a tiny input change crossing a scoring threshold is not accepted as harmless',()=>{
 const {snapshot,transcripts}=make();const t=structuredClone(transcripts);
 const target=t.find(t=>t.recordId==='sector.consumer:TEST_00:2025-03-31');assert.ok(target);
 (target.inputChecks as any).ebitdaMargin.value=25+1e-13;
 const x=checkConsumerAuditTranscripts({snapshot,expectedCandidateDigest:snapshot.candidateDigest,transcripts:t});
 assert.equal(x.status,'INCOMPLETE');assert.ok(x.results.some(r=>r.findings.includes('Re-derived inputs alter engine output')));
});

test('review package rechecks bytes and cannot freeze even with complete matching claims',()=>{
 const {snapshot,transcripts}=make();
 const input={archiveRoot:root,snapshot,expectedCandidateDigest:snapshot.candidateDigest,transcripts};
 const p=assembleConsumerEvidencePackage(input);
 assert.equal(p.transcriptCounts.mechanical,snapshot.sample.length);assert.equal(p.canFreeze,false);
 assert.equal(p.auditPassed,false);assert.equal(p.independentRecordsAudited,null);assert.equal(p.estimatedObservationsVerified,null);
 assert.equal(p.genuineNaVerified,false);assert.equal(p.frozen,false);assert.equal(p.gateCounted,false);
 assert.equal(p.packageDigest,assembleConsumerEvidencePackage(input).packageDigest);
 writeFileSync(join(root,'source.pdf'),'changed');
 try{assert.throws(()=>assembleConsumerEvidencePackage(input),/Source hash mismatch/)}
 finally{writeFileSync(join(root,'source.pdf'),data)}
});
test('review package preserves missing transcript and refuses altered candidate or digest',()=>{
 const {snapshot,transcripts}=make();const input={archiveRoot:root,snapshot,expectedCandidateDigest:snapshot.candidateDigest,transcripts:transcripts.slice(1)};
 const p=assembleConsumerEvidencePackage(input);assert.equal(p.transcriptCounts.missing,1);assert.equal(p.canFreeze,false);
 const altered=structuredClone(snapshot);altered.observationCount++;
 assert.throws(()=>assembleConsumerEvidencePackage({...input,snapshot:altered}),/digest mismatch/);
 assert.throws(()=>assembleConsumerEvidencePackage({...input,expectedCandidateDigest:'0'.repeat(64)}),/Unexpected/);
 const wrongCalibration=structuredClone(snapshot);wrongCalibration.calibrationDigest='f'.repeat(64);
 const {candidateDigest:_ignored,...body}=wrongCalibration;wrongCalibration.candidateDigest=consumerDigestOf(body);
 assert.throws(()=>assembleConsumerEvidencePackage({...input,snapshot:wrongCalibration,expectedCandidateDigest:wrongCalibration.candidateDigest}),/Current sources, calibration or rebuilt snapshot differ/);
});

test('versioned critical-segment candidate binds augmented sample through transcript and package checks',()=>{
 const {snapshot,transcripts}=make('CRITICAL_SEGMENTS_V2');
 assert.equal(snapshot.schema,'consumer-freeze-candidate/2');
 assert.ok(snapshot.sample.some(r=>r.recordId.includes('TEST_11')&&r.reasons.includes('sole-segment:restaurant')));
 assert.ok(snapshot.sample.some(r=>r.recordId.includes('TEST_10')&&r.reasons.includes('sole-segment:retailer')));
 const input={archiveRoot:root,snapshot,expectedCandidateDigest:snapshot.candidateDigest,transcripts};
 const result=assembleConsumerEvidencePackage(input);
 assert.equal(result.transcriptCounts.mechanical,snapshot.sample.length);assert.equal(result.auditPassed,false);assert.equal(result.canFreeze,false);
 const records=snapshot.records.map(({score:_score,...record})=>record);
 assert.equal(buildConsumerFreezeCandidate({archiveRoot:root,records:[...records].reverse(),samplePolicy:'CRITICAL_SEGMENTS_V2'}).candidateDigest,snapshot.candidateDigest);
 writeFileSync(join(root,'source.pdf'),'changed');
 try{assert.throws(()=>assembleConsumerEvidencePackage(input),/Source hash mismatch/)}finally{writeFileSync(join(root,'source.pdf'),data)}
 const missing=assembleConsumerEvidencePackage({...input,transcripts:transcripts.filter(t=>!t.recordId.includes('TEST_11'))});
 assert.equal(missing.transcriptCounts.missing,1);assert.equal(missing.canFreeze,false);
 const altered:any=structuredClone(snapshot);altered.sample=altered.sample.filter((r:any)=>!r.recordId.includes('TEST_11'));
 const {candidateDigest:_,...body}=altered;altered.candidateDigest=consumerDigestOf(body);
 assert.throws(()=>assembleConsumerEvidencePackage({...input,snapshot:altered,expectedCandidateDigest:altered.candidateDigest}),/Sample differs/);
 const policy:any=structuredClone(snapshot);policy.samplePolicy='INVENTED';
 const {candidateDigest:__,...badBody}=policy;policy.candidateDigest=consumerDigestOf(badBody);
 assert.throws(()=>assembleConsumerEvidencePackage({...input,snapshot:policy,expectedCandidateDigest:policy.candidateDigest}),/Unsupported snapshot schema or sample policy/);
 const fakeLegacy:any=structuredClone(snapshot);fakeLegacy.schema='consumer-freeze-candidate/1';
 const {candidateDigest:___,...legacyBody}=fakeLegacy;fakeLegacy.candidateDigest=consumerDigestOf(legacyBody);
 assert.throws(()=>assembleConsumerEvidencePackage({...input,snapshot:fakeLegacy,expectedCandidateDigest:fakeLegacy.candidateDigest}),/Unsupported snapshot schema or sample policy/);
});
process.on('exit',()=>rmSync(root,{recursive:true,force:true}));
