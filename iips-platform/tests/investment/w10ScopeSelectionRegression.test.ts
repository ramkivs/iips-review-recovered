import {test} from 'node:test';
import assert from 'node:assert/strict';
import {qualifyIssuerToEngines} from '../../src/investment/qualification';
import {selectSeries} from '../../src/investment/assessment/periods';
import type {NormalizedPeriod} from '../../src/investment/fundamentals/types';
import {AS_OF,BANK,BANK_PERIODS,BANK_METRICS,FY26,bankDataset,fieldOf,filed} from './w10Fixtures';

const standalone=BANK_PERIODS.map(p=>({...p,period:{...p.period,statementScope:'STANDALONE' as const},values:{...p.values,NET_PROFIT:filed(240,p.period.periodEnd)}}));
const metrics=BANK_METRICS.map(m=>({...m,statementScope:'STANDALONE' as const}));
const request=(periods= [...BANK_PERIODS,...standalone],pinned?:string)=>qualifyIssuerToEngines({content:bankDataset({periods,metrics}),issuerId:BANK,asOf:AS_OF,engineIds:['sector.banking'],policy:{requiredStatementScope:'STANDALONE',allowClosingBalanceRatioDerivations:true},...(pinned?{periodEnd:pinned}:{})});

test('W10 selects requested standalone scope with both scopes present and irrespective of ordering',()=>{
 for(const periods of [[...BANK_PERIODS,...standalone],[...standalone,...BANK_PERIODS]]){
  const r=request(periods);assert.equal(r.statementScope,'STANDALONE');assert.equal(r.periodEnd,FY26.periodEnd);
  const roa=fieldOf(r,'sector.banking','BM-001');assert.equal(roa.value,2);assert.equal(roa.evidence?.statementScope,'STANDALONE');
  assert.equal(selectSeries(periods,BANK).statementScope,'CONSOLIDATED');
 }
});
test('explicit annual period pin selects the requested scope and absent pin refuses',()=>{
 const r=request([...BANK_PERIODS,...standalone],FY26.periodEnd);assert.equal(r.statementScope,'STANDALONE');assert.equal(fieldOf(r,'sector.banking','BM-001').value,2);
 assert.throws(()=>request([...BANK_PERIODS,...standalone],'2024-03-31'),/No STANDALONE annual period/);
});
test('restated standalone annual, not same-date quarter or consolidated record, drives values',()=>{
 const original=standalone[0]!;
 const restatementRef={kind:'FILING' as const,ref:'fictional-restatement'};
 const restated={...original,basis:'RESTATED' as const,filingRef:restatementRef.ref,values:{...original.values,NET_PROFIT:filed(360,FY26.periodEnd,restatementRef),TOTAL_ASSETS:filed(12000,FY26.periodEnd,restatementRef),TOTAL_EQUITY:filed(1000,FY26.periodEnd,restatementRef)}};
 const quarter={...original,period:{...original.period,periodType:'QUARTER' as const,quarterForm:'DISCRETE' as const},values:{...original.values,NET_PROFIT:filed(9999,FY26.periodEnd)}};
 const r=request([quarter,BANK_PERIODS[0]!,original,restated,...standalone.slice(1)],FY26.periodEnd);
 const roa=fieldOf(r,'sector.banking','BM-001');assert.equal(roa.value,3);assert.equal(roa.evidence?.statementScope,'STANDALONE');assert.equal(roa.evidence?.basis,'DERIVED');assert.equal(roa.evidence?.filingRef,'fictional-restatement');
});
test('default consolidated scope remains unchanged and standalone-only does not satisfy it',()=>{
 const r=qualifyIssuerToEngines({content:bankDataset({periods:[...standalone,...BANK_PERIODS]}),issuerId:BANK,asOf:AS_OF,engineIds:['sector.banking'],policy:{allowClosingBalanceRatioDerivations:true}});
 assert.equal(r.statementScope,'CONSOLIDATED');assert.equal(fieldOf(r,'sector.banking','BM-001').value,1);
 const absent=qualifyIssuerToEngines({content:bankDataset({periods:standalone}),issuerId:BANK,asOf:AS_OF,engineIds:['sector.banking']});assert.equal(absent.periodEnd,null);assert.equal(absent.engines[0]!.state,'NOT_QUALIFIED');
});

