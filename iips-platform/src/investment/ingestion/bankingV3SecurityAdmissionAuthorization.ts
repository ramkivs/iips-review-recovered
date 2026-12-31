/**
 * Read-only authorization preflight for a four-bank security status proposal. No record is
 * created here and no write or identity installation is performed. Real publication remains
 * separately disabled. Existing inputs and rights references are never discarded.
 */
import {createHash} from 'node:crypto';
import {basename,dirname,resolve} from 'node:path';
import {authorizationBasisOf} from '../fundamentals/authorizationRecords';
import {citeBankingV3DeltaDecision} from './bankingV3DeltaAuthorization';
import {buildManifest,sourceRightsOf,type DatasetInputProvenance} from '../fundamentals/manifest';
import type {IdentitySourceTexts} from '../identity/sources';
import {BANKING_V3_Q2_IDENTITIES} from './bankingV3IdentityReadiness';
import {prepareBankingV3SecurityAdmissionCandidate,type BankingV3SecurityAdmissionProposal} from './bankingV3SecurityAdmissionCandidate';
import {computeInputDigest} from './multiInput';
import type {ReadResult} from './writer';

/** The digest is derived from the consumed proposal bytes, never supplied as a claim. */
export function bankingV3SecurityProposalInput(path:string,bytes:Uint8Array):DatasetInputProvenance {
  const absolute=resolve(path),name='banking-v3-security-admission.json';
  if(basename(absolute)!==name) throw new Error('Unexpected security proposal filename');
  const files=[{name,sha256:createHash('sha256').update(bytes).digest('hex')}];
  return {inputDir:dirname(absolute),files,inputDigest:computeInputDigest(files),issuerIds:BANKING_V3_Q2_IDENTITIES.map(b=>b.issuerId),sectors:['Banking']};
}

/** Cite every admitted prior input as well as the exact new proposal, in manifest order.
 * This reuses the closed registry checker; it cannot create or approve a decision. */
export function citeBankingV3SecurityDecision(
  baseInputs:readonly {readonly inputDir:string;readonly inputDigest:string}[],
  proposalInput:{readonly inputDir:string;readonly inputDigest:string},
  recordPath:string,recordBytes:Uint8Array,
) {
  return citeBankingV3DeltaDecision(baseInputs,proposalInput,recordPath,recordBytes);
}

/** Requires a verified base, the literal proposal bytes and a separate registered decision. */
export function authorizeBankingV3SecurityProposal(base:ReadResult,identityTexts:IdentitySourceTexts,proposalPath:string,proposalBytes:Uint8Array,recordPath:string,recordBytes:Uint8Array) {
  const rights=sourceRightsOf(base.manifest);
  if(rights.state!=='OPERATOR_ASSERTED' || !rights.authorizationReferences?.length || !base.manifest.inputs?.length) {
    throw new Error('A verified base with recorded input provenance and authorization references is required');
  }
  const proposal=JSON.parse(Buffer.from(proposalBytes).toString('utf8')) as BankingV3SecurityAdmissionProposal;
  const candidate=prepareBankingV3SecurityAdmissionCandidate(base.content,identityTexts,proposal);
  if(candidate.baseDatasetVersion!==base.manifest.datasetVersion) throw new Error('Verified base identity changed');
  const input=bankingV3SecurityProposalInput(proposalPath,proposalBytes);
  if(base.manifest.inputs.some(old=>old.inputDigest===input.inputDigest)) throw new Error('Security proposal input is already recorded');
  const references=citeBankingV3SecurityDecision(base.manifest.inputs,input,recordPath,recordBytes);
  if(references.some(ref=>rights.authorizationReferences!.some(old=>old.recordSha256===ref.recordSha256))) throw new Error('Security proposal authorization record already cited');
  const combined=[...rights.authorizationReferences,...references];
  const sourceRights={...rights,basis:authorizationBasisOf(combined),authorizationReferences:combined};
  const inputProvenance=[...base.manifest.inputs,input];
  // The real manifest builder enforces every retained record's dataset constraints, including
  // constraints that may prevent combining an old admission with this new proposal.
  const manifest=buildManifest(candidate.content,{provider:base.manifest.provider,licence:base.manifest.licence,
    now:base.manifest.lastImportAt,importRunId:base.manifest.importRunId,files:{},datasetSchema:base.manifest.datasetSchema,sourceRights,inputProvenance});
  if(manifest.datasetVersion!==candidate.candidateDatasetVersion) throw new Error('Security candidate identity disagreement');
  return {state:'AUTHORIZED_CANDIDATE_NOT_PUBLISHED' as const,content:candidate.content,candidateDatasetVersion:candidate.candidateDatasetVersion,
    input,inputProvenance,sourceRights,identityVersions:candidate.identityVersions};
}
