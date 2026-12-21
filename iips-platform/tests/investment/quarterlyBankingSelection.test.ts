import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectQuarterlyCandidate,prepareQuarterlyBanking,QUARTERLY_BANKING_SCHEMA,type QuarterlySelectionContext,type QuarterlyBankingRequestClaim} from '../../src/investment/quarterly-banking';
const sha='a'.repeat(64),asOf='2026-12-13';
const bases:Record<string,string>={ROA:'REPORTED_ANNUALIZED_AVERAGE_ASSETS',ROE:'REPORTED_ANNUALIZED_AVERAGE_EQUITY',NIM:'REPORTED_ANNUALIZED_AVERAGE_INTEREST_EARNING_ASSETS',CASA:'PERIOD_END_CASA_TO_DEPOSITS',GNPA:'PERIOD_END_GROSS_NPA_TO_GROSS_ADVANCES',NNPA:'PERIOD_END_NET_NPA_TO_NET_ADVANCES',CET1:'PERIOD_END_CET1_TO_RWA',CAR:'PERIOD_END_TOTAL_CAPITAL_TO_RWA'};
const ctx:QuarterlySelectionContext={asOfEodDate:asOf,portfolioId:'fictional',portfolioRevision:1,holdingIndex:0,securityId:'fictional',issuerId:'FICTIONAL'};
function version(versionId='v1',end='2026-09-30',pub='2026-10-17',date=asOf):QuarterlyBankingRequestClaim{
 const start=end==='2026-09-30'?'2026-07-01':'2026-04-01';
 return {schema:QUARTERLY_BANKING_SCHEMA,asOfEodDate:date,portfolioId:ctx.portfolioId,portfolioRevision:1,holdingIndex:0,securityId:ctx.securityId,issuerId:ctx.issuerId,periodType:'QUARTER',statementScope:'STANDALONE',periodStart:start,periodEnd:end,snapshotVersion:versionId,snapshotSha256:sha,snapshotPublishedDate:pub,
 leaves:Object.entries(bases).map(([field,basis])=>({field,valueDecimal:'1.20',unit:'PERCENT',basis,issuerId:ctx.issuerId,statementScope:'STANDALONE',periodEnd:end,snapshotVersion:versionId,sourceRef:'fictional',sourceSha256:sha,sourcePublishedDate:pub,cellLocator:'row '+field,disclosureEvidenceRef:'claimed-notice',permissionEvidenceRef:'claimed-rights'}))};
}
const has=(r:ReturnType<typeof selectQuarterlyCandidate>,s:string)=>assert.ok(r.issues.includes(s),JSON.stringify(r));
test('selects latest supplied quarter for review, never admission or an execution plan',()=>{
 const q=version(),r=selectQuarterlyCandidate([version('old','2026-06-30','2026-07-20'),q],ctx);
 assert.equal(r.state,'WITHHELD');assert.deepEqual(r.candidate,{snapshotVersion:'v1',periodEnd:'2026-09-30'});
 has(r,'SOURCE_HISTORY_UNVERIFIED');has(r,'SELECTION_AMONG_CALLER_SUPPLIED_CLAIMS_ONLY');has(r,'QUARTERLY_PATH_DISABLED');
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.candidate)&&Object.isFrozen(r.issues));assert.ok(!('inputs' in r)&&!('score' in r)&&!('plan' in r));
 assert.equal(prepareQuarterlyBanking(q).code,'QUARTERLY_PATH_DISABLED');
});
test('future revision excluded, public competing versions withheld and no arbitrary same-day order',()=>{
 const original=version(),future=version('v2','2026-09-30','2026-12-14');
 assert.deepEqual(selectQuarterlyCandidate([original,future],ctx).candidate,{snapshotVersion:'v1',periodEnd:'2026-09-30'});
 const publicRevision=version('v2','2026-09-30','2026-10-18');
 const r=selectQuarterlyCandidate([original,publicRevision],ctx);assert.equal(r.candidate,null);has(r,'PUBLIC_VERSIONS_AMBIGUOUS');
 has(selectQuarterlyCandidate([original,version('v2')],ctx),'PUBLIC_VERSIONS_AMBIGUOUS');
});
test('incomplete newer quarter withheld rather than falling back to an earlier quarter',()=>{
 const q=version(),old=version('old','2026-06-30','2026-07-20');
 const r=selectQuarterlyCandidate([old,{...q,leaves:q.leaves.slice(1)}],ctx);
 assert.equal(r.candidate,null);has(r,'ROA:MISSING_FIELD');
});
test('unknown date, duplicate version, cross-scope or identity mismatch withhold',()=>{
 const q=version();has(selectQuarterlyCandidate([{...q,snapshotPublishedDate:''}],ctx),'VERSION_PUBLICATION_UNKNOWN_OR_INVALID');
 has(selectQuarterlyCandidate([q,q],ctx),'VERSION_ID_DUPLICATE');
 has(selectQuarterlyCandidate([{...q,statementScope:'CONSOLIDATED' as 'STANDALONE'}],ctx),'VERSION_SCOPE_OR_PERIOD_INVALID');
 has(selectQuarterlyCandidate([{...q,issuerId:'other'}],ctx),'VERSION_CONTEXT_MISMATCH');
 has(selectQuarterlyCandidate([{...q,snapshotPublishedDate:'2026-09-29'}],ctx),'VERSION_PUBLICATION_BEFORE_PERIOD');
});
test('same-day EOD and design freshness boundaries',()=>{
 const date='2026-10-17',context={...ctx,asOfEodDate:date};
 assert.ok(selectQuarterlyCandidate([version('v1','2026-09-30',date,date)],context).candidate);
 const d135='2027-02-12',d136='2027-02-13';
 assert.ok(selectQuarterlyCandidate([version('v1','2026-09-30','2026-10-17',d135)],{...ctx,asOfEodDate:d135}).candidate);
 has(selectQuarterlyCandidate([version('v1','2026-09-30','2026-10-17',d136)],{...ctx,asOfEodDate:d136}),'PERIOD_OUTSIDE_135_DAY_DESIGN_WINDOW');
 has(selectQuarterlyCandidate([version('v1','2026-09-30','2026-10-18',date)],context),'NO_PUBLIC_QUARTER_CANDIDATE');
});
test('empty, invalid context or unreadable caller data withhold',()=>{
 has(selectQuarterlyCandidate([],ctx),'NO_PUBLIC_QUARTER_CANDIDATE');
 has(selectQuarterlyCandidate([version()],{...ctx,asOfEodDate:'2026-02-30'}),'SELECTION_CONTEXT_INVALID');
 const hostile=new Proxy(version(),{get(){throw Error('unreadable')}});
 has(selectQuarterlyCandidate([hostile],ctx),'SELECTION_UNREADABLE');
});
