import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {loadIdentitySourcesFromDir} from '../../src/investment/identity/sources';
import {observeBankingV3IdentityReadiness,BANKING_V3_Q2_IDENTITIES} from '../../src/investment/ingestion/bankingV3IdentityReadiness';
import {issuer} from './w10Fixtures';
import type {DatasetContent} from '../../src/investment/fundamentals/types';

const review=join(__dirname,'../../../handoff/banking-v3-blueprint/q2-identity-review-only');
function setup() {
  const loaded=loadIdentitySourcesFromDir(review);assert.equal(loaded.available,true);
  if (!loaded.available) throw new Error('fixture invalid');
  const content:DatasetContent={issuers:BANKING_V3_Q2_IDENTITIES.map(b=>issuer({issuerId:b.issuerId,sector:'Banking'})),
    securities:BANKING_V3_Q2_IDENTITIES.map(b=>({issuerId:b.issuerId,securityId:b.securityId,instrumentType:'EQUITY',status:'STAGED_NOT_ADMITTED',statusReason:null})),
    listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
  return {content,identity:loaded.sources};
}

test('excluded review-only source is never reported as admission or action coverage',()=>{
  const {content,identity}=setup();const original=JSON.stringify({content,identity});
  const early=observeBankingV3IdentityReadiness(content,identity,'2026-12-13');
  assert.equal(early.state,'OBSERVATIONS_NOT_AUTHORIZATION');assert.equal(early.banks.length,4);
  for(const bank of early.banks) {
    assert.deepEqual(bank.datasetSecurityStatuses,['STAGED_NOT_ADMITTED']);assert.deepEqual(bank.rosterIssuerStatuses,['EXCLUDED']);
    assert.deepEqual(bank.rosterSecurityStatuses,['OUT_OF_SCOPE']);assert.equal(bank.activeListingCount,0);assert.equal(bank.declaredCoverageCount,0);
  }
  // The listing date is merely a staging anchor, not established historical coverage.
  const later=observeBankingV3IdentityReadiness(content,identity,'2026-12-24');
  assert.ok(later.banks.every(b=>b.activeListingCount===1 && b.declaredCoverageCount===0));
  assert.match(later.caveat,/not independent proof/);assert.equal(JSON.stringify({content,identity}),original);
});

test('coverage declarations and late checks are counted but never treated as authorization',()=>{
  const {content,identity}=setup();const bank=BANKING_V3_Q2_IDENTITIES[0];
  const testIdentity={...identity,corporateActionTable:{...identity.corporateActionTable,coverage:[
    {issuerId:bank.issuerId,securityId:bank.securityId,coveredFrom:'2026-01-01',coveredThrough:'2026-12-31',checkedAt:'2026-12-20T00:00:00Z',sourceRef:'SYNTHETIC_ONLY',status:'COMPLETE' as const},
  ]}};
  const out=observeBankingV3IdentityReadiness(content,testIdentity,'2026-12-13');
  assert.equal(out.banks[0]!.declaredCoverageCount,1);assert.equal(out.banks[0]!.declaredCoverageCheckedUtcDateAfterAsOf,1);
  assert.equal(out.banks[1]!.declaredCoverageCount,0);assert.equal(out.state,'OBSERVATIONS_NOT_AUTHORIZATION');
  assert.throws(()=>observeBankingV3IdentityReadiness(content,testIdentity,'2026-02-30'),/real YYYY-MM-DD/);
});

test('alternate-key matches are surfaced without choosing either identity',()=>{
  const {content,identity}=setup();const bank=BANKING_V3_Q2_IDENTITIES[0];
  const wrong='IN:EQISIN:INE040A01034';
  const testIdentity={...identity,roster:{...identity.roster,
    issuers:[...identity.roster.issuers,{...identity.roster.issuers[0]!,issuerId:wrong}],
    securities:[...identity.roster.securities,{...identity.roster.securities[0]!,issuerId:wrong}],
  }};
  const out=observeBankingV3IdentityReadiness(content,testIdentity,'2026-12-13');
  assert.equal(out.banks[0]!.sameIsinOtherIssuerCount,1);assert.equal(out.banks[0]!.sameSecurityOtherIssuerCount,1);
  assert.deepEqual(out.banks[0]!.rosterIssuerStatuses,['EXCLUDED']);assert.equal(out.state,'OBSERVATIONS_NOT_AUTHORIZATION');
  assert.equal(bank.issuerId,'IN:CIN:L65920MH1994PLC080618');
});
