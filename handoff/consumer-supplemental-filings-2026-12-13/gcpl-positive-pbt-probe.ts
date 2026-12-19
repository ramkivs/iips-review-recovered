// Primary PDF byte-pinned; filing/as-of dates are simulation ONLY, not dissemination evidence.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {qualifyIssuerToEngines} from '../../iips-platform/src/investment/qualification';
import {dataset,filed,issuer,period} from '../../iips-platform/tests/investment/w10Fixtures';
import type {SourceRef} from '../../iips-platform/src/investment/contracts/observation';
const root=resolve(__dirname);
const pdf='pdfs/GCPL_Annual_and_Integrated_Report_2023_24.pdf';
const sha=createHash('sha256').update(readFileSync(resolve(root,pdf))).digest('hex');
if(sha!=='7aaefb604b92480e0f01d021123e3421881889b072d7cbd22b9b38add4ecf674')throw Error('PDF hash mismatch');
const ref:SourceRef={kind:'FILING',ref:'handoff/consumer-supplemental-filings-2026-12-13/'+pdf,sha256:sha};
const end='2024-03-31',id='IN:EQISIN:INE102D01028';
const crore={PROFIT_BEFORE_TAX:198.23,FINANCE_COSTS:296.37,TAX_EXPENSE:758.78,TOTAL_EQUITY:12598.57,CASH_AND_CASH_EQUIVALENTS:402.78};
const values=Object.fromEntries(Object.entries(crore).map(([k,v])=>[k,filed(v*10000000,end,ref)]));
const content=dataset({issuers:[issuer({issuerId:id,legalName:'Godrej Consumer Products Limited',sector:'Consumer',subSegment:'staples'})],periods:[period({issuerId:id,fiscal:{periodStart:'2023-04-01',periodEnd:end,fiscalYear:2024},values,ref,filedAt:'2024-08-01'})]});
const report=qualifyIssuerToEngines({content,issuerId:id,asOf:'2024-08-02',engineIds:['sector.consumer'],policy:{allowClosingBalanceRatioDerivations:true}});
const field=report.engines.find(x=>x.engineId==='sector.consumer')?.fields.find(x=>x.field==='roic');if(!field)throw Error('ROIC field missing');
console.log(JSON.stringify({status:'BYTE_PINNED_SOURCE_SIMULATED_DATES_TIMING_UNVERIFIED',source:ref,sourcePages:{balance:468,pnl:469,taxReconciliation:502},simulatedFilingDate:'2024-08-01',simulatedAsOf:'2024-08-02',currencyUnit:'INR_CRORE (converted to INR)',inputs:crore,resolverField:field},null,2));
