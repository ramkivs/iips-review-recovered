// GCPL FY24 disclosure-based diagnostic: conflicting/ambiguous debt terms withheld, never zeroed.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {qualifyIssuerToEngines} from '../../iips-platform/src/investment/qualification';
import {deriveLineItems} from '../../iips-platform/src/investment/fundamentals/derive';
import {dataset,filed,issuer,period} from '../../iips-platform/tests/investment/w10Fixtures';
const pdf='pdfs/GCPL_Annual_and_Integrated_Report_2023_24.pdf',sha='7aaefb604b92480e0f01d021123e3421881889b072d7cbd22b9b38add4ecf674';
if(createHash('sha256').update(readFileSync(resolve(__dirname,pdf))).digest('hex')!==sha)throw Error('PDF hash mismatch');
const ref={kind:'FILING' as const,ref:'handoff/consumer-supplemental-filings-2026-12-13/'+pdf,sha256:sha};
const end='2024-03-31',id='IN:EQISIN:INE102D01028';
const crore={REVENUE_FROM_OPERATIONS:14096.11,PROFIT_BEFORE_TAX:198.23,FINANCE_COSTS:296.37,DEPRECIATION_AND_AMORTISATION:240.96,LEASE_LIABILITIES:67.56};
const values=Object.fromEntries(Object.entries(crore).map(([k,v])=>[k,filed(v*1e7,end,ref)]));
const derived=deriveLineItems(values,end).values;
const content=dataset({issuers:[issuer({issuerId:id,legalName:'Godrej Consumer Products Limited',sector:'Consumer',subSegment:'staples'})],periods:[period({issuerId:id,fiscal:{periodStart:'2023-04-01',periodEnd:end,fiscalYear:2024},ref,filedAt:'2024-08-01',values,derived})]});
const result=qualifyIssuerToEngines({content,issuerId:id,asOf:'2024-08-02',engineIds:['sector.consumer']});
const field=result.engines.find(e=>e.engineId==='sector.consumer')?.fields.find(f=>f.field==='debtEbitda');if(!field)throw Error('No debtEbitda field');
console.log(JSON.stringify({status:'DIAGNOSTIC_WITHHELD_UNRESOLVED_SOURCE_TERMS_NOT_ADMITTED',source:ref,units:'INR crore',sourcePages:[468,469,514,515],availableInput:crore,
 withheld:['SHORT_TERM_BORROWINGS: reported total 3154.64 versus sum of displayed subtotals 3154.65; current-maturity dash unresolved', 'CURRENT_MATURITIES_OF_LONG_TERM_DEBT: dash is not a numeric value or bound NIL', 'LONG_TERM_BORROWINGS: dash is not a numeric value or bound NIL'],
 simulatedFilingDate:'2024-08-01',simulatedAsOf:'2024-08-02',field},null,2));
