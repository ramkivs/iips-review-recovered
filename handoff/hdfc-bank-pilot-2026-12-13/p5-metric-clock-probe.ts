// Synthetic timing probe of current W11. No data admission, scoring authorization or real holdings.
import { executePortfolioEngines, type PortfolioRevisionEvidence } from '../../iips-platform/src/investment/execution';
import { BANK, BANK_METRICS, bankDataset } from '../../iips-platform/tests/investment/w10Fixtures';
import { parseOperatingMetricsCsv } from '../../iips-platform/src/investment/ingestion/builder';
const portfolio:PortfolioRevisionEvidence={portfolioId:'fictional-clock',revision:1,readSource:'TEST',observedAt:'2026-09-30T09:00:00Z',holdings:[{holdingIndex:0,securityId:'IN:ISIN:IN0000000037',isin:'IN0000000037',series:'EQ',issuerId:BANK,identityState:'RESOLVED',resolutionBasis:'ISIN',assessable:true,reason:null}]};
function inspect(observedAt:string) {
  const metrics=BANK_METRICS.map(m=>m.metricId==='BM_NIM'?{...m,observedAt}:m);
  const r=executePortfolioEngines({content:bankDataset({metrics}),portfolio,asOf:'2026-09-30T10:00:00Z',policy:{allowClosingBalanceRatioDerivations:true}});
  return {observedAt,executed:r.executions.length,refusals:r.refusals.map(x=>({code:x.code,fields:x.fieldRefusals.map(f=>({field:f.field,codes:f.codes}))}))};
}
const cases=[inspect('2026-09-30T09:00:00Z'),inspect('2026-09-30T15:00:00Z'),inspect('2026-10-01T00:00:00Z'),inspect('not-a-date')];
const parsed=parseOperatingMetricsCsv({name:'fictional.csv',text:['issuer_id,metric_id,value,unit,period_end,statement_scope,source_class,source_ref,observed_at',`${BANK},BM_NIM,3.2,PERCENT,2026-03-31,CONSOLIDATED,OPERATOR_ENTERED,fictional-source,not-a-date`].join('\n')});
const metrics=BANK_METRICS.map(m=>m.metricId==='BM_NIM'?parsed.records[0]!:m);
const parsedRun=executePortfolioEngines({content:bankDataset({metrics}),portfolio,asOf:'2026-09-30T10:00:00Z',policy:{allowClosingBalanceRatioDerivations:true}});
if(cases[0]?.executed!==1 || cases[1]?.executed!==1 || cases[2]?.executed!==0 || cases[3]?.executed!==1 || parsed.records.length!==1 || parsed.issues.length!==0 || parsedRun.executions.length!==1) throw new Error('Current behavior changed: review clock probe');
console.log(JSON.stringify({classification:'SYNTHETIC_ONLY_NOT_HDFC',asOf:'2026-09-30T10:00:00Z',cases,parsedCsv:{records:parsed.records.length,issues:parsed.issues,observedAt:parsed.records[0]?.observedAt,validation:parsed.records[0]?.validation,executed:parsedRun.executions.length},note:'Current behavior only; observedAt is not independently proven public availability. Same-day later and malformed observedAt are accepted in this synthetic fixture, including a malformed value parsed from synthetic CSV.'},null,2));
