import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import type {PortfolioRevisionEvidence} from '../../src/investment/execution/types';
import {inspectQuarterlyPreflight,prepareQuarterlyBanking,QUARTERLY_BANKING_SCHEMA} from '../../src/investment/quarterly-banking';
const sha=(x:Uint8Array)=>createHash('sha256').update(x).digest('hex');
const basis:Record<string,string>={ROA:'REPORTED_ANNUALIZED_AVERAGE_ASSETS',ROE:'REPORTED_ANNUALIZED_AVERAGE_EQUITY',NIM:'REPORTED_ANNUALIZED_AVERAGE_INTEREST_EARNING_ASSETS',CASA:'PERIOD_END_CASA_TO_DEPOSITS',GNPA:'PERIOD_END_GROSS_NPA_TO_GROSS_ADVANCES',NNPA:'PERIOD_END_NET_NPA_TO_NET_ADVANCES',CET1:'PERIOD_END_CET1_TO_RWA',CAR:'PERIOD_END_TOTAL_CAPITAL_TO_RWA'};
function fixture(){
 const snap=Buffer.from('fictional snapshot'), source=Buffer.from('fictional source');
 const pub='2026-10-17',end='2026-09-30';
 const leaves=Object.entries(basis).map(([field,b])=>({field,valueDecimal:'1.2',unit:'PERCENT',basis:b,issuerId:'FICTIONAL',statementScope:'STANDALONE' as const,periodEnd:end,snapshotVersion:'v1',sourceRef:'source',sourceSha256:sha(source),sourcePublishedDate:pub,cellLocator:'row '+field,disclosureEvidenceRef:'asserted-notice',permissionEvidenceRef:'asserted-rights'}));
 const claim={schema:QUARTERLY_BANKING_SCHEMA,asOfEodDate:'2026-12-13',portfolioId:'fictional',portfolioRevision:1,holdingIndex:0,securityId:'fictional',issuerId:'FICTIONAL',periodType:'QUARTER',statementScope:'STANDALONE',periodStart:'2026-07-01',periodEnd:end,snapshotVersion:'v1',snapshotSha256:sha(snap),snapshotPublishedDate:pub,leaves};
 const portfolio:PortfolioRevisionEvidence={portfolioId:'fictional',revision:1,observedAt:'2026-12-13',ownerBindingRef:'unverified',readSource:'fictional',holdings:[{holdingIndex:0,securityId:'fictional',issuerId:'FICTIONAL',isin:'fictional',series:'EQ',identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]};
 const row=(sourceRef:string,bytes:Uint8Array)=>({sourceRef,bytes,publishedDate:pub,disclosureEvidenceRef:'asserted-notice',permissionEvidenceRef:'asserted-rights'});
 return {claim,portfolio,evidence:{snapshotSourceRef:'snapshot',sources:[row('snapshot',snap),row('source',source)]},source};
}
test('joined portfolio and byte preflight remains withheld and does not return an executable artifact',()=>{
 const f=fixture(),r=inspectQuarterlyPreflight(f.claim,f.portfolio,f.evidence);
 assert.equal(r.state,'WITHHELD');assert.equal(r.code,'QUARTERLY_PATH_DISABLED');
 for(const issue of ['PREFLIGHT_NOT_ATOMIC_OR_AUTHENTICATED','SOURCE_HISTORY_UNVERIFIED','SOURCE_AUTHENTICITY_UNVERIFIED','SOURCE_RIGHTS_UNVERIFIED','OWNER_BINDING_UNVERIFIED','METHODOLOGY_AND_POLICY_UNAPPROVED'])assert.ok(r.issues.includes(issue),issue);
 assert.ok(!r.issues.includes('ROA:SOURCE_BYTES_SHA_MISMATCH'));assert.ok(!r.issues.includes('PORTFOLIO_REVISION_MISMATCH'));
 for(const field of ['score','inputs','plan','qualified','manifest'])assert.ok(!(field in r));
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.issues));assert.equal(prepareQuarterlyBanking(f.claim).code,'QUARTERLY_PATH_DISABLED');
});
test('collects independent portfolio, byte and future leaf failures without execution',()=>{
 const f=fixture();f.source[0]^=1;
 const claim={...f.claim,leaves:f.claim.leaves.map(l=>l.field==='ROA'?{...l,sourcePublishedDate:'2026-12-14'}:l)};
 const r=inspectQuarterlyPreflight(claim,{...f.portfolio,revision:2},f.evidence);
 for(const issue of ['PORTFOLIO_REVISION_MISMATCH','ROA:SOURCE_BYTES_SHA_MISMATCH','ROA:NOT_YET_PUBLIC'])assert.ok(r.issues.includes(issue),issue);
});
test('bad data and getters never create an execution result',()=>{
 const f=fixture();const hostile=new Proxy({},{get(){throw Error('unreadable')}});
 assert.equal(inspectQuarterlyPreflight(hostile,f.portfolio,f.evidence).state,'WITHHELD');
 assert.equal(inspectQuarterlyPreflight(null,null as unknown as PortfolioRevisionEvidence,null).code,'QUARTERLY_PATH_DISABLED');
});
