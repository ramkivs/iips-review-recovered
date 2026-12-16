import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {mkdtempSync,writeFileSync,rmSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {PDFDocument} from 'pdf-lib';
import {buildConsumerFreezeCandidate,type SnapshotRecord} from './lib/consumerFreezeCandidate';
import {checkConsumerSourceLocators} from './lib/consumerSourceLocatorCheck';
import {writeConsumerLocatedSampleCommitment} from './lib/consumerLocatedCommitment';
import {ConsumerScoreEngineV3} from '../src/sector-engines/consumer/scoring/ConsumerScoreEngineV3';
import {loadConsumerCalibrationV3} from '../src/sector-engines/consumer/calibration/ConsumerCalibrationV3';

async function fixture(options:{malformed?:boolean;pdfPage?:number;csvLine?:number}={}){
 const root=mkdtempSync(join(tmpdir(),'consumer-locators-'));
 const doc=await PDFDocument.create();doc.addPage();doc.addPage();
 const pdf=options.malformed?Buffer.from('%PDF-this is not a valid PDF'):Buffer.from(await doc.save());
 const csv=Buffer.from('name,value\nsynthetic,1\n');writeFileSync(join(root,'source.pdf'),pdf);writeFileSync(join(root,'prices.csv'),csv);
 const hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
 const fields=['ebitdaMargin','revenueGrowth','marginResilience','debtEbitda','roic','priceContribution','peRatio'];
 const segments=['staples','discretionary','retailer','restaurant'];const engine=new ConsumerScoreEngineV3(loadConsumerCalibrationV3());
 const records:SnapshotRecord[]=Array.from({length:12},(_,i)=>{
  const issuer=`TEST_${i}`,year=i%2?2026:2025,periodEnd=`${year}-03-31`,field=fields[i%7],segment=segments[i%4];
  const metrics={[field]:field==='marginResilience'?0.8:10+i},score=engine.score({segment,...metrics} as any);
  const cite={sourceRef:'source.pdf',pdfPage:options.pdfPage??1},market={sourceRef:'prices.csv',csvLine:options.csvLine??2};
  return {recordId:`sector.consumer:${issuer}:${periodEnd}`,issuer,fiscalYear:`FY${year-1}-${String(year).slice(-2)}`,periodEnd,
   segment,businessModel:i%2?'retailer':'branded',base:'synthetic',supplement:null,metrics,composite:score.composite,
   sources:[{ref:'source.pdf',sha256:hash(pdf)},{ref:'prices.csv',sha256:hash(csv)}],citations:{[field]:[i===0?market:cite]},
   classificationCitation:cite,reportedNotApplicable:score.notApplicable};
 });
 const snapshot=buildConsumerFreezeCandidate({archiveRoot:root,records,samplePolicy:'MINIMUM_HASH_V3'});
 return {root,snapshot};
}
test('checks genuine PDF structure and physical CSV locators without admitting content',async()=>{
 const f=await fixture();try{
  const x=await checkConsumerSourceLocators({archiveRoot:f.root,snapshot:f.snapshot,expectedCandidateDigest:f.snapshot.candidateDigest});
  assert.equal(x.sourceFilesChecked,2);assert.equal(x.sourceFiles.find(s=>s.format==='PDF')?.pageCount,2);
  assert.equal(x.sourceAdmissionVerified,false);assert.equal(x.auditPassed,false);assert.equal(x.gateCounted,false);
  writeFileSync(join(f.root,'source.pdf'),'changed');
  await assert.rejects(checkConsumerSourceLocators({archiveRoot:f.root,snapshot:f.snapshot,expectedCandidateDigest:f.snapshot.candidateDigest}),/Source hash mismatch/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
test('rejects valid-hash malformed PDFs and out-of-range page and line locators',async()=>{
 for(const [options,pattern] of [[{malformed:true},/cannot be parsed/],[{pdfPage:3},/PDF citation page/],[{csvLine:3},/CSV citation line/]] as const){
  const f=await fixture(options);try{await assert.rejects(checkConsumerSourceLocators({archiveRoot:f.root,snapshot:f.snapshot,expectedCandidateDigest:f.snapshot.candidateDigest}),pattern);}
  finally{rmSync(f.root,{recursive:true,force:true});}
 }
});

test('located commitment writes only after structural checks succeed',async()=>{
 const valid=await fixture();try{
  const input={archiveRoot:valid.root,outputDirectory:valid.root,snapshot:valid.snapshot,expectedCandidateDigest:valid.snapshot.candidateDigest};
  const result=await writeConsumerLocatedSampleCommitment(input);
  assert.equal(result.sourceFilesChecked,2);assert.equal(result.sourceAdmissionVerified,false);assert.equal(result.auditPassed,false);assert.equal(result.gateCounted,false);
  await assert.rejects(writeConsumerLocatedSampleCommitment(input),/EEXIST/);
 }finally{rmSync(valid.root,{recursive:true,force:true});}
 const invalid=await fixture({pdfPage:3});try{
  await assert.rejects(writeConsumerLocatedSampleCommitment({archiveRoot:invalid.root,outputDirectory:invalid.root,snapshot:invalid.snapshot,expectedCandidateDigest:invalid.snapshot.candidateDigest}),/PDF citation page/);
  assert.equal(readdirSync(invalid.root).filter(s=>s.startsWith('consumer-sample-commitment-')).length,0);
 }finally{rmSync(invalid.root,{recursive:true,force:true});}
});