/* Quarterly/TTM target support (operator ruling 2026-12-22): qualification targets the freshest
 * governed period at or before asOf across ANNUAL/TTM/QUARTER, with ANNUAL > TTM > QUARTER on a
 * tie, future quarters never eligible, and an explicit pin accepting a quarter period end. */
const consolidatedFY26 = BANK_PERIODS.find((p) => p.period.periodEnd === FY26.periodEnd)!;
function quarterEnding(periodStart: string, periodEnd: string, netProfit: number): NormalizedPeriod {
  return {
    ...consolidatedFY26,
    period: { ...consolidatedFY26.period, periodType: 'QUARTER' as const, quarterForm: 'DISCRETE' as const, periodStart, periodEnd },
    values: { ...consolidatedFY26.values, NET_PROFIT: filed(netProfit, periodEnd) },
  };
}
const consolidatedRequest = (periods: readonly NormalizedPeriod[], pinned?: string) =>
  qualifyIssuerToEngines({
    content: bankDataset({ periods: [...periods] }),
    issuerId: BANK,
    asOf: AS_OF,
    engineIds: ['sector.banking'],
    policy: { allowClosingBalanceRatioDerivations: true },
    ...(pinned ? { periodEnd: pinned } : {}),
  });

test('quarterly target support: the freshest quarter at or before asOf beats an older annual', () => {
  const q = quarterEnding('2026-07-01', '2026-09-30', 9999);
  const r = consolidatedRequest([...BANK_PERIODS, q]);
  assert.equal(r.periodEnd, '2026-09-30');
  // The ROA numerator comes from the quarter row (9,999), proving the quarter — not FY26 — drove values.
  const roa = fieldOf(r, 'sector.banking', 'BM-001');
  assert.equal(roa.outcome, 'RESOLVED');
  assert.ok(Math.abs((roa.value as number) - (9999 / 12_000) * 100) < 1e-9, String(roa.value));
});

test('quarterly target support: a quarter after asOf is never the target', () => {
  const q = quarterEnding('2026-10-01', '2026-12-31', 9999);
  const r = consolidatedRequest([...BANK_PERIODS, q]);
  assert.equal(r.periodEnd, FY26.periodEnd);
  assert.equal(fieldOf(r, 'sector.banking', 'BM-001').value, 1);
});

test('quarterly target support: a same-date quarter never displaces the annual record', () => {
  const q = quarterEnding('2026-01-01', FY26.periodEnd, 9999);
  const r = consolidatedRequest([...BANK_PERIODS, q]);
  assert.equal(r.periodEnd, FY26.periodEnd);
  assert.equal(fieldOf(r, 'sector.banking', 'BM-001').value, 1);
});

test('quarterly target support: an explicit pin accepts a quarter period end', () => {
  const q = quarterEnding('2026-07-01', '2026-09-30', 9999);
  const r = consolidatedRequest([...BANK_PERIODS, q], '2026-09-30');
  assert.equal(r.periodEnd, '2026-09-30');
});

test('quarterly target support: a four-quarter TTM window wins its own tie against the last quarter', () => {
  const quarters = [
    quarterEnding('2025-07-01', '2025-09-30', 100),
    quarterEnding('2025-10-01', '2025-12-31', 200),
    quarterEnding('2026-01-01', '2026-03-31', 300),
    quarterEnding('2026-04-01', '2026-06-30', 400),
  ];
  const r = consolidatedRequest([...BANK_PERIODS, ...quarters]);
  assert.equal(r.periodEnd, '2026-06-30');
  // TTM carries only summed flow lines — no balance-sheet assets — so ROA must not resolve from a
  // quarter's copy of them. If the plain quarter had won this tie, ROA would resolve at 400/12,000.
  const roa = fieldOf(r, 'sector.banking', 'BM-001');
  assert.notEqual(roa.outcome, 'RESOLVED');
});
