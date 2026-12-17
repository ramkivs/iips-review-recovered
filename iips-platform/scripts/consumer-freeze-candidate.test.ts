import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {mkdtempSync,writeFileSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {buildConsumerFreezeCandidate,type SnapshotRecord} from './lib/consumerFreezeCandidate';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';
const root=mkdtempSync(join(tmpdir(),'consumer-freeze-test-'));const outside=mkdtempSync(join(tmpdir(),'consumer-freeze-outside-'));
const data=Buffer.from('synthetic fixture; not real issuer evidence');writeFileSync(join(root,'source.pdf'),data);writeFileSync(join(outside,'source.pdf'),data);
symlinkSync(join(outside,'source.pdf'),join(root,'escape.pdf'));
const pin=createHash('sha256').update(data).digest('hex');const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
const segments=['staples','discretionary','retailer','restaurant'];const fields=['ebitdaMargin','revenueGrowth','marginResilience','debtEbitda','roic','priceContribution','peRatio'];
function records(validForV2=false):SnapshotRecord[]{return Array.from({length:12},(_,i)=>{
 const issuer=`TEST_${String(i).padStart(2,'0')}`;const year=i%2?2026:2025;const periodEnd=`${year}-03-31`;
 const segment=segments[i%4];const field=fields[i%7];const metrics={[field]:validForV2&&field==='marginResilience'?0.8:10+i};const out=engine.score({segment,...metrics} as any);
 const cite={sourceRef:'source.pdf',pdfPage:1};return {recordId:`sector.consumer:${issuer}:${periodEnd}`,issuer,
 fiscalYear:`FY${year-1}-${String(year).slice(-2)}`,periodEnd,segment,businessModel:i%2?'retailer':'branded',base:'synthetic',supplement:null,
 composite:out.composite,metrics,sources:[{ref:'source.pdf',sha256:pin}],citations:{[field]:[cite]},classificationCitation:cite,reportedNotApplicable:out.notApplicable};
});}
test('creates stable source-bound candidate, never a gate freeze',()=>{
 const a=buildConsumerFreezeCandidate({archiveRoot:root,records:records()});
 const b=buildConsumerFreezeCandidate({archiveRoot:root,records:records().reverse()});
 assert.equal(a.candidateDigest,b.candidateDigest);assert.equal(a.observationCount,12);assert.equal(a.metricFamilies.length,7);
 assert.equal(a.status,'NOT_A_GATE_FREEZE');assert.equal(a.gateCounted,false);assert.equal(a.certified,false);assert.equal(a.verifiedSourceFiles,1);
});

test('legacy candidate remains default and rejects unknown policies',()=>{
 const a=buildConsumerFreezeCandidate({archiveRoot:root,records:records()});
 const b=buildConsumerFreezeCandidate({archiveRoot:root,records:records(),samplePolicy:'LEGACY_BOUNDARIES_V1'});
 assert.equal(a.candidateDigest,b.candidateDigest);assert.equal(a.schema,'consumer-freeze-candidate/1');
 assert.equal('samplePolicy' in a,false);
 assert.throws(()=>buildConsumerFreezeCandidate({archiveRoot:root,records:records(),samplePolicy:'INVENTED' as any}),/Unsupported Consumer sample policy/);
});

test('V2 refuses unsupported model and impossible governed values even with recalculated scores',()=>{
 const run=(rs:SnapshotRecord[])=>buildConsumerFreezeCandidate({archiveRoot:root,records:rs,samplePolicy:'CRITICAL_SEGMENTS_V2'});
 assert.equal(run(records(true)).schema,'consumer-freeze-candidate/2');
 const badModel=records(true);badModel[0]={...badModel[0],businessModel:'invented'};
 assert.throws(()=>run(badModel),/Unknown Consumer business model/);
 const replace=(field:string,value:number)=>{
  const rs=records(true);const i=rs.findIndex(r=>field in r.metrics);assert.ok(i>=0);
  const r=rs[i],metrics={...r.metrics,[field]:value};const output=engine.score({segment:r.segment,...metrics} as any);
  rs[i]={...r,metrics,composite:output.composite,reportedNotApplicable:output.notApplicable};return rs;
 };
 for(const n of [-0.01,1.01])assert.throws(()=>run(replace('marginResilience',n)),/outside/);
 for(const n of [-100.01,100.01])assert.throws(()=>run(replace('priceContribution',n)),/outside/);
 for(const n of [0,-1])assert.throws(()=>run(replace('peRatio',n)),/positive/);
 // Authorised boundary values are not clipped or refused.
 for(const n of [0,1])assert.equal(run(replace('marginResilience',n)).gateCounted,false);
 for(const n of [-100,100])assert.equal(run(replace('priceContribution',n)).gateCounted,false);
 assert.equal(run(replace('peRatio',0.01)).gateCounted,false);
 // V1 is a legacy review format, not an admissibility assertion.
 assert.equal(buildConsumerFreezeCandidate({archiveRoot:root,records:records()}).schema,'consumer-freeze-candidate/1');
});
test('rejects duplicate, tampered source, missing citations and invalid score',()=>{
 const a=records();assert.throws(()=>buildConsumerFreezeCandidate({archiveRoot:root,records:[...a,a[0]]}),/Duplicate/);
 const b=records();b[0]={...b[0],sources:[{ref:'source.pdf',sha256:'0'.repeat(64)}]};assert.throws(()=>buildConsumerFreezeCandidate({archiveRoot:root,records:b}),/hash mismatch/);
 const c=records();c[0]={...c[0],citations:{}};assert.throws(()=>buildConsumerFreezeCandidate({archiveRoot:root,records:c}),/Citations/);
 const d=records();d[0]={...d[0],composite:-1};assert.throws(()=>buildConsumerFreezeCandidate({archiveRoot:root,records:d}),/Composite/);
});
test('rejects traversal and symlink escape',()=>{
 const a=records();a[0]={...a[0],sources:[{ref:'../source.pdf',sha256:pin}]};assert.throws(()=>buildConsumerFreezeCandidate({archiveRoot:root,records:a}),/Unsafe/);
 const b=records();b[0]={...b[0],sources:[{ref:'escape.pdf',sha256:pin}]};assert.throws(()=>buildConsumerFreezeCandidate({archiveRoot:root,records:b}),/escapes/);
});
process.on('exit',()=>{rmSync(root,{recursive:true,force:true});rmSync(outside,{recursive:true,force:true});});
