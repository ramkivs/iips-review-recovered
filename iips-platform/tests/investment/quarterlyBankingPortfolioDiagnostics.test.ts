import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {PortfolioRevisionEvidence} from '../../src/investment/execution/types';
import {diagnoseQuarterlyPortfolioBinding,prepareQuarterlyBanking} from '../../src/investment/quarterly-banking';

const q={asOfEodDate:'2026-12-13',portfolioId:'fictional-p',portfolioRevision:4,holdingIndex:2,securityId:'fictional-s',issuerId:'fictional-i'};
const p:PortfolioRevisionEvidence={portfolioId:'fictional-p',revision:4,readSource:'fictional-read',observedAt:'2026-12-13',ownerBindingRef:'fictional-owner-claim',holdings:[{holdingIndex:2,securityId:'fictional-s',issuerId:'fictional-i',isin:'fictional',series:'EQ',identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]};
const check=(claim:unknown=q,portfolio:PortfolioRevisionEvidence=p)=>diagnoseQuarterlyPortfolioBinding(claim,portfolio);
const has=(result:ReturnType<typeof check>, issue:string)=>assert.ok(result.issues.includes(issue),JSON.stringify(result));
test('matched W11-shaped assertions remain withheld with no plan, inputs or owner authorization',()=>{
 const r=check();assert.equal(r.state,'WITHHELD');for(const code of ['QUARTERLY_PATH_DISABLED','PORTFOLIO_READ_UNAUTHENTICATED','OWNER_BINDING_UNVERIFIED'])has(r,code);
 assert.ok(!r.issues.includes('PORTFOLIO_REVISION_MISMATCH'));assert.ok(!r.issues.includes('HOLDING_ISSUER_MISMATCH'));
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.issues));assert.ok(!('inputs' in r)&&!('score' in r)&&!('plan' in r));
 assert.equal(prepareQuarterlyBanking(q).code,'QUARTERLY_PATH_DISABLED');
});
test('portfolio, revision, source and owner claims must match or be present',()=>{
 has(check(q,{...p,portfolioId:'other'}),'PORTFOLIO_ID_MISMATCH');has(check(q,{...p,revision:5}),'PORTFOLIO_REVISION_MISMATCH');
 has(check(q,{...p,readSource:''}),'PORTFOLIO_READ_SOURCE_MISSING');has(check(q,{...p,ownerBindingRef:null}),'OWNER_BINDING_CLAIM_MISSING');
});
test('holding index ambiguity, missing identities and security/issuer mismatches are withheld',()=>{
 has(check(q,{...p,holdings:[]}),'HOLDING_INDEX_MISSING_OR_AMBIGUOUS');
 has(check(q,{...p,holdings:[p.holdings[0],p.holdings[0]]}),'HOLDING_INDEX_MISSING_OR_AMBIGUOUS');
 has(check(q,{...p,holdings:[{...p.holdings[0],securityId:'other'}]}),'HOLDING_SECURITY_MISMATCH');
 has(check(q,{...p,holdings:[{...p.holdings[0],issuerId:'other'}]}),'HOLDING_ISSUER_MISMATCH');
 has(check(q,{...p,holdings:[{...p.holdings[0],identityState:'AMBIGUOUS',assessable:false}]}),'HOLDING_IDENTITY_UNRESOLVED');
});
test('EOD date-only design refuses future dates, invalid dates and ungoverned timestamp conversion',()=>{
 has(check(q,{...p,observedAt:'2026-12-14'}),'PORTFOLIO_OBSERVED_AFTER_EOD');
 has(check(q,{...p,observedAt:'2026-02-30'}),'PORTFOLIO_DATE_ONLY_REQUIRED');
 has(check(q,{...p,observedAt:'2026-12-13T00:00:00Z'}),'PORTFOLIO_DATE_ONLY_REQUIRED');
});
test('malformed, oversized or hostile input cannot produce a plan',()=>{
 has(check(q,{...p,holdings:new Array(10001).fill(p.holdings[0])}),'PORTFOLIO_HOLDINGS_INVALID');
 has(check(q,null as unknown as PortfolioRevisionEvidence),'PORTFOLIO_OR_REQUEST_INVALID');
 const hostile=new Proxy(p,{get(){throw new Error('no');}});has(check(q,hostile),'PORTFOLIO_BINDING_UNREADABLE');
});
