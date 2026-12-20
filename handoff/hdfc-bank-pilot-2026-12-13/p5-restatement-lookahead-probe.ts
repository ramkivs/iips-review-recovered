// Synthetic diagnostic of current W10/W11, not a production workaround or real issuer evidence.
import { executePortfolioEngines, type PortfolioRevisionEvidence } from '../../iips-platform/src/investment/execution';
import { BANK, BANK_PERIODS, FY26, bankDataset, filed } from '../../iips-platform/tests/investment/w10Fixtures';
const original = BANK_PERIODS[0]!;
const futureRef={kind:'FILING' as const,ref:'FUTURE-REVISION-FICTIONAL',sha256:'c'.repeat(64)};
const futureRevision={...original,basis:'RESTATED' as const,filedAt:'2026-10-01',restatementOf:original.filingRef,filingRef:futureRef.ref,values:{...original.values,NET_PROFIT:filed(240,FY26.periodEnd,futureRef)}};
const portfolio:PortfolioRevisionEvidence={portfolioId:'SYNTHETIC',revision:1,readSource:'SYNTHETIC',observedAt:'2026-09-30T10:00:00Z',holdings:[{holdingIndex:0,securityId:'IN:ISIN:IN0000000037',isin:'IN0000000037',series:'EQ',issuerId:BANK,identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]};
const execute=(withRevision:boolean)=>executePortfolioEngines({content:bankDataset({periods:withRevision?[...BANK_PERIODS,futureRevision]:BANK_PERIODS}),portfolio,asOf:'2026-09-30',policy:{allowClosingBalanceRatioDerivations:true}});
const originalResult=execute(false), revisedResult=execute(true);
const summarise=(r:ReturnType<typeof executePortfolioEngines>)=>({executions:r.executions.map(e=>({periodEnd:e.periodEnd,roa:e.inputs['BM-001'],roe:e.inputs['BM-002'],profitLineage:e.inputLineage.filter(x=>x.field==='BM-001'||x.field==='BM-002'),composite:e.output.composite})),refusals:r.refusals});
const a=summarise(originalResult), b=summarise(revisedResult);
// Narrow fixture-only control: ISO dates supplied by this test; not a timestamp-aware production filter.
const eligibleFixturePeriods=[...BANK_PERIODS,futureRevision].filter(p=>p.filedAt<='2026-09-30');
const controlled=summarise(executePortfolioEngines({content:bankDataset({periods:eligibleFixturePeriods}),portfolio,asOf:'2026-09-30',policy:{allowClosingBalanceRatioDerivations:true}}));
if(a.executions[0]?.roa!==1 || b.executions[0]?.roa!==2 || controlled.executions[0]?.roa!==1) throw new Error('Unexpected W10 restatement selection; review behavior');
console.log(JSON.stringify({classification:'SYNTHETIC_ONLY_NOT_HDFC_NOT_APPROVED_POLICY',asOf:'2026-09-30',originalFiledAt:original.filedAt,revisionFiledAt:futureRevision.filedAt,originalOnly:a,withFutureRestatement:b,fixtureOnlyPreFiltered:controlled,conclusion:'Synthetic future restatement changes current W11 inputs; current path is not point-in-time safe for this case. The fixture-only filter is not a complete or approved fix.'},null,2));
