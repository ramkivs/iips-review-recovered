/** Consumer EBITDA denominator contract check, read-only; does not enter a gate. */
import {strict as assert} from 'node:assert';
import {FieldResolver} from '../src/investment/qualification/resolve';
import {getEngineProfile} from '../src/investment/qualification/mapping';
import {DEFAULT_QUALIFICATION_POLICY} from '../src/investment/qualification/types';
import {present} from '../src/investment/contracts/observation';
const mapping=getEngineProfile('sector.consumer')?.fields.find(f=>f.field==='ebitdaMargin');
assert.ok(mapping && mapping.source.kind==='DERIVATION' && mapping.source.derivationId==='EBITDA_MARGIN_PCT');
const source={kind:'FILING' as const,ref:'diagnostic-source-not-an-admission'};
const asOf='2025-05-30',periodEnd='2025-03-31';
const cases=[
 {issuer:'AVENUE_SUPERMARTS',revenue:59358.05,totalIncome:59482.36,ebitda:3672.67+69.45+869.52,expected:7.769191},
 {issuer:'HINDUSTAN_UNILEVER',revenue:63121,totalIncome:64138,ebitda:14415+395+1355,expected:25.609544},
 {issuer:'ASIAN_PAINTS',revenue:33905.62,totalIncome:34478.23,ebitda:5103.07+227.02+1026.34,expected:18.747423},
];
const content:any={issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
const results=cases.map(c=>{
 const period:any={periodEnd,periodStart:'2024-04-01',fiscalYear:2025,periodType:'ANNUAL',statementScope:'CONSOLIDATED',quarterForm:null,basis:'AS_FILED',filedAt:'2025-05-01',filingRef:source.ref,
 values:{REVENUE_FROM_OPERATIONS:present(c.revenue,source,{periodEnd,basis:'AS_FILED'})},
 derived:{EBITDA:present(c.ebitda,{kind:'DERIVED',ref:source.ref},{periodEnd,basis:'DERIVED'})}};
 const history:any={annual:[period],quarterly:[],ttm:null,statementScope:'CONSOLIDATED',scopeSubstitution:false,excludedForScope:[],notes:[]};
 const resolver=new FieldResolver(content,{content,issuerId:c.issuer,legalName:c.issuer,sector:'Consumer',asOf,datasetVersion:null,period:null,prior:null,statementScope:'CONSOLIDATED',policy:DEFAULT_QUALIFICATION_POLICY} as any,history,period,null);
 const result=resolver.resolve(mapping!);assert.equal(result.outcome,'RESOLVED');assert.equal(result.value,c.expected);
 return {issuer:c.issuer,ebitda:c.ebitda,revenueFromOperations:c.revenue,totalIncome:c.totalIncome,resolverPct:result.value,
  totalIncomeSensitivityPct:100*c.ebitda/c.totalIncome,note:result.note};
});
console.log(JSON.stringify({schema:'consumer-ebitda-perimeter-check/1',status:'PLAN_CONTRACT_WORDING_CONFLICT',gateCounted:false,
 observationPlan:'W11-DW Consumer evidence plan table says EBITDA / total income.',
 resolverContract:'EBITDA_MARGIN_PCT uses EBITDA / REVENUE_FROM_OPERATIONS; source mapping and resolver agree.',
 results,limitations:['Diagnostic uses locally extracted terms; synthetic filing timestamp is for resolver execution only.',
 'Does not establish source admissibility, classification, audit or gate status.']},null,2));
