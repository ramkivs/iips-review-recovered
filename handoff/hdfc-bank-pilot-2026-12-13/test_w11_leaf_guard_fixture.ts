import assert from 'node:assert/strict';
import {test} from 'node:test';
import {type PortfolioRevisionEvidence} from '../../iips-platform/src/investment/execution';
import {BANK,BANK_PERIODS,FY26,bankDataset,filed} from '../../iips-platform/tests/investment/w10Fixtures';
import {bridge,PublicEvidence} from './w11_eod_prefilter_fixture';
import {bridgeWithLeafChecks} from './w11_leaf_guard_fixture';
const asOf='2026-09-30', ref={kind:'FILING' as const,ref:'FUTURE-LEAF-FICTIONAL',sha256:'c'.repeat(64)};
const portfolio:PortfolioRevisionEvidence={portfolioId:'FICTIONAL',revision:1,readSource:'TEST',observedAt:asOf,holdings:[{holdingIndex:0,securityId:'IN:ISIN:IN0000000037',isin:'IN0000000037',series:'EQ',issuerId:BANK,identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]};
const evidence=():PublicEvidence[]=>{const d=bankDataset();return [...d.periods.map(p=>({sourceId:p.filingRef,publicDate:p.filedAt,rightsAsserted:true})),...d.operatingMetrics!.map(m=>({sourceId:m.sourceRef,publicDate:'2026-05-20',rightsAsserted:true})),{sourceId:ref.ref,publicDate:'2026-10-01',rightsAsserted:true}];};
const contaminated=()=>{const o=BANK_PERIODS[0];return bankDataset({periods:[{...o,values:{...o.values,NET_PROFIT:filed(240,FY26.periodEnd,ref)}},...BANK_PERIODS.slice(1)]});};
test('parent-only guard misses a future-dated leaf within an old filing record',()=>{
 const r=bridge(contaminated(),portfolio,evidence(),asOf);assert.equal(r.state,'SYNTHETIC_W11_RESULT');
 if(r.state==='SYNTHETIC_W11_RESULT'){assert.equal(r.report.executions[0].inputs['BM-001'],2);assert.equal(r.report.executions[0].output.composite,69.7);}
});
test('narrow leaf guard refuses the same future leaf before W11',()=>{
 const r=bridgeWithLeafChecks(contaminated(),portfolio,evidence(),asOf);assert.equal(r.state,'WITHHELD');if(r.state==='WITHHELD')assert.ok(r.issues.includes('LEAF_NOT_PUBLIC_OR_UNVERIFIED'));
});
test('original fixture still executes after leaf checks',()=>{
 const r=bridgeWithLeafChecks(bankDataset(),portfolio,evidence(),asOf);assert.equal(r.state,'SYNTHETIC_W11_RESULT');if(r.state==='SYNTHETIC_W11_RESULT')assert.equal(r.report.executions[0].output.composite,65.1);
});
test('unresolved derived inputs refuse rather than assuming safe dependencies',()=>{
 const p=BANK_PERIODS[0];const data=bankDataset({periods:[{...p,derived:{NET_PROFIT:filed(120,FY26.periodEnd)}},...BANK_PERIODS.slice(1)]});
 const r=bridgeWithLeafChecks(data,portfolio,evidence(),asOf);assert.equal(r.state,'WITHHELD');if(r.state==='WITHHELD')assert.ok(r.issues.includes('DERIVED_LINEAGE_UNSUPPORTED'));
});
test('future source hidden inside metric observation refuses',()=>{
 const d=bankDataset();const m=d.operatingMetrics![0];const changed={...m,observation:filed(4,FY26.periodEnd,ref)};
 const r=bridgeWithLeafChecks({...d,operatingMetrics:[changed,...d.operatingMetrics!.slice(1)]},portfolio,evidence(),asOf);
 assert.equal(r.state,'WITHHELD');if(r.state==='WITHHELD')assert.ok(r.issues.includes('LEAF_NOT_PUBLIC_OR_UNVERIFIED'));
});
