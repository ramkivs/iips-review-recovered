// Synthetic contract probe only: test current W10 standalone selection behavior.
import { qualifyIssuerToEngines } from '../../iips-platform/src/investment/qualification';
import { BANK, bankDataset } from '../../iips-platform/tests/investment/w10Fixtures';
const base=bankDataset();
const standalonePeriods=base.periods.map(p=>({...p,period:{...p.period,statementScope:'STANDALONE' as const}}));
const standaloneMetrics=base.operatingMetrics.map(m=>({...m,statementScope:'STANDALONE' as const}));
const standaloneOnly={...base,periods:standalonePeriods,operatingMetrics:standaloneMetrics};
const both={...base,periods:[...base.periods,...standalonePeriods],operatingMetrics:[...base.operatingMetrics,...standaloneMetrics]};
const evaluate=(content: typeof standaloneOnly)=>qualifyIssuerToEngines({content,issuerId:BANK,asOf:'2026-09-30',engineIds:['sector.banking'],policy:{requiredStatementScope:'STANDALONE',allowClosingBalanceRatioDerivations:true}});
const capture=(label:string,content:typeof standaloneOnly)=>{try{const r=evaluate(content);return {label,outcome:'REPORT',periodEnd:r.periodEnd,statementScope:r.statementScope,state:r.engines[0]?.state,codes:r.engines[0]?.codes};}catch(e){return {label,outcome:'THREW',error:e instanceof Error?e.message:String(e)};}};
const tests=[capture('standalone-only',standaloneOnly),capture('both-scopes',both)];
if(tests[0].outcome!=='REPORT' || tests[0].state!=='QUALIFIED' || tests[1].outcome!=='REPORT' || tests[1].state!=='NOT_QUALIFIED' || !(tests[1].codes ?? []).includes('ENGINE_NO_CONSOLIDATED_PERIOD')) throw new Error('Unexpected scope probe result');
console.log(JSON.stringify({classification:'SYNTHETIC_ONLY_NOT_HDFC_OR_PRODUCTION',tests,note:'Tests current branch W10 selection with synthetic fields. No policy approval or real issuer data.'},null,2));
