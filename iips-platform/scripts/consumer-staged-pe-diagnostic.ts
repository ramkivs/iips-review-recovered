/** Historical P/E replay on pinned page extracts and BSE CSV. Diagnostic only, no seal or gate writes. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {getEngineProfile} from '../src/investment/qualification/mapping';
import {FieldResolver} from '../src/investment/qualification/resolve';
import {DEFAULT_QUALIFICATION_POLICY} from '../src/investment/qualification/types';
import {present} from '../src/investment/contracts/observation';
const dir=resolve(__dirname,'../../handoff/consumer-e06-2026-12-13/reviews');
function bytes(name:string,pin:string){const b=readFileSync(join(dir,name));if(createHash('sha256').update(b).digest('hex')!==pin)throw Error(`Changed input ${name}`);return b;}
const report=JSON.parse(bytes('consumer_valuation_results.review.json','f28b27c1d721138a6f9a34ca9f078ee3a1337285e89157f0379bc8041be84c19').toString('utf8'));
const csv=bytes('BhavCopy_BSE_CM_0_0_0_20250530_F_0000.CSV','137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99').toString('utf8').trim().split(/\r?\n/);
const header=csv[0]!.split(',');
const actions=bytes('nse_actions.csv','0f2ff46d3697d4cd2f3e3dc4607d2b7ec0635e85d8506c7ec5315764e5f9bf69').toString('utf8');
const mapping=getEngineProfile('sector.consumer')?.fields.find(f=>f.field==='peRatio');
if(!mapping || mapping.source.kind!=='DERIVATION' || mapping.source.derivationId!=='PE_RATIO_X')throw Error('Changed P/E mapping');
const cases=[
 {name:'EMAMI',isin:'INE548C01032',symbol:'EMAMILTD',scrip:'531162',release:'1deb2a63fbf0b0ee8b9c36791a27f585be0d6a71b5c3b65c0c6897a70e571641',page:13,pattern:/Equityholders of the parent[^\n]*80,646/,price:584.15,shares:436500000,earnings:80646*100000,knownAsOf:'2025-05-16'},
 {name:'ITC',isin:'INE154A01025',symbol:'ITC',scrip:'500875',release:'e1e2a9cb6d42e0d15db78bed532f2c77a6956f12dc428da7b7db7aed1cc86d02',page:10,pattern:/OWNERS OF THE PARENT[^\n]*34746\.63/,price:417.9,shares:12514119781,earnings:34746.63*10000000,knownAsOf:'2025-05-22'},
];
for(const c of cases){
 const doc=report.documents.find((d:any)=>d.issuer===c.name && d.sha256===c.release);const page=doc?.extractedPages.find((p:any)=>p.pdfPage===c.page);
 if(!page || !c.pattern.test(page.text))throw Error(`Missing P&L citation ${c.name}`);
 if(c.name==='ITC' && !/1251,41,\s*19,781/.test(doc.extractedPages.find((p:any)=>p.pdfPage===11)?.text??''))throw Error('ITC share count not corroborated in filing');
 const lines=csv.slice(1).filter(line=>line.split(',')[header.indexOf('ISIN')]===c.isin);if(lines.length!==1)throw Error(`Price identity ambiguous ${c.name}`);
 const cells=lines[0]!.split(','); const cell=(key:string)=>cells[header.indexOf(key)];
 if(cell('TradDt')!=='2025-05-30'||cell('BizDt')!=='2025-05-30'||cell('Src')!=='BSE'||cell('Sgmt')!=='CM'||cell('FinInstrmTp')!=='STK'||cell('FinInstrmId')!==c.scrip||cell('TckrSymb')!==c.symbol||Number(cell('ClsPric'))!==c.price)throw Error(`Price mismatch ${c.name}`);
 const matchingActions=actions.split(/\r?\n/).filter(line=>line.startsWith(`"${c.symbol}",`));
 const issuer=`IN:ISIN:${c.isin}`,security=`SEC:${c.isin}`,periodEnd='2025-03-31';
 const price:any={securityId:security,value:c.price,currency:'INR',asOf:'2025-05-30',kind:'CLOSE',source:'DATASET_EOD',sourceRef:'sha256:137805182c93cab13501b12fe27156daa733744c794c2179eb1cefa4684b9f99',adjustment:null};
 const content:any={datasetSchema:'IIPS_INVESTMENT_FUNDAMENTALS_V6',issuers:[],securities:[{securityId:security,issuerId:issuer,instrumentType:'EQUITY',status:'ASSESSABLE',statusReason:null}],listings:[],periods:[],prices:[price],corporateActions:[],operatingMetrics:[],issues:[]};
 const source={kind:'FILING' as const,ref:`sha256:${c.release}`};
 const view:any={periodEnd,fiscalYear:2025,periodStart:'2024-04-01',basis:'AS_FILED',statementScope:'CONSOLIDATED',periodType:'ANNUAL',quarterForm:null,filingRef:source.ref,filedAt:c.knownAsOf,values:{SHARES_OUTSTANDING:present(c.shares,source,{periodEnd,basis:'AS_FILED'}),NET_PROFIT_ATTRIBUTABLE_TO_OWNERS:present(c.earnings,source,{periodEnd,basis:'AS_FILED'})},derived:{}};
 const resolver=new FieldResolver(content,{content,issuerId:issuer,legalName:c.name,sector:'Consumer',asOf:'2025-05-30',datasetVersion:null,period:null,prior:null,statementScope:'CONSOLIDATED',policy:DEFAULT_QUALIFICATION_POLICY} as any,{annual:[view],quarterly:[],ttm:null,statementScope:'CONSOLIDATED',scopeSubstitution:false,excludedForScope:[],notes:[]} as any,view,null);
 const result=resolver.resolve(mapping);if(result.outcome!=='RESOLVED')throw Error(`${c.name}: ${JSON.stringify(result)}`);
 const expected=c.name==='EMAMI'?31.617374:15.050814;if(result.value!==expected)throw Error(`Unexpected P/E ${c.name}: ${result.value}`);
 console.log(JSON.stringify({issuer:c.name,periodEnd,knownAsOf:c.knownAsOf,price:c.price,shares:c.shares,ownersEarningsINR:c.earnings,resolverValue:result.value,exDateRows:matchingActions,boundary:'SCENARIO_ONLY',gateCounted:false,caveat:'Empty corporate-action input is a test assumption, not independently established coverage; extraction interpretation is not independent audit.'}));
}
