/**
 * In-memory capture of caller-supplied quarterly evidence, not a trusted source.
 * No network, filesystem, external archive, rights check, or qualification.
 */
import {createHash} from 'node:crypto';
import type {QuarterlyEvidenceBundleClaim, QuarterlySourceBytesClaim} from './evidenceDiagnostics';

const MAX_SOURCES=32, MAX_ONE=10*1024*1024, MAX_TOTAL=32*1024*1024, MAX_TEXT=1024;
const text=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0&&x.length<=MAX_TEXT;
const obj=(x:unknown):Record<string,unknown>|null=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:null;
const sha=(data:Uint8Array|string)=>createHash('sha256').update(data).digest('hex');
function isDate(s:unknown):s is string {
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const d=new Date(s+'T00:00:00.000Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
}
export interface CapturedQuarterlySource {
 readonly sourceRef:string;
 readonly publishedDate:string;
 readonly disclosureEvidenceRef:string;
 readonly permissionEvidenceRef:string;
 readonly sha256:string;
 readonly byteLength:number;
}
export interface QuarterlySourceCapture {
 /** Integrity-only, never source admission or qualification. */
 readonly state:'CAPTURED_UNTRUSTED';
 readonly digest:string;
 readonly snapshotSourceRef:string;
 readonly sources:readonly CapturedQuarterlySource[];
 /** Each call returns independent mutable copies; original captured bytes remain private. */
 evidenceCopy():QuarterlyEvidenceBundleClaim;
}
export type QuarterlySourceCaptureResult =
 | QuarterlySourceCapture
 | Readonly<{state:'WITHHELD';issues:readonly string[]}>;
const no=(issue:string):QuarterlySourceCaptureResult=>Object.freeze({state:'WITHHELD',issues:Object.freeze([issue])});

/**
 * Copies bytes and metadata once into a bounded private in-memory snapshot.
 * Digest binds the sorted metadata and hashes, NOT source origin or truth. This is
 * not durable storage and does not imply permission to collect, retain or display.
 */
export function captureQuarterlySourceClaims(input:unknown):QuarterlySourceCaptureResult {
 try {
  const bundle=obj(input);
  if(!bundle||!text(bundle.snapshotSourceRef)||!Array.isArray(bundle.sources))return no('BUNDLE_INVALID');
  const snapshotSourceRef=bundle.snapshotSourceRef, inputSources=bundle.sources;
  const count=inputSources.length;
  if(count<1||count>MAX_SOURCES)return no('SOURCE_COUNT_INVALID');
  const seen=new Set<string>();
  const entries:{record:CapturedQuarterlySource;bytes:Buffer}[]=[];
  let total=0;
  for(let i=0;i<count;i++){
   const row=obj(inputSources[i]);if(!row)return no('SOURCE_INVALID');
   // Read each field once: property getters are not trusted producers.
   const sourceRef=row.sourceRef,publishedDate=row.publishedDate,disclosureEvidenceRef=row.disclosureEvidenceRef,
    permissionEvidenceRef=row.permissionEvidenceRef,bytes=row.bytes;
   if(!text(sourceRef)||!isDate(publishedDate)||!text(disclosureEvidenceRef)||!text(permissionEvidenceRef))return no('SOURCE_METADATA_INVALID');
   if(seen.has(sourceRef))return no('SOURCE_REF_DUPLICATE');seen.add(sourceRef);
   if(!(bytes instanceof Uint8Array)||bytes.buffer instanceof SharedArrayBuffer)return no('SOURCE_BYTES_INVALID');
   const size=bytes.byteLength;
   if(size===0||size>MAX_ONE||(total+=size)>MAX_TOTAL)return no('SOURCE_SIZE_INVALID');
   const copy=Buffer.from(bytes);
   const record=Object.freeze({sourceRef,publishedDate,disclosureEvidenceRef,permissionEvidenceRef,sha256:sha(copy),byteLength:copy.length});
   entries.push({record,bytes:copy});
  }
  if(!seen.has(snapshotSourceRef))return no('SNAPSHOT_SOURCE_MISSING');
  entries.sort((a,b)=>a.record.sourceRef<b.record.sourceRef?-1:a.record.sourceRef>b.record.sourceRef?1:0);
  const sources=Object.freeze(entries.map(e=>e.record));
  // Ordered array plus fixed field order is this local schema's serialization.
  const digest='sha256:'+sha(JSON.stringify({schema:'quarterly-source-capture/0.1.0',snapshotSourceRef,sources}));
  const evidenceCopy=():QuarterlyEvidenceBundleClaim=>({snapshotSourceRef,sources:entries.map(({record,bytes}):QuarterlySourceBytesClaim=>({
   sourceRef:record.sourceRef,publishedDate:record.publishedDate,disclosureEvidenceRef:record.disclosureEvidenceRef,
   permissionEvidenceRef:record.permissionEvidenceRef,bytes:Uint8Array.from(bytes),
  }))});
  return Object.freeze({state:'CAPTURED_UNTRUSTED',digest,snapshotSourceRef,sources,evidenceCopy});
 } catch {return no('CAPTURE_UNREADABLE');}
}
