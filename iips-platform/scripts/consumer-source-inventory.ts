/** Source identity inventory from existing local replay and pinned page extract; no PDF archive scan. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {auditData} from './consumer-asian-capital-audit';
const root=resolve(__dirname,'../..'),handoff=join(root,'handoff/consumer-e06-2026-12-13'),reviews=join(handoff,'reviews');
const sha=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
const pin='9183090774070b81c3852645a9dc6c1131faf9ecedcfd2c8b138b3bc4f031427';
const poolPin='c1f654fd587a15a4bc2d1c985be4d6f735434a76f14e023673a505a90ae91536';
const poolBytes=readFileSync(join(reviews,'consumer_asian_capital_pool.review.json'));
if(sha(poolBytes)!==poolPin)throw Error('Pool pin mismatch');const pool=JSON.parse(poolBytes.toString());
const {docs,inv}=auditData(join(handoff,'reconstructed-pilot'),reviews);
if(JSON.stringify(pool.observations)!==JSON.stringify(inv.observations))throw Error('Population mismatch');
const b=readFileSync(join(reviews,'consumer_record_audit_pages.review.json'));if(sha(b)!==pin)throw Error('Extract pin mismatch');
const extract=JSON.parse(b.toString());if(extract.failures.length||extract.documents.length!==20)throw Error('Unexpected extract');
const pages=new Map<string,any>();for(const d of extract.documents){if(pages.has(d.ref))throw Error('Duplicate extract reference');pages.set(d.ref,d);}
const records=[...docs].sort(([a],[b])=>a.localeCompare(b)).map(([ref,expectedSha256])=>{
 const d=pages.get(ref);if(d&&d.sha256!==expectedSha256)throw Error(`Extract-reported source hash differs: ${ref}`);
 let localBytesVerified=false;
 if(ref.startsWith('csv/')){const name=ref.slice(4);if(!name||name.includes('/')||name.includes('\\')||name==='..')throw Error('Unsafe CSV ref');
  if(sha(readFileSync(join(reviews,name)))!==expectedSha256)throw Error(`CSV hash mismatch: ${ref}`);localBytesVerified=true;}
 return {ref,expectedSha256,locallyVerifiedSourceBytes:localBytesVerified,
  operatorExtractReportedMatchingSourceHash:!!d,extractPages:d?d.extractedPages.map((p:any)=>p.pdfPage):[],
  note:localBytesVerified?'The local CSV bytes match the pinned hash; this does not prove complete market/action coverage.':
   'PDF bytes not read in this inventory; a matching extract-reported hash is not independent source-byte verification.'};
});
console.log(JSON.stringify({schema:'consumer-source-inventory/1',status:'LOCAL_PROVENANCE_INVENTORY_NOT_ADMISSION',poolSha256:poolPin,
 extractSha256:pin,population:14,sourceIdentities:records.length,localSourceBytesVerified:records.filter(r=>r.locallyVerifiedSourceBytes).length,
 pdfSourceBytesVerified:0,extractReportedHashMatches:records.filter(r=>r.operatorExtractReportedMatchingSourceHash).length,
 sourcePdfBytesRead:false,records,gateCounted:false,frozen:false,
 limitations:['Only the 32 identities in the active reconstructed pool are inventoried; other documents may have been reviewed separately.',
  'An operator-supplied extract/hash is not a fresh PDF byte check, source-timing proof, a source-admissibility decision or independent audit.',
  'Local CSV hash identity does not prove issuer-action completeness.']},null,2));
