// Screen five disclosed consolidated annual statements; simulated dates, not admission.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {qualifyIssuerToEngines} from '../../iips-platform/src/investment/qualification';
import {deriveLineItems} from '../../iips-platform/src/investment/fundamentals/derive';
import {dataset,filed,issuer,period} from '../../iips-platform/tests/investment/w10Fixtures';
const root=resolve(__dirname), id='IN:EQISIN:INE102D01028';
const pdfs=[{path:'pdfs/GCPL_Annual_and_Integrated_Report_2023_24.pdf',sha:'7aaefb604b92480e0f01d021123e3421881889b072d7cbd22b9b38add4ecf674',page:469},{path:'pdfs/GCPL_Annual_and_Integrated_Report_2024_25_63fd0640e3.pdf',sha:'70b1e1c718091f8be4ad084c637938fe7d89356e847e55021217819b0a939dfa',page:493},{path:'pdfs/GCPL_Annual_Report_2022_23.pdf',sha:'587db40db5b5a03c4e340bfcd811758f6f0d5fc3f923637ab3740c5bbd5578e8',page:340},{path:'pdfs/GCPL_Annual_Report_202122_compressed_0ef87ff8a7.pdf',sha:'906f24cf5e49a2a0d85eecceeb16da77eefabcdd181c2a64a1912050f9a7e681',page:377}];
for(const p of pdfs)if(createHash('sha256').update(readFileSync(resolve(root,p.path))).digest('hex')!==p.sha)throw Error('PDF hash mismatch: '+p.path);
const rows=[
 {year:2021,source:3,revenue:11028.62,pbt:2080.36,finance:126.63,da:203.85,filedAt:'2022-08-01'},
 {year:2022,source:2,revenue:12276.50,pbt:2155.26,finance:110.16,da:209.93,filedAt:'2023-08-01'},
 {year:2023,source:0,revenue:13315.97,pbt:2132.73,finance:175.74,da:236.29,filedAt:'2024-08-01'},
 {year:2024,source:1,revenue:14096.11,pbt:198.23,finance:296.37,da:240.96,filedAt:'2025-08-01'},
 {year:2025,source:1,revenue:14364.29,pbt:2671.89,finance:350.11,da:234.00,filedAt:'2025-08-01'},
];
const periods=rows.map(r=>{const p=pdfs[r.source],end=`${r.year}-03-31`;const ref={kind:'FILING' as const,ref:'handoff/consumer-supplemental-filings-2026-12-13/'+p.path+'#pdfPage='+p.page,sha256:p.sha};
 const values={REVENUE_FROM_OPERATIONS:filed(r.revenue*1e7,end,ref),PROFIT_BEFORE_TAX:filed(r.pbt*1e7,end,ref),FINANCE_COSTS:filed(r.finance*1e7,end,ref),DEPRECIATION_AND_AMORTISATION:filed(r.da*1e7,end,ref)};
 const derived=deriveLineItems(values,end).values;
 return period({issuerId:id,fiscal:{periodStart:`${r.year-1}-04-01`,periodEnd:end,fiscalYear:r.year},ref,filedAt:r.filedAt,values,derived});
});
const content=dataset({issuers:[issuer({issuerId:id,legalName:'Godrej Consumer Products Limited',sector:'Consumer',subSegment:'staples'})],periods});
const result=qualifyIssuerToEngines({content,issuerId:id,asOf:'2025-08-02',engineIds:['sector.consumer']});
const field=result.engines.find(e=>e.engineId==='sector.consumer')?.fields.find(f=>f.field==='marginResilience');if(!field)throw Error('Missing field');
console.log(JSON.stringify({status:'SCREENING_ONLY_SIMULATED_DATES_NOT_ADMITTED',units:'INR crore',sources:pdfs,rows,field,notes:['Filing and as-of dates are simulated. FY24 exceptional items and perimeter changes require comparability review. This is a five-year screening window; timing and comparability remain unresolved.']},null,2));
