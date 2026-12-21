// Test-only path to real W11 using fictional ANNUAL fixtures; no live route, not HDFC.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {executePortfolioEngines,type PortfolioRevisionEvidence} from '../../iips-platform/src/investment/execution';
import {BANK,bankDataset,filed,FY26} from '../../iips-platform/tests/investment/w10Fixtures';
const base=bankDataset();
const standalone=base.periods.map(p=>({...p,period:{...p.period,statementScope:'STANDALONE' as const},values:p.period.periodEnd===FY26.periodEnd?{...p.values,NET_PROFIT:filed(180,FY26.periodEnd)}:p.values}));
const standaloneMetrics=base.operatingMetrics.map(m=>({...m,statementScope:'STANDALONE' as const}));
const mixed={...base,periods:[...base.periods,...standalone],operatingMetrics:[...base.operatingMetrics,...standaloneMetrics]};
const portfolio:PortfolioRevisionEvidence={portfolioId:'SYNTHETIC-SCOPE-TEST',revision:1,readSource:'TEST',observedAt:'2026-09-30',holdings:[{holdingIndex:0,securityId:'IN:ISIN:IN0000000037',isin:'IN0000000037',series:'EQ',issuerId:BANK,identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]};
const exec=(content= mixed, issuer=BANK)=>executePortfolioEngines({content,portfolio:{...portfolio,holdings:[{...portfolio.holdings[0],issuerId:issuer}]},asOf:'2026-09-30',policy:{requiredStatementScope:'STANDALONE',allowClosingBalanceRatioDerivations:true}});
const isolate=()=>({...mixed,periods:mixed.periods.filter(p=>p.issuerId!==BANK||p.period.statementScope==='STANDALONE'),operatingMetrics:mixed.operatingMetrics.filter(m=>m.issuerId!==BANK||m.statementScope==='STANDALONE')});
test('current W11 mixed scopes refuses rather than running standalone',()=>{
 const r=exec();assert.equal(r.executions.length,0);assert.ok(r.refusals.length>0);
});
test('fixture-only scope isolation reaches actual W11 with standalone values',()=>{
 const serialized=JSON.stringify(mixed),r=exec(isolate());assert.equal(r.refusals.length,0);assert.equal(r.executions.length,1);
 const e=r.executions[0];assert.equal(e.statementScope,'STANDALONE');assert.equal(e.inputs['BM-001'],1.5);assert.equal(e.inputs['BM-002'],18);
 assert.ok(e.inputLineage.every(x=>x.statementScope==='STANDALONE'));assert.equal(JSON.stringify(mixed),serialized);
});
test('missing standalone never falls back to consolidated',()=>{
 const r=exec({...mixed,periods:base.periods,operatingMetrics:base.operatingMetrics});assert.equal(r.executions.length,0);assert.ok(r.refusals.length>0);
});
test('missing standalone metric does not borrow a consolidated metric',()=>{
 const only=isolate();const r=exec({...only,operatingMetrics:only.operatingMetrics.filter(m=>m.metricId!=='BM_NIM')});assert.equal(r.executions.length,0);assert.ok(r.refusals[0]?.fieldRefusals.some(f=>f.field==='BM-003'));
});
