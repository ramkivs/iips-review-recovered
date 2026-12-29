import { afterEach, describe, expect, it, vi } from 'vitest';
import { executeBankingV3Shadow } from './bankingV3Shadow';
import type { BankingV3Input } from '../../../iips-platform/src/sector-engines/banking/v3/BankingV3Local';
const input={issuer:'SBI'} as BankingV3Input;
afterEach(()=>vi.restoreAllMocks());
describe('local shadow client',()=>{
 it('posts explicit scope using a relative URL and validates isolated tags',async()=>{
  const data={mode:'SHADOW_ONLY',baselineV1:{state:'COMPLETED'},shadowV3:{engineVersion:'RESEARCH_V02_PROVISIONAL',certificationStatus:'PROVISIONAL_WAIVED',outputTag:'BANKING_V3_SHADOW_NON_BASELINE',historyPolicy:'EXCLUDE_FROM_BASELINE_AND_DELTAS',persistence:'EPHEMERAL_NOT_PERSISTED',liveRoutingEligible:false,result:{}}};
  const fetch=vi.spyOn(globalThis,'fetch').mockResolvedValue({ok:true,json:async()=>data} as Response);expect(await executeBankingV3Shadow(input,'client-test')).toEqual(data);
  expect(fetch).toHaveBeenCalledTimes(1);const [url,opts]=fetch.mock.calls[0];expect(url).toBe('/api/engines/sector.banking/shadow');expect(opts?.credentials).toBe('omit');expect(JSON.parse(String(opts?.body))).toMatchObject({executionScope:'LOCAL_SHADOW_ONLY',requestId:'client-test',input});
 });
 it('rejects an unsafe response and never substitutes V1',async()=>{
  vi.spyOn(globalThis,'fetch').mockResolvedValue({ok:true,json:async()=>({mode:'SHADOW_ONLY',baselineV1:{composite:99},shadowV3:{liveRoutingEligible:true}})} as Response);
  await expect(executeBankingV3Shadow(input,'client-test')).rejects.toThrow('Invalid local shadow response');
 });
});
