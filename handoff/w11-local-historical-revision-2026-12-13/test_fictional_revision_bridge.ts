import assert from 'node:assert/strict';
import {test} from 'node:test';
import {executePortfolioEngines,type PortfolioRevisionEvidence} from '../../iips-platform/src/investment/execution';
import {BANK,BANK_PERIODS,FY26,bankDataset,filed} from '../../iips-platform/tests/investment/w10Fixtures';
import {fictionalRevisionBridge} from './fictional_revision_bridge';
import type {PublicEvidence} from './fictional_leaf_guard';

const asOf='2026-09-30', original=BANK_PERIODS[0]!;
const portfolio:PortfolioRevisionEvidence={portfolioId:'FICTIONAL',revision:1,readSource:'TEST',observedAt:asOf,holdings:[{holdingIndex:0,securityId:'IN:ISIN:IN0000000037',isin:'IN0000000037',series:'EQ',issuerId:BANK,identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]};
const ref={kind:'FILING' as const,ref:'FUTURE-FICTIONAL',sha256:'c'.repeat(64)};
const revision={...original,basis:'RESTATED' as const,filedAt:'2026-10-01',restatementOf:original.filingRef,filingRef:ref.ref,values:{...original.values,NET_PROFIT:filed(240,FY26.periodEnd,ref)}};
const data=()=>bankDataset({periods:[...BANK_PERIODS,revision]});
const evidence=():PublicEvidence[]=>[...data().periods.map(p=>({sourceId:p.filingRef,publicDate:p.filedAt,rightsAsserted:true})),...data().operatingMetrics!.map(m=>({sourceId:m.sourceRef,publicDate:'2026-05-20',rightsAsserted:true}))];
const run=(day=asOf, d=data(), ev=evidence())=>fictionalRevisionBridge(d,portfolio,ev,day);
const expectIssue=(result:ReturnType<typeof run>, issue:string)=>{assert.equal(result.state,'WITHHELD');if(result.state==='WITHHELD')assert.ok(result.issues.includes(issue),result.issues.join(','));};

test('actual W11 leak reproduced; local selector keeps earlier revision for earlier EOD',()=>{
 const old=executePortfolioEngines({content:data(),portfolio,asOf,policy:{allowClosingBalanceRatioDerivations:true}});
 assert.equal(old.executions[0]!.inputs['BM-001'],2);assert.equal(old.executions[0]!.output.composite,69.7);
 for(const d of [data(),{...data(),periods:[...data().periods].reverse()}]){
  const result=run(asOf,d);assert.equal(result.state,'SYNTHETIC_W11_RESULT');
  if(result.state==='SYNTHETIC_W11_RESULT'){assert.equal(result.report.executions[0]!.inputs['BM-001'],1);assert.equal(result.report.executions[0]!.output.composite,65.1);}
 }
});
test('linked public restatement becomes eligible on its asserted EOD only',()=>{
 const result=run('2026-10-01');assert.equal(result.state,'SYNTHETIC_W11_RESULT');
 if(result.state==='SYNTHETIC_W11_RESULT'){assert.equal(result.report.executions[0]!.inputs['BM-001'],2);assert.equal(result.report.executions[0]!.output.composite,69.7);}
});
test('asserted public date is independent of filed date and missing evidence refuses',()=>{
 const delayed=evidence().map(e=>e.sourceId===ref.ref?{...e,publicDate:'2026-10-02'}:e);
 const result=run('2026-10-01',data(),delayed);assert.equal(result.state,'SYNTHETIC_W11_RESULT');
 if(result.state==='SYNTHETIC_W11_RESULT')assert.equal(result.report.executions[0]!.inputs['BM-001'],1);
 expectIssue(run(asOf,data(),evidence().filter(e=>e.sourceId!==ref.ref)),'EVIDENCE_MISSING');
 expectIssue(run(asOf,data(),[...evidence(),evidence()[0]!]),'EVIDENCE_AMBIGUOUS');
 expectIssue(run(asOf,data(),evidence().map(e=>e.sourceId===ref.ref?{...e,publicDate:'bad'}:e)),'DATE_INVALID');
});
test('forks, unlinked revisions and same-day revision order refuse',()=>{
 const sibling={...revision,filingRef:'OTHER-FICTIONAL'};
 const add={sourceId:sibling.filingRef,publicDate:'2026-10-01',rightsAsserted:true};
 expectIssue(run('2026-10-01',bankDataset({periods:[...BANK_PERIODS,revision,sibling]}),[...evidence(),add]),'REVISION_CHAIN_FORK');
 const orphan={...revision,restatementOf:'UNKNOWN'};
 expectIssue(run('2026-10-01',bankDataset({periods:[...BANK_PERIODS,orphan]})),'REVISION_CHAIN_INCOMPLETE');
 const sameDay={...revision,filedAt:original.filedAt};
 const ev=evidence().map(e=>e.sourceId===ref.ref?{...e,publicDate:original.filedAt}:e);
 expectIssue(run('2026-10-01',bankDataset({periods:[...BANK_PERIODS,sameDay]}),ev),'REVISION_ORDER_AMBIGUOUS');
});
test('future or missing leaf evidence and unsupported derived lineage withhold before W11',()=>{
 const contaminated={...original,values:{...original.values,NET_PROFIT:filed(240,FY26.periodEnd,ref)}};
 expectIssue(run(asOf,bankDataset({periods:[contaminated,...BANK_PERIODS.slice(1),revision]})),'LEAF_NOT_PUBLIC_OR_UNVERIFIED');
 const derived={...original,derived:{NET_PROFIT:filed(120,FY26.periodEnd)}};
 expectIssue(run(asOf,bankDataset({periods:[derived,...BANK_PERIODS.slice(1),revision]})),'DERIVED_LINEAGE_UNSUPPORTED');
 expectIssue(run('2026-09-30T10:00:00Z'),'INVALID_AS_OF');
});
test('future metric leaf and ambiguous metric version refuse; inputs remain unchanged',()=>{
 const d=data(), ev=evidence();
 const metric=d.operatingMetrics![0]!;
 const changed={...metric,observation:filed(4,FY26.periodEnd,ref)};
 const withFuture={...d,operatingMetrics:[changed,...d.operatingMetrics!.slice(1)]};
 const before=JSON.stringify({withFuture,ev,portfolio});
 expectIssue(run(asOf,withFuture,ev),'LEAF_NOT_PUBLIC_OR_UNVERIFIED');
 assert.equal(JSON.stringify({withFuture,ev,portfolio}),before);
 const competing={...metric,sourceRef:'OTHER-METRIC-FICTIONAL'};
 expectIssue(run(asOf,{...d,operatingMetrics:[...d.operatingMetrics!,competing]},[...ev,{sourceId:'OTHER-METRIC-FICTIONAL',publicDate:'2026-05-20',rightsAsserted:true}]),'AMBIGUOUS_PUBLIC_METRIC');
});
test('local guard refuses portfolio snapshots observed after EOD; direct W11 accepts the fictional future snapshot',()=>{
 const future={...portfolio,observedAt:'2026-10-01'};
 const direct=executePortfolioEngines({content:bankDataset(),portfolio:future,asOf,policy:{allowClosingBalanceRatioDerivations:true}});
 assert.equal(direct.executions.length,1);
 expectIssue(fictionalRevisionBridge(data(),future,evidence(),asOf),'PORTFOLIO_OBSERVED_AFTER_EOD');
 expectIssue(fictionalRevisionBridge(data(),{...portfolio,observedAt:'2026-09-30T10:00:00Z'},evidence(),asOf),'PORTFOLIO_DATE_ONLY_REQUIRED');
 expectIssue(fictionalRevisionBridge(data(),{...portfolio,observedAt:'2026-02-30'},evidence(),asOf),'PORTFOLIO_DATE_ONLY_REQUIRED');
 const same=fictionalRevisionBridge(data(),portfolio,evidence(),asOf);
 assert.equal(same.state,'SYNTHETIC_W11_RESULT');
 const prior=fictionalRevisionBridge(data(),{...portfolio,observedAt:'2026-09-29'},evidence(),asOf);
 assert.equal(prior.state,'SYNTHETIC_W11_RESULT');
});
test('malformed, future or timestamp metric observation dates are refused in the local EOD experiment',()=>{
 const base=bankDataset();const metric=base.operatingMetrics![0]!;
 const changed=(observedAt:string)=>({...base,operatingMetrics:[{...metric,observedAt},...base.operatingMetrics!.slice(1)]});
 const direct=executePortfolioEngines({content:changed('not-a-date'),portfolio,asOf,policy:{allowClosingBalanceRatioDerivations:true}});
 assert.equal(direct.executions.length,1);
 expectIssue(fictionalRevisionBridge(changed('not-a-date'),portfolio,evidence(),asOf),'METRIC_OBSERVATION_DATE_ONLY_REQUIRED');
 expectIssue(fictionalRevisionBridge(changed('2026-09-30T10:00:00Z'),portfolio,evidence(),asOf),'METRIC_OBSERVATION_DATE_ONLY_REQUIRED');
 expectIssue(fictionalRevisionBridge(changed('2026-10-01'),portfolio,evidence(),asOf),'METRIC_OBSERVED_AFTER_EOD');
 const same=fictionalRevisionBridge(changed('2026-09-30'),portfolio,evidence(),asOf);
 assert.equal(same.state,'SYNTHETIC_W11_RESULT');
});
test('strict calendar dates and missing or non-public source evidence fail closed',()=>{
 expectIssue(run('2026-02-30'),'INVALID_AS_OF');
 const ev=evidence().map(e=>e.sourceId===ref.ref?{...e,rightsAsserted:false}:e);
 expectIssue(run(asOf,data(),ev),'RIGHTS_UNASSERTED');
 const missingLeaf={...original,values:{...original.values,NET_PROFIT:filed(240,FY26.periodEnd,{kind:'FILING',ref:'UNKNOWN-LEAF'})}};
 expectIssue(run(asOf,bankDataset({periods:[missingLeaf,...BANK_PERIODS.slice(1),revision]})),'LEAF_EVIDENCE_MISSING');
});
