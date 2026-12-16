import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {buildConsumerFreezeCandidate,type SnapshotRecord} from './lib/consumerFreezeCandidate';
import {writeConsumerSampleCommitment,verifyConsumerSampleCommitment} from './lib/consumerSampleCommitment';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';

function fixture(){
 const root=mkdtempSync(join(tmpdir(),'consumer-commit-')),bytes=Buffer.from('synthetic fixture; not PDF evidence');
 const path=join(root,'source.pdf');writeFileSync(path,bytes);const hash=createHash('sha256').update(bytes).digest('hex');
 const fields=['ebitdaMargin','revenueGrowth','marginResilience','debtEbitda','roic','priceContribution','peRatio'];
 const segments=['staples','discretionary','retailer','restaurant'];const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
 const records:SnapshotRecord[]=Array.from({length:12},(_,i)=>{
  const issuer=`TEST_${i}`,year=i%2?2026:2025,periodEnd=`${year}-03-31`,field=fields[i%7],segment=segments[i%4];
  const metrics={[field]:field==='marginResilience'?0.8:10+i},score=engine.score({segment,...metrics} as any),cite={sourceRef:'source.pdf',pdfPage:1};
  return {recordId:`sector.consumer:${issuer}:${periodEnd}`,issuer,fiscalYear:`FY${year-1}-${String(year).slice(-2)}`,periodEnd,
   segment,businessModel:i%2?'retailer':'branded',base:'synthetic',supplement:null,metrics,composite:score.composite,
   sources:[{ref:'source.pdf',sha256:hash}],citations:{[field]:[cite]},classificationCitation:cite,reportedNotApplicable:score.notApplicable};
 });
 const snapshot=buildConsumerFreezeCandidate({archiveRoot:root,records,samplePolicy:'MINIMUM_HASH_V3'});
 return {root,path,bytes,snapshot};
}
test('writes and revalidates source-bound sample without a gate pass or overwrite',()=>{
 const f=fixture();try{
  const input={archiveRoot:f.root,outputDirectory:f.root,snapshot:f.snapshot,expectedCandidateDigest:f.snapshot.candidateDigest};
  const saved=writeConsumerSampleCommitment(input);
  const checked=verifyConsumerSampleCommitment({archiveRoot:f.root,path:saved.path,expectedCommitmentDigest:saved.commitmentDigest,expectedCandidateDigest:saved.candidateDigest});
  assert.equal(checked.population,12);assert.equal(checked.sample.length,3);assert.equal(checked.auditCompleted,false);assert.equal(checked.admitted,false);assert.equal(checked.gateCounted,false);
  assert.throws(()=>writeConsumerSampleCommitment(input),/EEXIST/);
  writeFileSync(f.path,'changed');assert.throws(()=>verifyConsumerSampleCommitment({archiveRoot:f.root,path:saved.path,expectedCommitmentDigest:saved.commitmentDigest,expectedCandidateDigest:saved.candidateDigest}),/Source hash mismatch/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
test('rejects tampering, wrong external pins, and altered source before writing',()=>{
 const f=fixture();try{
  const input={archiveRoot:f.root,outputDirectory:f.root,snapshot:f.snapshot,expectedCandidateDigest:f.snapshot.candidateDigest};
  assert.throws(()=>writeConsumerSampleCommitment({...input,expectedCandidateDigest:'0'.repeat(64)}),/Unexpected candidate digest/);
  const modified=structuredClone(f.snapshot);modified.records[0].composite=-1;
  assert.throws(()=>writeConsumerSampleCommitment({...input,snapshot:modified}),/Candidate digest mismatch/);
  const saved=writeConsumerSampleCommitment(input),c=JSON.parse(readFileSync(saved.path,'utf8'));c.population++;
  writeFileSync(saved.path,JSON.stringify(c));
  assert.throws(()=>verifyConsumerSampleCommitment({archiveRoot:f.root,path:saved.path,expectedCommitmentDigest:saved.commitmentDigest,expectedCandidateDigest:saved.candidateDigest}),/Commitment digest mismatch/);
  writeFileSync(f.path,'changed');assert.throws(()=>writeConsumerSampleCommitment(input),/Source hash mismatch/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
