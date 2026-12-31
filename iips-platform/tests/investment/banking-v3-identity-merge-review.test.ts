import {test} from 'node:test';import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {identitySourceTexts} from './identityFixture';import {issuer} from './w10Fixtures';
import {writeDataset,readDataset} from '../../src/investment/ingestion/writer';
import {exportBankingV3IdentityReview} from '../../src/investment/ingestion/bankingV3IdentityReviewExport';
import {inspectBankingV3IdentityMergeReview} from '../../src/investment/ingestion/bankingV3IdentityMergeReview';
import {inspectIdentityMergeReviewFromArgs} from '../../src/investment/cli/inspect-banking-v3-identity-merge-review';
import {BANKING_V3_Q2_IDENTITIES as banks} from '../../src/investment/ingestion/bankingV3IdentityReadiness';
import type {DatasetContent} from '../../src/investment/fundamentals/types';
const reviewSource=join(__dirname,'../../../handoff/banking-v3-blueprint/q2-identity-review-only');
function fixture(){
 const root=mkdtempSync(join(tmpdir(),'bank-merge-review-')),runtime=join(root,'runtime'),identity=join(runtime,'investment','identity');mkdirSync(identity,{recursive:true});
 const source=identitySourceTexts(),roster=JSON.parse(source.roster);
 // Test-only simulated operator declaration, not real identities or proof of source authenticity.
 roster.rosterLabel='TEST-ONLY LOCAL DECLARATION';
 writeFileSync(join(identity,'eligible-roster.json'),JSON.stringify(roster));writeFileSync(join(identity,'listing-map.json'),source.listingMap);writeFileSync(join(identity,'corporate-actions.json'),source.corporateActions);
 const uploaded=join(root,'uploaded');exportBankingV3IdentityReview({dataRoot:runtime,outputDir:uploaded});
 const dataset=join(root,'dataset'),content={issuers:banks.map(b=>issuer({issuerId:b.issuerId,sector:'Banking'})),securities:banks.map(b=>({issuerId:b.issuerId,securityId:b.securityId,instrumentType:'EQUITY',status:'STAGED_NOT_ADMITTED',statusReason:'fixture'})),listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]} as unknown as DatasetContent;
 writeDataset({dir:dataset,content,provider:'fixture',licence:'fixture',now:'2026-10-20T00:00:00Z',importRunId:'fixture',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
 return {root,runtime,identity,uploaded,dataset};
}
test('review merge preserves prior records and retains excluded statuses without writing',()=>{
 const f=fixture();try{
  const before=readFileSync(join(f.uploaded,'eligible-roster.json'));
  const result=inspectIdentityMergeReviewFromArgs(['--dataset',f.dataset,'--uploaded-identity',f.uploaded,'--review-source',reviewSource,'--as-of','2026-12-13']);
  assert.equal(result.state,'EXCLUDED_IDENTITY_MERGE_REVIEW_NOT_INSTALLABLE');assert.equal(result.priorRecordsPreserved,true);assert.equal(result.priorActionAndCoverageArraysPreserved,true);assert.equal(result.writes,false);
  assert.equal(result.observation.banks.length,4);
  for(const bank of result.observation.banks){assert.deepEqual(bank.rosterIssuerStatuses,['EXCLUDED']);assert.deepEqual(bank.rosterSecurityStatuses,['OUT_OF_SCOPE']);assert.equal(bank.activeListingCount,0);}
  assert.ok(before.equals(readFileSync(join(f.uploaded,'eligible-roster.json'))));
  const later=inspectBankingV3IdentityMergeReview(readDataset(f.dataset),f.uploaded,reviewSource,'2026-12-24');
  assert.ok(later.observation.banks.every(b=>b.activeListingCount===1));
  assert.match(later.caveat,/not an installable proposal/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
test('receipt changes and promoted review identities fail before any installation',()=>{
 const f=fixture();try{
  const copy=join(f.root,'review');cpSync(reviewSource,copy,{recursive:true});
  const p=join(copy,'eligible-roster.json'),r=JSON.parse(readFileSync(p,'utf8'));r.issuers[0].status='ELIGIBLE';writeFileSync(p,JSON.stringify(r));
  assert.throws(()=>inspectBankingV3IdentityMergeReview(readDataset(f.dataset),f.uploaded,copy,'2026-12-13'),/remain excluded/);
  writeFileSync(join(f.uploaded,'listing-map.json'),'{}');
  assert.throws(()=>inspectBankingV3IdentityMergeReview(readDataset(f.dataset),f.uploaded,reviewSource,'2026-12-13'),/does not match/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});

test('an empty coverage declaration is not equivalent to an absent declaration',()=>{
 const f=fixture();try{
  const copy=join(f.root,'review');cpSync(reviewSource,copy,{recursive:true});
  const p=join(copy,'corporate-actions.json'),r=JSON.parse(readFileSync(p,'utf8'));r.coverage=[];writeFileSync(p,JSON.stringify(r));
  assert.throws(()=>inspectBankingV3IdentityMergeReview(readDataset(f.dataset),f.uploaded,copy,'2026-12-13'),/no action claims/);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
test('an existing empty coverage declaration remains present in a review merge',()=>{
 const f=fixture();try{
  const p=join(f.identity,'corporate-actions.json'),r=JSON.parse(readFileSync(p,'utf8'));r.coverage=[];writeFileSync(p,JSON.stringify(r));
  const uploaded=join(f.root,'declared-upload');exportBankingV3IdentityReview({dataRoot:f.runtime,outputDir:uploaded});
  const result=inspectBankingV3IdentityMergeReview(readDataset(f.dataset),uploaded,reviewSource,'2026-12-13');
  assert.equal(result.priorActionAndCoverageArraysPreserved,true);assert.equal(result.writes,false);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
test('existing matching bank identities are not silently overwritten or duplicated',()=>{
 const f=fixture();try{
  const rosterPath=join(f.identity,'eligible-roster.json');
  const roster=JSON.parse(readFileSync(rosterPath,'utf8'));
  const review=JSON.parse(readFileSync(join(reviewSource,'eligible-roster.json'),'utf8'));
  roster.issuers.push(review.issuers[0]);
  roster.securities.push(review.securities[0]);
  writeFileSync(rosterPath,JSON.stringify(roster));
  const uploaded=join(f.root,'colliding-upload');
  exportBankingV3IdentityReview({dataRoot:f.runtime,outputDir:uploaded});
  assert.throws(()=>inspectBankingV3IdentityMergeReview(readDataset(f.dataset),uploaded,reviewSource,'2026-12-13'),/merge refused/);
  assert.equal(JSON.parse(readFileSync(rosterPath,'utf8')).issuers.length,roster.issuers.length);
 }finally{rmSync(f.root,{recursive:true,force:true});}
});
