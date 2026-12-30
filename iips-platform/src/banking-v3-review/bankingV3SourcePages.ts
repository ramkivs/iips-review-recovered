/** Read-only physical PDF page-count checks; not semantic source review or admission. */
import {createHash} from 'node:crypto';
import {lstatSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {PDFDocument} from 'pdf-lib';
import type {BankingV3Delta} from '../investment/ingestion/bankingV3Delta';
import {inspectBankingV3SourceCustody} from '../investment/ingestion/bankingV3SourceCustody';

/** Validate file bytes, parse each unique PDF once and check each physical page locator. */
export async function inspectBankingV3SourcePages(delta:BankingV3Delta,sourceRoot:string,asOf:string){
 const custody=inspectBankingV3SourceCustody(delta,sourceRoot,asOf);
 const root=resolve(sourceRoot),counts=new Map<string,{digest:string;pages:number}>();
 const observations:{issuerId:string;sourceRef:string;physicalPage:number;documentPages:number}[]=[];
 for(const item of custody.observations){
  // The custody checker already required this strict grammar and confined path.
  const match=/^(evidence\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.pdf)#page=([1-9][0-9]*);sha256=([0-9a-f]{64})$/.exec(item.sourceRef);
  if(!match)throw new Error('Invalid inspected source reference');
  const [,path,page,digest]=match;let parsed=counts.get(path!);
  if(!parsed){
   const target=join(root,...path!.split('/'));const stat=lstatSync(target);
   if(!stat.isFile()||stat.isSymbolicLink()||stat.size>100*1024*1024)throw new Error('Source changed during page inspection');
   const bytes=readFileSync(target);if(bytes.length>100*1024*1024||createHash('sha256').update(bytes).digest('hex')!==digest)throw new Error('Source bytes changed during page inspection');
   let document:PDFDocument;
   try{document=await PDFDocument.load(bytes,{ignoreEncryption:false,throwOnInvalidObject:true,updateMetadata:false});}
   catch{throw new Error('Source PDF cannot be parsed for physical pages');}
   parsed={digest:digest!,pages:document.getPageCount()};counts.set(path!,parsed);
  }
  if(parsed.digest!==digest)throw new Error('Conflicting source digest');
  const physicalPage=Number(page);if(!Number.isSafeInteger(physicalPage)||physicalPage>parsed.pages)throw new Error('Source physical page is outside the document');
  observations.push({issuerId:item.issuerId,sourceRef:item.sourceRef,physicalPage,documentPages:parsed.pages});
 }
 return {state:'SOURCE_PAGE_LOCATORS_EXIST_NOT_ADMITTED' as const,asOf,sourceFiles:counts.size,sourceReferences:observations.length,observations,
  limitations:['A PDF page count does not verify the field, value, row, column, unit, scope or basis.',
   'File bytes and page locators do not authenticate origin, publication time, capture time or historical possession.',
   'This does not create a decision, authorize, score, install, back up or publish.']};
}
