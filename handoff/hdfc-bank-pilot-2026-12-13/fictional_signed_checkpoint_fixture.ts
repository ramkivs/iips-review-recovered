// Cryptographic trust-boundary experiment only. Ephemeral fixture keys; no real
// source, filing, identity, entitlement, registry or certification is established.
import {createHash, generateKeyPairSync, sign, verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {canonicalJson} from '../../iips-platform/src/investment/qualification';
import {replayFictionalArchive} from './fictional_quarterly_archive_fixture';

type Payload={schema:'fictional-checkpoint/1';issuer:string;scope:string;periodEnd:string;checkpointDate:string;indexDigest:string;coverage:string;permittedUse:string};
export type SignedCheckpoint={payload:Payload;signature:string;root:string};
export type Result={state:'WITHHELD';issues:readonly string[]} | {state:'SIGNED_FICTIONAL_REPLAY_ONLY';version:string;indexDigest:string;limitations:string[]};
const day=(x:unknown):number|null=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;const d=new Date(x+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x?d.getTime()/86400000:null;};

/** A test harness, NOT a trust store; both synthetic signer and verifier live here. */
export function makeFictionalAuthority(){
 const keys=generateKeyPairSync('ed25519');
 const issue=(root:string,indexDigest:string,checkpointDate:string):SignedCheckpoint=>{
  const payload:Payload={schema:'fictional-checkpoint/1',issuer:'FICTIONAL_TEST_BANK_ONLY',scope:'STANDALONE',periodEnd:'2026-09-30',checkpointDate,indexDigest,coverage:'ASSERTED_COMPLETE_FICTIONAL',permittedUse:'FIXTURE_ONLY'};
  return {root,payload,signature:sign(null,Buffer.from(canonicalJson(payload)),keys.privateKey).toString('base64')};
 };
 const replay=(checkpoints:SignedCheckpoint[],asOf:string):Result=>{
  const no=(issue:string):Result=>({state:'WITHHELD',issues:[issue]});
  const now=day(asOf);if(now===null)return no('INVALID_AS_OF');
  const eligible:SignedCheckpoint[]=[];
  try {
   for(const c of checkpoints){
    const p=c.payload,checkpoint=day(p.checkpointDate),end=day(p.periodEnd);
    if(p.schema!=='fictional-checkpoint/1'||p.issuer!=='FICTIONAL_TEST_BANK_ONLY'||p.scope!=='STANDALONE'||p.periodEnd!=='2026-09-30'||p.coverage!=='ASSERTED_COMPLETE_FICTIONAL'||p.permittedUse!=='FIXTURE_ONLY'||checkpoint===null||end===null||checkpoint<end||!/^[a-f0-9]{64}$/.test(p.indexDigest))return no('CHECKPOINT_CLAIM_INVALID');
    if(!verify(null,Buffer.from(canonicalJson(p)),keys.publicKey,Buffer.from(c.signature,'base64')))return no('SIGNATURE_INVALID');
    if(checkpoint<=now)eligible.push(c);
   }
   if(eligible.length===0)return no('NO_PUBLIC_CHECKPOINT');
   const latest=Math.max(...eligible.map(c=>day(c.payload.checkpointDate)!));
   const matches=eligible.filter(c=>day(c.payload.checkpointDate)===latest);
   if(matches.length!==1)return no('AMBIGUOUS_CHECKPOINT');
   const chosen=matches[0],index=readFileSync(join(chosen.root,'index.json'));
   if(createHash('sha256').update(index).digest('hex')!==chosen.payload.indexDigest)return no('INDEX_DIGEST_MISMATCH');
   const parsed=JSON.parse(index.toString('utf8')) as {versions?:{published?:unknown}[]};
   if(!Array.isArray(parsed.versions)||parsed.versions.some(v=>day(v.published)===null||day(v.published)!>latest))return no('CHECKPOINT_CONTAINS_FUTURE_OR_UNKNOWN_VERSION');
   const r=replayFictionalArchive(chosen.root,chosen.payload.indexDigest,asOf);
   if(r.state==='WITHHELD')return r;
   return {state:'SIGNED_FICTIONAL_REPLAY_ONLY',version:r.version,indexDigest:r.indexDigest,limitations:[...r.limitations,'Fixture signer vouches only for its own asserted index; signature does not prove completeness, origin, rights or historical distribution.','No key governance, revocation, independent timestamp, or trusted source is implemented.']};
  } catch {return no('CHECKPOINT_UNREADABLE');}
 };
 return {issue,replay};
}
