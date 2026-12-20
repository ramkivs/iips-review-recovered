// Synthetic annual W11 control. NOT HDFC, not the proposed quarterly model or policy approval.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { executePortfolioEngines, type PortfolioRevisionEvidence } from '../../iips-platform/src/investment/execution';
import { BANK, BANK_METRICS, bankDataset } from '../../iips-platform/tests/investment/w10Fixtures';

const portfolio: PortfolioRevisionEvidence = {
  portfolioId:'fictional-pilot-control', revision:1, readSource:'SYNTHETIC_TEST',
  observedAt:'2026-09-30T10:00:00Z', ownerBindingRef:'synthetic-only',
  holdings:[{holdingIndex:0,securityId:'IN:ISIN:IN0000000037',isin:'IN0000000037',series:'EQ',
    issuerId:BANK,identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}],
};
const run = (content = bankDataset(), allow = true) => executePortfolioEngines({
  content, portfolio, asOf:'2026-09-30', ...(allow ? {policy:{allowClosingBalanceRatioDerivations:true}} : {}),
});

test('fictional W11 annual inputs reconcile to independently calculated frozen bands', () => {
  const report = run();
  assert.equal(report.executions.length,1);
  assert.equal(report.refusals.length,0);
  const execution = report.executions[0]!;
  assert.deepEqual(execution.inputs, {'BM-001':1,'BM-002':12,'BM-003':3.2,'BM-004':40,'BM-005':2.5,'BM-006':0.8,'BM-014':12,'BM-015':16});
  assert.equal(execution.periodEnd,'2026-03-31');
  assert.equal(execution.statementScope,'CONSOLIDATED');
  // This issuer-only fixture declares no security rows: W11 relies on caller identity;
  // a null listing is not corroboration of an actual holding or governed roster.
  assert.equal(execution.listingId,null);
  assert.equal(execution.inputLineage.length,8);
  assert.ok(execution.inputLineage.every(line => line.periodEnd === '2026-03-31' && line.statementScope === 'CONSOLIDATED'));
  // Manual lookup of frozen ladders: ROA/ROE/NIM 55/60/70; GNPA/NNPA 65/75;
  // CASA 75; CET1/CAR 70/85. Three untouched neutral pillars are 50.
  const manual = (70*0.25) + (61*0.20) + (75*0.15) + (77.5*0.15) + (50*0.10) + (50*0.10) + (50*0.05);
  assert.ok(Math.abs(manual-65.075)<1e-10);
  assert.equal(execution.output.composite,65.1);
  assert.equal(execution.output.composite,Math.round(manual*10)/10);
  assert.ok(execution.omittedInputs.some(line => line.field==='governanceFlag' && line.codes.includes('FIELD_DECISION_FLAG_UNSUPPORTED')));
});

test('default policy and missing NIM refuse without scoring', () => {
  const noOptIn=run(bankDataset(),false);
  assert.equal(noOptIn.executions.length,0);
  assert.equal(noOptIn.refusals[0]?.code,'QUALIFICATION_NOT_QUALIFIED');
  const missing=run(bankDataset({metrics:BANK_METRICS.filter(x=>x.metricId!=='BM_NIM')}));
  assert.equal(missing.executions.length,0);
  assert.ok(missing.refusals[0]?.fieldRefusals.some(x=>x.field==='BM-003'));
});

test('a contradictory dataset security binding refuses', () => {
  const content={...bankDataset(),securities:[{securityId:'IN:ISIN:IN0000000037',issuerId:'IN:EQISIN:IN0000000011',instrumentType:'EQUITY' as const,status:'ASSESSABLE' as const,statusReason:null}]};
  const report=run(content);
  assert.equal(report.executions.length,0);
  assert.equal(report.refusals[0]?.code,'SECURITY_ISSUER_MISMATCH');
});

test('identity refusal prevents score', () => {
  const unresolved={...portfolio,holdings:[{...portfolio.holdings[0]!,identityState:'UNMATCHED',issuerId:null,assessable:false}]};
  const report=executePortfolioEngines({content:bankDataset(),portfolio:unresolved,asOf:'2026-09-30',policy:{allowClosingBalanceRatioDerivations:true}});
  assert.equal(report.executions.length,0);
  assert.ok(report.refusals.length>0);
});
