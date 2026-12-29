/** @vitest-environment node */
import { afterAll,beforeAll,describe,expect,it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { server } from '../executive-transport.js';
let base='';
beforeAll(async()=>{await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{server.removeListener('error',reject);resolve();});});base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;});
afterAll(async()=>{if(server.listening)await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));});
const input={issuer:'HDFC_Bank',quarter:'Q2FY27',nimBasis:'IEA',values:{roa:1.78,roe:13.5,nim:3.32,casa:31.6,gnpa:1.11,nnpa:0.37,cet1:17.1,car:18.9,growth:16.3,efficiency:39.1,bookValuePerShare:379,marketClose:709.7},maskReasons:{},sourceCaptures:[{sourceRef:'receipt',retrievedLater:true,capturePrecision:'DATE',captureTimestamp:null,captureDate:'2026-12-01'}]};
async function call(body:unknown){const r=await fetch(`${base}/api/engines/sector.banking/shadow`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,headers:r.headers,body:await r.json()};}
describe('composed Banking V3 shadow route',()=>{
 it('returns isolated shadow with V1 baseline, caveats, and no-store',async()=>{
  const r=await call({executionScope:'LOCAL_SHADOW_ONLY',requestId:'http-shadow-1',input});expect(r.status).toBe(200);expect(r.headers.get('cache-control')).toBe('no-store');expect(r.body).toMatchObject({mode:'SHADOW_ONLY',baselineV1:{engineVersion:'1.0.0',state:'COMPLETED'},shadowV3:{engineVersion:'RESEARCH_V02_PROVISIONAL',certificationStatus:'PROVISIONAL_WAIVED',outputTag:'BANKING_V3_SHADOW_NON_BASELINE',historyPolicy:'EXCLUDE_FROM_BASELINE_AND_DELTAS',persistence:'EPHEMERAL_NOT_PERSISTED',liveRoutingEligible:false,result:{metadata:{routingEligibility:'SHADOW_ONLY',liveQualified:false}}}});
  expect(r.body.shadowV3.result.metadata.sourceCaptures[0].retrievedLater).toBe(true);expect(r.body.shadowV3.result.metadata.caveats.some((x:string)=>x.includes('HDFC_NIM_DENOMINATOR_NOTE'))).toBe(true);expect(r.body.shadowV3.snapshotRef).toBeUndefined();
 });
 it('rejects live scope and does not fallback on invalid shadow',async()=>{
  expect((await call({executionScope:'LIVE',requestId:'bad',input})).status).toBe(422);
  const invalid=await call({executionScope:'LOCAL_SHADOW_ONLY',requestId:'bad',input:{...input,nimBasis:'ISSUER_REPORTED'}});expect(invalid.status).toBe(422);expect(invalid.body.baselineV1).toBeUndefined();
 });
 it('rejects an unsupported version or mode field rather than silently ignoring it',async()=>{expect((await call({executionScope:'LOCAL_SHADOW_ONLY',requestId:'bad',engineVersion:'3.0.0',input})).status).toBe(422);});
});
