/** Replay issuer-note-reconciled capital through actual W07 and Consumer resolver. */
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {present} from '../src/investment/contracts/observation';
import {buildCapitalStructure} from '../src/investment/assessment/capitalStructure';
import {FieldResolver} from '../src/investment/qualification/resolve';
import {getEngineProfile} from '../src/investment/qualification/mapping';
import {DEFAULT_QUALIFICATION_POLICY} from '../src/investment/qualification/types';
export function replayAsianDirect(report:any){
 if(report.recordId!=='sector.consumer:ASIAN_PAINTS:2025-03-31'||report.gateCounted||report.frozen)throw Error('Unexpected report');
 const v=report.components,n=(key:string)=>{const z=Number(v[key]);if(!Number.isFinite(z)||z<0)throw Error('Invalid term '+key);return z};
 const periodEnd='2025-03-31',source={kind:'FILING' as const,ref:'sha256:471b651edb68fdb43fc052a871cac50a05482249ddbc701d4393e637e14c458b'};
 const obs=(z:number)=>present(z,source,{periodEnd,basis:'AS_FILED'});
 const derived=(z:number)=>present(z,{kind:'DERIVED' as const,ref:source.ref},{periodEnd,basis:'DERIVED'});
 const period:any={periodEnd,periodStart:'2024-04-01',fiscalYear:2025,periodType:'ANNUAL',statementScope:'CONSOLIDATED',quarterForm:null,basis:'AS_FILED',filedAt:'2025-05-08',filingRef:source.ref,
  values:{PROFIT_BEFORE_TAX:obs(n('pbt')),FINANCE_COSTS:obs(n('finance')),TAX_EXPENSE:obs(n('tax')),TOTAL_EQUITY:obs(n('equity')),CASH_AND_CASH_EQUIVALENTS:obs(n('cash'))},
  derived:{SHORT_TERM_BORROWINGS:derived(n('shortTermBorrowings')),CURRENT_MATURITIES_OF_LONG_TERM_DEBT:obs(n('currentMaturities')),
   LONG_TERM_BORROWINGS:obs(n('nonCurrentBorrowings')),LEASE_LIABILITIES:derived(n('leaseLiabilities')),
   EBITDA:derived(n('ebitda')),CASH_AND_CASH_EQUIVALENTS:obs(n('cash'))}};
 const series:any={annual:[period],quarterly:[],ttm:null,statementScope:'CONSOLIDATED',scopeSubstitution:false,excludedForScope:[],notes:[]};
 const content:any={issuers:[],securities:[],listings:[],periods:[],prices:[],corporateActions:[],operatingMetrics:[],issues:[]};
 const asOf='2025-08-01';const structure=buildCapitalStructure(series,{asOf});
 if(structure.grossDebt.presence!=='PRESENT'||Math.abs((structure.grossDebt.value??0)-n('grossDebt'))>1e-9)throw Error('W07 mismatch');
 const resolver=new FieldResolver(content,{content,issuerId:'ASIAN_PAINTS',legalName:'Asian Paints Limited',sector:'Consumer',asOf,
  datasetVersion:null,period:null,prior:null,statementScope:'CONSOLIDATED',policy:{...DEFAULT_QUALIFICATION_POLICY,allowClosingBalanceRatioDerivations:true}} as any,series,period,null);
 const profile=getEngineProfile('sector.consumer');if(!profile)throw Error('Consumer profile missing');
 const results=Object.fromEntries(['debtEbitda','roic'].map(f=>{const mapping=profile.fields.find(x=>x.field===f);if(!mapping)throw Error('Mapping missing '+f);return [f,resolver.resolve(mapping)];}));
 if(results.debtEbitda.outcome!=='RESOLVED'||results.roic.outcome!=='RESOLVED'||results.debtEbitda.value!==0.360311||results.roic.value!==17.689614)throw Error('Resolver mismatch '+JSON.stringify(results));
 return {schema:'consumer-asian-fy25-direct-resolver/1',status:'W07_AND_RESOLVER_MATCH_NOT_RECORD_ADMISSION',grossDebt:structure.grossDebt.value,
  debtEbitda:results.debtEbitda.value,roic:results.roic.value,notes:{debt:results.debtEbitda.note,roic:results.roic.note},
  assumptions:['Diagnostic as-of and filing timestamp are used to exercise the resolver and do not establish public availability.',
   'Closing-balance derivation is explicitly enabled as required by the current policy.',
   'Issuer-note component reconciliation is issue-level evidence, not a complete record audit.'],gateCounted:false,frozen:false};
}
if(require.main===module){const root=resolve(__dirname,'../..');const report=JSON.parse(execFileSync('python',['-B',resolve(root,'scripts/consumer_asian_fy25_direct_capital.py')],{cwd:root,encoding:'utf8'}));console.log(JSON.stringify(replayAsianDirect(report),null,2));}
