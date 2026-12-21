// Synthetic bank fixture only: demonstrate annual freshness gate at a fixed date, never HDFC data.
import { qualifyIssuerToEngines } from '../../iips-platform/src/investment/qualification';
import { BANK, bankDataset } from '../../iips-platform/tests/investment/w10Fixtures';
const original=bankDataset();
const template=original.periods[0]!;
// A deliberately empty, fictional quarterly row only tests period selection, not quarter data completeness.
const quarter={...template,period:{...template.period,periodType:'QUARTER' as const,periodStart:'2026-07-01',periodEnd:'2026-09-30'},filedAt:'2026-10-17',values:{},derived:{}};
const q = qualifyIssuerToEngines({content:{...original,periods:[...original.periods,quarter]},issuerId:BANK,asOf:'2026-12-13',engineIds:['sector.banking'],policy:{allowClosingBalanceRatioDerivations:true}});
const bank=q.engines.find(e=>e.engineId==='sector.banking'); if(!bank) throw Error('No Banking qualification');
const fields=bank.fields.map(f=>({field:f.field,outcome:f.outcome,codes:f.codes}));
if(bank.state!=='NOT_QUALIFIED' || !fields.some(f=>f.codes.includes('FIELD_STALE'))) throw Error('Expected freshness refusal not observed');
console.log(JSON.stringify({classification:'SYNTHETIC_BANK_NOT_HDFC_OR_PRODUCTION',asOf:'2026-12-13',annualPeriodEnd:'2026-03-31',syntheticQuarterEnd:'2026-09-30',quarterContents:'empty; selection test only',policy:'test-only closing-balance opt-in, default freshness',state:bank.state,fields},null,2));
