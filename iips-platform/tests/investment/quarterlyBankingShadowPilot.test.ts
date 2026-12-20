import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bridgeHdfcQ2Shadow,qualifyHdfcQ2Shadow,prepareQuarterlyBanking,SHADOW_PILOT_POLICY} from '../../src/investment/quarterly-banking';
import {canonicalJson,qualifyIssuerToEngines} from '../../src/investment/qualification';
import type {PortfolioRevisionEvidence} from '../../src/investment/execution/types';
import {AS_OF,BANK,bankDataset} from './w10Fixtures';
const fields=[
 ['BM-001','1.20','REPORTED_ROA_AVERAGING_AND_ANNUALISATION_UNVERIFIED'],['BM-002','12.00','REPORTED_ROE_AVERAGING_AND_ANNUALISATION_UNVERIFIED'],
 ['BM-003','3.10','REPORTED_NIM_INTEREST_EARNING_ASSETS_CONVENTION_UNVERIFIED'],['BM-004','35.00','REPORTED_CASA_PERIOD_END'],
 ['BM-005','1.20','REPORTED_GNPA_GROSS_ADVANCES'],['BM-006','0.40','REPORTED_NNPA_NET_ADVANCES'],
 ['BM-014','14.0','REPORTED_CET1_TO_RWA'],['BM-015','16.0','REPORTED_CAR_TO_RWA'],
];
// Deliberately fictional numbers, document hashes, portfolio and source claims.
const input=()=>({asOfEodDate:'2026-12-13',issuerIsin:'INE040A01034',periodType:'QUARTER',statementScope:'STANDALONE',periodStart:'2026-07-01',periodEnd:'2026-09-30',revisionCheckRef:'asserted-test-receipt',ratios:fields.map(([field,valueDecimal,basis])=>({field,valueDecimal,basis,unit:'PERCENT',derivation:'REPORTED_ONLY',sourceRef:'FICTIONAL-DOC',sourceSha256:'a'.repeat(64),locator:'fictional-'+field,publicationDate:'2026-10-17'}))});
const portfolio=():PortfolioRevisionEvidence=>({portfolioId:'fictional',revision:2,readSource:'fictional',observedAt:'2026-12-13',ownerBindingRef:'asserted-owner',holdings:[{holdingIndex:0,securityId:'fictional-security',isin:'INE040A01034',series:'EQ',issuerId:'fictional-issuer',identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]});
const fail=(r:ReturnType<typeof qualifyHdfcQ2Shadow>|ReturnType<typeof bridgeHdfcQ2Shadow>,issue:string)=>{assert.equal(r.state,'WITHHELD');if(r.state==='WITHHELD')assert.ok(r.issues.includes(issue),r.issues.join(','));};
test('reported ratios enter a frozen shadow record only; no conversion, score, plan or execution',()=>{
 const f=input(),r=bridgeHdfcQ2Shadow(f,portfolio(),0);assert.equal(r.state,'SHADOW_QUARANTINED');if(r.state!=='SHADOW_QUARANTINED')return;
 assert.equal(r.record.reportedRatios.find(x=>x.field==='BM-001')?.valueDecimal,'1.20');
 assert.equal(r.record.policy.allow_silent_annualisation,false);assert.equal(r.record.policy.frozen_banking_thresholds,'UNVALIDATED_FOR_INTERIM');
 assert.equal(r.record.policy.rights,'MANUAL_VERIFICATION_ONLY');assert.equal(r.record.policy.independent_review,'PENDING');assert.equal(r.record.policy.live_scoring,'BLOCKED');
 assert.ok(!('score' in r.record)&&!('plan' in r.record)&&!('inputs' in r.record));
 assert.ok(Object.isFrozen(r.record)&&Object.isFrozen(r.record.reportedRatios));const before=canonicalJson(r.record);
 f.ratios[0]!.valueDecimal='8';assert.equal(canonicalJson(r.record),before);assert.equal(prepareQuarterlyBanking(f).code,'QUARTERLY_PATH_DISABLED');
});
test('qualification is deterministic, binds all source claims and bridge binds holding and revision',()=>{
 const f=input(),p=portfolio(),a=bridgeHdfcQ2Shadow(f,p,0),b=bridgeHdfcQ2Shadow({...f,ratios:[...f.ratios].reverse()},p,0);
 assert.equal(a.state,'SHADOW_QUARANTINED');assert.equal(b.state,'SHADOW_QUARANTINED');if(a.state!=='SHADOW_QUARANTINED'||b.state!=='SHADOW_QUARANTINED')return;
 assert.equal(a.record.digest,b.record.digest);
 const changed=input();changed.ratios[0]!.valueDecimal='1.21';const c=bridgeHdfcQ2Shadow(changed,p,0);assert.equal(c.state,'SHADOW_QUARANTINED');if(c.state==='SHADOW_QUARANTINED')assert.notEqual(c.record.digest,a.record.digest);
 const d=bridgeHdfcQ2Shadow(f,{...p,revision:3},0);assert.equal(d.state,'SHADOW_QUARANTINED');if(d.state==='SHADOW_QUARANTINED')assert.notEqual(d.record.digest,a.record.digest);
});
test('fixed 13 December EOD excludes next-day publications and later portfolio reads',()=>{
 const f=input();f.ratios[0]!.publicationDate='2026-12-14';fail(qualifyHdfcQ2Shadow(f),'BM-001:PUBLICATION_OUTSIDE_EOD');
 const same=input();same.ratios.forEach(x=>x.publicationDate='2026-12-13');assert.equal(qualifyHdfcQ2Shadow(same).state,'SHADOW_QUARANTINED');
 fail(qualifyHdfcQ2Shadow({...input(),asOfEodDate:'2026-12-14'}),'PILOT_SCOPE_OR_EOD_MISMATCH');
 fail(bridgeHdfcQ2Shadow(input(),{...portfolio(),observedAt:'2026-12-14'},0),'PORTFOLIO_CLAIM_INVALID');
 fail(bridgeHdfcQ2Shadow(input(),{...portfolio(),observedAt:'2026-12-13T00:00:00Z'},0),'PORTFOLIO_CLAIM_INVALID');
});
test('scope, wrong basis, imputed/annualised values, bad dates, duplicates and contradictory data are refused',()=>{
 const f=input();f.ratios[0]!.derivation='DERIVED_4X';fail(qualifyHdfcQ2Shadow(f),'BM-001:REPORTED_BASIS_REQUIRED');
 const g=input();g.ratios[2]!.basis='REPORTED_NIM_TOTAL_ASSETS';fail(qualifyHdfcQ2Shadow(g),'BM-003:REPORTED_BASIS_REQUIRED');
 const h=input();h.ratios[0]!.publicationDate='2026-02-30';fail(qualifyHdfcQ2Shadow(h),'BM-001:PUBLICATION_OUTSIDE_EOD');
 const k=input();k.ratios[1]!.field='BM-001';fail(qualifyHdfcQ2Shadow(k),'FIELD_UNKNOWN_OR_DUPLICATE');
 const j=input();j.ratios[5]!.valueDecimal='1.30';fail(qualifyHdfcQ2Shadow(j),'ORDER_REQUIRES_REVIEW');
 fail(qualifyHdfcQ2Shadow({...input(),statementScope:'CONSOLIDATED'}),'PILOT_SCOPE_OR_EOD_MISMATCH');
 const l=input();l.ratios[1]!.sourceSha256='b'.repeat(64);fail(qualifyHdfcQ2Shadow(l),'BM-002:SOURCE_CLAIM_CONFLICT');
});
test('holding mismatches, duplicate index and missing owner assertion withhold',()=>{
 const p=portfolio();fail(bridgeHdfcQ2Shadow(input(),{...p,holdings:[{...p.holdings[0]!,isin:'INE000000000'}]},0),'HOLDING_IDENTITY_INVALID');
 fail(bridgeHdfcQ2Shadow(input(),{...p,holdings:[p.holdings[0]!,p.holdings[0]!]},0),'HOLDING_AMBIGUOUS');
 fail(bridgeHdfcQ2Shadow(input(),{...p,ownerBindingRef:null},0),'PORTFOLIO_CLAIM_INVALID');
});
test('running isolated quarterly shadow leaves annual W10 output unchanged',()=>{
 const request={content:bankDataset(),issuerId:BANK,asOf:AS_OF,engineIds:['sector.banking']};
 const before=canonicalJson(qualifyIssuerToEngines(request));bridgeHdfcQ2Shadow(input(),portfolio(),0);
 assert.equal(canonicalJson(qualifyIssuerToEngines(request)),before);assert.equal(SHADOW_PILOT_POLICY.live_scoring,'BLOCKED');
});
