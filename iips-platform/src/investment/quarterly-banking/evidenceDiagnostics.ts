/**
 * Offline byte-consistency diagnostics for untrusted quarterly source claims.
 * This is not source admission, authentication, qualification or an execution route.
 * The caller owns the byte arrays and metadata; no network, files or trusted registry
 * are consulted. The execution entry point remains unconditionally disabled.
 */
import {createHash} from 'node:crypto';
import {diagnoseQuarterlyBankingClaim} from './diagnostics';

export interface QuarterlySourceBytesClaim {
 readonly sourceRef:string;
 readonly publishedDate:string;
 readonly disclosureEvidenceRef:string;
 readonly permissionEvidenceRef:string;
 readonly bytes:Uint8Array;
}
export interface QuarterlyEvidenceBundleClaim {
 /** Explicit binding; a snapshot version identifier is not assumed to be a source ID. */
 readonly snapshotSourceRef:string;
 readonly sources:readonly QuarterlySourceBytesClaim[];
}
export interface QuarterlyByteManifestLine {
 readonly sourceRef:string;
 readonly sha256:string;
 readonly byteLength:number;
}
export interface QuarterlyEvidenceDiagnostics {
 readonly state:'WITHHELD';
 readonly issues:readonly string[];
 /** Informational computed hashes only; never admission or proof of origin/rights. */
 readonly manifest:readonly QuarterlyByteManifestLine[];
}
const MAX_SOURCES=32, MAX_SOURCE_BYTES=10*1024*1024, MAX_TOTAL_BYTES=32*1024*1024;
const object=(x:unknown):Record<string,unknown>|null=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:null;
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;

/** Always WITHHELD, including when byte hashes and all assertions agree. */
export function inspectQuarterlyEvidenceBytes(claim:unknown,evidence:unknown):QuarterlyEvidenceDiagnostics {
 const issues=new Set(diagnoseQuarterlyBankingClaim(claim).issues);
 const manifest:QuarterlyByteManifestLine[]=[];
 const finish=():QuarterlyEvidenceDiagnostics=>Object.freeze({state:'WITHHELD',issues:Object.freeze([...issues].sort()),manifest:Object.freeze(manifest.sort((a,b)=>a.sourceRef<b.sourceRef?-1:a.sourceRef>b.sourceRef?1:0))});
 try {
  const q=object(claim), bundle=object(evidence);
  if(q===null||bundle===null||!text(bundle.snapshotSourceRef)||!Array.isArray(bundle.sources)){issues.add('EVIDENCE_BUNDLE_INVALID');return finish();}
  if(bundle.sources.length>MAX_SOURCES){issues.add('SOURCE_COUNT_LIMIT');return finish();}
  const byRef=new Map<string,{row:Record<string,unknown>;sha256:string}>();
  const seenRefs=new Set<string>();
  let total=0;
  for(const item of bundle.sources){
   const row=object(item);
   if(row===null||!text(row.sourceRef)){issues.add('SOURCE_RECORD_INVALID');continue;}
   const id=row.sourceRef;
   if(seenRefs.has(id)){issues.add('SOURCE_REF_DUPLICATE');continue;}
   seenRefs.add(id);
   // Shared memory could be modified concurrently while hashing; reject it.
   const bytes=row.bytes;
   if(!(bytes instanceof Uint8Array)||bytes.buffer instanceof SharedArrayBuffer){issues.add('SOURCE_BYTES_INVALID');continue;}
   if(bytes.byteLength>MAX_SOURCE_BYTES){issues.add('SOURCE_SIZE_LIMIT');continue;}
   total+=bytes.byteLength;
   if(total>MAX_TOTAL_BYTES){issues.add('SOURCE_TOTAL_SIZE_LIMIT');return finish();}
   const copy=Buffer.from(bytes); // detach from ordinary caller-owned byte arrays
   const hash=createHash('sha256').update(copy).digest('hex');
   byRef.set(id,{row,sha256:hash});
   manifest.push(Object.freeze({sourceRef:id,sha256:hash,byteLength:copy.byteLength}));
  }
  const referenced=new Set<string>();
  const verify=(sourceRef:unknown,sha:unknown,published:unknown,label:string,disclosure?:unknown,permission?:unknown)=>{
   if(!text(sourceRef)){issues.add(`${label}:SOURCE_REF_MISSING`);return;}
   referenced.add(sourceRef);
   const source=byRef.get(sourceRef);
   if(!source){issues.add(`${label}:SOURCE_BYTES_MISSING`);return;}
   if(source.sha256!==sha)issues.add(`${label}:SOURCE_BYTES_SHA_MISMATCH`);
   if(source.row.publishedDate!==published)issues.add(`${label}:SOURCE_DATE_CLAIM_MISMATCH`);
   if(!text(source.row.disclosureEvidenceRef)||!text(source.row.permissionEvidenceRef))issues.add(`${label}:SOURCE_EVIDENCE_CLAIM_MISSING`);
   if(disclosure!==undefined&&source.row.disclosureEvidenceRef!==disclosure)issues.add(`${label}:DISCLOSURE_CLAIM_MISMATCH`);
   if(permission!==undefined&&source.row.permissionEvidenceRef!==permission)issues.add(`${label}:PERMISSION_CLAIM_MISMATCH`);
  };
  verify(bundle.snapshotSourceRef,q.snapshotSha256,q.snapshotPublishedDate,'SNAPSHOT');
  if(Array.isArray(q.leaves))for(const leafValue of q.leaves){
   const leaf=object(leafValue);
   // Field label intentionally bounded to known names; avoid emitting arbitrary user data.
   const known=leaf&&typeof leaf.field==='string'&&['ROA','ROE','NIM','CASA','GNPA','NNPA','CET1','CAR'].includes(leaf.field)?leaf.field:'UNKNOWN';
   if(leaf)verify(leaf.sourceRef,leaf.sourceSha256,leaf.sourcePublishedDate,known,leaf.disclosureEvidenceRef,leaf.permissionEvidenceRef);
  }
  if([...byRef.keys()].some(id=>!referenced.has(id)))issues.add('UNREFERENCED_SOURCE');
  return finish();
 } catch {issues.add('EVIDENCE_UNREADABLE');return finish();}
}
