/** Read-only sensitivity on submitted extracted pages; includes unresolved impairment and FY22 restatement. */
import {getEngineProfile} from '../src/investment/qualification/mapping';
import {FieldResolver} from '../src/investment/qualification/resolve';
import {DEFAULT_QUALIFICATION_POLICY} from '../src/investment/qualification/types';
import {present} from '../src/investment/contracts/observation';
const mapping=getEngineProfile('sector.consumer')?.fields.find(f=>f.field==='marginResilience');
if (!mapping || mapping.source.kind!=='DERIVATION' || mapping.source.derivationId!=='MARGIN_RESILIENCE_INDEX') throw Error('Mapping changed');
const src=[
 {year:2022,revenue:319203.28,pbt:68800.50,finance:507.29,da:24056.67+8682.38+738.74},
 {year:2023,revenue:340573.01,pbt:66954.94,finance:739.14,da:14989.20+8768.92+966.78},
 {year:2024,revenue:357809.46,pbt:79083.28,finance:997.72,da:9318.47+7863.19+1408.93},
 {year:2025,revenue:380918.86,pbt:89386.28,finance:933.69,da:9255.35+7045.96+1520.09},
];
const content:any={issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
for(const fy22Revenue of [319203.28,318722.28]) {
 const annual:any[]=src.map(s=>{const end=`${s.year}-03-31`;const revenue=s.year===2022?fy22Revenue:s.revenue;return {periodEnd:end,fiscalYear:s.year,periodStart:`${s.year-1}-04-01`,basis:'AS_FILED',statementScope:'CONSOLIDATED',periodType:'ANNUAL',quarterForm:null,filingRef:'diagnostic',filedAt:'',values:{REVENUE_FROM_OPERATIONS:present(revenue,{kind:'FILING',ref:'diagnostic'},{periodEnd:end,basis:'AS_FILED'})},derived:{EBITDA:present(s.pbt+s.finance+s.da,{kind:'DERIVED',ref:'diagnostic'},{periodEnd:end,basis:'DERIVED'})}}}).reverse();
 const r=new FieldResolver(content,{content,issuerId:'EMAMI',legalName:'Emami Limited',sector:'Consumer',asOf:'2025-05-30',datasetVersion:null,period:null,prior:null,statementScope:'CONSOLIDATED',policy:DEFAULT_QUALIFICATION_POLICY} as any,{annual,quarterly:[],ttm:null,statementScope:'CONSOLIDATED',scopeSubstitution:false,excludedForScope:[],notes:[]} as any,annual[0],annual[1]);
 const result=r.resolve(mapping);if(result.outcome!=='RESOLVED')throw Error(JSON.stringify(result));console.log(JSON.stringify({fy22Revenue,value:result.value,note:result.note,boundary:'SCENARIO_ONLY_NOT_QUALIFIED'}));
}
