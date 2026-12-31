/** Read-only byte custody check. A matching file is not proof of publisher origin or its contents. */
import {createHash} from 'node:crypto';
import {lstatSync,readFileSync,realpathSync} from 'node:fs';
import {isAbsolute,join,relative,resolve,sep} from 'node:path';
import type {BankingV3Delta} from './bankingV3Delta';

const within=(parent:string,child:string)=>{const r=relative(parent,child);return r!==''&&!isAbsolute(r)&&r!=='..'&&!r.startsWith(`..${sep}`);};
/** Check exact, independently supplied source references against on-disk PDF bytes.
 * asOf is a date boundary, not a claim that the source existed or was published then.
 * No network, metadata changes, authorizations, or installation are performed. */
export function inspectBankingV3SourceCustody(delta:BankingV3Delta,sourceRoot:string,asOf:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf))||new Date(asOf).toISOString().slice(0,10)!==asOf)throw new Error('asOf must be a real YYYY-MM-DD date');
 const requested=resolve(sourceRoot),rootStat=lstatSync(requested);
 if(!rootStat.isDirectory()||rootStat.isSymbolicLink())throw new Error('Source root must be a non-symlink directory');
 const root=realpathSync(requested);
 const checked=new Map<string,{path:string;sha256:string;pages:Set<number>}>();
 const observations:{issuerId:string;sourceRef:string;captureDate:string|null;capturePrecision:string;retrievedLater:boolean;captureAfterAsOf:boolean}[]=[];
 for(const row of delta.evidence){
  const refs=new Set<string>();
  for(const capture of row.input.sourceCaptures){
   if(refs.has(capture.sourceRef))throw new Error('Duplicate source capture within an issuer');refs.add(capture.sourceRef);
   const match=/^(evidence\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.pdf)#page=([1-9][0-9]*);sha256=([0-9a-f]{64})$/.exec(capture.sourceRef);
   if(!match)throw new Error('Source reference must be a relative PDF path, positive page and lowercase SHA-256');
   const [,path,pageText,digest]=match; const parts=path!.split('/');
   if(parts.some(p=>p==='.'||p==='..'))throw new Error('Source reference contains a traversal component');
   let current=root;
   for(const part of parts){current=join(current,part);const stat=lstatSync(current);if(stat.isSymbolicLink())throw new Error('Source path cannot contain a symlink');}
   const file=realpathSync(current),stat=lstatSync(file);
   if(!within(root,file)||!stat.isFile()||stat.size>100*1024*1024)throw new Error('Source must be a regular PDF under the source root, at most 100 MiB');
   const previous=checked.get(path!);
   if(previous && previous.sha256!==digest)throw new Error('Conflicting digests for one source path');
   if(!previous){
    const bytes=readFileSync(file);if(bytes.length>100*1024*1024||!bytes.subarray(0,5).equals(Buffer.from('%PDF-')))throw new Error('Source is not a bounded PDF');
    if(createHash('sha256').update(bytes).digest('hex')!==digest)throw new Error('Source PDF bytes do not match the captured digest');
    checked.set(path!,{path:path!,sha256:digest!,pages:new Set()});
   }
   checked.get(path!)!.pages.add(Number(pageText));
   const day=capture.capturePrecision==='TIMESTAMP'?capture.captureTimestamp!.slice(0,10):capture.captureDate;
   observations.push({issuerId:row.issuerId,sourceRef:capture.sourceRef,captureDate:day,capturePrecision:capture.capturePrecision,retrievedLater:capture.retrievedLater===true,captureAfterAsOf:day!==null&&day>asOf});
  }
  const period=delta.periods.find(p=>p.issuerId===row.issuerId);
  if(!period||!refs.has(period.filingRef)||period.filingRef!==row.filingRef)throw new Error('Period filing reference must be among that issuer’s captures');
 }
 return {state:'SOURCE_BYTES_INSPECTED_NOT_ADMITTED' as const,asOf,sourceFiles:checked.size,sourceReferences:observations.length,
  captureAfterAsOf:observations.filter(o=>o.captureAfterAsOf).length,observations,
  limitations:['File digest matching is not publisher-origin, publication-time, or field-transcription verification.',
   'Page numbers are locators only and are not checked for existence or visual content.',
   'Capture dates are caller claims; date-only claims do not establish timezone or time of day.',
   'A capture after asOf does not prove possession at asOf; retrievedLater is not an independent attestation.',
   'This inspection does not approve, score, authorize, update pins, back up, or publish.']};
}
