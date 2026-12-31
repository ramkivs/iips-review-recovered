/** Read-only comparison of an uploaded identity review copy and the excluded four-bank subset. */
import {canonicalize} from '../fundamentals/canonical';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {loadIdentitySources} from '../identity/sources';
import {readIdentitySourceSet,mergeIdentitySourceSets} from '../identity/provision';
import type {ReadResult} from './writer';
import {BANKING_V3_Q2_IDENTITIES,observeBankingV3IdentityReadiness} from './bankingV3IdentityReadiness';
import {inspectBankingV3IdentityReviewCopy} from './bankingV3IdentityReviewExport';

const record=(x:unknown):Record<string,unknown>=>{if(!x||typeof x!=='object'||Array.isArray(x))throw new Error('Invalid identity record');return x as Record<string,unknown>;};
function unchanged(original:readonly unknown[],combined:readonly unknown[]):boolean{
 const remaining=new Map<string,number>();
 for(const item of combined){const k=canonicalize(item);remaining.set(k,(remaining.get(k)??0)+1);}
 for(const item of original){const k=canonicalize(item),n=remaining.get(k)??0;if(!n)return false;remaining.set(k,n-1);}
 return true;
}
/**
 * Inspect exact additive preservation, but return no installable files. The four incoming banks
 * must remain excluded and out of scope. Coverage, origin and receipt trust are not established.
 */
export function inspectBankingV3IdentityMergeReview(base:ReadResult,uploadedDir:string,reviewDir:string,asOf:string){
 const receipt=inspectBankingV3IdentityReviewCopy(uploadedDir);
 if(receipt.dataClass!=='OPERATOR_SUPPLIED')throw new Error('Synthetic identity copy cannot form an operational review');
 const old=readIdentitySourceSet(uploadedDir),incoming=readIdentitySourceSet(reviewDir);
 if(!old.ok||!incoming.ok)throw new Error('Identity source set could not be read');
 // Bind the exact files read for merging to the accompanying (untrusted) receipt.
 const receiptBytes=readFileSync(join(uploadedDir,'review-receipt.json'));
 const receiptRecord=record(JSON.parse(receiptBytes.toString('utf8')));
 if(!Array.isArray(receiptRecord.files))throw new Error('Invalid identity review receipt');
 for(const file of Object.values(old.set.files)){
  const matches=receiptRecord.files.map(record).filter(r=>r.name===file.fileName);
  if(matches.length!==1||matches[0]!.sha256!==file.sha256)throw new Error('Identity source changed after receipt inspection');
 }
 const four=BANKING_V3_Q2_IDENTITIES;
 if(incoming.set.issuers.length!==4||incoming.set.securities.length!==4||incoming.set.listings.length!==4||incoming.set.actions.length!==0||incoming.set.coverageDeclared)throw new Error('Review subset must contain only the four excluded banks and no action claims');
 for(const bank of four){
  const issuer=incoming.set.issuers.map(record).filter(r=>r.issuerId===bank.issuerId);
  const security=incoming.set.securities.map(record).filter(r=>r.issuerId===bank.issuerId&&r.securityId===bank.securityId);
  const listing=incoming.set.listings.map(record).filter(r=>r.issuerId===bank.issuerId&&r.securityId===bank.securityId);
  if(issuer.length!==1||issuer[0]!.status!=='EXCLUDED'||security.length!==1||security[0]!.status!=='OUT_OF_SCOPE'||listing.length!==1)throw new Error(`${bank.name}: review identities must remain excluded and out of scope`);
 }
 const merge=mergeIdentitySourceSets([old.set,incoming.set]);
 if(!merge.ok||!merge.candidate)throw new Error(`Read-only merge refused: ${[...new Set(merge.refusals.map(r=>r.code))].join(', ')}`);
 const roster=record(JSON.parse(merge.candidate.roster)),listings=record(JSON.parse(merge.candidate.listingMap)),actions=record(JSON.parse(merge.candidate.corporateActions));
 if(!Array.isArray(roster.issuers)||!Array.isArray(roster.securities)||!Array.isArray(listings.entries)||!Array.isArray(actions.actions))throw new Error('Merged identity structure invalid');
 if(!unchanged(old.set.issuers,roster.issuers)||!unchanged(old.set.securities,roster.securities)||!unchanged(old.set.listings,listings.entries)||
    canonicalize(old.set.actions)!==canonicalize(actions.actions)||old.set.coverageDeclared!==Object.prototype.hasOwnProperty.call(actions,'coverage')||canonicalize(old.set.coverage)!==canonicalize(actions.coverage??[]))throw new Error('Existing identity records or coverage changed');
 const loaded=loadIdentitySources(merge.candidate);if(!loaded.available)throw new Error('Merged identity failed governed validation');
 const rechecked=inspectBankingV3IdentityReviewCopy(uploadedDir);
 if(!receiptBytes.equals(readFileSync(join(uploadedDir,'review-receipt.json')))||canonicalize(receipt.versions)!==canonicalize(rechecked.versions))throw new Error('Identity review changed during merge inspection');
 return {state:'EXCLUDED_IDENTITY_MERGE_REVIEW_NOT_INSTALLABLE' as const,uploadedIdentityVersions:receipt.versions,
  candidateIdentityVersions:loaded.sources.versions,counts:merge.counts,priorRecordsPreserved:true as const,priorActionAndCoverageArraysPreserved:true as const,
  observation:observeBankingV3IdentityReadiness(base.content,loaded.sources,asOf),receiptTrust:'NOT_ESTABLISHED' as const,writes:false as const,
  caveat:'This in-memory excluded-only review is not an installable proposal, admission, action-coverage proof, active-pin check or backup. Existing rows were compared semantically, not as complete file bytes.'};
}
