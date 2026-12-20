// Test-only experiment: a pre-filter demonstrates scope selection, NOT an adapter for use.
// W10 remains annual-only; this does not establish as-of filing availability or source rights.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { qualifyIssuerToEngines, IssuerQualificationError } from '../../iips-platform/src/investment/qualification';
import { BANK, bankDataset } from '../../iips-platform/tests/investment/w10Fixtures';
const base = bankDataset();
const standalone = base.periods.map(p => ({...p, period:{...p.period, statementScope:'STANDALONE' as const}}));
const metrics = base.operatingMetrics.map(m => ({...m, statementScope:'STANDALONE' as const}));
const mixed = {...base, periods:[...base.periods,...standalone], operatingMetrics:[...base.operatingMetrics,...metrics]};
const request = {issuerId:BANK, asOf:'2026-09-30', engineIds:['sector.banking'], policy:{requiredStatementScope:'STANDALONE' as const,allowClosingBalanceRatioDerivations:true}};
const isolateForExperiment = () => ({...mixed, periods:mixed.periods.filter(p=>p.issuerId!==BANK || p.period.statementScope==='STANDALONE'), operatingMetrics:mixed.operatingMetrics.filter(m=>m.issuerId!==BANK || m.statementScope==='STANDALONE')});

test('current W10 refuses mixed scopes despite requesting standalone', () => {
  const r=qualifyIssuerToEngines({...request,content:mixed});
  assert.equal(r.engines[0]?.state,'NOT_QUALIFIED');
  assert.ok(r.engines[0]?.codes.includes('ENGINE_NO_CONSOLIDATED_PERIOD'));
});
test('experimental scope-isolated copy finds standalone annual, including pinned end', () => {
  const before=JSON.stringify(mixed);
  const content=isolateForExperiment();
  for(const periodEnd of [undefined,'2026-03-31']) {
    const r=qualifyIssuerToEngines({...request,content,...(periodEnd ? {periodEnd} : {})});
    assert.equal(r.statementScope,'STANDALONE');
    assert.equal(r.periodEnd,'2026-03-31');
    assert.equal(r.engines[0]?.state,'QUALIFIED');
  }
  assert.equal(JSON.stringify(mixed),before);
});
test('missing standalone is not replaced with consolidated, including pinned requests', () => {
  const content=base; // Consolidated remains available; no standalone period is supplied.
  assert.equal(qualifyIssuerToEngines({...request,content}).engines[0]?.state,'NOT_QUALIFIED');
  assert.throws(()=>qualifyIssuerToEngines({...request,content,periodEnd:'2026-03-31'}),IssuerQualificationError);
});
