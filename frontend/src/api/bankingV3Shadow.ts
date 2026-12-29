/** Explicit local shadow API; never uses a V1 response as a V3 substitute. */
import { noAuthFetch } from '../core/network/noAuthFetch';
import type { BankingV3Input, BankingV3Result } from '../../../iips-platform/src/sector-engines/banking/v3/BankingV3Local';
export interface BankingV3ShadowView {
  readonly mode:'SHADOW_ONLY';
  readonly baselineV1:{ readonly state:'COMPLETED'|'FAILED'|'DENIED'; readonly composite?:number; readonly engineVersion:string };
  readonly shadowV3:{ readonly engineVersion:'RESEARCH_V02_PROVISIONAL'; readonly certificationStatus:'PROVISIONAL_WAIVED'; readonly outputTag:'BANKING_V3_SHADOW_NON_BASELINE'; readonly historyPolicy:'EXCLUDE_FROM_BASELINE_AND_DELTAS'; readonly persistence:'EPHEMERAL_NOT_PERSISTED'; readonly liveRoutingEligible:false; readonly result:BankingV3Result };
}
export async function executeBankingV3Shadow(input: BankingV3Input,requestId:string): Promise<BankingV3ShadowView> {
  const response=await noAuthFetch('/api/engines/sector.banking/shadow',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({executionScope:'LOCAL_SHADOW_ONLY',requestId,input})});
  if (!response.ok) { const body:unknown=await response.json().catch(()=>null); const message=body && typeof body==='object' && 'error' in body && typeof body.error==='string' ? body.error : 'Local shadow request failed'; throw new Error(message); }
  const data=await response.json() as BankingV3ShadowView;
  if (data?.mode!=='SHADOW_ONLY' || data.shadowV3?.engineVersion!=='RESEARCH_V02_PROVISIONAL' || data.shadowV3.certificationStatus!=='PROVISIONAL_WAIVED' || data.shadowV3.outputTag!=='BANKING_V3_SHADOW_NON_BASELINE' || data.shadowV3.historyPolicy!=='EXCLUDE_FROM_BASELINE_AND_DELTAS' || data.shadowV3.persistence!=='EPHEMERAL_NOT_PERSISTED' || data.shadowV3.liveRoutingEligible!==false || !data.shadowV3.result || !data.baselineV1) throw new Error('Invalid local shadow response');
  return data;
}
