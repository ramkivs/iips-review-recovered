/** Stateless planning of explicitly declared new/revised quarters. Never loads evidence or writes history. */
import { isBankingV3Quarter, type BankingV3Issuer } from './BankingV3Local';
export interface BankingV3Delta {
  readonly issuer: BankingV3Issuer;
  readonly quarter: string;
  readonly kind: 'NEW_QUARTER' | 'REVISION';
  readonly sourceRef: string | null;
  readonly retrievedLater: boolean | null;
}
export interface BankingV3DeltaPlan {
  readonly mode: 'DELTA_ONLY';
  readonly previousHistory: 'READ_ONLY_UNCHANGED';
  readonly execution: 'PLAN_ONLY_NO_WRITES';
  readonly liveRoutingEligible: false;
  readonly items: readonly (BankingV3Delta & {readonly evidenceStatus:'UNVERIFIED';readonly liveEligible:false;readonly nextStep:'PROVISIONAL_REVIEW'})[];
}
export function planBankingV3DeltaMaintenance(existing: readonly {readonly issuer:BankingV3Issuer;readonly quarter:string}[], changes: readonly BankingV3Delta[]):BankingV3DeltaPlan {
  if (!Array.isArray(existing) || !Array.isArray(changes)) throw new Error('Explicit existing quarters and deltas required');
  const validIssuer=(x:string)=>['AU_SFB','HDFC_Bank','ICICI_Bank','SBI'].includes(x);
  const known=new Set<string>();
  for(const item of existing){if(!item || !validIssuer(item.issuer) || !isBankingV3Quarter(item.quarter))throw new Error('Invalid existing quarter');const key=`${item.issuer}/${item.quarter}`;if(known.has(key))throw new Error('Duplicate existing quarter');known.add(key);}
  const seen=new Set<string>();
  const items=changes.map(change=>{
    if(!change || !validIssuer(change.issuer) || !isBankingV3Quarter(change.quarter) || !['NEW_QUARTER','REVISION'].includes(change.kind) || !(change.sourceRef===null || (typeof change.sourceRef==='string' && change.sourceRef.trim().length>0)) || ![true,false,null].includes(change.retrievedLater))throw new Error('Invalid delta');
    const key=`${change.issuer}/${change.quarter}`;
    if(seen.has(key))throw new Error('Duplicate quarter delta');seen.add(key);
    if(change.kind==='NEW_QUARTER' && known.has(key))throw new Error('New quarter already exists');
    if(change.kind==='REVISION' && !known.has(key))throw new Error('Revision requires existing quarter');
    return {...change,evidenceStatus:'UNVERIFIED' as const,liveEligible:false as const,nextStep:'PROVISIONAL_REVIEW' as const};
  });
  return {mode:'DELTA_ONLY',previousHistory:'READ_ONLY_UNCHANGED',execution:'PLAN_ONLY_NO_WRITES',liveRoutingEligible:false,items};
}
