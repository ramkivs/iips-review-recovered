/** Structural source-file and locator check, NOT source admission or financial verification. */
import {createHash} from 'node:crypto';
import {readFileSync,realpathSync} from 'node:fs';
import {isAbsolute,relative,resolve,sep} from 'node:path';
import {PDFDocument} from 'pdf-lib';
import {buildConsumerSampleCommitment} from './consumerSampleCommitment';
import type {buildConsumerFreezeCandidate,Citation} from './consumerFreezeCandidate';

type Snapshot=ReturnType<typeof buildConsumerFreezeCandidate>;
/** Rebuilds the candidate and checks each PDF parses and every cited page/CSV line exists.
 * It does NOT determine whether the documents are issuer filings, whether a citation supports
 * its claim, source timeliness, calculation independence, classification, or no-estimate status.
 */
export async function checkConsumerSourceLocators(input:{archiveRoot:string;snapshot:Snapshot;expectedCandidateDigest:string}){
 const commitment=buildConsumerSampleCommitment(input),snapshot=commitment.snapshot,root=realpathSync(input.archiveRoot);
 const files=new Map<string,{sha256:string;citations:Citation[]}>();
 for(const record of snapshot.records){
  for(const source of record.sources){
   const existing=files.get(source.ref);
   if(existing&&existing.sha256!==source.sha256)throw Error('Conflicting source hash: '+source.ref);
   if(!existing)files.set(source.ref,{sha256:source.sha256,citations:[]});
  }
  const citations=[record.classificationCitation,...Object.values(record.citations).flat()];
  for(const citation of citations){const file=files.get(citation.sourceRef);if(!file)throw Error('Unbound citation');file.citations.push(citation);}
 }
 const results=[];
 for(const [ref,item] of [...files].sort(([a],[b])=>a<b?-1:a>b?1:0)){
  const parts=ref.replace(/\\/g,'/').split('/');
  if(!parts.length||parts.some(p=>!p||p==='.'||p==='..'))throw Error('Unsafe source path');
  const full=realpathSync(resolve(root,...parts)),rel=relative(root,full);
  if(rel===''||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel))throw Error('Source escapes archive');
  const bytes=readFileSync(full);if(createHash('sha256').update(bytes).digest('hex')!==item.sha256)throw Error('Source hash mismatch: '+ref);
  const pdf=ref.toLowerCase().endsWith('.pdf'),csv=ref.toLowerCase().endsWith('.csv');
  if(!pdf&&!csv)throw Error('Unsupported source type: '+ref);
  if(pdf){
   if(bytes.subarray(0,5).toString('ascii')!=='%PDF-')throw Error('Not a PDF: '+ref);
   let count:number;
   try{const doc=await PDFDocument.load(bytes,{ignoreEncryption:false,throwOnInvalidObject:true});count=doc.getPageCount();}
   catch{throw Error('PDF cannot be parsed or is encrypted: '+ref);}
   if(count<1)throw Error('PDF has no pages: '+ref);
   for(const citation of item.citations){
    if(!Number.isInteger(citation.pdfPage)||Number(citation.pdfPage)<1||Number(citation.pdfPage)>count||citation.csvLine!==undefined)
     throw Error('PDF citation page out of range or wrong kind: '+ref);
   }
   results.push({ref,sha256:item.sha256,format:'PDF' as const,pageCount:count,citationCount:item.citations.length});
  }else{
   if(bytes.includes(0))throw Error('CSV contains NUL: '+ref);
   // Locators refer to physical file lines, not parsed CSV records; quoted newlines remain separate lines.
   const lines=bytes.toString('utf8').replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
   if(lines.length&&lines[lines.length-1]==='')lines.pop();
   for(const citation of item.citations){const n=citation.csvLine;
    if(!Number.isInteger(n)||Number(n)<1||Number(n)>lines.length||citation.pdfPage!==undefined||!lines[Number(n)-1].trim())
     throw Error('CSV citation line out of range, empty or wrong kind: '+ref);
   }
   results.push({ref,sha256:item.sha256,format:'CSV' as const,physicalLineCount:lines.length,citationCount:item.citations.length});
  }
 }
 return {schema:'consumer-source-locator-check/1' as const,status:'LOCATORS_STRUCTURALLY_VALID_NOT_ADMITTED' as const,
  candidateDigest:snapshot.candidateDigest,sourceFiles:results,sourceFilesChecked:results.length,
  sourceAdmissionVerified:false as const,auditPassed:false as const,gateCounted:false as const,frozen:false as const,
  limitations:['A parseable PDF or non-empty CSV line is not proof the document is a genuine issuer filing.',
   'Page/line existence does not establish what the source says, data interpretation, timing or source completeness.',
   'This check does not establish independent re-derivation, no-estimate status, record admission, or gate readiness.']};
}
