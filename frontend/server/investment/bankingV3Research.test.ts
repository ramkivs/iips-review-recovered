import { describe,it,expect,vi } from 'vitest';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
const owner = vi.hoisted(() => ({ allowed: true }));
vi.mock('../reports-owner-resolver', () => ({resolveReportsOwnerContext: () => owner.allowed ? {tenantId:'synthetic',ownerUserId:'synthetic'} : null}));
import { mkdtempSync,rmSync,readFileSync,writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { issuer,period } from '../../../iips-platform/tests/investment/w10Fixtures';
import { writeDataset,readDataset } from '../../../iips-platform/src/investment/ingestion/writer';
import type { DatasetContent } from '../../../iips-platform/src/investment/fundamentals/types';
import { evaluateBankingV3, handleBankingV3Research } from './bankingV3Research';
const ISSUER='synthetic-banking-issuer', SECURITY='IN:ISIN:INE040A01034';
const q=period({issuerId:ISSUER,scope:'STANDALONE',fiscal:{periodStart:'2026-07-01',periodEnd:'2026-09-30',fiscalYear:2027},filedAt:'2026-10-17'});
const content: DatasetContent={issuers:[issuer({issuerId:ISSUER,legalName:'Synthetic bank',sector:'Banking'})],securities:[{securityId:SECURITY,issuerId:ISSUER,instrumentType:'EQUITY',status:'ASSESSABLE',statusReason:null}],listings:[],periods:[{...q,period:{...q.period,periodType:'QUARTER',quarterIndex:2,quarterForm:'DISCRETE'}}],prices:[{securityId:SECURITY,value:200,currency:'INR',asOf:'2026-10-19',kind:'CLOSE',source:'DATASET_EOD',sourceRef:'synthetic-close',adjustment:null}],corporateActions:[],operatingMetrics:[],issues:[],bankingV3Evidence:[{issuerId:ISSUER,periodEnd:'2026-09-30',filingRef:q.filingRef,input:{issuer:'HDFC_Bank',quarter:'Q2FY27',values:{roa:1.5,roe:15,nim:3,casa:30,gnpa:1,nnpa:0.5,cet1:15,car:20,growth:10,efficiency:40,bookValuePerShare:100,marketClose:200},maskReasons:{},nimBasis:'IEA',sourceCaptures:[{sourceRef:'synthetic-filing',retrievedLater:true,capturePrecision:'DATE',captureTimestamp:null,captureDate:'2026-10-20'}],valuationProvenance:{bvpsBasis:'ISSUER_REPORTED_STANDALONE_ORDINARY',financialPublicationDate:'2026-10-17',closeDate:'2026-10-19'}}}]};
function withDataset(fn:(dir:string)=>void){const root=mkdtempSync(join(tmpdir(),'bank-v3-'));try{const dir=join(root,'dataset');writeDataset({dir,content,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});fn(dir);}finally{rmSync(root,{recursive:true,force:true});}}
describe('Banking V3 persisted issuer research',()=>{
 it('evaluates reloaded evidence through owner-locked route',()=>withDataset(dir=>{const loaded=readDataset(dir);const result=evaluateBankingV3(loaded.content,ISSUER,'2026-10-20',loaded.manifest.datasetVersion);expect(result.state).toBe('COMPLETED');if(result.state==='COMPLETED'){expect(result.composite).toBeTypeOf('number');expect(result.valuationContext).toMatchObject({financialPublicationDate:'2026-10-17',closeDate:'2026-10-19',closeSourceRef:'synthetic-close'});expect(result.provenance?.bankingV3).toMatchObject({valuation:{state:'SCORED'},caveats:expect.arrayContaining(['HDFC_NIM_DENOMINATOR_NOTE']),sourceCaptures:[expect.objectContaining({retrievedLater:true})]});}}));
 it('masks unmatched close and refuses missing evidence rather than V1',()=>withDataset(dir=>{const loaded=readDataset(dir);const masked=evaluateBankingV3({...loaded.content,prices:[]},ISSUER,'2026-10-20',loaded.manifest.datasetVersion);expect(masked.state).toBe('COMPLETED');if(masked.state==='COMPLETED') expect(masked.provenance?.bankingV3).toMatchObject({valuation:{state:'MASKED'},pillars:{valuation:null}}); expect(evaluateBankingV3({...loaded.content,bankingV3Evidence:[]},ISSUER,'2026-10-20',loaded.manifest.datasetVersion)).toMatchObject({state:'UNAVAILABLE',reason:'MISSING_ISSUER_BOUND_EVIDENCE'});}));
 it('refuses modified evidence on reload',()=>withDataset(dir=>{const path=join(dir,'bankingV3Evidence.json');const rows=JSON.parse(readFileSync(path,'utf8'));rows[0].input.values.roa=2;writeFileSync(path,JSON.stringify(rows));expect(()=>readDataset(dir)).toThrow();}));
});

it('refuses an unmanifested evidence file instead of ignoring it',()=>withDataset(dir=>{const manifestPath=join(dir,'manifest.json');const manifest=JSON.parse(readFileSync(manifestPath,'utf8'));delete manifest.files['bankingV3Evidence.json'];writeFileSync(manifestPath,JSON.stringify(manifest));expect(()=>readDataset(dir)).toThrow(/not declared/);}));
it('masks a date-invalid valuation claim after persist and reload',()=>{const root=mkdtempSync(join(tmpdir(),'bank-invalid-'));try{const dir=join(root,'dataset');const evidence=content.bankingV3Evidence![0]!;const invalid={...content,bankingV3Evidence:[{...evidence,input:{...evidence.input,valuationProvenance:{...evidence.input.valuationProvenance,closeDate:'2026-19-99'}}}]};writeDataset({dir,content:invalid,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});const loaded=readDataset(dir);const out=evaluateBankingV3(loaded.content,ISSUER,'2026-10-20',loaded.manifest.datasetVersion);expect(out.state).toBe('COMPLETED');if(out.state==='COMPLETED')expect(out.provenance?.bankingV3).toMatchObject({valuation:{state:'MASKED'}});}finally{rmSync(root,{recursive:true,force:true});}});

it('serves a persisted issuer evaluation over the owner-scoped HTTP endpoint',async()=>{
 const root=mkdtempSync(join(tmpdir(),'bank-http-'));const previous=process.env.IIPS_DATA_DIR;
 const dir=join(root,'investment','dataset');mkdirSync(join(root,'investment'),{recursive:true});
 writeDataset({dir,content,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
 process.env.IIPS_DATA_DIR=root;
 const server=createServer(handleBankingV3Research);await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
 const addr=server.address();if (!addr || typeof addr==='string') throw new Error('no port');const base=`http://127.0.0.1:${addr.port}/api/investment/banking-v3`;
 try {
   const list=await fetch(base);expect(list.status).toBe(200);expect(await list.json()).toMatchObject({issuers:[{issuerId:ISSUER}]});
   const result=await fetch(`${base}?issuerId=${encodeURIComponent(ISSUER)}`);expect(result.status).toBe(200);expect(result.headers.get('cache-control')).toBe('no-store');expect(await result.json()).toMatchObject({state:'COMPLETED',engineVersion:'3.0.0'});
   // Synthetic files only: the tested issuer endpoint re-reads the dataset each request.
   // This does not establish the running deployment, other readers or external pins.
   const oldVersion=readDataset(dir).manifest.datasetVersion;
   writeDataset({dir,content:{...content,issuers:[issuer({issuerId:ISSUER,legalName:'Synthetic updated bank',sector:'Banking'})]},provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic-2',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
   const newVersion=readDataset(dir).manifest.datasetVersion;expect(newVersion).not.toBe(oldVersion);
   const reloaded=await fetch(base);expect(reloaded.status).toBe(200);expect(await reloaded.json()).toMatchObject({datasetVersion:newVersion,issuers:[{issuerId:ISSUER,legalName:'Synthetic updated bank'}]});
   writeFileSync(join(dir,'issuers.json'),'[]');
   const corrupt=await fetch(base);expect(corrupt.status).toBe(503);expect(await corrupt.json()).toMatchObject({error:'banking-v3-dataset-unavailable'});
   owner.allowed=false;const denied=await fetch(base);expect(denied.status).toBe(503);
 } finally {owner.allowed=true;await new Promise<void>(r=>server.close(()=>r()));if(previous===undefined) delete process.env.IIPS_DATA_DIR;else process.env.IIPS_DATA_DIR=previous;rmSync(root,{recursive:true,force:true});}
});
it('rejects an unsupported evidence schema at reload',()=>withDataset(dir=>{const path=join(dir,'manifest.json');const manifest=JSON.parse(readFileSync(path,'utf8'));manifest.bankingV3EvidenceSchema='unsupported';writeFileSync(path,JSON.stringify(manifest));expect(()=>readDataset(dir)).toThrow();}));

it.each([
 {bank:'SBI' as const, security:'IN:ISIN:INE062A01020', nimBasis:'WHOLE_BANK' as const, values:{roe:null,nim:2.99,bookValuePerShare:null}, reasons:{roe:'synthetic masked-cell ref:page-1',bookValuePerShare:'synthetic masked-cell ref:page-2'}, tag:'SBI_Q3_NIM_1BP_FLAG'},
 {bank:'AU_SFB' as const, security:'IN:ISIN:INE949L01017', nimBasis:'ISSUER_REPORTED' as const, values:{casa:null,growth:null}, reasons:{casa:'synthetic masked-cell ref:page-3',growth:'synthetic masked-cell ref:page-4'}, tag:'AU_Q3_COVERAGE_WAIVER'},
])('preserves $tag and masked references through persisted evaluation', testCase=>{
 const root=mkdtempSync(join(tmpdir(),'bank-tags-'));try{
 const dir=join(root,'dataset');const row=content.bankingV3Evidence![0]!;const p={...content.periods[0]!,period:{...content.periods[0]!.period,periodStart:'2025-10-01',periodEnd:'2025-12-31',fiscalYear:2026,quarterIndex:3},filedAt:'2026-01-20'};
 const data:DatasetContent={...content,securities:[{...content.securities[0]!,securityId:testCase.security}],prices:[],periods:[p],bankingV3Evidence:[{...row,periodEnd:'2025-12-31',input:{...row.input,issuer:testCase.bank,quarter:'Q3FY26',nimBasis:testCase.nimBasis,values:{...row.input.values,...testCase.values},maskReasons:testCase.reasons}}]};
 writeDataset({dir,content:data,provider:'synthetic',licence:'synthetic',now:'2026-10-20T00:00:00Z',importRunId:'synthetic',sourceRights:{state:'SYNTHETIC',basis:'',note:''}});
 const loaded=readDataset(dir);const result=evaluateBankingV3(loaded.content,ISSUER,'2026-02-10',loaded.manifest.datasetVersion);expect(result.state).toBe('COMPLETED');if(result.state==='COMPLETED')expect(result.provenance?.bankingV3).toMatchObject({caveats:expect.arrayContaining([testCase.tag]),maskedCells:expect.arrayContaining([expect.objectContaining({reason:expect.stringContaining('synthetic masked-cell ref:')})]),sourceCaptures:[expect.objectContaining({retrievedLater:true})]});
 }finally{rmSync(root,{recursive:true,force:true});}
});
