import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import type {PortfolioRevisionEvidence} from '../../src/investment/execution/types';
import {buildQuarterlyQuarantinedReview,prepareQuarterlyBanking,QUARTERLY_BANKING_SCHEMA,type QuarterlyBankingRequestClaim,type QuarterlySelectionContext} from '../../src/investment/quarterly-banking';
const sha=(v:Uint8Array)=>createHash('sha256').update(v).digest('hex');
const pub='2026-10-17',end='2026-09-30',asOf='2026-12-13';
const bases:Record<string,string>={ROA:'REPORTED_ANNUALIZED_AVERAGE_ASSETS',ROE:'REPORTED_ANNUALIZED_AVERAGE_EQUITY',NIM:'REPORTED_ANNUALIZED_AVERAGE_INTEREST_EARNING_ASSETS',CASA:'PERIOD_END_CASA_TO_DEPOSITS',GNPA:'PERIOD_END_GROSS_NPA_TO_GROSS_ADVANCES',NNPA:'PERIOD_END_NET_NPA_TO_NET_ADVANCES',CET1:'PERIOD_END_CET1_TO_RWA',CAR:'PERIOD_END_TOTAL_CAPITAL_TO_RWA'};
function fixture(){
 const snapshot=Buffer.from('fictional snapshot'),source=Buffer.from('fictional source');
 const ctx:QuarterlySelectionContext={asOfEodDate:asOf,portfolioId:'fictional-p',portfolioRevision:1,holdingIndex:2,securityId:'fictional-s',issuerId:'FICTIONAL'};
 const q:QuarterlyBankingRequestClaim={schema:QUARTERLY_BANKING_SCHEMA,...ctx,periodType:'QUARTER',statementScope:'STANDALONE',periodStart:'2026-07-01',periodEnd:end,snapshotVersion:'v1',snapshotSha256:sha(snapshot),snapshotPublishedDate:pub,
 leaves:Object.entries(bases).map(([field,basis])=>({field,valueDecimal:'1.20',unit:'PERCENT',basis,issuerId:ctx.issuerId,statementScope:'STANDALONE',periodEnd:end,snapshotVersion:'v1',sourceRef:'cells',sourceSha256:sha(source),sourcePublishedDate:pub,cellLocator:'row '+field,disclosureEvidenceRef:'asserted-notice',permissionEvidenceRef:'asserted-rights'}))};
 const p:PortfolioRevisionEvidence={portfolioId:ctx.portfolioId,revision:1,readSource:'fictional',observedAt:asOf,ownerBindingRef:'asserted-owner',holdings:[{holdingIndex:2,securityId:ctx.securityId,issuerId:ctx.issuerId,isin:'fictional',series:'EQ',identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]};
 const row=(sourceRef:string,bytes:Uint8Array)=>({sourceRef,publishedDate:pub,disclosureEvidenceRef:'asserted-notice',permissionEvidenceRef:'asserted-rights',bytes});
 const evidence={snapshotSourceRef:'snapshot',sources:[row('snapshot',snapshot),row('cells',source)]};
 return {q,p,ctx,evidence,source};
}
const check=(f:ReturnType<typeof fixture>)=>buildQuarterlyQuarantinedReview([f.q],f.ctx,f.p,f.evidence);
test('version selection + W11-shaped portfolio + source capture creates only quarantined review',()=>{
 const f=fixture(),r=check(f);assert.equal(r.state,'WITHHELD');assert.equal(r.review?.kind,'UNTRUSTED_QUARANTINED_REVIEW_ONLY');
 for(const issue of ['SOURCE_HISTORY_UNVERIFIED','SOURCE_AUTHENTICITY_UNVERIFIED','OWNER_BINDING_UNVERIFIED','METHODOLOGY_AND_POLICY_UNAPPROVED','QUARTERLY_PATH_DISABLED'])assert.ok(r.issues.includes(issue),issue);
 assert.equal(r.review?.selection.snapshotVersion,'v1');assert.ok(Object.isFrozen(r.review)&&Object.isFrozen(r.review?.claim)&&Object.isFrozen(r.review?.claim.leaves));
 assert.ok(!('inputs' in r)&&!('score' in r)&&!('plan' in r));assert.equal(prepareQuarterlyBanking(f.q).code,'QUARTERLY_PATH_DISABLED');
});
test('review is insulated from caller mutations and binds claim, holding and source metadata',()=>{
 const f=fixture(),r=check(f),id=r.review!.digest,prior=r.review!.sourceCapture.evidenceCopy();
 f.source[0]^=1;(f.q.leaves[0] as {valueDecimal:string}).valueDecimal='2';
 (f.p.holdings[0] as {securityId:string}).securityId='different';
 assert.equal(r.review!.digest,id);assert.equal(r.review!.claim.leaves[0].valueDecimal,'1.20');
 assert.equal(r.review!.portfolio.holdings[0].securityId,'fictional-s');assert.deepEqual(r.review!.sourceCapture.evidenceCopy(),prior);
 const changed=fixture();changed.q={...changed.q,leaves:changed.q.leaves.map((l,i)=>i?l:{...l,valueDecimal:'2'})};assert.notEqual(check(changed).review!.digest,id);
 const changedOwner=fixture();changedOwner.p={...changedOwner.p,ownerBindingRef:'different-assertion'};assert.notEqual(check(changedOwner).review!.digest,id);
});
test('refuses source tamper, portfolio mismatch, missing evidence and incomplete claim',()=>{
 const f=fixture();f.source[0]^=1;let r=check(f);assert.equal(r.review,null);assert.ok(r.issues.includes('ROA:SOURCE_BYTES_SHA_MISMATCH'));
 const g=fixture();g.p={...g.p,revision:2};r=check(g);assert.equal(r.review,null);assert.ok(r.issues.includes('PORTFOLIO_REVISION_MISMATCH'));
 const h=fixture();h.evidence.sources.pop();r=check(h);assert.equal(r.review,null);assert.ok(r.issues.includes('ROA:SOURCE_BYTES_MISSING'));
 const j=fixture();j.q={...j.q,leaves:j.q.leaves.slice(1)};r=check(j);assert.equal(r.review,null);assert.ok(r.issues.includes('REVIEW_CLAIM_INVALID'));
});
test('public competing versions, wrong scope or duplicate holding never create review',()=>{
 const f=fixture(),v2={...f.q,snapshotVersion:'v2',snapshotPublishedDate:'2026-10-18'};
 let r=buildQuarterlyQuarantinedReview([f.q,v2],f.ctx,f.p,f.evidence);assert.equal(r.review,null);assert.ok(r.issues.includes('PUBLIC_VERSIONS_AMBIGUOUS'));
 const bad={...f.q,statementScope:'CONSOLIDATED'};r=buildQuarterlyQuarantinedReview([bad],f.ctx,f.p,f.evidence);assert.equal(r.review,null);
 r=buildQuarterlyQuarantinedReview([f.q],f.ctx,{...f.p,holdings:[f.p.holdings[0],f.p.holdings[0]]},f.evidence);assert.equal(r.review,null);assert.ok(r.issues.includes('REVIEW_PORTFOLIO_INVALID_OR_AMBIGUOUS'));
});
test('malformed and hostile claims are withheld',()=>{
 const f=fixture();assert.equal(buildQuarterlyQuarantinedReview([],f.ctx,f.p,f.evidence).review,null);
 const hostile=new Proxy(f.q,{get(){throw Error('bad')}});const r=buildQuarterlyQuarantinedReview([hostile],f.ctx,f.p,f.evidence);assert.equal(r.review,null);assert.ok(r.issues.includes('REVIEW_UNREADABLE'));
});
